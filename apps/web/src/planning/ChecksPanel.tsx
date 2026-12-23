/**
 * B0.12 module F (R17, R18): the planning checks panel. Each column conflict and each finding of
 * `layout.check` is one line in the core's words; choosing it centres the plan on its point.
 * When the checks could not run, the panel says so and the plan keeps drawing.
 */
import { ListItem, Notice } from "../design/parts.js";
import type { Severity } from "../state/generated/core-api.js";
import { useInUnits } from "../state/units.js";
import { usePlanning } from "./store.js";

const SEVERITY: Record<Severity, string> = {
  required: "Required",
  preferred: "Preferred",
  note: "Note",
};

export function ChecksPanel() {
  const conflicts = usePlanning((s) => s.conflicts);
  const findings = usePlanning((s) => s.findings);
  const failed = usePlanning((s) => s.checksFailed);
  const centre = usePlanning((s) => s.centre);
  const shown = useInUnits();
  const lines = [...conflicts, ...findings];
  return (
    <div className="planning-checks">
      {failed !== null && <Notice>Planning checks are unavailable. {failed}</Notice>}
      {failed === null && lines.length === 0 && (
        <p className="panel-note">No conflicts or findings on the rooms drawn.</p>
      )}
      <ul>
        {lines.map((l, i) => (
          <li key={i}>
            <ListItem
              className={`planning-finding is-${l.severity}`}
              onClick={() => {
                centre(l.point);
              }}
            >
              <span className="planning-severity">{SEVERITY[l.severity]}</span>
              <span>{shown(l.message)}</span>
            </ListItem>
          </li>
        ))}
      </ul>
    </div>
  );
}
