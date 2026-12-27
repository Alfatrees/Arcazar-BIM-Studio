/** B0.29 section 2, Chat: how a person wants the chat, kept for each person on this browser. */
import { create } from "zustand";

export interface ChatChoice {
  /** The agent that a question goes to first; empty: the supervisor decides. */
  first: string;
  send: "enter" | "ctrl";
  text: "small" | "normal" | "large";
  glass: "clear" | "less" | "solid";
  /** Tell when a run is finished while another page is in front. */
  notify: boolean;
}

export const FIRST_CHAT: ChatChoice = {
  first: "",
  send: "enter",
  text: "normal",
  glass: "clear",
  notify: false,
};
const MAY: { [K in keyof ChatChoice]: (v: unknown) => boolean } = {
  first: (v) => typeof v === "string" && v.length <= 40,
  send: (v) => v === "enter" || v === "ctrl",
  text: (v) => v === "small" || v === "normal" || v === "large",
  glass: (v) => v === "clear" || v === "less" || v === "solid",
  notify: (v) => typeof v === "boolean",
};

/** What was kept; anything missing or damaged is as at first. */
export function readChatChoice(text: string | null): ChatChoice {
  let kept: Partial<Record<keyof ChatChoice, unknown>> | null;
  try {
    kept = JSON.parse(text ?? "null") as typeof kept;
  } catch {
    kept = null;
  }
  if (typeof kept !== "object" || kept === null) return FIRST_CHAT;
  const found = kept;
  return Object.fromEntries(
    (Object.keys(FIRST_CHAT) as (keyof ChatChoice)[]).map((k) => [
      k,
      MAY[k](found[k]) ? found[k] : FIRST_CHAT[k],
    ]),
  ) as unknown as ChatChoice;
}

interface Kept extends ChatChoice {
  person: string | null;
  signedIn: (person: string) => void;
  choose: (change: Partial<ChatChoice>) => void;
}
const keyOf = (person: string) => `arcazar.chat.${person}`;

export const useChatChoice = create<Kept>((set, get) => ({
  ...FIRST_CHAT,
  person: null,
  signedIn: (person) => {
    if (get().person === person) return;
    let kept: string | null = null;
    try {
      kept = localStorage.getItem(keyOf(person));
    } catch {
      // Without storage the choice lasts as long as the page.
    }
    set({ person, ...readChatChoice(kept) });
  },
  choose: (change) => {
    set(change);
    const { person, first, send, text, glass, notify } = get();
    if (person === null) return;
    try {
      localStorage.setItem(keyOf(person), JSON.stringify({ first, send, text, glass, notify }));
    } catch {
      // As above.
    }
  },
}));
