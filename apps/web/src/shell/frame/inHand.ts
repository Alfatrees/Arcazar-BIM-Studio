/** The drawing that the foot, the lists and the settings work on: the window used last, or the only
 * one with a drawing. Null with only the tables of the programme on the screen. */
import { usePlanning } from "../../planning/store.js";
import type { View } from "../../state/generated/core-api.js";
import { useViews, viewIn } from "../../views/store.js";
import { VIEWS, type ViewKind, type WindowKind } from "../store.js";
import { useShell } from "../useShell.js";
import { kindsShown } from "./views.js";

export function useKindInHand(): WindowKind | null {
  const activeView = useShell((s) => s.activeView);
  const kinds = useShell(kindsShown).split(" ") as ViewKind[];
  const chosen = activeView === null ? null : VIEWS[activeView].kind;
  const pick = chosen !== null && kinds.includes(chosen) && chosen !== "programme" ? chosen : null;
  const other = kinds.find((k) => k !== "programme");
  return pick ?? (other || null);
}

export function useInHand(): { kind: WindowKind | null; view: View | undefined } {
  const kind = useKindInHand();
  const drawn = useShell((s) => s.drawn);
  const level = usePlanning((p) => p.choice.level);
  const list = useViews((s) => s.list);
  return { kind, view: kind === null ? undefined : viewIn(kind, list, level, drawn) };
}
