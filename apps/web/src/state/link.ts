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
 * 5. Leaving the project stops everything and ends the worker. It is refused while anything is
 *    left to send; once leaving starts, no new change is taken, so nothing queued is ever lost.
 * 6. Every change has a client id; the server stores it beside the entry and never stores two
 *    changes with one id. Only one tab of a project sends at a time (a Web Lock per account and
 *    project). An undo or a redo names the command it means; the server refuses it if that is
 *    no longer the command it would act on (B0.5 review, findings 2, 3 and 10).
 *
 * The link never computes a model value: the worker's core and the server's core do.
 */
import { wordsOf } from "./actionLog.js";
import type { ApplyAnswer, Entry, QueryName, RawCommand } from "./generated/core-api.js";
import type { ChangeQueue, NewChange, QueuedChange } from "./queue.js";
import { ServerError, type ProjectServer, type ServerChange, type StepTarget } from "./server.js";
import { CoreRefusal, CoreStopped, type CoreWorker } from "./worker/client.js";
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
  /** Opening or bringing the model in step failed for a reason waiting will not mend; `retry`
   * tries again. The message says what happened. */
  failed: boolean;
  /** A change the server did not take waits to be sent again in the background (D-122 item 7).
   * New changes are taken meanwhile; cleared when a change is confirmed or nothing is left. */
  retrying: boolean;
  /** The server runs another engine than this page (`core.api.engine_mismatch`, B0.14 R18):
   * nothing is sent, and only reloading the page mends it. */
  reload: boolean;
}

/** What the person is told when a change through another route could not wait any longer. */
const NOT_SENT =
  "Your last change is still being saved, so this was not sent. Try again in a moment.";

/** Runs `job` holding the lock `name`; one holder at a time across the browser's tabs. */
export type Lock = <T>(name: string, job: () => Promise<T>) => Promise<T>;

/** The browser's Web Locks, or none where there are none (one tab only). */
const webLock: Lock = (name, job) =>
  typeof navigator !== "undefined" && "locks" in navigator
    ? navigator.locks.request(name, job)
    : job();

/** A new client id: 32 hex digits. */
function newClient(): string {
  return crypto.randomUUID().replaceAll("-", "");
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
  /** How long `leave` and `through` wait for unsent changes to be confirmed, in milliseconds. */
  leaveWaitMs?: number;
  /** Calls back when the browser says the network has returned. Returns how to stop. */
  whenOnline?: (callback: () => void) => () => void;
  /** The lock that lets one tab only send a project's queue; Web Locks unless given. */
  lock?: Lock;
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
    failed: false,
    retrying: false,
    reload: false,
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
  /** The option the model is open on; null until it was opened once. */
  private option: string | null = null;
  private serverSequence = 0;
  /** The epoch of the model opened from the server: with `serverSequence`, the base each
   * command is sent on (B0.14 R29). */
  private serverEpoch = 1;
  private serverHash: string | null = null;
  private opening: Promise<void> | null = null;
  private openedOnce: (() => void) | null = null;
  private openFailed: ((error: Error) => void) | null = null;
  private started = false;
  private leaving = false;
  /** The change being sent, named in the message if the server does not take it. */
  private sending: QueuedChange | null = null;
  /** The last message said that a change was kept after the server did not take it. */
  private kept = false;
  /** The person was told, since the project was opened, of changes kept for another option. */
  private saidKept = false;
  /** The client ids of the commands applied here since the model was last opened, by their
   * sequence in the worker: an undo names one of these by its client id, since its sequence
   * on the server is not known until it is stored. */
  private readonly localClients = new Map<number, string>();
  /** The client ids of this link's commands the server has stored, by their server sequence:
   * after the model is opened again from the server, an undo still names them by client id. */
  private readonly serverClients = new Map<number, string>();
  /** The objects the changes made here since the screens last asked have named (B0.14 R21):
   * changed, recomputed or removed; `null` after the model was opened, when every object may
   * differ. */
  private touched: Set<string> | null = null;

  constructor(options: LinkOptions) {
    this.o = {
      backoff: { firstMs: 500, maxMs: 30_000 },
      pollMs: 3000,
      leaveWaitMs: 5000,
      lock: webLock,
      now: () => Date.now(),
      ...options,
    };
  }

  /** Opens the project from the server, takes in the queue kept here, and starts sending. The
   * promise resolves once the model is open, however long the server takes to return, and
   * rejects if it cannot be opened (`failed`); calling it again then tries again. */
  start(): Promise<void> {
    if (!this.started) {
      this.started = true;
      this.stopOnline =
        this.o.whenOnline?.(() => {
          this.retryNow();
        }) ?? null;
      this.pollTimer = setInterval(() => void this.poll(), this.o.pollMs);
    }
    if (this.opening === null) {
      const opening = new Promise<void>((resolve, reject) => {
        this.openedOnce = resolve;
        this.openFailed = reject;
      });
      // Marked as handled here; whoever waits on it still sees the failure.
      opening.catch(() => undefined);
      this.opening = opening;
      void this.countUnsent().then(() => {
        void this.flush();
      });
    }
    return this.opening;
  }

  /** Tries again after a failure the person was told of (`failed`). */
  retry(): void {
    if (this.closed) return;
    this.update({ failed: false });
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.attempt = 0;
    this.needsOpen = true;
    void this.start();
    void this.flush();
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

  /** The model's state hash, with the objects the changes since the last call named, in one
   * step, so no change falls between the two (B0.14 R21). `changed` is `null` when the model
   * was opened since, and every object may differ. */
  stateAndChanged(): Promise<{ hash: string; changed: string[] | null }> {
    return this.inOrder(async () => {
      const hash = await this.o.worker.stateHash();
      const changed = this.touched === null ? null : [...this.touched];
      this.touched = new Set();
      return { hash, changed };
    });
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

  /** Waits a little until every change made before now is confirmed by the server. */
  private async sent(): Promise<void> {
    if ((await this.inOrder(() => this.waiting())).length === 0) return;
    void this.flush();
    await Promise.race([this.settled(), new Promise((r) => setTimeout(r, this.o.leaveWaitMs))]);
  }

  /** Runs `call`, a change of the project through another route of the server, once the changes
   * made here before it are stored; refused if they are not in time. Nothing is sent from here
   * until it answers, and what is made meanwhile is then put on top of the server's new state,
   * so neither is lost (B0.26). */
  async through<T>(call: () => Promise<T>): Promise<T> {
    const ready = async () => {
      // Closed: the page may be open on another option by now, and this was not meant for it.
      if (this.closed || (await this.inOrder(() => this.waiting())).length > 0) {
        throw new Error(NOT_SENT);
      }
    };
    await this.sent();
    await ready(); // before the lock, which a send without an answer may hold for long
    return this.o.lock(this.sendLock(), async () => {
      await ready();
      try {
        return await call();
      } finally {
        this.needsOpen = true;
      }
    });
  }

  /** The changes kept for the option the model is open on; every one until that is known. */
  private async waiting(): Promise<QueuedChange[]> {
    const kept = await this.o.queue.list(this.o.account, this.o.project);
    return kept.filter((c) => !this.ofAnother(c));
  }

  /** Made on another option than the one open here: kept until that one is open again. */
  private ofAnother(change: QueuedChange): boolean {
    return this.option !== null && change.option !== undefined && change.option !== this.option;
  }

  /** One tab of the project sends at a time: the queue is shared by every tab. */
  private sendLock(): string {
    return `arcazar-send:${this.o.account}:${this.o.project}`;
  }

  /** Leaves the project: takes no new change from now on, waits a little for unsent changes to
   * be confirmed; if they are, ends the worker. If not, stays open, takes changes again and
   * says why. The count is made after every change taken before it has reached the queue, so
   * nothing queued is ever left behind or removed (B0.5 review, finding 6). The queue is then
   * empty for this project; nothing is purged, since a purge could only remove changes another
   * tab of the project has just made. */
  async leave(): Promise<{ left: boolean; message?: string }> {
    this.leaving = true;
    try {
      await this.sent();
      const message = await this.inOrder(async () => {
        const unsent = (await this.waiting()).length;
        if (unsent > 0) {
          return (
            `${plural(unsent, "change", "changes")} could not be sent to the server yet. ` +
            "Stay in this project until the connection returns, so nothing is lost."
          );
        }
        await this.close();
        return null;
      });
      if (message !== null) {
        this.update({ message });
        return { left: false, message };
      }
      return { left: true };
    } finally {
      if (!this.isClosed()) this.leaving = false;
    }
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
    this.serial = run.catch((error: unknown) => {
      // The open project answers no more: said, with Try again, which opens it anew. Said once:
      // the screens ask again at every news of the link, and each of them is answered so.
      if (error instanceof CoreStopped && !this.current.failed) this.failed(error);
    });
    return run;
  }

  private update(change: Partial<LinkStatus>) {
    this.current = { ...this.current, ...change };
    for (const listener of [...this.listeners]) listener();
  }

  private async countUnsent() {
    const unsent = (await this.waiting()).length;
    if (this.closed) return;
    if (this.current.connection === "offline") this.update({ unsent, message: offline(unsent) });
    else this.update({ unsent });
  }

  private async change(change: Pick<NewChange, "op" | "command">): Promise<ApplyAnswer> {
    // Asked when the change is made, not when its turn comes: one made before leaving is taken.
    const leaving = this.leaving;
    const answer = await this.inOrder(async () => {
      if (!this.current.opened) {
        throw new CoreRefusal("InvalidArgument", "The project is still opening.");
      }
      if (leaving || this.closed) {
        throw new CoreRefusal("InvalidArgument", "The project is being closed.");
      }
      const time = this.o.now();
      const client = newClient();
      const target = change.op === "apply" ? {} : await this.targetOf(change.op);
      const made = await this.applyLocally({ ...change, time });
      for (const id of [
        ...made.changed,
        ...made.removed,
        ...made.recomputed.map((r) => r.target),
      ]) {
        this.touched?.add(id);
      }
      if (change.op === "apply") this.localClients.set(made.entry.sequence, client);
      await this.o.queue.add({
        ...change,
        ...target,
        client,
        account: this.o.account,
        project: this.o.project,
        ...(this.option === null ? {} : { option: this.option }),
        time,
      });
      return made;
    });
    await this.countUnsent();
    void this.flush();
    return answer;
  }

  /** The command an undo or a redo would act on now in the worker: by the client id of a
   * command made here, or by its sequence, which is the server's for a command the server sent. */
  private async targetOf(op: "undo" | "redo"): Promise<Omit<StepTarget, "client">> {
    const steps = await this.o.worker.query<{ undo: number | null; redo: number | null }>("steps");
    const sequence = steps[op];
    if (sequence === null) return {};
    const client = this.localClients.get(sequence);
    return client === undefined ? { target: sequence } : { target_client: client };
  }

  /** Learns from the server the client ids stored beside its entries, when a queued undo or
   * redo names a command by a client id this link has not seen sent: one sent before a reload,
   * or by another tab (second B0.5 review, finding 1). */
  private async learnClients(waiting: QueuedChange[]): Promise<void> {
    const known = new Set(this.serverClients.values());
    const missing = waiting.some(
      (q) => q.target_client !== undefined && !known.has(q.target_client),
    );
    if (!missing) return;
    let after = 0;
    for (;;) {
      const page = await this.o.server.stored(this.o.project, after);
      for (const c of page.clients) this.serverClients.set(c.sequence, c.client);
      const last = page.entries.at(-1);
      if (last === undefined || last.sequence <= after) return;
      after = last.sequence;
    }
  }

  /** Whether a queued undo or redo still means the command the worker would act on now. */
  private async stillMeant(change: QueuedChange): Promise<boolean> {
    if (change.op === "apply") return true;
    if (change.target === undefined && change.target_client === undefined) return true;
    const now = await this.targetOf(change.op);
    return change.target_client !== undefined
      ? now.target_client === change.target_client
      : now.target === change.target && now.target_client === undefined;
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
      // The engines are compared first, every time the model is opened from the server, so a
      // page left open across a server upgrade sends nothing either (B0.14 R18).
      const { engine } = await this.o.worker.call<{ engine: string }>("engine", null);
      await this.o.server.handshake(this.o.project, engine);
      await this.dropIfStored();
      const state = await this.o.server.state(this.o.project);
      if (this.closed) return;
      const { project, worker } = this.o;
      const opened =
        "saved_state" in state
          ? await worker.open({
              project,
              option: state.option,
              saved_state: state.saved_state,
              entries: state.entries,
            })
          : await worker.openText(project, state.option, state.model);
      this.option = state.option;
      this.serverEpoch = opened.epoch;
      this.serverSequence = state.sequence;
      this.serverHash = state.state_hash;
      // Opened again: every object may differ from what the screens hold.
      this.touched = null;
      const waiting = await this.waiting();
      await this.sayKept();
      await this.learnClients(waiting);
      if (this.isClosed()) return;
      this.localClients.clear();
      for (const [sequence, client] of this.serverClients) this.localClients.set(sequence, client);
      for (const queued of waiting) {
        // Left while replaying: the queue is kept as it is, for the next time.
        if (this.isClosed()) return;
        if (!(await this.stillMeant(queued))) {
          await this.o.queue.remove(queued.key);
          this.update({ message: changedFirst(queued) });
          continue;
        }
        try {
          const made = await this.applyLocally(queued);
          if (queued.op === "apply") this.localClients.set(made.entry.sequence, queued.client);
        } catch (error) {
          // Only the core's own refusal of this change drops it (B0.5 review, finding 1); a
          // worker closed under it, or the link closed, keeps the queue. So does a core that
          // stopped on it (B0.26 F37).
          if (error instanceof CoreStopped) {
            throw new CoreStopped(`"${describe(queued)}" stopped it. ${error.message}`);
          }
          const genuine =
            error instanceof CoreRefusal && error.code !== "WorkerClosed" && !this.closed;
          if (!genuine) throw error;
          await this.o.queue.remove(queued.key);
          this.update({
            message: `"${describe(queued)}" no longer fits the project and was dropped: ${error.message}`,
          });
        }
      }
      this.needsOpen = false;
      this.update({ opened: true, failed: false });
      this.openedOnce?.();
      this.openedOnce = null;
      this.openFailed = null;
    });
  }

  /** Tells the person of changes kept for another option than the one opened. */
  private async sayKept(): Promise<void> {
    const kept = await this.o.queue.list(this.o.account, this.o.project);
    const n = kept.filter((c) => this.ofAnother(c)).length;
    if (n === 0 || this.saidKept) return;
    this.saidKept = true;
    await this.countUnsent();
    this.update({
      message:
        `${plural(n, "change made on another option is", "changes made on another option are")} ` +
        "kept on this computer and will be sent when that option is open again.",
    });
  }

  /** The change at the head of an option's queue may have been stored by the server with its
   * answer lost. It is the only one of its option that can be: changes are sent one at a time.
   * The server holds it if it holds an entry with its client id after the sequence it was sent
   * after; one of another option is not found here, and is kept. */
  private async dropIfStored(): Promise<void> {
    for (const sent of await this.waiting()) {
      if (sent.sentAfter === undefined) continue;
      const page = await this.o.server.stored(this.o.project, sent.sentAfter);
      const found = page.clients.find((c) => c.client === sent.client);
      if (found === undefined) continue;
      if (sent.op === "apply") this.serverClients.set(found.sequence, sent.client);
      await this.o.queue.remove(sent.key);
      await this.countUnsent();
    }
  }

  private send(change: QueuedChange): Promise<ServerChange> {
    const { project } = this.o;
    if (change.op !== "apply") {
      const step: StepTarget = {
        client: change.client,
        ...(change.target === undefined ? {} : { target: change.target }),
        ...(change.target_client === undefined ? {} : { target_client: change.target_client }),
      };
      return change.op === "undo"
        ? this.o.server.undo(project, step)
        : this.o.server.redo(project, step);
    }
    if (change.command === undefined) throw new Error("A queued command has no command.");
    // Made on the last state the server confirmed: the one before it in the queue, or the
    // state opened from the server (B0.14 R29).
    const base = { epoch: this.serverEpoch, sequence: this.serverSequence };
    return this.o.server.command(project, change.command, change.client, base);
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
      await this.o.lock(this.sendLock(), async () => {
        do {
          this.flushAgain = false;
          await this.flushOnce();
        } while (this.lookAgain());
      });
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
      const [next] = await this.waiting();
      if (next === undefined) break;
      let confirmed: ServerChange;
      await this.o.queue.markSent(next.key, this.serverSequence);
      this.sending = next;
      try {
        confirmed = await this.send(next);
      } catch (error) {
        if (!(error instanceof ServerError)) throw error;
        if (error.stored) {
          // Stored before, its answer lost: it is done. The model is read back from the server.
          const page = await this.o.server.stored(this.o.project, this.serverSequence);
          const found = page.clients.find((c) => c.client === next.client);
          if (found !== undefined && next.op === "apply") {
            this.serverClients.set(found.sequence, next.client);
          }
          await this.o.queue.remove(next.key);
          await this.countUnsent();
          await this.reopen();
          continue;
        }
        if (error.conflict) {
          await this.o.queue.remove(next.key);
          await this.countUnsent();
          this.update({ message: changedFirst(next) });
          await this.reopen();
          continue;
        }
        if (!error.refused) throw error;
        await this.o.queue.remove(next.key);
        await this.countUnsent();
        this.update({
          message: `The server did not accept "${describe(next)}": ${error.message} Your model is back to the server's version.`,
        });
        await this.reopen();
        continue;
      }
      this.sending = null;
      if (next.op === "apply") this.serverClients.set(confirmed.sequence, next.client);
      await this.o.queue.remove(next.key);
      this.serverSequence = confirmed.sequence;
      this.serverHash = confirmed.state_hash;
      this.attempt = 0;
      await this.countUnsent();
      this.update({ connection: "online", retrying: false });
      if (this.kept) {
        this.kept = false;
        this.update({ message: null });
      }
      // B0.6 module G: the change was saved, but its rule results were not computed or not
      // stored; the server's words say which.
      if (confirmed.problem !== undefined) this.update({ message: confirmed.problem.message });
    }
    if (this.current.connection !== "online") this.update({ connection: "online", message: null });
    if (this.current.retrying) this.update({ retrying: false });
    this.attempt = 0;
    const local = await this.stateHash();
    const empty = (await this.waiting()).length === 0;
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
    const said = error instanceof Error ? error.message : String(error);
    const what = /[.!?]$/.test(said) ? said : `${said}.`;
    if (!(error instanceof ServerError)) {
      // A fault of our own, not of the connection: say so, and offer to try again, rather than
      // retry for ever or leave the screens waiting (B0.5 review, finding 7).
      this.needsOpen = true;
      this.failedOpen(
        this.current.opened
          ? `Something went wrong in the browser: ${what} Try again.`
          : `The project could not be opened: ${what} Try again.`,
      );
      return;
    }
    if (error.engineMismatch) {
      // Nothing is sent and nothing is retried: only another page can talk to this server.
      this.update({ reload: true });
      this.failedOpen(error.message);
      return;
    }
    if (error.code === "does_not_open") {
      // The design itself is damaged, also when it was open a moment ago (B0.9 R34): waiting
      // cannot help, and its issues say what can. What was not sent yet is kept.
      this.needsOpen = true;
      this.failedOpen(error.message);
      return;
    }
    if (error.clientError && !this.current.opened) {
      // The server will not open the project for this person: waiting cannot help.
      this.failedOpen(error.message);
      return;
    }
    if (error.clientError) {
      // The server did not take a change, and did not say it is invalid (a project or option
      // not found, a conflict of another kind, an answer not known here). The change is kept
      // and tried again later (B0.5 review, finding 5).
      this.needsOpen = true;
      const change = this.sending;
      this.kept = true;
      this.update({
        message:
          `The server did not take ${change === null ? "a change" : `"${describe(change)}"`} ` +
          `yet: ${error.message} It is kept on this computer and will be sent again.`,
      });
      this.later();
      return;
    }
    // The answer to a change may have been lost: look at the server before sending again.
    this.needsOpen = true;
    this.update({ connection: "offline", message: offline(this.current.unsent) });
    this.later();
  }

  /** Opening failed for a reason waiting will not mend: the person is told, and `retry`
   * tries again. Whoever waits on `start` is answered with the failure. */
  private failedOpen(message: string) {
    // No retry is scheduled: the sign must not say one waits.
    this.update({ failed: true, message, retrying: false });
    const reject = this.openFailed;
    if (reject !== null && !this.current.opened) {
      this.opening = null;
      this.openFailed = null;
      this.openedOnce = null;
      reject(new Error(message));
    }
  }

  /** Tries the server again after a growing wait. */
  private later() {
    const { firstMs, maxMs } = this.o.backoff;
    const wait = Math.min(maxMs, firstMs * 2 ** this.attempt);
    this.attempt++;
    if (!this.current.retrying) this.update({ retrying: true });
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

  /** Asks the server now, as the timer does every few seconds, whether the project changed
   * there, and takes the change. For a change this page made through another route, such as
   * the register's (B0.11, review of the close). */
  check(): Promise<void> {
    return this.poll();
  }

  /** Asks the server whether another author changed the project; if so, opens it again. */
  private async poll() {
    // Once leaving has begun, the project is not asked about again (B0.5 T26, V15).
    if (this.closed || this.leaving || this.flushing || this.current.connection !== "online") {
      return;
    }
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

/** What the person is told when an undo or a redo no longer means the change they saw. */
function changedFirst(change: QueuedChange): string {
  return (
    `Someone else changed the model first, so your ${describe(change).toLowerCase()} was not ` +
    "applied. Your model now shows the server's version."
  );
}

function describe(change: QueuedChange): string {
  if (change.op === "undo") return "Undo";
  if (change.op === "redo") return "Redo";
  return change.command === undefined ? "a command" : wordsOf(change.command);
}
