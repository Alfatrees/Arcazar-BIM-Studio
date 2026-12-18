/**
 * B0.18 T22, fault F9: where a room's labels stand. Expected positions worked by hand, in pixels.
 */
import { describe, expect, it } from "vitest";
import { boxAt, clearOfGrips, extent, labelFit, overlaps, sideLabelAt, within } from "./labels.js";
import type { Point } from "./rooms.js";

// A room 200 px wide and 100 px deep on the screen, its corners (0, 0) to (200, 100).
const corners: Point[] = [
  [0, 100],
  [200, 100],
  [200, 0],
  [0, 0],
];
const room = extent(corners);
const centre: Point = [100, 50];

describe("room labels", () => {
  it("boxes, extents and overlaps", () => {
    expect(boxAt([10, 20], [40, 10])).toEqual({ left: -10, top: 15, right: 30, bottom: 25 });
    expect(room).toEqual({ left: 0, top: 0, right: 200, bottom: 100 });
    expect(within(boxAt(centre, [80, 30]), room)).toBe(true);
    expect(within(boxAt(centre, [210, 30]), room)).toBe(false);
    expect(overlaps(boxAt([0, 0], [10, 10]), boxAt([9, 0], [10, 10]))).toBe(true);
    expect(overlaps(boxAt([0, 0], [10, 10]), boxAt([10, 0], [10, 10]))).toBe(false);
  });

  it("a side's length stands inside the room, off the side by half its depth and a grip", () => {
    // The bottom side, (0, 100) to (200, 100): middle (100, 100); a 40 × 14 label with an 8 px
    // gap stands 14 / 2 + 8 = 15 px up, at (100, 85).
    expect(sideLabelAt([0, 100], [200, 100], centre, [40, 14], 8, room, [])).toEqual([100, 85]);
    // The right side, (200, 100) to (200, 0): middle (200, 50); 40 / 2 + 8 = 28 px left.
    expect(sideLabelAt([200, 100], [200, 0], centre, [40, 14], 8, room, [])).toEqual([172, 50]);
  });

  it("a side's length is left out when it does not fit or would sit on another label", () => {
    // Along the right side (100 px) a label 14 px deep needs 14 + 2 × 8 = 30: it fits; a side
    // of 25 px does not.
    const short = extent([
      [0, 0],
      [100, 25],
    ]);
    expect(sideLabelAt([100, 25], [100, 0], [50, 12.5], [40, 14], 8, short, [])).toBeNull();
    // A label wider than the room's extent leaves it.
    expect(sideLabelAt([0, 100], [200, 100], centre, [40, 120], 8, room, [])).toBeNull();
    // On the name's box it is left out: a name 120 × 60 at the centre reaches down to
    // y = 50 + 30 = 80, below the length's top edge, 85 − 7 = 78.
    const name = boxAt(centre, [120, 60]);
    expect(sideLabelAt([0, 100], [200, 100], centre, [40, 14], 8, room, [name])).toBeNull();
  });
});

describe("what a room's label shows", () => {
  // Padding 12 × 4; the name 70 × 15, the area 50 × 15. Stacked: 12 + 70 = 82 wide and
  // 4 + 15 + 15 = 34 deep; the name alone 82 × 19; the area alone 62 × 19.
  const parts = {
    pad: [12, 4] as [number, number],
    name: [70, 15] as [number, number],
    area: [50, 15] as [number, number],
  };
  const roomOf = (w: number, h: number) => boxAt([0, 0], [w, h]);
  it("shows as much as fits", () => {
    expect(labelFit(roomOf(90, 40), [0, 0], parts)).toEqual({ fit: "full", size: [82, 34] });
    expect(labelFit(roomOf(90, 30), [0, 0], parts)).toEqual({ fit: "name", size: [82, 19] });
    expect(labelFit(roomOf(70, 40), [0, 0], parts)).toEqual({ fit: "area", size: [62, 19] });
    expect(labelFit(roomOf(50, 40), [0, 0], parts)).toEqual({ fit: "none", size: [0, 0] });
  });
  it("the selected room's label, a grip, never drops its area for the name", () => {
    // A wide, shallow room, 90 × 30: the name alone (82 × 19) fits, the stack (82 × 34) does
    // not. Selected, the label keeps the area (62 × 19) rather than the name.
    expect(labelFit(roomOf(90, 30), [0, 0], parts, true)).toEqual({ fit: "area", size: [62, 19] });
  });
  it("the selected room's label, a grip, keeps its area", () => {
    expect(labelFit(roomOf(50, 40), [0, 0], parts, true)).toEqual({ fit: "area", size: [62, 19] });
  });
});

describe("the selected room's label, clear of its grips (F24)", () => {
  // A toilet of 1.5 × 2.0 m at 28.4 px a metre (1:133): 42.6 × 56.8 px, centred on (0, 0). Its
  // grips are 8 px squares at the corners and at the middles of the sides. Its area label is
  // 53 × 20 px, wider than the room.
  const room = boxAt([0, 0], [42.6, 56.8]);
  const gap = 8;
  const grips = [
    [-21.3, -28.4],
    [0, -28.4],
    [21.3, -28.4],
    [21.3, 0],
    [21.3, 28.4],
    [0, 28.4],
    [-21.3, 28.4],
    [-21.3, 0],
  ].map((p) => boxAt(p as [number, number], [gap, gap]));
  const size: [number, number] = [53, 20];
  it("stays in the middle when no grip touches it", () => {
    expect(clearOfGrips([0, 0], [30, 20], grips, room, gap)).toEqual([0, 0]);
  });
  it("moves up off the side grips' line when they would cover it", () => {
    // At the middle the side grips (x ±21.3) cross the label (x ±26.5). Lifted by half its
    // depth and half a grip, 10 + 4 = 14 px: from y -24 to -4, between the top grip (to -24.4)
    // and the side grips (from -4).
    const at = clearOfGrips([0, 0], size, grips, room, gap);
    expect(at).toEqual([0, -14]);
    for (const g of grips) expect(overlaps(boxAt(at, size), g)).toBe(false);
  });
  it("stands above the room's top grips when there is no room inside", () => {
    // A room 42.6 × 30 px: a lift of 14 px would reach the top grip; the label stands above
    // the room, its bottom a grip's size above the top side: -15 - 8 - 10 = -33.
    const flat = boxAt([0, 0], [42.6, 30]);
    const flatGrips = [
      [-21.3, -15],
      [0, -15],
      [21.3, -15],
      [21.3, 0],
      [21.3, 15],
      [0, 15],
      [-21.3, 15],
      [-21.3, 0],
    ].map((p) => boxAt(p as [number, number], [gap, gap]));
    const at = clearOfGrips([0, 0], size, flatGrips, flat, gap);
    expect(at).toEqual([0, -33]);
    for (const g of flatGrips) expect(overlaps(boxAt(at, size), g)).toBe(false);
  });
});
