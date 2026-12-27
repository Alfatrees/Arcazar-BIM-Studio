/**
 * Layers: the layer tree three deep, with show and hide, solo, set and all (plan 9.9, D-043).
 * The layers that hold something in B0 can be shown and hidden; the rest are greyed with their
 * phase. The plan, the 3D view and the map follow the choice (T20); the model is not changed.
 */
import { useState } from "react";
import { IconButton, SegmentedControl } from "../design/controls.js";
import { Tree, type TreeRow } from "../design/Tree.js";
import { control } from "../shell/commands.js";
import type { LayerScope } from "../shell/layers.js";
import { shellStore, useShell } from "../shell/useShell.js";

/** The tree, for the new screen too (`views/LayersPanel.tsx`). */
export const LAYER_TREE: (Omit<TreeRow, "open" | "visible"> & {
  parent?: string;
  branch?: boolean;
})[] = [
  { id: "site", label: "Site and landscape", depth: 0, branch: true },
  { id: "map", label: "Map", depth: 1, parent: "site" },
  { id: "boundary", label: "Boundary and survey", depth: 1, parent: "site" },
  { id: "envelope", label: "Envelope", depth: 1, parent: "site" },
  { id: "context", label: "Context", depth: 0, branch: true, later: "B1" },
  { id: "sketches", label: "Annotation and sketches", depth: 0, branch: true },
  { id: "sketch", label: "Sketch objects", depth: 1, parent: "sketches", branch: true },
  { id: "boxes", label: "Bubbles and boxes", depth: 2, parent: "sketch" },
  { id: "free", label: "Free shapes", depth: 2, parent: "sketch" },
  { id: "blocks", label: "Elements", depth: 1, parent: "sketches" },
  { id: "rooms", label: "Rooms", depth: 1, parent: "sketches" },
  { id: "grid", label: "Structural grid", depth: 1, parent: "sketches" },
  { id: "architecture", label: "Architecture", depth: 0, branch: true, later: "B2" },
  { id: "structure", label: "Structure", depth: 0, branch: true, later: "B4" },
  { id: "services", label: "Services", depth: 0, branch: true, later: "B5" },
];

/** Layers that the present screen does not have (B0.24 R35). */
const NEW = ["rooms", "grid"];

export function Layers() {
  const newScreen = useShell((s) => s.newScreen);
  const { scope, hidden, active } = useShell((s) => s.layers);
  const [shut, setShut] = useState<Set<string>>(new Set());
  const s = shellStore.getState();
  const add = control("panels.layers.adding-renaming-and-moving-layers");
  const collapsed = (id: string | undefined): boolean => {
    if (id === undefined) return false;
    const row = LAYER_TREE.find((r) => r.id === id);
    return shut.has(id) || collapsed(row?.parent);
  };
  const rows: TreeRow[] = LAYER_TREE.filter(
    (r) => !collapsed(r.parent) && (newScreen || !NEW.includes(r.id)),
  ).map(({ id, label, depth, later, branch }) => ({
    id,
    label,
    depth,
    ...(later === undefined ? {} : { later }),
    ...(branch === true && later === undefined ? { open: !shut.has(id) } : {}),
    ...(branch === true && later !== undefined ? { open: false, note: later } : {}),
    ...(id === active ? { chosen: true } : {}),
    visible: !hidden.includes(id),
  }));
  return (
    <>
      <div className="layers-tools">
        <SegmentedControl<LayerScope>
          label="What is visible"
          value={scope}
          onChange={(v) => {
            s.setLayerScope(v);
          }}
          segments={[
            { value: "solo", label: "Solo" },
            { value: "set", label: "Set" },
            { value: "all", label: "All" },
          ]}
        />
        <IconButton icon="plus" size="sm" label={add.label} later={add.phase} control={add.id} />
      </div>
      <Tree
        label="Layers"
        rows={rows}
        onToggle={(id) => {
          const next = new Set(shut);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          setShut(next);
        }}
        onChoose={(id) => {
          s.chooseLayer(id);
        }}
        onVisible={(id) => {
          s.toggleLayer(id);
        }}
      />
    </>
  );
}
