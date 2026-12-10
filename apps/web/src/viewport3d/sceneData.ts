/**
 * B0.5 T17 and T19: what the plan and the 3D view share in drawing the core's display data: the
 * theme's colours for each kind of object. The geometry itself is in `batches.ts`.
 */
import { Color } from "three";

/** A colour token's value from the page, so the drawing follows the theme. */
export function tokenColour(name: string): Color {
  return new Color(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
}

/** A plain-number token's value, such as an opacity. */
export function tokenNumber(name: string): number {
  return Number(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
}

/** The colour token for each kind of drawn object. */
export const KIND_TOKEN: Record<string, string> = {
  plot: "--plot",
  box: "--box",
  bubble: "--bubble",
  free: "--free",
  block: "--block",
};
