/**
 * B0.12 module F (R17, R19): the commands of the Room, Promote to Room and Grid tools. Each tool
 * makes one command. A room's edges go where the core's `planning.snap` puts them; typed bays
 * are read by the core in the project's units, as the field shows them (B0.18 R11).
 */
import { planted } from "../panels/PanelBoundary.js";
import type {
  Axis2,
  ChildInfo,
  DragHandle,
  GridStart,
  Inside,
  RoomEdge,
  RawCommand,
  SnapMoveAnswer,
  Snapped,
} from "../state/generated/core-api.js";
import type { StoreApi } from "zustand";
import { afterHold, type ShellState } from "../shell/store.js";
import type { ModelTools } from "../state/modelContext.js";
import { formatQuantity, parseQuantity, type ProjectUnits } from "../state/units.js";
import type { Vertex } from "./rooms.js";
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
  if (levels.length === 0) return "add a level to an element first";
  if (!levels.some((l) => l.id === choice.level)) return "choose a level";
  if (!types.some((t) => t.type === choice.type)) return "choose a room type";
  return null;
}

/** One edge of a room, where the core snaps it on the level's grid: on the wall face on the
 * room's side, or onto another room's edge that runs beside it (`room`, B0.18 T22 fault F14);
 * as drawn without a grid. */
async function snap(
  tools: ModelTools,
  level: string,
  axis: Axis2,
  at: number,
  room: RoomEdge,
): Promise<number> {
  const block = usePlanning.getState().levels.find((l) => l.id === level)?.block;
  if (block === undefined) return at;
  // The core is asked, not the screen's list, which is read again a moment after a grid lands.
  const children = await tools.query<ChildInfo[]>("children", { id: block });
  const grid = children.find((c) => c.kind === "grid");
  if (grid === undefined) return at;
  const r = await tools.query<Snapped>("planning.snap", {
    layout: level,
    grid: grid.id,
    axis,
    at,
    room,
  });
  return r.at;
}

/** What a grip of a room is to the core: the room, `corner<i>` or `side<i>`. */
function dragHandle(handle: string): DragHandle {
  if (handle.startsWith("corner")) return { corner: Number(handle.slice("corner".length)) };
  if (handle.startsWith("side")) return { side: Number(handle.slice("side".length)) };
  return "move";
}

/**
 * Where a room dragged with Select lands (B0.12 R7, B0.18 T22): the core's
 * `planning.snap_move` is given the outline as dropped and the grip held, the room itself left
 * out, and answers the outline, its moved edges snapped as the Room tool snaps an edge. A test
 * may plant a failure of the query (`core.planning.snap_move`) or a slow answer
 * (`web.planning.snap_slow`, 1.5 s).
 */
export async function snappedDrag(
  tools: ModelTools,
  room: string,
  level: string,
  outline: Vertex[],
  handle: string,
): Promise<Vertex[]> {
  if (planted("core.planning.snap_move"))
    throw new Error("core.planning.snap_failed: a fault planted by a test.");
  if (planted("web.planning.snap_slow"))
    await new Promise((done) => {
      setTimeout(done, 1500);
    });
  const r = await tools.query<SnapMoveAnswer>("planning.snap_move", {
    level,
    outline,
    handle: dragHandle(handle),
    exclude: room,
  });
  return r.outline;
}

const failure = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Why undo and redo wait while a dragged room's place is asked of the core. */
export const PLACING = "the room is still being placed";

/** How long a dragged room waits for the core's answer before it lands as dropped, ms. */
export const SNAP_WAIT_MS = 5000;

let drags = 0;

/**
 * Lands a room dragged with Snap on where the core's `planning.snap_move` puts it. Until the
 * answer comes, undo and redo wait, held in the shell under this drag's own name. When the core
 * refuses, or does not answer within `wait` ms, the room lands as dropped and the words show.
 * When another project was opened meanwhile, the answer is dropped without a word: the hold went
 * with the old project, and the new one is not touched.
 */
export async function placeDragged(
  shell: StoreApi<ShellState>,
  tools: ModelTools,
  d: { room: string; level: string; outline: Vertex[]; handle: string },
  land: (outline: Vertex[]) => void,
  wait = SNAP_WAIT_MS,
): Promise<void> {
  const owner = `web.planning.drag.${String(++drags)}`;
  const project = shell.getState().project;
  shell.getState().hold(owner, PLACING);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, fail) => {
    timer = setTimeout(() => {
      fail(
        new Error(
          `web.planning.snap_timeout: the core did not say within ${String(wait / 1000)} s where the room snaps; it lands as dropped.`,
        ),
      );
    }, wait);
  });
  let placed = d.outline;
  let said: string | null = null;
  try {
    placed = await Promise.race([snappedDrag(tools, d.room, d.level, d.outline, d.handle), late]);
  } catch (err) {
    said = failure(err);
  } finally {
    clearTimeout(timer);
  }
  shell.getState().release(owner);
  if (shell.getState().project !== project) return;
  land(placed);
  if (said !== null) shell.getState().setStatus(said);
}

/** Why undo and redo wait while the place of a grid is asked of the core. */
export const PLACING_GRID = "the grid is still being placed";

/**
 * Sends the change of a click whose command the core helps to work out. Until `make` has it, undo
 * and redo wait and say `why`, and every other change goes after it: an Undo pressed right after
 * a room's second corner was faster than the room, took back the element under it, and the room
 * was lost (backlog 146). A later click waits for the one before it. When another project was
 * opened meanwhile, nothing is sent.
 */
export function sendPlaced<T>(
  shell: StoreApi<ShellState>,
  why: string,
  make: () => Promise<RawCommand>,
  send: (command: RawCommand) => Promise<T>,
  wait = SNAP_WAIT_MS,
): Promise<T | null> {
  const project = shell.getState().project;
  return afterHold(shell, async () => {
    if (shell.getState().project !== project) return null;
    const owner = `web.planning.click.${String(++drags)}`;
    shell.getState().hold(owner, why);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, fail) => {
      timer = setTimeout(() => {
        fail(
          new Error(
            `web.planning.place_timeout: the core did not answer within ${String(wait / 1000)} s; nothing was placed.`,
          ),
        );
      }, wait);
    });
    let command: RawCommand;
    try {
      command = await Promise.race([make(), late]);
    } finally {
      clearTimeout(timer);
      // What waited goes on a moment later, after the change sent here.
      shell.getState().release(owner);
    }
    return shell.getState().project === project ? send(command) : null;
  });
}

/** `space.place`: a rectangle from corner `a` to corner `b` on the chosen level; with the plan's
 * Snap off (`snapOn` false), exactly between the clicked corners. */
export async function roomCommand(
  tools: ModelTools,
  id: string,
  a: Point,
  b: Point,
  snapOn: boolean,
  choice = usePlanning.getState().choice,
): Promise<RawCommand> {
  // The room lies above its lower edge and below its upper edge; each edge runs between the
  // clicked corners.
  const xs: [number, number] = [a[0], b[0]];
  const ys: [number, number] = [a[1], b[1]];
  const edge = (axis: Axis2, at: number, inside: Inside, span: [number, number]) =>
    snapOn ? snap(tools, choice.level, axis, at, { inside, span }) : at;
  const [x0, x1, y0, y1] = await Promise.all([
    edge("across", Math.min(...xs), "higher", ys),
    edge("across", Math.max(...xs), "lower", ys),
    edge("along", Math.min(...ys), "higher", xs),
    edge("along", Math.max(...ys), "lower", xs),
  ]);
  return {
    name: "space.place",
    version: 1,
    args: {
      id,
      level: choice.level,
      type: choice.type,
      name: chosenName(choice),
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
function chosenName(choice = usePlanning.getState().choice): string {
  const { types } = usePlanning.getState();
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
function splitBays(name: string, text: string, units: ProjectUnits): string[] {
  if (!text.includes(";") && /,\d{3}/.test(text))
    throw new Error(
      `${name}: A width has a comma in it: separate the widths with ; (for example 4,200 mm; 4,200 mm).`,
    );
  // Plain numbers may stand with a space between them. A group of exactly three digits may be the
  // end of one number (4 200), and in feet 12 6 may be 12′-6″: such lines are refused as before.
  if (units.system === "metric" && /^\s*\d+(\.\d+)?(\s+(?!\d{3}(\s|$))\d+(\.\d+)?)+\s*$/.test(text))
    return text.trim().split(/\s+/);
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
  const parts = splitBays(name, text, units);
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
 * block's corner or edge when the click is near one (B0.18 R7, R12), growing from there over the
 * block (B0.18 T22, fault F11); the block's grid is changed if it has one. With the plan's Snap
 * off (`snapOn` false) it starts at the click itself, not where the core moved it. The bay fields
 * then show the widths as the core read them. */
export async function gridCommand(
  tools: ModelTools,
  id: string,
  block: string,
  at: Point,
  units: ProjectUnits,
  snapOn: boolean,
  choice = usePlanning.getState().choice,
): Promise<RawCommand> {
  const { grids, choose } = usePlanning.getState();
  const across = bayValues("Bays across", "across", choice, units);
  const along = bayValues("Bays along", "along", choice, units);
  const start = await tools.query<GridStart>("grid.start", { block, at, across, along });
  const origin: Point = snapOn
    ? start.origin
    : [start.origin[0] + (at[0] - start.at[0]), start.origin[1] + (at[1] - start.at[1])];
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
      origin,
      across,
      along,
    },
  };
}

/** Names as a list shows them: one shared by several entries is numbered in the order given,
 * passing over a number that is another entry's own name, as the core's report does. */
export function numbered(names: readonly string[]): string[] {
  const taken = new Set(names);
  const next = new Map<string, number>();
  return names.map((name) => {
    if (names.indexOf(name) === names.lastIndexOf(name)) return name;
    let n = (next.get(name) ?? 0) + 1;
    while (taken.has(`${name} ${String(n)}`)) n++;
    next.set(name, n);
    return `${name} ${String(n)}`;
  });
}
