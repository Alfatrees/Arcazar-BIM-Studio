/**
 * B0.5 T19: where the 3D view's camera is, for the plan's camera marker. Screen state only.
 */
import type { Orbit } from "./orbit.js";

let current: Orbit | null = null;
const listeners = new Set<() => void>();

export const cameraBus = {
  get: (): Orbit | null => current,
  set: (o: Orbit | null): void => {
    current = o;
    for (const l of [...listeners]) l();
  },
  subscribe: (l: () => void): (() => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
