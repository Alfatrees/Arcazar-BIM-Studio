/**
 * B0.18 T22, fault F9: where a room's labels stand on the plan, and whether they show. Screen
 * pixels only: the names, areas and lengths they carry come from the core. A room's name and
 * area show when they fit inside the room's extent; a side's length shows just inside the room,
 * off the side, clear of its grips, of the name and of the other sides' lengths, and is left out
 * when it does not fit. Nothing is drawn over anything else. The selected room's label, which
 * always shows, stands clear of the room's grips (F24).
 */
import type { Point } from "./rooms.js";

/** A label's width and height, pixels. */
export type Size = [number, number];

/** An upright box on the screen, pixels. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The box of a label of `size` centred on `at`. */
export function boxAt(at: Point, size: Size): Box {
  const [w, h] = size;
  return { left: at[0] - w / 2, top: at[1] - h / 2, right: at[0] + w / 2, bottom: at[1] + h / 2 };
}

/** The upright extent of points on the screen. */
export function extent(points: Point[]): Box {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
}

/** Whether `inner` lies inside `outer`. */
export function within(inner: Box, outer: Box): boolean {
  return (
    inner.left >= outer.left &&
    inner.right <= outer.right &&
    inner.top >= outer.top &&
    inner.bottom <= outer.bottom
  );
}

/** Whether two boxes overlap. */
export function overlaps(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/**
 * Where the length of the side from `a` to `b` stands: off the side's middle towards the
 * room's `centre`, by half the label's depth across the side and `gap` (a grip's size), so the
 * grip on the side stays clear. Null when the label is longer along the side than the side less
 * a gap at each corner, when it leaves the room's extent, or when it overlaps a box `taken`.
 */
export function sideLabelAt(
  a: Point,
  b: Point,
  centre: Point,
  size: Size,
  gap: number,
  room: Box,
  taken: Box[],
): Point | null {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  const [ux, uy] = [dx / length, dy / length];
  const mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  // The normal of the side that points towards the room's centre.
  let [nx, ny] = [-uy, ux];
  if (nx * (centre[0] - mid[0]) + ny * (centre[1] - mid[1]) < 0) [nx, ny] = [-nx, -ny];
  const [w, h] = size;
  const along = Math.abs(ux) * w + Math.abs(uy) * h;
  if (along > length - 2 * gap) return null;
  const off = (Math.abs(nx) * w + Math.abs(ny) * h) / 2 + gap;
  const at: Point = [mid[0] + nx * off, mid[1] + ny * off];
  const box = boxAt(at, size);
  if (!within(box, room) || taken.some((t) => overlaps(box, t))) return null;
  return at;
}

/** The sizes a room's label is made of: its padding, its name line and its area line. */
export interface LabelParts {
  pad: Size;
  name: Size;
  area: Size;
}

/** What a room's label shows: name and area, one of them, or nothing. */
export type LabelFit = "full" | "name" | "area" | "none";

/**
 * What a room's label shows, centred on `at`, and its size then: the name and the area stacked
 * when they fit inside the room's extent; else the name alone; else the area alone; else
 * nothing. A label that is also a grip (the selected room's) always keeps its area: it skips
 * the name alone, and shows the area when nothing fits.
 */
export function labelFit(
  room: Box,
  at: Point,
  parts: LabelParts,
  grip = false,
): { fit: LabelFit; size: Size } {
  const { pad, name, area } = parts;
  const sizes: [LabelFit, Size][] = [
    ["full", [pad[0] + Math.max(name[0], area[0]), pad[1] + name[1] + area[1]]],
    ["name", [pad[0] + name[0], pad[1] + name[1]]],
    ["area", [pad[0] + area[0], pad[1] + area[1]]],
  ];
  for (const [fit, size] of sizes) {
    // A grip never shows the name alone: it keeps the area.
    if (grip && fit === "name") continue;
    if (within(boxAt(at, size), room)) return { fit, size };
  }
  return grip ? { fit: "area", size: sizes[2]?.[1] ?? [0, 0] } : { fit: "none", size: [0, 0] };
}

/**
 * B0.18 T22, fault F24: where the selected room's label stands so that no grip covers it. The
 * label always shows (it is the room's move grip), and on a small room it is wider than the room,
 * so the grips at the middles of the sides would sit on it. Tried in turn: at `at`; lifted off the
 * side grips' line by half its depth and half a grip (`gap`); lowered as much; and last above
 * the room, a grip's size above its top side, which no grip reaches.
 */
export function clearOfGrips(at: Point, size: Size, grips: Box[], room: Box, gap: number): Point {
  const shift = size[1] / 2 + gap / 2;
  const above: Point = [at[0], room.top - gap - size[1] / 2];
  const tries: Point[] = [at, [at[0], at[1] - shift], [at[0], at[1] + shift]];
  return tries.find((p) => !grips.some((g) => overlaps(boxAt(p, size), g))) ?? above;
}
