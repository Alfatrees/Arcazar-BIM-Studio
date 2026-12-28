/**
 * The command line's entries (B0.5 T20a, R26, D-045), read from the core's history: every
 * action in order, with its author, time, plain words, exact form and result, including undo and
 * redo, and actions made through the server by another author. Entries by another author arrive
 * in the history when the link takes in the server's changes. Nothing here is a model value: the
 * words and results are bookkeeping of the history as the core recorded it.
 */
import type { ActionEntry, ActionLog } from "../panels/CommandLine.js";
import type { Entry, ProjectInfo, QueryName, RawCommand } from "./generated/core-api.js";
import { formatQuantity, projectUnits } from "./units.js";

type Args = Record<string, unknown>;

const text = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

/** Writes a length (metres) or an area (square metres) in the project's units. */
export type Write = (value: number, quantity: "length" | "area") => string;

/** The parameters of `object.set_parameter` that are lengths or areas (B0.18 review of T14). */
const QUANTITY_OF: Record<string, "length" | "area"> = {
  width: "length",
  depth: "length",
  floor_height: "length",
  base_level: "length",
  elevation: "length",
  radius: "length",
  area: "area",
  target_area: "area",
};

/** A command in a few plain words, such as `Add box "Tower"`. With `write`, a length or an
 * area is written in the project's units by the core's formatter. */
export function wordsOf(command: RawCommand, write?: Write): string {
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
    case "object.set_parameter": {
      // A parameter's name in words: "floor_height" reads "floor height" (B0.18 R29).
      const quantity = QUANTITY_OF[text(a.name)];
      const value =
        write !== undefined && quantity !== undefined && typeof a.value === "number"
          ? write(a.value, quantity)
          : text(a.value);
      return `Set ${text(a.name).replace(/_/g, " ")} to ${value}`;
    }
    case "object.set_outline":
      return "Reshape";
    case "object.delete":
      return "Delete";
    case "object.reparent":
      return "Move to another parent";
    case "sketch.promote":
      return `Promote to ${a.kind === "block" ? "element" : text(a.kind)}`;
    case "site.set_plot":
      return "Set the plot";
    case "site.set_location":
      return "Set the site location";
    case "site.set_edge":
      return `Set plot edge ${String(Number(a.index) + 1)}`;
    case "site.set_front":
      return "Mark the front";
    case "site.set_side":
      return a.role == null ? "Work out a side's role again" : `Mark a side as ${text(a.role)}`;
    case "rules.answer":
      return "Answer a question of the bye-law";
    case "site.set_bend":
      return a.joined === true
        ? "Join two sides"
        : a.joined === false
          ? "Split a side"
          : "Read a corner by the rule again";
    case "project.set_info":
      // The form sends the name with the units, whichever was changed.
      return a.units === undefined
        ? `Rename the project "${text(a.name)}"`
        : "Set the project's name and units";
    case "level.add":
      return `Add level "${text(a.name)}"`;
    case "zone.add":
      return `Add zone "${text(a.name)}"`;
    case "space.add":
      return `Add space "${text(a.name)}"`;
    case "block.add":
      return `Add element "${text(a.name ?? a.label)}"`;
    // B0.18 R29 (D-130): every command of the core in plain words, never its code name.
    case "grid.set":
      return "Set the grid";
    case "space.place":
      return `Place room "${text(a.name)}"`;
    case "space.reshape":
      return "Reshape a room";
    case "object.set_properties":
      return "Set values";
    case "property.confirm":
      return "Confirm a proposed value";
    case "property.define":
      return "Define a property";
    case "property.retire":
      return "Retire a property";
    case "lod.set_target":
      return "Set the target level";
    case "programme.set":
      return "Set the programme";
    case "adjacency.set":
      return "Set the adjacencies";
    case "project.set_stage":
      return "Set the stage";
    case "project.set_drawing_scale":
      return "Set the drawing scale";
    case "project.upgrade_catalogue":
      return "Take a newer list of properties";
    case "space.link":
      return "Link rooms";
    case "rules.attach":
      return "Choose the bye-law";
    case "rules.set_facts":
      return "Give the facts of the plot";
    case "rules.confirm":
      return "Confirm a bye-law value";
    case "rules.correct":
      return "Correct a bye-law value";
    case "rules.update":
      return "Take a newer version of the bye-law";
    case "rules.detach":
      return "Take the bye-law away";
    case "rules.govern":
      return "Set which bye-law governs";
    case "rules.restore":
      return "Put an earlier bye-law value back";
    case "rules.mark_unverified":
      return "Mark a bye-law value as unverified";
    case "view.set":
      return typeof a.name === "string" ? `Set the view "${a.name}"` : "Set a view";
    case "view.delete":
      return "Delete a view";
    case "view.add_section":
      return "Draw a section line";
    case "layer.lock":
      return "Lock or unlock a layer";
    case "layer.keep_set":
      return "Keep a set of layers";
    default:
      return command.name;
  }
}

/** The object a command touched, if it names one. */
function objectOf(command: RawCommand | null | undefined): string | undefined {
  const id = (command?.args as Args | undefined)?.id;
  return typeof id === "string" ? id : undefined;
}

/** Numbers in the order each first acts in the history, from its first entry, so a number
 * does not change with what the panel shows. */
class Numbering {
  private readonly seen = new Map<string, number>();
  of(id: string): number {
    if (!this.seen.has(id)) this.seen.set(id, this.seen.size + 1);
    return this.seen.get(id) ?? 0;
  }
}

/** Who made an entry, for the reader, never by an identity code (B0.18 R29, D-130): "You";
 * another person as "Person N" (the screen has no way to know another person's name); an agent
 * run as "Agent run N". The identities stay in the entry's exact form (`by`, D-045). */
function authorOf(
  entry: Entry,
  me: string,
  runs: Numbering,
  people: Numbering,
): Pick<ActionEntry, "author" | "authorKind"> {
  const run = entry.author.agent_run;
  if (typeof run === "string")
    return { author: `Agent run ${String(runs.of(run))}`, authorKind: "agent" };
  if (entry.author.person === me) return { author: "You", authorKind: "person" };
  return { author: `Person ${String(people.of(entry.author.person))}`, authorKind: "person" };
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
  write?: Write,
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
  const runs = new Numbering();
  const people = new Numbering();
  return history.map((e) => {
    const of = target.get(e.sequence);
    const command = of === undefined ? e.command : bySequence.get(of)?.command;
    let words: string;
    if (e.kind === "command") words = e.command ? wordsOf(e.command, write) : "Command";
    else if (e.kind === "upgrade") words = "Upgrade of an older command";
    else {
      const name = e.kind === "undo" ? "Undo" : "Redo";
      words = command ? `${name}: ${wordsOf(command, write)}` : name;
    }
    const entry: ActionEntry = {
      sequence: e.sequence,
      ...authorOf(e, me, runs, people),
      time: formatTime(e.time),
      words,
      exact: e.kind === "command" || e.kind === "upgrade" ? JSON.stringify(e.command) : e.kind,
      by: JSON.stringify(e.author),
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
  query<T>(name: QueryName, args?: unknown): Promise<T>;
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
    Promise.all([source.history(), source.query<ProjectInfo>("project")]).then(
      ([history, project]) => {
        if (mine !== reading) return;
        const units = projectUnits(project);
        entries = describeHistory(history, me, clock, (value, quantity) =>
          formatQuantity(value, quantity, units),
        );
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
