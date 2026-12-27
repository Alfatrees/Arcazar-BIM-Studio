/** Reads the list of views after every change of the model, into the views store (B0.28). */
import { useEffect, useRef } from "react";
import { usePlanning } from "../planning/store.js";
import { shellStore, useShell } from "../shell/useShell.js";
import type { Layers, View, ViewPlan } from "../state/generated/core-api.js";
import { useModelTools, useSnapshot, type ModelTools } from "../state/modelContext.js";
import { useInHand } from "../shell/frame/inHand.js";
import { layerOf, layerShown } from "../shell/layers.js";
import { LAYER_TREE } from "../panels/Layers.js";
import { choiceOf, lockOf, toggleShown } from "./layers.js";

import { keepSettings, planOf, useViews } from "./store.js";

export function ViewsData() {
  const tools = useModelTools();
  const revision = useSnapshot()?.revision;
  useEffect(() => {
    if (tools === null || revision === undefined) return;
    let live = true;
    tools.query<View[]>("views", {}).then(
      (list) => {
        if (live) useViews.getState().show(list);
      },
      (e: unknown) => {
        if (live) shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [tools, revision]);
  // What the plan of the chosen level cuts and shows (R9): the core's to say.
  const newScreen = useShell((s) => s.newScreen);
  const level = usePlanning((p) => p.choice.level);
  const key = useViews((s) => (newScreen ? planOf(s.list, level)?.key : undefined));
  const settings = useViews((s) => (newScreen ? planOf(s.list, level)?.settings : undefined));
  useEffect(() => {
    if (tools === null || revision === undefined || key === undefined) return;
    let live = true;
    tools.query<ViewPlan>("view.plan", { key }).then(
      (plan) => {
        if (live) useViews.setState({ plan });
      },
      (e: unknown) => {
        if (!live) return;
        useViews.setState({ plan: null });
        shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [tools, revision, key, settings]);
  // The locks and the kept sets of layers (R11).
  useEffect(() => {
    if (tools === null || revision === undefined || !newScreen) return;
    let live = true;
    tools.query<Layers>("layers", {}).then(
      (layers) => {
        if (live) useViews.setState({ layers });
      },
      (e: unknown) => {
        if (live) shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [tools, revision, newScreen]);
  // One thing is chosen at a time: an element lets go of the section line, and the line of it.
  const selection = useShell((s) => s.selection);
  const line = useViews((s) => s.chosen);
  useEffect(() => {
    if (selection !== null) useViews.getState().choose(null);
  }, [selection]);
  useEffect(() => {
    if (line !== null) shellStore.getState().select(null);
  }, [line]);
  useLockedStaysOut();
  useEnvelopeTool(tools);
  // The project is left.
  useEffect(
    () => () => {
      useViews.getState().clear();
    },
    [],
  );
  return null;
}

/** What stands on a locked layer cannot be chosen, wherever it was pressed (R11). */
function useLockedStaysOut(): void {
  const selection = useShell((s) => s.selection);
  const newScreen = useShell((s) => s.newScreen);
  const locked = useViews((s) => s.layers.locked);
  const kind = useSnapshot()?.objects.find((o) => o.id === selection)?.kind;
  const room = usePlanning((p) => p.spaces.some((r) => r.id === selection));
  const grid = usePlanning((p) => p.grids.some((g) => g.id === selection));
  useEffect(() => {
    if (!newScreen || selection === null) return;
    const layer =
      kind !== undefined
        ? layerOf(kind)
        : room
          ? "rooms"
          : grid
            ? "grid"
            : selection === "site"
              ? "boundary"
              : undefined;
    const held = layer === undefined ? undefined : lockOf(locked, layer);
    if (held === undefined) return;
    const s = shellStore.getState();
    s.select(null);
    const name = LAYER_TREE.find((r) => r.id === held)?.label ?? held;
    s.setStatus(`The layer ${name} is locked. Unlock it in Layers to choose what stands on it.`);
  }, [newScreen, selection, locked, kind, room, grid]);
}

/** The tool Envelope of the new screen works on the view in hand; the row of tools reads from the
 * shell whether it is on. */
function useEnvelopeTool(tools: ModelTools | null): void {
  const newScreen = useShell((s) => s.newScreen);
  const asked = useShell((s) => s.envelopeAsked);
  const done = useRef(asked);
  const { view } = useInHand();
  const states = view?.settings?.layers;
  useEffect(() => {
    if (newScreen) shellStore.setState({ envelopeOn: layerShown(choiceOf(states), "envelope") });
  }, [newScreen, states]);
  useEffect(() => {
    if (done.current === asked) return;
    done.current = asked;
    if (tools === null || view === undefined) {
      shellStore.getState().setStatus("Open a plan or 3D to show or hide the envelope.");
      return;
    }
    keepSettings(tools, view, { layers: toggleShown(states ?? {}, "envelope") }).catch(
      (e: unknown) => {
        shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
      },
    );
  }, [asked, tools, view, states]);
}
