/**
 * B0.18 R26 (D-130): Move plot. The typed distances are read by the shared `parseQuantity` in the
 * project's unit; the core moves the outline; the plot's edges and how it was entered are kept,
 * and Undo puts it back. Expected corners are the old ones plus the distances, worked out here.
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import { loadCore } from "../core.js";
import type { Plot } from "../state/generated/core-api.js";
import { loadUnits, projectUnits } from "../state/units.js";
import { movedPlot, readDistance } from "./move.js";
import { linkedPlotCore } from "./linked-core.js";
import { testLink, testPlotCore } from "./test-link.js";
import type { PlotCore } from "./plot-core.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);
let core: PlotCore;
beforeAll(async () => {
  const bytes = await readFile(wasm);
  core = testPlotCore(await loadCore(bytes));
  await loadUnits(bytes);
});

const units = (length: "m" | "ft_in") =>
  projectUnits({
    name: "P",
    units: length,
    number_format: { decimals: 2, grouping: "international" },
  });

/** A 30 by 40 m plot about the pin, entered from a DXF drawing: 1200 m². */
const PLOT: Plot = {
  outline: [
    [-15, -20, 0],
    [15, -20, 0],
    [15, 20, 0],
    [-15, 20, 0],
  ],
  edges: [{ role: "front", road_width: 9 }, { role: "side" }, { role: "rear" }, { role: "side" }],
  entry: { method: "dxf", misclosure: 0, closing: "none", source_units: "m", rotation: 0 },
};

describe("the distances typed", () => {
  test("are read in the project's unit, negative ones too", () => {
    expect(readDistance("12", units("m"))).toBe(12);
    expect(readDistance("-5", units("m"))).toBe(-5);
    // 10 feet = 10 × 0.3048 = 3.048 m.
    expect(Math.abs((readDistance("10'", units("ft_in")) as number) - 3.048)).toBeLessThan(1e-9);
  });

  test("an empty box is no move; text that is not a length is refused in the core's words", () => {
    expect(readDistance("", units("m"))).toBe(0);
    expect(typeof readDistance("twelve", units("m"))).toBe("string");
  });
});

describe("moving the plot through the core", () => {
  test("12 m east and -5 m north: every corner +(12, -5) within 1 mm, edges and entry kept", async () => {
    const moved = await movedPlot(core, PLOT, 12, -5);
    expect(moved.outline).toHaveLength(4);
    moved.outline.forEach(([x, y, bulge], i) => {
      const [ox = NaN, oy = NaN, ob = NaN] = PLOT.outline[i] ?? [];
      expect(Math.abs(x - (ox + 12))).toBeLessThan(0.001);
      expect(Math.abs(y - (oy - 5))).toBeLessThan(0.001);
      expect(bulge).toBe(ob);
    });
    expect(moved.edges).toEqual(PLOT.edges);
    expect(moved.entry).toEqual(PLOT.entry);
  });

  test("stored with site.set_plot as one change; the area is unchanged; Undo puts it back", async () => {
    const { link, worker } = testLink(await loadCore(await readFile(wasm)));
    const plot = linkedPlotCore(link, worker);
    await plot.apply("site.set_plot", PLOT);
    await plot.apply("site.set_plot", await movedPlot(plot, PLOT, 12, -5));
    // The first corner: -15 + 12 = -3 east, -20 - 5 = -25 north.
    const [x = NaN, y = NaN] = (await plot.site()).plot?.outline[0] ?? [];
    expect(Math.abs(x - -3)).toBeLessThan(0.001);
    expect(Math.abs(y - -25)).toBeLessThan(0.001);
    // 30 × 40 = 1200 m², as before the move.
    expect(Math.abs(((await plot.siteTotals()).plot_area ?? NaN) - 1200)).toBeLessThan(0.01);
    await link.undo();
    expect((await plot.site()).plot?.outline).toEqual(PLOT.outline);
  });

  test("a move past the coordinate limit is refused by the core", async () => {
    await expect(movedPlot(core, PLOT, 2e5, 0)).rejects.toThrow(/within/);
  });
});
