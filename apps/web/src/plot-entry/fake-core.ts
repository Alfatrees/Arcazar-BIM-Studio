/**
 * Stand-ins for the unit tests of module D: a `PlotCore` whose calls each fail with a chosen
 * error (to show that errors from the core reach the person), and a storage in memory.
 * The numbers in tests come from the real core through `local-core.ts`, never from here.
 */
import type { ErrorAnswer } from "../state/generated/core-api.js";
import { CoreError, type PlotCore } from "./plot-core.js";

type Call = Exclude<keyof PlotCore, "apply">;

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
    readDxf: fail("readDxf"),
    apply: fail("apply"),
    site: fail("site"),
    siteTotals: fail("siteTotals"),
  };
}

/** A browser storage kept in memory. */
export function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => {
      items.clear();
    },
    getItem: (key) => items.get(key) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, value);
    },
  };
}
