/** V38 of B0.8: the Level list never shows two entries that read the same. */
import { expect, test } from "vitest";
import { numbered } from "./tools.js";

test("names shared by old elements are numbered in a list, past a name already used", () => {
  expect(numbered(["A1", "Box", "Box", "Box 1"])).toEqual(["A1", "Box 2", "Box 3", "Box 1"]);
});
