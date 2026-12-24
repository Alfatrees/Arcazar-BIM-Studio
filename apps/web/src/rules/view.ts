/**
 * B0.6 module J (R15, R8): the attached sheet and the core's rule results, arranged as the Rules
 * panel and the figures card show them. Nothing here works out a figure: every number is the
 * core's, passed on as it came, and formatted on screen by the shared units function.
 */
import type {
  Amount,
  Assurance,
  Correction,
  GoverningRule,
  Outcome,
  RuleError,
  RuleResults,
  Rules,
  Status,
  Trace,
} from "../state/generated/core-api.js";

/** How sure a value is, in the words of plan § 4.3 (the core's `Assurance`). */
export const ASSURANCE: Record<Assurance, string> = {
  A0: "AI research, no source checked",
  A1: "Source and clause recorded, not yet checked by a person",
  A2: "Checked by a person",
  A3: "Checked against the text and tested on worked examples",
};

export const STATUS: Record<Status, string> = {
  unverified: "Unverified",
  community: "Community",
  confirmed: "Confirmed",
  verified: "Verified",
};

export const OUTCOME: Record<Outcome, string> = {
  pass: "Within the limit",
  pass_with_conditions: "Within the limit, with conditions",
  fail: "Over the limit",
  not_computable: "Not computed",
  conflict: "Rules disagree",
  not_convergent: "Not settled",
};

/** The names of the keys the sheet format knows; any other key is shown as it is written. */
const KEY_LABELS: Record<string, string> = {
  "setback.front": "Front setback",
  "setback.rear": "Rear setback",
  "setback.side": "Side setback",
  "setback.side_1": "Side setback, first side",
  "setback.side_2": "Side setback, second side",
  "setback.second_road": "Side setback on a second road",
  "far.base": "Floor area ratio",
  "far.max": "Maximum floor area ratio",
  "far.purchasable.factor": "Purchasable floor area ratio, factor of its charge",
  "far.purchasable.share": "Purchasable floor area ratio, greatest share of the base",
  "far.purchasable.min_road": "Purchasable floor area ratio, least road width",
  "coverage.max": "Ground coverage",
  "height.max": "Height",
  "high_rise.threshold": "High-rise from this height",
  "plot.min_area": "Least plot area",
  "plot.max_area": "Greatest plot area",
  "road.min_width": "Least road width",
};

/** Words of a room's key written as the bye-law writes them. */
const ROOM_WORDS: Record<string, string> = { ews: "EWS", lig: "LIG", wc: "WC" };

export function keyLabel(key: string): string {
  const room = /^room\.min\.([a-z_]+)\.(area|width|height)$/.exec(key);
  if (room !== null) {
    const words = (room[1] ?? "").split("_").map((w) => ROOM_WORDS[w] ?? w);
    // "EWS LIG" is the bye-law's "EWS and LIG".
    const name = words.join(" ").replace("EWS LIG", "EWS and LIG");
    return `${name.charAt(0).toUpperCase()}${name.slice(1)}, least ${room[2] ?? ""}`;
  }
  return KEY_LABELS[key] ?? key;
}

export interface ValueRow {
  key: string;
  label: string;
  /** The value as the sheet holds it, or null when it is a table of rows. */
  amount: Amount | null;
  /** The number of rows when the value is a table. */
  rows: number;
  unit: string;
  status: string;
  /** Shown with the unverified mark (plan § 4.3: a visible mark wherever it is used). */
  marked: boolean;
  assurance: string;
  clause: string;
  page: string | null;
  source: { title: string; url: string } | null;
  read: string;
  recheck: string;
  confirmed: string | null;
  correction: Omit<Correction, "key" | "row" | "note"> | null;
}

/** The attached sheet's values, in the sheet's order. */
export function valueRows(rules: Rules): ValueRow[] {
  const attached = rules.attached;
  if (attached == null) return [];
  const sources = attached.sheet.header.sources;
  return attached.sheet.values.map((v) => {
    const source = sources.find((s) => s.id === v.source);
    const last = [...(attached.corrections ?? [])].reverse().find((c) => c.key === v.key);
    return {
      key: v.key,
      label: keyLabel(v.key),
      amount: v.value ?? null,
      rows: v.rows?.length ?? 0,
      unit: v.unit,
      status: STATUS[v.status],
      marked: v.status === "unverified",
      assurance: ASSURANCE[v.assurance],
      clause: v.clause,
      page: v.page ?? null,
      source: source === undefined ? null : { title: source.title, url: source.url },
      read: v.read,
      recheck: v.recheck_due,
      confirmed:
        v.confirmed_by == null ? null : `${v.confirmed_by}, ${v.confirmed_on ?? "date not given"}`,
      correction:
        last === undefined
          ? null
          : { before: last.before, after: last.after, by: last.by, on: last.on },
    };
  });
}

export interface LimitRow {
  name: "coverage" | "far" | "height";
  label: string;
  quantity: "area" | "length";
  used: number;
  limit: number | null;
  outcome: Outcome;
  marked: boolean;
  /** The clause or clauses the limit comes from. */
  clause?: string;
  /** Why the core could not compute it, in words. */
  reason?: string;
}

/** A sentence of the core with each value's key written as its name. */
export const inNames = (text: string) =>
  text.replace(/(?<![-\w.])[a-z_]+(?:\.[a-z_0-9]+)+\b/g, (key) => {
    const label = keyLabel(key);
    return `${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  });

/** The core's reason with a value's key written as its name. */
export function because(reason: RuleError | null | undefined): { reason?: string } {
  return reason == null ? {} : { reason: inNames(reason.message) };
}

/** The clauses a figure rests on, each once. */
function clauses(trace: Trace): { clause?: string } {
  const found = [...new Set(trace.used.map((u) => u.clause))];
  return found.length === 0 ? {} : { clause: found.join(", ") };
}

/** A broken limit stands before the others (drawing 04). */
export function brokenFirst(rows: LimitRow[]): LimitRow[] {
  const broken = (l: LimitRow) => l.outcome === "fail";
  return [...rows.filter(broken), ...rows.filter((l) => !broken(l))];
}

/** Said in place of a limit: that the bye-law sets none is not the same as not knowing one. */
export const noLimit = (l: Pick<LimitRow, "outcome">) =>
  l.outcome === "pass" ? "No limit" : "Not known";

/** Ground coverage is over when a part stands outside the setbacks, however small the area. */
function outsideSetbacks(l: { used: number; limit?: number | null; outcome: Outcome }) {
  return l.outcome === "fail" && l.limit != null && l.used <= l.limit
    ? { reason: "A part stands outside the setbacks" }
    : {};
}

/** The site's figures beside their limits, as the core's site check gave them. */
export function limitRows(results: RuleResults): LimitRow[] {
  const { coverage, far, height } = results.check;
  return [
    {
      name: "coverage",
      label: "Ground coverage",
      quantity: "area",
      used: coverage.used,
      limit: coverage.limit ?? null,
      outcome: coverage.outcome,
      marked: coverage.trace.unverified,
      ...clauses(coverage.trace),
      ...because(coverage.reason),
      ...outsideSetbacks(coverage),
    },
    {
      name: "far",
      label: "Built-up area",
      quantity: "area",
      used: far.used,
      limit: far.base ?? null,
      outcome: far.outcome,
      marked: far.trace.unverified,
      ...clauses(far.trace),
      ...because(far.reason),
    },
    {
      name: "height",
      label: "Height",
      quantity: "length",
      used: height.used,
      limit: height.limit ?? null,
      outcome: height.outcome,
      marked: height.trace.unverified,
      ...clauses(height.trace),
      ...because(height.reason),
    },
  ];
}

/** What the figures of a result depend on that the core cannot see, each once (B0.22 R4). */
export function conditions(...traces: Trace[]): { text: string; clause: string }[] {
  const all = traces.flatMap((t) => t.used).filter((u) => u.condition != null);
  const found = new Map(all.map((u) => [u.condition ?? "", u.clause]));
  // One that a longer condition already says is not said again.
  const texts = [...found.keys()];
  return [...found]
    .filter(([text]) => !texts.some((t) => t !== text && t.includes(text)))
    .map(([text, clause]) => ({ text, clause }));
}

/** The blocks that reach outside the envelope, with the area outside as the core gave it. */
export function outsideBlocks(results: RuleResults): { block: string; area: number }[] {
  return results.check.blocks
    .filter((b) => b.area_outside > 0)
    .map((b) => ({ block: results.blocks[b.index] ?? "", area: b.area_outside }));
}

/** A building use as the sheets name it, in words: `commercial-office` is "Commercial office". */
export function buildingUse(use: string): string {
  const words = use.replace(/-/g, " ");
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

/** Building uses under their categories, both in the order given. */
export function byCategory<T extends { category: string }>(uses: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const u of uses) groups.set(u.category, [...(groups.get(u.category) ?? []), u]);
  return [...groups];
}

/** Rules in a row that share a key, together, so a table reads as one value. */
export function byKey(rules: GoverningRule[]): [string, GoverningRule[]][] {
  const groups = new Map<string, GoverningRule[]>();
  for (const r of rules) groups.set(r.key, [...(groups.get(r.key) ?? []), r]);
  return [...groups];
}

/** Where a rule stands: its clause, its order, and the later order that amended it. */
export function reference(r: GoverningRule): string {
  const parts = [r.clause == null ? "" : `Clause ${r.clause}`, r.order ?? ""];
  if (r.amended_by != null) parts.push(`amended by ${r.amended_by}`);
  return parts.filter((p) => p !== "").join(", ");
}
