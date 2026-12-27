/**
 * B0.28 R11: what a view does with the layers, as the core keeps it, and how a press changes it.
 * A layer follows the one it belongs to; what is asked of one alone is made to hold for it alone.
 */
import { LAYER_PARENT, layerShown, type LayerChoice } from "../shell/layers.js";
import type { LayerStates } from "../state/generated/core-api.js";

const ROOTS = ["site", "sketches"];
const ALL = [...new Set([...ROOTS, ...Object.keys(LAYER_PARENT)])];

export const lineage = (layer: string): string[] => {
  const up = LAYER_PARENT[layer];
  return up === undefined ? [layer] : [layer, ...lineage(up)];
};
const childrenOf = (layer: string) => ALL.filter((l) => LAYER_PARENT[l] === layer);

/** The states as the drawings read them. */
export const choiceOf = (s: LayerStates | null | undefined): LayerChoice => ({
  scope: s?.solo == null ? "set" : "solo",
  hidden: s?.hidden ?? [],
  faded: s?.faded ?? [],
  active: s?.solo ?? null,
});

/** `on` for this layer and all below it, and for nothing beside it: where a layer above was on,
 * the others below that one stay on. */
function flip(all: string[], layer: string, on: boolean): string[] {
  const next = new Set(all.filter((l) => !lineage(l).includes(layer)));
  if (on) return [...next, layer].sort();
  const path = lineage(layer);
  for (const above of path.filter((l) => next.has(l)).reverse()) {
    next.delete(above);
    for (let at = above; at !== layer;) {
      const down: string | undefined = childrenOf(at).find((c) => path.includes(c));
      for (const c of childrenOf(at)) if (c !== down) next.add(c);
      if (down === undefined) break;
      at = down;
    }
  }
  return [...next].sort();
}

const kept = (hidden: string[], faded: string[], solo: string | null): LayerStates => ({
  ...(hidden.length === 0 ? {} : { hidden }),
  ...(faded.length === 0 ? {} : { faded }),
  ...(solo === null ? {} : { solo }),
});

/** The eye: hides what is seen and shows what is not. It ends a layer shown alone. */
export function toggleShown(s: LayerStates, layer: string): LayerStates {
  const seen = layerShown(choiceOf(s), layer);
  return kept(flip(s.hidden ?? [], layer, seen), s.faded ?? [], null);
}

export const isFaint = (s: LayerStates, layer: string): boolean =>
  lineage(layer).some((l) => s.faded?.includes(l) === true);

export const toggleFaint = (s: LayerStates, layer: string): LayerStates =>
  kept(s.hidden ?? [], flip(s.faded ?? [], layer, !isFaint(s, layer)), s.solo ?? null);

export const toggleAlone = (s: LayerStates, layer: string): LayerStates =>
  kept(s.hidden ?? [], s.faded ?? [], s.solo === layer ? null : layer);

export const showAll = (s: LayerStates): LayerStates => kept([], s.faded ?? [], null);
export const hideAll = (s: LayerStates): LayerStates => kept([...ROOTS], s.faded ?? [], null);

/** The locked layer that holds this one, itself or one above it. */
export const lockOf = (locked: string[], layer: string): string | undefined =>
  lineage(layer).find((l) => locked.includes(l));
