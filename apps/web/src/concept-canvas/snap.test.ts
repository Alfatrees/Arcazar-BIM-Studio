/**
 * B0.5 T17: snapping. A pointer near a corner snaps to it, near an edge to the grid point
 * along that edge, else to the site's grid. Snapping reads the person's input; it computes no
 * part of the model.
 */
import { describe, expect, test } from "vitest";
import { gridStep, snapAngle, snapLength, snapPoint, type SnapTargets } from "./snap.js";

// F2 as targets: corners and edges.
const F2: SnapTargets = {
  vertices: [
    [0, 0],
    [30, 0],
    [30, 40],
    [0, 40],
  ],
  edges: [
    [
      [0, 0],
      [30, 0],
    ],
    [
      [30, 0],
      [30, 40],
    ],
    [
      [30, 40],
      [0, 40],
    ],
    [
      [0, 40],
      [0, 0],
    ],
  ],
};

describe("grid step", () => {
  test("the smallest round step at least 8 px apart", () => {
    // 12 px per metre: 0.5 m is 6 px (too close), 1 m is 12 px.
    expect(gridStep(12)).toBe(1);
    // 40 px per metre: 0.1 m is 4 px, 0.25 m is 10 px.
    expect(gridStep(40)).toBe(0.25);
    // 1 px per metre: 5 m is 5 px, 10 m is 10 px.
    expect(gridStep(1)).toBe(10);
  });
});

describe("snap a point", () => {
  test("to a corner within reach", () => {
    // 12 px per metre: (0.4, 0.3) is 0.5 m = 6 px from (0, 0), inside 10 px.
    expect(snapPoint([0.4, 0.3], F2, 12, true)).toEqual({ point: [0, 0], kind: "vertex" });
  });

  test("to the grid along an edge", () => {
    // (10.03, 0.02) is 0.24 px from the south edge; along it, 10.03 m rounds to 10 m.
    expect(snapPoint([10.03, 0.02], F2, 12, true)).toEqual({ point: [10, 0], kind: "edge" });
  });

  test("to the grid elsewhere", () => {
    expect(snapPoint([15.3, 19.6], F2, 12, true)).toEqual({ point: [15, 20], kind: "grid" });
    // 40 px per metre, a 0.25 m grid: 6.1 → 6, 5.9 → 6.
    expect(snapPoint([6.1, 5.9], { vertices: [], edges: [] }, 40, true)).toEqual({
      point: [6, 6],
      kind: "grid",
    });
  });

  test("decimal grid steps give exact decimals", () => {
    // 100 px per metre: a 0.1 m grid. 0.29 → 0.3 exactly, not 0.30000000000000004.
    expect(snapPoint([0.29, 1.71], { vertices: [], edges: [] }, 100, true).point).toEqual([
      0.3, 1.7,
    ]);
  });

  test("a project in feet has a grid of feet and inches", () => {
    // 12 px per metre: 2 feet are 7.3 px, 5 feet 18.3 px. 200 px per metre: 1 inch is 5.1 px.
    expect(gridStep(12, true)).toBeCloseTo(5 * 0.3048, 9);
    expect(gridStep(200, true)).toBeCloseTo(0.0762, 9);
    expect(snapPoint([4.5, 3.1], { vertices: [], edges: [] }, 12, true, true).point).toEqual([
      4.572, 3.048,
    ]);
  });

  test("not at all when snap is off", () => {
    expect(snapPoint([15.3, 19.6], F2, 12, false)).toEqual({ point: [15.3, 19.6], kind: "none" });
  });
});

describe("snap a length or an angle", () => {
  test("lengths to the grid step", () => {
    expect(snapLength(11.97, 1)).toBe(12);
    expect(snapLength(0.31, 0.1)).toBe(0.3);
    expect(snapLength(11.97, null)).toBe(11.97);
  });

  test("angles to 15 degree steps, π / 12 radians", () => {
    // 31° is nearest 30° = 2 × π / 12, which is π / 6 exactly in binary.
    expect(snapAngle((31 * Math.PI) / 180, true)).toBe(Math.PI / 6);
    expect(snapAngle(0.1, false)).toBe(0.1);
  });
});
