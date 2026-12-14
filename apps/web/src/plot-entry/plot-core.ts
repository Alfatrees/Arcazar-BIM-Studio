/**
 * `PlotCore`: exactly the calls of the core that the map and plot entry need (B0.5 module D).
 *
 * Every number the site screens show comes through here: typed coordinates and angles, local
 * coordinates, traverses, misclosure, closures, areas, edge lengths and DXF outlines.
 * TypeScript only formats them.
 * The calls answer promises: the core runs in the project's Web Worker (module C), and
 * `linked-core.ts` gives the open project's `PlotCore` to `SiteProvider` (`site.tsx`).
 */
import type {
  CloseAnswer,
  CloseRequest,
  CommandArgs,
  CoordinateAnswer,
  CoordinateRequest,
  DxfAnswer,
  DxfRequest,
  ElementPropertiesAnswer,
  ErrorCode,
  BearingsRequest,
  NorthAngleAnswer,
  NorthAngleRequest,
  SetPlot,
  SidesAnglesRequest,
  SiteAnswer,
  ToGeoAnswer,
  ToGeoRequest,
  ToLocalAnswer,
  ToLocalRequest,
  TranslateAnswer,
  TranslateRequest,
  TraverseAnswer,
} from "../state/generated/core-api.js";

/** One corner of an outline as the core gives it: x east, y north (metres), and the bulge. */
export type VertexArr = SetPlot["outline"][number];

/** The commands module D issues. */
export type SiteCommand =
  | "site.set_location"
  | "site.set_plot"
  | "sketch.add"
  | "project.set_info"
  | "object.set_properties";

export interface PlotCore {
  /** A typed latitude or longitude in degrees. Errors `InvalidArgument` with the problem. */
  readCoordinate(request: CoordinateRequest): Promise<CoordinateAnswer>;
  /** A north angle typed in degrees, as the radians `site.set_location` stores. */
  northAngle(request: NorthAngleRequest): Promise<NorthAngleAnswer>;
  /** Places to the site's local grid: x east, y north, metres from the pin. */
  toLocal(request: ToLocalRequest): Promise<ToLocalAnswer>;
  /** Local grid points back to places. */
  toGeo(request: ToGeoRequest): Promise<ToGeoAnswer>;
  /** A plot typed as sides and interior angles. */
  traverseSidesAngles(request: SidesAnglesRequest): Promise<TraverseAnswer>;
  /** A plot typed as bearings and distances. */
  traverseBearings(request: BearingsRequest): Promise<TraverseAnswer>;
  /** A traverse made into an outline as the person chose: area, perimeter, edge lengths. */
  closeTraverse(request: CloseRequest): Promise<CloseAnswer>;
  /** An outline moved by distances east and north (Move plot), its arcs and area kept. */
  translateOutline(request: TranslateRequest): Promise<TranslateAnswer>;
  /** The closed outlines of a DXF drawing. Errors `UnitsNeeded` and `UnreadableFile`. */
  readDxf(bytes: Uint8Array, request: DxfRequest): Promise<DxfAnswer>;
  /** Applies one command to the open project. */
  apply<N extends SiteCommand>(name: N, args: CommandArgs[N]): Promise<void>;
  /** The `site` question: the stored location and plot. */
  site(): Promise<SiteAnswer>;
  /** The `element_properties` question of the site: its properties as shown, such as the
   * address, and the history position they were read at. */
  siteProperties(): Promise<ElementPropertiesAnswer>;
  /** The same question of the project: its properties, such as the unit system, and the history
   * position they were read at. */
  projectProperties(): Promise<ElementPropertiesAnswer>;
  /** The `site_totals` question: the plot area and the other site figures, by name. */
  siteTotals(): Promise<Record<string, number>>;
  /** Calls back when the project's state may have changed, for example when the server put the
   * model back to its own state. Returns how to stop. */
  subscribe(listener: () => void): () => void;
}

/** An error answered by the core, with its code and its message for the person. `WorkerClosed`:
 * the project was closed while the call waited. */
export class CoreError extends Error {
  constructor(
    readonly code: ErrorCode | "WorkerClosed",
    message: string,
  ) {
    super(message);
    this.name = "CoreError";
  }
}

/**
 * Reads a core answer (`{ok}` or `{error}`); throws a `CoreError` for an error. `T` is the
 * generated shape of the call's answer, named by the caller.
 */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
export function unwrap<T>(text: string): T {
  const answer = JSON.parse(text) as { ok: T } | { error: { code: ErrorCode; message: string } };
  if ("error" in answer) throw new CoreError(answer.error.code, answer.error.message);
  return answer.ok;
}
