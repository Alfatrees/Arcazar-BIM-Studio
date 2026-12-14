/**
 * B0.12 module F (R17, R19): the commands of the Room, Promote to Room and Grid tools. Each tool
 * makes one command. A room's edges go where the core's `planning.snap` puts them; typed bays
 * are read by the core as the field shows them.
 */
import type {
  Axis2,
  GridStart,
  QuantityAnswer,
  RawCommand,
  Snapped,
} from "../state/generated/core-api.js";
import type { ModelTools } from "../state/modelContext.js";
import { usePlanning } from "./store.js";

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

/** One edge of a room, where the core snaps it on the level's grid; as drawn without a grid. */
async function snap(tools: ModelTools, level: string, axis: Axis2, at: number): Promise<number> {
  const { levels, grids } = usePlanning.getState();
  const block = levels.find((l) => l.id === level)?.block;
  const grid = grids.find((g) => g.block === block);
  if (grid === undefined) return at;
  const r = await tools.query<Snapped>("planning.snap", {
    layout: level,
    grid: grid.id,
    axis,
    at,
  });
  return r.at;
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

/** Bays typed as "4.2, 4.2, 3.6", each read by the core as a length. */
async function bays(tools: ModelTools, name: string, text: string): Promise<number[]> {
  const parts = text
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t !== "");
  if (parts.length === 0) throw new Error(`${name}: type the bay widths, such as 4.2, 4.2, 3.6.`);
  const read = await Promise.all(
    parts.map((t) =>
      tools.call<QuantityAnswer>("readQuantity", { text: t, kind: "length", display_units: "m" }),
    ),
  );
  return read.map((r) => r.value);
}

/** `grid.set` on a block from the clicked point, where the core's `grid.start` puts it: on the
 * block's corner or edge when the click is near one (B0.18 R7, R12); the block's grid is changed
 * if it has one. */
export async function gridCommand(
  tools: ModelTools,
  id: string,
  block: string,
  at: Point,
): Promise<RawCommand> {
  const { choice, grids } = usePlanning.getState();
  const [across, along, start] = await Promise.all([
    bays(tools, "Bays across", choice.across),
    bays(tools, "Bays along", choice.along),
    tools.query<GridStart>("grid.start", { block, at }),
  ]);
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
