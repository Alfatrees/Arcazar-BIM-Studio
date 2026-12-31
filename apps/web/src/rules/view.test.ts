// B0.6 module J (R15, R8): what the Rules panel shows of the attached sheet and of the core's
// results. The rows only name and arrange what the core gave; no figure is worked out here.
// TEST-C is the synthetic sheet of the specification (8.1): TEST-A with the coverage value
// unverified; it stands for no authority.
import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type {
  GoverningRule,
  RuleResults,
  Rules,
  Sheet,
  Trace,
} from "../state/generated/core-api.js";
import {
  allAnswered,
  ASSURANCE,
  brokenFirst,
  conditions,
  keyLabel,
  limitRows,
  editionAfter,
  inNames,
  noLimit,
  outsideBlocks,
  reference,
  ruleReview,
  valueRows,
  verdict,
  type LimitRow,
} from "./view.js";

const sheet = JSON.parse(
  readFileSync(new URL("../../../../tests/rules/sheets/TEST-C.json", import.meta.url), "utf8"),
) as Sheet;

const trace = (unverified: boolean): Trace => ({ notes: [], unverified, used: [] });

test("every value shows its status, assurance, clause, source and dates; unverified is marked", () => {
  const rules: Rules = { attached: { sheet, corrections: [] } };
  const rows = valueRows(rules);
  expect(rows.map((r) => r.key)).toEqual([
    "setback.front",
    "setback.rear",
    "setback.side",
    "far.base",
    "coverage.max",
    "height.max",
  ]);
  const coverage = rows.find((r) => r.key === "coverage.max");
  expect(coverage).toMatchObject({
    label: "Ground coverage",
    amount: 0.4,
    unit: "fraction",
    status: "Unverified",
    marked: true,
    assurance: "Source and clause recorded, not yet checked by a person",
    clause: "T-coverage.max",
    source: {
      title: "Synthetic test source, stands for no authority",
      url: "https://example.invalid/test",
    },
    read: "2026-12-20",
    recheck: "2027-12-20",
  });
  expect(rows.filter((r) => r.marked).map((r) => r.key)).toEqual(["coverage.max"]);
  expect(ASSURANCE.A3).toBe("Checked against the text and tested on worked examples");
});

test("B0.26: a value the second reading verified says so, and never that a person checked it", () => {
  const reading = {
    status: "verified" as const,
    confirmed_by: "Claude, second reading",
    confirmed_on: "2026-12-25",
  };
  const office = {
    ...sheet,
    values: sheet.values.map((v) =>
      v.key === "coverage.max"
        ? { ...v, ...reading }
        : v.key === "far.base"
          ? { ...v, ...reading, confirmed_by: "A. Architect" }
          : v.key === "setback.front"
            ? { ...v, status: "unverified" as const, note: "Not verified. A test reason." }
            : v,
    ),
  };
  const rows = valueRows({ attached: { sheet: office, corrections: [] } });
  const row = (key: string) => rows.find((r) => r.key === key);
  expect(row("coverage.max")).toMatchObject({
    status: "Reviewed by Claude",
    marked: false,
    reviewed: "Second review by Claude, 25 Dec 2026",
    confirmable: true,
    confirmed: null,
    assurance: "Source and clause recorded, not yet checked by a person",
  });
  // A person's check still reads as before, and an open value says why it is open.
  expect(row("far.base")).toMatchObject({
    confirmable: false,
    status: "Verified",
    reviewed: null,
    confirmed: "A. Architect, 2026-12-25",
  });
  expect(row("setback.front")).toMatchObject({
    marked: true,
    note: "Not verified. A test reason.",
  });
});

test("B0.26 F67: a value a person confirmed never says that no person checked it", () => {
  const confirmed = { status: "confirmed" as const, confirmed_by: "A. Architect" };
  const values = sheet.values.map((v) =>
    v.key === "coverage.max" ? { ...v, ...confirmed, confirmed_on: "2026-12-29" } : v,
  );
  const rows = valueRows({ attached: { sheet: { ...sheet, values }, corrections: [] } });
  expect(rows.find((r) => r.key === "coverage.max")).toMatchObject({
    status: "Confirmed",
    assurance: "Source and clause recorded, checked by a person",
    confirmed: "A. Architect, 2026-12-29",
  });
});

test("B0.26: a rule names Claude's review only where it has a value for the plot", () => {
  const value = {
    key: "coverage.max",
    status: "verified" as const,
    confirmed_by: "Claude, second reading",
    confirmed_on: "2026-12-25",
  };
  const rule = (reason: { code: string; message: string } | null) =>
    ({ key: "coverage.max", status: "verified", reason }) as unknown as GoverningRule;
  const none = { code: "core.rules.no_rule", message: "No rule on this sheet applies." };
  expect(ruleReview([rule(none)], value)).toEqual({ status: null, said: null });
  expect(ruleReview([rule(none), rule(null)], value)).toEqual({
    status: "Reviewed by Claude",
    said: "Second review by Claude, 25 Dec 2026",
  });
  // An open value says why with or without a figure for the plot.
  const open = { key: "coverage.max", status: "unverified" as const, note: "Not verified. Why." };
  expect(ruleReview([rule(none)], open)).toEqual({
    status: "Unverified",
    said: "Not verified. Why.",
  });
});

test("a corrected value shows its old and new values; a confirmed one, by whom and when", () => {
  const confirmed = {
    ...sheet,
    values: sheet.values.map((v) =>
      v.key === "coverage.max"
        ? {
            ...v,
            status: "confirmed" as const,
            confirmed_by: "A. Architect",
            confirmed_on: "2026-12-21",
          }
        : v,
    ),
  };
  const rules: Rules = {
    attached: {
      sheet: confirmed,
      corrections: [
        { key: "far.base", before: 1.5, after: 1.75, by: "A. Architect", on: "2026-12-21" },
      ],
    },
  };
  const rows = valueRows(rules);
  expect(rows.find((r) => r.key === "coverage.max")).toMatchObject({
    status: "Confirmed",
    marked: false,
    confirmed: "A. Architect, 2026-12-21",
  });
  expect(rows.find((r) => r.key === "far.base")?.correction).toEqual({
    before: 1.5,
    after: 1.75,
    by: "A. Architect",
    on: "2026-12-21",
  });
  expect(valueRows({})).toEqual([]);
});

test("the limits are the core's figures beside the limits, each marked when it used an unverified value", () => {
  const results = {
    check: {
      blocks: [
        { index: 0, area_outside: 0, outcome: "pass" },
        { index: 1, area_outside: 40, outcome: "fail" },
      ],
      coverage: { used: 200, limit: 480, outcome: "pass", trace: trace(true) },
      height: { used: 18, limit: 15, outcome: "fail", trace: trace(false) },
      far: {
        used: 800,
        base: 1800,
        max: null,
        purchasable: 0,
        obligations: [],
        outcome: "pass",
        trace: trace(false),
      },
    },
    blocks: ["a1", "a2"],
  } as unknown as RuleResults;
  expect(limitRows(results)).toEqual([
    {
      name: "coverage",
      label: "Ground coverage",
      quantity: "area",
      used: 200,
      limit: 480,
      outcome: "pass",
      marked: true,
    },
    {
      name: "far",
      label: "Built-up area",
      quantity: "area",
      used: 800,
      limit: 1800,
      outcome: "pass",
      marked: false,
    },
    {
      name: "height",
      label: "Height",
      quantity: "length",
      used: 18,
      limit: 15,
      outcome: "fail",
      marked: false,
    },
  ]);
  expect(outsideBlocks(results)).toEqual([{ block: "a2", area: 40 }]);
});

test("the verdict names what is broken, and never says that the design complies (B0.24 R35)", () => {
  const row = (used: number, limit: number | null, outcome: string) => ({
    ...{ used, limit, outcome },
    trace: trace(false),
  });
  const of = (coverage: object, height: object, outside = 0, outcome = "permitted") =>
    verdict({
      check: {
        coverage,
        far: row(800, 1800, "pass"),
        height,
        permission: { outcome, trace: trace(false) },
        blocks: [{ index: 0, area_outside: outside }],
      },
      blocks: ["a1"],
      envelope: null,
    } as unknown as RuleResults);
  const kept = row(200, 480, "pass");
  expect(of(kept, row(12, 15, "pass"))).toEqual({ broken: false, says: "No limit is broken" });
  expect(of(kept, row(18, 15, "fail"))).toEqual({ broken: true, says: "Over the limit: height" });
  expect(of(kept, row(18, null, "not_computable"))).toEqual({
    broken: false,
    says: "No limit is broken, 1 of 3 limits not worked out",
  });
  expect(of(kept, row(12, 15, "pass"), 40).says).toBe("An element stands outside the setbacks");
  expect(of(kept, row(12, 15, "pass"), 0, "not_permitted")).toEqual({
    broken: true,
    says: "This use is not allowed here",
  });
  expect(of({ ...kept, trace: trace(true) }, row(12, 15, "pass")).says).toBe(
    "No limit is broken, unverified",
  );
});

test("every key of the Uttar Pradesh sheets has a name in words, never its key", () => {
  // Found in Claude's try-out of B0.6 (T14): side setbacks, purchasable FAR, the high-rise height
  // and room heights were shown as keys, such as "setback.side_1".
  const dir = new URL("../../../../packs/rule-sheets/up/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  expect(files.length).toBeGreaterThan(50);
  for (const file of files) {
    const sheet = JSON.parse(readFileSync(new URL(file, dir), "utf8")) as Sheet;
    for (const v of sheet.values) {
      const label = keyLabel(v.key);
      expect(label, `${file} ${v.key}`).not.toBe(v.key);
      expect(label, `${file} ${v.key}`).not.toMatch(/[._]/);
    }
  }
  expect(keyLabel("setback.side_1")).toBe("Side setback, first side");
  expect(keyLabel("far.purchasable.factor")).toBe(
    "Purchasable floor area ratio, factor of its charge",
  );
  expect(keyLabel("far.purchasable.share")).toBe(
    "Purchasable floor area ratio, greatest share of the base",
  );
  expect(keyLabel("room.min.kitchen.height")).toBe("Kitchen, least height");
  expect(keyLabel("room.min.ews_lig_first_room.area")).toBe("EWS and LIG first room, least area");
});

test("a condition that a longer one already says is not said twice", () => {
  const used = (condition: string) => ({ clause: "3.2.4.3", condition }) as Trace["used"][number];
  const low = "for a building below 15 m";
  const both = `only with light and air; ${low}`;
  const found = conditions({ ...trace(false), used: [used(low), used(both), used(both)] });
  expect(found).toEqual([{ text: both, clause: "3.2.4.3" }]);
});

test("a limit the core could not compute says why, with the value's name", () => {
  const none = { limit: null, outcome: "not_computable", used: 1, trace: trace(false) };
  const message = "Enter the area class to apply far.base";
  const reason = { code: "core.rules.fact_needed", message };
  const check = { coverage: none, far: { ...none, reason }, height: none, blocks: [] };
  const rows = limitRows({ check, blocks: [] } as unknown as RuleResults);
  expect(rows.map((r) => r.reason)).toEqual([
    undefined,
    "Enter the area class to apply floor area ratio",
    undefined,
  ]);
});

test("a rule's reference names its clause, its order and the order that amended it", () => {
  const rule = { key: "far.base", text: "2.00", clause: "3.2.2.3", order: "GO 1" };
  expect(reference(rule)).toBe("Clause 3.2.2.3, GO 1");
  expect(reference({ ...rule, amended_by: "I/2" })).toBe("Clause 3.2.2.3, GO 1, amended by I/2");
});

test("a sentence of the core names a value, never its key (B0.17, E8)", () => {
  expect(inNames("Height: No rule on this sheet applies to height.max for this site.")).toBe(
    "Height: No rule on this sheet applies to height for this site.",
  );
  expect(inNames("0.45 of 6,551.46 m²")).toBe("0.45 of 6,551.46 m²");
});

test("no limit in the bye-law reads apart from a limit that is not known (B0.17, E16)", () => {
  expect(noLimit({ outcome: "pass" })).toBe("No limit");
  expect(noLimit({ outcome: "not_computable" })).toBe("Not known");
});

test("coverage over its limit only by its place says so (B0.17, E5)", () => {
  const row = (used: number, limit: number | null, outcome: string) => ({
    ...{ used, limit, outcome },
    trace: trace(false),
  });
  const reasonOf = (coverage: ReturnType<typeof row>) => {
    const check = { coverage, far: row(0, 1, "pass"), height: row(0, 1, "pass"), blocks: [] };
    return limitRows({ check, blocks: [] } as unknown as RuleResults)[0]?.reason;
  };
  expect(reasonOf(row(168, 204, "fail"))).toBe("A part stands outside the setbacks");
  expect(reasonOf(row(210, 204, "fail"))).toBeUndefined();
  expect(reasonOf(row(168, 204, "pass"))).toBeUndefined();
});

test("a broken limit stands first, and the others keep their order", () => {
  const row = (name: string, outcome: string) => ({ name, outcome }) as unknown as LimitRow;
  const rows = [row("coverage", "pass"), row("far", "not_computable"), row("height", "fail")];
  expect(brokenFirst(rows).map((r) => r.name)).toEqual(["height", "coverage", "far"]);
});

test("B0.27: a figure that rests on an answer says so with its source, never verified", () => {
  const answer = {
    question: "small-multi-unit-height",
    by: "A. Architect",
    on: "2026-12-26",
    source: "Letter 7",
  };
  const row = { key: "height.max", status: "unverified", by_answer: answer } as GoverningRule;
  expect(ruleReview([row], sheet.values[0])).toEqual({
    status: "By your answer",
    said: "Source: Letter 7",
  });
  // One row of a table answered: the others stay as open as they were.
  const open = { key: "height.max", status: "unverified" } as GoverningRule;
  const unread = sheet.values.find((v) => v.status === "unverified");
  expect(ruleReview([row, open], unread).status).toBe("Unverified");
  expect([allAnswered([row, open]), allAnswered([row, row]), allAnswered([])]).toEqual([
    false,
    true,
    false,
  ]);
  const used = [{ key: "height.max", by_answer: answer }] as Trace["used"];
  const part = { used: 1, limit: 2, outcome: "pass", trace: trace(false) };
  const results = {
    check: {
      coverage: part,
      far: { ...part, base: 2 },
      height: { ...part, trace: { ...trace(false), used } },
      permission: { outcome: "permitted", trace: trace(false) },
      blocks: [],
    },
    blocks: [],
  } as unknown as RuleResults;
  expect(limitRows(results).map((l) => l.answer?.source ?? null)).toEqual([null, null, "Letter 7"]);
  expect(verdict(results).says).toBe("No limit is broken, by your answer");
  // An answer under the permission or the setbacks alone is said too.
  const plain = { ...results.check, height: { ...results.check.height, trace: trace(false) } };
  const none = { ...results, check: plain };
  expect(verdict(none).says).toBe("No limit is broken");
  const permission = { ...plain.permission, trace: { ...trace(false), used } };
  expect(verdict({ ...none, check: { ...plain, permission } }).says).toContain("by your answer");
  const envelope = { trace: { ...trace(false), used } } as unknown as RuleResults["envelope"];
  expect(verdict({ ...none, envelope }).says).toContain("by your answer");
});

test("more floors than the bye-law allows are said, and in the head of the panel (B0.26 F14)", () => {
  const over = { object: "a1", floors: 5, most: 3, over: true };
  const look = { ...over, floors: 4, over: false };
  const limit = { used: 1, limit: 2, outcome: "pass", trace: trace(false) };
  const of = (storeys: object[]) =>
    verdict({
      check: {
        ...{ coverage: limit, far: limit, height: limit },
        permission: { outcome: "permitted", trace: trace(false) },
        blocks: [],
      },
      blocks: [],
      envelope: null,
      storeys,
    } as unknown as RuleResults);
  expect(of([over])).toEqual({ broken: true, says: "More floors than allowed" });
  expect(of([look])).toEqual({
    broken: false,
    says: "No limit is broken, the number of floors to be looked at",
  });
});

test("a bye-law's title says its year once (B0.26 F5)", () => {
  const title = (instrument: string, edition: string) =>
    `${instrument}${editionAfter({ instrument, edition })}`;
  expect(title("Development Byelaws 2025", "2025 (PRF3)")).toBe("Development Byelaws 2025 (PRF3)");
  expect(title("Test sheet", "1")).toBe("Test sheet, 1");
});
