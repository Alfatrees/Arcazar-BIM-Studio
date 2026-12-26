/**
 * B0.5 T19: the 3D camera's orbit. Expected values worked out beside each case.
 */
import { describe, expect, test } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import { dolly, eye, frame, nearestFace, onScreen, pan, turn, type Orbit } from "./orbit.js";

const O: Orbit = { target: [0, 0, 0], azimuth: 135, elevation: 0, distance: 10 };

describe("orbit", () => {
  test("from the south-east the camera is east and south of the target", () => {
    // Bearing 135°: east 10 sin 135° = 7.071, north 10 cos 135° = −7.071.
    const [x, y, z] = eye(O);
    expect(x).toBeCloseTo(7.0710678, 6);
    expect(y).toBeCloseTo(-7.0710678, 6);
    expect(z).toBeCloseTo(0, 12);
    // From straight above: 10 m up.
    expect(eye({ ...O, elevation: 90 })[2]).toBeCloseTo(10, 12);
  });

  test("turning wraps the bearing and stops at the top", () => {
    expect(turn(O, 250, 0).azimuth).toBe(25);
    expect(turn(O, 0, 200).elevation).toBe(90);
    expect(turn(O, 0, -200).elevation).toBe(-10);
  });

  test("dolly scales the distance within limits", () => {
    expect(dolly(O, 0.5).distance).toBe(5);
    expect(dolly(O, 1e-9).distance).toBe(1);
  });

  test("panning right from the south moves the target east", () => {
    // Camera due south (bearing 180°) looks north; its right is east.
    const p = pan({ ...O, azimuth: 180 }, 2, 0);
    expect(p.target[0]).toBeCloseTo(2, 12);
    expect(p.target[1]).toBeCloseTo(0, 12);
    // Its up on the ground is north, away from the camera.
    expect(pan({ ...O, azimuth: 180 }, 0, 3).target[1]).toBeCloseTo(3, 12);
  });

  test("framing looks at the middle of the box from far enough", () => {
    const f = frame(O, [0, 0, 0], [30, 40, 0], 40);
    expect(f.target).toEqual([15, 20, 0]);
    // Radius 25 m; 25 / sin 20° × 1.05 = 76.75 m.
    expect(f.distance).toBeCloseTo((25 / Math.sin((20 * Math.PI) / 180)) * 1.05, 9);
  });

  test("framing with less room stands further back (B0.18 R42)", () => {
    const f = frame(O, [0, 0, 0], [30, 40, 0], 40, 0.5);
    // Radius 25 m; half the room: the disc's half-angle θ has tan θ = 0.5 tan 20° = 0.181985,
    // sin θ = 0.181985 / √(1 + 0.181985²) = 0.179044, so 25 / sin θ = 139.63 m, further than
    // 76.75 m.
    const theta = Math.atan(0.5 * Math.tan((20 * Math.PI) / 180));
    expect(f.distance).toBeCloseTo(25 / Math.sin(theta), 9);
    expect(f.distance).toBeCloseTo(139.63, 1);
    // With the whole room, as before.
    expect(frame(O, [0, 0, 0], [30, 40, 0], 40, 1).distance).toBeCloseTo(76.75, 1);
  });

  test("panning keeps the bearing and height angle", () => {
    const p = pan({ ...O, azimuth: 135, elevation: 30 }, 4, -2);
    expect(p.azimuth).toBe(135);
    expect(p.elevation).toBe(30);
    expect(p.distance).toBe(10);
  });

  test("the face nearest the camera's direction (D-125 item 2)", () => {
    // Bearing 180° is from the south: the Front; 0° the Back; 90° east the Right; 270° the Left.
    const at = (azimuth: number, elevation: number) => nearestFace({ ...O, azimuth, elevation });
    expect(at(180, 0)).toBe("front");
    expect(at(0, 0)).toBe("back");
    expect(at(90, 0)).toBe("right");
    expect(at(270, 0)).toBe("left");
    expect(at(135, 90)).toBe("top");
    expect(at(135, -90)).toBe("bottom");
    // Bearing 148°, 20° up: direction (0.498, −0.797, 0.342); the south face's −y is nearest.
    expect(at(148, 20)).toBe("front");
    // Bearing 135°, 50° up: (0.455, −0.455, 0.766); up is nearest.
    expect(at(135, 50)).toBe("top");
  });

  test("after Bottom, a small turn changes the height angle by a small amount (review)", () => {
    // Bottom looks from straight below, −90°; a turn of 2° up gives −88°, with no jump to the
    // −10° floor that a drag alone cannot pass.
    const below: Orbit = { ...O, elevation: -90 };
    expect(turn(below, 0, 2).elevation).toBeCloseTo(-88, 12);
    expect(turn(below, 0, -5).elevation).toBeCloseTo(-90, 12);
    // From above the floor a drag still stops at −10°.
    expect(turn(O, 0, -200).elevation).toBe(-10);
  });

  test("the marked face is measured from the model's centre, not the panned target (review)", () => {
    // Target panned to (10, −10, 0); bearing 40°, level, 20 m. The eye is at
    // (10 + 20 sin 40°, −10 + 20 cos 40°, 0) = (22.856, 5.321, 0).
    const o: Orbit = { target: [10, -10, 0], azimuth: 40, elevation: 0, distance: 20 };
    // From the target the direction is (sin 40°, cos 40°) = (0.643, 0.766): north is nearest.
    expect(nearestFace(o)).toBe("back");
    // From the model's centre (0, 0, 0) it is (22.856, 5.321): east is nearest.
    expect(nearestFace(o, [0, 0, 0])).toBe("right");
  });

  test("a tie goes to the face named first: Front, Back, Right, Left, Top, Bottom (review)", () => {
    // The opening view, bearing 135°, 30° up: direction (0.612, −0.612, 0.5); Front (−y) and
    // Right (+x) are equally near, and Front is named first.
    expect(nearestFace({ ...O, azimuth: 135, elevation: 30 })).toBe("front");
    // Bearing 45°, level: Back (+y) and Right (+x) tie; Back is named first.
    expect(nearestFace({ ...O, azimuth: 45, elevation: 0 })).toBe("back");
  });
});

// B0.27 R16: what is written over the drawing stands where the camera that draws puts it.
test("a point is placed on the screen where the drawing's camera draws it", () => {
  const size: [number, number] = [900, 600];
  for (const [azimuth, elevation] of [
    [135, 30],
    [20, 75],
    [250, -10],
    [0, 0],
  ] as const) {
    const o: Orbit = { target: [15, 20, 3], azimuth, elevation, distance: 60 };
    const camera = new PerspectiveCamera(40, size[0] / size[1], 0.1, 1000);
    camera.position.set(...eye(o));
    camera.up.set(0, 0, 1);
    camera.lookAt(new Vector3(...o.target));
    camera.updateMatrixWorld();
    for (const p of [
      [15, 20, 3],
      [10, 17, 0],
      [22, 31, 9],
    ] as [number, number, number][]) {
      const drawn = new Vector3(...p).project(camera);
      const at = onScreen(o, p, size, 40);
      expect(at?.[0]).toBeCloseTo(((drawn.x + 1) / 2) * size[0], 6);
      expect(at?.[1]).toBeCloseTo(((1 - drawn.y) / 2) * size[1], 6);
    }
    expect(
      onScreen(o, [...eye(o).map((v, i) => 2 * v - (o.target[i] ?? 0))] as never, size, 40),
    ).toBeNull();
  }
});
