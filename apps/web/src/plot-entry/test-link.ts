/**
 * For the unit tests of module D: the real `PlotCore` path (`linked-core.ts`) in Node. The
 * worker runs in the same thread (`inProcessPort`), the queue is in memory, and the server is a
 * stand-in with a real core of its own, so the numbers are the core's and a reopened project
 * comes back from the server's state. The browser tests use the real worker and server.
 */
import type { Core, CoreProject } from "../core.js";
import type { Answer, ApplyAnswer, Entry, RawCommand } from "../state/generated/core-api.js";
import { ProjectLink } from "../state/link.js";
import { memoryQueue } from "../state/queue.js";
import { ServerError, type ProjectServer, type ServerChange } from "../state/server.js";
import { CoreWorker } from "../state/worker/client.js";
import { inProcessPort } from "../state/worker/inProcess.js";
import { linkedPlotCore } from "./linked-core.js";
import type { PlotCore } from "./plot-core.js";

const ACCOUNT = "0193d0000000700080000000000000d0";
const PROJECT = "0193d0000000700080000000000000d1";
const OPTION = "0193d0000000700080000000000000d2";
const PERSON = "0193d0000000700080000000000000d3";

/** A server holding one project in a core of its own. */
export class MemoryServer implements ProjectServer {
  private readonly model: CoreProject;
  private readonly saved: unknown;
  private readonly entries: Entry[] = [];

  constructor(core: Core) {
    this.model = core.openProject(JSON.stringify({ project: PROJECT, option: OPTION }));
    this.saved = (JSON.parse(this.model.saveState()) as { ok: unknown }).ok;
  }

  private change(text: string): Promise<ServerChange> {
    const answer = JSON.parse(text) as Answer<ApplyAnswer>;
    if ("error" in answer) {
      return Promise.reject(new ServerError(422, answer.error.code, answer.error.message));
    }
    this.entries.push(answer.ok.entry);
    return Promise.resolve({
      sequence: answer.ok.entry.sequence,
      option: OPTION,
      entry: answer.ok.entry,
      state_hash: this.model.stateHash(),
    });
  }

  /** The same core as the page's: every engine is the server's (B0.14 R18). */
  handshake(_project: string, engine: string) {
    return Promise.resolve({ engine });
  }

  state() {
    return Promise.resolve({
      option: OPTION,
      sequence: this.entries.length,
      saved_sequence: 0,
      saved_state: this.saved,
      entries: [...this.entries],
      state_hash: this.model.stateHash(),
    });
  }

  command(_project: string, command: RawCommand) {
    return this.change(
      this.model.apply(JSON.stringify({ command, author: { person: PERSON }, time: 1 })),
    );
  }

  undo() {
    return this.change(this.model.undo(JSON.stringify({ author: { person: PERSON }, time: 1 })));
  }

  redo() {
    return this.change(this.model.redo(JSON.stringify({ author: { person: PERSON }, time: 1 })));
  }

  history(_project: string, after: number) {
    return Promise.resolve(this.entries.filter((e) => e.sequence > after));
  }

  /** No answer is lost here, so no change is ever found stored by its client id. */
  stored(_project: string, after: number) {
    return Promise.resolve({
      entries: this.entries.filter((e) => e.sequence > after),
      clients: [],
    });
  }
}

/** Opens the project of `server` (a new one if not given) and answers its `PlotCore`. */
export function testPlotCore(core: Core, server: MemoryServer = new MemoryServer(core)): PlotCore {
  const { link, worker } = testLink(core, server);
  return linkedPlotCore(link, worker);
}

/** The state link of the project of `server` (a new one if not given), with its worker in this
 * thread. Used by the canvas tests of module E as well. */
export function testLink(
  core: Core,
  server: MemoryServer = new MemoryServer(core),
): { link: ProjectLink; worker: CoreWorker } {
  const worker = new CoreWorker(inProcessPort(core));
  const link = new ProjectLink({
    account: ACCOUNT,
    person: PERSON,
    project: PROJECT,
    worker,
    server,
    queue: memoryQueue(),
    pollMs: 60_000,
  });
  return { link, worker };
}
