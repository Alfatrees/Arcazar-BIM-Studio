/**
 * B0.9 `web.issues`: what the badge, the message and the panel share: the list as last read, the
 * view and the issue chosen, and whether the person wants a message for a new issue.
 */
import { create } from "zustand";
import type { Issue, IssueList } from "../state/server.js";
import { newest } from "./words.js";

export type IssuesView = "issues" | "ready" | "repairs";

/** The states in which an issue still asks for something. */
const OPEN: readonly Issue["state"][] = [
  "open",
  "reopened",
  "fixing",
  "proposed",
  "partly fixed",
  "not fixed",
];
export const isOpen = (issue: Issue) => OPEN.includes(issue.state);

const beganAt = (list: IssueList | null) => list?.audit.last?.began_at ?? null;

const MESSAGES = "arcazar.issues.messages";

/** On until the person switches it off. */
function wanted(): boolean {
  try {
    return localStorage.getItem(MESSAGES) !== "off";
  } catch {
    return true;
  }
}

interface IssuesState {
  list: IssueList | null;
  /** Why the issues cannot be shown, in the server's words. */
  fault: string | null;
  view: IssuesView;
  chosen: string | null;
  /** A row was pressed, and its issue has not taken the keyboard yet. */
  pressed: boolean;
  /** Whether a row was pressed just now; it is answered once. */
  takePressed: () => boolean;
  /** An audit was asked for: when the last one began before that, until the next one begins. */
  awaited: { before: string | null } | null;
  lookNow: () => void;
  /** Only the issues of this agent run are shown. */
  run: string | null;
  messages: boolean;
  /** Counts what should be read again at once: after an act of the person. */
  asked: number;
  took: (list: IssueList) => void;
  failed: (why: string) => void;
  show: (view: IssuesView) => void;
  choose: (issue: string | null) => void;
  ofRun: (run: string | null) => void;
  setMessages: (on: boolean) => void;
  readAgain: () => void;
  /** Forgets the project left behind. */
  clear: () => void;
}

const NONE = {
  list: null,
  fault: null,
  view: "issues",
  chosen: null,
  pressed: false,
  awaited: null,
  run: null,
} as const;

export const useIssues = create<IssuesState>()((set, get) => ({
  ...NONE,
  messages: wanted(),
  asked: 0,
  took: (list) => {
    set(({ awaited }) => ({
      list,
      fault: null,
      awaited: awaited !== null && awaited.before === beganAt(list) ? awaited : null,
    }));
  },
  lookNow: () => {
    set((s) => ({ awaited: { before: beganAt(s.list) }, asked: s.asked + 1 }));
  },
  failed: (fault) => {
    set({ fault });
  },
  show: (view) => {
    set({ view });
  },
  choose: (chosen) => {
    set({ chosen, view: "issues", pressed: chosen !== null });
  },
  takePressed: () => {
    const { pressed } = get();
    set({ pressed: false });
    return pressed;
  },
  ofRun: (run) => {
    set({ run, view: "issues", chosen: null });
  },
  setMessages: (on) => {
    try {
      localStorage.setItem(MESSAGES, on ? "on" : "off");
    } catch {
      // The choice then holds for this page only.
    }
    set({ messages: on });
  },
  readAgain: () => {
    set((s) => ({ asked: s.asked + 1 }));
  },
  clear: () => {
    set({ ...NONE });
  },
}));

/** Changes when the issues or their messages do, and when an audit ends: what is read beside the
 * list is read again then, and not at every look. */
export const markOf = (list: IssueList | null): string =>
  list === null ? "" : `${String(newest(list))} ${list.audit.last?.finished_at ?? ""}`;

/** What the badge counts, or null when it shows no count: not read, unavailable or off (R25). */
export function openCount(s: Pick<IssuesState, "list" | "fault">): number | null {
  return s.list === null || s.fault !== null || !s.list.audit.on ? null : s.list.open;
}
