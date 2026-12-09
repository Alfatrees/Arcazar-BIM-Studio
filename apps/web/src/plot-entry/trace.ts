/**
 * Plot entry by tracing on the map (B0.5 T16, R8). Each click gives a place from the map; on
 * closing, the core turns the places into local metres at the pin and closes the outline.
 * Keys: Enter closes, Escape cancels, Backspace removes the last corner.
 */
import type { CloseAnswer, Place, SetPlot } from "../state/generated/core-api.js";
import type { PlotCore } from "./plot-core.js";

export interface TraceState {
  places: Place[];
  closed: boolean;
}

export const EMPTY_TRACE: TraceState = { places: [], closed: false };

/** A click on the map adds a corner. */
export function traceClick(t: TraceState, place: Place): TraceState {
  if (t.closed) return t;
  return { places: [...t.places, place], closed: false };
}

/** A click on the first corner closes the trace, once it has three corners. */
export function traceFirstCorner(t: TraceState): TraceState {
  return t.closed || t.places.length < 3 ? t : { ...t, closed: true };
}

/** A key while tracing. Keys other than these three change nothing. */
export function traceKey(t: TraceState, key: string): TraceState {
  if (key === "Escape") return EMPTY_TRACE;
  if (t.closed) return t;
  if (key === "Backspace") return { places: t.places.slice(0, -1), closed: false };
  if (key === "Enter" && t.places.length >= 3) return { ...t, closed: true };
  return t;
}

/**
 * The traced outline through the core: the places to local metres at the pin, then closed
 * through its first corner, so there is no misclosure and nothing is corrected.
 */
export async function closeTrace(
  core: PlotCore,
  pin: Place,
  places: Place[],
): Promise<CloseAnswer> {
  const { points } = await core.toLocal({ pin, places });
  const first = points[0];
  if (first === undefined) throw new Error("A trace needs at least three corners.");
  return core.closeTraverse({ points: [...points, first], closing: "none" });
}

/** `site.set_plot` for a traced outline. */
export function tracePlotCommand(closed: CloseAnswer): SetPlot {
  return {
    outline: closed.outline,
    edges: closed.outline.map(() => ({ role: "side" })),
    entry: { method: "trace", misclosure: closed.misclosure.length, closing: "none" },
  };
}
