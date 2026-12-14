/**
 * B0.18 T14 (R5, R28, R29): plain words for the Properties panel and the Elements tab. A level
 * that is not set reads "not set", never "None"; a choice is offered by the names the catalogue
 * gives its values; and the core's refusal of an impossible length is written with its numbers
 * in the project's units, by the core's own formatter. Nothing here converts or rounds a value.
 */
import type { ShownProperty } from "../state/generated/core-api.js";
import { formatQuantity, type ProjectUnits } from "../state/units.js";
import { CoreRefusal } from "../state/worker/client.js";

/** The stages' names (D-070): naming only. */
const STAGES: Record<string, string> = {
  brief: "Brief",
  lod100: "LOD 100",
  lod200: "LOD 200",
  lod300: "LOD 300",
  lod350: "LOD 350",
};

/** A level as a person reads it; one that is not set reads "not set" (R29). */
export const stage = (s?: string | null): string => (s == null ? "not set" : (STAGES[s] ?? s));

/** One entry of a list: the value stored and the name shown. */
export interface ChoiceOption {
  value: string;
  label: string;
}

/** A choice's entries, named as the catalogue names them ("A Residential" for "A", R28), or
 * null when the property is not a choice. */
export function choiceOptions(
  p: Pick<ShownProperty, "choices" | "choice_labels">,
): ChoiceOption[] | null {
  if (p.choices == null) return null;
  return p.choices.map((value, i) => ({ value, label: p.choice_labels?.[i] ?? value }));
}

/**
 * The words of a refusal for the status bar. The core writes its numbers in metres; when it
 * gives them (`detail`) and the project is not in metres, the same sentence is written with the
 * limits and the value in the project's units (R5, D-127 item 2). Any other refusal keeps the
 * core's own words.
 */
export function plainRefusal(e: unknown, label: string, units: ProjectUnits | null): string {
  const message = e instanceof Error ? e.message : String(e);
  if (!(e instanceof CoreRefusal) || e.detail === undefined || units === null) return message;
  if (units.length === "m" || e.detail.quantity !== "length") return message;
  const write = (metres: number) => formatQuantity(metres, "length", units, "drawing");
  try {
    const above = e.detail.above === 0 ? "0" : write(e.detail.above);
    return `${label} must be more than ${above} and at most ${write(e.detail.at_most)}; ${write(e.detail.value)} was not accepted.`;
  } catch {
    // The numbers could not be written in the project's units: the core's own words stand.
    return message;
  }
}
