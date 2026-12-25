/**
 * The bays of the chosen grid (B0.24 point 12): the widths each way, typed as a list in the
 * project's units and sent as one `grid.set` that keeps the grid's place.
 */
import { useState } from "react";
import { Field } from "../../design/controls.js";
import { Notice } from "../../design/parts.js";
import { usePlanning } from "../../planning/store.js";
import { readBays, showBays } from "../../planning/tools.js";
import type { ObjectAnswer } from "../../state/generated/core-api.js";
import { useModelTools } from "../../state/modelContext.js";
import { useUnits } from "../../state/units.js";

const WAYS = [
  ["across", "Bays across"],
  ["along", "Bays along"],
] as const;

export function GridBays({ id }: { id: string }) {
  const tools = useModelTools();
  const units = useUnits();
  const grid = usePlanning((p) => p.grids.find((g) => g.id === id));
  const [refused, setRefused] = useState<string | null>(null);
  if (tools === null || units === null || grid === undefined) return null;
  const send = (way: "across" | "along", label: string, text: string) => {
    void (async () => {
      const bays = readBays(label, text, units);
      const { parameters } = await tools.query<ObjectAnswer>("object", { id });
      const { origin } = parameters as { origin: [number, number] };
      const { block, across, along } = grid;
      await tools.apply({
        name: "grid.set",
        version: 1,
        args: { id, block, origin, across, along, [way]: bays },
      });
      setRefused(null);
    })().catch((e: unknown) => {
      setRefused(e instanceof Error ? e.message : String(e));
    });
  };
  return (
    <>
      {WAYS.map(([way, label]) => (
        <Field
          key={way}
          label={label}
          value={showBays(grid[way], units)}
          onCommit={(text) => {
            send(way, label, text);
          }}
        />
      ))}
      {refused !== null && <Notice role="alert">{refused}</Notice>}
    </>
  );
}
