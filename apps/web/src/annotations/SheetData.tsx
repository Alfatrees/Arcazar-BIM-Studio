/**
 * Asks the core for the text of the drawing (B0.24 point 13): once for each state of the model
 * and each choice of the person. Neither the window nor the zoom is part of the question, so
 * neither changes what is written or where (R27). Draws nothing.
 */
import { useEffect, useMemo } from "react";
import { shownRooms, usePlanning } from "../planning/store.js";
import { layerOf, layerShown } from "../shell/layers.js";
import { isOff } from "../shell/switches.js";
import { shellStore, useShell } from "../shell/useShell.js";
import type { SheetText, SheetTextArgs, SheetTextShown } from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { useSheet } from "./sheetStore.js";
import { SHEET_MM, useSheetChoice } from "./store.js";
import { typeface } from "./typeface.js";

interface Measured {
  tools: unknown;
  names: Record<string, number>;
  figures: Record<string, number>;
}

export function SheetData() {
  const tools = useModelTools();
  const snapshot = useSnapshot();
  const { on, size, shown } = useSheetChoice();
  const layers = useShell((s) => s.layers);
  const { levels, spaces, grids } = usePlanning();
  const level = usePlanning((p) => p.choice.level);
  const revision = snapshot?.revision;

  const plot = layerShown(layers, "boundary");
  const envelope = !isOff("web.rules") && layerShown(layers, "envelope");
  const elements = (snapshot?.objects ?? [])
    .filter((o) => o.kind !== "plot" && layerShown(layers, layerOf(o.kind)))
    .map((o) => o.id);
  const rooms = layerShown(layers, "rooms") ? shownRooms({ levels, spaces }, level) : [];
  const show: SheetTextShown = {
    names: on && shown.names,
    sizes: on && shown.sizes,
    areas: on && shown.areas,
    heights: on && shown.heights,
    sides: on && shown.sides && plot,
    plot: on && shown.plot && plot,
    envelope: on && shown.envelope && envelope,
    setbacks: on && shown.setbacks && envelope,
    ratios: on && shown.ratios && plot,
  };
  const args: Omit<SheetTextArgs, "name_widths" | "figure_widths"> = {
    text_mm: SHEET_MM[size],
    // Without labels the bubbles of the grids are still the core's to place.
    items: on ? [...rooms.map((r) => r.id), ...elements] : [],
    grids: layerShown(layers, "grid") ? grids.map((g) => g.id) : [],
    show,
  };
  const question = JSON.stringify(args);
  // The widths already measured, for this project only.
  const { names, figures } = useMemo((): Measured => ({ tools, names: {}, figures: {} }), [tools]);

  useEffect(() => {
    if (tools === null || revision === undefined) return;
    let live = true;
    const ask = async () => {
      const face = await typeface();
      for (;;) {
        const answer = await tools.query<SheetText>("annotations.sheet", {
          ...(JSON.parse(question) as typeof args),
          name_widths: names,
          figure_widths: figures,
        });
        if (!live) return;
        if (answer.unmeasured_names.length + answer.unmeasured_figures.length === 0) {
          useSheet.setState({ answer, revision, face });
          return;
        }
        for (const t of answer.unmeasured_names) names[t] = face.width(t, "name");
        for (const t of answer.unmeasured_figures) figures[t] = face.width(t, "figure");
      }
    };
    ask().catch((e: unknown) => {
      if (!live) return;
      useSheet.setState({ answer: null });
      shellStore
        .getState()
        .setStatus(`The labels could not be placed: ${e instanceof Error ? e.message : String(e)}`);
    });
    return () => {
      live = false;
    };
  }, [tools, revision, question, names, figures]);
  // Another project starts without the text of the last.
  useEffect(
    () => () => {
      useSheet.setState({ answer: null, revision: -1, moving: null });
    },
    [tools],
  );
  return null;
}
