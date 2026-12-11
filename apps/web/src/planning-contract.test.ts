// B0.12 check V16: the WebAssembly binding answers the shared planning requests as the file
// says. The Python binding runs the same file in
// `services/hello/tests/test_planning_contract.py`; both compare with the expected answers and
// codes written by hand in the file.
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "./core.js";

const fixture = new URL("../../../tests/fixtures/planning-contract.json", import.meta.url);
const wasm = new URL("./wasm/core_wasm_bg.wasm", import.meta.url);
const TOLERANCE = 1e-9;

type Answer = { ok?: unknown; error?: { code: string; message: string; module?: string } };
type Case = {
  check: string;
  about: string;
  apply?: unknown;
  query?: unknown;
  expect?: unknown;
  expect_list?: unknown;
  error?: string;
};
type Contract = { open: unknown; author: unknown; setup: unknown[]; cases: Case[] };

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

test("the planning contract in WebAssembly", async () => {
  const f = JSON.parse(await readFile(fixture, "utf8")) as Contract;
  const core = await loadCore(await readFile(wasm));
  const project = core.openProject(JSON.stringify(f.open));
  let time = 1_765_000_000_000;
  const apply = (command: unknown): Answer => {
    time += 1;
    return JSON.parse(project.apply(JSON.stringify({ command, author: f.author, time }))) as Answer;
  };
  for (const command of f.setup) {
    expect("ok" in apply(command)).toBe(true);
  }
  for (const c of f.cases) {
    let answer: Answer | undefined = c.apply === undefined ? undefined : apply(c.apply);
    if (c.query !== undefined && (answer === undefined || "ok" in answer)) {
      answer = JSON.parse(project.query(JSON.stringify(c.query))) as Answer;
    }
    console.log(`${c.check}: ${JSON.stringify(answer).slice(0, 200)}`);
    if (c.error !== undefined) {
      expect(answer?.error?.module, c.about).toBe(c.error);
    } else {
      expect(answer?.ok, c.about).toBeDefined();
      expect(matches(c.expect ?? c.expect_list, answer?.ok), JSON.stringify(answer?.ok)).toBe(true);
    }
  }
});
