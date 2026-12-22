/** B0.21 (R1, R9): off at first; a person's kept choice is read back; damage is as at first. */
import { expect, test } from "vitest";
import { FIRST, readChoice } from "./store.js";

test("annotations are off until a person switches them on", () => {
  expect(FIRST.on).toBe(false);
  expect(readChoice(null)).toEqual(FIRST);
});

test("a kept choice is read back, and what it does not name is as at first", () => {
  const kept = readChoice('{"on":true,"size":"large","shown":{"areas":false}}');
  expect(kept).toEqual({ on: true, size: "large", shown: { ...FIRST.shown, areas: false } });
});

test("a damaged choice is as at first", () => {
  for (const text of ["", "{", "7", '{"on":"yes","size":9,"shown":{"areas":"no"}}'])
    expect(readChoice(text)).toEqual(FIRST);
});
