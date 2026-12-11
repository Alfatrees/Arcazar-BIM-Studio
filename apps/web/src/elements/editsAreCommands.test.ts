/**
 * B0.11 module E (R29, V31; D-099): every edit the Elements table and the Properties panel can
 * make is a published core command. The commands each panel's edit actions build are read from
 * their source, and the core in WebAssembly is asked about each: a name it does not publish is
 * refused as `UnknownCommand`. The table's only other way to change anything is the register's
 * route, which the server turns into one `object.set_properties` (checked in
 * `tests/server/test_register_close.py`).
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "../core.js";
import type { Answer } from "../state/generated/core-api.js";

const src = new URL("../", import.meta.url);
const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);

/** The edit actions of the two panels, file by file. */
const PANELS = {
  properties: [
    "panels/SelectionProperties.tsx",
    "panels/propertyCommits.ts",
    "panels/ElementQuestions.tsx",
    "concept-canvas/properties.ts",
  ],
  elements: ["elements/ElementsTable.tsx", "elements/ElementsPanel.tsx"],
};

const read = (file: string) => readFile(new URL(file, src), "utf8");
const names = (text: string) =>
  [...text.matchAll(/name:\s*"([a-z_]+\.[a-z_]+)"/g)].map((m) => m[1] ?? "");

test("V31: each panel's edit actions send only published core commands", async () => {
  const core = await loadCore(await readFile(wasm));
  const project = core.openProject(
    JSON.stringify({
      project: "0193d000000070008000000000000001",
      option: "0193d000000070008000000000000002",
    }),
  );
  const author = { person: "0193d000000070008000000000000003" };
  for (const [panel, files] of Object.entries(PANELS)) {
    const sent = new Set((await Promise.all(files.map(read))).flatMap(names));
    expect(sent.size, `${panel} sends commands`).toBeGreaterThan(0);
    for (const name of sent) {
      // Empty arguments: refused for its arguments, never as an unknown command.
      const answer = JSON.parse(
        project.apply(JSON.stringify({ command: { name, version: 1, args: {} }, author, time: 0 })),
      ) as Answer<unknown>;
      expect("error" in answer && answer.error.code, `${panel}: ${name}`).not.toBe(
        "UnknownCommand",
      );
    }
  }
});

test("V31: the Elements table changes the model only through commands and the register's route", async () => {
  const table = (await Promise.all(PANELS.elements.map(read))).join("\n");
  // No request of its own: no fetch, no server client, no core function call.
  expect(table).not.toMatch(/\bfetch\(|ServerClient|tools\.call\(/);
  // Its one write besides commands is the register's edit.
  expect([...table.matchAll(/register\.(\w+)\(/g)].map((m) => m[1]).sort()).toEqual([
    "edit",
    "rows",
  ]);
  const screen = await read("app/ProjectScreen.tsx");
  // The register's edit is the server's register route, and nothing else.
  expect(screen).toMatch(
    /edit: async \(lines\) => \{\s*const answer = await server\.editElements\(project, lines\);/,
  );
  const server = await read("state/server.ts");
  expect(server).toMatch(/"PATCH", `\/projects\/\$\{project\}\/elements`/);
});
