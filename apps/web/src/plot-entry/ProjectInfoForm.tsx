/**
 * Manage, Project information and units (B0.5 T24, plan 9.9 "now"): the project's name, its
 * unit system and how its digits are grouped, stored with `project.set_info`. The unit system is
 * the one drop-down of the projects page (B0.18 R23, R46): Metric with Metres, Centimetres or
 * Millimetres, or Imperial (feet and inches); the area units follow and are shown, not chosen.
 * The form starts from the project's own values and sends the decimals it holds unchanged. The
 * core checks every value; any refusal or fault is shown in words.
 */
import { useEffect, useState } from "react";
import type { Grouping, ProjectInfo, SetInfo } from "../state/generated/core-api.js";
import { useSnapshot } from "../state/modelContext.js";
import type { ModelSnapshot } from "../state/modelView.js";
import { shownLength, type ShownLength } from "../state/units.js";
import { AddressLine, ApplyButton, Note, Problem } from "./parts.js";
import { useSite } from "./site.js";
import { UnitSystemFields } from "./unitSystem.js";

const GROUPINGS: [Grouping, string][] = [
  ["international", "1,234,567"],
  ["indian", "12,34,567"],
];

/** What Apply stores: the name and grouping typed, the length unit chosen, and otherwise the
 * length unit and decimals as saved, never as shown, so a project saved in `ft` keeps `ft` until
 * a unit is chosen (R47). */
export function projectInfoArgs(
  snapshot: ModelSnapshot,
  name: string,
  grouping: Grouping,
  chosen?: ShownLength,
): SetInfo {
  const { project: held, savedUnits } = snapshot;
  if (held === undefined || savedUnits === undefined) {
    throw new Error("The project's information has not arrived yet.");
  }
  return {
    name,
    units: chosen ?? savedUnits,
    number_format: { ...held.number_format, grouping },
  };
}

export function ProjectInfoForm() {
  const site = useSite();
  const snapshot = useSnapshot();
  const held: ProjectInfo | undefined = snapshot?.project;
  const [name, setName] = useState(held?.name ?? "");
  const [grouping, setGrouping] = useState<Grouping>(
    held?.number_format.grouping ?? "international",
  );
  // Null until the person chooses a unit: only a choice made is stored (R47).
  const [chosen, setChosen] = useState<ShownLength | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [stored, setStored] = useState(false);
  // The project's values arrive with the model; the form follows them until the person types.
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (held === undefined || touched) return;
    setName(held.name);
    setGrouping(held.number_format.grouping);
  }, [held, touched]);

  const apply = async () => {
    if (snapshot === null || held === undefined) return;
    setStored(false);
    try {
      await site.core.apply(
        "project.set_info",
        projectInfoArgs(snapshot, name, grouping, chosen ?? undefined),
      );
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
      return;
    }
    setProblem(null);
    setStored(true);
    setTouched(false);
    setChosen(null);
  };

  return (
    <div className="site-form">
      <label className="site-field is-wide">
        <span className="site-field-label">Project name</span>
        <span className="site-field-box">
          <input
            className="site-input"
            value={name}
            onChange={(e) => {
              setTouched(true);
              setName(e.currentTarget.value);
            }}
          />
        </span>
      </label>
      {held !== undefined && (
        <UnitSystemFields
          look="site"
          length={chosen ?? shownLength(held.units)}
          onChange={(length) => {
            setStored(false);
            setChosen(length);
          }}
        />
      )}
      <label className="site-field is-wide">
        <span className="site-field-label">Digit grouping</span>
        <select
          className="site-input site-select"
          aria-label="Digit grouping"
          value={grouping}
          onChange={(e) => {
            setTouched(true);
            setGrouping(e.currentTarget.value as Grouping);
          }}
        >
          {GROUPINGS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <AddressLine address={site.address} />
      <Problem text={problem} />
      {stored && <Note>Stored with the project.</Note>}
      <ApplyButton ready={held !== undefined && name.trim() !== ""} onApply={() => void apply()} />
    </div>
  );
}
