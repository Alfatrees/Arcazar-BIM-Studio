/**
 * Plot entry from a DXF drawing (B0.5 T15, R7). The core reads the drawing: its closed
 * outlines with their layers, areas and edge lengths, placed at the pin and turned by the
 * rotation chosen. Text in the drawing is never read into the screen and never acted on.
 * When the drawing does not state its units, the person is asked; nothing is guessed.
 */
import { radiansFromDegrees } from "../format.js";
import type {
  DxfAnswer,
  DxfOutlineAnswer,
  SetPlot,
  SourceUnits,
} from "../state/generated/core-api.js";
import { CoreError, type PlotCore } from "./plot-core.js";

/** The name of each unit a drawing may use, for the person. */
export const UNIT_NAMES: Record<SourceUnits, string> = {
  mm: "millimetres",
  cm: "centimetres",
  dm: "decimetres",
  m: "metres",
  km: "kilometres",
  in: "inches",
  ft: "feet",
  us_ft: "US survey feet",
  yd: "yards",
};

export type DrawingRead =
  | { kind: "outlines"; answer: DxfAnswer }
  | { kind: "needs-units"; message: string }
  | { kind: "unreadable"; message: string };

/**
 * Reads a drawing through the core. `units` is the person's choice, or null to use the file's
 * own; `rotationDeg` turns every outline about the pin, counter-clockwise, in degrees.
 */
export async function readDrawing(
  core: PlotCore,
  bytes: Uint8Array,
  units: SourceUnits | null,
  rotationDeg: number,
): Promise<DrawingRead> {
  try {
    const answer = await core.readDxf(bytes, { units, rotation: radiansFromDegrees(rotationDeg) });
    return { kind: "outlines", answer };
  } catch (e) {
    if (e instanceof CoreError && e.code === "UnitsNeeded") {
      return { kind: "needs-units", message: e.message };
    }
    if (e instanceof CoreError) return { kind: "unreadable", message: e.message };
    throw e;
  }
}

/** `site.set_plot` for the chosen outline: the unit confirmed and the rotation, in radians. */
export function dxfPlotCommand(
  outline: DxfOutlineAnswer,
  units: SourceUnits,
  rotationDeg: number,
): SetPlot {
  return {
    outline: outline.outline,
    edges: outline.outline.map(() => ({ role: "side" })),
    entry: {
      method: "dxf",
      misclosure: 0,
      closing: "none",
      source_units: units,
      rotation: radiansFromDegrees(rotationDeg),
    },
  };
}
