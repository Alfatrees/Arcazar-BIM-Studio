/**
 * B0.18 T6 review (R47): Manage > Project information and units stores the unit only when one
 * is chosen. A project saved in decimal feet (`ft`) is shown in feet and inches, yet pressing
 * Apply with only its name changed sends the saved `ft` back unchanged.
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "../core.js";
import type { Answer, ProjectInfo } from "../state/generated/core-api.js";
import { ModelView } from "../state/modelView.js";
import { projectInfoArgs } from "./ProjectInfoForm.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);
const oldFeet = new URL("../state/fixtures/old-ft-project.json", import.meta.url);

test("Apply with only the name changed sends the saved ft unchanged", async () => {
  const core = await loadCore(await readFile(wasm));
  const old = JSON.parse(await readFile(oldFeet, "utf8")) as {
    open: {
      project: string;
      option: string;
      entries: { command: unknown; author: unknown; time: number }[];
    };
  };
  // B0.14 (R16, D-115): a history stored by an older engine is refused, so the fixture's
  // feet project is made again in this version from its own commands, in order.
  const p = core.openProject(
    JSON.stringify({ project: old.open.project, option: old.open.option }),
  );
  for (const e of old.open.entries) {
    const made = JSON.parse(
      p.apply(JSON.stringify({ command: e.command, author: e.author, time: e.time })),
    ) as Answer<unknown>;
    if (!("ok" in made)) throw new Error(made.error.message);
  }
  const project = (): ProjectInfo => {
    const a = JSON.parse(
      p.query(JSON.stringify({ name: "project", args: {} })),
    ) as Answer<ProjectInfo>;
    if (!("ok" in a)) throw new Error(a.error.message);
    return a.ok;
  };
  const view = new ModelView({
    stateHash: () => Promise.resolve(p.stateHash()),
    display: () =>
      Promise.resolve({
        index: JSON.stringify({ ok: { objects: [] } }),
        positions: new Float32Array(),
        indices: new Uint32Array(),
        lines: new Float32Array(),
      }),
    query: <T>() => Promise.resolve(project() as T),
    subscribe: () => () => undefined,
  });
  await view.refresh();
  const snapshot = view.current();
  if (snapshot === null) throw new Error("no snapshot");
  // The screens see feet and inches (R47) ...
  expect(snapshot.project?.units).toBe("ft_in");
  // ... but Apply sends what was saved.
  const args = projectInfoArgs(snapshot, "Renamed", "international");
  expect(args).toEqual({
    name: "Renamed",
    units: "ft",
    number_format: { decimals: 2, grouping: "international" },
  });
  const a = JSON.parse(
    p.apply(
      JSON.stringify({
        command: { name: "project.set_info", version: 1, args },
        author: { person: "0193d0000000700080000000000003a3" },
        time: 1797206500000,
      }),
    ),
  ) as Answer<unknown>;
  expect("ok" in a).toBe(true);
  expect(project().name).toBe("Renamed");
  expect(project().units).toBe("ft");
});
