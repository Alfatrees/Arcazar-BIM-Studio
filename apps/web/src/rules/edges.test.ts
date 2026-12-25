// B0.24 point 12: which side of the plot a press on the plan points at. A square of 100 by 100
// pixels; side 0 runs along its top, from (0, 0) to (100, 0).
import { expect, test } from "vitest";
import { sideAt } from "./edges.js";

const square: [number, number][] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];

test("a press near a side finds it, one away from every side finds none", () => {
  expect(sideAt(square, [50, 6], 8)).toBe(0);
  expect(sideAt(square, [106, 40], 8)).toBe(1);
  expect(sideAt(square, [50, 9], 8)).toBeNull();
  expect(sideAt(square, [50, 50], 8)).toBeNull();
  // Past its end a side is as far as its corner.
  expect(sideAt(square, [110, -10], 8)).toBeNull();
  // Between two sides the nearer one.
  expect(sideAt(square, [97, 5], 8)).toBe(1);
  expect(sideAt([], [0, 0], 8)).toBeNull();
});
