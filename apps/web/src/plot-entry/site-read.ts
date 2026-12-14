/**
 * The site screens' reads of the core (B0.5 module D; B0.18 R25, R27). The address is read on
 * its own: if that read fails, the location, the plot and the totals are still shown. Whether a
 * plot is stored is asked of the core each time it matters, never taken from a value read
 * earlier.
 */
import type { SiteAnswer } from "../state/generated/core-api.js";
import { readAddress } from "./address.js";
import { CoreError, type PlotCore } from "./plot-core.js";

export interface SiteRead {
  info: SiteAnswer;
  totals: Record<string, number>;
  /** The stored address; null when none is stored or it could not be read. */
  address: string | null;
}

/** The site as stored: location and plot, its figures, and its address. */
export async function readSite(core: PlotCore): Promise<SiteRead> {
  const address = readAddress(core).catch((e: unknown) => {
    if (e instanceof CoreError && e.code !== "WorkerClosed") return null;
    throw e;
  });
  const [info, totals, stored] = await Promise.all([core.site(), core.siteTotals(), address]);
  return { info, totals, address: stored };
}

/** Whether the project has a plot stored, as the core answers now. */
export async function hasStoredPlot(core: PlotCore): Promise<boolean> {
  return (await core.site()).plot != null;
}
