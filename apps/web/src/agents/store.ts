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
  /** How many runs came to their end while they were looked at: what they made elsewhere, a report
   * or an issue, is then there to be read. */
  ended: number;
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
  ended: 0,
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
  /** Shows it again (B0.29 R2). Whether the server has it so. */
  again: () => Promise<boolean>;
  /** Keeps the answer with the person on the server (B0.29 R21); given by the application. */
  keep: ((answered: boolean) => Promise<void>) | null;
  /** How often it was changed here: an answer of the server asked for before a change is old. */
  changes: number;
  /** What the server holds. It counts, in every browser; only an answer given here that the server
   * does not have yet is handed to it. */
  heard: (answered: boolean, asked: number) => void;
}

const keyOf = (person: string) => `arcazar.ai-invitation.${person}`;
/** Answered here, and not yet with the server. */
const HERE = "answered";
/** Answered, and the server knows. */
const KEPT = "kept";

/** The invitation to connect an AI, for each person on this browser. */
export const useInvitation = create<Invitation>((set, get) => {
  const hand = () => {
    const { keep, person, changes } = get();
    void keep?.(true).then(
      () => {
        if (get().person !== person || get().changes !== changes) return;
        waits = false;
        write(person, KEPT);
      },
      // Not reached: this browser still knows, and tells the server with the next look.
      () => undefined,
    );
  };
  return {
    person: null,
    answered: false,
    keep: null,
    changes: 0,
    signedIn: (person) => {
      if (get().person === person) return;
      set((s) => ({ person, answered: typeof read(person) === "string", changes: s.changes + 1 }));
    },
    answer: () => {
      set((s) => ({ answered: true, changes: s.changes + 1 }));
      waits = true;
      write(get().person, HERE);
      hand();
    },
    again: async () => {
      const { keep, person } = get();
      try {
        await keep?.(false);
      } catch {
        return false;
      }
      if (get().person !== person) return true;
      set((s) => ({ answered: false, changes: s.changes + 1 }));
      write(person, null);
      return true;
    },
    heard: (answered, asked) => {
      const { person, changes } = get();
      if (asked !== changes) return;
      const mark = read(person);
      if (!answered && (mark === undefined ? waits : mark === HERE)) {
        hand();
        return;
      }
      write(person, answered ? KEPT : null);
      set({ answered });
    },
  };
});

/** Whether an answer given here is not with the server yet, where the browser keeps nothing. */
let waits = false;

/** The mark of the person; undefined where the browser keeps nothing. */
function read(person: string | null): string | null | undefined {
  if (person === null) return null;
  try {
    return localStorage.getItem(keyOf(person));
  } catch {
    return undefined;
  }
}
function write(person: string | null, mark: string | null) {
  if (person === null) return;
  try {
    if (mark === null) localStorage.removeItem(keyOf(person));
    else localStorage.setItem(keyOf(person), mark);
  } catch {
    // Without storage the answer lasts as long as the page.
  }
}
