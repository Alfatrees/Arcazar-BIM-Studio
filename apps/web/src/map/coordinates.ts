/**
 * Reading a typed latitude or longitude (B0.5 T13): decimal degrees ("26.8467", "-33.5",
 * "33.5 S") or degrees, minutes and seconds ("26° 50′ 48.12″ N", `26°50'48.12"N`,
 * "26 50 48.12 N"). The core reads the text (`read_coordinate`); a problem comes back in the
 * plain words the person sees.
 */
import type { Axis } from "../state/generated/core-api.js";
import { CoreError, type PlotCore } from "../plot-entry/plot-core.js";

export type { Axis };

export type Parsed = { value: number } | { problem: string };

/** Reads one coordinate in degrees through the core, or says in plain words what is wrong. */
export async function parseCoordinate(core: PlotCore, text: string, axis: Axis): Promise<Parsed> {
  try {
    return { value: (await core.readCoordinate({ text, axis })).degrees };
  } catch (e) {
    if (e instanceof CoreError && e.code === "InvalidArgument") return { problem: e.message };
    throw e;
  }
}
