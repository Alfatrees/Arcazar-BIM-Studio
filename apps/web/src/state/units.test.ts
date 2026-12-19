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
import type { Answer, Context, ProjectInfo, Quantity, Units } from "./generated/core-api.js";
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

interface BlockAnswer {
  parameters: { footprint: { box: { width: number } } };
  values: { footprint_area: number };
}

/** The fixtures' block, as the core's `object` answer gives it. */
function blockOf(p: ReturnType<Core["openProject"]>): BlockAnswer {
  const request = { name: "object", args: { id: "0193d0000000700080000000000003b2" } };
  const a = JSON.parse(p.query(JSON.stringify(request))) as Answer<BlockAnswer>;
  if (!("ok" in a)) throw new Error(`object refused: ${a.error.message}`);
  return a.ok;
}

const PERSON = "0193d0000000700080000000000003a3";
const given = { by: "person", person: PERSON, proposed: false } as const;

interface OldOpen {
  project: string;
  option: string;
  entries: { command: unknown; author: unknown; time: number }[];
}

/**
 * The fixture's project made again in this version: its own commands applied in order to an
 * empty model of the same project and option. Since B0.14 a history stored by an older engine
 * is refused (R16, D-115), and V38's checks hold on the same project made again.
 */
function madeAgain(old: OldProject): ReturnType<Core["openProject"]> {
  const o = old.open as OldOpen;
  const p = core.openProject(JSON.stringify({ project: o.project, option: o.option }));
  for (const e of o.entries) {
    const a = JSON.parse(
      p.apply(JSON.stringify({ command: e.command, author: e.author, time: e.time })),
    ) as Answer<unknown>;
    if (!("ok" in a)) throw new Error(`command refused: ${a.error.message}`);
  }
  return p;
}

describe("V38: a feet project shows as Imperial, feet and inches", () => {
  for (const name of ["old-ft-project.json", "old-ft-in-project.json"]) {
    // B0.14 (R16, V10, D-115): replaces "<name>", which opened the stored old history and kept
    // its old hash.
    test(`${name}: the history stored before B0.14 is refused as an old format`, async () => {
      const old = await fixture(name);
      expect(() => core.openProject(JSON.stringify(old.open))).toThrow(
        "This project was saved in an older format (3) and cannot be opened. Make it again in this version",
      );
    });

    test(`${name}: made again in this version`, async () => {
      const old = await fixture(name);
      const p = madeAgain(old);
      const before = p.stateHash();
      const u = projectUnits(info(p));
      expect(u.system).toBe("imperial");
      expect(u.length).toBe("ft_in");
      // The block's width and footprint area as the core holds them, not typed here.
      const block = blockOf(p);
      const width = block.parameters.footprint.box.width;
      const area = block.values.footprint_area;
      // The fixture's block is 6.096 by 9.144 m: 6.096 × 9.144 = 55.741824 m², to 1e-9.
      expect(width).toBe(6.096);
      expect(Math.abs(area - 55.741824)).toBeLessThanOrEqual(1e-9);
      // 6.096 m ÷ 0.3048 = 20 ft exactly: 20′-0″, never 20.00 ft.
      const length = formatQuantity(width, "length", u);
      expect(length).toBe("20′-0″");
      expect(length).not.toContain("ft");
      expect(formatQuantity(width, "length", u, "field")).toBe("20′-0″");
      // 55.741824 m² ÷ 0.09290304 = 600 ft² (20 × 30 ft), two decimals. The ft fixture saved
      // its areas as m² separately; areas follow the system (R46, D-127 item 3).
      expect(formatQuantity(area, "area", u)).toBe("600.00 ft²");
      expect(formatQuantity(area, "plot_area", u)).toBe("600.00 ft²");
      // Reading the screen's units changed nothing.
      expect(p.stateHash()).toBe(before);
    });
  }

  test("the screens' snapshot carries feet and inches for a project saved in ft", async () => {
    const old = await fixture("old-ft-project.json");
    const p = madeAgain(old);
    const before = p.stateHash();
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
    // The unit as saved stays beside it, for the one command that stores the project's info.
    expect(view.current()?.savedUnits).toBe("ft");
    expect(p.stateHash()).toBe(before);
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

describe("the screens and the core's own show path write the same text", () => {
  const AGENT = { person: PERSON, agent_run: "0193d0000000700080000000000003a4" };
  type Line = [property: string, value: string, by?: "agent"];
  const setUps: [Units, Line[], "international" | "indian"][] = [
    ["m", [["arc.project.area_unit", "ft2"]], "international"],
    [
      "cm",
      [
        ["arc.project.area_unit", "ft2"],
        ["arc.project.plot_area_unit", "acre"],
      ],
      "international",
    ],
    ["mm", [["arc.project.area_unit", "m2"]], "indian"],
    ["ft", [], "international"],
    ["ft", [["arc.project.area_unit", "m2"]], "international"],
    ["ft_in", [], "international"],
    [
      "ft_in",
      [
        ["arc.project.inch_fraction", "1/2"],
        ["arc.project.inch_fraction", "1/4", "agent"],
      ],
      "international",
    ],
    ["ft_in", [["arc.project.inch_fraction", "1/16"]], "international"],
  ];
  // Lengths and areas of every kind: under a foot, with a fraction, whole feet, long, tiny.
  const lengths = [0.1524, 3.8227, 6.096, 12.3456, 0.003, 1234.5678];
  const areas = [55.741824, 1234.5678, 0.5];

  for (const [unit, lines, grouping] of setUps) {
    const label = lines.map(([p, v, by]) => `${p}=${v}${by === undefined ? "" : ` by ${by}`}`);
    test(`${unit} ${grouping} ${label.join(", ")}`, () => {
      const p = core.openProject(
        JSON.stringify({
          project: "0193d0000000700080000000000003c1",
          option: "0193d0000000700080000000000003c2",
        }),
      );
      let seen = 0;
      const apply = (command: unknown, author: unknown) => {
        const a = JSON.parse(
          p.apply(JSON.stringify({ command, author, time: 1797206400000 + seen })),
        ) as Answer<{ entry: { sequence: number } }>;
        if (!("ok" in a)) throw new Error(`refused: ${a.error.message}`);
        seen = a.ok.entry.sequence;
      };
      apply(
        {
          name: "project.set_info",
          version: 1,
          args: { name: "P", units: unit, number_format: { decimals: 2, grouping } },
        },
        { person: PERSON },
      );
      for (const [property, value, by] of lines) {
        apply(
          {
            name: "object.set_properties",
            version: 1,
            args: { lines: [{ element: "project", property, value, seen_at: seen }] },
          },
          by === "agent" ? AGENT : { person: PERSON },
        );
      }
      const u = projectUnits(info(p));
      const items = (["drawing", "field"] as const).flatMap((context) => [
        ...lengths.map((value) => ({ value, quantity: "length" as const, context })),
        ...areas.map((value) => ({ value, quantity: "area" as const, context })),
        ...areas.map((value) => ({ value, quantity: "plot_area" as const, context })),
      ]);
      const shown = JSON.parse(
        p.query(JSON.stringify({ name: "show", args: { values: items } })),
      ) as Answer<{ texts: string[] }>;
      if (!("ok" in shown)) throw new Error(`show refused: ${shown.error.message}`);
      const ours = items.map((i) => formatQuantity(i.value, i.quantity, u, i.context));
      expect(ours).toEqual(shown.ok.texts);
    });
  }
});

describe("formatQuantity's refusals", () => {
  test("only 'cannot be shown' is answered in words; a wrong request is an error", () => {
    const u = projectUnits(saved("m"));
    expect(formatQuantity(Number.POSITIVE_INFINITY, "length", u)).toBe(
      "This value cannot be shown.",
    );
    expect(() => formatQuantity(1, "volume" as Quantity, u)).toThrow(CoreRefusal);
    expect(() => formatQuantity(1, "length", u, "poster" as Context)).toThrow(CoreRefusal);
  });
});
