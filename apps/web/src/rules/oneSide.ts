/**
 * B0.27 R8: a stored project whose buildable area the rule of 5 degrees changed is told of it
 * once: at the envelope as soon as it is open, and with the reason in Site, where it is put away.
 */
import { create } from "zustand";
import { useShell } from "../shell/useShell.js";
import { useRules } from "./store.js";

const TOLD = "arcazar.one-side-told";

const useTold = create<{ told: string | null }>(() => ({ told: null }));

/** The areas before and now, m², and what puts them away; null when there is nothing to tell. */
export function useOneSide(): { before: number; now: number; understood: () => void } | null {
  const project = useShell((s) => s.project?.id ?? null);
  const results = useRules((s) => s.results);
  const told = useTold((s) => s.told);
  const key = `${TOLD}.${project ?? ""}`;
  const before = results?.area_by_edge ?? null;
  const now = results?.envelope?.area;
  let known = told === key;
  try {
    known ||= localStorage.getItem(key) !== null;
  } catch {
    // Without storage it is told once for each visit.
  }
  if (project === null || before === null || now === undefined || known) return null;
  return {
    before,
    now,
    understood: () => {
      useTold.setState({ told: key });
      try {
        localStorage.setItem(key, "told");
      } catch {
        // As above.
      }
    },
  };
}
