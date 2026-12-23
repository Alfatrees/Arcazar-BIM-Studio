/**
 * B0.18 T7 (R21, R23, R46; D-122 item 3, D-125 item 1): the one unit system drop-down, shared
 * by the projects page and Manage > Project information and units. Metric offers Metres,
 * Centimetres and Millimetres; Imperial has no second drop-down: lengths are feet and inches.
 * Areas and the plot area follow the system and are shown, never chosen. Every unit is named in
 * plain words. Nothing here converts a value: the core does.
 */
import { Select } from "../design/parts.js";
import type { ReactNode } from "react";
import type { ShownLength, UnitSystem } from "../state/units.js";

type MetricLength = Exclude<ShownLength, "ft_in">;

/** The system drop-down's entries, in order. */
export const SYSTEMS: readonly [UnitSystem, string][] = [
  ["metric", "Metric"],
  ["imperial", "Imperial"],
];

/** Metric's second drop-down, in order. */
export const METRIC_LENGTHS: readonly [MetricLength, string][] = [
  ["m", "Metres"],
  ["cm", "Centimetres"],
  ["mm", "Millimetres"],
];

/** The plain name of a length unit as the screens see it. */
export function lengthName(length: ShownLength): string {
  return length === "ft_in"
    ? "Feet and inches"
    : (METRIC_LENGTHS.find(([l]) => l === length)?.[1] ?? "Metres");
}

/** The plain name of the area unit, and the plot area unit, that follow a system. */
export function areaName(system: UnitSystem): string {
  return system === "imperial" ? "Square feet" : "Square metres";
}

/** The system a length unit belongs to. */
export function systemOf(length: ShownLength): UnitSystem {
  return length === "ft_in" ? "imperial" : "metric";
}

/** The length unit stored for a choice: feet and inches for Imperial. */
export function chosenUnits(system: UnitSystem, metric: MetricLength): ShownLength {
  return system === "imperial" ? "ft_in" : metric;
}

interface FieldsProps {
  /** The length unit shown. */
  length: ShownLength;
  onChange: (length: ShownLength) => void;
  /** The projects page's look or the Site panel's. */
  look: "entry" | "site";
}

/** The system drop-down, Metric's length drop-down, and the area units that follow. */
export function UnitSystemFields({ length, onChange, look }: FieldsProps) {
  const system = systemOf(length);
  const site = look === "site";
  const field = (label: string, control: ReactNode) =>
    site ? (
      <div className="site-field is-wide" key={label}>
        <span className="site-field-label">{label}</span>
        <span className="site-field-box">{control}</span>
      </div>
    ) : (
      <div className="entry-field" key={label}>
        <span>{label}</span>
        {control}
      </div>
    );
  const select = <T extends string>(
    label: string,
    value: T,
    entries: readonly [T, string][],
    choose: (value: T) => void,
  ) => (
    <Select
      look={site ? "row" : "box"}
      aria-label={label}
      value={value}
      onChange={(e) => {
        choose(e.currentTarget.value as T);
      }}
    >
      {entries.map(([v, name]) => (
        <option key={v} value={v}>
          {name}
        </option>
      ))}
    </Select>
  );
  const shown = (label: string, text: string) => (
    <output className={site ? "site-value" : undefined} aria-label={label}>
      {text}
    </output>
  );
  return (
    <>
      {field(
        "Unit system",
        select("Unit system", system, SYSTEMS, (s) => {
          onChange(chosenUnits(s, "m"));
        }),
      )}
      {system === "metric"
        ? field(
            "Length unit",
            select("Length unit", length as MetricLength, METRIC_LENGTHS, (l) => {
              onChange(l);
            }),
          )
        : field("Lengths", shown("Lengths", lengthName(length)))}
      {field("Area unit", shown("Area unit", areaName(system)))}
      {field("Plot area unit", shown("Plot area unit", areaName(system)))}
    </>
  );
}
