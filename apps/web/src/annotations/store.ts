/**
 * B0.21 (R1, R2, R9): whether the plan is annotated, what is shown and how large, as each
 * signed-in person chose it on this browser. Off until a person switches it on.
 */
import { create } from "zustand";
import type { PlanLabelsShown } from "../state/generated/core-api.js";

export type TextSize = "small" | "normal" | "large";

export interface AnnotationChoice {
  on: boolean;
  size: TextSize;
  shown: PlanLabelsShown;
}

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

const SIZES: readonly unknown[] = ["small", "normal", "large"];

/** The person's choice as kept: anything missing or damaged is as at first. */
export function readChoice(text: string | null): AnnotationChoice {
  let kept: Partial<AnnotationChoice> | null;
  try {
    kept = JSON.parse(text ?? "null") as Partial<AnnotationChoice> | null;
  } catch {
    kept = null;
  }
  if (typeof kept !== "object" || kept === null) return FIRST;
  const shown: Partial<PlanLabelsShown> = kept.shown ?? {};
  return {
    on: kept.on === true,
    size: SIZES.includes(kept.size) ? (kept.size as TextSize) : FIRST.size,
    shown: Object.fromEntries(
      Object.entries(FIRST.shown).map(([key, first]) => {
        const v = shown[key as keyof PlanLabelsShown];
        return [key, typeof v === "boolean" ? v : first];
      }),
    ) as unknown as PlanLabelsShown,
  };
}

interface Annotations extends AnnotationChoice {
  person: string | null;
  /** Reads the choice of the person now signed in. */
  signedIn: (person: string) => void;
  choose: (change: Partial<AnnotationChoice>) => void;
}

const keyOf = (person: string) => `arcazar.annotations.${person}`;

export const useAnnotations = create<Annotations>((set, get) => ({
  ...FIRST,
  person: null,
  signedIn: (person) => {
    if (get().person === person) return;
    let kept: string | null = null;
    try {
      kept = localStorage.getItem(keyOf(person));
    } catch {
      // Without storage the choice lasts as long as the page.
    }
    set({ person, ...readChoice(kept) });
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
