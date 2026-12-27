/**
 * The `PlotCore` of an open project (B0.5 modules C and D joined). The arithmetic goes to the
 * core in the project's worker; the commands `site.set_location` and `site.set_plot` go through
 * the state link, which applies them in the worker at once, keeps them in the queue and sends
 * them to the server; the `site` and `site_totals` questions are asked of the worker, after
 * every change before them. Nothing of the model is kept anywhere else.
 */
import type { ProjectLink } from "../state/link.js";
import { CoreRefusal, type CoreWorker } from "../state/worker/client.js";
import type { FreeFunction } from "../state/worker/protocol.js";
import { CoreError, type PlotCore } from "./plot-core.js";

/** Turns the worker's refusal into the `CoreError` the site screens read. */
async function asCoreError<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (e) {
    if (e instanceof CoreRefusal) throw new CoreError(e.code, e.message);
    throw e;
  }
}

/** The plot calls of the project open in `link`, whose core runs in `worker`. */
export function linkedPlotCore(link: ProjectLink, worker: CoreWorker): PlotCore {
  const free =
    <A>(fn: FreeFunction) =>
    (request: unknown) =>
      asCoreError(() => worker.call<A>(fn, request));
  /** Model calls wait for the project to be open in the worker. */
  const opened = <T>(call: () => Promise<T>) =>
    asCoreError(async () => {
      await link.start();
      return call();
    });
  return {
    readCoordinate: free("readCoordinate"),
    northAngle: free("northAngle"),
    toLocal: free("toLocal"),
    toGeo: free("toGeo"),
    traverseSidesAngles: free("traverseSidesAngles"),
    traverseBearings: free("traverseBearings"),
    closeTraverse: free("closeTraverse"),
    translateOutline: free("translateOutline"),
    // The worker takes the bytes it is sent; the form keeps its own to read again with other
    // units or rotation, so a copy is sent.
    readDxf: (bytes, request) => asCoreError(() => worker.readDxf(bytes.slice(), request)),
    apply: (name, args) =>
      opened(async () => {
        // Version 2 of the plot says which sides its sides came from (B0.27 R21).
        await link.apply({ name, version: name === "site.set_plot" ? 2 : 1, args });
      }),
    site: () => opened(() => link.query("site")),
    siteProperties: () => opened(() => link.query("element_properties", { element: "site" })),
    projectProperties: () => opened(() => link.query("element_properties", { element: "project" })),
    siteTotals: () => opened(() => link.query("site_totals")),
    subscribe: (listener) => link.subscribe(listener),
  };
}
