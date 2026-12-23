/** A sentence of the core or the server with its lengths and areas in the project's units. */
import { useInUnits } from "../state/units.js";

export function Said({ children }: { children: string }) {
  return <>{useInUnits()(children)}</>;
}
