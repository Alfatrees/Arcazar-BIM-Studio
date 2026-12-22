/**
 * B0.7 module D: what the Arcazar AI panel shows, kept while the panel is closed and opened
 * again. Another control may put words in its box ("Change with AI").
 */
import { create } from "zustand";

export type AiTab = "work" | "team" | "log";

interface AiState {
  tab: AiTab;
  /** The words in the box. */
  ask: string;
  /** The run being looked at; none: the box alone. */
  run: string | null;
  setTab: (tab: AiTab) => void;
  setAsk: (ask: string) => void;
  setRun: (run: string | null) => void;
  clear: () => void;
}

export const useAi = create<AiState>((set) => ({
  tab: "work",
  ask: "",
  run: null,
  setTab: (tab) => {
    set({ tab });
  },
  setAsk: (ask) => {
    set({ ask, tab: "work" });
  },
  setRun: (run) => {
    set({ run });
  },
  clear: () => {
    set({ tab: "work", ask: "", run: null });
  },
}));
