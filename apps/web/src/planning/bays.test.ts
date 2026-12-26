/**
 * B0.18 T8 review of PR 101: the Grid tool's bay lists in the project's units (R11).
 *
 * - A width written with a grouping comma (4,200 mm; 1,200 cm) in a list separated by commas is
 *   refused in plain words, never split into 4 and 200.
 * - A refusal names its field, as the box tool's options do.
 * - The widths kept through unit changes are the metre values read when typed, never the
 *   rounded text: Metric 4.2 m → Imperial 13′-9 3/8″ → Metric gives 4.2 m exactly.
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import { loadUnits, type ProjectUnits, type ShownLength } from "../state/units.js";
import { usePlanning, type ToolChoice } from "./store.js";
import { bayValues, readBays, rewrittenBays } from "./tools.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);

beforeAll(async () => {
  await loadUnits(await readFile(wasm));
});

function units(length: ShownLength): ProjectUnits {
  const area = length === "ft_in" ? "ft2" : "m2";
  return {
    system: length === "ft_in" ? "imperial" : "metric",
    length,
    choice: { length, area, plot_area: area, inch_fraction: 8, grouping: "international" },
  };
}

const COMMA =
  "Bays across: A width has a comma in it: separate the widths with ; (for example 4,200 mm; 4,200 mm).";

describe("a width with a grouping comma", () => {
  test("is refused in a Millimetres project, not split into 4 and 200", () => {
    expect(() => readBays("Bays across", "4,200, 4,200", units("mm"))).toThrow(COMMA);
    expect(() => readBays("Bays across", "4,200 mm, 4,200 mm", units("mm"))).toThrow(COMMA);
  });

  test("is refused in a Centimetres project", () => {
    expect(() => readBays("Bays across", "1,200 cm, 1,200 cm", units("cm"))).toThrow(COMMA);
  });

  test("is read when the widths are separated by semicolons: 4.2 m each", () => {
    const read = readBays("Bays across", "4,200 mm; 4,200 mm", units("mm"));
    expect(read).toHaveLength(2);
    for (const v of read) expect(Math.abs(v - 4.2)).toBeLessThan(1e-9);
  });

  test("a list of decimals with commas and no spaces still reads: 4.2 and 3.6 m", () => {
    const read = readBays("Bays across", "4.2,3.6", units("m"));
    expect(Math.abs((read[0] ?? 0) - 4.2)).toBeLessThan(1e-9);
    expect(Math.abs((read[1] ?? 0) - 3.6)).toBeLessThan(1e-9);
  });
});

test("plain metric widths may stand with spaces; what may be one number is refused", () => {
  expect(readBays("Bays across", "5 4 5", units("m"))).toEqual([5, 4, 5]);
  expect(readBays("Bays across", " 4200 3600.5 ", units("mm"))).toHaveLength(2);
  expect(() => readBays("Bays across", "4 200", units("mm"))).toThrow(/^Bays across: /);
  expect(() => readBays("Bays across", "4.2 m wide", units("m"))).toThrow(/^Bays across: /);
});

test("a width that does not read is refused with its field's name", () => {
  expect(() => readBays("Bays along", "wide", units("m"))).toThrow(/^Bays along: /);
});

describe("widths kept through unit changes", () => {
  test("Metric 4.2 m, Imperial, Metric again: the grid's widths are 4.2 m exactly", () => {
    const metric = units("m");
    const imperial = units("ft_in");
    usePlanning.getState().choose({
      across: "4.2, 4.2, 4.2",
      along: "3",
      written: metric,
      bays: { across: null, along: null },
    });
    const step = (to: ProjectUnits) => {
      const next = rewrittenBays(usePlanning.getState().choice, to);
      if (next !== null) usePlanning.getState().choose(next);
    };
    step(imperial);
    expect(usePlanning.getState().choice.across).toBe("13′-9 3/8″, 13′-9 3/8″, 13′-9 3/8″");
    step(metric);
    const choice: ToolChoice = usePlanning.getState().choice;
    expect(choice.across).toBe("4.200 m, 4.200 m, 4.200 m");
    const across = bayValues("Bays across", "across", choice, metric);
    expect(across).toHaveLength(3);
    for (const v of across) expect(Math.abs(v - 4.2)).toBeLessThan(1e-9);
    const along = bayValues("Bays along", "along", choice, metric);
    expect(Math.abs((along[0] ?? 0) - 3)).toBeLessThan(1e-9);
  });

  test("a width typed after a change is used as typed", () => {
    const metric = units("m");
    usePlanning.getState().choose({
      across: "4.25",
      written: metric,
      bays: { across: null, along: null },
    });
    const read = bayValues("Bays across", "across", usePlanning.getState().choice, metric);
    expect(Math.abs((read[0] ?? 0) - 4.25)).toBeLessThan(1e-9);
  });
});
