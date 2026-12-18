/**
 * A stand-in for the unit tests of module D: a `PlotCore` whose calls each fail with a chosen
 * error (to show that errors from the core reach the person). The numbers in tests come from the
 * real core through `linked-core.ts` (`test-link.ts`), never from here.
 */
import type { ErrorAnswer } from "../state/generated/core-api.js";
import { CoreError, type PlotCore } from "./plot-core.js";

type Call = Exclude<keyof PlotCore, "apply" | "subscribe">;

/** A `PlotCore` whose named calls fail with the given errors; any other call is a test mistake. */
export function fakePlotCore(failures: Partial<Record<Call | "apply", ErrorAnswer>>): PlotCore {
  const fail = (name: Call | "apply") => () => {
    const e = failures[name];
    return Promise.reject(
      e === undefined
        ? new Error(`the fake core was not given "${name}"`)
        : new CoreError(e.code, e.message),
    );
  };
  return {
    readCoordinate: fail("readCoordinate"),
    northAngle: fail("northAngle"),
    toLocal: fail("toLocal"),
    toGeo: fail("toGeo"),
    traverseSidesAngles: fail("traverseSidesAngles"),
    traverseBearings: fail("traverseBearings"),
    closeTraverse: fail("closeTraverse"),
    translateOutline: fail("translateOutline"),
    readDxf: fail("readDxf"),
    apply: fail("apply"),
    site: fail("site"),
    siteProperties: fail("siteProperties"),
    projectProperties: fail("projectProperties"),
    siteTotals: fail("siteTotals"),
    subscribe: () => () => undefined,
  };
}
