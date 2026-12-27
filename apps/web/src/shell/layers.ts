/**
 * B0.5 T20 (D-043): the layer tree and what it lets the windows draw. Display only: the model
 * is never changed by showing or hiding.
 */
export type LayerScope = "solo" | "set" | "all";

export interface LayerChoice {
  scope: LayerScope;
  /** Unticked layers. */
  hidden: string[];
  /** The chosen layer, for Solo. */
  active: string | null;
  /** Layers shown faint, on the new screen (B0.28). */
  faded?: string[];
}

/** Each layer's parent in the tree of plan 7.1. */
export const LAYER_PARENT: Record<string, string> = {
  map: "site",
  boundary: "site",
  // B0.6 module J: the buildable envelope of the attached rule sheet.
  envelope: "site",
  sketch: "sketches",
  boxes: "sketch",
  free: "sketch",
  blocks: "sketches",
  // Layers of the new screen only (B0.24 R35).
  rooms: "sketches",
  grid: "sketches",
};

const KIND_LAYER: Record<string, string> = {
  plot: "boundary",
  box: "boxes",
  bubble: "boxes",
  free: "free",
  block: "blocks",
};

/** The layer an object of the core's display kind is drawn on. */
export function layerOf(kind: string): string {
  return KIND_LAYER[kind] ?? "sketch";
}

const lineage = (layer: string): string[] => {
  const up: string[] = [];
  for (let l: string | undefined = layer; l !== undefined; l = LAYER_PARENT[l]) up.push(l);
  return up;
};

export function layerShown(c: LayerChoice, layer: string): boolean {
  if (c.scope === "all") return true;
  if (c.scope === "solo") return c.active === null || lineage(layer).includes(c.active);
  return !lineage(layer).some((l) => c.hidden.includes(l));
}

/** Whether a layer that is shown is drawn faint. */
export const layerFaint = (c: LayerChoice, layer: string): boolean =>
  layerShown(c, layer) && lineage(layer).some((l) => c.faded?.includes(l) === true);
