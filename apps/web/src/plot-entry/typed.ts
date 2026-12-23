/**
 * Plot entry by sides and angles, and by bearings and distances (B0.5 T14, R4 to R6).
 *
 * This module reads the rows the person typed, asks the core for the traverse and for the
 * outline closed as chosen, words the misclosure, and builds `site.set_plot`. The traverse, the
 * misclosure, the closure, the area and the edge lengths are all the core's.
 */
import { formatAngle, formatLength, lengthDisplay } from "../format.js";
import type {
  BearingsRequest,
  CloseAnswer,
  EntryMethod,
  PlotClosing,
  SetPlot,
  SidesAnglesRequest,
  TraverseAnswer,
} from "../state/generated/core-api.js";
import type { Measure } from "../state/units.js";
import { CoreError, type PlotCore } from "./plot-core.js";

export type TypedMethod = Extract<EntryMethod, "sides_angles" | "bearings">;

/** One typed side: its length, and the interior angle at its end or its bearing. */
export interface TypedRow {
  length: string;
  angle: string;
}

export interface TypedInput {
  method: TypedMethod;
  /** Start point, metres east and north of the pin, as typed. */
  start: [string, string];
  /** Sides and angles only: the bearing of the first side, degrees, as typed. */
  firstBearing: string;
  rows: TypedRow[];
}

/** Reads a length typed in a project in feet, by the core; not a number for what does not read. */
export type ReadLength = (text: string) => number;

export type Problem = { problem: string };

type Request = { request: SidesAnglesRequest | BearingsRequest };

/** What the angle column holds, by method. */
export const ANGLE_NAME: Record<TypedMethod, string> = {
  sides_angles: "interior angle",
  bearings: "bearing",
};

const number = (text: string) => {
  const t = text.trim();
  return t === "" ? NaN : Number(t);
};

/** The core's request for the typed rows, or what is missing. */
export function readTyped(input: TypedInput, feet: ReadLength | null = null): Request | Problem {
  const read = feet ?? number;
  const unit = feet === null ? "metres" : "feet and inches";
  if (input.rows.length < 3) return { problem: "Type at least three sides." };
  const lengths: number[] = [];
  const angles: number[] = [];
  for (const [i, row] of input.rows.entries()) {
    const side = `Side ${String(i + 1)}`;
    const length = read(row.length);
    if (!Number.isFinite(length)) return { problem: `${side}: type its length in ${unit}.` };
    const angle = number(row.angle);
    if (!Number.isFinite(angle)) {
      return { problem: `${side}: type its ${ANGLE_NAME[input.method]} in degrees.` };
    }
    lengths.push(length);
    angles.push(angle);
  }
  const start: [number, number] = [read(input.start[0]), read(input.start[1])];
  if (!start.every(Number.isFinite)) {
    return { problem: `Type the start point in ${unit} east and north of the pin.` };
  }
  if (input.method === "bearings") {
    return { request: { start, bearings_deg: angles, distances: lengths } };
  }
  const first = number(input.firstBearing);
  if (!Number.isFinite(first)) return { problem: "Type the bearing of the first side in degrees." };
  return {
    request: { start, first_bearing_deg: first, sides: lengths, interior_angles_deg: angles },
  };
}

/** The core's traverse, and the outline closed as chosen. */
export interface TypedPreview {
  traverse: TraverseAnswer;
  closed: CloseAnswer;
}

/** Asks the core for the traverse and its closure; an error from the core becomes a problem. */
export async function previewTyped(
  core: PlotCore,
  input: TypedInput,
  closing: PlotClosing,
  feet: ReadLength | null = null,
): Promise<TypedPreview | Problem> {
  const read = readTyped(input, feet);
  if ("problem" in read) return read;
  try {
    const traverse =
      "bearings_deg" in read.request
        ? await core.traverseBearings(read.request)
        : await core.traverseSidesAngles(read.request);
    const closed = await core.closeTraverse({ points: traverse.points, closing });
    return { traverse, closed };
  } catch (e) {
    if (e instanceof CoreError) return { problem: e.message };
    throw e;
  }
}

/** The misclosure in plain words, as the core measured it. Never corrected silently. */
export function misclosureWords(
  t: TraverseAnswer,
  write: Measure["length"] = formatLength,
): string {
  const m = t.misclosure;
  const unit = lengthDisplay(m.length);
  const len = (v: number) => write(Math.abs(v), unit);
  // A part that shows as zero gets the plain direction, never "0.000 m west".
  const way = (v: number, plus: string, minus: string) =>
    v < 0 && /[1-9]/.test(len(v)) ? minus : plus;
  let words =
    `The last side ends ${len(m.length)} from the start point: ` +
    `${len(m.dx)} ${way(m.dx, "east", "west")} and ${len(m.dy)} ${way(m.dy, "north", "south")} of it.`;
  const a = t.angular_misclosure_deg;
  if (a !== undefined && a !== null) {
    words += ` The angles add up to ${formatAngle(Math.abs(a))} ${a < 0 ? "less" : "more"} than a closed shape needs.`;
  }
  return words;
}

/**
 * `site.set_plot` for a typed plot: the outline as closed by the core, every edge a side until
 * edge roles arrive (B0.6), and the entry record with the misclosure and the choice made.
 */
export function typedPlotCommand(
  method: TypedMethod,
  preview: TypedPreview,
  closing: PlotClosing,
): SetPlot {
  return {
    outline: preview.closed.outline,
    edges: preview.closed.outline.map(() => ({ role: "side" })),
    entry: { method, misclosure: preview.closed.misclosure.length, closing },
  };
}
