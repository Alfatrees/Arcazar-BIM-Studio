/**
 * B0.5 T24: the plan window's drawing scale n of 1:n, for the plan bar. Screen state only.
 */
let current: number | null = null;
const listeners = new Set<() => void>();

export const scaleBus = {
  get: (): number | null => current,
  set: (n: number | null): void => {
    if (n === current) return;
    current = n;
    for (const l of [...listeners]) l();
  },
  subscribe: (l: () => void): (() => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
