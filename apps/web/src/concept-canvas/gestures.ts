/**
 * B0.5 T18: what a drag on the plan means. A gesture previews as a screen-only transform of what
 * is already drawn (an affine map, or a moved outline corner), and on release becomes ONE
 * command for the core. The core computes the new geometry and its area; nothing here does.
 *
 * Reading a drag is reading input: the pointer's travel is turned into the command's arguments
 * (a distance, a new width, an angle), rounded to the grid as snapping says.
 */
import type { RawCommand, SetOutline, Transform } from "../state/generated/core-api.js";
import { snapAngle, snapLength, type Point } from "./snap.js";

type Vertex = [number, number, number];

/** A sketch's or a block's shape, as the core's `object` answer gives it. */
export type Shape =
  | { type: "box"; centre: Point; width: number; depth: number; rotation: number }
  | { type: "bubble"; centre: Point; area: number }
  | { type: "free"; outline: Vertex[] };

export interface Handle {
  id: string;
  kind: "edge" | "corner" | "rotate" | "vertex";
  at: Point;
}

/** x' = a x + c y + e, y' = b x + d y + f, in metres on the site's grid. */
export interface Affine {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export interface GestureResult {
  /** How to draw the object until the core answers: an affine map, or a new outline. */
  preview: { affine: Affine; outline?: Point[] };
  /** The one command the gesture makes; null when it changed nothing. */
  command: RawCommand | null;
}

export interface DragOptions {
  /** The grid step for distances and sizes, or null when snap is off. */
  step: number | null;
  /** Snaps a point (used for corners of free shapes). */
  snap?: (p: Point) => Point;
}

/** How far beyond the box's north side its turning handle sits, in px. */
export const ROTATE_OFFSET_PX = 24;
/** The smallest size a side may be dragged to when snap is off, metres. */
const MIN_SIZE = 0.01;

export const IDENTITY: Affine = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

/** `m` after `n`: the map p ↦ m(n(p)). */
function compose(m: Affine, n: Affine): Affine {
  return {
    a: m.a * n.a + m.c * n.b,
    b: m.b * n.a + m.d * n.b,
    c: m.a * n.c + m.c * n.d,
    d: m.b * n.c + m.d * n.d,
    e: m.a * n.e + m.c * n.f + m.e,
    f: m.b * n.e + m.d * n.f + m.f,
  };
}

const translate = (x: number, y: number): Affine => ({ ...IDENTITY, e: x, f: y });
const turn = (t: number): Affine => {
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  return { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 };
};
const scale = (sx: number, sy: number): Affine => ({ ...IDENTITY, a: sx, d: sy });

export function applyAffine(m: Affine, [x, y]: Point): Point {
  return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
}

const isPoint = (v: unknown): v is Point =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number");

/** The shape inside an `object` answer's parameters, for a sketch or a block; else null. */
export function shapeOf(parameters: unknown): Shape | null {
  if (typeof parameters !== "object" || parameters === null) return null;
  const p = parameters as Record<string, unknown>;
  const holder = (p.kind === "block" ? p.footprint : p.shape) as
    Record<string, unknown> | undefined;
  if (typeof holder !== "object") return null;
  const box = holder.box as Record<string, unknown> | undefined;
  if (box !== undefined && isPoint(box.centre)) {
    return {
      type: "box",
      centre: box.centre,
      width: box.width as number,
      depth: box.depth as number,
      rotation: box.rotation as number,
    };
  }
  const bubble = holder.bubble as Record<string, unknown> | undefined;
  if (bubble !== undefined && isPoint(bubble.centre)) {
    return { type: "bubble", centre: bubble.centre, area: bubble.area as number };
  }
  const free = holder.free as Record<string, unknown> | undefined;
  if (free !== undefined && Array.isArray(free.outline)) {
    return { type: "free", outline: free.outline as Vertex[] };
  }
  return null;
}

/** The box's own axes: u along its width, v along its depth. */
function axes(rotation: number): [Point, Point] {
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return [
    [cos, sin],
    [-sin, cos],
  ];
}

/** Signs along u and v for each side and corner handle of a box. */
const SIDES: [string, number, number][] = [
  ["edge+x", 1, 0],
  ["edge-x", -1, 0],
  ["edge+y", 0, 1],
  ["edge-y", 0, -1],
  ["corner++", 1, 1],
  ["corner+-", 1, -1],
  ["corner-+", -1, 1],
  ["corner--", -1, -1],
];

/** Where the handles are drawn, in metres: from the shape's own parameters. */
export function handlesOf(shape: Shape, ppm: number): Handle[] {
  if (shape.type === "bubble") return [];
  if (shape.type === "free") {
    return shape.outline.map((v, i) => ({
      id: `vertex${String(i)}`,
      kind: "vertex",
      at: [v[0], v[1]],
    }));
  }
  const [u, v] = axes(shape.rotation);
  const at = (su: number, sv: number): Point => [
    shape.centre[0] + u[0] * su + v[0] * sv,
    shape.centre[1] + u[1] * su + v[1] * sv,
  ];
  const handles: Handle[] = SIDES.map(([id, su, sv]) => ({
    id,
    kind: id.startsWith("edge") ? "edge" : "corner",
    at: at((su * shape.width) / 2, (sv * shape.depth) / 2),
  }));
  handles.push({
    id: "rotate",
    kind: "rotate",
    at: at(0, shape.depth / 2 + ROTATE_OFFSET_PX / ppm),
  });
  return handles;
}

const none = (): GestureResult => ({ preview: { affine: IDENTITY }, command: null });

// A move or a turn of a block carries its grid and the rooms on its levels (B0.18 T22, the
// owner's fault O1); a resize does not, since its opposite side stays put. The core ignores
// with_contents for anything but a block.
const transform = (args: Transform): RawCommand => ({ name: "object.transform", version: 1, args });

/** The result of dragging `handle` ("move" for the body) from `from` to `to`, in metres. */
export function dragResult(
  id: string,
  shape: Shape,
  handle: string,
  from: Point,
  to: Point,
  o: DragOptions,
): GestureResult {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  if (handle === "move") {
    const mx = snapLength(dx, o.step);
    const my = snapLength(dy, o.step);
    if (mx === 0 && my === 0) return none();
    return {
      preview: { affine: translate(mx, my) },
      command: transform({ id, move: [mx, my], with_contents: true }),
    };
  }
  if (shape.type === "free" && handle.startsWith("vertex")) {
    const i = Number(handle.slice("vertex".length));
    const old = shape.outline[i];
    if (old === undefined) return none();
    const raw: Point = [old[0] + dx, old[1] + dy];
    const p = o.snap === undefined ? raw : o.snap(raw);
    if (p[0] === old[0] && p[1] === old[1]) return none();
    const outline = shape.outline.map((v, j): Vertex => (j === i ? [p[0], p[1], v[2]] : v));
    const args: SetOutline = { id, outline };
    return {
      preview: { affine: IDENTITY, outline: outline.map((v): Point => [v[0], v[1]]) },
      command: { name: "object.set_outline", version: 1, args },
    };
  }
  if (shape.type !== "box") return none();
  const c = shape.centre;
  if (handle === "rotate") {
    const a0 = Math.atan2(from[1] - c[1], from[0] - c[0]);
    const a1 = Math.atan2(to[1] - c[1], to[0] - c[0]);
    let delta = a1 - a0;
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta <= -Math.PI) delta += 2 * Math.PI;
    const t = snapAngle(delta, o.step !== null);
    if (t === 0) return none();
    const affine = compose(translate(c[0], c[1]), compose(turn(t), translate(-c[0], -c[1])));
    return { preview: { affine }, command: transform({ id, rotate: t, with_contents: true }) };
  }
  const side = SIDES.find(([h]) => h === handle);
  if (side === undefined) return none();
  const [, su, sv] = side;
  const [u, v] = axes(shape.rotation);
  const du = dx * u[0] + dy * u[1];
  const dv = dx * v[0] + dy * v[1];
  const least = o.step ?? MIN_SIZE;
  const size = (old: number, s: number, d: number) =>
    s === 0 ? old : Math.max(least, snapLength(old + s * d, o.step));
  const width = size(shape.width, su, du);
  const depth = size(shape.depth, sv, dv);
  if (width === shape.width && depth === shape.depth) return none();
  // The opposite side stays put: the centre moves half the change, towards the dragged side.
  const hu = (su * (width - shape.width)) / 2;
  const hv = (sv * (depth - shape.depth)) / 2;
  const move: Point = [u[0] * hu + v[0] * hv, u[1] * hu + v[1] * hv];
  const affine = compose(
    translate(c[0] + move[0], c[1] + move[1]),
    compose(
      turn(shape.rotation),
      compose(
        scale(width / shape.width, depth / shape.depth),
        compose(turn(-shape.rotation), translate(-c[0], -c[1])),
      ),
    ),
  );
  return { preview: { affine }, command: transform({ id, move, size: { width, depth } }) };
}
