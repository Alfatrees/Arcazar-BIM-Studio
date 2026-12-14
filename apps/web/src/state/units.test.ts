/**
 * B0.18 T6 (R46, R47, R51, check V38; D-127 items 3 and 4): the one units function every screen
 * calls. The saved unit is mapped to the system the screens see (`m`, `cm`, `mm` Metric; `ft`
 * and `ft_in` Imperial, feet and inches), and every value is written by the core's own
 * formatter. Nothing saved is rewritten.
 *
 * Hand values: 1 ft = 0.3048 m and 1 in = 0.0254 m exactly (international foot, 1959), so
 * 1 ft² = 0.3048² = 0.09290304 m².
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import { loadCore, type Core } from "../core.js";
import type { Answer, ProjectInfo, Units } from "./generated/core-api.js";
import { ModelView, type ModelSource } from "./modelView.js";
import {
  formatQuantity,
  loadUnits,
  parseQuantity,
  projectUnits,
  shownLength,
  type ProjectUnits,
} from "./units.js";
import { CoreRefusal } from "./worker/client.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);

interface OldProject {
  about: string;
  state_hash: string;
  open: unknown;
}

let core: Core;

beforeAll(async () => {
  const bytes = await readFile(wasm);
  core = await loadCore(bytes);
  await loadUnits(bytes);
});

async function fixture(name: string): Promise<OldProject> {
  const url = new URL(`./fixtures/${name}`, import.meta.url);
  return JSON.parse(await readFile(url, "utf8")) as OldProject;
}

/** The project's answer as the core gives it, as the screens get it. */
function info(p: ReturnType<Core["openProject"]>): ProjectInfo {
  const a = JSON.parse(
    p.query(JSON.stringify({ name: "project", args: {} })),
  ) as Answer<ProjectInfo>;
  if (!("ok" in a)) throw new Error(`project refused: ${a.error.message}`);
  return a.ok;
}

/** A project answer with only what the mapping reads. */
function saved(units: Units, properties: ProjectInfo["properties"] = {}): ProjectInfo {
  return {
    name: "P",
    units,
    number_format: { decimals: 2, grouping: "international" },
    properties,
  };
}

const PERSON = "0193d0000000700080000000000003a3";
const given = { by: "person", person: PERSON, proposed: false } as const;

describe("V38: an old feet project opens as Imperial, feet and inches", () => {
  for (const name of ["old-ft-project.json", "old-ft-in-project.json"]) {
    test(name, async () => {
      const old = await fixture(name);
      const p = core.openProject(JSON.stringify(old.open));
      // Nothing saved was rewritten: the history replays to the hash it recorded.
      expect(p.stateHash()).toBe(old.state_hash);
      const u = projectUnits(info(p));
      expect(u.system).toBe("imperial");
      expect(u.length).toBe("ft_in");
      // 6.096 m ÷ 0.3048 = 20 ft exactly: 20′-0″, never 20.00 ft.
      const length = formatQuantity(6.096, "length", u);
      expect(length).toBe("20′-0″");
      expect(length).not.toContain("ft");
      expect(formatQuantity(6.096, "length", u, "field")).toBe("20′-0″");
      // 55.741824 m² ÷ 0.09290304 = 600 ft² (20 × 30 ft), two decimals. The ft fixture saved
      // its areas as m² separately; areas follow the system (R46, D-127 item 3).
      expect(formatQuantity(55.741824, "area", u)).toBe("600.00 ft²");
      expect(formatQuantity(55.741824, "plot_area", u)).toBe("600.00 ft²");
      // Reading the screen's units changed nothing either.
      expect(p.stateHash()).toBe(old.state_hash);
    });
  }

  test("the screens' snapshot carries feet and inches for a project saved in ft", async () => {
    const old = await fixture("old-ft-project.json");
    const p = core.openProject(JSON.stringify(old.open));
    const source: ModelSource = {
      stateHash: () => Promise.resolve(p.stateHash()),
      display: () =>
        Promise.resolve({
          index: JSON.stringify({ ok: { objects: [] } }),
          positions: new Float32Array(),
          indices: new Uint32Array(),
          lines: new Float32Array(),
        }),
      query: <T>() => Promise.resolve(info(p) as T),
      subscribe: () => () => undefined,
    };
    const view = new ModelView(source);
    await view.refresh();
    expect(view.current()?.project?.units).toBe("ft_in");
    expect(p.stateHash()).toBe(old.state_hash);
  });
});

describe("R47: the saved unit mapped to the system", () => {
  const cases: [Units, "metric" | "imperial", string][] = [
    ["m", "metric", "m"],
    ["cm", "metric", "cm"],
    ["mm", "metric", "mm"],
    ["ft", "imperial", "ft_in"],
    ["ft_in", "imperial", "ft_in"],
  ];
  for (const [unit, system, length] of cases) {
    test(`${unit} is ${system}, ${length}`, () => {
      const u = projectUnits(saved(unit));
      expect(u.system).toBe(system);
      expect(u.length).toBe(length);
      expect(u.choice.length).toBe(length);
      expect(shownLength(unit)).toBe(length);
      // Areas and the plot area follow the system (R46).
      const area = system === "metric" ? "m2" : "ft2";
      expect(u.choice.area).toBe(area);
      expect(u.choice.plot_area).toBe(area);
    });
  }

  test("an area unit saved apart does not change what is shown (R46)", () => {
    const apart = (value: string) => ({ value, given });
    const u = projectUnits(
      saved("m", {
        "arc.project.area_unit": apart("ft2"),
        "arc.project.plot_area_unit": apart("acre"),
      }),
    );
    expect(u.choice.area).toBe("m2");
    expect(u.choice.plot_area).toBe("m2");
  });

  test("the inch fraction and the grouping are the project's", () => {
    const fraction = (value: string) =>
      projectUnits(saved("ft_in", { "arc.project.inch_fraction": { value, given } })).choice
        .inch_fraction;
    expect(fraction("1")).toBe(1);
    expect(fraction("1/2")).toBe(2);
    expect(fraction("1/4")).toBe(4);
    expect(fraction("1/8")).toBe(8);
    // A retired 1/16″ is shown at 1/8″ (D-125 item 1, D-129 item 2).
    expect(fraction("1/16")).toBe(8);
    expect(projectUnits(saved("ft_in")).choice.inch_fraction).toBe(8);
    const indian = projectUnits({
      ...saved("m"),
      number_format: { decimals: 2, grouping: "indian" },
    });
    expect(indian.choice.grouping).toBe("indian");
  });

  test("an agent's unconfirmed inch fraction is not used", () => {
    const u = projectUnits(
      saved("ft_in", {
        "arc.project.inch_fraction": {
          value: "1/2",
          given: { by: "agent", person: PERSON, proposed: true },
        },
      }),
    );
    expect(u.choice.inch_fraction).toBe(8);
  });
});

describe("R51 and metric: values written by the core's formatter", () => {
  const metric = (unit: Units): ProjectUnits => projectUnits(saved(unit));

  test("metres, centimetres and millimetres on a drawing", () => {
    // D-071 item 3: metres two decimals, centimetres one, millimetres whole.
    // 6.096 m = 609.6 cm = 6096 mm.
    expect(formatQuantity(6.096, "length", metric("m"))).toBe("6.10 m");
    expect(formatQuantity(6.096, "length", metric("cm"))).toBe("609.6 cm");
    expect(formatQuantity(6.096, "length", metric("mm"))).toBe("6,096 mm");
    // 6.096 × 9.144 = 55.741824 m², to 0.01 m².
    expect(formatQuantity(55.741824, "area", metric("mm"))).toBe("55.74 m²");
  });

  test("a field shows one more digit in metres", () => {
    // 6.096 m to 0.001 m.
    expect(formatQuantity(6.096, "length", metric("m"), "field")).toBe("6.096 m");
  });

  test("feet and inches with a fraction, and under a foot", () => {
    const u = projectUnits(saved("ft_in"));
    // 3.8227 m ÷ 0.0254 = 150.5 in = 12 ft 6 1/2 in.
    expect(formatQuantity(3.8227, "length", u)).toBe("12′-6 1/2″");
    // 0.1524 m ÷ 0.0254 = 6 in.
    expect(formatQuantity(0.1524, "length", u)).toBe("0′-6″");
  });

  test("a value that cannot be shown is said in words", () => {
    expect(formatQuantity(Number.NaN, "length", metric("m"))).toBe("This value cannot be shown.");
  });

  test("what is shown is read back by the core", () => {
    const u = projectUnits(saved("ft"));
    // 12′-6 1/2″ = 150.5 in × 0.0254 = 3.8227 m; tolerance 1e-9 m.
    expect(Math.abs(parseQuantity("12′-6 1/2″", "length", u) - 3.8227)).toBeLessThanOrEqual(1e-9);
    // 600.00 ft² × 0.09290304 = 55.741824 m²; tolerance 1e-9 m².
    expect(Math.abs(parseQuantity("600.00 ft²", "area", u) - 55.741824)).toBeLessThanOrEqual(1e-9);
    // 1,250 cm = 12.5 m.
    expect(parseQuantity("1,250 cm", "length", metric("m"))).toBe(12.5);
  });

  test("text that does not read is refused in the core's words", () => {
    const u = projectUnits(saved("ft_in"));
    let refusal: unknown;
    try {
      parseQuantity("12 ft 6 x", "length", u);
    } catch (e) {
      refusal = e;
    }
    expect(refusal).toBeInstanceOf(CoreRefusal);
    expect((refusal as CoreRefusal).code).toBe("InvalidArgument");
    expect((refusal as CoreRefusal).message).toContain("is not a length I can read");
  });
});
