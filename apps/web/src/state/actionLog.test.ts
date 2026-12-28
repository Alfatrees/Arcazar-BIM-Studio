/** B0.5 T20a (R26): the command line's entries, read from the core's history. */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import { describeHistory, wordsOf } from "./actionLog.js";
import type { Entry, RawCommand } from "./generated/core-api.js";
import { formatQuantity, loadUnits, projectUnits } from "./units.js";

beforeAll(async () => {
  await loadUnits(await readFile(new URL("../wasm/core_wasm_bg.wasm", import.meta.url)));
});

const ME = "0193c000000070008000000000000004";
const OTHER = "0193c0000000700080000000000000aa";
const RUN = "0193c0000000700080000000000000bb";
const BOX = "0193b500000070008000000000000001";
const FREE = "0193b500000070008000000000000003";

const box: RawCommand = {
  name: "sketch.add",
  version: 1,
  args: { id: BOX, parent: "site", label: "Box", shape: { box: { centre: [15, 20] } } },
};
const floors: RawCommand = {
  name: "object.set_parameter",
  version: 1,
  args: { id: BOX, name: "floors", value: 4 },
};
const free: RawCommand = {
  name: "sketch.add",
  version: 1,
  args: { id: FREE, parent: "site", label: "Yard", shape: { free: { outline: [] } } },
};

function entry(
  sequence: number,
  kind: Entry["kind"],
  author: Entry["author"],
  command?: RawCommand,
): Entry {
  return {
    sequence,
    kind,
    author,
    command,
    option: "o",
    project: "p",
    time: Date.UTC(2026, 11, 10, 9, 30, sequence),
    // B0.14: the fields every entry now carries; these tests read none of them.
    epoch: 1,
    engine: "0.14.0",
    design_stage: "P0",
    params_hash: "",
    change: {},
  };
}

const time = (ms: number) => new Date(ms).toISOString().slice(11, 19);

describe("the command line's entries", () => {
  test("each action in order, with its author, time, words, exact form and result", () => {
    const shown = describeHistory(
      [
        entry(1, "command", { person: ME }, box),
        entry(2, "command", { person: ME }, floors),
        entry(3, "undo", { person: ME }),
        entry(4, "redo", { person: ME }),
        entry(5, "undo", { person: ME }),
        entry(6, "command", { person: ME, agent_run: RUN }, free),
        entry(7, "command", { person: OTHER }, floors),
      ],
      ME,
      time,
    );
    expect(shown.map((e) => e.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(shown.map((e) => e.author)).toEqual([
      "You",
      "You",
      "You",
      "You",
      "You",
      // B0.18 R29 (D-130): no identity code; before, "Agent run 0193c000" and
      // "Person 0193c000". Another person is numbered by their first action: the screen has
      // no way to know another person's name.
      "Agent run 1",
      "Person 1",
    ]);
    expect(shown.map((e) => e.authorKind)).toEqual([
      "person",
      "person",
      "person",
      "person",
      "person",
      "agent",
      "person",
    ]);
    expect(shown[0]?.time).toBe("09:30:01");
    expect(shown.map((e) => e.words)).toEqual([
      'Add box "Box"',
      "Set floors to 4",
      "Undo: Set floors to 4",
      "Redo: Set floors to 4",
      "Undo: Set floors to 4",
      'Add free shape "Yard"',
      "Set floors to 4",
    ]);
    expect(shown[0]?.exact).toBe(JSON.stringify(box));
    expect(shown[2]?.exact).toBe("undo");
    expect(shown.map((e) => e.result)).toEqual([
      "Done",
      "Undone",
      "Done",
      "Done",
      "Done",
      "Done",
      "Done",
    ]);
    expect(shown.map((e) => e.objectId)).toEqual([BOX, BOX, BOX, BOX, BOX, FREE, BOX]);
  });

  test("agent runs are numbered in the order they first act", () => {
    const second = "0193c0000000700080000000000000cc";
    const shown = describeHistory(
      [
        entry(1, "command", { person: ME, agent_run: RUN }, box),
        entry(2, "command", { person: ME, agent_run: second }, free),
        entry(3, "command", { person: ME, agent_run: RUN }, floors),
      ],
      ME,
      time,
    );
    expect(shown.map((e) => e.author)).toEqual(["Agent run 1", "Agent run 2", "Agent run 1"]);
  });

  test("the exact form names the author by identity, beside the command (D-045, D-130)", () => {
    const shown = describeHistory(
      [
        entry(1, "command", { person: ME, agent_run: RUN }, box),
        entry(2, "undo", { person: OTHER }),
      ],
      ME,
      time,
    );
    expect(JSON.parse(shown[0]?.by ?? "")).toEqual({ person: ME, agent_run: RUN });
    expect(JSON.parse(shown[1]?.by ?? "")).toEqual({ person: OTHER });
    expect(shown[0]?.exact).toBe(JSON.stringify(box));
  });

  test("people other than the reader are numbered by their first action in the history", () => {
    const third = "0193c0000000700080000000000000dd";
    const shown = describeHistory(
      [
        entry(1, "command", { person: third }, box),
        entry(2, "command", { person: ME }, floors),
        entry(3, "command", { person: OTHER }, free),
        entry(4, "undo", { person: third }),
      ],
      ME,
      time,
    );
    expect(shown.map((e) => e.author)).toEqual(["Person 1", "You", "Person 2", "Person 1"]);
  });

  test("a length or an area in the words is written in the project's units by the core", () => {
    // 3.6576 m = 12 × 0.3048 m = 12′-0″; 9.290304 m² = 100 × 0.09290304 m² = 100.00 ft².
    const units = projectUnits({
      name: "P",
      units: "ft_in",
      number_format: { decimals: 2, grouping: "international" },
    });
    const write = (value: number, quantity: "length" | "area") =>
      formatQuantity(value, quantity, units);
    const of = (name: string, value: number) =>
      wordsOf({ name: "object.set_parameter", version: 1, args: { id: BOX, name, value } }, write);
    expect(of("floor_height", 3.6576)).toBe("Set floor height to 12′-0″");
    expect(of("area", 9.290304)).toBe("Set area to 100.00 ft²");
    expect(of("floors", 4)).toBe("Set floors to 4");
  });

  test("an undo whose command is before the list still shows", () => {
    const shown = describeHistory([entry(201, "undo", { person: ME })], ME, time);
    expect(shown[0]?.words).toBe("Undo");
    expect(shown[0]?.objectId).toBeUndefined();
  });

  test("plain words for each command of the core", () => {
    const of = (name: string, args: unknown) => wordsOf({ name, version: 1, args });
    expect(of("site.set_plot", {})).toBe("Set the plot");
    expect(of("site.set_location", {})).toBe("Set the site location");
    expect(of("site.set_edge", { index: 0 })).toBe("Set plot edge 1");
    expect(of("object.transform", { id: BOX, move: [1, 2] })).toBe("Move");
    expect(of("object.transform", { id: BOX, rotate: 0.5 })).toBe("Rotate");
    expect(of("object.transform", { id: BOX, size: { width: 1, depth: 2 } })).toBe("Resize");
    expect(of("object.set_outline", { id: FREE })).toBe("Reshape");
    expect(of("object.delete", { id: BOX })).toBe("Delete");
    expect(of("sketch.promote", { id: BOX, kind: "block" })).toBe("Promote to element");
    expect(of("project.set_info", { name: "Riverside" })).toBe('Rename the project "Riverside"');
    expect(of("project.set_info", { name: "Riverside", units: "mm" })).toBe(
      "Set the project's name and units",
    );
    expect(of("sketch.add", { label: "B", shape: { bubble: {} } })).toBe('Add bubble "B"');
    expect(of("level.add", { name: "Ground" })).toBe('Add level "Ground"');
    expect(of("future.thing", {})).toBe("future.thing");
    // B0.18 R29 (D-130): no code name or key in the words.
    expect(of("object.set_parameter", { id: BOX, name: "floor_height", value: 3 })).toBe(
      "Set floor height to 3",
    );
    expect(of("grid.set", { id: BOX })).toBe("Set the grid");
    expect(of("space.place", { name: "Living room", type: "living_room" })).toBe(
      'Place room "Living room"',
    );
    expect(of("object.set_properties", { lines: [] })).toBe("Set values");
    expect(of("property.confirm", { lines: [] })).toBe("Confirm a proposed value");
    expect(of("lod.set_target", { scope: "project" })).toBe("Set the target level");
  });

  test("B0.26 F43: every command of the core has words", async () => {
    const registry = new URL("../../../../crates/core-model/src/registry.rs", import.meta.url);
    const source = await readFile(registry, "utf8");
    const list = /pub const COMMANDS[^=]*= &\[([^\]]*)\]/.exec(source)?.[1] ?? "";
    const names = [...list.matchAll(/"([a-z_.]+)"/g)].map((m) => m[1] ?? "");
    expect(names.length).toBeGreaterThan(30);
    const bare = names.filter(
      (name) => wordsOf({ name, version: 1, args: { name: "x" } }) === name,
    );
    expect(bare).toEqual([]);
  });
});
