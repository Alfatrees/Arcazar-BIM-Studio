/**
 * B0.5 T14: plot entry by sides and angles and by bearings and distances (R4 to R6).
 * The numbers are the core's, through `PlotCore`; this module only reads the typed rows, asks
 * the core, words the misclosure and builds `site.set_plot`. Table 8.1 and 8.2 values are the
 * specification's own; the compass corners are from `tests/core/misclosure.json`.
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import { loadCore } from "../core.js";
import { fakePlotCore, memoryStorage } from "./fake-core.js";
import { localPlotCore } from "./local-core.js";
import type { PlotCore } from "./plot-core.js";
import {
  misclosureWords,
  previewTyped,
  readTyped,
  typedPlotCommand,
  type TypedInput,
} from "./typed.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);
const misclosureFile = new URL("../../../../tests/core/misclosure.json", import.meta.url);

let core: PlotCore;
beforeAll(async () => {
  core = await localPlotCore(await loadCore(await readFile(wasm)), memoryStorage());
});

const rows = (lengths: string[], angles: string[]) =>
  lengths.map((length, i) => ({ length, angle: angles[i] ?? "" }));

/** Table 8.1: F5, start (0, 0), first side due east. */
const TABLE_8_1_SIDES = ["30.0000", "18.9737", "25.2389", "17.0000", "24.0000"];
const SIDES_ANGLES: TypedInput = {
  method: "sides_angles",
  start: ["0", "0"],
  firstBearing: "90",
  rows: rows(TABLE_8_1_SIDES, ["108.4349", "105.2551", "118.2374", "118.0725", "90.0000"]),
};
const BEARINGS: TypedInput = {
  method: "bearings",
  start: ["0", "0"],
  firstBearing: "",
  rows: rows(TABLE_8_1_SIDES, ["90.0000", "18.4349", "303.6901", "241.9275", "180.0000"]),
};
/** Table 8.2: F2 typed with its last side 39.90 m. */
const F2_SHORT: TypedInput = {
  method: "bearings",
  start: ["0", "0"],
  firstBearing: "",
  rows: rows(["30", "40", "30", "39.90"], ["90", "0", "270", "180"]),
};

describe("reading the typed rows", () => {
  test("sides and angles become the core's request, angles in degrees", () => {
    expect(readTyped(SIDES_ANGLES)).toEqual({
      request: {
        start: [0, 0],
        first_bearing_deg: 90,
        sides: [30, 18.9737, 25.2389, 17, 24],
        interior_angles_deg: [108.4349, 105.2551, 118.2374, 118.0725, 90],
      },
    });
  });
  test("bearings and distances become the core's request", () => {
    expect(readTyped(F2_SHORT)).toEqual({
      request: { start: [0, 0], bearings_deg: [90, 0, 270, 180], distances: [30, 40, 30, 39.9] },
    });
  });
  test("a missing or bad value names its row", () => {
    const bad = { ...F2_SHORT, rows: rows(["30", "", "30", "40"], ["90", "0", "270", "180"]) };
    expect(readTyped(bad)).toEqual({ problem: "Side 2: type its length in metres." });
    const angle = { ...F2_SHORT, rows: rows(["30", "40", "30", "40"], ["90", "x", "270", "180"]) };
    expect(readTyped(angle)).toEqual({ problem: "Side 2: type its bearing in degrees." });
    expect(readTyped({ ...F2_SHORT, rows: F2_SHORT.rows.slice(0, 2) })).toEqual({
      problem: "Type at least three sides.",
    });
    expect(readTyped({ ...SIDES_ANGLES, firstBearing: "" })).toEqual({
      problem: "Type the bearing of the first side in degrees.",
    });
  });
});

describe("table 8.1 through the core (V4)", () => {
  test.each([
    ["sides and angles", SIDES_ANGLES],
    ["bearings and distances", BEARINGS],
  ])("by %s: 891 m² within 0.01, misclosure under 1 mm", async (_, input) => {
    const p = await previewTyped(core, input, "none");
    if ("problem" in p) throw new Error(p.problem);
    expect(Math.abs(p.closed.area - 891)).toBeLessThan(0.01);
    expect(p.traverse.misclosure.length).toBeLessThan(0.001);
    // Vertices (0,0) (30,0) (36,18) (15,32) (0,24) within 1 mm.
    const expected = [
      [0, 0],
      [30, 0],
      [36, 18],
      [15, 32],
      [0, 24],
    ];
    expect(p.closed.outline).toHaveLength(5);
    p.closed.outline.forEach(([x, y], i) => {
      expect(Math.abs(x - (expected[i]?.[0] ?? NaN))).toBeLessThan(0.001);
      expect(Math.abs(y - (expected[i]?.[1] ?? NaN))).toBeLessThan(0.001);
    });
  });
});

describe("table 8.2 through the core (V5)", () => {
  test("the misclosure is 0.100 m, said in plain words", async () => {
    const p = await previewTyped(core, F2_SHORT, "none");
    if ("problem" in p) throw new Error(p.problem);
    expect(Math.abs(p.traverse.misclosure.length - 0.1)).toBeLessThan(1e-9);
    expect(misclosureWords(p.traverse)).toBe(
      "The last side ends 0.100 m from the start point: 0.000 m east and 0.100 m north of it.",
    );
  });
  test("a straight edge gives 1200 m²", async () => {
    const p = await previewTyped(core, F2_SHORT, "straight_edge");
    if ("problem" in p) throw new Error(p.problem);
    expect(Math.abs(p.closed.area - 1200)).toBeLessThan(0.01);
  });
  test("the compass rule matches tests/core/misclosure.json within 1 mm", async () => {
    const file = JSON.parse(await readFile(misclosureFile, "utf8")) as { compass: number[][] };
    const p = await previewTyped(core, F2_SHORT, "compass");
    if ("problem" in p) throw new Error(p.problem);
    expect(p.closed.outline).toHaveLength(file.compass.length);
    p.closed.outline.forEach(([x, y], i) => {
      expect(Math.abs(x - (file.compass[i]?.[0] ?? NaN))).toBeLessThan(0.001);
      expect(Math.abs(y - (file.compass[i]?.[1] ?? NaN))).toBeLessThan(0.001);
    });
  });
  test("the command records the method, the misclosure and the choice", async () => {
    const p = await previewTyped(core, F2_SHORT, "compass");
    if ("problem" in p) throw new Error(p.problem);
    const c = typedPlotCommand("bearings", p, "compass");
    expect(c.outline).toEqual(p.closed.outline);
    expect(c.edges).toEqual(p.closed.outline.map(() => ({ role: "side" })));
    expect(c.entry).toEqual({
      method: "bearings",
      misclosure: p.closed.misclosure.length,
      closing: "compass",
    });
  });
});

describe("words for the misclosure", () => {
  const t = (dx: number, dy: number, length: number, angular?: number) => ({
    points: [],
    misclosure: { dx, dy, length },
    ...(angular === undefined ? {} : { angular_misclosure_deg: angular }),
  });
  test("a small one is given in millimetres; a part shown as zero takes the plain direction", () => {
    expect(misclosureWords(t(-0.000004, 0.000002, 0.0000045))).toBe(
      "The last side ends 0.00 mm from the start point: 0.00 mm east and 0.00 mm north of it.",
    );
    expect(misclosureWords(t(-0.003, -0.004, 0.005))).toBe(
      "The last side ends 5.00 mm from the start point: 3.00 mm west and 4.00 mm south of it.",
    );
  });
  test("sides and angles also say how far the angles are from closing", () => {
    expect(misclosureWords(t(0, -0.2, 0.2, -0.0001))).toBe(
      "The last side ends 0.200 m from the start point: 0.000 m east and 0.200 m south of it. " +
        "The angles add up to 0.0001° less than a closed shape needs.",
    );
  });
});

describe("an error from the core is shown, not hidden", () => {
  test("a traverse the core refuses becomes a problem with its message", async () => {
    const fake = fakePlotCore({
      traverseBearings: { code: "InvalidArgument", message: "too short" },
    });
    expect(await previewTyped(fake, F2_SHORT, "none")).toEqual({ problem: "too short" });
  });
});
