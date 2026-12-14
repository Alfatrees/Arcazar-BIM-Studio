/**
 * The registry controls that open the Site panel, and which form each opens (the panel also
 * holds the Concept tab's DXF drawing and the Manage tab's project information). The ids are the
 * command registry's (`shell/commands.ts`); `control()` throws at load if one is missing, so a
 * renamed control cannot be silently lost.
 */
import { control } from "../shell/commands.js";

export type SiteTool =
  | "search"
  | "coordinates"
  | "pin"
  | "north"
  | "trace"
  | "sides_angles"
  | "bearings"
  | "dxf"
  | "dxf_shape"
  | "move"
  | "info";

const ENTRIES: [id: string, tool: SiteTool][] = [
  ["site.location.search-an-address", "search"],
  ["site.location.coordinates", "coordinates"],
  ["site.location.drop-pin", "pin"],
  ["site.location.north", "north"],
  ["manage.manage.location", "coordinates"],
  ["site.plot.trace-on-the-map", "trace"],
  ["site.plot.sides-and-angles", "sides_angles"],
  ["site.plot.bearings-and-distances", "bearings"],
  ["site.plot.import-a-dxf-plot", "dxf"],
  ["site.plot.move-plot", "move"],
  ["file.import.dxf-plot", "dxf"],
  ["concept.sketch.import-a-dxf-drawing", "dxf_shape"],
  ["manage.manage.project-information-and-units", "info"],
];

/** The form each Site control opens, by control id. */
export const SITE_TOOLS: Readonly<Record<string, SiteTool | undefined>> = Object.fromEntries(
  ENTRIES.map(([id, tool]) => [control(id).id, tool]),
);
