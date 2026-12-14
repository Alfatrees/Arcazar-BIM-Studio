/**
 * B0.18 T14 (R5, R28, R29): the plain words of the Properties panel and the Elements tab. A
 * missing level reads "not set", a choice with names is offered by its names, and the core's
 * refusal of an impossible length is written with its numbers in the project's units.
 *
 * Hand values: 1 in = 0.0254 m exactly. 100 m = 3,937.0079 in = 328 ft 1.0079 in, which is
 * 328′-1″ to the nearest 1/8″; 120.0912 m = 4,728 in = 394 ft exactly (394 × 0.3048).
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import type { ProjectInfo } from "../state/generated/core-api.js";
import { loadUnits, projectUnits } from "../state/units.js";
import { CoreRefusal } from "../state/worker/client.js";
import { choiceOptions, plainRefusal, stage } from "./plain.js";

beforeAll(async () => {
  await loadUnits(await readFile(new URL("../wasm/core_wasm_bg.wasm", import.meta.url)));
});

const project = (units: ProjectInfo["units"]): ProjectInfo =>
  ({ name: "P", units, number_format: { grouping: "international" } }) as ProjectInfo;

const refusal = () =>
  new CoreRefusal(
    "InvalidArgument",
    "A floor-to-floor height must be more than 0 m and at most 100 m; 120.0912 m was not accepted",
    { quantity: "length", value: 120.0912, above: 0, at_most: 100 },
  );

describe("stage", () => {
  test("a level that is not set reads 'not set', never 'None'", () => {
    expect(stage(null)).toBe("not set");
    expect(stage(undefined)).toBe("not set");
    expect(stage("brief")).toBe("Brief");
    expect(stage("lod100")).toBe("LOD 100");
  });
});

describe("choiceOptions", () => {
  test("a choice with names is offered by its names; the value stays the letter", () => {
    expect(
      choiceOptions({ choices: ["A", "B"], choice_labels: ["A Residential", "B Educational"] }),
    ).toEqual([
      { value: "A", label: "A Residential" },
      { value: "B", label: "B Educational" },
    ]);
  });
  test("a choice without names is offered by its values", () => {
    expect(choiceOptions({ choices: ["1/2", "1/8"] })).toEqual([
      { value: "1/2", label: "1/2" },
      { value: "1/8", label: "1/8" },
    ]);
  });
  test("a property that is not a choice has no list", () => {
    expect(choiceOptions({})).toBeNull();
  });
});

describe("plainRefusal", () => {
  test("in a metre project the core's own words are kept", () => {
    const units = projectUnits(project("m"));
    expect(plainRefusal(refusal(), "Floor-to-floor height", units)).toBe(refusal().message);
  });
  test("in a feet project the limit and the value are written in feet and inches", () => {
    const text = plainRefusal(refusal(), "Floor-to-floor height", projectUnits(project("ft_in")));
    expect(text).toBe(
      "Floor-to-floor height must be more than 0 and at most 328′-1″; 394′-0″ was not accepted.",
    );
  });
  test("if the numbers cannot be written, the core's own words are kept", () => {
    // A unit choice the core cannot read makes the formatter refuse (review of PR 102).
    const feet = projectUnits(project("ft_in"));
    const broken = {
      ...feet,
      choice: { ...feet.choice, length: "furlong" },
    } as unknown as typeof feet;
    expect(plainRefusal(refusal(), "Floor-to-floor height", broken)).toBe(refusal().message);
  });
  test("a refusal without numbers, or not from the core, is passed on as it is", () => {
    const units = projectUnits(project("ft_in"));
    expect(plainRefusal(new CoreRefusal("InvalidArgument", "Plain."), "X", units)).toBe("Plain.");
    expect(plainRefusal(new Error("Also plain."), "X", units)).toBe("Also plain.");
  });
});
