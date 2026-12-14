/**
 * B0.18 T10 review (R13): a count typed in the Room list is a whole number of 1 or more,
 * checked on screen before anything is sent; anything else is answered in plain words.
 */
import { describe, expect, it } from "vitest";
import { COUNT_WORDS, readCount } from "./count.js";

describe("readCount", () => {
  it("reads a whole number of 1 or more", () => {
    expect(readCount("1")).toBe(1);
    expect(readCount("2")).toBe(2);
    expect(readCount(" 12 ")).toBe(12);
  });
  it.each(["", "  ", "two", "-1", "0", "2.5", "1e2", "3 rooms"])(
    "refuses %j in plain words",
    (text) => {
      expect(readCount(text)).toEqual({ refused: COUNT_WORDS });
    },
  );
  it("says what to give", () => {
    expect(COUNT_WORDS).toBe("Give a count of 1 or more, as a whole number.");
  });
});
