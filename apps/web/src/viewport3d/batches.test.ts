/**
 * B0.5 T21 and T22: objects of one kind are drawn in one call (V10, V19). The batches must hold
 * exactly the core's triangles and lines of their objects, in order, nothing else; leave out
 * what is asked; and name the object a picked triangle belongs to.
 */
import { describe, expect, test } from "vitest";
import type { DrawnObject, ModelSnapshot } from "../state/modelView.js";
import { batches, objectAt, objectGeometry, reportOf } from "./batches.js";

/** A drawn object with its ranges; the numbers below are made up by hand, not by the core. */
function drawn(
  id: string,
  kind: string,
  vertices: [number, number],
  triangles: [number, number],
  segments: [number, number],
): DrawnObject {
  return { id, kind, base: 0, floors: 1, height: 3, vertices, triangles, segments };
}

// Three objects: a plot (1 triangle, 1 segment), box a (2 triangles, 2 segments), box b
// (1 triangle, 1 segment). Positions: 7 vertices, x = vertex number. Lines: 4 segments, each
// segment's six numbers are its number repeated.
const SNAPSHOT: ModelSnapshot = {
  hash: "h",
  revision: 1,
  positions: new Float32Array([0, 0, 0, 1, 0, 0, 2, 0, 0, 3, 0, 0, 4, 0, 0, 5, 0, 0, 6, 0, 0]),
  indices: new Uint32Array([0, 1, 2, 3, 4, 5, 3, 5, 4, 6, 5, 4]),
  lines: new Float32Array([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3]),
  objects: [
    drawn("plot", "plot", [0, 3], [0, 3], [0, 1]),
    drawn("a", "box", [3, 3], [3, 6], [1, 2]),
    drawn("b", "box", [4, 3], [9, 3], [3, 1]),
  ],
  totals: {},
};

describe("batches", () => {
  test("one batch per kind, in the order the kinds first appear, with every object's data", () => {
    const all = batches(SNAPSHOT);
    expect(all.map((b) => [b.kind, b.ids])).toEqual([
      ["plot", ["plot"]],
      ["box", ["a", "b"]],
    ]);
    const box = all[1];
    if (box === undefined) throw new Error("no box batch");
    // a's corners 3,4,5,3,5,4 then b's 6,5,4; one shared position array.
    expect([...(box.fill.getIndex()?.array ?? [])]).toEqual([3, 4, 5, 3, 5, 4, 6, 5, 4]);
    expect(box.fill.getAttribute("position").count).toBe(7);
    // a's segments 1 and 2, then b's segment 3.
    expect([...box.lines.getAttribute("position").array]).toEqual([
      1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3,
    ]);
  });

  test("leaves out the objects asked, and a kind left empty has no batch", () => {
    const some = batches(SNAPSHOT, new Set(["a", "plot"]));
    expect(some.map((b) => [b.kind, b.ids])).toEqual([["box", ["b"]]]);
    expect([...(some[0]?.fill.getIndex()?.array ?? [])]).toEqual([6, 5, 4]);
  });

  test("names the object of a picked triangle", () => {
    const box = batches(SNAPSHOT)[1];
    if (box === undefined) throw new Error("no box batch");
    // Triangles 0 and 1 are a's, triangle 2 is b's.
    expect([0, 1, 2].map((f) => objectAt(box, f))).toEqual(["a", "a", "b"]);
    expect(objectAt(box, 3)).toBeUndefined();
  });

  test("reports one object's triangles and lines as the batch holds them", () => {
    const box = batches(SNAPSHOT)[1];
    if (box === undefined) throw new Error("no box batch");
    // b's corners 6, 5, 4 have x = 6, 5, 4; its segment is number 3.
    expect(reportOf(box, "b")).toEqual({
      triangles: [6, 0, 0, 5, 0, 0, 4, 0, 0],
      lines: [3, 3, 3, 3, 3, 3],
    });
  });

  test("one object alone, for a drag's preview", () => {
    const g = objectGeometry(SNAPSHOT, "a");
    expect([...(g?.fill.getIndex()?.array ?? [])]).toEqual([3, 4, 5, 3, 5, 4]);
    expect(g?.lines.getAttribute("position").count).toBe(4);
    expect(objectGeometry(SNAPSHOT, "none")).toBeUndefined();
  });
});
