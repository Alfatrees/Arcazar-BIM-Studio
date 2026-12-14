/**
 * B0.12 module F (R19): the options of the Room, Promote to Room and Grid tools, shown in the
 * plan's tool options. Room and Promote to Room: the level and the room type (the programme's
 * types, then the standard templates'). Room also: its shape, a rectangle or any outline (B0.18
 * R48). Grid: the bay widths across and along, typed as a list in the project's units (B0.18
 * R11); when the project's units change, the widths in the fields are written in the new ones.
 */
import { useEffect } from "react";
import { useUnits } from "../state/units.js";
import { usePlanning, type RoomShape, type ToolChoice } from "./store.js";
import { exampleBays, readBays, showBays, type PlanningTool } from "./tools.js";

export function PlanningOptions({ tool }: { tool: PlanningTool }) {
  const levels = usePlanning((s) => s.levels);
  const types = usePlanning((s) => s.types);
  const choice = usePlanning((s) => s.choice);
  const choose = usePlanning((s) => s.choose);
  const units = useUnits();

  // The first level and type stand chosen until the person picks others.
  useEffect(() => {
    if (!levels.some((l) => l.id === choice.level) && levels[0] !== undefined)
      choose({ level: levels[0].id });
    if (!types.some((t) => t.type === choice.type) && types[0] !== undefined)
      choose({ type: types[0].type });
  }, [levels, types, choice, choose]);

  // The project's units changed since the bay lists were written: each list that reads in the
  // old units is written in the new ones by the core; one that does not read is left as typed.
  useEffect(() => {
    const was = choice.written;
    if (units === null || was === null) return;
    if (JSON.stringify(was.choice) === JSON.stringify(units.choice)) return;
    const next: Partial<ToolChoice> = { written: units };
    for (const key of ["across", "along"] as const) {
      try {
        if (choice[key].trim() !== "") next[key] = showBays(readBays(key, choice[key], was), units);
      } catch {
        // Left as typed: the core's words come when the grid is placed.
      }
    }
    choose(next);
  }, [units, choice, choose]);

  if (tool === "grid")
    return (
      <>
        {(
          [
            ["across", "Bays across"],
            ["along", "Bays along"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="field planning-field">
            <span className="field-label">{label}</span>
            <input
              className="field-value"
              aria-label={label}
              placeholder={units === null ? undefined : exampleBays(units)}
              value={choice[key]}
              onChange={(e) => {
                choose({ [key]: e.currentTarget.value, written: units });
              }}
            />
          </label>
        ))}
      </>
    );

  if (levels.length === 0) return <p className="panel-note">Add a level to a block first.</p>;
  return (
    <>
      {tool === "room" && (
        <label className="field planning-field">
          <span className="field-label">Shape</span>
          <select
            className="field-value"
            aria-label="Shape"
            value={choice.shape}
            onChange={(e) => {
              choose({ shape: e.currentTarget.value as RoomShape });
            }}
          >
            <option value="rectangle">Rectangle</option>
            <option value="outline">Outline</option>
          </select>
        </label>
      )}
      <label className="field planning-field">
        <span className="field-label">Level</span>
        <select
          className="field-value"
          aria-label="Level"
          value={choice.level}
          onChange={(e) => {
            choose({ level: e.currentTarget.value });
          }}
        >
          {levels.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field planning-field">
        <span className="field-label">Room type</span>
        <select
          className="field-value"
          aria-label="Room type"
          value={choice.type}
          onChange={(e) => {
            choose({ type: e.currentTarget.value });
          }}
        >
          {types.map((t) => (
            <option key={t.type} value={t.type}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
