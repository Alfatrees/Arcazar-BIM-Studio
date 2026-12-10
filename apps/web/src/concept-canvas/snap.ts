/**
 * B0.5 T17: snapping. This reads the person's input: it rounds where they point to a corner,
 * an edge or the grid. It computes no part of the model; the core does that with the result.
 */
export type Point = [number, number];

export interface SnapTargets {
  vertices: Point[];
  edges: [Point, Point][];
}

export interface SnapResult {
  point: Point;
  kind: "vertex" | "edge" | "grid" | "none";
}

/** How near, in px, the pointer must be to a corner or an edge to snap to it. */
export const REACH_PX = 10;
/** The grid's lines are at least this many px apart. */
const MIN_GRID_PX = 8;
const STEPS = [1, 2.5, 5];

/** The smallest round grid step (1, 2.5 or 5 times a power of ten) at least 8 px apart. */
export function gridStep(ppm: number): number {
  for (let k = -3; k <= 6; k++) {
    for (const s of STEPS) {
      const step = k < 0 ? s / 10 ** -k : s * 10 ** k;
      if (step * ppm >= MIN_GRID_PX) return step;
    }
  }
  return 10 ** 6;
}

/** `v` rounded to a multiple of `step`, written as a decimal would be (0.3, not 0.30000000000000004). */
function roundTo(v: number, step: number): number {
  const n = Math.round(v / step);
  if (step >= 1) return n * step;
  return n / Math.round(1 / step);
}

export function snapPoint(p: Point, t: SnapTargets, ppm: number, enabled: boolean): SnapResult {
  if (!enabled) return { point: p, kind: "none" };
  const reach = REACH_PX / ppm;
  let best: Point | null = null;
  let bestD = reach;
  for (const v of t.vertices) {
    const d = Math.hypot(v[0] - p[0], v[1] - p[1]);
    if (d <= bestD) {
      best = v;
      bestD = d;
    }
  }
  if (best !== null) return { point: [best[0], best[1]], kind: "vertex" };
  const step = gridStep(ppm);
  let edge: Point | null = null;
  bestD = reach;
  for (const [a, b] of t.edges) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len === 0) continue;
    const ux = (b[0] - a[0]) / len;
    const uy = (b[1] - a[1]) / len;
    const along = (p[0] - a[0]) * ux + (p[1] - a[1]) * uy;
    if (along < 0 || along > len) continue;
    const d = Math.abs((p[0] - a[0]) * -uy + (p[1] - a[1]) * ux);
    if (d <= bestD) {
      const s = Math.min(len, Math.max(0, roundTo(along, step)));
      edge = [a[0] + ux * s, a[1] + uy * s];
      bestD = d;
    }
  }
  if (edge !== null) return { point: edge, kind: "edge" };
  return { point: [roundTo(p[0], step), roundTo(p[1], step)], kind: "grid" };
}

/** A length rounded to the grid step; unchanged when snap is off (`step` null). */
export function snapLength(v: number, step: number | null): number {
  return step === null ? v : roundTo(v, step);
}

/** An angle in radians rounded to 15° (π / 12) steps when snap is on. */
export function snapAngle(a: number, enabled: boolean): number {
  if (!enabled) return a;
  return (Math.round(a / (Math.PI / 12)) * Math.PI) / 12;
}
