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

/** Corners this near on an axis line up: the core's own length tolerance, metres. */
const LINED_UP = 1e-6;
/** Pixels a press must travel, on the whole or on one axis, before it counts. */
export const DRAG_PX = 3;

/**
 * The travel `by` (metres) without the shake of the hand (B0.26): on an axis on which the held
 * corner lined up with a neighbour before the drag, a travel under `DRAG_PX` pixels (`px`, the
 * same travel on the screen) is dropped, so the side between them stays straight.
 */
export function steadied(outline: Vertex[], handle: string, by: Point, px: Point): Point {
  if (!handle.startsWith("corner")) return by;
  const n = outline.length;
  const i = Number(handle.slice("corner".length));
  const corner = outline[i];
  const beside = [outline[(i + n - 1) % n], outline[(i + 1) % n]];
  const along = (k: 0 | 1) =>
    Math.abs(px[k]) < DRAG_PX &&
    beside.some((v) => v && corner && Math.abs(v[k] - corner[k]) <= LINED_UP)
      ? 0
      : by[k];
  return [along(0), along(1)];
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
