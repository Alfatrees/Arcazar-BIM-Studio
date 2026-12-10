/**
 * The one shared function for showing numbers (engineering rules 2.8): units and rounding at
 * the edge only. Nothing here calculates a length or an area.
 */
import { expect, test } from "vitest";
import {
  formatAngle,
  formatArea,
  formatLength,
  formatPlace,
  formatScale,
  setGrouping,
} from "./format.js";

test("areas in square metres, two decimals, digits grouped", () => {
  expect(formatArea(891.0012)).toBe("891.00 m²");
  expect(formatArea(1200)).toBe("1,200.00 m²");
  expect(formatArea(3275.734)).toBe("3,275.73 m²");
});

test("lengths in metres to the millimetre; under a centimetre in millimetres", () => {
  expect(formatLength(92.6174)).toBe("92.617 m");
  expect(formatLength(0.1)).toBe("0.100 m");
  expect(formatLength(0.000006)).toBe("0.01 mm");
  expect(formatLength(-0.2)).toBe("-0.200 m");
});

test("angles in degrees, four decimals", () => {
  expect(formatAngle(108.4349)).toBe("108.4349°");
});

test("a place with its hemispheres", () => {
  expect(formatPlace({ latitude: 26.8467, longitude: 80.9462 })).toBe("26.846700° N, 80.946200° E");
  expect(formatPlace({ latitude: -33.5, longitude: -0.5 })).toBe("33.500000° S, 0.500000° W");
});

test("the project's Indian grouping groups digits in twos above the thousands (B0.5 review)", () => {
  try {
    setGrouping("indian");
    // 1234567.5 grouped as lakhs: 12,34,567.50.
    expect(formatArea(1234567.5)).toBe("12,34,567.50 m²");
    expect(formatLength(1234.5)).toBe("1,234.500 m");
    setGrouping("international");
    expect(formatArea(1234567.5)).toBe("1,234,567.50 m²");
  } finally {
    setGrouping("international");
  }
});

test("a drawing scale as 1:n, n rounded to a whole number and grouped", () => {
  expect(formatScale(200)).toBe("1:200");
  expect(formatScale(377.952)).toBe("1:378");
  expect(formatScale(1250.4)).toBe("1:1,250");
});
