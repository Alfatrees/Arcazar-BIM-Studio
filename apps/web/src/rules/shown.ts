/**
 * B0.6 module J: a rule value or figure as text, through the shared formatting functions: lengths
 * and areas in the project's units (feet and inches where chosen), other numbers as numbers, and
 * the words the sheet format allows in plain words.
 */
import { formatNumber } from "../format.js";
import type { Amount } from "../state/generated/core-api.js";
import { formatQuantity, type ProjectUnits } from "../state/units.js";

export function showAmount(amount: Amount, unit: string, units: ProjectUnits | null): string {
  if (typeof amount === "string") return amount.replace(/_/g, " ");
  if (units !== null && unit === "m") return formatQuantity(amount, "length", units, "field");
  if (units !== null && unit === "m2") return formatQuantity(amount, "area", units, "field");
  return formatNumber(amount, 2);
}

/** A length or an area the core gave, in the project's units. */
export function showFigure(
  value: number,
  quantity: "length" | "area",
  units: ProjectUnits | null,
): string {
  if (units === null) return formatNumber(value, 2);
  return formatQuantity(value, quantity, units, "drawing");
}

/** Today's date as the sheet format writes it, for a confirmation or a correction. */
export function today(): string {
  return new Date().toISOString().slice(0, 10);
}
