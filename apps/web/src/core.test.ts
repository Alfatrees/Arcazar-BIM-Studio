import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "./core.js";
import type { Answer, ApplyAnswer, ScriptAnswer } from "./state/generated/core-api.js";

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

// B0.11 module B3 (V30, D-091): the browser build answers a width change with the block's
// and its parent's register rows. Footprint 12 × 12.5 = 150 m².
test("a width change returns the block's and its zone's rows in WebAssembly", async () => {
  const core = await loadCore(await readFile(wasm));
  const p = core.openProject(empty);
  const zone = "0193c000000070008000000000000001";
  const block = "0193c000000070008000000000000002";
  const author = { person: "0193d000000070008000000000000003" };
  const commands = [
    {
      name: "zone.add",
      version: 1,
      args: { id: zone, parent: "site", name: "Z", use: "residential" },
    },
    {
      name: "block.add",
      version: 1,
      args: {
        id: block,
        parent: zone,
        name: "Block A",
        footprint: { box: { centre: [10, 10], width: 10, depth: 12.5, rotation: 0 } },
        floors: 2,
        floor_height: 3,
        base_level: 0,
      },
    },
    {
      name: "object.set_properties",
      version: 1,
      args: { lines: [{ element: block, property: "arc.width", value: 12, seen_at: 2 }] },
    },
  ];
  let last: Answer<ApplyAnswer> | undefined;
  for (const [time, command] of commands.entries()) {
    last = JSON.parse(p.apply(JSON.stringify({ command, author, time }))) as Answer<ApplyAnswer>;
  }
  if (last === undefined || !("ok" in last)) throw new Error(`refused: ${JSON.stringify(last)}`);
  const rows = new Map(last.ok.rows.map((r) => [r.element, r]));
  expect(rows.get(block)?.quantities.footprint_area).toBe(150);
  expect(rows.get(block)?.register_version).toBe(1);
  expect(rows.get(zone)?.kind).toBe("zone");
  const bad = JSON.parse(p.query("{}")) as Answer<unknown>;
  expect("error" in bad && bad.error.module).toBe("core.api.bad_request");
});
