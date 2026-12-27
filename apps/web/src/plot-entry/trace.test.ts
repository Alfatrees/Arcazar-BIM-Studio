/**
 * B0.5 T16: tracing the plot on the map (R8). Clicks arrive as places from the map; the core
 * turns them into local metres and closes the outline. The keys: Enter closes, Escape cancels,
 * Backspace removes the last point.
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import { loadCore } from "../core.js";
import { testPlotCore } from "./test-link.js";
import type { Plot } from "../state/generated/core-api.js";
import type { PlotCore } from "./plot-core.js";
import {
  addCorner,
  chooseCorner,
  closeTrace,
  dropCorner,
  EMPTY_TRACE,
  moveCorner,
  stillHeld,
  traceClick,
  traceFirstCorner,
  traceKey,
  traceOfPlot,
  tracePlotCommand,
  type TraceState,
} from "./trace.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);
let core: PlotCore;
beforeAll(async () => {
  core = testPlotCore(await loadCore(await readFile(wasm)));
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

/** B0.27 R21: the corners corrected by hand, before Apply and on a plot already held. */
describe("the corners corrected by hand", () => {
  const four = (): TraceState => ({
    places: [p(1, 1), p(1, 2), p(2, 2), p(2, 1)],
    closed: true,
  });
  /** 20 by 20 m; its north side is a half circle outwards; its first side faces a road. */
  const plot: Plot = {
    outline: [
      [0, 0, 0],
      [20, 0, 0],
      [20, 20, 1],
      [0, 20, 0],
    ],
    edges: [{ role: "front", road_width: 9 }, { role: "side" }, { role: "rear" }, { role: "side" }],
  };
  const placed = async (points: [number, number][]) =>
    (await core.toGeo({ pin: PIN, points })).places;
  const held = async (of: Plot = plot) =>
    traceOfPlot(of, PIN, await placed(of.outline.map(([x, y]) => [x, y])));

  test("a corner is moved, added and removed, while tracing and after closing", () => {
    expect(moveCorner(four(), 1, p(1, 3)).places).toEqual([p(1, 1), p(1, 3), p(2, 2), p(2, 1)]);
    // Added on the last side, so it stands at the end.
    expect(addCorner(four(), 3, p(1.5, 1)).places.at(-1)).toEqual(p(1.5, 1));
    expect(addCorner(four(), 0, p(1, 1.5)).places[1]).toEqual(p(1, 1.5));
    expect(dropCorner(four(), 1).places).toEqual([p(1, 1), p(2, 2), p(2, 1)]);
    const open = { places: [p(1, 1), p(1, 2)], closed: false };
    expect(moveCorner(open, 0, p(0, 0)).places).toEqual([p(0, 0), p(1, 2)]);
    expect(dropCorner(open, 1).places).toEqual([p(1, 1)]);
  });

  test("a closed outline keeps three corners at least", () => {
    const three = dropCorner(four(), 0);
    expect(dropCorner(three, 0)).toBe(three);
  });

  test("the corner chosen is the one that was moved or added, and none after one is removed", () => {
    expect(chooseCorner(four(), 2).chosen).toBe(2);
    expect(moveCorner(four(), 1, p(1, 3)).chosen).toBe(1);
    expect(addCorner(four(), 1, p(1, 3)).chosen).toBe(2);
    expect(dropCorner(chooseCorner(four(), 2), 2).chosen).toBeUndefined();
  });

  test("a held plot not touched is no unfinished work, and gives itself back exactly", async () => {
    const t = await held();
    expect(t.untouched).toBe(true);
    expect(chooseCorner(t, 1).untouched).toBe(true);
    const closed = await closeTrace(core, PIN, t.places, t.held);
    expect(closed.outline).toEqual(plot.outline);
    // By hand: 400 + pi * 100 / 2.
    expect(Math.abs(closed.area - (400 + Math.PI * 50))).toBeLessThan(1e-6);
    expect(moveCorner(t, 0, p(1, 1)).untouched).not.toBe(true);
  });

  test("one corner moved: every other corner stays exactly, and a curve stays a curve", async () => {
    const [to] = await placed([[-5, 0]]);
    const t = moveCorner(await held(), 0, to ?? PIN);
    const closed = await closeTrace(core, PIN, t.places, t.held);
    expect(closed.outline.slice(1)).toEqual(plot.outline.slice(1));
    expect(Math.abs((closed.outline[0]?.[0] ?? NaN) + 5)).toBeLessThan(1e-6);
    // By hand: the triangle (-5,0) (0,0) (0,20) is 50 m2 more.
    expect(Math.abs(closed.area - (450 + Math.PI * 50))).toBeLessThan(1e-3);
    expect(tracePlotCommand(closed, t).from_edges).toEqual(plot.outline.map((_, i) => [i]));
  });

  test("each side says which sides it came from; a cut curve is straight", async () => {
    const [mid] = await placed([[10, -4]]);
    const t = addCorner(await held(), 0, mid ?? PIN);
    const closed = await closeTrace(core, PIN, t.places, t.held);
    expect(closed.outline).toHaveLength(5);
    expect(tracePlotCommand(closed, t).from_edges).toEqual([[0], [0], [1], [2], [3]]);
    const less = dropCorner(await held(), 3);
    const triangle = await closeTrace(core, PIN, less.places, less.held);
    expect(triangle.outline).toEqual([
      [0, 0, 0],
      [20, 0, 0],
      [20, 20, 0],
    ]);
    expect(tracePlotCommand(triangle, less).from_edges).toEqual([[0], [1], [2, 3]]);
    // The first corner taken out joins the last side to the first one.
    expect(dropCorner(await held(), 0).held?.map((h) => h.from)).toEqual([[1], [2], [3, 0]]);
  });

  test("a corner taken out and put back gives both sides back what they were", async () => {
    const less = dropCorner(await held(), 1);
    expect(less.held?.map((h) => h.from)).toEqual([[0, 1], [2], [3]]);
    const again = addCorner(less, 0, p(1, 1));
    expect(again.held?.map((h) => h.from)).toEqual([[0], [1], [2], [3]]);
    // One added and taken out again: its side is named once.
    const same = dropCorner(addCorner(await held(), 2, p(1, 1)), 3);
    expect(same.held?.map((h) => h.from)).toEqual([[0], [1], [2], [3]]);
  });

  test("a surveyed plot stays a surveyed one until its last corner is moved", async () => {
    const entry = { method: "bearings", misclosure: 0.04, closing: "compass" } as const;
    let t = await held({ ...plot, entry });
    for (const [i, place] of t.places.entries()) {
      const closed = await closeTrace(core, PIN, t.places, t.held);
      expect(tracePlotCommand(closed, t).entry).toEqual(entry);
      t = moveCorner(t, i, place);
    }
    const closed = await closeTrace(core, PIN, t.places, t.held);
    expect(tracePlotCommand(closed, t).entry?.method).toBe("trace");
  });

  test("a correction holds only while the plot and the pin it began from stand", async () => {
    const t = moveCorner(await held(), 0, p(1, 1));
    expect(stillHeld(t, plot, PIN)).toBe(true);
    expect(stillHeld(t, plot, p(1, 1))).toBe(false);
    expect(stillHeld(t, { ...plot, outline: plot.outline.slice(1) }, PIN)).toBe(false);
    expect(stillHeld(t, null, PIN)).toBe(false);
    expect(stillHeld(four(), null, null)).toBe(true);
  });
});
