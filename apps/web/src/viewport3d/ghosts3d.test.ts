/** B0.27 R17: each change of a proposal has lines of its own in 3D, the core's and no other. */
import { LineBasicMaterial, LineDashedMaterial, Mesh } from "three";
import { describe, expect, it, vi } from "vitest";
import { dropGhost, ghostLines } from "./ghosts3d.js";

vi.mock("./sceneData.js", () => ({ tokenColour: () => "#000000", tokenNumber: () => 0.5 }));

type Shown = Parameters<typeof ghostLines>[0];
const ghost = (change: Shown["change"], faces: Shown["element"]["faces"] = []): Shown => ({
  change,
  element: {
    id: "a",
    kind: "block",
    name: "House",
    rings: [],
    lines: [
      [0, 0, 0, 3, 0, 0],
      [3, 0, 0, 3, 4, 0],
    ],
    faces,
    base: 0,
    height: 0,
    floors: 0,
  },
});
const FACE: Shown["element"]["faces"] = [[0, 0, 0, 3, 0, 0, 3, 4, 0]];

describe("a ghost in 3D", () => {
  it("has the core's lines, and a line of its own for each change", () => {
    const [added, changed, removed] = (["added", "changed", "removed"] as const).map((c) =>
      ghostLines(ghost(c)),
    );
    expect([...(added?.geometry.getAttribute("position").array ?? [])]).toEqual([
      0, 0, 0, 3, 0, 0, 3, 0, 0, 3, 4, 0,
    ]);
    expect(added?.material).toBeInstanceOf(LineBasicMaterial);
    expect(added?.material).not.toBeInstanceOf(LineDashedMaterial);
    const dash = (l: typeof changed) => (l?.material as LineDashedMaterial).dashSize;
    expect(changed?.material).toBeInstanceOf(LineDashedMaterial);
    expect(removed?.material).toBeInstanceOf(LineDashedMaterial);
    expect(dash(changed)).not.toBe(dash(removed));
    // Without the lengths along the line a dash is not drawn.
    expect(changed?.geometry.getAttribute("lineDistance").count).toBe(4);
  });
  it("has faces where the element stays and has a height, and none where it goes", () => {
    const faces = (c: Shown) => ghostLines(c).children.filter((x) => x instanceof Mesh).length;
    expect(faces(ghost("added", FACE))).toBe(1);
    expect(faces(ghost("changed", FACE))).toBe(1);
    expect(faces(ghost("removed", FACE))).toBe(0);
    expect(faces(ghost("added"))).toBe(0);
  });
  it("gives back everything it took", () => {
    const l = ghostLines(ghost("added", FACE));
    const gone = vi.fn();
    const [side] = l.children.filter((x) => x instanceof Mesh);
    for (const part of [l.geometry, l.material, side?.geometry, side?.material])
      (part as LineBasicMaterial).addEventListener("dispose", gone);
    dropGhost(l);
    expect(gone).toHaveBeenCalledTimes(4);
  });
});
