/**
 * B0.18 R48 (D-122 item 4): what a drag on a room drawn on the plan means. A room is moved by
 * dragging it, reshaped by dragging a corner or a side, and each drag becomes ONE `space.reshape`
 * on release; the core works out its area. As for the sketch shapes (`gestures.ts` of the plan),
 * reading a drag is reading input: the pointer's travel becomes the corners the command carries.
 */
import type { RawCommand } from "../state/generated/core-api.js";

export type Point = [number, number];
export type Vertex = [number, number, number];

/** A grip of the selected room: one of its corners, or the middle of one of its sides. */
export interface RoomHandle {
  /** `corner<i>` for corner i; `side<i>` for the side from corner i to the next. */
  id: string;
  kind: "corner" | "side";
  at: Point;
}

/** The grips of a room's outline, corners first, then sides, where each is drawn. */
export function roomHandles(outline: Vertex[]): RoomHandle[] {
  const corners = outline.map((v, i): RoomHandle => ({
    id: `corner${String(i)}`,
    kind: "corner",
    at: [v[0], v[1]],
  }));
  const sides = outline.map((v, i): RoomHandle => {
    const w = outline[(i + 1) % outline.length] ?? v;
    return { id: `side${String(i)}`, kind: "side", at: [(v[0] + w[0]) / 2, (v[1] + w[1]) / 2] };
  });
  return [...corners, ...sides];
}

/**
 * The outline after the pointer travelled `by` metres holding `handle`: `move` takes every corner
 * along; `corner<i>` takes that corner; `side<i>` takes both ends of the side, square to it, so
 * the side keeps its direction. Each corner's arc bulge is kept.
 */
export function draggedOutline(outline: Vertex[], handle: string, by: Point): Vertex[] {
  const shift = (v: Vertex, d: Point): Vertex => [v[0] + d[0], v[1] + d[1], v[2]];
  if (handle === "move") return outline.map((v) => shift(v, by));
  const n = outline.length;
  if (handle.startsWith("corner")) {
    const i = Number(handle.slice("corner".length));
    return outline.map((v, k) => (k === i ? shift(v, by) : v));
  }
  if (handle.startsWith("side")) {
    const i = Number(handle.slice("side".length));
    const a = outline[i];
    const b = outline[(i + 1) % n];
    if (a === undefined || b === undefined) return outline;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len === 0) return outline;
    // The unit vector square to the side; the travel along it is what moves the side.
    const across: Point = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    const t = by[0] * across[0] + by[1] * across[1];
    const d: Point = [across[0] * t, across[1] * t];
    return outline.map((v, k) => (k === i || k === (i + 1) % n ? shift(v, d) : v));
  }
  return outline;
}

/**
 * The corners a drag of `handle` moves, by the axis they move along: `move` takes every corner
 * both ways; `corner<i>` takes corner i both ways; `side<i>` takes both ends of the side square to
 * it, so a side running along y moves across (x), one running along x moves along (y), and a
 * slanting side along neither. These are the corners that snap on release (B0.18 T22).
 */
export function movedCorners(
  outline: Vertex[],
  handle: string,
): { across: number[]; along: number[] } {
  const all = outline.map((_, i) => i);
  if (handle === "move") return { across: all, along: all };
  if (handle.startsWith("corner")) {
    const i = [Number(handle.slice("corner".length))];
    return { across: i, along: i };
  }
  if (handle.startsWith("side")) {
    const i = Number(handle.slice("side".length));
    const j = (i + 1) % outline.length;
    const a = outline[i];
    const b = outline[j];
    if (a !== undefined && b !== undefined) {
      if (a[0] === b[0]) return { across: [i, j], along: [] };
      if (a[1] === b[1]) return { across: [], along: [i, j] };
    }
  }
  return { across: [], along: [] };
}

/** One arrow key as a travel of `step` metres, the plan's own step as the sketch grips use;
 * null for any other key. */
export function nudge(key: string, step: number): Point | null {
  const by: Record<string, Point> = {
    ArrowRight: [step, 0],
    ArrowLeft: [-step, 0],
    ArrowUp: [0, step],
    ArrowDown: [0, -step],
  };
  return by[key] ?? null;
}

/** `space.reshape`: the room's new outline. */
export function reshapeCommand(id: string, outline: Vertex[]): RawCommand {
  return { name: "space.reshape", version: 1, args: { id, outline } };
}
