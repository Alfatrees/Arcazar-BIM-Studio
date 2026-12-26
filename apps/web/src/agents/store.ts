/**
 * B0.7 module D: what the Arcazar AI panel shows, kept while the panel is closed and opened
 * again. Another control may put words in its box ("Change with AI").
 */
import { create } from "zustand";

/** `earlier` and `connect` are views of the new screen's chat only. */
export type AiTab = "work" | "team" | "log" | "earlier" | "connect";

interface AiState {
  tab: AiTab;
  /** The words in the box. */
  ask: string;
  /** Whose words they are, and of which project: they outlive a visit to the settings only. */
  askOf: string | null;
  /** The ready job that is open, and the brief in it: kept while the state of the AI changes. */
  job: "massing" | "brief" | null;
  brief: string;
  /** The run being looked at; none: the box alone. */
  run: string | null;
  /** Where the comparison of options is drawn: the docks give it. */
  place: HTMLElement | null;
  setPlace: (place: HTMLElement | null) => void;
  setTab: (tab: AiTab) => void;
  setAsk: (ask: string) => void;
  setRun: (run: string | null) => void;
  opened: (personAndProject: string) => void;
  clear: () => void;
}

export const useAi = create<AiState>((set) => ({
  tab: "work",
  ask: "",
  askOf: null,
  job: null,
  brief: "",
  run: null,
  place: null,
  setPlace: (place) => {
    set({ place });
  },
  setTab: (tab) => {
    set({ tab });
  },
  setAsk: (ask) => {
    set({ ask, tab: "work" });
  },
  setRun: (run) => {
    set({ run });
  },
  opened: (askOf) => {
    set((s) => (s.askOf === askOf ? {} : { askOf, ask: "", job: null, brief: "" }));
  },
  clear: () => {
    set({ tab: "work", run: null });
  },
}));

interface Invitation {
  person: string | null;
  /** Answered once, with Connect or Not now, it does not come back (B0.24 R38). */
  answered: boolean;
  signedIn: (person: string) => void;
  answer: () => void;
}

const keyOf = (person: string) => `arcazar.ai-invitation.${person}`;

/** The invitation to connect an AI, for each person on this browser. */
export const useInvitation = create<Invitation>((set, get) => ({
  person: null,
  answered: false,
  signedIn: (person) => {
    if (get().person === person) return;
    let answered = false;
    try {
      answered = localStorage.getItem(keyOf(person)) === "answered";
    } catch {
      // Without storage the answer lasts as long as the page.
    }
    set({ person, answered });
  },
  answer: () => {
    set({ answered: true });
    const { person } = get();
    if (person === null) return;
    try {
      localStorage.setItem(keyOf(person), "answered");
    } catch {
      // As above.
    }
  },
}));
