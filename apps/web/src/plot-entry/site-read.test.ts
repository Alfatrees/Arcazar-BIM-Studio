/**
 * B0.18 R25 and R27 (review of pull request 96): the site screens' reads. A failed read of the
 * address leaves the location, the plot and the totals shown; the question before a DXF plot
 * replaces a plot asks the core for the stored plot itself, never a value read on the side.
 */
import { readFile } from "node:fs/promises";
import { beforeAll, expect, test } from "vitest";
import { loadCore, type Core } from "../core.js";
import { CoreError, type PlotCore } from "./plot-core.js";
import { hasStoredPlot, readSite } from "./site-read.js";
import { MemoryServer, testPlotCore } from "./test-link.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);
let wasmCore: Core;
beforeAll(async () => {
  wasmCore = await loadCore(await readFile(wasm));
});

/** The open project's core, with the `element_properties` question of the site failing. */
function addressBroken(core: PlotCore): PlotCore {
  return {
    ...core,
    siteProperties: () => Promise.reject(new CoreError("InvalidArgument", "no properties")),
  };
}

const SQUARE: [number, number, number][] = [
  [0, 0, 0],
  [20, 0, 0],
  [20, 20, 0],
  [0, 20, 0],
];

test("a failed address read leaves the location, the plot and the totals", async () => {
  const core = addressBroken(testPlotCore(wasmCore, new MemoryServer(wasmCore)));
  await core.apply("site.set_location", { latitude: 26.8467, longitude: 80.9462, north_angle: 0 });
  await core.apply("site.set_plot", {
    outline: SQUARE,
    edges: SQUARE.map(() => ({ role: "side" })),
  });
  const read = await readSite(core);
  expect(read.address).toBeNull();
  expect(read.info.plot?.outline).toEqual(SQUARE);
  expect(read.info.location?.latitude).toBe(26.8467);
  // 20 m by 20 m.
  expect(Math.abs((read.totals.plot_area ?? NaN) - 400)).toBeLessThan(0.01);
});

test("the question before replacing asks the core for the stored plot", async () => {
  const core = addressBroken(testPlotCore(wasmCore, new MemoryServer(wasmCore)));
  expect(await hasStoredPlot(core)).toBe(false);
  await core.apply("site.set_plot", {
    outline: SQUARE,
    edges: SQUARE.map(() => ({ role: "side" })),
  });
  expect(await hasStoredPlot(core)).toBe(true);
});
