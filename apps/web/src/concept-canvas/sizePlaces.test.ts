// B0.27 R16: the sizes stand beside the element, apart from one another.
import { expect, test } from "vitest";
import type { Shape } from "./gestures.js";
import { settle, sizePlaces, type OnScreen } from "./sizePlaces.js";
import type { Point } from "./snap.js";

const box = (rotation: number): Shape => ({
  type: "box",
  centre: [15, 20],
  width: 10,
  depth: 6,
  rotation,
});
/** A plan of 10 pixels to a metre, with north up. */
const plan: OnScreen = ([x, y]) => [x * 10, 500 - y * 10];
const near = (a: Point, b: Point) => {
  expect(a[0]).toBeCloseTo(b[0], 6);
  expect(a[1]).toBeCloseTo(b[1], 6);
};

test("in the plan: the width at the foot, the depth at the right, the floors at the left", () => {
  const [width, depth, floors] = sizePlaces(box(0), 0, 9, plan, false);
  expect([width?.name, depth?.name, floors?.name]).toEqual(["width", "depth", "floors"]);
  near(width?.at ?? [0, 0], [150, 330]);
  near(width?.out ?? [0, 0], [0, 1]);
  near(depth?.at ?? [0, 0], [200, 300]);
  near(depth?.out ?? [0, 0], [1, 0]);
  near(floors?.at ?? [0, 0], [100, 300]);
  near(floors?.out ?? [0, 0], [-1, 0]);
});

test("a turned element keeps each size at the side it is the length of", () => {
  const [width, depth, floors] = sizePlaces(box(Math.PI / 2), 0, 9, plan, false);
  // Its width now runs north: it stands at the right. Its depth runs east: it stands at the foot.
  near(width?.at ?? [0, 0], [180, 300]);
  near(depth?.at ?? [0, 0], [150, 350]);
  near(floors?.at ?? [0, 0], [150, 250]);
});

test("seen as a solid, the floors stand at the middle of its height", () => {
  const solid: OnScreen = ([x, y, z]) => [x * 10, 500 - y * 10 - z * 5];
  const floors = sizePlaces(box(0), 2, 8, solid, true)[2];
  // The left edge of the element, 2 + 4 = 6 m up.
  expect(floors?.at[0]).toBeCloseTo(100, 6);
  expect([500 - 170 - 30, 500 - 230 - 30]).toContain(floors?.at[1]);
});

test("a free shape has only its floors, a bubble and an element behind the camera nothing", () => {
  const free: Shape = {
    type: "free",
    outline: [
      [0, 0, 0],
      [8, 0, 0],
      [4, 6, 0],
    ],
  };
  expect(sizePlaces(free, 0, 3, plan, false).map((p) => p.name)).toEqual(["floors"]);
  expect(sizePlaces({ type: "bubble", centre: [0, 0], area: 9 }, 0, 0, plan, false)).toEqual([]);
  expect(sizePlaces(box(0), 0, 9, () => null, true)).toEqual([]);
});

test("the boxes stay in their room and never lie over each other", () => {
  const at = (x: number, y: number, out: Point) => ({
    at: [x, y] as Point,
    out,
    size: [60, 20] as Point,
  });
  const [a, b, c] = settle(
    [at(50, 50, [0, 1]), at(52, 50, [0, 1]), at(500, 50, [1, 0])],
    [0, 0, 200, 200],
    8,
  );
  expect(a).toEqual([20, 58]);
  expect(b).toEqual([22, 79]);
  expect(c).toEqual([140, 40]);
  // At the foot of the room the second goes above the first.
  const [d, e] = settle([at(50, 190, [0, 1]), at(52, 190, [0, 1])], [0, 0, 200, 200], 8);
  expect(d).toEqual([20, 180]);
  expect(e).toEqual([22, 159]);
  // Beneath what is taken, such as a handle.
  const [f] = settle([at(50, 50, [0, 1])], [0, 0, 200, 200], 8, [[40, 40, 60, 70]]);
  expect(f).toEqual([20, 71]);
});
