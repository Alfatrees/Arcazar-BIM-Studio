/**
 * B0.5 T21 and T22: the core's display data drawn one kind at a time (V10, V19). A graphics card
 * draws a few large batches far faster than thousands of small ones, so every object of a kind
 * goes into one draw call: its triangle corners and line ends are copied one after another, in
 * the core's order, onto the snapshot's one shared position array. Nothing is computed: the
 * core's numbers are handed over as they are.
 *
 * A batch keeps where each object's part begins, so a picked triangle names its object and the
 * browser tests can read one object back out of the scene (V9).
 */
import { BufferAttribute, BufferGeometry } from "three";
import type { ModelSnapshot } from "../state/modelView.js";

/** Every object of one kind, in one fill and one set of lines. */
export interface Batch {
  kind: string;
  ids: string[];
  /** Where each object's triangle corners begin in the fill's index, and the end: ids + 1. */
  corners: number[];
  /** Where each object's line segments begin in the lines, and the end: ids + 1. */
  segments: number[];
  fill: BufferGeometry;
  lines: BufferGeometry;
}

/** One object's own geometry: a gesture's preview draws it apart from its batch. */
export interface ObjectGeometry {
  id: string;
  kind: string;
  fill: BufferGeometry;
  lines: BufferGeometry;
}

/** The snapshot's positions as one attribute, shared by every geometry made from it. */
const shared = new WeakMap<ModelSnapshot, BufferAttribute>();
export function positionsOf(s: ModelSnapshot): BufferAttribute {
  let p = shared.get(s);
  if (p === undefined) {
    p = new BufferAttribute(s.positions, 3);
    shared.set(s, p);
  }
  return p;
}

/** One batch per kind, in the order kinds first appear, without the objects `leaveOut` names. */
/** `part` splits a kind further, as for objects drawn faint. */
export function batches(
  s: ModelSnapshot,
  leaveOut: ReadonlySet<string> = new Set(),
  part: (id: string, kind: string) => string = () => "",
): Batch[] {
  const byKind = new Map<string, ModelSnapshot["objects"]>();
  for (const o of s.objects) {
    if (leaveOut.has(o.id)) continue;
    const key = `${o.kind} ${part(o.id, o.kind)}`;
    const list = byKind.get(key);
    if (list === undefined) byKind.set(key, [o]);
    else list.push(o);
  }
  return [...byKind.values()].map((objects) => batchOf(s, objects[0]?.kind ?? "", objects));
}

/** One kind's objects in one batch. */
function batchOf(s: ModelSnapshot, kind: string, objects: ModelSnapshot["objects"]): Batch {
  const corners = [0];
  const segments = [0];
  for (const o of objects) {
    corners.push((corners.at(-1) ?? 0) + o.triangles[1]);
    segments.push((segments.at(-1) ?? 0) + o.segments[1]);
  }
  const index = new Uint32Array(corners.at(-1) ?? 0);
  const ends = new Float32Array((segments.at(-1) ?? 0) * 6);
  objects.forEach((o, i) => {
    const [t0, tn] = o.triangles;
    index.set(s.indices.subarray(t0, t0 + tn), corners[i]);
    const [l0, ln] = o.segments;
    ends.set(s.lines.subarray(l0 * 6, (l0 + ln) * 6), (segments[i] ?? 0) * 6);
  });
  const fill = new BufferGeometry();
  fill.setAttribute("position", positionsOf(s));
  fill.setIndex(new BufferAttribute(index, 1));
  const lines = new BufferGeometry();
  lines.setAttribute("position", new BufferAttribute(ends, 3));
  return { kind, ids: objects.map((o) => o.id), corners, segments, fill, lines };
}

/** The object a triangle of the batch belongs to, by the triangle's number. */
export function objectAt(b: Batch, face: number): string | undefined {
  const corner = face * 3;
  let lo = 0;
  let hi = b.ids.length - 1;
  if (hi < 0 || corner >= (b.corners.at(-1) ?? 0)) return undefined;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((b.corners[mid] ?? 0) <= corner) lo = mid;
    else hi = mid - 1;
  }
  return b.ids[lo];
}

/** The corners of every triangle and the ends of every line of one object of the batch, in
 * metres, as the scene holds them: for the browser tests' own measurements (check V9). */
export function reportOf(b: Batch, id: string): { triangles: number[]; lines: number[] } {
  const i = b.ids.indexOf(id);
  const p = b.fill.getAttribute("position");
  const index = b.fill.getIndex();
  const triangles: number[] = [];
  for (let c = b.corners[i] ?? 0; c < (b.corners[i + 1] ?? 0); c++) {
    const v = index?.getX(c) ?? 0;
    triangles.push(p.getX(v), p.getY(v), p.getZ(v));
  }
  const l = b.lines.getAttribute("position");
  const lines: number[] = [];
  for (let e = (b.segments[i] ?? 0) * 2; e < (b.segments[i + 1] ?? 0) * 2; e++) {
    lines.push(l.getX(e), l.getY(e), l.getZ(e));
  }
  return { triangles, lines };
}

/** The bytes of drawing data the geometries hand to the graphics library, each array counted
 * once however many geometries share it (check V19). */
export function drawingBytes(geometries: BufferGeometry[]): number {
  const arrays = new Set<ArrayBufferLike | ArrayLike<number>>();
  let bytes = 0;
  for (const g of geometries) {
    const index = g.getIndex();
    for (const a of [...Object.values(g.attributes), ...(index === null ? [] : [index])]) {
      if (!("array" in a) || arrays.has(a.array)) continue;
      arrays.add(a.array);
      bytes += (a.array as ArrayBufferView).byteLength;
    }
  }
  return bytes;
}

/** One object on its own, or nothing if the snapshot has no such object. */
export function objectGeometry(s: ModelSnapshot, id: string): ObjectGeometry | undefined {
  const o = s.objects.find((x) => x.id === id);
  if (o === undefined) return undefined;
  const b = batchOf(s, o.kind, [o]);
  return { id, kind: o.kind, fill: b.fill, lines: b.lines };
}
