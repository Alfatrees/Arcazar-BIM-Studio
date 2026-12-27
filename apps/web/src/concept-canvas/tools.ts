/**
 * B0.5 T18: the plan's tools and the commands they make. Each Concept control of the registry
 * that works now is one of these tools; placing, promoting and deleting each make one command.
 */
import type { Entry, ObjectAnswer, RawCommand, SketchAdd } from "../state/generated/core-api.js";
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
  | "stretch"
  | "section"
  | "elevation";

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
  "view.views.section-line": "section",
  "view.views.elevation-line": "elevation",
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

/** A new element's name: `base` when no element has it, else the first free of "Box 2", "Box 3"
 * and so on, so no two entries of a list, such as the Level list, read the same (V14 of B0.8). */
export function freshName(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base} ${String(n)}`)) n++;
  return `${base} ${String(n)}`;
}

/** The names the model's elements have: a sketch's label, any other element's name. */
export function namesOf(objects: readonly { answer?: ObjectAnswer }[]): Set<string> {
  const names = new Set<string>();
  for (const { answer } of objects) {
    const p = answer?.parameters as { name?: unknown; label?: unknown } | null | undefined;
    const name = p?.name ?? p?.label;
    if (typeof name === "string") names.add(name);
  }
  return names;
}

export function addBox(id: string, centre: Point, o: BoxOptions, label = "Box"): RawCommand {
  return add({
    id,
    parent: "site",
    label,
    shape: {
      box: { centre, width: o.width, depth: o.depth, rotation: 0, floor_height: o.floorHeight },
    },
  });
}

export function addBubble(id: string, centre: Point, area: number, label = "Bubble"): RawCommand {
  return add({ id, parent: "site", label, shape: { bubble: { centre, area } } });
}

export function addFree(
  id: string,
  points: Point[],
  floorHeight = 3,
  label = "Free shape",
): RawCommand {
  return add({
    id,
    parent: "site",
    label,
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
 * plan's model changes. `mark` is the last entry of the core's history when the room was sent,
 * `own` the room's own entry, `after` the history from the entry after `mark`. The corner is kept
 * only when the one change since the room was sent is that room: an Undo, a Redo or any other
 * change before or after it drops the corner (F15).
 */
export function keepsCorner(mark: number | null, own: number | null, after: Entry[]): boolean {
  return (
    mark !== null &&
    own === mark + 1 &&
    after.length === 1 &&
    after[0]?.sequence === own &&
    after[0].kind === "command"
  );
}

/** The last entry of the core's history, read `limit` entries at a time from entry `from`; 0
 * when it is empty. */
export async function lastSequence(
  page: (from: number, limit: number) => Promise<Entry[]>,
  from: number,
  limit: number,
): Promise<number> {
  let last = Math.max(0, from - 1);
  for (;;) {
    const entries = await page(last + 1, limit);
    last = entries.at(-1)?.sequence ?? last;
    if (entries.length < limit) return last;
  }
}
