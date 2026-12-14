/**
 * B0.5 T19: the 3D view's camera as an orbit about a point of the site: a compass bearing from
 * the point to the camera (0° north, 90° east), a height angle above the ground, and a distance.
 * A screen transform only.
 */
export interface Orbit {
  target: [number, number, number];
  /** Degrees clockwise from north, 0 to 360. */
  azimuth: number;
  /** Degrees above the ground, −10 to 90. */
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

/** Turns by degrees of bearing and height. */
export function turn(o: Orbit, dAzimuth: number, dElevation: number): Orbit {
  return {
    ...o,
    azimuth: wrap(o.azimuth + dAzimuth),
    elevation: Math.min(90, Math.max(MIN_ELEVATION, o.elevation + dElevation)),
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
 * and Bottom keep the present bearing (`azimuth` null).
 */
export const FACE_VIEWS: Record<
  FaceId,
  { azimuth: number | null; elevation: number; out: [number, number, number] }
> = {
  top: { azimuth: null, elevation: 90, out: [0, 0, 1] },
  bottom: { azimuth: null, elevation: -90, out: [0, 0, -1] },
  front: { azimuth: 180, elevation: 0, out: [0, -1, 0] },
  back: { azimuth: 0, elevation: 0, out: [0, 1, 0] },
  left: { azimuth: 270, elevation: 0, out: [-1, 0, 0] },
  right: { azimuth: 90, elevation: 0, out: [1, 0, 0] },
};

/** The face whose outward direction is nearest the direction from the target to the camera. */
export function nearestFace(azimuth: number, elevation: number): FaceId {
  const d = [
    Math.cos(rad(elevation)) * Math.sin(rad(azimuth)),
    Math.cos(rad(elevation)) * Math.cos(rad(azimuth)),
    Math.sin(rad(elevation)),
  ];
  let best: FaceId = "top";
  let most = -Infinity;
  for (const [id, f] of Object.entries(FACE_VIEWS) as [FaceId, (typeof FACE_VIEWS)[FaceId]][]) {
    const c = f.out[0] * (d[0] ?? 0) + f.out[1] * (d[1] ?? 0) + f.out[2] * (d[2] ?? 0);
    if (c > most) {
      most = c;
      best = id;
    }
  }
  return best;
}
