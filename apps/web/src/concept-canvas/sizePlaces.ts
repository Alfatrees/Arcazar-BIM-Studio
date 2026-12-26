/**
 * B0.27 R16: where the sizes of the chosen element stand, on the screen. The width stands at the
 * nearer of the two sides it is the length of, the depth likewise, and the floors at the element's
 * left. A screen transform only: no size is worked out here.
 */
import { handlesOf, type Shape } from "./gestures.js";
import type { Point } from "./snap.js";

export type SizeName = "width" | "depth" | "floors" | "floor_height";

/** A point of the site, metres (z up), to the window's pixels; null behind the camera. */
export type OnScreen = (at: [number, number, number]) => Point | null;

export interface SizePlace {
  /** "floors" stands for the floors and the floor height, which stand together. */
  name: "width" | "depth" | "floors";
  at: Point;
  /** One pixel away from the element. */
  out: Point;
}

const outward = (from: Point, to: Point): Point => {
  const d: Point = [to[0] - from[0], to[1] - from[1]];
  const n = Math.hypot(...d);
  return n < 1e-6 ? [0, 1] : [d[0] / n, d[1] / n];
};

/** `solid`: the element is seen as a solid, so its floors stand at the middle of its height. */
export function sizePlaces(
  shape: Shape,
  base: number,
  height: number,
  place: OnScreen,
  solid: boolean,
): SizePlace[] {
  if (shape.type === "bubble") return [];
  const handles = handlesOf(shape, 1);
  const corners = handles.filter((h) => h.kind === "corner" || h.kind === "vertex");
  const on = (p: Point, z = base) => place([p[0], p[1], z]);
  const seen = corners.map((h) => ({ at: h.at, on: on(h.at) }));
  if (seen.some((s) => s.on === null)) return [];
  const feet = seen.map((s) => s.on as Point);
  const middle: Point = [
    feet.reduce((n, p) => n + p[0], 0) / feet.length,
    feet.reduce((n, p) => n + p[1], 0) / feet.length,
  ];
  const side = (id: string): Point => {
    const h = handles.find((x) => x.id === id);
    return (h === undefined ? null : on(h.at)) ?? middle;
  };
  /** The nearer to the foot of the screen; of two as near, the one at the right. */
  const nearer = (a: Point, b: Point): [Point, Point] => {
    const lower = b[1] - a[1];
    return (Math.abs(lower) < 1 ? b[0] > a[0] : lower > 0) ? [b, a] : [a, b];
  };
  const out: SizePlace[] = [];
  let left: Point = feet.reduce((a, b) => (b[0] < a[0] ? b : a));
  if (shape.type === "box") {
    const [width] = nearer(side("edge-y"), side("edge+y"));
    const [depth, other] = nearer(side("edge-x"), side("edge+x"));
    out.push({ name: "width", at: width, out: outward(middle, width) });
    out.push({ name: "depth", at: depth, out: outward(middle, depth) });
    if (!solid) left = other;
  }
  if (solid) {
    const corner = seen.find((s) => s.on === left);
    const up = corner === undefined ? null : on(corner.at, base + height / 2);
    out.push({ name: "floors", at: up ?? left, out: [-1, 0] });
  } else out.push({ name: "floors", at: left, out: outward(middle, left) });
  return out;
}

export type Rect = [left: number, top: number, right: number, bottom: number];

/** Boxes of the given sizes set beside their places, inside `room`: each at the nearest place
 * that is free of what is `taken` and of the boxes before it. With no such place it stands where
 * it belongs, over the others. */
export function settle(
  places: { at: Point; out: Point; size: Point }[],
  room: Rect,
  gap: number,
  taken: Rect[] = [],
): Point[] {
  const set = [...taken];
  return places.map(({ at, out, size: [w, h] }) => {
    const within = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high));
    const x = within(at[0] + out[0] * (gap + w / 2) - w / 2, room[0], room[2] - w);
    const y = within(at[1] + out[1] * (gap + h / 2) - h / 2, room[1], room[3] - h);
    const free = ([l, t]: Point) =>
      l >= room[0] &&
      t >= room[1] &&
      l + w <= room[2] &&
      t + h <= room[3] &&
      !set.some((r) => l < r[2] && l + w > r[0] && t < r[3] && t + h > r[1]);
    // The nearest free place touches something at each side on which it was moved.
    const across = [x, ...set.flatMap((r) => [r[2] + 1, r[0] - w - 1])];
    const down = [y, ...set.flatMap((r) => [r[3] + 1, r[1] - h - 1])];
    const far = ([l, t]: Point) => Math.hypot(l - x, t - y);
    let best: Point | null = null;
    for (const l of across)
      for (const t of down) {
        const p: Point = [l, t];
        if ((best === null || far(p) < far(best)) && free(p)) best = p;
      }
    const found = best ?? [x, y];
    set.push([found[0], found[1], found[0] + w, found[1] + h]);
    return found;
  });
}
