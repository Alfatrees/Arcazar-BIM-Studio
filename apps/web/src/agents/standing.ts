/** The question of a Keep or a Discard, and how long it stands (B0.7 R6, B0.27 R17). */
export interface Asked {
  run: string;
  /** The fingerprint of the design on the screen when Keep or Discard was pressed; none while the
   * project was still being read. */
  design: string | undefined;
  /** Null when all are to be discarded. */
  task: number | null;
  reasons: string[];
}

/** The question as it stands beside this run and this design: it belongs to both. The same design
 * read again, as when a project has just opened, is no change of it. */
export function standing(
  waits: Asked | null,
  run: string | undefined,
  design: string | undefined,
): Asked | null {
  if (waits === null || waits.run !== run) return null;
  if (waits.design === undefined) return { ...waits, design };
  return waits.design === design ? waits : null;
}
