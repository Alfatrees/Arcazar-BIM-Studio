/**
 * B0.18 T7: the units function (`state/units.ts`) needs the core in this thread before any
 * screen formats a value. It is loaded once at start-up; a project's screens wait for it. If it
 * cannot be loaded, the page says so plainly and offers Retry.
 */
import { useSyncExternalStore } from "react";
import { loadUnits } from "../state/units.js";

export type UnitsState = "loading" | "ready" | "failed";

/** What the page says when the units cannot be loaded. */
export const UNITS_FAILED = "The units could not be loaded.";

export interface UnitsGate {
  /** Starts loading; a second call does nothing. */
  start: () => void;
  /** Loads again after a failure. */
  retry: () => void;
  current: () => UnitsState;
  subscribe: (listener: () => void) => () => void;
}

export function createUnitsGate(load: () => Promise<void>): UnitsGate {
  let state: UnitsState = "loading";
  let started = false;
  const listeners = new Set<() => void>();
  const set = (next: UnitsState) => {
    state = next;
    for (const l of listeners) l();
  };
  const run = () => {
    load().then(
      () => {
        set("ready");
      },
      () => {
        set("failed");
      },
    );
  };
  return {
    start: () => {
      if (started) return;
      started = true;
      run();
    },
    retry: () => {
      if (state !== "failed") return;
      set("loading");
      run();
    },
    current: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The application's one gate. */
export const unitsGate = createUnitsGate(() => loadUnits());

/** The gate's state, for a screen that waits for it. */
export function useUnitsGate(): UnitsState {
  return useSyncExternalStore(unitsGate.subscribe, unitsGate.current);
}
