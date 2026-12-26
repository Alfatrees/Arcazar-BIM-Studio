/**
 * B0.27 R17: the proposal of the agents that is drawn as a ghost over the model. The chat sets
 * it; the plan and the 3D view draw it. Nothing of it is in the model.
 */
import { create } from "zustand";
import type { ProposalDifference } from "./generated/core-api.js";

export interface ShownProposal {
  run: string;
  task: number;
  title: string;
  /** What the core says of it beside the model as it stands now. */
  difference: ProposalDifference;
  /** Put away by the person: its figures are known and nothing of it is drawn. */
  hidden: boolean;
}

interface ProposalState {
  shown: ShownProposal | null;
  /** What the person chose to see of a run: a task, or none. Not chosen: the first to look at. */
  chosen: { run: string; task: number | null } | null;
  /** Raised by each choice and each look again: what could not be read is then read again. */
  tries: number;
  show: (shown: ShownProposal | null) => void;
  choose: (run: string, task: number | null) => void;
  again: () => void;
}

export const useProposal = create<ProposalState>((set) => ({
  shown: null,
  chosen: null,
  tries: 0,
  show: (shown) => {
    set({ shown });
  },
  choose: (run, task) => {
    set((s) => ({ chosen: { run, task }, tries: s.tries + 1 }));
  },
  again: () => {
    set((s) => ({ tries: s.tries + 1 }));
  },
}));

/** The proposal that is drawn; none when it is put away. */
export const useDrawnProposal = (): ShownProposal | null =>
  useProposal((s) => (s.shown?.hidden === false ? s.shown : null));

/** What a proposal does with an element, as it is written beside its ghost. */
export const CHANGE_WORDS: Record<ProposalDifference["changes"][number]["change"], string> = {
  added: "New",
  changed: "Changed",
  removed: "Goes",
};

/** The most words set beside ghosts: each is placed clear of the others at every move of the view,
 * and more could not be read. The figures beside the ghost say how many changes there are. */
const MOST_WORDS = 24;

/** The changes that get a word: elements and sketches before rooms. */
export function named(shown: ShownProposal): ShownProposal["difference"]["changes"] {
  const { changes } = shown.difference;
  const room = (c: (typeof changes)[number]) => c.element.kind === "space";
  return [...changes.filter((c) => !room(c)), ...changes.filter(room)].slice(0, MOST_WORDS);
}
