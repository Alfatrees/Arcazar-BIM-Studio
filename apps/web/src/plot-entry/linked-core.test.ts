/**
 * B0.5 T13: the open project's `PlotCore` (`linked-core.ts`), through the worker protocol, the
 * state link and a stand-in server (`test-link.ts`). The site location set by a command is read
 * back through the core's `site` question, and survives a reopening of the project from the
 * server (R2).
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "../core.js";
import type { DxfAnswer } from "../state/generated/core-api.js";
import { ProjectLink } from "../state/link.js";
import { memoryQueue } from "../state/queue.js";
import { CoreWorker, type Port } from "../state/worker/client.js";
import { inProcessPort } from "../state/worker/inProcess.js";
import type { WorkerMessage } from "../state/worker/protocol.js";
import { linkedPlotCore } from "./linked-core.js";
import { CoreError } from "./plot-core.js";
import { MemoryServer, testPlotCore } from "./test-link.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);

test("the location is stored, and shown again when the project is reopened", async () => {
  const core = await loadCore(await readFile(wasm));
  const server = new MemoryServer(core);
  const first = testPlotCore(core, server);
  expect(await first.site()).toEqual({ location: null, plot: null });
  await first.apply("site.set_location", { latitude: 26.8467, longitude: 80.9462, north_angle: 0 });

  const reopened = testPlotCore(core, server);
  expect((await reopened.site()).location).toEqual({
    latitude: 26.8467,
    longitude: 80.9462,
    north_angle: 0,
    north_angle_deg: 0,
  });
});

test("a refused command is a CoreError with the core's code, and nothing is stored", async () => {
  const core = await loadCore(await readFile(wasm));
  const server = new MemoryServer(core);
  const plot = testPlotCore(core, server);
  const refused = plot.apply("site.set_location", {
    latitude: 95,
    longitude: 0,
    north_angle: 0,
  });
  await expect(refused).rejects.toBeInstanceOf(CoreError);
  const reopened = testPlotCore(core, server);
  expect((await reopened.site()).location).toBeNull();
});

test("the plot area comes from the core's site totals", async () => {
  const core = await loadCore(await readFile(wasm));
  const plot = testPlotCore(core);
  await plot.apply("site.set_plot", {
    outline: [
      [0, 0, 0],
      [30, 0, 0],
      [30, 40, 0],
      [0, 40, 0],
    ],
    edges: [{ role: "side" }, { role: "side" }, { role: "side" }, { role: "side" }],
    entry: { method: "trace", misclosure: 0, closing: "none" },
  });
  expect((await plot.siteTotals()).plot_area).toBe(1200);
});

test("a corrected plot says which sides its sides came from, and the front stays", async () => {
  const core = await loadCore(await readFile(wasm));
  const server = new MemoryServer(core);
  const plot = testPlotCore(core, server);
  const side = { role: "side" } as const;
  const front = { role: "front", road_width: 9 } as const;
  const outline: [number, number, number][] = [
    [0, 0, 0],
    [30, 0, 0],
    [30, 40, 0],
    [0, 40, 0],
  ];
  await plot.apply("site.set_plot", { outline, edges: [front, side, side, side] });
  const bent: typeof outline = [[0, 0, 0], [15, -3, 0], ...outline.slice(1)];
  await plot.apply("site.set_plot", {
    outline: bent,
    edges: bent.map(() => side),
    from_edges: [[0], [0], [1], [2], [3]],
  });
  const roads = (await plot.site()).plot?.edges.map((e) => e.road_width ?? null);
  expect(roads).toEqual([9, 9, null, null, null]);
  expect((await server.state()).entries.at(-1)?.command?.version).toBe(2);
});

test("typed degrees become the radians the core stores, in the core", async () => {
  // Moved from format.test.ts: 90 × π / 180 = π / 2, and −180 × π / 180 = −π.
  const plot = testPlotCore(await loadCore(await readFile(wasm)));
  expect((await plot.northAngle({ north_angle_deg: 90 })).north_angle).toBe(Math.PI / 2);
  expect((await plot.northAngle({ north_angle_deg: -180 })).north_angle).toBe(-Math.PI);
});

test("a DXF drawing can be read again with other choices: the worker does not take its bytes", async () => {
  // A real worker takes the buffers it is sent; this port does the same, as the browser would.
  const core = await loadCore(await readFile(wasm));
  const inner = inProcessPort(core);
  const port: Port = {
    get onmessage() {
      return inner.onmessage;
    },
    set onmessage(handler) {
      inner.onmessage = handler;
    },
    postMessage: (message: WorkerMessage, transfer: Transferable[]) => {
      inner.postMessage(structuredClone(message, { transfer }), []);
    },
    terminate: () => {
      inner.terminate();
    },
  };
  const worker = new CoreWorker(port);
  const link = new ProjectLink({
    account: "0193d0000000700080000000000000e0",
    person: "0193d0000000700080000000000000e3",
    project: "0193d0000000700080000000000000e1",
    worker,
    server: new MemoryServer(core),
    queue: memoryQueue(),
  });
  const plot = linkedPlotCore(link, worker);
  const bytes = new Uint8Array(
    await readFile(new URL("../../../../tests/dxf/f5-metres.dxf", import.meta.url)),
  );
  const first: DxfAnswer = await plot.readDxf(bytes, {});
  const again: DxfAnswer = await plot.readDxf(bytes, { rotation_deg: 30 });
  expect(bytes.byteLength).toBeGreaterThan(0);
  expect(again.outlines.length).toBe(first.outlines.length);
  expect(again.outlines.length).toBeGreaterThan(0);
  expect(Math.abs(again.rotation - Math.PI / 6)).toBeLessThan(1e-12);
});
