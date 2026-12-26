/**
 * B0.27 R17: one change of a proposal as lines in 3D: whole for what is new, dashed for what
 * changes, dotted for what goes. What stays after Keep has thin sides too, so that it is told from
 * the hollow lines of the buildable shape. Lines and faces are the core's; both are seen
 * through the model.
 */
import {
  BufferGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  DoubleSide,
  type Material,
  type Object3D,
} from "three";
import type { ProposalDifference } from "../state/generated/core-api.js";
import { tokenColour, tokenNumber } from "./sceneData.js";

type Shown = ProposalDifference["changes"][number];

/** A dash and the gap after it, m. */
const DASH: Partial<Record<Shown["change"], [number, number]>> = {
  changed: [0.8, 0.4],
  removed: [0.2, 0.4],
};

export function ghostLines({ change, element }: Shown): LineSegments {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(element.lines.flat(), 3));
  const color = tokenColour(change === "removed" ? "--muted" : "--sel");
  const dash = DASH[change];
  const material =
    dash === undefined
      ? new LineBasicMaterial({ color, depthTest: false })
      : new LineDashedMaterial({ color, depthTest: false, dashSize: dash[0], gapSize: dash[1] });
  const lines = new LineSegments(geometry, material);
  if (dash !== undefined) lines.computeLineDistances();
  lines.renderOrder = 1;
  lines.userData.ghost = element.id;
  if (change !== "removed" && element.faces.length > 0) lines.add(sides(element));
  return lines;
}

/** Its faces, seen through. */
function sides({ faces }: Shown["element"]): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(faces.flat(), 3));
  return new Mesh(
    geometry,
    new MeshBasicMaterial({
      color: tokenColour("--sel"),
      transparent: true,
      opacity: tokenNumber("--ghost-fill"),
      depthTest: false,
      side: DoubleSide,
    }),
  );
}

/** Farther than this, m, the dashes grow with the distance: they never run into one line. */
const NEAR = 80;

export function scaleGhosts(among: readonly Object3D[], distance: number): void {
  for (const o of among)
    if (o instanceof LineSegments && o.material instanceof LineDashedMaterial)
      o.material.scale = Math.min(1, NEAR / distance);
}

export function dropGhost(l: LineSegments): void {
  for (const part of [l, ...l.children]) {
    if (!(part instanceof Mesh) && !(part instanceof LineSegments)) continue;
    (part.geometry as BufferGeometry).dispose();
    (part.material as Material).dispose();
  }
  l.removeFromParent();
}
