/**
 * B0.18 T6 (R46, R47, R51; D-127 items 3 and 4): the one units function every screen calls.
 * The project's saved unit is mapped to the system the screens see, and every length and area
 * is written and read by the core's own formatter (`core.units`, through `core-wasm`'s
 * `formatQuantity` and `parseQuantity`), at once, without a trip to the worker. Nothing here
 * converts or rounds a value: all calculation lives in the core.
 *
 * A project saved before the repair with the length unit `ft` (decimal feet) is shown in feet
 * and inches. This file is the only place that knows `ft`; nothing saved is rewritten, so the
 * project's history replays to the state hash it recorded (R47).
 */
import { useCallback, useMemo } from "react";
import { loadCore, type Core } from "../core.js";
import { formatArea, formatLength, type LengthDisplay } from "../format.js";
import type {
  Answer,
  AreaUnit,
  Context,
  ProjectInfo,
  Quantity,
  QuantityAnswer,
  UnitChoice,
  Units,
} from "./generated/core-api.js";
import { useSnapshot } from "./modelContext.js";
import { CoreRefusal } from "./worker/client.js";

/** The unit system of the drop-down of R46. */
export type UnitSystem = "metric" | "imperial";

/** A length unit as the screens see it: one of four, never decimal feet. */
export type ShownLength = "m" | "cm" | "mm" | "ft_in";

/** The project's units as every screen uses them. */
export interface ProjectUnits {
  /** Metric or Imperial. */
  system: UnitSystem;
  /** Metres, centimetres or millimetres for Metric; feet and inches for Imperial. */
  length: ShownLength;
  /** What the core's formatter is given: areas and the plot area follow the system. */
  choice: UnitChoice;
}

/** The one mapping of a saved length unit (R47): `ft` is read as feet and inches. */
export function shownLength(saved: Units): ShownLength {
  return saved === "ft" ? "ft_in" : saved;
}

/** The project's answer with its length unit as the screens see it. */
export function shownProject(project: ProjectInfo): ProjectInfo {
  return { ...project, units: shownLength(project.units) };
}

/** The catalogue's inch fractions (`arc.project.inch_fraction`). Any other value, a retired
 * 1/16″ among them, is shown at 1/8″ (D-125 item 1, D-129 item 2). */
const FRACTIONS: Record<string, number> = { "1": 1, "1/2": 2, "1/4": 4, "1/8": 8 };

/** The project's units for the screens, from the core's `project` answer. An area unit saved
 * apart by an older project is left alone and not used: areas follow the system (R46). An
 * agent's unconfirmed inch fraction waits for a person, as in the core. */
export function projectUnits(project: ProjectInfo): ProjectUnits {
  const length = shownLength(project.units);
  const system: UnitSystem = length === "ft_in" ? "imperial" : "metric";
  const area: AreaUnit = system === "imperial" ? "ft2" : "m2";
  const fraction = project.properties?.["arc.project.inch_fraction"];
  const chosen =
    fraction === undefined || fraction.given.proposed === true ? undefined : fraction.value;
  return {
    system,
    length,
    choice: {
      length,
      area,
      plot_area: area,
      inch_fraction: (typeof chosen === "string" ? FRACTIONS[chosen] : undefined) ?? 8,
      grouping: project.number_format.grouping,
    },
  };
}

/** The open project's units, or null outside a project or before its first snapshot. The same
 * object until the project changes, so that an effect may depend on it. */
export function useUnits(): ProjectUnits | null {
  const project = useSnapshot()?.project;
  return useMemo(() => (project === undefined ? null : projectUnits(project)), [project]);
}

/** How the screens write a length, an area and the plot's area: in metres as they always were,
 * and in a project in feet by the core's own words. */
export function useMeasure(): Measure {
  const units = useUnits();
  if (units?.system !== "imperial") return METRIC;
  return {
    area: (v) => formatQuantity(v, "area", units),
    plotArea: (v) => formatQuantity(v, "plot_area", units),
    length: (v) => formatQuantity(v, "length", units),
  };
}

export interface Measure {
  area: (squareMetres: number) => string;
  plotArea: (squareMetres: number) => string;
  length: (metres: number, unit?: LengthDisplay) => string;
}

export const METRIC: Measure = { area: formatArea, plotArea: formatArea, length: formatLength };

let core: Core | null = null;

/** Loads the core in this thread for the units function. In the browser the WebAssembly file
 * is fetched from the server; a test passes its bytes. */
export async function loadUnits(bytes?: BufferSource): Promise<void> {
  core = await loadCore(bytes);
}

function loaded(): Core {
  if (core === null) throw new Error("The units function is used before loadUnits.");
  return core;
}

/** A length (metres), an area or the plot area (square metres) as text in the project's units,
 * by the core: 12′-6 1/2″, 600.00 ft², 6.10 m. `context` is `drawing` (labels and drawings) or
 * `field` (a field being edited). A value the core cannot show (not a number) answers in the
 * core's own words, "This value cannot be shown."; any other refusal, such as a request the
 * screen got wrong, throws `CoreRefusal`. */
export function formatQuantity(
  value: number,
  quantity: Quantity,
  units: ProjectUnits,
  context: Context = "drawing",
): string {
  const text = loaded().formatQuantity(value, quantity, JSON.stringify(units.choice), context);
  const answer = JSON.parse(text) as Answer<string>;
  if ("ok" in answer) return answer.ok;
  if (answer.error.module === "core.units.not_a_number") return answer.error.message;
  throw new CoreRefusal(answer.error.code, answer.error.message);
}

/** The core's own sentences as this project shows them: their lengths and areas, written by the
 * core in metres, in feet in a project in feet (D-182). A metric project keeps the core's words. */
export function useInUnits(): (sentence: string) => string {
  const units = useUnits();
  return useCallback(
    (sentence) => {
      if (units?.system !== "imperial") return sentence;
      const text = loaded().inUnits(sentence, JSON.stringify(units.choice));
      const answer = JSON.parse(text) as Answer<string>;
      if ("error" in answer) throw new CoreRefusal(answer.error.code, answer.error.message);
      return answer.ok;
    },
    [units],
  );
}

/** A reader of typed lengths in the project's units; not a number for what does not read. */
export function readLength(units: ProjectUnits): (text: string) => number {
  return (text) => {
    try {
      return parseQuantity(text, "length", units);
    } catch (e) {
      if (e instanceof CoreRefusal) return NaN;
      throw e;
    }
  };
}

/** Text typed in a field, read by the core in the project's units: metres or square metres.
 * Throws `CoreRefusal` with the core's words for text that does not read. */
export function parseQuantity(text: string, quantity: Quantity, units: ProjectUnits): number {
  const answer = JSON.parse(
    loaded().parseQuantity(text, quantity, JSON.stringify(units.choice)),
  ) as Answer<QuantityAnswer>;
  if ("error" in answer) throw new CoreRefusal(answer.error.code, answer.error.message);
  return answer.ok.value;
}
