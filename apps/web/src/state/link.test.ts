/**
 * B0.5 T11 and T12: the state link between the worker and the server. The server here is a
 * stand-in with a real core of its own, so "the server's state hash" is the core's, as on the real
 * server. The real server and IndexedDB are tested in the browser (V14, V15).
 */
import { readFile } from "node:fs/promises";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { loadCore, type Core, type CoreProject } from "../core.js";
import type { Answer, ApplyAnswer, Entry, RawCommand } from "./generated/core-api.js";
import { ProjectLink, type LinkOptions } from "./link.js";
import { memoryQueue, type ChangeQueue } from "./queue.js";
import { ServerError, type ProjectServer, type ServerChange, type ServerState } from "./server.js";
import { CoreWorker } from "./worker/client.js";
import { inProcessPort } from "./worker/inProcess.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);
const tableFile = new URL("../../../../tests/web/table-8-4-commands.json", import.meta.url);

const ACCOUNT = "0193c000000070008000000000000001";
const PROJECT = "0193c000000070008000000000000002";
const OPTION = "0193c000000070008000000000000003";
const ME = "0193c000000070008000000000000004";
const RUN = "0193c000000070008000000000000005";

let core: Core;
let table: RawCommand[];

beforeAll(async () => {
  core = await loadCore(await readFile(wasm));
  table = (JSON.parse(await readFile(tableFile, "utf8")) as { commands: RawCommand[] }).commands;
});

/** A server with a core of its own, which can be taken down, refuse, or sign a person out. */
class StandInServer implements ProjectServer {
  readonly model: CoreProject;
  readonly entries: Entry[] = [];
  private readonly saved: unknown;
  down = false;
  signedOut = false;
  /** The next command is refused with this message, as a server rule might. */
  refuseNext: string | null = null;
  /** The server stores each change, but its answer never arrives. */
  loseAnswers = false;
  calls = 0;
  requests: string[] = [];

  constructor() {
    this.model = core.openProject(JSON.stringify({ project: PROJECT, option: OPTION }));
    this.saved = (JSON.parse(this.model.saveState()) as { ok: unknown }).ok;
  }

  private gate(what: string) {
    this.calls++;
    this.requests.push(what);
    if (this.down) throw new ServerError(0, "no_connection", "No connection to the server.");
    if (this.signedOut) throw new ServerError(401, "not_signed_in", "Sign in to use this.");
  }

  private change(text: string): ServerChange {
    const answer = JSON.parse(text) as Answer<ApplyAnswer>;
    if ("error" in answer) throw new ServerError(422, answer.error.code, answer.error.message);
    this.entries.push(answer.ok.entry);
    return {
      sequence: answer.ok.entry.sequence,
      option: OPTION,
      entry: answer.ok.entry,
      state_hash: this.model.stateHash(),
    };
  }

  state(project: string): Promise<ServerState> {
    this.gate(`state ${project}`);
    return Promise.resolve({
      option: OPTION,
      sequence: this.entries.length,
      saved_sequence: 0,
      saved_state: this.saved,
      entries: [...this.entries],
      state_hash: this.model.stateHash(),
    });
  }

  command(project: string, command: RawCommand): Promise<ServerChange> {
    this.gate(`command ${project}`);
    if (this.refuseNext !== null) {
      const message = this.refuseNext;
      this.refuseNext = null;
      return Promise.reject(new ServerError(422, "refused", message));
    }
    const request = { command, author: { person: ME }, time: 1 };
    return this.answer(this.change(this.model.apply(JSON.stringify(request))));
  }

  undo(project: string): Promise<ServerChange> {
    this.gate(`undo ${project}`);
    return this.answer(
      this.change(this.model.undo(JSON.stringify({ author: { person: ME }, time: 1 }))),
    );
  }

  redo(project: string): Promise<ServerChange> {
    this.gate(`redo ${project}`);
    return this.answer(
      this.change(this.model.redo(JSON.stringify({ author: { person: ME }, time: 1 }))),
    );
  }

  private answer(change: ServerChange): Promise<ServerChange> {
    return this.loseAnswers
      ? Promise.reject(new ServerError(0, "no_connection", "The answer was lost."))
      : Promise.resolve(change);
  }

  history(project: string, after: number): Promise<Entry[]> {
    this.gate(`history ${project}`);
    return Promise.resolve(this.entries.filter((e) => e.sequence > after));
  }

  /** A command by a stand-in agent run of the same person (V25). */
  agent(command: RawCommand): void {
    const request = { command, author: { person: ME, agent_run: RUN }, time: 1 };
    this.change(this.model.apply(JSON.stringify(request)));
  }
}

const links: ProjectLink[] = [];

function link(server: StandInServer, queue: ChangeQueue, extra: Partial<LinkOptions> = {}) {
  const made = new ProjectLink({
    account: ACCOUNT,
    person: ME,
    project: PROJECT,
    worker: new CoreWorker(inProcessPort(core)),
    server,
    queue,
    backoff: { firstMs: 5, maxMs: 20 },
    pollMs: 10,
    ...extra,
  });
  links.push(made);
  return made;
}

/** Waits until `check` holds, for at most two seconds. */
async function until(check: () => boolean | Promise<boolean>, what: string) {
  const end = Date.now() + 2000;
  while (!(await check())) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 5));
  }
}

afterEach(async () => {
  for (const l of links.splice(0)) await l.close();
});

describe("the state link", () => {
  test("a command is applied in the worker at once, then sent in order and confirmed", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const l = link(server, queue);
    await l.start();
    const before = await l.stateHash();
    server.down = true; // so nothing is confirmed before the local change is checked
    await l.apply(table[0] as RawCommand);
    expect(await l.stateHash()).not.toBe(before);
    expect(server.entries).toHaveLength(0);
    server.down = false;
    for (const command of table.slice(1, 4)) await l.apply(command);
    await l.settled();
    expect(server.entries.map((e) => e.command?.name)).toEqual(
      table.slice(0, 4).map((c) => c.name),
    );
    expect(await l.stateHash()).toBe(server.model.stateHash());
    expect(l.status().unsent).toBe(0);
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
  });

  test("undo and redo go to the server as undo and redo", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue());
    await l.start();
    for (const command of table.slice(0, 3)) await l.apply(command);
    await l.undo();
    await l.undo();
    await l.redo();
    await l.settled();
    expect(server.entries.map((e) => e.kind)).toEqual([
      "command",
      "command",
      "command",
      "undo",
      "undo",
      "redo",
    ]);
    expect(await l.stateHash()).toBe(server.model.stateHash());
  });

  test("a command the core refuses is not queued, and the person is told why", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const l = link(server, queue);
    await l.start();
    await expect(l.apply({ name: "no.such", version: 1, args: {} })).rejects.toMatchObject({
      code: "UnknownCommand",
    });
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
  });

  test("a command the server refuses is rolled back, with its reason in plain words", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const l = link(server, queue);
    await l.start();
    await l.apply(table[0] as RawCommand);
    await l.settled();
    const confirmed = server.model.stateHash();
    server.refuseNext = "This project is read only.";
    await l.apply(table[1] as RawCommand);
    await l.settled();
    expect(server.entries).toHaveLength(1);
    expect(await l.stateHash()).toBe(confirmed);
    expect(l.status().message).toContain("This project is read only.");
    expect(l.status().message).toContain("Add box");
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
  });

  test("while the server is down, changes are kept and retried with growing waits", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const l = link(server, queue, { backoff: { firstMs: 10, maxMs: 40 } });
    await l.start();
    server.down = true;
    const callsBefore = server.calls;
    await l.apply(table[0] as RawCommand);
    await l.apply(table[1] as RawCommand);
    await until(() => l.status().connection === "offline", "offline");
    expect(l.status().unsent).toBe(2);
    expect(l.status().message).toMatch(/2 changes are kept/);
    await new Promise((r) => setTimeout(r, 150));
    const tries = server.calls - callsBefore;
    // Waits of 10, 20, 40, 40 ms: about five tries in 150 ms, never one per millisecond.
    expect(tries).toBeGreaterThanOrEqual(2);
    expect(tries).toBeLessThanOrEqual(8);
    expect(await queue.list(ACCOUNT, PROJECT)).toHaveLength(2);
    server.down = false;
    await l.settled();
    expect(server.entries).toHaveLength(2);
    expect(l.status().connection).toBe("online");
    expect(await l.stateHash()).toBe(server.model.stateHash());
  });

  test("the queue survives a reload and is sent, in order, when the server returns", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const first = link(server, queue);
    await first.start();
    server.down = true;
    for (const command of table.slice(0, 5)) await first.apply(command);
    const local = await first.stateHash();
    await first.close();
    // The page is reloaded while the server is still down: the new link cannot open yet.
    const second = link(server, queue);
    const opening = second.start();
    await until(() => second.status().connection === "offline", "offline after reload");
    expect(second.status().opened).toBe(false);
    server.down = false;
    await opening;
    await second.settled();
    expect(server.entries.map((e) => e.command?.name)).toEqual(
      table.slice(0, 5).map((c) => c.name),
    );
    expect(await second.stateHash()).toBe(local);
    expect(await second.stateHash()).toBe(server.model.stateHash());
  });

  test("a change the server stored but whose answer was lost is not sent twice", async () => {
    // Found by V14: the page was reloaded after the server stored a command and before its
    // answer arrived, and the reloaded page sent the command again.
    const server = new StandInServer();
    const queue = memoryQueue();
    const first = link(server, queue);
    await first.start();
    await first.apply(table[0] as RawCommand);
    await first.settled();
    server.loseAnswers = true;
    await first.apply(table[1] as RawCommand);
    await first.undo();
    await until(() => server.entries.length === 3, "the server to store both");
    await first.close();
    server.loseAnswers = false;
    const second = link(server, queue);
    await second.start();
    await second.settled();
    expect(server.entries.map((e) => e.kind)).toEqual(["command", "command", "undo"]);
    expect(await second.stateHash()).toBe(server.model.stateHash());
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
  });

  test("a change by another author on the server is picked up", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue());
    await l.start();
    await l.apply(table[0] as RawCommand);
    await l.settled();
    server.agent(table[1] as RawCommand);
    await until(
      async () => (await l.stateHash()) === server.model.stateHash(),
      "the agent's change",
    );
    const history = await l.history();
    expect(history.map((e) => e.author.agent_run ?? null)).toEqual([null, RUN]);
  });

  test("when sign-in has ended, sending stops and the changes are kept", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const l = link(server, queue);
    await l.start();
    server.signedOut = true;
    await l.apply(table[0] as RawCommand);
    await until(() => l.status().connection === "signedOut", "signed out");
    expect(l.status().message).toMatch(/sign in again/i);
    const calls = server.calls;
    await new Promise((r) => setTimeout(r, 60));
    expect(server.calls).toBe(calls);
    expect(await queue.list(ACCOUNT, PROJECT)).toHaveLength(1);
  });

  test("leaving a project purges its queue and worker, and then nothing names it", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const port = inProcessPort(core);
    const l = link(server, queue, { worker: new CoreWorker(port) });
    await l.start();
    await l.apply(table[0] as RawCommand);
    const left = await l.leave();
    expect(left).toEqual({ left: true });
    expect(port.terminated).toBe(true);
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
    expect(server.entries).toHaveLength(1);
    const after = server.requests.length;
    await new Promise((r) => setTimeout(r, 60));
    expect(server.requests.slice(after)).toEqual([]);
  });

  test("leaving is refused while changes cannot be sent, and nothing is lost", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const l = link(server, queue, { leaveWaitMs: 50 });
    await l.start();
    server.down = true;
    await l.apply(table[0] as RawCommand);
    const left = await l.leave();
    expect(left.left).toBe(false);
    expect(left.message).toMatch(/1 change/);
    expect(await queue.list(ACCOUNT, PROJECT)).toHaveLength(1);
    expect(l.status().opened).toBe(true);
  });

  test("the queue keeps each project's changes apart", async () => {
    const queue = memoryQueue();
    await queue.add({ account: ACCOUNT, project: PROJECT, op: "undo", time: 1 });
    await queue.add({ account: ACCOUNT, project: OPTION, op: "redo", time: 2 });
    expect((await queue.list(ACCOUNT, PROJECT)).map((c) => c.op)).toEqual(["undo"]);
    await queue.purge(ACCOUNT, PROJECT);
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
    expect((await queue.list(ACCOUNT, OPTION)).map((c) => c.op)).toEqual(["redo"]);
  });
});
