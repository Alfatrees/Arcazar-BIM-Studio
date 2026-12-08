import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "./core.js";
import type { Answer, ScriptAnswer } from "./state/generated/core-api.js";

const fixture = new URL("../../../tests/fixtures/core-api.json", import.meta.url);
const script = new URL("../../../tests/model/script-500.json", import.meta.url);
const wasm = new URL("./wasm/core_wasm_bg.wasm", import.meta.url);

const empty = JSON.stringify({
  project: "0193d000000070008000000000000001",
  option: "0193d000000070008000000000000002",
});

test("an empty project has the hash of the shared fixture", async () => {
  const expected = (JSON.parse(await readFile(fixture, "utf8")) as { empty_hash: string })
    .empty_hash;
  const core = await loadCore(await readFile(wasm));
  const actual = core.openProject(empty).stateHash();
  console.log(`empty project state hash from WebAssembly in Node: ${actual}`);
  expect(actual).toBe(expected);
});

test("the 500-command script runs in WebAssembly", async () => {
  const core = await loadCore(await readFile(wasm));
  const answer = JSON.parse(core.runScript(await readFile(script, "utf8"))) as Answer<ScriptAnswer>;
  if (!("ok" in answer)) {
    throw new Error(`the script was refused: ${answer.error.code}: ${answer.error.message}`);
  }
  console.log(`script-500 state hash from WebAssembly in Node: ${answer.ok.state_hash}`);
  expect(answer.ok.steps).toBe(500);
  expect(answer.ok.state_hash).toMatch(/^[0-9a-f]{64}$/);
});
