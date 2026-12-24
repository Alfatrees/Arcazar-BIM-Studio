/**
 * B0.17, faults 2 and 5, where they are shown: the figures card never says "None" of a limit, and
 * the agents' cards name a rule in words, never by its key.
 */
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { rules } from "../agents/Compare.js";
import { Findings } from "../agents/Findings.js";
import { RuleLimits } from "./RuleLimits.js";
import { inNames, type LimitRow } from "./view.js";

const row = (outcome: string) => ({
  name: "height",
  label: "Height",
  quantity: "length",
  limit: null,
  outcome,
  marked: false,
});
let rows: unknown[] = [];

vi.mock("./store.js", async (real) => ({
  ...(await real<object>()),
  useShownResults: () => ({}),
}));
vi.mock("./view.js", async (real) => ({
  ...(await real<object>()),
  limitRows: () => rows as LimitRow[],
}));
vi.mock("../state/units.js", async (real) => ({
  ...(await real<object>()),
  useUnits: () => null,
  useInUnits: () => (words: string) => words,
}));
vi.stubGlobal("sessionStorage", { getItem: () => null });

const shown = (what: ReactElement) => renderToStaticMarkup(what);

test("a limit that is not there reads No limit or Not known on the figures card", () => {
  rows = [row("pass"), row("unknown")];
  const card = shown(createElement(RuleLimits));
  expect(card).toContain("No limit");
  expect(card).toContain("Not known");
  expect(card).not.toContain("None");
});

test("a finding and what was not checked name the rule in words, on both cards", () => {
  const result = { findings: ["height.max"], unchecked: ["height.max"] };
  for (const card of [
    shown(createElement(Findings, { result } as unknown as Parameters<typeof Findings>[0])),
    shown(createElement("div", null, rules(result as unknown as Parameters<typeof rules>[0]))),
  ]) {
    expect(card).toContain("height");
    expect(card).not.toContain("height.max");
  }
});

test("the name of a clause is left as the bye-law has it", () => {
  // Found by arcazar-ai.spec.ts: a clause may hold what looks like a key.
  const words = "Height is over the limit (clause T-height.max)";
  expect(inNames(words)).toBe(words);
});
