/**
 * B0.18 T7 (R21, R23, R46, R47): the one unit system drop-down shared by the projects page and
 * Manage > Project information and units. Its entries, the length unit each choice stores, and
 * the plain names of the units, which follow the system.
 */
import { describe, expect, test } from "vitest";
import type { ModelSnapshot } from "../state/modelView.js";
import type { PlotCore } from "./plot-core.js";
import { pendingChoice, projectInfoArgs, storeProjectInfo } from "./ProjectInfoForm.js";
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

describe("the unit system property follows a system chosen (review of PR 97, M1)", () => {
  const snapshot = (units: string, saved: string) =>
    ({
      project: { name: "P", units, number_format: { decimals: 2, grouping: "international" } },
      savedUnits: saved,
    }) as unknown as ModelSnapshot;
  /** A core that records what is applied; the project's properties were read at position 7. */
  function recording() {
    const sent: [string, unknown][] = [];
    const core = {
      apply: (name: string, args: unknown) => {
        sent.push([name, args]);
        return Promise.resolve();
      },
      projectProperties: () => Promise.resolve({ position: 7, properties: [] }),
    } as unknown as PlotCore;
    return { sent, core };
  }
  test("Imperial to Metric stores the unit, then arc.project.unit_system as metric", async () => {
    const { sent, core } = recording();
    await storeProjectInfo(core, snapshot("ft_in", "ft_in"), "P", "international", "cm");
    expect(sent.map(([n]) => n)).toEqual(["project.set_info", "object.set_properties"]);
    expect((sent[0]?.[1] as { units: string }).units).toBe("cm");
    expect(sent[1]?.[1]).toEqual({
      lines: [
        { element: "project", property: "arc.project.unit_system", value: "metric", seen_at: 7 },
      ],
    });
  });
  test("Metric to Imperial stores imperial", async () => {
    const { sent, core } = recording();
    await storeProjectInfo(core, snapshot("m", "m"), "P", "international", "ft_in");
    expect(sent[1]?.[1]).toMatchObject({ lines: [{ value: "imperial" }] });
  });
  test("no system chosen, or the same system, stores no unit system (R47)", async () => {
    const none = recording();
    await storeProjectInfo(none.core, snapshot("ft_in", "ft"), "P", "international");
    expect(none.sent.map(([n]) => n)).toEqual(["project.set_info"]);
    const same = recording();
    await storeProjectInfo(same.core, snapshot("m", "m"), "P", "international", "mm");
    expect(same.sent.map(([n]) => n)).toEqual(["project.set_info"]);
  });
});

describe("a choice is kept until the project shows it (review of PR 97, N1)", () => {
  test("a choice the saved unit does not yet hold is kept, so a second Apply sends it again", () => {
    // Applied Centimetres; the snapshot still holds the old saved m.
    expect(pendingChoice("cm", "m")).toBe("cm");
    // An old ft project: choosing Imperial (ft_in) is kept until ft_in is saved (R47).
    expect(pendingChoice("ft_in", "ft")).toBe("ft_in");
  });
  test("once the saved unit is the choice, the choice is let go", () => {
    expect(pendingChoice("cm", "cm")).toBeNull();
    expect(pendingChoice(null, "m")).toBeNull();
  });
});
