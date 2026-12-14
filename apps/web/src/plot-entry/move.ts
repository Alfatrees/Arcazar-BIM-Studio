/**
 * Move plot (B0.18 R26, D-130). The distances east and north are typed in the project's length
 * unit and read by the shared `parseQuantity`; the core moves every corner of the outline by
 * them (`translateOutline`). Nothing is worked out here. The plot's edges and how it was entered
 * are kept, so the move is one `site.set_plot` that Undo takes back.
 */
import type { Plot, SetPlot } from "../state/generated/core-api.js";
import { parseQuantity, type ProjectUnits } from "../state/units.js";
import { CoreRefusal } from "../state/worker/client.js";
import { CoreError, type PlotCore } from "./plot-core.js";

/** A distance typed in the project's unit, in metres as the core reads it; an empty box is no
 * move (0); the core's words when it cannot read the text. */
export function readDistance(text: string, units: ProjectUnits): number | string {
  if (text.trim() === "") return 0;
  try {
    return parseQuantity(text, "length", units);
  } catch (e) {
    if (e instanceof CoreRefusal) return e.message;
    throw e;
  }
}

/** `site.set_plot` for `plot` moved `dx` east and `dy` north, metres, by the core. */
export async function movedPlot(
  core: PlotCore,
  plot: Plot,
  dx: number,
  dy: number,
): Promise<SetPlot> {
  const { outline } = await core.translateOutline({ outline: plot.outline, dx, dy });
  return { outline, edges: plot.edges, entry: plot.entry ?? null };
}

/**
 * Move plot's Apply: reads the two distances, asks the core for the plot stored now, moves it
 * by the core and hands it to `store` (one `site.set_plot`). Answers a problem for the person, or
 * null. Both distances empty or 0: nothing is sent, and "Nothing to move." is answered.
 */
export async function moveStoredPlot(
  core: PlotCore,
  store: (plot: SetPlot) => Promise<string | null>,
  east: string,
  north: string,
  units: ProjectUnits,
): Promise<string | null> {
  const dx = readDistance(east, units);
  if (typeof dx === "string") return `Distance east: ${dx}`;
  const dy = readDistance(north, units);
  if (typeof dy === "string") return `Distance north: ${dy}`;
  if (dx === 0 && dy === 0) return "Nothing to move.";
  try {
    const plot = (await core.site()).plot;
    if (plot == null) return "There is no plot to move yet. Set the plot first.";
    return await store(await movedPlot(core, plot, dx, dy));
  } catch (e) {
    if (e instanceof CoreError) return e.message;
    throw e;
  }
}
