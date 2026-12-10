/**
 * B0.5 T13: the stand-in `PlotCore` over `src/core.ts`. The site location set by a command is
 * read back through the core's `site` question, and survives a reopening of the project (R2).
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "../core.js";
import { memoryStorage } from "./fake-core.js";
import { localPlotCore } from "./local-core.js";
import { CoreError } from "./plot-core.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);

test("the location is stored, and shown again when the project is reopened", async () => {
  const core = await loadCore(await readFile(wasm));
  const storage = memoryStorage();
  const first = await localPlotCore(core, storage);
  expect(await first.site()).toEqual({ location: null, plot: null });
  await first.apply("site.set_location", { latitude: 26.8467, longitude: 80.9462, north_angle: 0 });

  const reopened = await localPlotCore(core, storage);
  expect((await reopened.site()).location).toEqual({
    latitude: 26.8467,
    longitude: 80.9462,
    north_angle: 0,
    north_angle_deg: 0,
  });
});

test("a refused command is a CoreError with the core's code, and nothing is stored", async () => {
  const core = await loadCore(await readFile(wasm));
  const storage = memoryStorage();
  const plot = await localPlotCore(core, storage);
  const refused = plot.apply("site.set_location", {
    latitude: 95,
    longitude: 0,
    north_angle: 0,
  });
  await expect(refused).rejects.toBeInstanceOf(CoreError);
  const reopened = await localPlotCore(core, storage);
  expect((await reopened.site()).location).toBeNull();
});

test("the plot area comes from the core's site totals", async () => {
  const core = await loadCore(await readFile(wasm));
  const plot = await localPlotCore(core, memoryStorage());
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

test("typed degrees become the radians the core stores, in the core", async () => {
  // Moved from format.test.ts: 90 × π / 180 = π / 2, and −180 × π / 180 = −π.
  const plot = await localPlotCore(await loadCore(await readFile(wasm)), memoryStorage());
  expect((await plot.northAngle({ north_angle_deg: 90 })).north_angle).toBe(Math.PI / 2);
  expect((await plot.northAngle({ north_angle_deg: -180 })).north_angle).toBe(-Math.PI);
});
