/**
 * B0.28: the views of the project as the core lists them, with what is kept of each, and the
 * section line in hand on the plan. Read again after every change of the model.
 */
import { create } from "zustand";
import type {
  Layers,
  View,
  ViewKind,
  ViewPlace,
  ViewPlan,
  ViewSet,
  ViewSettings,
} from "../state/generated/core-api.js";
import type { DrawnKind, WindowKind } from "../shell/store.js";
import type { ModelTools } from "../state/modelContext.js";

export type Line = [[number, number], [number, number]];

interface ViewsState {
  list: View[];
  /** The view whose line is in hand on the plan. */
  chosen: string | null;
  /** What the plan on the screen shows (`view.plan`). */
  plan: ViewPlan | null;
  /** The locked layers and the kept sets. */
  layers: Layers;
  show: (list: View[]) => void;
  choose: (key: string | null) => void;
  clear: () => void;
}

const NO_LAYERS: Layers = { locked: [], sets: [] };

export const useViews = create<ViewsState>((set) => ({
  list: [],
  chosen: null,
  plan: null,
  layers: NO_LAYERS,
  show: (read) => {
    const list = withSent(read);
    set((s) => ({ list, chosen: list.some((v) => v.key === s.chosen) ? s.chosen : null }));
  },
  choose: (chosen) => {
    set({ chosen });
  },
  clear: () => {
    sent.clear();
    set({ list: [], chosen: null, plan: null, layers: NO_LAYERS });
  },
}));

export const ofKind = (list: View[], kind: ViewKind): View[] => list.filter((v) => v.kind === kind);

/** The view of this kind on the screen: the one asked for, else the first; none has its place
 * taken by another when it goes, as when a side of the plot is corrected. */
export const openOf = (list: View[], kind: ViewKind, key: string | null): View | undefined => {
  const all = ofKind(list, kind);
  return all.find((v) => v.key === key) ?? all[0];
};

/** The plan that is drawn: that of the level chosen, else the whole site. */
export function planOf(list: View[], level: string): View | undefined {
  const plans = ofKind(list, "plan");
  return plans.find((v) => v.levels?.includes(level) === true) ?? plans[0];
}

/** The view a window shows. */
export function viewIn(
  kind: WindowKind,
  list: View[],
  level: string,
  drawn: Record<DrawnKind, string | null>,
): View | undefined {
  if (kind === "plan") return planOf(list, level);
  if (kind === "3d") return list.find((v) => v.kind === "model");
  return openOf(list, kind, drawn[kind]);
}

/** The name of the next view that is added: Section A, Section B, and after Z, Section 27. The
 * sides of the plot have letters too, so an added elevation has a number: Elevation 1. */
export function nextName(list: View[], kind: DrawnKind): string {
  const taken = new Set(list.map((v) => v.name));
  for (let n = 1; ; n++) {
    const name =
      kind === "elevation"
        ? `Elevation ${String(n)}`
        : `Section ${n <= 26 ? String.fromCharCode(64 + n) : String(n)}`;
    if (!taken.has(name)) return name;
  }
}

/** The name of a copy: "Section A copy", then "Section A copy 2". */
export function copyName(list: View[], of: string): string {
  const taken = new Set(list.map((v) => v.name));
  for (let n = 1; ; n++) {
    const name = `${of} copy${n === 1 ? "" : ` ${String(n)}`}`;
    if (!taken.has(name)) return name;
  }
}

/** Where an added view is: the line of a section, or the one an elevation is seen from. */
export const placeOf = (kind: ViewKind, line: Line): ViewPlace =>
  kind === "elevation" ? { elevation: line } : { section: line };

type Change = (now: View) => Partial<ViewSet>;

/** What was sent of a view and is not yet in the core's list. */
interface Sent {
  /** The view as it is without the changes on their way. */
  base: View;
  /** Those changes, in order. */
  changes: Change[];
  /** How many have been refused. */
  refused: number;
}
const sent = new Map<string, Sent>();

/** The whole of a view as it is sent, with a change of it. */
const wholeOf = (now: View, change: Change): ViewSet => ({
  key: now.key,
  ...(now.own_name == null ? {} : { name: now.own_name }),
  ...(now.line == null ? {} : { place: placeOf(now.kind, now.line) }),
  settings: now.settings ?? {},
  ...change(now),
});

/** The view with a change of it. */
function changed(now: View, change: Change): View {
  const args = wholeOf(now, change);
  const place = args.place == null ? undefined : Object.values(args.place)[0];
  return {
    ...now,
    name: args.name ?? now.name,
    own_name: args.name ?? null,
    settings: args.settings,
    ...(place === undefined ? {} : { line: place }),
  };
}

const withSent = (list: View[]): View[] =>
  list.map((v) => {
    const entry = sent.get(v.key);
    return entry === undefined ? v : entry.changes.reduce(changed, entry.base);
  });

/** Sends a view whole, with what is changed of it: `view.set` replaces all that is kept. It
 * stands in the list at once, so that a second change made at once is built upon it. */
export async function keepView(
  tools: ModelTools,
  view: View,
  change: Partial<ViewSet> | Change,
): Promise<void> {
  const now = useViews.getState().list.find((v) => v.key === view.key) ?? view;
  // An own function each time: it is also what this change is known by.
  const mine: Change = (v) => (typeof change === "function" ? change(v) : change);
  const send = (args: ViewSet) => tools.apply({ name: "view.set" as const, version: 1, args });
  const whole = wholeOf(now, mine);
  // A copy is another view: the core lists it.
  if (whole.key !== now.key) {
    await send(whole);
    return;
  }
  const entry: Sent = sent.get(now.key) ?? { base: now, changes: [], refused: 0 };
  entry.changes.push(mine);
  sent.set(now.key, entry);
  const show = () => {
    useViews.setState((s) => ({ list: withSent(s.list) }));
  };
  show();
  try {
    for (;;) {
      const before = entry.refused;
      const from = entry.changes.slice(0, entry.changes.indexOf(mine)).reduce(changed, entry.base);
      try {
        await send(wholeOf(from, mine));
        entry.base = changed(entry.base, mine);
        break;
      } catch (error) {
        // Refused together with an earlier one that it was built on: sent again without that.
        if (entry.refused === before) {
          entry.refused += 1;
          throw error;
        }
      }
    }
  } finally {
    entry.changes.splice(entry.changes.indexOf(mine), 1);
    if (sent.get(now.key) === entry) {
      show();
      if (entry.changes.length === 0) void settle(tools, now.key, entry);
    }
  }
}

/** All that was sent of a view is answered, kept or refused: the core's list stands again. */
async function settle(tools: ModelTools, key: string, entry: Sent): Promise<void> {
  let list: View[] | null = null;
  try {
    list = await tools.query<View[]>("views", {});
  } catch {
    // The next change of the model reads the list again.
  }
  if (sent.get(key) !== entry || entry.changes.length > 0) return;
  sent.delete(key);
  if (list !== null) useViews.getState().show(list);
}

/** Keeps settings of a view: absent ones stay, and null gives one back to the application. */
export function keepSettings(tools: ModelTools, view: View, change: Partial<ViewSettings>) {
  return keepView(tools, view, (now) => ({
    settings: Object.fromEntries(
      Object.entries({ ...now.settings, ...change }).filter(([, v]) => v != null),
    ),
  }));
}

export const dropView = (tools: ModelTools, key: string) =>
  tools.apply({ name: "view.delete", version: 1, args: { key } });
