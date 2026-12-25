/**
 * B0.21 (R1, R2, R9): whether the plan is annotated, what is shown and how large, as each
 * signed-in person chose it on this browser. Off until a person switches it on.
 */
import { create } from "zustand";
import type { PlanLabelsShown, SheetTextShown } from "../state/generated/core-api.js";

export type TextSize = "small" | "normal" | "large";

/** What a person chose: `S` names what can be shown. */
export interface Choice<S> {
  on: boolean;
  size: TextSize;
  shown: S;
}
export type AnnotationChoice = Choice<PlanLabelsShown>;

export const FIRST: AnnotationChoice = {
  on: false,
  size: "normal",
  shown: {
    names: true,
    areas: true,
    heights: false,
    sides: true,
    plot: true,
    envelope: false,
    setbacks: true,
    ratios: true,
  },
};

/** The text of the drawing on the new screen (B0.24 R26): on at first, 2.5 mm on the sheet. */
export const SHEET_FIRST: Choice<SheetTextShown> = {
  on: true,
  size: "small",
  shown: {
    names: true,
    sizes: true,
    areas: false,
    heights: false,
    sides: true,
    plot: true,
    setbacks: true,
    envelope: false,
    ratios: false,
  },
};

/** The height of capitals on the sheet, mm (B0.24 R26). */
export const SHEET_MM: Record<TextSize, number> = { small: 2.5, normal: 3.5, large: 5 };

const SIZES: readonly unknown[] = ["small", "normal", "large"];

/** A person's choice as kept: anything missing or damaged is as at first. */
function readKept<S extends object>(text: string | null, first: Choice<S>): Choice<S> {
  let kept: { on?: unknown; size?: unknown; shown?: Record<string, unknown> } | null;
  try {
    kept = JSON.parse(text ?? "null") as typeof kept;
  } catch {
    kept = null;
  }
  if (typeof kept !== "object" || kept === null) return first;
  const shown = kept.shown ?? {};
  return {
    on: typeof kept.on === "boolean" ? kept.on : first.on,
    size: SIZES.includes(kept.size) ? (kept.size as TextSize) : first.size,
    shown: Object.fromEntries(
      Object.entries(first.shown).map(([key, was]) => {
        const v = shown[key];
        return [key, typeof v === "boolean" ? v : (was as boolean)];
      }),
    ) as S,
  };
}

export const readChoice = (text: string | null) => readKept(text, FIRST);
export const readSheetChoice = (text: string | null) => readKept(text, SHEET_FIRST);

interface Kept<S> extends Choice<S> {
  person: string | null;
  /** Reads the choice of the person now signed in. */
  signedIn: (person: string) => void;
  choose: (change: Partial<Choice<S>>) => void;
}

/** A choice kept for each person on this browser. */
function choiceStore<S extends object>(name: string, first: Choice<S>) {
  const keyOf = (person: string) => `arcazar.${name}.${person}`;
  return create<Kept<S>>((set, get) => ({
    ...first,
    person: null,
    signedIn: (person) => {
      if (get().person === person) return;
      let kept: string | null = null;
      try {
        kept = localStorage.getItem(keyOf(person));
      } catch {
        // Without storage the choice lasts as long as the page.
      }
      set({ person, ...readKept(kept, first) });
    },
    choose: (change) => {
      set(change);
      const { person, on, size, shown } = get();
      if (person === null) return;
      try {
        localStorage.setItem(keyOf(person), JSON.stringify({ on, size, shown }));
      } catch {
        // As above.
      }
    },
  }));
}

export const useAnnotations = choiceStore("annotations", FIRST);
export const useSheetChoice = choiceStore("labels", SHEET_FIRST);
