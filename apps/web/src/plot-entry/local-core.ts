/**
 * The stand-in `PlotCore` over `src/core.ts`, used until the state link (module C) runs the core
 * in a Web Worker. It opens one development project and keeps its history entries in the
 * browser's storage, so that a reload reopens the same project with its pin and plot (R2).
 *
 * To move to the worker, the application's entry (`src/main.tsx`) gives `SiteProvider` the
 * worker's implementation of `PlotCore` in place of this one; nothing else changes.
 */
import type { Core, CoreProject } from "../core.js";
import type { ApplyAnswer, Entry, OpenAnswer, SiteAnswer } from "../state/generated/core-api.js";
import { unwrap, type PlotCore } from "./plot-core.js";

/** The development project and option, until sign-in and the project list (T9). */
const PROJECT = "0193d0000000700080000000000000d1";
const OPTION = "0193d0000000700080000000000000d2";
const PERSON = "0193d0000000700080000000000000d3";
const KEY = "arcazar.development-project";

/** Opens the development project from `storage` and answers the plot calls through `core`. */
export function localPlotCore(core: Core, storage: Storage): Promise<PlotCore> {
  const entries = JSON.parse(storage.getItem(KEY) ?? "[]") as Entry[];
  const project: CoreProject = core.openProject(
    JSON.stringify({ project: PROJECT, option: OPTION, entries }),
  );
  unwrap<OpenAnswer>(project.opened());
  const p = core.plot;
  const later = <A>(text: () => string): Promise<A> =>
    Promise.resolve().then(() => unwrap<A>(text()));
  const json = (request: unknown) => JSON.stringify(request);
  return Promise.resolve({
    readCoordinate: (r) => later(() => p.readCoordinate(json(r))),
    northAngle: (r) => later(() => p.northAngle(json(r))),
    toLocal: (r) => later(() => p.toLocal(json(r))),
    toGeo: (r) => later(() => p.toGeo(json(r))),
    traverseSidesAngles: (r) => later(() => p.traverseSidesAngles(json(r))),
    traverseBearings: (r) => later(() => p.traverseBearings(json(r))),
    closeTraverse: (r) => later(() => p.closeTraverse(json(r))),
    readDxf: (bytes, r) => later(() => p.readDxf(bytes, json(r))),
    apply: (name, args) =>
      Promise.resolve().then(() => {
        const answer = unwrap<ApplyAnswer>(
          project.apply(
            JSON.stringify({
              command: { name, version: 1, args },
              author: { person: PERSON },
              time: Date.now(),
            }),
          ),
        );
        entries.push(answer.entry);
        storage.setItem(KEY, JSON.stringify(entries));
      }),
    site: () => later<SiteAnswer>(() => project.query(json({ name: "site" }))),
    siteTotals: () => later(() => project.query(json({ name: "site_totals" }))),
  });
}
