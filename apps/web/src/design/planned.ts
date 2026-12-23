/**
 * Controls of later phases (D-172 item 6): hidden until the person asks to see what is planned,
 * then greyed with their phase. The parts of this folder that take `later` hold to it themselves;
 * the application gives the choice once, around everything it draws. Without it all are shown,
 * as in the gallery.
 */
import { createContext, useContext } from "react";

export const PlannedTools = createContext(true);

/** Whether a control that arrives in `later` is on the screen; one that works always is. */
export function useOnScreen(): (later: string | undefined) => boolean {
  const planned = useContext(PlannedTools);
  return (later) => planned || later === undefined;
}
