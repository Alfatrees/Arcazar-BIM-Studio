/**
 * B0.6 module J (R15): the envelope in the 3D window: its outlines as the core gave them, and
 * again at the permissible height when the sheet gives one, in the accent colour, or orange
 * when it used an unverified value. Draws through the 3D window's overlays; nothing else.
 */
import { useEffect } from "react";
import { layerShown } from "../shell/layers.js";
import { useShell } from "../shell/useShell.js";
import { useOverlays } from "../viewport3d/overlays.js";
import { EnvelopeNote } from "./EnvelopeNote.js";
import { useRules } from "./store.js";

/** What the envelope rests on, in words, over the 3D window (B0.27 R13). */
export function RulesNote3D() {
  const results = useRules((s) => s.results);
  const shown = useShell((s) => layerShown(s.layers, "envelope"));
  if (results === null || !shown) return null;
  return <EnvelopeNote results={results} x="var(--none)" y="var(--none)" />;
}

export function RulesOverlay3D() {
  const results = useRules((s) => s.results);
  useEffect(() => {
    const set = useOverlays.getState().set;
    const envelope = results?.envelope;
    if (results === null || envelope == null) {
      set("envelope", null);
      return;
    }
    const height = results.permissible.height.value;
    const top =
      typeof height !== "number"
        ? []
        : envelope.outlines.map((loop) =>
            loop.map(([x, y]): [number, number, number] => [x, y, height]),
          );
    set("envelope", {
      layer: "envelope",
      colour: envelope.trace.unverified ? "--warn" : "--sel",
      loops: [...envelope.outlines, ...top],
    });
  }, [results]);
  useEffect(
    () => () => {
      useOverlays.getState().set("envelope", null);
    },
    [],
  );
  return null;
}
