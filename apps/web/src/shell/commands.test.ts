/**
 * B0.5 checks V16 and V24 over the command registry.
 *
 * (a) The registry matches plan section 9.9 tool by tool: the same tabs, groups, names and phases.
 *     The expected list is read from the plan itself, so the screen and the plan cannot drift.
 * (b) Every control that works now ("now") has a binding (D-045).
 * (c) Every bound core command exists in the generated `CommandArgs`; every bound query and core
 *     function is a known name; every bound screen action exists.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { CORE_FUNCTIONS, CORE_QUERIES, controls, laterOf, type Control } from "./commands.js";
import { screenActionIds } from "./actions.js";

const PLAN = new URL("../../../../docs/core-build-plan/09-interface.md", import.meta.url);
const CORE_API = new URL("../state/generated/core-api.ts", import.meta.url);

interface PlanTool {
  tab: string;
  group: string;
  name: string;
  phase: string;
}

const PHASE = /^(now|B\d+(?:\.\d+)?)\b/;

/** Lower case, single spaces, no trailing full stop: the form names are compared in. */
function norm(text: string): string {
  return text.trim().replace(/\s+/g, " ").replace(/\.$/, "").toLowerCase();
}

/**
 * Splits on ", " outside parentheses. A part starting "including" belongs to the one before,
 * and a single letter to the one after.
 */
function splitList(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (depth === 0 && text.startsWith(", ", i)) {
      parts.push(current);
      current = "";
      i++;
      continue;
    }
    current += c;
  }
  parts.push(current);
  const merged: string[] = [];
  for (const part of parts) {
    const last = merged.length - 1;
    // "L, T and U shapes": a single letter belongs with the part after it.
    if (last >= 0 && /^[A-Z]$/.test(merged[last] ?? "")) {
      merged[last] = `${merged[last] ?? ""}, ${part}`;
    } else if (
      last >= 0 &&
      (part.startsWith("including ") || merged[last]?.includes(", including "))
    ) {
      merged[last] = `${merged[last] ?? ""}, ${part}`;
    } else {
      merged.push(part);
    }
  }
  return merged.map((p) => p.trim()).filter((p) => p !== "");
}

/**
 * Reads one cell of a 9.9 table. Sentences are split on ". "; in list mode also on "; ".
 * "Group: a, b: phase" names a group; "a, b: phase" continues the last group (or the default).
 * In whole mode (the Panels table) each sentence is one item. A sentence without a phase is
 * description, not a tool.
 */
function readCell(
  tab: string,
  defaultGroup: string,
  cell: string,
  mode: "list" | "whole",
): PlanTool[] {
  const out: PlanTool[] = [];
  let group = defaultGroup;
  const sentences = cell
    .trim()
    .replace(/\.$/, "")
    .split(/\. (?=[A-Z])/);
  for (const sentence of sentences) {
    const pieces = mode === "list" ? sentence.split("; ") : [sentence];
    for (const piece of pieces) {
      const match = /^(.*): (.*)$/.exec(piece);
      if (match === null) continue;
      const phase = PHASE.exec(match[2] ?? "")?.[1];
      if (phase === undefined) continue;
      let items = match[1] ?? "";
      const named = /^([^:]+): (.*)$/.exec(items);
      if (named !== null) {
        group = named[1] ?? group;
        items = named[2] ?? "";
      }
      const names = mode === "list" ? splitList(items) : [items];
      for (const name of names) out.push({ tab, group: norm(group), name: norm(name), phase });
    }
  }
  return out;
}

/** Every tool of plan 9.9, in order. */
function planTools(): PlanTool[] {
  const text = readFileSync(PLAN, "utf8");
  const start = text.indexOf("## 9.9 ");
  expect(start, "plan 9.9 exists").toBeGreaterThan(0);
  const section = text.slice(start);
  const tools: PlanTool[] = [];
  let heading = "";
  let header = "";
  for (const line of section.split("\n")) {
    const bold = /^\*\*(.+)\*\*$/.exec(line.trim());
    if (bold) heading = bold[1] ?? "";
    if (!line.startsWith("| ") || line.startsWith("| ---")) continue;
    const cells = line
      .slice(2, -2)
      .split(" | ")
      .map((c) => c.trim());
    const [first = "", second = ""] = cells;
    if (["Group", "Tab", "Panel", "Section"].includes(first)) {
      header = first;
      continue;
    }
    if (header === "Tab") {
      tools.push(...readCell(norm(first), first, second, "list"));
    } else if (header === "Panel") {
      tools.push(...readCell("panels", first, second, "whole"));
    } else if (header === "Section") {
      tools.push(...readCell("settings", first, second, "list"));
    } else if (first === "Top bar") {
      tools.push(...readCell("top bar", first, second, "list"));
    } else if (first.startsWith("File: ")) {
      tools.push(...readCell("file", first.slice(6), second, "list"));
    } else {
      tools.push(...readCell(norm(heading), first, second, "list"));
    }
  }
  return tools;
}

const key = (t: { tab: string; group: string; name: string }) =>
  `${norm(t.tab)} / ${norm(t.group)} / ${norm(t.name)}`;

describe("the command registry against plan 9.9 (V16)", () => {
  const plan = planTools();
  const registry = controls.map((c) => ({ ...c, phase: c.phase }));

  test("the plan is read: it has the 14 ribbon tabs and well over a hundred tools", () => {
    const tabs = new Set(plan.map((t) => t.tab));
    for (const tab of [
      "home",
      "site",
      "concept",
      "architecture",
      "structure",
      "annotate",
      "analyze",
      "render",
      "view",
      "manage",
      "mechanical",
      "electrical",
      "plumbing and fire",
      "file",
    ]) {
      expect(tabs, `tab ${tab}`).toContain(tab);
    }
    expect(plan.length).toBeGreaterThan(150);
    console.log(`plan 9.9: ${String(plan.length)} tools; registry: ${String(registry.length)}`);
  });

  test("every tool of the plan is in the registry, in its tab and group, with its phase", () => {
    const byKey = new Map(registry.map((c) => [key(c), c]));
    const missing = plan.filter((t) => !byKey.has(key(t))).map(key);
    expect(missing, "tools in the plan but not in the registry").toEqual([]);
    const wrongPhase = plan
      .filter((t) => byKey.has(key(t)) && byKey.get(key(t))?.phase !== t.phase)
      .map((t) => `${key(t)}: plan ${t.phase}, registry ${byKey.get(key(t))?.phase ?? ""}`);
    expect(wrongPhase, "tools whose phase differs from the plan").toEqual([]);
  });

  test("every control of the registry is in the plan", () => {
    const planKeys = new Set(plan.map(key));
    const extra = registry.filter((c) => !planKeys.has(key(c))).map(key);
    expect(extra, "controls in the registry but not in the plan").toEqual([]);
  });

  test("inside each group the order is the plan's order", () => {
    const order = (list: { tab: string; group: string; name: string }[]) => list.map(key);
    expect(order(registry)).toEqual(order(plan));
  });

  test("ids are unique", () => {
    const ids = registry.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("bindings (V24, D-045)", () => {
  const commandNames = (() => {
    const text = readFileSync(CORE_API, "utf8");
    const body = /export interface CommandArgs \{([^}]*)\}/.exec(text)?.[1] ?? "";
    return new Set([...body.matchAll(/"([a-z_.]+)":/g)].map((m) => m[1]));
  })();
  // Every control that works: "now", and those of a phase that has arrived (B0.6 module J).
  const now = controls.filter((c) => laterOf(c) === undefined);

  test("the generated command list is read", () => {
    expect(commandNames).toContain("sketch.add");
  });

  test("every control that works now has a binding", () => {
    const unbound = now.filter((c) => c.binding === undefined).map((c: Control) => c.id);
    expect(unbound).toEqual([]);
    expect(now.length).toBeGreaterThan(50);
  });

  test("every bound core command exists in CommandArgs", () => {
    const unknown = now.flatMap((c) =>
      c.binding && "command" in c.binding && !commandNames.has(c.binding.command)
        ? [`${c.id}: ${c.binding.command}`]
        : [],
    );
    expect(unknown).toEqual([]);
  });

  test("every bound query and core function is a known name", () => {
    const unknown = now.flatMap((c) => {
      const b = c.binding;
      if (b && "query" in b && !CORE_QUERIES.includes(b.query)) return [`${c.id}: ${b.query}`];
      if (b && "core" in b && !CORE_FUNCTIONS.includes(b.core)) return [`${c.id}: ${b.core}`];
      return [];
    });
    expect(unknown).toEqual([]);
  });

  test("every bound screen action exists", () => {
    const unknown = now.flatMap((c) =>
      c.binding && "screen" in c.binding && !screenActionIds.includes(c.binding.screen)
        ? [`${c.id}: ${c.binding.screen}`]
        : [],
    );
    expect(unknown).toEqual([]);
  });
});
