/**
 * B0.5 T10: the worker protocol, run through the same handler the worker runs, with the real
 * WebAssembly core in Node. Each answer is checked against the core called directly, never
 * against a number the page works out.
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test } from "vitest";
import { loadCore, type Core } from "../../core.js";
import type {
  ApplyAnswer,
  Entry,
  OpenAnswer,
  RawCommand,
  ScriptRequest,
  ToLocalAnswer,
} from "../generated/core-api.js";
import { CoreRefusal, CoreWorker } from "./client.js";
import { createHandler } from "./handler.js";
import { inProcessPort } from "./inProcess.js";
import type { WorkerRequest } from "./protocol.js";

const wasm = new URL("../../wasm/core_wasm_bg.wasm", import.meta.url);
const scriptFile = new URL("../../../../../tests/model/script-500.json", import.meta.url);
const tableFile = new URL("../../../../../tests/web/table-8-4-commands.json", import.meta.url);
const dxfFile = new URL("../../../../../tests/dxf/f5-metres.dxf", import.meta.url);

/** The hash of the 500-step script, from `core-cli run-script` at f568818 (log section 7). */
const SCRIPT_HASH = "5cfcfd0dbfb007e1c3260d58acf1391da2f22294b4d40abd6b391fca73c813c2";
const PROJECT = "0193d000000070008000000000000001";
const OPTION = "0193d000000070008000000000000002";
const PERSON = "0193a00000007000800000000000ffff";

let core: Core;
let table: { box: string; commands: RawCommand[] };

beforeAll(async () => {
  core = await loadCore(await readFile(wasm));
  table = JSON.parse(await readFile(tableFile, "utf8")) as typeof table;
});

const start = () => new CoreWorker(inProcessPort(core));
const apply = (w: CoreWorker, command: RawCommand, time = 1) =>
  w.apply({ command, author: { person: PERSON }, time });

describe("the worker protocol", () => {
  test("open, apply, undo, redo, query, state hash and saved state", async () => {
    const w = start();
    const opened: OpenAnswer = await w.open({ project: PROJECT, option: OPTION });
    expect(opened.sequence).toBe(0);
    expect(await w.describe()).toEqual({ project: PROJECT, option: OPTION });

    const answers: ApplyAnswer[] = [];
    for (const command of table.commands) answers.push(await apply(w, command));
    expect(answers.map((a) => a.entry.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);

    // The same commands on the core called directly give the same hash.
    const direct = core.openProject(JSON.stringify({ project: PROJECT, option: OPTION }));
    for (const command of table.commands) {
      direct.apply(JSON.stringify({ command, author: { person: PERSON }, time: 1 }));
    }
    expect(await w.stateHash()).toBe(direct.stateHash());

    const undone = await w.undo({ author: { person: PERSON }, time: 2 });
    expect(undone.entry.kind).toBe("undo");
    const redone = await w.redo({ author: { person: PERSON }, time: 3 });
    expect(redone.entry.kind).toBe("redo");
    expect(await w.stateHash()).toBe(direct.stateHash());

    const history = await w.query<Entry[]>("history", { from: 1, limit: 1000 });
    expect(history.map((e) => e.kind)).toEqual([
      ...Array<string>(9).fill("command"),
      "undo",
      "redo",
    ]);

    const box = await w.query<{ id: string; kind: string }>("object", { id: table.box });
    expect(box.id).toBe(table.box);
    expect(box.kind).toBe("block");

    const saved = await w.saveState();
    const reopened = start();
    await reopened.open({ project: PROJECT, option: OPTION, saved_state: saved });
    expect(await reopened.stateHash()).toBe(direct.stateHash());
    direct.free();
  });

  test("B1.22 R31: the server's own text of a model opens with the server's hash", async () => {
    // A grid keeps its bays as 4.0, which this page would write as 4: another hash.
    const box = "0193b500000070008000000000000001";
    const centre = [15, 20];
    const shape = { box: { centre, width: 10, depth: 10, rotation: 0, floor_height: 3 } };
    const w = start();
    await w.open({ project: PROJECT, option: OPTION });
    for (const [name, version, args] of [
      ["sketch.add", 1, { id: box, parent: "site", label: "Box", shape }],
      ["object.set_parameter", 1, { id: box, name: "floors", value: 1 }],
      ["sketch.promote", 2, { id: box, kind: "block" }],
      [
        "grid.set",
        1,
        {
          id: "0193b500000070008000000000000002",
          block: box,
          origin: [10, 15],
          across: [4, 4],
          along: [5],
        },
      ],
    ] as const)
      await apply(w, { name, version, args } as RawCommand);
    // What the server sends: the core's text, in which the numbers stand as the core wrote them.
    const direct = core.openProject(JSON.stringify({ project: PROJECT, option: OPTION }));
    for (const e of await w.query<Entry[]>("history", { from: 1, limit: 10 }))
      direct.apply(JSON.stringify({ command: e.command, author: e.author, time: e.time }));
    const saved = /^\{"ok":(.*)\}$/s.exec(direct.saveState())?.[1] ?? "";
    const model = `{"saved_state":${saved},"entries":[]}`;
    expect(model).toContain("[4.0,4.0]");
    const page = start();
    await page.openText(PROJECT, OPTION, model);
    expect(await page.stateHash()).toBe(direct.stateHash());
    expect(await w.stateHash()).toBe(direct.stateHash());
    direct.free();
  });

  test("display data comes back as typed arrays with its index", async () => {
    const w = start();
    await w.open({ project: PROJECT, option: OPTION });
    for (const command of table.commands.slice(0, 2)) await apply(w, command);
    const display = await w.display();
    expect(display.positions).toBeInstanceOf(Float32Array);
    expect(display.indices).toBeInstanceOf(Uint32Array);
    expect(display.lines).toBeInstanceOf(Float32Array);
    expect(display.positions.length).toBeGreaterThan(0);
    const index = JSON.parse(display.index) as { ok: { objects: { id: string }[] } };
    expect(index.ok.objects.map((o) => o.id)).toContain(table.box);
  });

  test("the free functions answer as the core does", async () => {
    const w = start();
    const local = {
      pin: { latitude: 26.8467, longitude: 80.9462 },
      places: [{ latitude: 26.8467, longitude: 80.9462 }],
    };
    const answer = await w.call<ToLocalAnswer>("toLocal", local);
    expect(answer).toEqual((JSON.parse(core.toLocal(JSON.stringify(local))) as { ok: unknown }).ok);
    const geo = { pin: local.pin, points: [[100, 50]] };
    expect(await w.call("toGeo", geo)).toEqual(
      (JSON.parse(core.toGeo(JSON.stringify(geo))) as { ok: unknown }).ok,
    );
    const sides = {
      start: [0, 0],
      first_bearing_deg: 90,
      sides: [30, 18.9737, 25.2389, 17, 24],
      interior_angles_deg: [108.4349, 105.2551, 118.2374, 118.0725, 90],
    };
    expect(await w.call("traverseSidesAngles", sides)).toEqual(
      (JSON.parse(core.traverseSidesAngles(JSON.stringify(sides))) as { ok: unknown }).ok,
    );
    const bearings = {
      start: [0, 0],
      bearings_deg: [90, 18.4349, 303.6901, 241.9275, 180],
      distances: [30, 18.9737, 25.2389, 17, 24],
    };
    expect(await w.call("traverseBearings", bearings)).toEqual(
      (JSON.parse(core.traverseBearings(JSON.stringify(bearings))) as { ok: unknown }).ok,
    );
    const close = {
      closing: "straight_edge",
      points: [
        [0, 0],
        [30, 0],
        [30, 40],
        [0, 39.9],
      ],
    };
    expect(await w.call("closeTraverse", close)).toEqual(
      (JSON.parse(core.closeTraverse(JSON.stringify(close))) as { ok: unknown }).ok,
    );
    const text = await readFile(dxfFile, "utf8");
    const fromText = await w.readDxfText(text, {});
    expect(fromText).toEqual((JSON.parse(core.readDxfText(text, "{}")) as { ok: unknown }).ok);
    expect(await w.readDxf(new TextEncoder().encode(text), {})).toEqual(fromText);
  });

  test("the core's refusals arrive as refusals with its code and message", async () => {
    const w = start();
    await expect(w.stateHash()).rejects.toBeInstanceOf(CoreRefusal);
    await w.open({ project: PROJECT, option: OPTION });
    const refused = apply(w, { name: "no.such", version: 1, args: {} });
    await expect(refused).rejects.toMatchObject({ code: "UnknownCommand" });
    await expect(w.undo({ author: { person: PERSON }, time: 1 })).rejects.toMatchObject({
      code: "NothingToUndo",
    });
    await expect(w.open({ project: "not an id", option: OPTION })).rejects.toBeInstanceOf(
      CoreRefusal,
    );
  });

  test("a refusal carries the numbers behind its message, for the screen's units (B0.18)", async () => {
    // R5: a floor-to-floor height of 120 m is above the 100 m guard; the core gives the value
    // and the limits in metres (D-127 item 2).
    const w = start();
    await w.open({ project: PROJECT, option: OPTION });
    const refused = apply(w, {
      name: "block.add",
      version: 1,
      args: {
        id: "0193d000000070008000000000000003",
        parent: "site",
        name: "Tall",
        footprint: { box: { centre: [0, 0], width: 10, depth: 10, rotation: 0 } },
        floors: 1,
        floor_height: 120,
        base_level: 0,
      },
    });
    await expect(refused).rejects.toMatchObject({
      code: "InvalidArgument",
      detail: { quantity: "length", value: 120, above: 0, at_most: 100 },
    });
  });

  test("a core that stopped does not keep the project: it opens again (B0.26 F37)", () => {
    // After a stop inside the core, freeing the open project fails as well.
    const stopped = (): never => {
      throw new Error("null pointer passed to rust");
    };
    let first = true;
    const handle = createHandler({
      ...core,
      openProject: (request) => {
        const project = core.openProject(request);
        if (first) Object.assign(project, { query: stopped, free: stopped });
        first = false;
        return project;
      },
    });
    const open = { op: "open", request: JSON.stringify({ project: PROJECT, option: OPTION }) };
    const query = { op: "query", request: JSON.stringify({ name: "site.sides" }) };
    handle(open as WorkerRequest);
    expect(() => handle(query as WorkerRequest)).toThrow();
    handle(open as WorkerRequest);
    const answer = handle(query as WorkerRequest) as { text: string };
    expect(JSON.parse(answer.text)).toMatchObject({ ok: { sides: [] } });
  });

  test("closing and terminating keep nothing of the project", async () => {
    const port = inProcessPort(core);
    const w = new CoreWorker(port);
    await w.open({ project: PROJECT, option: OPTION });
    await w.close();
    expect(await w.describe()).toBeNull();
    await w.open({ project: PROJECT, option: OPTION });
    const waiting = w.stateHash();
    w.terminate();
    expect(port.terminated).toBe(true);
    await expect(waiting).rejects.toMatchObject({ code: "WorkerClosed" });
    await expect(w.describe()).rejects.toMatchObject({ code: "WorkerClosed" });
  });

  test("the 500-step script replayed through the worker reaches the recorded hash", async () => {
    const script = JSON.parse(await readFile(scriptFile, "utf8")) as ScriptRequest;
    const w = start();
    await w.open({ project: PROJECT, option: OPTION });
    for (const [i, step] of script.steps.entries()) {
      const at = { author: script.author, time: script.time_start + script.time_step * i };
      if (step.op === "apply") await w.apply({ ...at, command: step.command });
      else if (step.op === "undo") await w.undo(at);
      else await w.redo(at);
    }
    expect(await w.stateHash()).toBe(SCRIPT_HASH);
  });
});
