/**
 * Move plot (B0.18 R26, D-130). The distances east and north are typed in the project's length
 * unit and read by the shared `parseQuantity`; the core moves every corner of the outline by
 * them (`translateOutline`). Nothing is worked out here. The plot's edges and how it was entered
 * are kept, so the move is one `site.set_plot` that Undo takes back.
 */
import type { Plot, SetPlot } from "../state/generated/core-api.js";
import { parseQuantity, type ProjectUnits } from "../state/units.js";
import { CoreRefusal } from "../state/worker/client.js";
import type { PlotCore } from "./plot-core.js";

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
