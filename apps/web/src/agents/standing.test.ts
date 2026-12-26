import { expect, test } from "vitest";
import { standing, type Asked } from "./standing.js";

const asked: Asked = { run: "r1", design: "h1", task: null, reasons: ["Changed by hand."] };

test("the question stays while the same design is read again", () => {
  expect(standing(asked, "r1", "h1")).toBe(asked);
});
test("asked while the project was still being read, it belongs to the design that comes", () => {
  const early = { ...asked, design: undefined };
  expect(standing(early, "r1", undefined)).toEqual(early);
  const found = standing(early, "r1", "h1");
  expect(found).toEqual(asked);
  expect(standing(found, "r1", "h2")).toBeNull();
});
test("another design, or another run, is asked about anew", () => {
  expect(standing(asked, "r1", "h2")).toBeNull();
  expect(standing(asked, "r2", "h1")).toBeNull();
  expect(standing(null, "r1", "h1")).toBeNull();
});
