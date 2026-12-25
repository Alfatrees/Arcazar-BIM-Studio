/** B0.21 (R1, R9): off at first; a person's kept choice is read back; damage is as at first. */
import { expect, test } from "vitest";
import { FIRST, readChoice, readSheetChoice, SHEET_FIRST } from "./store.js";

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

test("the new screen's labels are on at first, at 2.5 mm, and are kept apart (B0.24 R26)", () => {
  expect(readSheetChoice(null)).toEqual(SHEET_FIRST);
  expect([SHEET_FIRST.on, SHEET_FIRST.size]).toEqual([true, "small"]);
  expect(readSheetChoice('{"on":false}')).toEqual({ ...SHEET_FIRST, on: false });
});
