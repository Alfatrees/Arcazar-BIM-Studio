/**
 * B0.5 T17: the plan window's flat camera, north up. A screen transform only: it says where a
 * point of the site's grid is drawn, and nothing about the model.
 */

/** The grid point at the window's centre, the pixels per metre, and the window's size in px. */
export interface PlanCamera {
  cx: number;
  cy: number;
  ppm: number;
  width: number;
  height: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** How much of each side of the window the docked panels cover, in px. */
export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const MIN_PPM = 0.01;
export const MAX_PPM = 400;

const clamp = (v: number) => Math.min(MAX_PPM, Math.max(MIN_PPM, v));

export function toScreen(c: PlanCamera, [x, y]: [number, number]): [number, number] {
  return [c.width / 2 + (x - c.cx) * c.ppm, c.height / 2 - (y - c.cy) * c.ppm];
}

/** Metres in one CSS pixel: a CSS inch is 96 px, and an inch is 0.0254 m. */
const METRES_PER_PIXEL = 0.0254 / 96;

/** The drawing scale n of 1:n: how many metres on the ground one metre on the screen shows. */
export function drawingScale(c: PlanCamera): number {
  return 1 / (c.ppm * METRES_PER_PIXEL);
}

export function toWorld(c: PlanCamera, [sx, sy]: [number, number]): [number, number] {
  return [c.cx + (sx - c.width / 2) / c.ppm, c.cy - (sy - c.height / 2) / c.ppm];
}

/** The drawing follows the pointer: a drag of (dx, dy) px moves what is drawn by as much. */
export function panBy(c: PlanCamera, dx: number, dy: number): PlanCamera {
  return { ...c, cx: c.cx - dx / c.ppm, cy: c.cy + dy / c.ppm };
}

/** Scales by `factor` about the screen point `at`, which stays still. */
export function zoomAt(c: PlanCamera, at: [number, number], factor: number): PlanCamera {
  const ppm = clamp(c.ppm * factor);
  const [wx, wy] = toWorld(c, at);
  return {
    ...c,
    ppm,
    cx: wx - (at[0] - c.width / 2) / ppm,
    cy: wy + (at[1] - c.height / 2) / ppm,
  };
}

/** Fits `b` inside the part of the window clear of `insets`, `margin` px in from its edges. */
export function fitTo(c: PlanCamera, b: Bounds, insets: Insets, margin: number): PlanCamera {
  const freeW = c.width - insets.left - insets.right;
  const freeH = c.height - insets.top - insets.bottom;
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  const scales = [
    w > 0 ? (freeW - 2 * margin) / w : Infinity,
    h > 0 ? (freeH - 2 * margin) / h : Infinity,
  ];
  const fitted = Math.min(...scales);
  const ppm = Number.isFinite(fitted) && fitted > 0 ? clamp(fitted) : c.ppm;
  const sx = insets.left + freeW / 2;
  const sy = insets.top + freeH / 2;
  const mx = (b.minX + b.maxX) / 2;
  const my = (b.minY + b.maxY) / 2;
  return {
    ...c,
    ppm,
    cx: mx - (sx - c.width / 2) / ppm,
    cy: my + (sy - c.height / 2) / ppm,
  };
}

/** The camera moved, at its scale, so that `p` stands in the middle of the part of the window
 * that panels leave free (B0.12 module F: a planning finding chosen). */
export function centreOn(c: PlanCamera, [x, y]: [number, number], insets: Insets): PlanCamera {
  const sx = insets.left + (c.width - insets.left - insets.right) / 2;
  const sy = insets.top + (c.height - insets.top - insets.bottom) / 2;
  return { ...c, cx: x - (sx - c.width / 2) / c.ppm, cy: y + (sy - c.height / 2) / c.ppm };
}
