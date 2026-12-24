import { expect, test } from "vitest";
import { countWords, lasted } from "./words.js";

test("R16: the counts read as a sentence, and a time in the unit that fits", () => {
  const counts = { found: 5, fixed: 4, fixed_first_time: 3, reopened: 1, seconds_to_fix: 240 };
  expect(countWords(counts)).toBe(
    "Found 5, fixed 4, 3 at the first try. Opened again: 1. Time to fix, on average: 4 minutes.",
  );
  expect(countWords({ ...counts, seconds_to_fix: null })).not.toContain("Time");
  expect([lasted(1), lasted(89), lasted(90), lasted(7200), lasted(259_200)]).toEqual([
    "1 second",
    "89 seconds",
    "2 minutes",
    "2 hours",
    "3 days",
  ]);
});
