/**
 * B0.18 T7 (R21, R23, R46, R47): the one unit system drop-down shared by the projects page and
 * Manage > Project information and units. Its entries, the length unit each choice stores, and
 * the plain names of the units, which follow the system.
 */
import { describe, expect, test } from "vitest";
import type { ModelSnapshot } from "../state/modelView.js";
import { projectInfoArgs } from "./ProjectInfoForm.js";
import {
  areaName,
  chosenUnits,
  lengthName,
  METRIC_LENGTHS,
  SYSTEMS,
  systemOf,
} from "./unitSystem.js";

const CODE_WORDS = /\b(imperial|metric|ft_in|m2|ft2|yd2)\b/;

describe("the drop-downs (R46)", () => {
  test("the system drop-down holds exactly Metric and Imperial", () => {
    expect(SYSTEMS.map(([, name]) => name)).toEqual(["Metric", "Imperial"]);
  });
  test("Metric's second drop-down holds exactly Metres, Centimetres and Millimetres", () => {
    expect(METRIC_LENGTHS.map(([, name]) => name)).toEqual([
      "Metres",
      "Centimetres",
      "Millimetres",
    ]);
  });
  test("Imperial stores feet and inches; Metric stores the length chosen", () => {
    expect(chosenUnits("imperial", "m")).toBe("ft_in");
    expect(chosenUnits("metric", "m")).toBe("m");
    expect(chosenUnits("metric", "cm")).toBe("cm");
    expect(chosenUnits("metric", "mm")).toBe("mm");
  });
  test("each length shown belongs to its system", () => {
    expect(systemOf("ft_in")).toBe("imperial");
    for (const l of ["m", "cm", "mm"] as const) expect(systemOf(l)).toBe("metric");
  });
});

describe("plain names (R21)", () => {
  test("lengths and areas have plain names, never a code word", () => {
    const names = [
      ...(["m", "cm", "mm", "ft_in"] as const).map(lengthName),
      areaName("metric"),
      areaName("imperial"),
    ];
    expect(names).toEqual([
      "Metres",
      "Centimetres",
      "Millimetres",
      "Feet and inches",
      "Square metres",
      "Square feet",
    ]);
    for (const n of names) expect(n).not.toMatch(CODE_WORDS);
  });
});

describe("Apply in Project information (R47)", () => {
  const snapshot = {
    project: {
      name: "Old",
      units: "ft_in",
      number_format: { decimals: 2, grouping: "international" },
    },
    savedUnits: "ft",
  } as unknown as ModelSnapshot;
  test("with no unit chosen, the saved unit is sent back unchanged", () => {
    expect(projectInfoArgs(snapshot, "Old", "international").units).toBe("ft");
  });
  test("a unit chosen is stored", () => {
    expect(projectInfoArgs(snapshot, "Old", "international", "cm").units).toBe("cm");
    expect(projectInfoArgs(snapshot, "Old", "international", "ft_in").units).toBe("ft_in");
  });
});
