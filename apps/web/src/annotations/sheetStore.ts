/** The core's answer on the text of the drawing (B0.24 point 13), drawn by the plan and in 3D. */
import { create } from "zustand";
import type { SheetText } from "../state/generated/core-api.js";
import type { Typeface } from "./typeface.js";

interface Sheet {
  /** The last answer. It stays until the next one, so that the text does not flicker. */
  answer: SheetText | null;
  /** That of the 3D view, where its settings are not the plan's; else null. */
  three: SheetText | null;
  /** The state of the model it was given for. */
  revision: number;
  face: Typeface | null;
  /** The room being dragged: its label waits until it has landed. */
  moving: string | null;
}

export const useSheet = create<Sheet>(() => ({
  answer: null,
  three: null,
  revision: -1,
  face: null,
  moving: null,
}));

/** Text lower than this on the screen, px, is left out until the person comes closer (R27). */
export const LEAST_PX = 4;
