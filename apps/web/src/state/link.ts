/**
 * The state link of one open project (B0.5 T11 and T12; specification section 5, "State link").
 *
 * 1. A change is applied to the model in the worker at once, kept in the queue, and sent.
 * 2. The server's answer confirms it. If the server refuses a change, the model is put back to
 *    the server's state and the person is told why, in plain words.
 * 3. Changes not yet confirmed stay in the queue, in the browser's own storage, so they survive a
 *    dropped connection and a reload. They are sent, in order, when the server can be reached;
 *    the link tries again after growing waits.
 * 4. When nothing is left to send, the worker's state hash must equal the server's. If it does
 *    not (another author changed the project), the model is opened again from the server. The
 *    server is asked now and then for changes by other authors.
 * 5. Leaving the project stops everything, ends the worker and purges the project's queue.
 *
 * The link never computes a model value: the worker's core and the server's core do.
 */
import { wordsOf } from "./actionLog.js";
import type { ApplyAnswer, Entry, QueryName, RawCommand } from "./generated/core-api.js";
import type { ChangeQueue, NewChange, QueuedChange } from "./queue.js";
import { ServerError, type ProjectServer, type ServerChange } from "./server.js";
import { CoreRefusal, type CoreWorker } from "./worker/client.js";
import type { DisplayPayload, Held } from "./worker/protocol.js";

export type Connection = "connecting" | "online" | "offline" | "signedOut";

export interface LinkStatus {
  /** The model is open in the worker. */
  opened: boolean;
  connection: Connection;
  /** Changes made here and not yet confirmed by the server. */
  unsent: number;
  /** The last thing the person should be told, in plain words, or null. */
  message: string | null;
}

export interface LinkOptions {
  account: string;
  /** The signed-in person's identity, the author of changes made here. */
  person: string;
  project: string;
  worker: CoreWorker;
  server: ProjectServer;
  queue: ChangeQueue;
  /** The first and the longest wait before trying the server again, in milliseconds. */
  backoff?: { firstMs: number; maxMs: number };
  /** How often to ask the server for changes by other authors, in milliseconds. */
  pollMs?: number;
  /** How long `leave` waits for unsent changes to be confirmed, in milliseconds. */
  leaveWaitMs?: number;
  /** Calls back when the browser says the network has returned. Returns how to stop. */
  whenOnline?: (callback: () => void) => () => void;
  now?: () => number;
}

const plural = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;

export class ProjectLink {
  private readonly o: Required<Omit<LinkOptions, "whenOnline">> & Pick<LinkOptions, "whenOnline">;
  private current: LinkStatus = {
    opened: false,
    connection: "connecting",
    unsent: 0,
    message: null,
  };
  private readonly listeners = new Set<() => void>();
  /** Local model changes and reopening run one at a time, in order. */
  private serial: Promise<unknown> = Promise.resolve();
  private flushing = false;
  private flushAgain = false;
  private closed = false;
  private needsOpen = true;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private stopOnline: (() => void) | null = null;
  private serverSequence = 0;
  private serverHash: string | null = null;
  private opening: Promise<void> | null = null;
  private openedOnce: (() => void) | null = null;

  constructor(options: LinkOptions) {
    this.o = {
      backoff: { firstMs: 500, maxMs: 30_000 },
      pollMs: 3000,
      leaveWaitMs: 5000,
      now: () => Date.now(),
      ...options,
    };
  }

  /** Opens the project from the server, takes in the queue kept here, and starts sending. The
   * promise settles once the model is open, however long the server takes to return. */
  start(): Promise<void> {
    this.opening ??= new Promise<void>((resolve) => {
      this.openedOnce = resolve;
      this.stopOnline =
        this.o.whenOnline?.(() => {
          this.retryNow();
        }) ?? null;
      this.pollTimer = setInterval(() => void this.poll(), this.o.pollMs);
      void this.countUnsent().then(() => {
        void this.flush();
      });
    });
    return this.opening;
  }

  status(): LinkStatus {
    return this.current;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Applies a command here at once, then queues it to be sent. Rejects with `CoreRefusal` if
   * the core refuses it; nothing is queued then. */
  apply(command: RawCommand): Promise<ApplyAnswer> {
    return this.change({ op: "apply", command });
  }

  undo(): Promise<ApplyAnswer> {
    return this.change({ op: "undo" });
  }

  redo(): Promise<ApplyAnswer> {
    return this.change({ op: "redo" });
  }

  stateHash(): Promise<string> {
    return this.inOrder(() => this.o.worker.stateHash());
  }

  /** The history the core holds, from the latest saved state on. */
  history(): Promise<Entry[]> {
    return this.inOrder(() => this.o.worker.query<Entry[]>("history", { from: 1, limit: 1000 }));
  }

  /** A named question of the model in the worker, after every change made before it. */
  query<T>(name: QueryName, args?: unknown): Promise<T> {
    return this.inOrder(() => this.o.worker.query<T>(name, args));
  }

  /** The model's display data, after every change made before it. */
  display(): Promise<DisplayPayload> {
    return this.inOrder(() => this.o.worker.display());
  }

  /** Which project the worker holds. */
  held(): Promise<Held | null> {
    return this.o.worker.describe();
  }

  /** Resolves when nothing is left to send and the link is in step with the server. */
  settled(): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        const s = this.current;
        if (s.opened && s.unsent === 0 && s.connection === "online" && !this.flushing) {
          stop();
          resolve();
        }
      };
      const stop = this.subscribe(check);
      check();
    });
  }

  /** Leaves the project: waits a little for unsent changes to be confirmed; if they are, ends
   * the worker and purges the project's queue. If not, stays open and says why. */
  async leave(): Promise<{ left: boolean; message?: string }> {
    if (this.current.unsent > 0) {
      void this.flush();
      await Promise.race([this.settled(), new Promise((r) => setTimeout(r, this.o.leaveWaitMs))]);
    }
    const unsent = (await this.o.queue.list(this.o.account, this.o.project)).length;
    if (unsent > 0) {
      const message =
        `${plural(unsent, "change", "changes")} could not be sent to the server yet. ` +
        "Stay in this project until the connection returns, so nothing is lost.";
      this.update({ message });
      return { left: false, message };
    }
    await this.close();
    await this.o.queue.purge(this.o.account, this.o.project);
    return { left: true };
  }

  /** Stops sending, asking and retrying, and ends the worker. The queue is kept. */
  close(): Promise<void> {
    this.closed = true;
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    if (this.pollTimer !== null) clearInterval(this.pollTimer);
    this.stopOnline?.();
    this.o.worker.terminate();
    this.listeners.clear();
    return Promise.resolve();
  }

  /** Read through a method: other calls change it while this one waits. */
  private isClosed(): boolean {
    return this.closed;
  }

  /** Another flush was asked for while this one ran, and the link is still open. */
  private lookAgain(): boolean {
    return this.flushAgain && !this.closed;
  }

  private inOrder<T>(job: () => Promise<T>): Promise<T> {
    const run = this.serial.then(job, job);
    this.serial = run.catch(() => undefined);
    return run;
  }

  private update(change: Partial<LinkStatus>) {
    this.current = { ...this.current, ...change };
    for (const listener of [...this.listeners]) listener();
  }

  private async countUnsent() {
    const unsent = (await this.o.queue.list(this.o.account, this.o.project)).length;
    if (this.closed) return;
    if (this.current.connection === "offline") this.update({ unsent, message: offline(unsent) });
    else this.update({ unsent });
  }

  private async change(change: Pick<NewChange, "op" | "command">): Promise<ApplyAnswer> {
    const answer = await this.inOrder(async () => {
      if (!this.current.opened) {
        throw new CoreRefusal("InvalidArgument", "The project is still opening.");
      }
      const time = this.o.now();
      const made = await this.applyLocally({ ...change, time });
      await this.o.queue.add({
        ...change,
        account: this.o.account,
        project: this.o.project,
        time,
      });
      return made;
    });
    await this.countUnsent();
    void this.flush();
    return answer;
  }

  private applyLocally(change: Pick<QueuedChange, "op" | "command" | "time">) {
    const author = { person: this.o.person };
    if (change.op === "apply") {
      if (change.command === undefined) throw new Error("A queued command has no command.");
      return this.o.worker.apply({ command: change.command, author, time: change.time });
    }
    const step = { author, time: change.time };
    return change.op === "undo" ? this.o.worker.undo(step) : this.o.worker.redo(step);
  }

  /** Opens the model from the server's state and applies the queue kept here on top. A queued
   * change the core now refuses is dropped, and the person is told. */
  private reopen(): Promise<void> {
    return this.inOrder(async () => {
      await this.dropIfStored();
      const state = await this.o.server.state(this.o.project);
      if (this.closed) return;
      await this.o.worker.open({
        project: this.o.project,
        option: state.option,
        saved_state: state.saved_state,
        entries: state.entries,
      });
      this.serverSequence = state.sequence;
      this.serverHash = state.state_hash;
      for (const queued of await this.o.queue.list(this.o.account, this.o.project)) {
        try {
          await this.applyLocally(queued);
        } catch (error) {
          if (!(error instanceof CoreRefusal)) throw error;
          await this.o.queue.remove(queued.key);
          this.update({
            message: `"${describe(queued)}" no longer fits the project and was dropped: ${error.message}`,
          });
        }
      }
      this.needsOpen = false;
      this.update({ opened: true });
      this.openedOnce?.();
      this.openedOnce = null;
    });
  }

  /** The change at the head of the queue may have been stored by the server with its answer
   * lost. It is the only one that can be: changes are sent one at a time. If the server holds an
   * entry of this person's after the sequence it was sent after, that entry is it. */
  private async dropIfStored(): Promise<void> {
    const [head] = await this.o.queue.list(this.o.account, this.o.project);
    if (head?.sentAfter === undefined) return;
    const stored = await this.o.server.history(this.o.project, head.sentAfter);
    const mine = stored.find(
      (e) => e.author.person === this.o.person && typeof e.author.agent_run !== "string",
    );
    if (mine !== undefined && sameChange(mine, head)) {
      await this.o.queue.remove(head.key);
      await this.countUnsent();
    }
  }

  private send(change: QueuedChange): Promise<ServerChange> {
    const { project } = this.o;
    if (change.op === "undo") return this.o.server.undo(project);
    if (change.op === "redo") return this.o.server.redo(project);
    if (change.command === undefined) throw new Error("A queued command has no command.");
    return this.o.server.command(project, change.command);
  }

  /** Sends the queue in order until it is empty, the server cannot be reached, or the link is
   * closed. Only one runs at a time; a call while it runs makes it look again at the end. */
  private async flush(): Promise<void> {
    if (this.flushing) {
      this.flushAgain = true;
      return;
    }
    if (this.closed || this.current.connection === "signedOut") return;
    this.flushing = true;
    try {
      do {
        this.flushAgain = false;
        await this.flushOnce();
      } while (this.lookAgain());
    } catch (error) {
      this.failed(error);
    } finally {
      this.flushing = false;
      if (!this.isClosed()) this.update({});
    }
  }

  private async flushOnce(): Promise<void> {
    if (this.needsOpen) await this.reopen();
    for (;;) {
      if (this.closed) return;
      const [next] = await this.o.queue.list(this.o.account, this.o.project);
      if (next === undefined) break;
      let confirmed: ServerChange;
      await this.o.queue.markSent(next.key, this.serverSequence);
      try {
        confirmed = await this.send(next);
      } catch (error) {
        if (!(error instanceof ServerError) || !error.refused) throw error;
        await this.o.queue.remove(next.key);
        await this.countUnsent();
        this.update({
          message: `The server did not accept "${describe(next)}": ${error.message} Your model is back to the server's version.`,
        });
        await this.reopen();
        continue;
      }
      await this.o.queue.remove(next.key);
      this.serverSequence = confirmed.sequence;
      this.serverHash = confirmed.state_hash;
      this.attempt = 0;
      await this.countUnsent();
      this.update({ connection: "online" });
    }
    if (this.current.connection !== "online") this.update({ connection: "online", message: null });
    this.attempt = 0;
    const local = await this.stateHash();
    const empty = (await this.o.queue.list(this.o.account, this.o.project)).length === 0;
    if (empty && this.serverHash !== null && local !== this.serverHash) await this.reopen();
  }

  private failed(error: unknown) {
    if (this.closed) return;
    if (error instanceof ServerError && error.signedOut) {
      this.update({
        connection: "signedOut",
        message: "Your sign-in has ended. Sign in again; the changes not yet sent are kept here.",
      });
      return;
    }
    if (!(error instanceof ServerError)) {
      // A fault of our own, not of the connection: say so rather than retry for ever.
      this.update({ message: `Something went wrong in the browser: ${String(error)}` });
      return;
    }
    if (error.refused) {
      // The server will not open the project for this person: trying again cannot help.
      this.update({ message: error.message });
      return;
    }
    // The answer to a change may have been lost: look at the server before sending again.
    this.needsOpen = true;
    this.update({ connection: "offline", message: offline(this.current.unsent) });
    const { firstMs, maxMs } = this.o.backoff;
    const wait = Math.min(maxMs, firstMs * 2 ** this.attempt);
    this.attempt++;
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.flush();
    }, wait);
  }

  private retryNow() {
    if (this.closed || this.current.connection === "online") return;
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.attempt = 0;
    void this.flush();
  }

  /** Asks the server whether another author changed the project; if so, opens it again. */
  private async poll() {
    if (this.closed || this.flushing || this.current.connection !== "online") return;
    if (this.current.unsent > 0 || !this.current.opened) return;
    try {
      const newer = await this.o.server.history(this.o.project, this.serverSequence);
      if (newer.length > 0 && !this.isClosed()) {
        this.needsOpen = true;
        await this.flush();
      }
    } catch (error) {
      this.failed(error);
    }
  }
}

/** What the person is told while the server cannot be reached. */
function offline(unsent: number): string {
  return unsent === 0
    ? "No connection to the server. Trying again."
    : `No connection to the server. ${plural(unsent, "change is", "changes are")} kept on this computer and will be sent when it returns.`;
}

/** JSON text with the keys of every object in order: the core writes commands that way. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** Whether a stored entry is this queued change. */
function sameChange(entry: Entry, change: QueuedChange): boolean {
  if (change.op === "undo" || change.op === "redo") return entry.kind === change.op;
  return entry.kind === "command" && canonical(entry.command) === canonical(change.command);
}

function describe(change: QueuedChange): string {
  if (change.op === "undo") return "Undo";
  if (change.op === "redo") return "Redo";
  return change.command === undefined ? "a command" : wordsOf(change.command);
}
