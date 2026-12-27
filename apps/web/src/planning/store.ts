/**
 * B0.12 module F (R17): what the planning view shows, as the core answered it after the last
 * change of the model, and where the plan was last asked to centre. Read by the plan's layer,
 * the tool options and the checks panel; filled by `PlanningData` only.
 */
import { create } from "zustand";
import type { Conflict, Finding, GridAnswer, SpaceInfo } from "../state/generated/core-api.js";
import type { ProjectUnits } from "../state/units.js";

/** A level that rooms can stand on, named as "block, level" for a person to choose. */
export interface LevelRow {
  id: string;
  block: string;
  label: string;
  /** Height of the level's floor above the site's datum, metres. */
  elevation: number;
}
export interface SpaceRow extends SpaceInfo {
  id: string;
}
export interface GridRow extends GridAnswer {
  id: string;
  block: string;
}

/** A space type of the programme, offered by the Room tools. */
export interface TypeRow {
  type: string;
  label: string;
}

/** How the Room tool draws: a rectangle by two corners, or any outline by its corners. */
export type RoomShape = "rectangle" | "outline";

/** What the Room, Promote to Room and Grid tools are set to; empty until chosen. */
export interface ToolChoice {
  level: string;
  type: string;
  shape: RoomShape;
  across: string;
  along: string;
  /** The units the bay lists are written in; null until one is typed. */
  written: ProjectUnits | null;
  /** The widths, metres, each bay list was last written from (a grid placed, the units
   * changed); null while the list is as the person typed it. */
  bays: { across: number[] | null; along: number[] | null };
}

export interface Planning {
  levels: LevelRow[];
  types: TypeRow[];
  spaces: SpaceRow[];
  grids: GridRow[];
  conflicts: Conflict[];
  findings: Finding[];
  /** The core's words when `layout.check` or `planning.conflicts` could not answer. */
  checksFailed: string | null;
  /** The point the plan was last asked to centre on; `n` counts the requests. */
  focus: { at: [number, number]; n: number } | null;
  choice: ToolChoice;
  show: (read: Omit<Planning, "focus" | "show" | "centre" | "choice" | "choose">) => void;
  centre: (at: [number, number]) => void;
  choose: (c: Partial<ToolChoice>) => void;
}

/**
 * The rooms the plan shows (B0.18 R10, R48): on the block of the level chosen in the Level list,
 * the rooms of that level; on every other block, those of its lowest level, as the plan of the
 * ground shows them. On the new screen the core says which (`view.plan`, B0.28): `on`.
 */
export function shownRooms(
  p: Pick<Planning, "levels" | "spaces">,
  chosen: string,
  on: string[] | null = null,
): SpaceRow[] {
  if (on !== null) return p.spaces.filter((s) => on.includes(s.id));
  const pick = p.levels.find((l) => l.id === chosen);
  const shown = new Set(
    p.levels
      .filter((l) =>
        pick !== undefined && l.block === pick.block
          ? l.id === pick.id
          : !p.levels.some((m) => m.block === l.block && m.elevation < l.elevation),
      )
      .map((l) => l.id),
  );
  return p.spaces.filter((s) => s.level != null && shown.has(s.level));
}

/** A block being dragged or turned on the plan, and where its preview puts a point of the site. */
export interface Carry {
  block: string;
  through: (p: [number, number]) => [number, number];
}

/**
 * B0.18 T22, the owner's fault O1: while a block is dragged or turned, its grid and the rooms on
 * its levels are drawn through the block's own preview, locked to it, with the conflict markers
 * on those rooms; the core moves them on release. Rows of other blocks are returned unchanged.
 */
export function carried(
  p: Pick<Planning, "levels" | "spaces" | "grids" | "conflicts">,
  carry: Carry | null,
): Pick<Planning, "spaces" | "grids" | "conflicts"> {
  if (carry === null) return { spaces: p.spaces, grids: p.grids, conflicts: p.conflicts };
  const { block, through } = carry;
  const on = new Set(p.levels.filter((l) => l.block === block).map((l) => l.id));
  const rooms = new Set(
    p.spaces.filter((s) => s.level != null && on.has(s.level)).map((s) => s.id),
  );
  return {
    conflicts: p.conflicts.map((c) => (rooms.has(c.space) ? { ...c, point: through(c.point) } : c)),
    spaces: p.spaces.map((s) =>
      s.level == null || !on.has(s.level) || !s.outline
        ? s
        : {
            ...s,
            outline: s.outline.map(([x, y, z]) => {
              const [u, v] = through([x, y]);
              return [u, v, z];
            }),
          },
    ),
    grids: p.grids.map((g) =>
      g.block !== block
        ? g
        : {
            ...g,
            lines: g.lines.map((l) => ({
              ...l,
              start: through(l.start),
              end: through(l.end),
              bubbles: l.bubbles.map(through),
            })),
          },
    ),
  };
}

export const usePlanning = create<Planning>((set) => ({
  levels: [],
  types: [],
  spaces: [],
  grids: [],
  conflicts: [],
  findings: [],
  checksFailed: null,
  focus: null,
  choice: {
    level: "",
    type: "",
    shape: "rectangle",
    across: "",
    along: "",
    written: null,
    bays: { across: null, along: null },
  },
  show: (read) => {
    set(read);
  },
  centre: (at) => {
    set((s) => ({ focus: { at, n: (s.focus?.n ?? 0) + 1 } }));
  },
  choose: (c) => {
    set((s) => ({ choice: { ...s.choice, ...c } }));
  },
}));
