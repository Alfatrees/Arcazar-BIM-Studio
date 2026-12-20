// B0.6 module D (V13 and V39, WebAssembly third): the browser build answers the shared rule
// requests of `tests/fixtures/rules-contract.json` as the file says. The native build runs the
// same file in `crates/core-api/tests/rules.rs` and Python in
// `tests/core_py/test_rules_contract.py`; all three compare with the answers written by hand
// in the file.
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "./core.js";

const root = new URL("../../../", import.meta.url);
const wasm = new URL("./wasm/core_wasm_bg.wasm", import.meta.url);
const TOLERANCE = 1e-9;

type Answer = { ok?: unknown; error?: { code: string; message: string; module?: string } };
type Case = {
  check: string;
  about: string;
  request?: unknown;
  apply?: unknown;
  query?: unknown;
  expect?: unknown;
  expect_all?: unknown;
  error?: string;
};
type Contract = {
  open: unknown;
  author: unknown;
  setup: unknown[];
  sites: Record<string, unknown>;
  sheet_cases: Case[];
  project_cases: Case[];
};

const text = (path: string) => readFile(new URL(path, root), "utf8");

/** Replaces `{"$sheet": id}`, `{"$sheet_text": id}`, `{"$pack": id}` and `{"$site": name}`. */
async function fill(v: unknown, sites: Record<string, unknown>): Promise<unknown> {
  if (Array.isArray(v)) return Promise.all(v.map((x) => fill(x, sites)));
  if (v === null || typeof v !== "object") return v;
  const entries = Object.entries(v as Record<string, unknown>);
  if (entries.length === 1) {
    const [k, x] = entries[0] as [string, unknown];
    const id = String(x);
    if (k === "$sheet") return JSON.parse(await text(`tests/rules/sheets/${id}.json`)) as unknown;
    if (k === "$sheet_text") return text(`tests/rules/sheets/${id}.json`);
    if (k === "$pack") return JSON.parse(await text(`tests/rules/packs/${id}.json`)) as unknown;
    if (k === "$site") return sites[id];
    if (k === "$pack_with") {
      const w = x as { pack: string; pointer: string; value: unknown };
      const pack = JSON.parse(await text(`tests/rules/packs/${w.pack}.json`)) as unknown;
      const path = w.pointer.split("/").slice(1);
      let at = pack as Record<string, unknown>;
      for (const step of path.slice(0, -1)) at = at[step] as Record<string, unknown>;
      at[path[path.length - 1] as string] = w.value;
      return pack;
    }
  }
  const out: Record<string, unknown> = {};
  for (const [k, x] of entries) out[k] = await fill(x, sites);
  return out;
}

/** Every key the file names has the same value; numbers within the tolerance. */
function matches(expected: unknown, actual: unknown): boolean {
  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) &&
      expected.length === actual.length &&
      expected.every((e, i) => matches(e, actual[i]))
    );
  }
  if (expected !== null && typeof expected === "object") {
    if (actual === null || typeof actual !== "object") return false;
    const a = actual as Record<string, unknown>;
    return Object.entries(expected).every(([k, v]) => k in a && matches(v, a[k]));
  }
  if (typeof expected === "number") {
    return typeof actual === "number" && Math.abs(expected - actual) <= TOLERANCE;
  }
  return expected === actual;
}

function judge(c: Case, answer: Answer | undefined): void {
  console.log(`${c.check}: ${JSON.stringify(answer).slice(0, 200)}`);
  if (c.error !== undefined) {
    expect(answer?.error?.module, c.about).toBe(c.error);
    return;
  }
  expect(answer?.ok, c.about).toBeDefined();
  if (c.expect_all !== undefined) {
    const list = answer?.ok as unknown[];
    expect(list.length, c.about).toBeGreaterThan(0);
    for (const item of list) expect(matches(c.expect_all, item), JSON.stringify(item)).toBe(true);
  } else {
    expect(matches(c.expect, answer?.ok), JSON.stringify(answer?.ok)).toBe(true);
  }
}

test("the rules contract in WebAssembly", async () => {
  const f = JSON.parse(await text("tests/fixtures/rules-contract.json")) as Contract;
  const core = await loadCore(await readFile(wasm));
  for (const c of f.sheet_cases) {
    const request = await fill(c.request, f.sites);
    judge(c, JSON.parse(core.rules(JSON.stringify(request))) as Answer);
  }
  const project = core.openProject(JSON.stringify(f.open));
  let time = 0;
  const apply = async (command: unknown): Promise<Answer> => {
    time += 1;
    const c = await fill(command, f.sites);
    return JSON.parse(
      project.apply(JSON.stringify({ command: c, author: f.author, time })),
    ) as Answer;
  };
  for (const command of f.setup) expect("ok" in (await apply(command))).toBe(true);
  for (const c of f.project_cases) {
    let answer: Answer | undefined = c.apply === undefined ? undefined : await apply(c.apply);
    if (c.query !== undefined && (answer === undefined || "ok" in answer)) {
      answer = JSON.parse(project.query(JSON.stringify(await fill(c.query, f.sites)))) as Answer;
    }
    judge(c, answer);
  }
});
