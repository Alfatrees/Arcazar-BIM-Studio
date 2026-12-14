/**
 * B0.12 module F (R17, R19): the commands of the Room, Promote to Room and Grid tools. Each tool
 * makes one command. A room's edges go where the core's `planning.snap` puts them; typed bays
 * are read by the core in the project's units, as the field shows them (B0.18 R11).
 */
import type { Axis2, GridStart, RawCommand, Snapped } from "../state/generated/core-api.js";
import type { ModelTools } from "../state/modelContext.js";
import { formatQuantity, parseQuantity, type ProjectUnits } from "../state/units.js";
import { movedCorners, type Vertex } from "./rooms.js";
import { usePlanning, type ToolChoice } from "./store.js";

type Point = [number, number];

/** The tools of this module, by the registry control that arms each. */
export const PLANNING_TOOLS = {
  "architecture.build.rooms-and-areas": "room",
  "architecture.datum.grid": "grid",
  "concept.promote-to.room": "promote-room",
} as const;
export type PlanningTool = (typeof PLANNING_TOOLS)[keyof typeof PLANNING_TOOLS];

export function planningToolOf(control: string | null): PlanningTool | null {
  if (control === null || !(control in PLANNING_TOOLS)) return null;
  return PLANNING_TOOLS[control as keyof typeof PLANNING_TOOLS];
}

/** What the tool needs that the person has not chosen yet, in words; null when ready. */
export function missing(tool: PlanningTool): string | null {
  const { choice, levels, types } = usePlanning.getState();
  if (tool === "grid") return null;
  if (levels.length === 0) return "add a level to a block first";
  if (!levels.some((l) => l.id === choice.level)) return "choose a level";
  if (!types.some((t) => t.type === choice.type)) return "choose a room type";
  return null;
}

/** The grid of the block a level stands on, if it has one. */
function gridOf(level: string): string | undefined {
  const { levels, grids } = usePlanning.getState();
  const block = levels.find((l) => l.id === level)?.block;
  return grids.find((g) => g.block === block)?.id;
}

/** One edge of a room, where the core snaps it on the level's grid; as drawn without a grid. */
async function snap(tools: ModelTools, level: string, axis: Axis2, at: number): Promise<number> {
  const grid = gridOf(level);
  if (grid === undefined) return at;
  const r = await tools.query<Snapped>("planning.snap", {
    layout: level,
    grid,
    axis,
    at,
  });
  return r.at;
}

/** Within this, metres, an edge is on the place the core snapped it to (rounding only). */
const SAME = 1e-9;

/**
 * A room's outline as dragged with Select, its moved corners snapped as the Room tool snaps an
 * edge (B0.12 R7, B0.18 T22): the core's `planning.snap` answers each moved edge, the room itself
 * left out. The moved corners travel together along each axis, by the travel the core offered
 * that puts the most moved edges on a place it snaps to (the nearer travel when as many), so a
 * moved room keeps its size; with no offer within the snapping distance they stay as dropped.
 */
export async function snappedDrag(
  tools: ModelTools,
  room: string,
  level: string,
  outline: Vertex[],
  handle: string,
): Promise<Vertex[]> {
  const grid = gridOf(level);
  if (grid === undefined) return outline;
  const ask = (axis: Axis2, at: number) =>
    tools.query<Snapped>("planning.snap", { layout: level, grid, axis, at, exclude: room });
  const moved = movedCorners(outline, handle);
  const out = outline.map((v): Vertex => [...v]);
  for (const [k, axis] of [
    [0, "across"],
    [1, "along"],
  ] as const) {
    const corners = moved[axis];
    const edges = [...new Set(corners.map((i) => outline[i]?.[k] ?? 0))];
    const offers = await Promise.all(edges.map((at) => ask(axis, at)));
    const travels = [...new Set(offers.flatMap((a, i) => (a.to ? [a.at - (edges[i] ?? 0)] : [])))];
    let best: { by: number; hits: number } | null = null;
    for (const by of travels) {
      const landed = await Promise.all(edges.map((at) => ask(axis, at + by)));
      const hits = landed.filter(
        (a, i) => a.to && Math.abs(a.at - (edges[i] ?? 0) - by) < SAME,
      ).length;
      if (
        best === null ||
        hits > best.hits ||
        (hits === best.hits && Math.abs(by) < Math.abs(best.by))
      )
        best = { by, hits };
    }
    if (best !== null) for (const i of corners) if (out[i]) out[i][k] += best.by;
  }
  return out;
}

/** `space.place`: a rectangle from corner `a` to corner `b` on the chosen level. */
export async function roomCommand(
  tools: ModelTools,
  id: string,
  a: Point,
  b: Point,
): Promise<RawCommand> {
  const { choice } = usePlanning.getState();
  const [x0, x1] = await Promise.all(
    [Math.min(a[0], b[0]), Math.max(a[0], b[0])].map((x) => snap(tools, choice.level, "across", x)),
  );
  const [y0, y1] = await Promise.all(
    [Math.min(a[1], b[1]), Math.max(a[1], b[1])].map((y) => snap(tools, choice.level, "along", y)),
  );
  return {
    name: "space.place",
    version: 1,
    args: {
      id,
      level: choice.level,
      type: choice.type,
      name: chosenName(),
      outline: [
        [x0, y0, 0],
        [x1, y0, 0],
        [x1, y1, 0],
        [x0, y1, 0],
      ],
    },
  };
}

/** The name a room of the chosen type is given: its type's label. */
function chosenName(): string {
  const { choice, types } = usePlanning.getState();
  return types.find((t) => t.type === choice.type)?.label ?? choice.type;
}

/** `space.place`: a room of any outline, by its corners as clicked, on the chosen level; drawn
 * by hand, it needs no programme row (B0.18 R48). */
export function outlineRoomCommand(id: string, corners: Point[]): RawCommand {
  const { choice } = usePlanning.getState();
  return {
    name: "space.place",
    version: 1,
    args: {
      id,
      level: choice.level,
      type: choice.type,
      name: chosenName(),
      outline: corners.map(([x, y]) => [x, y, 0]),
    },
  };
}

/** `sketch.promote` to a room on the chosen level, of the chosen type. */
export function promoteRoom(id: string): RawCommand {
  const { choice } = usePlanning.getState();
  return {
    name: "sketch.promote",
    version: 1,
    args: { id, kind: "room", level: choice.level, type: choice.type },
  };
}

/** Bay widths as a list in the field: "4.2, 4.2, 3.6". When a width itself is written with a
 * comma (6,096 mm), the list is written with semicolons, and a list with a semicolon is read
 * by semicolons. A list without one, where a comma is followed by three digits (4,200), is
 * refused: it is never split into 4 and 200. */
function splitBays(name: string, text: string): string[] {
  if (!text.includes(";") && /,\d{3}/.test(text))
    throw new Error(
      `${name}: A width has a comma in it: separate the widths with ; (for example 4,200 mm; 4,200 mm).`,
    );
  return text
    .split(text.includes(";") ? ";" : ",")
    .map((t) => t.trim())
    .filter((t) => t !== "");
}

/** Bay widths (metres) written in the project's units, as a field shows them. */
export function showBays(values: number[], units: ProjectUnits): string {
  const shown = values.map((v) => formatQuantity(v, "length", units, "field"));
  return shown.join(shown.some((t) => t.includes(",")) ? "; " : ", ");
}

/** An example of a bay list, the widths 4.2, 4.2 and 3.6 m in the project's units. */
export function exampleBays(units: ProjectUnits): string {
  return showBays([4.2, 4.2, 3.6], units);
}

/** Bays typed in a field, each read by the core in the project's units: metres. A width that
 * does not read throws the core's words, after the field's name. */
export function readBays(name: string, text: string, units: ProjectUnits): number[] {
  const parts = splitBays(name, text);
  if (parts.length === 0)
    throw new Error(`${name}: type the bay widths, such as ${exampleBays(units)}.`);
  return parts.map((t) => {
    try {
      return parseQuantity(t, "length", units);
    } catch (e) {
      throw new Error(`${name}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
    }
  });
}

const sameUnits = (a: ProjectUnits, b: ProjectUnits) =>
  JSON.stringify(a.choice) === JSON.stringify(b.choice);

/** The widths a bay list stands for, metres: those kept when the list was last written from
 * them, while the field still shows exactly that; otherwise the text as typed, read now. */
export function bayValues(
  name: string,
  key: "across" | "along",
  choice: ToolChoice,
  units: ProjectUnits,
): number[] {
  const kept = choice.bays[key];
  if (kept !== null && choice[key] === showBays(kept, units)) return kept;
  return readBays(name, choice[key], units);
}

/** The bay lists written in new units, or null when the units have not changed. Each list is
 * written from its widths in metres: those kept, or the text as typed read in the units it was
 * typed in; never by reading back rounded text, so widths do not drift through unit changes. A
 * list that does not read is left as typed: the core's words come when the grid is placed. */
export function rewrittenBays(choice: ToolChoice, units: ProjectUnits): Partial<ToolChoice> | null {
  const was = choice.written;
  if (was === null || sameUnits(was, units)) return null;
  const bays = { ...choice.bays };
  const next: Partial<ToolChoice> = { written: units, bays };
  for (const key of ["across", "along"] as const) {
    let values = bays[key];
    if (values === null && choice[key].trim() !== "") {
      try {
        values = readBays(key, choice[key], was);
      } catch {
        continue;
      }
    }
    if (values === null) continue;
    bays[key] = values;
    next[key] = showBays(values, units);
  }
  return next;
}

/** `grid.set` on a block from the clicked point, where the core's `grid.start` puts it: on the
 * block's corner or edge when the click is near one (B0.18 R7, R12); the block's grid is changed
 * if it has one. The bay fields then show the widths as the core read them. */
export async function gridCommand(
  tools: ModelTools,
  id: string,
  block: string,
  at: Point,
  units: ProjectUnits,
): Promise<RawCommand> {
  const { choice, grids, choose } = usePlanning.getState();
  const across = bayValues("Bays across", "across", choice, units);
  const along = bayValues("Bays along", "along", choice, units);
  const start = await tools.query<GridStart>("grid.start", { block, at });
  choose({
    across: showBays(across, units),
    along: showBays(along, units),
    written: units,
    bays: { across, along },
  });
  return {
    name: "grid.set",
    version: 1,
    args: {
      id: grids.find((g) => g.block === block)?.id ?? id,
      block,
      origin: start.at,
      across,
      along,
    },
  };
}
