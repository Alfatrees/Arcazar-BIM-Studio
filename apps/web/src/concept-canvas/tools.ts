/**
 * B0.5 T18: the plan's tools and the commands they make. Each Concept control of the registry
 * that works now is one of these tools; placing, promoting and deleting each make one command.
 */
import type { Entry, RawCommand, SketchAdd } from "../state/generated/core-api.js";
import type { Point } from "./snap.js";

export type Tool =
  | "select"
  | "move"
  | "rotate"
  | "delete"
  | "measure"
  | "box"
  | "bubble"
  | "free"
  | "corner"
  | "promote"
  | "stretch";

/** Each registry control that is a plan tool, by its id. */
const TOOLS: Record<string, Tool> = {
  "concept.edit.select": "select",
  "home.select.select": "select",
  "concept.edit.move": "move",
  "home.modify.move": "move",
  "concept.edit.rotate": "rotate",
  "home.modify.rotate": "rotate",
  "concept.edit.delete": "delete",
  "home.modify.delete": "delete",
  "concept.edit.measure": "measure",
  "home.measure.measure": "measure",
  "concept.sketch.box": "box",
  "concept.sketch.bubble": "bubble",
  "concept.sketch.free-shape": "free",
  "concept.shape.move-a-corner": "corner",
  "concept.promote-to.block": "promote",
  "home.modify.stretch": "stretch",
};

/** The plan tool of the armed control; Select when none is armed; null for other tools. */
export function toolOf(control: string | null): Tool | null {
  if (control === null) return "select";
  return TOOLS[control] ?? null;
}

const add = (args: SketchAdd): RawCommand => ({ name: "sketch.add", version: 1, args });

export interface BoxOptions {
  width: number;
  depth: number;
  floorHeight: number;
}

export function addBox(id: string, centre: Point, o: BoxOptions): RawCommand {
  return add({
    id,
    parent: "site",
    label: "Box",
    shape: {
      box: { centre, width: o.width, depth: o.depth, rotation: 0, floor_height: o.floorHeight },
    },
  });
}

export function addBubble(id: string, centre: Point, area: number): RawCommand {
  return add({ id, parent: "site", label: "Bubble", shape: { bubble: { centre, area } } });
}

export function addFree(id: string, points: Point[], floorHeight = 3): RawCommand {
  return add({
    id,
    parent: "site",
    label: "Free shape",
    shape: {
      free: {
        outline: points.map(([x, y]): [number, number, number] => [x, y, 0]),
        floor_height: floorHeight,
      },
    },
  });
}

/** `sketch.promote` to a block, at version 2: the block comes with one level per floor (B0.18
 * R1, R10), so its floors are offered in the Level list. */
export function promote(id: string): RawCommand {
  return { name: "sketch.promote", version: 2, args: { id, kind: "block" } };
}

export function remove(id: string): RawCommand {
  return { name: "object.delete", version: 1, args: { id } };
}

/** A new object's identity: 32 lower-case hex digits. */
export function newId(): string {
  return crypto.randomUUID().replace(/-/g, "");
}

/** The corners of a free shape clicked so far. */
export interface FreeDrawing {
  points: Point[];
}

export const EMPTY_FREE: FreeDrawing = { points: [] };

/**
 * One click while drawing a free shape. A click within `reach` metres of the first corner, once
 * there are three, closes the shape; a click on the last corner again is ignored.
 */
export function freeClick(
  s: FreeDrawing,
  p: Point,
  reach: number,
): { state: FreeDrawing; closed: Point[] | null } {
  const first = s.points[0];
  if (
    first !== undefined &&
    s.points.length >= 3 &&
    Math.hypot(p[0] - first[0], p[1] - first[1]) <= reach
  ) {
    return { state: EMPTY_FREE, closed: s.points };
  }
  const last = s.points[s.points.length - 1];
  if (last !== undefined && last[0] === p[0] && last[1] === p[1]) return { state: s, closed: null };
  return { state: { points: [...s.points, p] }, closed: null };
}

/**
 * Review of pull request 160: whether the Room tool keeps its pending first corner when the
 * plan's model changes. `own` is the history entry of the room this tool last placed, `after`
 * the core's history from that entry on. The corner is kept only when that room is the one
 * change since: an Undo, a Redo or any other command after it drops the corner (F15).
 */
export function keepsCorner(own: number | null, after: Entry[]): boolean {
  return (
    own !== null && after.length === 1 && after[0]?.sequence === own && after[0].kind === "command"
  );
}
