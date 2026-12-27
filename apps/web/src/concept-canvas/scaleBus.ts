/**
 * B0.5 T24: the plan window's drawing scale n of 1:n, for the plan bar. Screen state only.
 */
function bus() {
  let current: number | null = null;
  const listeners = new Set<() => void>();
  return {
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
}

export const scaleBus = bus();
/** The same for the windows of an elevation and a section (B0.28). */
export const drawnScale = { elevation: bus(), section: bus() };
/** How far apart the lines of the reference grid are, metres (B0.24 point 13). */
export const gridBus = { plan: bus(), "3d": bus() };
