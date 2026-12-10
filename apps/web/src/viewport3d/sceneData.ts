/**
 * B0.5 T17 and T19: the core's display data as Three.js geometry, shared by the plan and the
 * 3D view. Nothing is computed: the core's positions, triangles and lines are handed to the
 * graphics card as they are, one geometry per object.
 */
import { BufferAttribute, BufferGeometry, Color } from "three";
import type { ModelSnapshot } from "../state/modelView.js";

export interface ObjectGeometry {
  id: string;
  /** `plot`, `box`, `bubble`, `free` or `block`. */
  kind: string;
  /** The object's triangles, on the snapshot's shared positions. */
  fill: BufferGeometry;
  /** The object's line segments. */
  lines: BufferGeometry;
}

/** One geometry pair per drawn object of the snapshot. */
export function objectGeometries(s: ModelSnapshot): ObjectGeometry[] {
  const positions = new BufferAttribute(s.positions, 3);
  return s.objects.map((o) => {
    const fill = new BufferGeometry();
    fill.setAttribute("position", positions);
    const [t0, tn] = o.triangles;
    fill.setIndex(new BufferAttribute(s.indices.subarray(t0, t0 + tn), 1));
    const lines = new BufferGeometry();
    const [l0, ln] = o.segments;
    lines.setAttribute("position", new BufferAttribute(s.lines.subarray(l0 * 6, (l0 + ln) * 6), 3));
    return { id: o.id, kind: o.kind, fill, lines };
  });
}

/** A colour token's value from the page, so the drawing follows the theme. */
export function tokenColour(name: string): Color {
  return new Color(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
}

/** A plain-number token's value, such as an opacity. */
export function tokenNumber(name: string): number {
  return Number(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
}

/** The colour token for each kind of drawn object. */
export const KIND_TOKEN: Record<string, string> = {
  plot: "--plot",
  box: "--box",
  bubble: "--bubble",
  free: "--free",
  block: "--block",
};

/** The corners of every triangle and the ends of every line of an object, in metres, as the
 * scene holds them: for the browser tests' own measurements (check V9). */
export function report(g: ObjectGeometry): { triangles: number[]; lines: number[] } {
  const p = g.fill.getAttribute("position");
  const index = g.fill.getIndex();
  const triangles: number[] = [];
  if (index !== null) {
    for (let i = 0; i < index.count; i++) {
      const v = index.getX(i);
      triangles.push(p.getX(v), p.getY(v), p.getZ(v));
    }
  }
  const l = g.lines.getAttribute("position");
  const lines: number[] = [];
  for (let i = 0; i < l.count; i++) lines.push(l.getX(i), l.getY(i), l.getZ(i));
  return { triangles, lines };
}
