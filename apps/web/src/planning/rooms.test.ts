/**
 * B0.18 R48 and R10: rooms moved and reshaped by a drag, and the rooms the plan shows on the floor
 * chosen in the Level list. Expected values are worked out by hand beside each check.
 */
import { describe, expect, test } from "vitest";
import type { Conflict } from "../state/generated/core-api.js";
import {
  draggedOutline,
  nudge,
  reshapeCommand,
  roomHandles,
  steadied,
  type Vertex,
} from "./rooms.js";
import { carried, shownRooms, type GridRow, type LevelRow, type SpaceRow } from "./store.js";

/** The V39 rectangle, (0, 0) to (4, 3), corners anticlockwise from the south-west. */
const RECT: Vertex[] = [
  [0, 0, 0],
  [4, 0, 0],
  [4, 3, 0],
  [0, 3, 0],
];

describe("a drag on a room", () => {
  test("moving takes every corner along: 1 m east gives x from 1 to 5", () => {
    expect(draggedOutline(RECT, "move", [1, 0])).toEqual([
      [1, 0, 0],
      [5, 0, 0],
      [5, 3, 0],
      [1, 3, 0],
    ]);
  });

  test("a corner takes only that corner", () => {
    expect(draggedOutline(RECT, "corner2", [1, 2])).toEqual([
      [0, 0, 0],
      [4, 0, 0],
      [5, 5, 0],
      [0, 3, 0],
    ]);
  });

  test("the east side (side 1, from (4, 0) to (4, 3)) moves square to itself only", () => {
    // Travel (1, 0.4): the side runs north, so only the 1 m east moves it; the 0.4 m is along it.
    const out = draggedOutline(RECT, "side1", [1, 0.4]);
    expect(out[0]).toEqual([0, 0, 0]);
    expect(out[3]).toEqual([0, 3, 0]);
    for (const [v, x, y] of [
      [out[1], 5, 0],
      [out[2], 5, 3],
    ] as const) {
      expect(Math.abs((v?.[0] ?? NaN) - x)).toBeLessThan(1e-12);
      expect(Math.abs((v?.[1] ?? NaN) - y)).toBeLessThan(1e-12);
    }
  });

  test("the last side joins the last corner to the first", () => {
    // Side 3 runs from (0, 3) to (0, 0): 1 m west moves corners 3 and 0.
    const out = draggedOutline(RECT, "side3", [-1, 0]);
    expect(out.map((v) => v[0])).toEqual([-1, 4, 4, -1]);
  });

  test("an arc's bulge stays with its corner", () => {
    const arc: Vertex[] = [
      [0, 0, 0.5],
      [4, 0, 0],
      [4, 3, 0],
    ];
    expect(draggedOutline(arc, "move", [1, 1])[0]).toEqual([1, 1, 0.5]);
  });

  test("the grips are the corners, then the middle of each side", () => {
    expect(roomHandles(RECT).map((h) => [h.id, h.at])).toEqual([
      ["corner0", [0, 0]],
      ["corner1", [4, 0]],
      ["corner2", [4, 3]],
      ["corner3", [0, 3]],
      ["side0", [2, 0]],
      ["side1", [4, 1.5]],
      ["side2", [2, 3]],
      ["side3", [0, 1.5]],
    ]);
  });

  test("an arrow key is a travel of the plan's step; other keys are none", () => {
    expect(nudge("ArrowRight", 0.1)).toEqual([0.1, 0]);
    expect(nudge("ArrowDown", 0.25)).toEqual([0, -0.25]);
    expect(nudge("a", 0.1)).toBeNull();
  });

  test("the drag becomes one space.reshape", () => {
    expect(reshapeCommand("r", RECT)).toEqual({
      name: "space.reshape",
      version: 1,
      args: { id: "r", outline: RECT },
    });
  });
});

describe("the rooms the plan shows", () => {
  const level = (id: string, block: string, elevation: number): LevelRow => ({
    id,
    block,
    label: `${block}, ${id}`,
    elevation,
  });
  const room = (id: string, on: string): SpaceRow => ({
    id,
    level: on,
    area: 1,
    elevation: 0,
    name: id,
  });
  const levels = [level("g", "A", 0), level("l1", "A", 3), level("g2", "B", 0)];
  const spaces = [room("r-g", "g"), room("r-l1", "l1"), room("r-g2", "g2")];
  const ids = (chosen: string) => shownRooms({ levels, spaces }, chosen).map((s) => s.id);

  test("with no floor chosen, each block's lowest floor", () => {
    expect(ids("")).toEqual(["r-g", "r-g2"]);
  });

  test("with a floor chosen, that floor on its block and the lowest on the others", () => {
    expect(ids("l1")).toEqual(["r-l1", "r-g2"]);
  });
});

/**
 * B0.18 T22, the owner's fault O1: while block A is dragged on the plan, its grid and the rooms on
 * its levels are drawn through the same preview as the block; block B's are not. The preview here
 * moves 3 m east and 4 m south: (x, y) becomes (x + 3, y − 4); heights are kept.
 */
describe("a block's grid and rooms carried by its drag preview", () => {
  const levels: LevelRow[] = [
    { id: "g", block: "A", label: "A, g", elevation: 0 },
    { id: "l1", block: "A", label: "A, l1", elevation: 3 },
    { id: "g2", block: "B", label: "B, g2", elevation: 0 },
  ];
  const room = (id: string, on: string): SpaceRow => ({
    id,
    level: on,
    area: 12,
    elevation: 0,
    name: id,
    outline: [
      [0, 0, 3],
      [4, 0, 3],
      [4, 3, 3],
    ],
  });
  const spaces = [room("r-g", "g"), room("r-l1", "l1"), room("r-g2", "g2")];
  const grid = (id: string, block: string): GridRow => ({
    id,
    block,
    across: [4],
    along: [5],
    lines: [
      { axis: "across", label: "1", offset: 0, start: [5, 11], end: [5, 19], bubbles: [[5, 10]] },
    ],
  });
  const grids = [grid("grid-a", "A"), grid("grid-b", "B")];
  const through = ([x, y]: [number, number]): [number, number] => [x + 3, y - 4];
  const conflict = (space: string, point: [number, number]): Conflict => ({
    distance: 0.1,
    grid: "grid-a",
    message: "",
    point,
    severity: "note",
    space,
  });
  const conflicts = [conflict("r-g", [1, 2]), conflict("r-g2", [1, 2])];

  test("block A's grid and the rooms on both its levels move; block B's stay", () => {
    const c = carried({ levels, spaces, grids, conflicts }, { block: "A", through });
    expect(c.spaces.map((s) => s.outline?.[0])).toEqual([
      [3, -4, 3],
      [3, -4, 3],
      [0, 0, 3],
    ]);
    expect(c.grids[0]?.lines[0]).toMatchObject({ start: [8, 7], end: [8, 15], bubbles: [[8, 6]] });
    expect(c.grids[1]).toBe(grids[1]);
    expect(c.spaces[2]).toBe(spaces[2]);
    // A conflict marker on a carried room goes with it; one on block B's room stays.
    expect(c.conflicts.map((k) => k.point)).toEqual([
      [4, -2],
      [1, 2],
    ]);
  });

  test("a turned block turns its rooms and grid: a quarter turn about (0, 0)", () => {
    // (x, y) becomes (−y, x): the room's corner (4, 0) goes to (0, 4); line 1's start (5, 11) to
    // (−11, 5).
    const turn = ([x, y]: [number, number]): [number, number] => [-y, x];
    const c = carried({ levels, spaces, grids, conflicts }, { block: "A", through: turn });
    expect(c.spaces[0]?.outline?.[1]).toEqual([-0, 4, 3]);
    expect(c.grids[0]?.lines[0]?.start).toEqual([-11, 5]);
  });

  test("with no block dragged, nothing changes", () => {
    const c = carried({ levels, spaces, grids, conflicts }, null);
    expect(c.spaces).toBe(spaces);
    expect(c.grids).toBe(grids);
    expect(c.conflicts).toBe(conflicts);
  });
});

/** B0.26, backlog 71: the hand shakes by a pixel or two; a side dragged along its own line stays
 * straight. RECT's corner 2, (4, 3), lines up with corner 1 across (x 4) and corner 3 along (y 3). */
describe("a corner that lined up before the drag", () => {
  test("keeps an axis whose travel is under 3 px, and takes a travel of 3 px or more", () => {
    expect(steadied(RECT, "corner2", [1, 0.1], [20, 2])).toEqual([1, 0]);
    expect(steadied(RECT, "corner2", [0.1, 1], [-2, 20])).toEqual([0, 1]);
    expect(steadied(RECT, "corner2", [1, 0.15], [20, 3])).toEqual([1, 0.15]);
  });

  test("a corner that did not line up, a side and the whole room take the travel as it is", () => {
    // Corner 1 moved to (5, 1): it shares neither x nor y with (0, 0) or (4, 3).
    const askew = draggedOutline(RECT, "corner1", [1, 1]);
    expect(steadied(askew, "corner1", [1, 0.1], [20, 2])).toEqual([1, 0.1]);
    expect(steadied(RECT, "side1", [1, 0.1], [20, 2])).toEqual([1, 0.1]);
    expect(steadied(RECT, "move", [1, 0.1], [20, 2])).toEqual([1, 0.1]);
  });
});
