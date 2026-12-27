/**
 * Plot entry by tracing on the map (B0.5 T16, R8), and the corners of an outline corrected by
 * hand (B0.27 R21): one that is being traced, or the plot the project already holds. Each click
 * gives a place from the map; on closing, the core turns the places into local metres at the pin
 * and closes the outline. A corner of the held plot that is not touched keeps its exact numbers,
 * and a curved side stays curved.
 * Keys: Enter closes, Escape cancels, Backspace removes the last corner.
 */
import type { CloseAnswer, EdgeData, Place, Plot, SetPlot } from "../state/generated/core-api.js";
import type { PlotCore } from "./plot-core.js";

/** What the held plot says of a corner and of the side that begins there. */
export interface HeldCorner {
  /** Metres east and north as stored; null once the corner is moved, or for a new one. */
  at: [number, number] | null;
  bulge: number;
  /** The sides of the held plot this one came from. The core carries their roles by it. */
  from: number[];
}

export interface TraceState {
  places: Place[];
  closed: boolean;
  /** One for each place, when the outline is the plot the project holds. */
  held?: HeldCorner[];
  /** That plot and the pin it was placed by. When either changes, the correction is at an end. */
  base?: { plot: Plot; pin: Place };
  /** The held plot as it stands, with nothing corrected yet. */
  untouched?: boolean;
  /** The corner in hand. */
  chosen?: number;
}

export const EMPTY_TRACE: TraceState = { places: [], closed: false };

const SIDE: EdgeData = { role: "side" };

/** A click on the map adds a corner. */
export function traceClick(t: TraceState, place: Place): TraceState {
  if (t.closed) return t;
  return { places: [...t.places, place], closed: false };
}

/** A click on the first corner closes the trace, once it has three corners. */
export function traceFirstCorner(t: TraceState): TraceState {
  return t.closed || t.places.length < 3 ? t : { places: t.places, closed: true };
}

/** A key while tracing. Keys other than these three change nothing. */
export function traceKey(t: TraceState, key: string): TraceState {
  if (key === "Escape") return EMPTY_TRACE;
  if (t.closed) return t;
  if (key === "Backspace") return { places: t.places.slice(0, -1), closed: false };
  if (key === "Enter" && t.places.length >= 3) return { places: t.places, closed: true };
  return t;
}

/** The held plot as an outline to correct; `places` are its corners on the map, by the core. */
export function traceOfPlot(plot: Plot, pin: Place, places: Place[]): TraceState {
  return {
    places,
    closed: true,
    untouched: true,
    base: { plot, pin },
    held: plot.outline.map(([x, y, bulge], i) => ({ at: [x, y], bulge, from: [i] })),
  };
}

/** Whether the project still holds the plot and the pin the correction began from. */
export function stillHeld(t: TraceState, plot: Plot | null, pin: Place | null): boolean {
  return t.base === undefined || JSON.stringify(t.base) === JSON.stringify({ plot, pin });
}

const changed = (t: TraceState, places: Place[], held?: HeldCorner[], chosen?: number) => ({
  places,
  closed: t.closed,
  ...(t.base === undefined ? {} : { base: t.base }),
  ...(held === undefined ? {} : { held }),
  ...(chosen === undefined ? {} : { chosen }),
});

const inserted = <T>(list: T[], at: number, one: T) => [
  ...list.slice(0, at),
  one,
  ...list.slice(at),
];

/** Takes a corner in hand. */
export function chooseCorner(t: TraceState, corner: number): TraceState {
  return { ...t, chosen: corner };
}

/** A corner dragged, or moved by the arrow keys. */
export function moveCorner(t: TraceState, corner: number, to: Place): TraceState {
  return changed(
    t,
    t.places.map((p, i) => (i === corner ? to : p)),
    t.held?.map((h, i) => (i === corner ? { ...h, at: null } : h)),
    corner,
  );
}

/** A new corner on the side that begins at `corner`; both halves keep the side's role. A side
 * that was joined from two is divided into them again. */
export function addCorner(t: TraceState, corner: number, place: Place): TraceState {
  const own = t.held?.[corner];
  const [first = [], rest = []] =
    own === undefined || own.from.length < 2
      ? [own?.from, own?.from]
      : [own.from.slice(0, 1), own.from.slice(1)];
  return changed(
    t,
    inserted(t.places, corner + 1, place),
    own &&
      t.held &&
      inserted(
        t.held.map((h) => (h === own ? { ...h, from: first } : h)),
        corner + 1,
        { ...own, at: null, from: rest },
      ),
    corner + 1,
  );
}

/** Takes a corner out: one straight side joins its neighbours. A closed outline keeps three. */
export function dropCorner(t: TraceState, corner: number): TraceState {
  if (t.closed && t.places.length <= 3) return t;
  const before = (corner + t.places.length - 1) % t.places.length;
  return changed(
    t,
    t.places.filter((_, i) => i !== corner),
    t.held
      ?.map((h, i) =>
        i === before
          ? { ...h, bulge: 0, from: [...new Set([...h.from, ...(t.held?.[corner]?.from ?? [])])] }
          : h,
      )
      .filter((_, i) => i !== corner),
  );
}

/**
 * The outline through the core: the places to local metres at the pin, then closed through its
 * first corner, so there is no misclosure and nothing is corrected.
 */
export async function closeTrace(
  core: PlotCore,
  pin: Place,
  places: Place[],
  held?: HeldCorner[],
): Promise<CloseAnswer> {
  const { points } = await core.toLocal({ pin, places });
  const corners = points.map((p, i) => held?.[i]?.at ?? p);
  const first = corners[0];
  if (first === undefined) throw new Error("A trace needs at least three corners.");
  return core.closeTraverse({
    points: [...corners, first],
    closing: "none",
    ...(held === undefined ? {} : { bulges: held.map((h) => h.bulge) }),
  });
}

/** `site.set_plot` for a traced outline, or for the held plot corrected. */
export function tracePlotCommand(closed: CloseAnswer, t: TraceState = EMPTY_TRACE): SetPlot {
  const { held, base } = t;
  // A surveyed plot stays one while any of its corners is still the surveyed one.
  const entry = held?.some((h) => h.at !== null) === true ? base?.plot.entry : null;
  return {
    outline: closed.outline,
    edges: closed.outline.map(() => SIDE),
    entry: entry ?? { method: "trace", misclosure: closed.misclosure.length, closing: "none" },
    ...(held === undefined ? {} : { from_edges: held.map((h) => h.from) }),
  };
}
