/**
 * The text of the drawing and the reference grid in 3D (B0.24 point 13). The core says where each
 * label stands on the site, how high it is in metres and at what angle; here it lies flat on the
 * ground or on its floor, and is turned about when it would be read upside down.
 */
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type PerspectiveCamera,
  type Vector3,
} from "three";
import { LEAST_PX } from "../annotations/sheetStore.js";
import { setLabel, type Typeface } from "../annotations/typeface.js";
import type { SheetTextLabel } from "../state/generated/core-api.js";

/** How many pixels of its picture a capital is high, and the most pixels of all pictures
 * together: a drawing with very many labels has them less sharp, not more memory. */
const SHARP = 48;
const PIXELS = 32e6;
/** Text lies so far above what it stands on, and the grid so far below the ground, metres, that
 * neither flickers into it. */
const LIFT = 0.03;
/** The lines of the grid to each side of what is looked at; the stronger ones reach further. */
const LINES = 60;
const FAR = 400;

export interface Placed {
  item: string;
  words: string;
  mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  height: number;
  /** The angle of its lines, radians. */
  angle: number;
}

export interface Colours {
  text: string;
  ground: string;
}

function picture(l: SheetTextLabel, face: Typeface, c: Colours, sharp: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((l.size[0] / l.height) * sharp);
  canvas.height = Math.ceil((l.size[1] / l.height) * sharp);
  const pen = canvas.getContext("2d");
  if (pen === null) return canvas;
  const { pieces, frame } = setLabel(l, face);
  pen.translate(canvas.width / 2, canvas.height / 2);
  pen.lineJoin = "round";
  if (frame !== null) {
    const at = [frame.x, frame.y, frame.width, frame.height].map((v) => v * sharp);
    pen.fillStyle = c.ground;
    pen.fillRect(at[0] ?? 0, at[1] ?? 0, at[2] ?? 0, at[3] ?? 0);
    pen.strokeStyle = c.text;
    pen.lineWidth = sharp / 16;
    pen.strokeRect(at[0] ?? 0, at[1] ?? 0, at[2] ?? 0, at[3] ?? 0);
  }
  pen.strokeStyle = c.ground;
  pen.lineWidth = sharp * 0.3;
  pen.fillStyle = c.text;
  for (const p of pieces) {
    pen.font = `${face.weights[p.style]} ${String(face.size * sharp)}px ${face.family}`;
    pen.textAlign = p.anchor === "middle" ? "center" : "left";
    pen.strokeText(p.text, p.x * sharp, p.y * sharp);
    pen.fillText(p.text, p.x * sharp, p.y * sharp);
  }
  return canvas;
}

/** The labels as flat pictures. `floor` is the height of what an item stands on. */
export function labelMeshes(
  labels: SheetTextLabel[],
  face: Typeface,
  colours: Colours,
  floor: (item: string) => number,
): Placed[] {
  const area = labels.reduce((sum, l) => sum + (l.size[0] * l.size[1]) / l.height ** 2, 0);
  const sharp = Math.min(SHARP, Math.sqrt(PIXELS / area));
  return labels.map((l) => {
    const map = new CanvasTexture(picture(l, face, colours, sharp));
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const mesh = new Mesh(
      new PlaneGeometry(l.size[0], l.size[1]),
      new MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    mesh.position.set(l.at[0], l.at[1], floor(l.item) + LIFT);
    mesh.renderOrder = 1;
    return {
      item: l.item,
      words: l.marker == null ? [...l.name, ...l.figures].join(" ") : String(l.marker),
      mesh,
      height: l.height,
      angle: (l.angle * Math.PI) / 180,
    };
  });
}

/** Turns each label to be read from where the camera stands, and leaves out what would be too
 * small to read. `right` is the camera's, on the site; `high` the window's height, px. */
export function faceLabels(
  placed: Placed[],
  camera: PerspectiveCamera,
  right: Vector3,
  high: number,
): void {
  const perMetre = high / (2 * Math.tan((camera.fov * Math.PI) / 360));
  for (const p of placed) {
    const over = Math.cos(p.angle) * right.x + Math.sin(p.angle) * right.y < 0;
    p.mesh.rotation.z = p.angle + (over ? Math.PI : 0);
    p.mesh.visible =
      (p.height * perMetre) / camera.position.distanceTo(p.mesh.position) >= LEAST_PX;
  }
}

export function dropLabels(placed: Placed[]): void {
  for (const p of placed) {
    p.mesh.geometry.dispose();
    p.mesh.material.map?.dispose();
    p.mesh.material.dispose();
    p.mesh.removeFromParent();
  }
}

/** The reference grid about a point of the ground: every fifth line in the stronger colour. */
export function gridLines(step: number, at: [number, number], thin: Color, strong: Color): Group {
  const group = new Group();
  const [cx, cy] = at.map((v) => Math.round(v / (5 * step)) * 5) as [number, number];
  for (const [colour, fifth] of [
    [thin, false],
    [strong, true],
  ] as const) {
    const points: number[] = [];
    const lines = fifth ? FAR : LINES;
    const reach = lines * step;
    for (let k = -lines; k <= lines; k++) {
      if ((k % 5 === 0) !== fifth) continue;
      const [x, y] = [(cx + k) * step, (cy + k) * step];
      points.push(x, cy * step - reach, -LIFT, x, cy * step + reach, -LIFT);
      points.push(cx * step - reach, y, -LIFT, cx * step + reach, y, -LIFT);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
    group.add(new LineSegments(geometry, new LineBasicMaterial({ color: colour })));
  }
  return group;
}

export function dropGrid(group: Group | null): void {
  group?.traverse((o) => {
    if (o instanceof LineSegments) {
      (o.geometry as BufferGeometry).dispose();
      (o.material as LineBasicMaterial).dispose();
    }
  });
  group?.removeFromParent();
}
