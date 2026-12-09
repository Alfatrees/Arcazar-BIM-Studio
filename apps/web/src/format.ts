/**
 * The one shared function for showing numbers (engineering rules 2.8): display units and
 * rounding are applied here, at the edge, and nowhere else. Nothing here calculates a length,
 * an area or a position; the values come from the core.
 */
import type { Place } from "./state/generated/core-api.js";

const formats = new Map<number, Intl.NumberFormat>();

/** A number with this many decimals, digits grouped in threes. */
export function formatNumber(value: number, decimals: number): string {
  let f = formats.get(decimals);
  if (f === undefined) {
    f = new Intl.NumberFormat("en-GB", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    formats.set(decimals, f);
  }
  return f.format(value);
}

/** The unit a length is shown in: metres to the millimetre, or millimetres to 0.01 mm. */
export type LengthDisplay = "m" | "mm";

/** The unit for a length: millimetres under a centimetre, else metres. */
export function lengthDisplay(metres: number): LengthDisplay {
  return Math.abs(metres) < 0.01 ? "mm" : "m";
}

/** A length, in the unit given or the one `lengthDisplay` chooses. */
export function formatLength(metres: number, unit: LengthDisplay = lengthDisplay(metres)): string {
  return unit === "mm" ? `${formatNumber(metres * 1000, 2)} mm` : `${formatNumber(metres, 3)} m`;
}

/** An area in square metres, to 0.01 m². */
export function formatArea(squareMetres: number): string {
  return `${formatNumber(squareMetres, 2)} m²`;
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

/**
 * Typed degrees to the radians the core stores (engineering rules 2.8). Used only where a
 * command takes radians: the north angle and a DXF drawing's rotation.
 */
export function radiansFromDegrees(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Stored radians to degrees, for showing an angle the core holds. */
export function degreesFromRadians(radians: number): number {
  return (radians * 180) / Math.PI;
}
