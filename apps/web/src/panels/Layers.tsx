/**
 * Layers: the layer tree three deep, with show and hide, solo, set and all (plan 9.9, D-043).
 * The layers that hold something in B0 can be shown and hidden; the rest are greyed with their
 * phase. Drawing follows the choice from T20, when the plan and 3D views read it.
 */
import { useState } from "react";
import { IconButton, SegmentedControl } from "../design/controls.js";
import { Tree, type TreeRow } from "../design/Tree.js";
import { control } from "../shell/commands.js";

type Scope = "solo" | "set" | "all";

const TREE: (Omit<TreeRow, "open" | "visible"> & { parent?: string; branch?: boolean })[] = [
  { id: "site", label: "Site and landscape", depth: 0, branch: true },
  { id: "map", label: "Map", depth: 1, parent: "site" },
  { id: "boundary", label: "Boundary and survey", depth: 1, parent: "site" },
  { id: "context", label: "Context", depth: 0, branch: true, later: "B1" },
  { id: "sketches", label: "Annotation and sketches", depth: 0, branch: true },
  { id: "sketch", label: "Sketch objects", depth: 1, parent: "sketches", branch: true },
  { id: "boxes", label: "Bubbles and boxes", depth: 2, parent: "sketch" },
  { id: "free", label: "Free shapes", depth: 2, parent: "sketch" },
  { id: "blocks", label: "Blocks", depth: 1, parent: "sketches" },
  { id: "architecture", label: "Architecture", depth: 0, branch: true, later: "B2" },
  { id: "structure", label: "Structure", depth: 0, branch: true, later: "B4" },
  { id: "services", label: "Services", depth: 0, branch: true, later: "B5" },
];

export function Layers() {
  const [scope, setScope] = useState<Scope>("all");
  const [hiddenLayers, setHidden] = useState<Set<string>>(new Set());
  const [shut, setShut] = useState<Set<string>>(new Set());
  const add = control("panels.layers.adding-renaming-and-moving-layers");
  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  const collapsed = (id: string | undefined): boolean => {
    if (id === undefined) return false;
    const row = TREE.find((r) => r.id === id);
    return shut.has(id) || collapsed(row?.parent);
  };
  const rows: TreeRow[] = TREE.filter((r) => !collapsed(r.parent)).map(
    ({ id, label, depth, later, branch }) => ({
      id,
      label,
      depth,
      ...(later === undefined ? {} : { later }),
      ...(branch === true && later === undefined ? { open: !shut.has(id) } : {}),
      ...(branch === true && later !== undefined ? { open: false, note: later } : {}),
      visible: !hiddenLayers.has(id),
    }),
  );
  return (
    <>
      <div className="layers-tools">
        <SegmentedControl
          label="What is visible"
          value={scope}
          onChange={setScope}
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
          setShut(toggle(shut, id));
        }}
        onVisible={(id) => {
          setHidden(toggle(hiddenLayers, id));
        }}
      />
    </>
  );
}
