/**
 * B0.27 (R12): the answers being typed, for one project. Kept outside the project's screen,
 * which closes while an order is read in English; another project, or signing out, drops them.
 */
import { create } from "zustand";

export interface Draft {
  /** The reading chosen; empty for an answer in words, none before a choice. */
  chosen: string | null;
  said: string;
  source: string;
}

interface Drafts {
  project: string | null;
  typed: Record<string, Draft>;
  /** What is typed for a question; none once it is saved. */
  type: (project: string, question: string, typed: Draft | null) => void;
  clear: () => void;
}

export const useDrafts = create<Drafts>((set) => ({
  project: null,
  typed: {},
  type: (project, question, typed) => {
    set((s) => {
      // An answer saved after its project was left takes nothing from the one now open.
      if (typed === null && s.project !== project) return s;
      const before = s.project === project ? Object.entries(s.typed) : [];
      const others = Object.fromEntries(before.filter(([q]) => q !== question));
      return { project, typed: typed === null ? others : { ...others, [question]: typed } };
    });
  },
  clear: () => {
    set({ project: null, typed: {} });
  },
}));

const NONE: Record<string, Draft> = {};

/** The answers being typed in this project, by question. */
export const useTyped = (project: string | undefined): Record<string, Draft> =>
  useDrafts((s) => (s.project === project ? s.typed : NONE));
