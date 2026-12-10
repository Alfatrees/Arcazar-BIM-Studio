/**
 * Manage, Project information and units (B0.5 T24, plan 9.9 "now"): the project's name, its
 * display units and how its numbers are written, stored with `project.set_info`. The core
 * checks every value; its refusal is shown in its own words.
 */
import { useState } from "react";
import type { Grouping, Units } from "../state/generated/core-api.js";
import { useShell } from "../shell/useShell.js";
import { ApplyButton, Note, Problem, TextBox } from "./parts.js";
import { CoreError } from "./plot-core.js";
import { useSite } from "./site.js";

const UNITS: [Units, string][] = [
  ["m", "Metres"],
  ["mm", "Millimetres"],
  ["ft", "Feet"],
];

const GROUPINGS: [Grouping, string][] = [
  ["international", "1,234,567"],
  ["indian", "12,34,567"],
];

export function ProjectInfoForm() {
  const site = useSite();
  const project = useShell((s) => s.project);
  const [name, setName] = useState(project?.name ?? "");
  const [units, setUnits] = useState<Units>("m");
  const [decimals, setDecimals] = useState("2");
  const [grouping, setGrouping] = useState<Grouping>("international");
  const [problem, setProblem] = useState<string | null>(null);
  const [stored, setStored] = useState(false);

  const apply = async () => {
    setStored(false);
    try {
      await site.core.apply("project.set_info", {
        name,
        units,
        number_format: { decimals: Number(decimals.trim()), grouping },
      });
    } catch (e) {
      if (!(e instanceof CoreError)) throw e;
      setProblem(e.message);
      return;
    }
    setProblem(null);
    setStored(true);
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
              setName(e.currentTarget.value);
            }}
          />
        </span>
      </label>
      <label className="site-field is-wide">
        <span className="site-field-label">Units</span>
        <select
          className="site-input site-select"
          aria-label="Units"
          value={units}
          onChange={(e) => {
            setUnits(e.currentTarget.value as Units);
          }}
        >
          {UNITS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <TextBox label="Decimals" value={decimals} onChange={setDecimals} />
      <label className="site-field is-wide">
        <span className="site-field-label">Digit grouping</span>
        <select
          className="site-input site-select"
          aria-label="Digit grouping"
          value={grouping}
          onChange={(e) => {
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
      <Problem text={problem} />
      {stored && <Note>Stored with the project.</Note>}
      <ApplyButton ready={name.trim() !== ""} onApply={() => void apply()} />
    </div>
  );
}
