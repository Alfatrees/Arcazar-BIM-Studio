/**
 * The one shared function for showing numbers (engineering rules 2.8): display units and
 * rounding are applied here, at the edge, and nowhere else. Nothing here calculates a length,
 * an area or a position; the values come from the core.
 */
import type { Grouping, Place } from "./state/generated/core-api.js";

const formats = new Map<string, Intl.NumberFormat>();

/** The open project's grouping of digits (its number format, from the core). */
let grouping: Grouping = "international";

/** Sets how digits are grouped from now on: in threes (1,234,567), or Indian (12,34,567). */
export function setGrouping(next: Grouping): void {
  grouping = next;
}

/** A number with this many decimals, digits grouped as the project asks. */
export function formatNumber(value: number, decimals: number): string {
  const key = `${grouping}:${String(decimals)}`;
  let f = formats.get(key);
  if (f === undefined) {
    f = new Intl.NumberFormat(grouping === "indian" ? "en-IN" : "en-GB", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formats.set(key, f);
  }
  return f.format(value);
}

/** The unit a length is shown in: metres to the millimetre, or millimetres to 0.01 mm. */
export type LengthDisplay = "m" | "mm";

/** The unit for a length: millimetres under a centimetre, else metres. */
export function lengthDisplay(metres: number): LengthDisplay {
  return Math.abs(metres) < 0.01 ? "mm" : "m";
}

/** A length, in the unit given or the one `lengthDisplay` chooses. Showing metres as millimetres
 * moves the decimal point three places: formatting, like rounding. A conversion that is not a
 * power of ten (feet) is the core's. */
export function formatLength(metres: number, unit: LengthDisplay = lengthDisplay(metres)): string {
  return unit === "mm" ? `${formatNumber(metres * 1000, 2)} mm` : `${formatNumber(metres, 3)} m`;
}

/** An area in square metres, to 0.01 m². */
export function formatArea(squareMetres: number): string {
  return `${formatNumber(squareMetres, 2)} m²`;
}

/** A drawing scale 1:n, n to the whole number. */
export function formatScale(n: number): string {
  return `1:${formatNumber(n, 0)}`;
}

/** An angle in degrees, to 0.0001°. */
export function formatAngle(degrees: number): string {
  return `${formatNumber(degrees, 4)}°`;
}

/** A place as latitude and longitude with their hemispheres, to 0.000001° (about 0.1 m). */
export function formatPlace(place: Place): string {
  const part = (v: number, plus: string, minus: string) =>
    `${formatNumber(Math.abs(v), 6)}° ${v < 0 ? minus : plus}`;
  return `${part(place.latitude, "N", "S")}, ${part(place.longitude, "E", "W")}`;
}
