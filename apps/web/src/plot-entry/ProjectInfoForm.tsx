/**
 * Manage, Project information and units (B0.5 T24, plan 9.9 "now"): the project's name and how
 * its digits are grouped, stored with `project.set_info`. The form starts from the project's own
 * values, and sends the units and decimals it holds unchanged: the screen does not apply them
 * yet, so they are not offered (D-062; showing lengths in feet is backlog row 34). The core
 * checks every value; any refusal or fault is shown in words.
 */
import { useEffect, useState } from "react";
import type { Grouping, ProjectInfo } from "../state/generated/core-api.js";
import { useSnapshot } from "../state/modelContext.js";
import { ApplyButton, Note, Problem } from "./parts.js";
import { useSite } from "./site.js";

const GROUPINGS: [Grouping, string][] = [
  ["international", "1,234,567"],
  ["indian", "12,34,567"],
];

export function ProjectInfoForm() {
  const site = useSite();
  const held: ProjectInfo | undefined = useSnapshot()?.project;
  const [name, setName] = useState(held?.name ?? "");
  const [grouping, setGrouping] = useState<Grouping>(
    held?.number_format.grouping ?? "international",
  );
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
    if (held === undefined) return;
    setStored(false);
    try {
      await site.core.apply("project.set_info", {
        name,
        units: held.units,
        number_format: { ...held.number_format, grouping },
      });
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
      return;
    }
    setProblem(null);
    setStored(true);
    setTouched(false);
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
      <Problem text={problem} />
      {stored && <Note>Stored with the project.</Note>}
      <ApplyButton ready={held !== undefined && name.trim() !== ""} onApply={() => void apply()} />
    </div>
  );
}
