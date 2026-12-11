/**
 * B0.12 module F (R17): what the planning view shows, as the core answered it after the last
 * change of the model, and where the plan was last asked to centre. Read by the plan's layer,
 * the tool options and the checks panel; filled by `PlanningData` only.
 */
import { create } from "zustand";
import type { Conflict, Finding, GridAnswer, SpaceInfo } from "../state/generated/core-api.js";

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

/** What the Room, Promote to Room and Grid tools are set to; empty until chosen. */
export interface ToolChoice {
  level: string;
  type: string;
  across: string;
  along: string;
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

/** The rooms of the plan of the ground: on each block, those of its lowest level. */
export function groundRooms(p: Pick<Planning, "levels" | "spaces">): SpaceRow[] {
  const lowest = new Set(
    p.levels
      .filter((l) => !p.levels.some((m) => m.block === l.block && m.elevation < l.elevation))
      .map((l) => l.id),
  );
  return p.spaces.filter((s) => s.level != null && lowest.has(s.level));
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
  choice: { level: "", type: "", across: "", along: "" },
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
