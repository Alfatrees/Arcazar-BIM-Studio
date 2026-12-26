/**
 * B0.27 (R9): what a person has typed in an agent's workspace and not saved. Kept outside the page,
 * so that a look at another agent or at the drawing loses nothing; signing out drops it.
 */
import { create } from "zustand";
import { formatNumber } from "../format.js";
import type { AgentContent, AgentRecord } from "../state/server.js";

/** The content as it is typed: the limits are text, and a rule may not be added yet. */
export interface Typed extends Omit<AgentContent, "steps" | "tokens"> {
  steps: string;
  tokens: string;
  rule: string;
}
export interface Draft {
  /** The version it was written from. */
  base: number;
  typed: Typed;
}

interface Drafts {
  drafts: Record<string, Draft>;
  set: (key: string, draft: Draft | null) => void;
  clear: () => void;
}
export const useAgentDrafts = create<Drafts>((set) => ({
  drafts: {},
  set: (key, draft) => {
    set((s) => {
      const others = Object.fromEntries(Object.entries(s.drafts).filter(([k]) => k !== key));
      return { drafts: draft === null ? others : { ...others, [key]: draft } };
    });
  },
  clear: () => {
    set({ drafts: {} });
  },
}));

export const draftKey = (project: string, agent: string) => `${project}:${agent}`;

export function typedOf(a: AgentRecord): Typed {
  const { name, purpose, method, rules, tools } = a;
  const tokens = a.tokens === null ? "" : formatNumber(a.tokens, 0);
  return { name, purpose, method, rules, tools, steps: String(a.steps), tokens, rule: "" };
}

/** Whether two contents say the same; the order of the tools says nothing. */
export const same = (a: Typed, b: Typed) => {
  const plain = (t: Typed) =>
    JSON.stringify([
      t.name,
      t.purpose,
      t.method,
      t.rules,
      [...t.tools].sort(),
      t.steps.trim(),
      t.tokens.trim(),
      t.rule.trim(),
    ]);
  return plain(a) === plain(b);
};

const whole = (text: string): number | null => {
  const digits = text.replace(/[\s,]/g, "");
  return /^\d{1,12}$/.test(digits) ? Number(digits) : null;
};

/** What is sent, or why it cannot be. The server holds the limits; here only what is no number. */
export function contentOf(t: Typed, builtIn: boolean): Partial<AgentContent> | string {
  const steps = whole(t.steps);
  if (steps === null) return "Write the steps as a whole number.";
  const tokens = t.tokens.trim() === "" ? null : whole(t.tokens);
  if (tokens === null && t.tokens.trim() !== "") return "Write the tokens as a whole number.";
  const rule = t.rule.trim();
  return {
    // The name of a built-in agent, and what it is for, are not for a person to change.
    ...(builtIn ? {} : { name: t.name.trim(), purpose: t.purpose.trim() }),
    method: t.method,
    rules: rule === "" ? t.rules : [...t.rules, rule],
    tools: t.tools,
    steps,
    tokens,
  };
}
