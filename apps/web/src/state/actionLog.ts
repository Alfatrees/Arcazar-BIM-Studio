/**
 * The command line's entries (B0.5 T20a, R26, D-045), read from the core's history: every
 * action in order, with its author, time, plain words, exact form and result, including undo and
 * redo, and actions made through the server by another author. Entries by another author arrive
 * in the history when the link takes in the server's changes. Nothing here is a model value: the
 * words and results are bookkeeping of the history as the core recorded it.
 */
import type { ActionEntry, ActionLog } from "../panels/CommandLine.js";
import type { Entry, RawCommand } from "./generated/core-api.js";

type Args = Record<string, unknown>;

const text = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

/** A command in a few plain words, such as `Add box "Tower"`. */
export function wordsOf(command: RawCommand): string {
  const a = (command.args ?? {}) as Args;
  switch (command.name) {
    case "sketch.add": {
      const shape = Object.keys(a.shape ?? {})[0];
      const kind = shape === "free" ? "free shape" : (shape ?? "shape");
      return `Add ${kind} "${text(a.label)}"`;
    }
    case "object.transform":
      if (a.size !== undefined && a.size !== null) return "Resize";
      if (a.rotate !== undefined && a.rotate !== null) return "Rotate";
      return "Move";
    case "object.set_parameter":
      return `Set ${text(a.name)} to ${text(a.value)}`;
    case "object.set_outline":
      return "Reshape";
    case "object.delete":
      return "Delete";
    case "object.reparent":
      return "Move to another parent";
    case "sketch.promote":
      return `Promote to ${text(a.kind)}`;
    case "site.set_plot":
      return "Set the plot";
    case "site.set_location":
      return "Set the site location";
    case "site.set_edge":
      return `Set plot edge ${String(Number(a.index) + 1)}`;
    case "project.set_info":
      return `Rename the project "${text(a.name)}"`;
    case "level.add":
      return `Add level "${text(a.name)}"`;
    case "zone.add":
      return `Add zone "${text(a.name)}"`;
    case "space.add":
      return `Add space "${text(a.name)}"`;
    case "block.add":
      return `Add block "${text(a.name ?? a.label)}"`;
    default:
      return command.name;
  }
}

/** The object a command touched, if it names one. */
function objectOf(command: RawCommand | null | undefined): string | undefined {
  const id = (command?.args as Args | undefined)?.id;
  return typeof id === "string" ? id : undefined;
}

/** Who made an entry, for the reader. */
function authorOf(entry: Entry, me: string): Pick<ActionEntry, "author" | "authorKind"> {
  const run = entry.author.agent_run;
  if (typeof run === "string")
    return { author: `Agent run ${run.slice(0, 8)}`, authorKind: "agent" };
  if (entry.author.person === me) return { author: "You", authorKind: "person" };
  return { author: `Person ${entry.author.person.slice(0, 8)}`, authorKind: "person" };
}

/**
 * The entries of a history as the command line shows them. `me` is the person reading;
 * `formatTime` writes a time for them. An undo is matched with the command it undid by
 * replaying the order of the history: commands made, undone and redone, as the core did.
 */
export function describeHistory(
  history: readonly Entry[],
  me: string,
  formatTime: (ms: number) => string,
): ActionEntry[] {
  const done: number[] = [];
  const undone: number[] = [];
  const target = new Map<number, number>();
  const state = new Map<number, "Done" | "Undone">();
  const bySequence = new Map(history.map((e) => [e.sequence, e]));
  for (const e of history) {
    if (e.kind === "command") {
      done.push(e.sequence);
      undone.length = 0;
      state.set(e.sequence, "Done");
    } else if (e.kind === "undo") {
      const t = done.pop();
      if (t !== undefined) {
        undone.push(t);
        target.set(e.sequence, t);
        state.set(t, "Undone");
      }
    } else if (e.kind === "redo") {
      const t = undone.pop();
      if (t !== undefined) {
        done.push(t);
        target.set(e.sequence, t);
        state.set(t, "Done");
      }
    }
  }
  return history.map((e) => {
    const of = target.get(e.sequence);
    const command = of === undefined ? e.command : bySequence.get(of)?.command;
    let words: string;
    if (e.kind === "command") words = e.command ? wordsOf(e.command) : "Command";
    else if (e.kind === "upgrade") words = "Upgrade of an older command";
    else {
      const name = e.kind === "undo" ? "Undo" : "Redo";
      words = command ? `${name}: ${wordsOf(command)}` : name;
    }
    const entry: ActionEntry = {
      sequence: e.sequence,
      ...authorOf(e, me),
      time: formatTime(e.time),
      words,
      exact: e.kind === "command" || e.kind === "upgrade" ? JSON.stringify(e.command) : e.kind,
      result: e.kind === "command" ? (state.get(e.sequence) ?? "Done") : "Done",
    };
    const object = objectOf(command);
    if (object !== undefined) entry.objectId = object;
    return entry;
  });
}

/** Where the live log reads the history from: the open project's link. */
export interface HistorySource {
  history(): Promise<Entry[]>;
  subscribe(listener: () => void): () => void;
}

/** The time of day, as the reader's clock shows it. */
const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

/**
 * The live command line of an open project: read again from the core's history whenever the
 * link changes. `dispose` stops it and forgets every entry.
 */
export function liveActionLog(
  source: HistorySource,
  me: string,
): ActionLog & { dispose: () => void } {
  let entries: readonly ActionEntry[] = [];
  let reading = 0;
  const listeners = new Set<() => void>();
  const read = () => {
    const mine = ++reading;
    source.history().then(
      (history) => {
        if (mine !== reading) return;
        entries = describeHistory(history, me, clock);
        for (const l of listeners) l();
      },
      () => undefined, // the project is not open yet, or was closed: nothing to show
    );
  };
  const stop = source.subscribe(read);
  read();
  return {
    entries: () => entries,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose: () => {
      stop();
      reading++;
      entries = [];
      listeners.clear();
    },
  };
}
