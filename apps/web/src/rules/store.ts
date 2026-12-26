/**
 * B0.6 module J: the project's rules as the core answered them after the last change: the
 * attached sheet and the site facts, the rule results, and why there are none. Read by the
 * Rules panel, the envelope layers and the figures card; filled by `RulesData` only.
 */
import { create } from "zustand";
import type {
  RuleAnswer,
  Plot,
  PlotSides,
  RuleResults,
  Rules,
  SiteCheck,
} from "../state/generated/core-api.js";

/** Why the core gave no results: nothing to show yet, or a fault to show with its words. */
export interface NoResults {
  /** The core's code, such as `core.rules.no_sheet` or `core.rules.plot_invalid`. */
  code: string;
  message: string;
  /** Nothing is wrong: no sheet is attached, or the plot is not drawn yet. */
  quiet: boolean;
}

export interface RulesState {
  rules: Rules;
  /** The plot, for its edges' roles and road widths; none until it is drawn. */
  plot: Plot | null;
  /** The plot's sides by letter, with their roles (B0.27). */
  sides: PlotSides | null;
  results: RuleResults | null;
  none: NoResults | null;
  /** Every answer a person gave to an open question, in the order given (B0.27 R12). */
  answers: RuleAnswer[];
  /** The core's check of a block while it is dragged (R13), until the drag ends. */
  live: SiteCheck | null;
  /** The panel lists the plot's edges, so the plan shows their numbers (B0.22). */
  edgesListed: boolean;
  listEdges: (listed: boolean) => void;
  show: (found: {
    rules: Rules;
    plot: Plot | null;
    sides: PlotSides | null;
    results: RuleResults | null;
    none: NoResults | null;
    answers?: RuleAnswer[];
  }) => void;
  showLive: (check: SiteCheck | null) => void;
  /** Forgets everything: the project is left. */
  clear: () => void;
}

export const useRules = create<RulesState>((set) => ({
  rules: {},
  plot: null,
  sides: null,
  results: null,
  none: null,
  answers: [],
  live: null,
  edgesListed: false,
  listEdges: (edgesListed) => {
    set({ edgesListed });
  },
  show: (found) => {
    set({ answers: [], ...found, live: null });
  },
  showLive: (live) => {
    set({ live });
  },
  clear: () => {
    set({ rules: {}, plot: null, sides: null, results: null, none: null, answers: [], live: null });
  },
}));

/** The results as shown: during a drag, with the core's check of where the drag puts the block. */
export function useShownResults(): RuleResults | null {
  const results = useRules((s) => s.results);
  const live = useRules((s) => s.live);
  if (results === null || live === null) return results;
  return { ...results, check: live };
}
