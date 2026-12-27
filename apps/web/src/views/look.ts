/**
 * B0.28 R9: how a window is drawn. A view uses its own setting where it has one, else the general
 * one that the foot and the Layers panel set for every view without its own. `setLook` changes
 * what is on the screen: the view's own setting if there is one, else the general one.
 */
import { createContext, useContext, useMemo } from "react";
import { useSheetChoice } from "../annotations/store.js";
import { usePlanning } from "../planning/store.js";
import type { LayerChoice } from "../shell/layers.js";
import type { ShellState, VisualStyle, WindowKind } from "../shell/store.js";
import { shellStore, useShell } from "../shell/useShell.js";
import type { View, ViewPlan, ViewSettings } from "../state/generated/core-api.js";
import type { ModelTools } from "../state/modelContext.js";
import { choiceOf } from "./layers.js";
import { keepSettings, useViews, viewIn } from "./store.js";

export interface Look {
  view: View | undefined;
  /** What the view itself says. */
  own: ViewSettings;
  style: VisualStyle;
  labels: boolean;
  grid: boolean;
  layers: LayerChoice;
}

/** The elevation or section of one of the four windows (R7). Outside them, as in the foot, it is
 * the one used last. */
export const WindowKey = createContext<string | null>(null);

/** Which elevation and which section a window shows, by kind. */
export function useDrawn(): ShellState["drawn"] {
  const own = useContext(WindowKey);
  const last = useShell((s) => s.drawn);
  return own === null ? last : { elevation: own, section: own };
}

export function useLook(kind: WindowKind): Look {
  const newScreen = useShell((s) => s.newScreen);
  const drawn = useDrawn();
  const styles = useShell((s) => s.styles);
  const layers = useShell((s) => s.layers);
  const level = usePlanning((p) => p.choice.level);
  const list = useViews((s) => s.list);
  const labels = useSheetChoice((s) => s.on);
  // The present screen has one look for every plan.
  const view = newScreen ? viewIn(kind, list, level, drawn) : undefined;
  const own = view?.settings ?? {};
  return {
    view,
    own,
    style: own.style ?? styles[kind] ?? "shaded",
    labels: own.labels ?? labels,
    grid: own.grid ?? true,
    // The new screen keeps the layers with the view (R11).
    layers: useMemo(
      () => (newScreen ? choiceOf(own.layers) : layers),
      [newScreen, own.layers, layers],
    ),
  };
}

/** What the plan on the screen shows, as the core worked it out; null until it has. */
export function usePlanShows(): ViewPlan | null {
  const newScreen = useShell((s) => s.newScreen);
  const plan = useViews((s) => s.plan);
  return newScreen ? plan : null;
}

/** The foot's change of the scale, the style or the labels of a window. `general` makes it for
 * every view without a setting of its own. */
export function setLook(
  tools: ModelTools | null,
  look: Look,
  change: Pick<ViewSettings, "scale"> | Pick<ViewSettings, "style"> | Pick<ViewSettings, "labels">,
  general: () => void,
): void {
  const [name] = Object.keys(change) as (keyof ViewSettings)[];
  if (tools === null || look.view === undefined || name === undefined || look.own[name] == null) {
    general();
    return;
  }
  keepSettings(tools, look.view, change).catch((e: unknown) => {
    shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
  });
}
