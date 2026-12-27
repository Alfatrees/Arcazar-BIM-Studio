/**
 * B0.5 T19: the 3D view's camera as an orbit about a point of the site: a compass bearing from
 * the point to the camera (0° north, 90° east), a height angle above the ground, and a distance.
 * A screen transform only.
 */
export interface Orbit {
  target: [number, number, number];
  /** Degrees clockwise from north, 0 to 360. */
  azimuth: number;
  /** Degrees above the ground, −90 (the cube's Bottom) to 90; a drag alone stops at −10. */
  elevation: number;
  /** Metres from the target. */
  distance: number;
}

/** It opens from the south-east, as its name says, 30° above the ground. */
export const SOUTH_EAST: Pick<Orbit, "azimuth" | "elevation"> = { azimuth: 135, elevation: 30 };

const MIN_ELEVATION = -10;
const MIN_DISTANCE = 1;
const MAX_DISTANCE = 20_000;

const wrap = (a: number) => ((a % 360) + 360) % 360;
const rad = (d: number) => (d * Math.PI) / 180;

/** Where the camera stands, in metres: x east, y north, z up. */
export function eye(o: Orbit): [number, number, number] {
  const h = o.distance * Math.cos(rad(o.elevation));
  return [
    o.target[0] + h * Math.sin(rad(o.azimuth)),
    o.target[1] + h * Math.cos(rad(o.azimuth)),
    o.target[2] + o.distance * Math.sin(rad(o.elevation)),
  ];
}

/**
 * Where a point of the site is drawn in a window of `size` pixels, by the camera at `eye` that
 * looks at the target; null when it is not in front of the camera.
 */
export function onScreen(
  o: Orbit,
  [x, y, z]: [number, number, number],
  [width, height]: [number, number],
  fovDegrees: number,
): [number, number] | null {
  const [a, h] = [rad(o.azimuth), rad(o.elevation)];
  const [dx, dy, dz] = [x - o.target[0], y - o.target[1], z - o.target[2]];
  // Along the ground towards the camera; then the screen's right and up, and the depth.
  const towards = dx * Math.sin(a) + dy * Math.cos(a);
  const right = -dx * Math.cos(a) + dy * Math.sin(a);
  const up = dz * Math.cos(h) - towards * Math.sin(h);
  const depth = o.distance - towards * Math.cos(h) - dz * Math.sin(h);
  if (depth <= 0) return null;
  const scale = height / 2 / Math.tan(rad(fovDegrees) / 2) / depth;
  return [width / 2 + right * scale, height / 2 - up * scale];
}

/**
 * Turns by degrees of bearing and height. A drag stops at −10°; from below that (after the
 * cube's Bottom, −90°) it never goes lower than it is, and moves up smoothly, with no jump.
 */
export function turn(o: Orbit, dAzimuth: number, dElevation: number): Orbit {
  const floor = Math.max(-90, Math.min(MIN_ELEVATION, o.elevation));
  return {
    ...o,
    azimuth: wrap(o.azimuth + dAzimuth),
    elevation: Math.min(90, Math.max(floor, o.elevation + dElevation)),
  };
}

/** Comes closer (factor below 1) or goes further. */
export function dolly(o: Orbit, factor: number): Orbit {
  return { ...o, distance: Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, o.distance * factor)) };
}

/** Moves the target across the screen: right and up in metres, as seen from the camera. */
export function pan(o: Orbit, right: number, up: number): Orbit {
  const a = rad(o.azimuth);
  // The screen's right, seen from a camera at bearing a looking at the target.
  const rx = -Math.cos(a);
  const ry = Math.sin(a);
  // The screen's up on the ground: away from the camera.
  const fx = -Math.sin(a);
  const fy = -Math.cos(a);
  return {
    ...o,
    target: [o.target[0] + rx * right + fx * up, o.target[1] + ry * right + fy * up, o.target[2]],
  };
}

/**
 * Looks at a box of the site from the present bearing, far enough to see all of it. `room` is
 * how much of the window's half-height, from its centre, the drawing may fill (1 the whole):
 * the box's bounding sphere is drawn as a disc of at most that radius, so its enclosing square,
 * and so the drawn area, stays clear of the view cube's corner (B0.18 R42).
 */
export function frame(
  o: Orbit,
  min: [number, number, number],
  max: [number, number, number],
  fovDegrees: number,
  room = 1,
): Orbit {
  const target: [number, number, number] = [
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  ];
  const radius = Math.max(1, Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2);
  const half = Math.atan(Math.min(1, room) * Math.tan(rad(fovDegrees) / 2));
  const distance = Math.max(
    (radius / Math.sin(rad(fovDegrees) / 2)) * 1.05,
    radius / Math.sin(half),
  );
  return { ...o, target, distance };
}

/** The six faces of the view cube (B0.18 R43). */
export type FaceId = "top" | "bottom" | "front" | "back" | "left" | "right";

/**
 * The view each face gives, and its outward direction (x east, y north, z up). Front looks from
 * the south, Back from the north, Right from the east, Left from the west (D-125 item 2). Top
 * looks straight down with north up, like the plan (B0.18 T22, fault F18): from the south side,
 * so the screen's up is north. Bottom keeps the present bearing (`azimuth` null).
 */
export const FACE_VIEWS: Record<
  FaceId,
  { azimuth: number | null; elevation: number; out: [number, number, number] }
> = {
  top: { azimuth: 180, elevation: 90, out: [0, 0, 1] },
  bottom: { azimuth: null, elevation: -90, out: [0, 0, -1] },
  front: { azimuth: 180, elevation: 0, out: [0, -1, 0] },
  back: { azimuth: 0, elevation: 0, out: [0, 1, 0] },
  left: { azimuth: 270, elevation: 0, out: [-1, 0, 0] },
  right: { azimuth: 90, elevation: 0, out: [1, 0, 0] },
};

/** The order a tie between faces is settled in: the face named first wins. Front comes first,
 * so the opening south-east view, equally near Front and Right, marks Front. */
const TIE_ORDER: FaceId[] = ["front", "back", "right", "left", "top", "bottom"];

/**
 * The face whose outward direction is nearest the direction from the model's centre to the
 * camera (R43); without a centre, from the target. Directions nearer than 1e-9 in cosine are a
 * tie, settled by `TIE_ORDER`.
 */
export function nearestFace(o: Orbit, centre?: [number, number, number]): FaceId {
  const e = eye(o);
  const from = centre ?? o.target;
  const d = [e[0] - from[0], e[1] - from[1], e[2] - from[2]];
  const n = Math.hypot(d[0] ?? 0, d[1] ?? 0, d[2] ?? 0) || 1;
  let best: FaceId = "front";
  let most = -Infinity;
  for (const id of TIE_ORDER) {
    const f = FACE_VIEWS[id].out;
    const c = (f[0] * (d[0] ?? 0) + f[1] * (d[1] ?? 0) + f[2] * (d[2] ?? 0)) / n;
    if (c > most + 1e-9) {
      most = c;
      best = id;
    }
  }
  return best;
}

/** The sides of the view box, by the names a person chooses from. */
export const FACE_NAMES: Record<FaceId, string> = {
  top: "Top, from above",
  front: "Front, from the south",
  right: "Right, from the east",
  back: "Back, from the north",
  left: "Left, from the west",
  bottom: "Bottom, from below",
};
