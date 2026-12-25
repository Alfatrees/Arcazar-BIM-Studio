/**
 * The queue of changes not yet confirmed by the server (B0.5 T11, R16). Each change carries its
 * account and its project, and is listed, removed and purged only within them. The browser keeps
 * the queue in IndexedDB (`idbQueue.ts`); unit tests keep it in memory.
 */
import type { RawCommand } from "./generated/core-api.js";

/** One change made here and not yet confirmed: a command, an undo or a redo. */
export interface QueuedChange {
  /** The queue's own number, rising in the order the changes were made. */
  key: number;
  account: string;
  project: string;
  /** The option it was made on: it is never applied or sent on another. None on a change queued
   * before B0.26, which goes to the option the project opens on, as it did then. */
  option?: string;
  op: "apply" | "undo" | "redo";
  command?: RawCommand;
  /** The change's own id, 32 hex digits, made in the browser and stored by the server beside
   * its entry: the server never stores two changes with one id (B0.5 review, finding 2). */
  client: string;
  /** Undo and redo: the command entry they mean, by its sequence on the server, or by the
   * client id of a command made here (findings 3 and 10). */
  target?: number;
  target_client?: string;
  /** When it was made, milliseconds since 1970. */
  time: number;
  /** Set just before the change is sent: the last sequence the server had confirmed then. If the
   * answer is lost, the server's entries after it tell whether the change was stored. */
  sentAfter?: number;
}

export type NewChange = Omit<QueuedChange, "key" | "sentAfter">;

export interface ChangeQueue {
  /** The project's changes, oldest first. */
  list(account: string, project: string): Promise<QueuedChange[]>;
  add(change: NewChange): Promise<QueuedChange>;
  remove(key: number): Promise<void>;
  /** Records that the change is being sent, after the server's sequence `after`. */
  markSent(key: number, after: number): Promise<void>;
  /** The changes made on `option` name it no more: they go to the option the project opens on
   * next. For an option that does not open and is left for an earlier design (B0.26). */
  release(account: string, project: string, option: string): Promise<void>;
  /** Removes every change of the project. */
  purge(account: string, project: string): Promise<void>;
}

/** A queue in memory: lost on reload, so used only where a reload is not wanted (tests). */
export function memoryQueue(): ChangeQueue {
  let next = 1;
  let changes: QueuedChange[] = [];
  return {
    list: (account, project) =>
      Promise.resolve(changes.filter((c) => c.account === account && c.project === project)),
    add: (change) => {
      const queued = { ...change, key: next++ };
      changes.push(queued);
      return Promise.resolve(queued);
    },
    remove: (key) => {
      changes = changes.filter((c) => c.key !== key);
      return Promise.resolve();
    },
    markSent: (key, after) => {
      changes = changes.map((c) => (c.key === key ? { ...c, sentAfter: after } : c));
      return Promise.resolve();
    },
    release: (account, project, option) => {
      changes = changes.map((c) => {
        if (c.account !== account || c.project !== project || c.option !== option) return c;
        const released = { ...c };
        delete released.option;
        return released;
      });
      return Promise.resolve();
    },
    purge: (account, project) => {
      changes = changes.filter((c) => c.account !== account || c.project !== project);
      return Promise.resolve();
    },
  };
}
