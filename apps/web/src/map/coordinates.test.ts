/**
 * B0.5 T13: typed coordinates, in decimal degrees and in degrees, minutes and seconds.
 * Expected values worked by hand: degrees + minutes / 60 + seconds / 3600.
 */
import { describe, expect, test } from "vitest";
import { parseCoordinate } from "./coordinates.js";

const value = (text: string, axis: "latitude" | "longitude") => {
  const r = parseCoordinate(text, axis);
  if (!("value" in r)) throw new Error(r.problem);
  return r.value;
};

describe("decimal degrees", () => {
  test("plain, signed and with a hemisphere letter", () => {
    expect(value("26.8467", "latitude")).toBe(26.8467);
    expect(value(" -33.5 ", "latitude")).toBe(-33.5);
    expect(value("33.5 S", "latitude")).toBe(-33.5);
    expect(value("80.9462° E", "longitude")).toBe(80.9462);
    expect(value("77.2090w", "longitude")).toBe(-77.209);
  });
});

describe("degrees, minutes and seconds", () => {
  test("Lucknow: 26° 50′ 48.12″ N = 26 + 50/60 + 48.12/3600 = 26.8467", () => {
    expect(value(`26°50'48.12"N`, "latitude")).toBeCloseTo(26.8467, 9);
    expect(value("26° 50′ 48.12″ N", "latitude")).toBeCloseTo(26.8467, 9);
    expect(value("26 50 48.12 N", "latitude")).toBeCloseTo(26.8467, 9);
  });
  test("80° 56′ 46.32″ E = 80 + 56/60 + 46.32/3600 = 80.9462", () => {
    expect(value(`80°56'46.32"E`, "longitude")).toBeCloseTo(80.9462, 9);
  });
  test("a southern or western letter turns the sign", () => {
    expect(value(`33°30'0"S`, "latitude")).toBeCloseTo(-33.5, 9);
    expect(value(`0°30'W`, "longitude")).toBeCloseTo(-0.5, 9);
  });
});

describe("refused, with a reason a person can act on", () => {
  test.each([
    ["", "latitude", "Type the latitude"],
    ["abc", "latitude", "not a latitude"],
    ["91", "latitude", "between -90 and 90"],
    ["181", "longitude", "between -180 and 180"],
    ["26° 61′ N", "latitude", "minutes"],
    ["26° 50′ 60″ N", "latitude", "seconds"],
    ["26.5 E", "latitude", "N or S"],
    ["80.5 N", "longitude", "E or W"],
    ["-26.5 N", "latitude", "either a minus sign or"],
  ] as const)("%s as a %s", (text, axis, words) => {
    const r = parseCoordinate(text, axis);
    expect("problem" in r ? r.problem : "accepted").toContain(words);
  });
});
