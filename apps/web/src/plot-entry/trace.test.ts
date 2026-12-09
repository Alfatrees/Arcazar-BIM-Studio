/**
 * B0.5 T16: tracing the plot on the map (R8). Clicks arrive as places from the map; the core
 * turns them into local metres and closes the outline. The keys: Enter closes, Escape cancels,
 * Backspace removes the last point.
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import { loadCore } from "../core.js";
import { memoryStorage } from "./fake-core.js";
import { localPlotCore } from "./local-core.js";
import type { PlotCore } from "./plot-core.js";
import {
  closeTrace,
  EMPTY_TRACE,
  traceClick,
  traceFirstCorner,
  traceKey,
  tracePlotCommand,
} from "./trace.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);
let core: PlotCore;
beforeAll(async () => {
  core = await localPlotCore(await loadCore(await readFile(wasm)), memoryStorage());
});

const PIN = { latitude: 26.8467, longitude: 80.9462 };
const p = (latitude: number, longitude: number) => ({ latitude, longitude });

describe("the steps of a trace", () => {
  test("clicks add corners; Backspace removes the last; Escape cancels", () => {
    let t = traceClick(EMPTY_TRACE, p(1, 1));
    t = traceClick(t, p(1, 2));
    t = traceClick(t, p(2, 2));
    expect(t.places).toEqual([p(1, 1), p(1, 2), p(2, 2)]);
    t = traceKey(t, "Backspace");
    expect(t.places).toEqual([p(1, 1), p(1, 2)]);
    expect(traceKey(t, "Escape")).toEqual(EMPTY_TRACE);
  });

  test("Enter closes only with three corners or more", () => {
    let t = traceClick(traceClick(EMPTY_TRACE, p(1, 1)), p(1, 2));
    expect(traceKey(t, "Enter").closed).toBe(false);
    t = traceClick(t, p(2, 2));
    expect(traceKey(t, "Enter").closed).toBe(true);
  });

  test("clicking the first corner again closes; clicks after closing are ignored", () => {
    let t = traceClick(traceClick(EMPTY_TRACE, p(1, 1)), p(1, 2));
    expect(traceFirstCorner(t).closed).toBe(false);
    t = traceFirstCorner(traceClick(t, p(2, 2)));
    expect(t.closed).toBe(true);
    expect(t.places).toHaveLength(3);
    expect(traceClick(t, p(5, 5))).toBe(t);
  });
});

describe("closing a trace through the core", () => {
  test("a 30 by 40 m rectangle traced at the pin has 1200 m² and its edges", async () => {
    // The corners are placed by the core's own toGeo, so this checks the path back.
    const corners: [number, number][] = [
      [0, 0],
      [30, 0],
      [30, 40],
      [0, 40],
    ];
    const places = (await core.toGeo({ pin: PIN, points: corners })).places;
    const closed = await closeTrace(core, PIN, places);
    expect(Math.abs(closed.area - 1200)).toBeLessThan(1e-6);
    expect(closed.outline).toHaveLength(4);
    closed.outline.forEach(([x, y], i) => {
      expect(Math.abs(x - (corners[i]?.[0] ?? NaN))).toBeLessThan(1e-6);
      expect(Math.abs(y - (corners[i]?.[1] ?? NaN))).toBeLessThan(1e-6);
    });
    expect(closed.edge_lengths.map((e) => Math.round(e * 1e6) / 1e6)).toEqual([30, 40, 30, 40]);
    expect(tracePlotCommand(closed).entry).toEqual({
      method: "trace",
      misclosure: 0,
      closing: "none",
    });
  });
});
