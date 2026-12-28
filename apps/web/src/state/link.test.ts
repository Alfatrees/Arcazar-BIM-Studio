/**
 * B0.5 T11 and T12: the state link between the worker and the server. The server here is a
 * stand-in with a real core of its own, so "the server's state hash" is the core's, as on the real
 * server. The real server and IndexedDB are tested in the browser (V14, V15).
 */
import { readFile } from "node:fs/promises";
import { afterEach, beforeAll, describe, expect, test } from "vitest";
import { loadCore, type Core, type CoreProject } from "../core.js";
import type { Answer, ApplyAnswer, Base, Entry, RawCommand } from "./generated/core-api.js";
import { ProjectLink, type LinkOptions } from "./link.js";
import { memoryQueue, type ChangeQueue } from "./queue.js";
import {
  ServerError,
  type HistoryPage,
  type ProjectServer,
  type ServerChange,
  type ServerState,
  type StepTarget,
} from "./server.js";
import { CoreWorker, type Port } from "./worker/client.js";
import { inProcessPort } from "./worker/inProcess.js";
import type { WorkerMessage } from "./worker/protocol.js";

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

/** A server with a core of its own, which can be taken down, refuse, or sign a person out. Like
 * the real server (B0.5 review), it keeps each change's client id beside its entry, refuses a
 * second change with the same id, and applies an undo or a redo that names its entry only if
 * that is the entry it would act on now. */
class StandInServer implements ProjectServer {
  readonly model: CoreProject;
  readonly entries: Entry[] = [];
  /** The client id stored with each entry, by sequence. */
  readonly clients = new Map<number, string>();
  /** The next call that changes the model fails with this error, as the real server may. */
  failNext: ServerError | null = null;
  /** The state's saved state is replaced by this once, so the core cannot open it. */
  badStateOnce = false;
  private readonly saved: unknown;
  down = false;
  signedOut = false;
  /** The next command is refused with this message, as a server rule might. */
  refuseNext: string | null = null;
  /** A rule results problem to add to the next change's answer (B0.6 module G). */
  problemNext: { code: string; message: string } | null = null;
  /** The server stores each change, but its answer never arrives. */
  loseAnswers = false;
  calls = 0;
  requests: string[] = [];
  /** The base each command was sent with (B0.14 R29). */
  readonly bases: (Base | undefined)[] = [];
  /** The engines pages named in their handshakes (B0.14 R18). */
  readonly engines: string[] = [];
  /** The engine this server reports; the page's is refused when they differ. */
  engine: string | null = null;

  constructor(private readonly option = OPTION) {
    this.model = core.openProject(JSON.stringify({ project: PROJECT, option }));
    this.saved = (JSON.parse(this.model.saveState()) as { ok: unknown }).ok;
  }

  private gate(what: string) {
    this.calls++;
    this.requests.push(what);
    if (this.down) throw new ServerError(0, "no_connection", "No connection to the server.");
    if (this.signedOut) throw new ServerError(401, "not_signed_in", "Sign in to use this.");
  }

  private change(text: string, client?: string): ServerChange {
    const answer = JSON.parse(text) as Answer<ApplyAnswer>;
    if ("error" in answer) throw new ServerError(422, answer.error.code, answer.error.message);
    this.entries.push(answer.ok.entry);
    if (client !== undefined) this.clients.set(answer.ok.entry.sequence, client);
    return {
      sequence: answer.ok.entry.sequence,
      option: this.option,
      entry: answer.ok.entry,
      state_hash: this.model.stateHash(),
      ...(client === undefined ? {} : { client }),
    };
  }

  /** As the real server: a change whose client id is stored already is refused. */
  private once(client: string | undefined) {
    const failing = this.failNext;
    if (failing !== null) {
      this.failNext = null;
      throw failing;
    }
    if (client !== undefined && [...this.clients.values()].includes(client)) {
      throw new ServerError(409, "already_stored", "This change is already stored.");
    }
  }

  /** As the real server: a named undo or redo must act on the entry it names. */
  private check(op: "undo" | "redo", step: StepTarget | undefined) {
    if (step?.target === undefined && step?.target_client === undefined) return;
    let target = step.target;
    if (step.target_client !== undefined) {
      target = [...this.clients].find(([, c]) => c === step.target_client)?.[0];
    }
    const now = (
      JSON.parse(this.model.query(JSON.stringify({ name: "steps" }))) as {
        ok: { undo: number | null; redo: number | null };
      }
    ).ok[op];
    if (target === undefined || now !== target) {
      throw new ServerError(409, `${op}_conflict`, `The model changed before this ${op} arrived.`);
    }
  }

  /** As the real server: a page on another engine is refused (B0.14 R18). */
  handshake(project: string, engine: string): Promise<{ engine: string }> {
    this.gate(`handshake ${project}`);
    this.engines.push(engine);
    const mine = this.engine ?? engine;
    if (mine !== engine) {
      return Promise.reject(
        new ServerError(
          409,
          "core.api.engine_mismatch",
          `This page runs engine ${engine} and the server ${mine}. Reload the page.`,
        ),
      );
    }
    return Promise.resolve({ engine: mine });
  }

  state(project: string): Promise<ServerState> {
    this.gate(`state ${project}`);
    const bad = this.badStateOnce;
    this.badStateOnce = false;
    return Promise.resolve({
      option: this.option,
      sequence: this.entries.length,
      saved_sequence: 0,
      saved_state: bad ? { not: "a saved state" } : this.saved,
      entries: [...this.entries],
      state_hash: this.model.stateHash(),
    });
  }

  command(
    project: string,
    command: RawCommand,
    client?: string,
    base?: Base,
  ): Promise<ServerChange> {
    this.gate(`command ${project}`);
    this.once(client);
    if (this.refuseNext !== null) {
      const message = this.refuseNext;
      this.refuseNext = null;
      return Promise.reject(new ServerError(422, "InvalidArgument", message));
    }
    this.bases.push(base);
    // As the real server: the command is made on the base it names (B0.14 R29).
    const request = { command, author: { person: ME }, time: 1, ...(base ? { base } : {}) };
    const change = this.change(this.model.apply(JSON.stringify(request)), client);
    if (this.problemNext !== null) {
      change.problem = this.problemNext;
      this.problemNext = null;
    }
    return this.answer(change);
  }

  undo(project: string, step?: StepTarget): Promise<ServerChange> {
    this.gate(`undo ${project}`);
    this.once(step?.client);
    this.check("undo", step);
    return this.answer(
      this.change(
        this.model.undo(JSON.stringify({ author: { person: ME }, time: 1 })),
        step?.client,
      ),
    );
  }

  redo(project: string, step?: StepTarget): Promise<ServerChange> {
    this.gate(`redo ${project}`);
    this.once(step?.client);
    this.check("redo", step);
    return this.answer(
      this.change(
        this.model.redo(JSON.stringify({ author: { person: ME }, time: 1 })),
        step?.client,
      ),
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

  stored(project: string, after: number): Promise<HistoryPage> {
    this.gate(`history ${project}`);
    const entries = this.entries.filter((e) => e.sequence > after);
    const clients = entries.flatMap((e) => {
      const client = this.clients.get(e.sequence);
      return client === undefined ? [] : [{ sequence: e.sequence, client }];
    });
    return Promise.resolve({ entries, clients });
  }

  /** The same person's command from another tab, straight to the server. */
  direct(command: RawCommand): void {
    const request = { command, author: { person: ME }, time: 1 };
    this.change(this.model.apply(JSON.stringify(request)), "f".repeat(32));
  }

  /** A command by a stand-in agent run of the same person (V25). */
  agent(command: RawCommand): void {
    const request = { command, author: { person: ME, agent_run: RUN }, time: 1 };
    this.change(this.model.apply(JSON.stringify(request)));
  }
}

const links: ProjectLink[] = [];

/** Web Locks as two tabs share them: jobs under one name run one at a time. */
function memoryLocks(): NonNullable<LinkOptions["lock"]> {
  const tails = new Map<string, Promise<unknown>>();
  return <T>(name: string, job: () => Promise<T>): Promise<T> => {
    const run = (tails.get(name) ?? Promise.resolve()).then(job, job);
    tails.set(
      name,
      run.catch(() => undefined),
    );
    return run;
  };
}

/** A worker port that holds back `apply` requests until let go, to catch a replay half-way. */
function holdingPort() {
  const inner = inProcessPort(core);
  const held: (() => void)[] = [];
  const port = {
    terminated: false,
    hold: true,
    held,
    onmessage: null as Port["onmessage"],
    postMessage(message: WorkerMessage, transfer: Transferable[]) {
      if (port.hold && message.op === "apply")
        held.push(() => {
          inner.postMessage(message, transfer);
        });
      else inner.postMessage(message, transfer);
    },
    terminate() {
      port.terminated = true;
      inner.terminate();
    },
  };
  inner.onmessage = (event) => port.onmessage?.(event);
  return port;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

  test("B0.14 R29: every command is sent with the base the link last saw", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue());
    await l.start();
    server.down = true;
    // Three made before any is confirmed: each is sent after the one before is stored, on it.
    for (const command of table.slice(0, 3)) await l.apply(command);
    server.down = false;
    await l.settled();
    expect(server.bases).toEqual([0, 1, 2].map((sequence) => ({ epoch: 1, sequence })));
    expect(await l.stateHash()).toBe(server.model.stateHash());
  });

  test("B0.14 R18: the link names its engine first, before it opens or sends", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue());
    await l.start();
    const engine = (JSON.parse(core.engine()) as { ok: { engine: string } }).ok.engine;
    expect(server.engines).toEqual([engine]);
    expect(server.requests[0]).toBe(`handshake ${PROJECT}`);
    expect(l.status().reload).toBe(false);
  });

  test("V18 (B0.14 R18): on another engine the link sends nothing and asks for a reload", async () => {
    const server = new StandInServer();
    server.engine = "0.13.0";
    const queue = memoryQueue();
    // A change kept from before, waiting to be sent.
    await queue.add({
      op: "apply",
      command: table[0],
      client: "a".repeat(32),
      account: ACCOUNT,
      project: PROJECT,
      time: 1,
    });
    const l = link(server, queue);
    await expect(l.start()).rejects.toThrow("Reload the page");
    const status = l.status();
    expect(status).toMatchObject({ failed: true, reload: true, opened: false });
    expect(status.message).toMatch(/^This page runs engine .* and the server 0\.13\.0\. Reload/);
    expect(server.requests.filter((r) => !r.startsWith("handshake"))).toEqual([]);
    expect(await queue.list(ACCOUNT, PROJECT)).toHaveLength(1);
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

  test("B0.6: a change saved without its rule results says so, in the server's words", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue());
    await l.start();
    server.problemNext = {
      code: "server.projects.rules_not_computed",
      message:
        "The rule results could not be computed: core.rules.sheet_invalid. Your change was saved.",
    };
    await l.apply(table[0] as RawCommand);
    await l.settled();
    expect(server.entries).toHaveLength(1);
    expect(l.status().message).toBe(
      "The rule results could not be computed: core.rules.sheet_invalid. Your change was saved.",
    );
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
    await queue.add({
      account: ACCOUNT,
      project: PROJECT,
      op: "undo",
      time: 1,
      client: "a".repeat(32),
    });
    await queue.add({
      account: ACCOUNT,
      project: OPTION,
      op: "redo",
      time: 2,
      client: "b".repeat(32),
    });
    expect((await queue.list(ACCOUNT, PROJECT)).map((c) => c.op)).toEqual(["undo"]);
    await queue.purge(ACCOUNT, PROJECT);
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
    expect((await queue.list(ACCOUNT, OPTION)).map((c) => c.op)).toEqual(["redo"]);
  });
});

describe("the state link after the B0.5 review", () => {
  test("finding 1: leaving during a replay never drops the queued changes", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const first = link(server, queue);
    await first.start();
    server.down = true;
    await first.apply(table[0] as RawCommand);
    await first.apply(table[1] as RawCommand);
    await first.close();
    server.down = false;
    const port = holdingPort();
    const second = link(server, queue, { worker: new CoreWorker(port) });
    void second.start().catch(() => undefined);
    await until(() => port.held.length > 0, "the replay to start");
    await second.close();
    await sleep(50);
    expect(await queue.list(ACCOUNT, PROJECT)).toHaveLength(2);
    expect(second.status().message ?? "").not.toMatch(/dropped/);
  });

  test("finding 2: two tabs on one project send each queued change once", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const lock = memoryLocks();
    const online = new Set<() => void>();
    const whenOnline = (callback: () => void) => {
      online.add(callback);
      return () => online.delete(callback);
    };
    const extra = { lock, whenOnline, backoff: { firstMs: 5000, maxMs: 5000 } };
    const tab1 = link(server, queue, extra);
    const tab2 = link(server, queue, extra);
    await Promise.all([tab1.start(), tab2.start()]);
    server.down = true;
    await tab1.apply(table[0] as RawCommand);
    await tab1.apply(table[1] as RawCommand);
    await until(
      () => tab1.status().connection === "offline" && tab2.status().connection === "offline",
      "both tabs offline",
    );
    // Count only what reaches the server once it is back.
    server.requests.length = 0;
    server.down = false;
    for (const callback of online) callback();
    await until(
      async () => (await queue.list(ACCOUNT, PROJECT)).length === 0,
      "the queue to be sent",
    );
    await sleep(50);
    expect(server.requests.filter((r) => r.startsWith("command"))).toHaveLength(2);
    expect(server.entries.map((e) => e.command?.name)).toEqual(
      table.slice(0, 2).map((c) => c.name),
    );
  });

  test("finding 2: a change is recognised as stored by its client id, not by its words", async () => {
    // The same person stores the same command from another tab after this one was sent; it is
    // not this change, so this change is still sent.
    const server = new StandInServer();
    const queue = memoryQueue();
    const l = link(server, queue);
    await l.start();
    await l.apply(table[0] as RawCommand);
    await l.settled();
    server.down = true;
    await l.apply(table[0] as RawCommand);
    await until(() => l.status().connection === "offline", "offline");
    server.direct(table[0] as RawCommand);
    server.down = false;
    await until(
      async () => (await queue.list(ACCOUNT, PROJECT)).length === 0,
      "the queue to be sent",
    );
    await l.settled();
    expect(server.entries).toHaveLength(3);
    expect(await l.stateHash()).toBe(server.model.stateHash());
  });

  test("findings 3 and 10: an undo never undoes another author's change", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue(), { pollMs: 60_000 });
    await l.start();
    await l.apply(table[0] as RawCommand);
    await l.settled();
    // An agent's command reaches the server before this person's undo does.
    server.agent(table[1] as RawCommand);
    await l.undo();
    await until(
      () => /someone else changed the model first/i.test(l.status().message ?? ""),
      "the plain message",
    );
    await until(
      async () => (await l.stateHash()) === server.model.stateHash(),
      "the server's model",
    );
    expect(server.entries.map((e) => e.kind)).toEqual(["command", "command"]);
    expect(server.entries[1]?.author.agent_run).toBe(RUN);
  });

  test("finding 5: a 404, an unknown conflict or another 4xx keeps the change", async () => {
    for (const [status, code] of [
      [404, "not_found"],
      [409, "conflict"],
      [400, "http_error"],
    ] as const) {
      const server = new StandInServer();
      const queue = memoryQueue();
      const l = link(server, queue);
      await l.start();
      server.failNext = new ServerError(status, code, "The server could not answer.");
      await l.apply(table[0] as RawCommand);
      await until(() => /kept/.test(l.status().message ?? ""), `the message for ${String(status)}`);
      expect(l.status().message).toContain("Set");
      await until(
        () => server.entries.length === 1,
        `the change sent again after ${String(status)}`,
      );
      await l.settled();
      expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
      expect(await l.stateHash()).toBe(server.model.stateHash());
    }
  });

  test("B0.9 R34: a design found damaged while it is open is said to be so, and nothing is lost", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const l = link(server, queue);
    await l.start();
    server.failNext = new ServerError(409, "does_not_open", "The design could not be opened.");
    await l.apply(table[0] as RawCommand);
    await until(() => l.status().failed, "the failure said");
    // Not "the server did not take a change yet", and not tried again for ever.
    expect(l.status().message).toBe("The design could not be opened.");
    expect(l.status().retrying).toBe(false);
    expect(await queue.list(ACCOUNT, PROJECT)).toHaveLength(1);
  });

  test("T26 (V15 on the pipeline): once leaving has begun, the project is not asked about again", async () => {
    // Pipeline run 48520863952: after the switch was clicked, the old project's three-second
    // check for others' changes still fired once, while leaving read the queue.
    const server = new StandInServer();
    const inner = memoryQueue();
    let slow = false;
    const queue: ChangeQueue = {
      ...inner,
      list: async (account, project) => {
        if (slow) await sleep(80);
        return inner.list(account, project);
      },
    };
    const l = link(server, queue);
    await l.start();
    await until(() => server.requests.some((r) => r.startsWith("history")), "the first check");
    slow = true;
    const from = server.requests.length;
    const left = await l.leave();
    expect(left).toEqual({ left: true });
    expect(server.requests.slice(from)).toEqual([]);
  });

  test("finding 6: a change made while leaving is never purged", async () => {
    const server = new StandInServer();
    const inner = memoryQueue();
    let addCalled: () => void = () => undefined;
    const added = new Promise<void>((r) => (addCalled = r));
    let release: () => void = () => undefined;
    const gate = new Promise<void>((r) => (release = r));
    let addDone: Promise<unknown> = Promise.resolve();
    const queue: ChangeQueue = {
      ...inner,
      add: (change) => {
        addCalled();
        addDone = gate.then(() => inner.add(change));
        return addDone as ReturnType<ChangeQueue["add"]>;
      },
      purge: async (account, project) => {
        release();
        await addDone;
        return inner.purge(account, project);
      },
    };
    const l = link(server, queue, { leaveWaitMs: 50 });
    await l.start();
    server.down = true;
    const applying = l.apply(table[0] as RawCommand).then(
      () => "applied",
      () => "refused",
    );
    await added;
    const leaving = l.leave();
    setTimeout(release, 30);
    const [applied, left] = await Promise.all([applying, leaving]);
    const kept = (await inner.list(ACCOUNT, PROJECT)).length + server.entries.length;
    if (applied === "applied") expect(kept).toBe(1);
    expect(left.left).toBe(false);
  });

  test("B0.26: a change asked for just before leaving is taken, and sent", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue());
    await l.start();
    const applying = l.apply(table[0] as RawCommand);
    expect(await l.leave()).toEqual({ left: true });
    await applying;
    expect(server.entries.length).toBe(1);
  });

  test("finding 7: a project that cannot be opened says so, and opens on retry", async () => {
    const server = new StandInServer();
    server.badStateOnce = true;
    const l = link(server, memoryQueue());
    const outcome = await Promise.race([
      l.start().then(
        () => "opened",
        () => "failed",
      ),
      sleep(1000).then(() => "still waiting"),
    ]);
    expect(outcome).toBe("failed");
    expect(l.status().failed).toBe(true);
    expect(l.status().message).toMatch(/could not be opened/i);
    l.retry();
    await l.start();
    expect(l.status().opened).toBe(true);
    expect(l.status().failed).toBe(false);
  });

  /** The core, which stops at the call `at` of the open project while `stops` says so. */
  function stopping(at: "apply" | "query", stops: () => boolean): Core {
    return {
      ...core,
      openProject: (request) => {
        const project = core.openProject(request);
        const real = project[at].bind(project);
        project[at] = (asked) => {
          if (stops()) throw new Error("unreachable");
          return real(asked);
        };
        return project;
      },
    };
  }

  test("B0.26 F37: a question that stops the core is said, and Try again opens the project", async () => {
    let stops = false;
    const worker = new CoreWorker(inProcessPort(stopping("query", () => stops)));
    const l = link(new StandInServer(), memoryQueue(), { worker });
    await l.start();
    await l.settled();
    stops = true;
    await expect(l.query("site.sides")).rejects.toThrow("The core could not run");
    expect(l.status()).toMatchObject({ opened: true, failed: true });
    expect(l.status().message).toContain("Try again");
    stops = false;
    l.retry();
    await until(() => !l.status().failed, "the project open again");
    await expect(l.query("site.sides")).resolves.toMatchObject({ sides: [] });
  });

  test("B0.26 F37: screens that ask at every news of the link do not keep a stopped core busy", async () => {
    let stops = false;
    let asked = 0;
    const count = () => {
      asked++;
      return stops;
    };
    const worker = new CoreWorker(inProcessPort(stopping("query", count)));
    const l = link(new StandInServer(), memoryQueue(), { worker });
    await l.start();
    await l.settled();
    l.subscribe(() => {
      void l.query("project").catch(() => undefined);
    });
    stops = true;
    await expect(l.query("site.sides")).rejects.toThrow("The core could not run");
    await sleep(50);
    const then = asked;
    await sleep(50);
    expect(asked).toBe(then);
    expect(l.status().failed).toBe(true);
  });

  test("B0.26 F37: a core that stops while changes are replayed drops none of them", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const first = link(server, queue);
    await first.start();
    server.down = true;
    for (const command of table.slice(0, 2)) await first.apply(command);
    await first.close();
    server.down = false;
    let stops = true;
    const worker = new CoreWorker(inProcessPort(stopping("apply", () => stops)));
    const l = link(server, queue, { worker });
    await expect(l.start()).rejects.toThrow(/^The project could not be opened: "[^"]+" stopped/);
    expect(await queue.list(ACCOUNT, PROJECT)).toHaveLength(2);
    stops = false;
    l.retry();
    await l.settled();
    expect(server.entries).toHaveLength(2);
  });

  test("second review, finding 1: an undo queued offline survives a reload and reaches the server", async () => {
    // The undo names the command it means by that command's client id. After a reload the new
    // link knew no client ids, took the undo for one meant for another command, and dropped it.
    const server = new StandInServer();
    const queue = memoryQueue();
    const first = link(server, queue);
    await first.start();
    await first.apply(table[0] as RawCommand);
    await first.apply(table[1] as RawCommand);
    await first.settled();
    server.down = true;
    await first.undo();
    await first.close();
    const second = link(server, queue);
    const opening = second.start();
    await until(() => second.status().connection === "offline", "offline after reload");
    server.down = false;
    await opening;
    await second.settled();
    expect(server.entries.map((e) => e.kind)).toEqual(["command", "command", "undo"]);
    expect(second.status().message ?? "").not.toMatch(/changed the model first/i);
    expect(await second.stateHash()).toBe(server.model.stateHash());
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
  });
});

describe("the state link and changes through the server's other routes (B0.26)", () => {
  const other = "0193c000000070008000000000000009";
  const applied = (server: StandInServer) => server.entries.map((e) => e.command?.name);
  const names = (from: number, to: number) => table.slice(from, to).map((c) => c.name);

  test("a change through another route waits until the changes made before it are stored", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue());
    await l.start();
    server.failNext = new ServerError(0, "no_connection", "No connection to the server.");
    const drag = l.apply(table[0] as RawCommand);
    await l.through(() => {
      server.agent(table[1] as RawCommand);
      return Promise.resolve();
    });
    await drag;
    expect(applied(server)).toEqual(names(0, 2));
  });

  test("a change made while the other route answers is stored after it, not lost", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue(), { lock: memoryLocks(), pollMs: 60_000 });
    await l.start();
    await l.apply(table[0] as RawCommand);
    await l.through(async () => {
      server.agent(table[1] as RawCommand);
      await l.apply({
        name: "project.set_info",
        version: 1,
        args: {
          name: "Meanwhile",
          units: "m",
          number_format: { decimals: 2, grouping: "international" },
        },
      });
      await sleep(30);
    });
    await l.settled();
    expect(applied(server).at(-1)).toBe("project.set_info");
    // Made on the state that holds the other route's change, the second.
    expect(server.bases.at(-1)?.sequence).toBe(2);
    expect(await l.stateHash()).toBe(server.model.stateHash());
  });

  test("past the limit it is not sent, and the person is told; the change is kept", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    const l = link(server, queue, { leaveWaitMs: 50 });
    await l.start();
    server.down = true;
    await l.apply(table[0] as RawCommand);
    let called = false;
    await expect(
      l.through(() => {
        called = true;
        return Promise.resolve();
      }),
    ).rejects.toThrow(/still being saved.*not sent/i);
    expect(called).toBe(false);
    expect(await queue.list(ACCOUNT, PROJECT)).toHaveLength(1);
  });

  test("a change queued on one option waits for it, and is never replayed on another", async () => {
    const first = new StandInServer();
    const queue = memoryQueue();
    const l = link(first, queue);
    await l.start();
    first.down = true;
    await l.apply(table[0] as RawCommand);
    await l.close();

    // The project opens on another option: nothing of the first is applied, sent or lost.
    const second = new StandInServer(other);
    const said: (string | null)[] = [];
    const m = link(second, queue);
    m.subscribe(() => said.push(m.status().message));
    const untouched = second.model.stateHash();
    await m.start();
    await m.settled();
    expect(await m.stateHash()).toBe(untouched);
    expect(second.entries).toEqual([]);
    expect(said.join()).toMatch(/1 change made on another option is kept on this computer/);
    expect(await queue.list(ACCOUNT, PROJECT)).toHaveLength(1);
    // This option's own changes are sent past it, and leaving is not refused for it.
    await m.apply(table[0] as RawCommand);
    await m.settled();
    expect(applied(second)).toEqual(names(0, 1));
    expect(await m.leave()).toEqual({ left: true });

    // Open on the first option again: now it is sent.
    first.down = false;
    const back = link(first, queue);
    await back.start();
    await back.settled();
    expect(applied(first)).toEqual(names(0, 1));
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
  });

  test("changes of an option that is left for an earlier design go to the new one", async () => {
    const queue = memoryQueue();
    const first = new StandInServer();
    const l = link(first, queue);
    await l.start();
    first.down = true;
    await l.apply(table[0] as RawCommand);
    await l.close();
    await queue.release(ACCOUNT, PROJECT, other);
    expect((await queue.list(ACCOUNT, PROJECT))[0]?.option).toBe(OPTION);
    await queue.release(ACCOUNT, PROJECT, OPTION);
    const second = new StandInServer(other);
    const m = link(second, queue);
    await m.start();
    await m.settled();
    expect(applied(second)).toEqual(names(0, 1));
    expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
  });

  test("a change through another route is not sent once the link is closed", async () => {
    const l = link(new StandInServer(), memoryQueue(), { lock: memoryLocks() });
    await l.start();
    let called = false;
    let release: () => void = () => undefined;
    const first = l.through(() => new Promise<void>((resolve) => (release = resolve)));
    await sleep(20);
    const second = l.through(() => {
      called = true;
      return Promise.resolve();
    });
    const refused = expect(second).rejects.toThrow(/not sent/i);
    await sleep(20);
    await l.close();
    release();
    await first;
    await refused;
    expect(called).toBe(false);
  });

  test("a change queued by an earlier version, which named no option, is sent as before", async () => {
    const server = new StandInServer();
    const queue = memoryQueue();
    await queue.add({
      account: ACCOUNT,
      project: PROJECT,
      op: "apply",
      command: table[0],
      client: "a".repeat(32),
      time: 1,
    });
    const l = link(server, queue);
    await l.start();
    await l.settled();
    expect(applied(server)).toEqual(names(0, 1));
  });
});

describe("the state link in B0.13", () => {
  test("R25: a save the server did not take is retried in the background, and the state says a retry waits", async () => {
    for (const fault of [
      new ServerError(0, "no_connection", "No connection to the server."),
      new ServerError(409, "conflict", "The server could not answer."),
    ]) {
      const server = new StandInServer();
      const queue = memoryQueue();
      // A retry waits 300 ms, so the second change is surely made while it waits.
      const l = link(server, queue, { backoff: { firstMs: 300, maxMs: 300 } });
      await l.start();
      expect(l.status().retrying).toBe(false);
      server.failNext = fault;
      await l.apply(table[0] as RawCommand);
      await until(() => l.status().retrying, `a retry waiting after ${fault.code}`);
      // New changes are taken while the retry waits.
      await l.apply(table[1] as RawCommand);
      expect(l.status().retrying).toBe(true);
      await until(() => l.status().unsent === 2, "both changes kept");
      await l.settled();
      expect(l.status().retrying).toBe(false);
      expect(server.entries.map((e) => e.command?.name)).toEqual(
        table.slice(0, 2).map((c) => c.name),
      );
      expect(await queue.list(ACCOUNT, PROJECT)).toEqual([]);
    }
  });

  test("review of T11: a retry that ends in a failure only Try again can mend no longer says it retries", async () => {
    const server = new StandInServer();
    const l = link(server, memoryQueue(), { backoff: { firstMs: 20, maxMs: 20 } });
    await l.start();
    server.down = true;
    await l.apply(table[0] as RawCommand);
    await until(() => l.status().retrying, "a retry waiting");
    // The next retry reopens the model from the server, and the saved state cannot be opened:
    // a fault waiting will not mend, so no retry is scheduled.
    server.badStateOnce = true;
    server.down = false;
    await until(() => l.status().failed, "the failure the person is told of");
    expect(l.status().retrying).toBe(false);
  });
});
