/** What a row of the sides sends (B0.27 R2), from the side as the core has it at that moment. */
import type { PlotSide, Role } from "../state/generated/core-api.js";

export interface SideChange {
  /** None: worked out from the front again. */
  role: Role | null;
  road: number | null;
  /** A second front, beside the one that is marked. */
  second: boolean;
}

/** The side with a road of this width, or without one; null when that changes nothing. */
export function withRoad(
  side: Pick<PlotSide, "letter" | "role" | "road_width" | "worked_out" | "by">,
  road: number | null,
): SideChange | null {
  const role = side.role ?? "side";
  if (road === null) {
    if (side.road_width == null) return null;
    // Without its road a second front is what the front makes of it again.
    const second = role === "front" && side.letter !== "A" && side.by != null;
    return { role: second ? null : role, road, second };
  }
  // A road at the rear that was worked out: the plot has two fronts, and no rear.
  const second = role === "rear" && side.worked_out;
  return { role: second ? "front" : role, road, second };
}

let last: Promise<unknown> = Promise.resolve();

/** Runs the changes of the sides one after another, so that each reads what the one before it
 * left. One that fails does not hold up the next. */
export function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const done = last.then(work);
  last = done.catch(() => undefined);
  return done;
}
