/**
 * Manage, Project information and units (B0.5 T24, plan 9.9 "now"): the project's name, its
 * unit system and how its digits are grouped, stored with `project.set_info`. The unit system is
 * the one drop-down of the projects page (B0.18 R23, R46): Metric with Metres, Centimetres or
 * Millimetres, or Imperial (feet and inches); the area units follow and are shown, not chosen.
 * The form starts from the project's own values and sends the decimals it holds unchanged. The
 * core checks every value; any refusal or fault is shown in words.
 */
import { Select, TextInput } from "../design/parts.js";
import { useEffect, useState } from "react";
import type { Grouping, ProjectInfo, SetInfo, Units } from "../state/generated/core-api.js";
import { useSnapshot } from "../state/modelContext.js";
import type { ModelSnapshot } from "../state/modelView.js";
import { shownLength, type ShownLength } from "../state/units.js";
import { AddressLine, ApplyButton, Note, Problem } from "./parts.js";
import type { PlotCore } from "./plot-core.js";
import { useSite } from "./site.js";
import { systemOf, UnitSystemFields } from "./unitSystem.js";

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

/** A unit chosen and not yet saved is kept, so a second Apply before the project's new state
 * arrives sends the choice again, not the old saved unit; once saved, it is let go. */
export function pendingChoice(
  chosen: ShownLength | null,
  saved: Units | undefined,
): ShownLength | null {
  return chosen !== null && chosen === saved ? null : chosen;
}

/** Stores what Apply sends. When a different system is chosen, the project's
 * `arc.project.unit_system` (IFC `Arcazar_Project.UnitSystem`) follows, as on the projects page,
 * read against the project as it is now. The core has no way to make the two commands one undo
 * step, so they are two (review of PR 97, M1); nothing is stored for a system not chosen (R47). */
export async function storeProjectInfo(
  core: PlotCore,
  snapshot: ModelSnapshot,
  name: string,
  grouping: Grouping,
  chosen?: ShownLength,
): Promise<void> {
  await core.apply("project.set_info", projectInfoArgs(snapshot, name, grouping, chosen));
  const held = snapshot.project;
  if (chosen === undefined || held === undefined) return;
  const system = systemOf(chosen);
  if (system === systemOf(shownLength(held.units))) return;
  const { position } = await core.projectProperties();
  await core.apply("object.set_properties", {
    lines: [
      { element: "project", property: "arc.project.unit_system", value: system, seen_at: position },
    ],
  });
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
  // A unit chosen is let go only once the project has saved it (review of PR 97, N1).
  const saved = snapshot?.savedUnits;
  useEffect(() => {
    setChosen((c) => pendingChoice(c, saved));
  }, [saved]);

  const apply = async () => {
    if (snapshot === null || held === undefined) return;
    setStored(false);
    try {
      await storeProjectInfo(site.core, snapshot, name, grouping, chosen ?? undefined);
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
          <TextInput
            look="row"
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
        <Select
          look="row"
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
        </Select>
      </label>
      <AddressLine address={site.address} />
      <Problem text={problem} />
      {stored && <Note>Stored with the project.</Note>}
      <ApplyButton ready={held !== undefined && name.trim() !== ""} onApply={() => void apply()} />
    </div>
  );
}
