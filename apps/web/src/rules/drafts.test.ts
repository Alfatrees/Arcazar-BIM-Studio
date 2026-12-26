// B0.27 (R12): an answer being typed belongs to one project, and is dropped with it.
import { beforeEach, expect, test } from "vitest";
import { useDrafts } from "./drafts.js";

const typed = (said: string) => ({ chosen: null, said, source: "" });
const s = () => useDrafts.getState();

beforeEach(() => {
  s().clear();
});

test("what is typed is kept for its project and goes with another", () => {
  s().type("a", "slices", typed("one"));
  s().type("a", "heights", typed("two"));
  expect(Object.keys(s().typed)).toEqual(["slices", "heights"]);
  s().type("a", "slices", null);
  expect(s().typed).toEqual({ heights: typed("two") });
  s().type("b", "slices", typed("three"));
  expect([s().project, s().typed]).toEqual(["b", { slices: typed("three") }]);
});

test("an answer saved after its project was left takes nothing from the next one", () => {
  s().type("b", "slices", typed("three"));
  s().type("a", "slices", null);
  expect([s().project, s().typed]).toEqual(["b", { slices: typed("three") }]);
});
