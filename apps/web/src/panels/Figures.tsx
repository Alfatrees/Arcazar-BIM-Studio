/**
 * Figures: plot area, footprint, built-up area, coverage and floor area ratio achieved
 * (plan 9.9). Every number comes from the core's `site_totals` query through the state link
 * (T20) and is formatted by the shared function; until a project is open each shows a dash.
 */
import { IconButton } from "../design/controls.js";
import { control } from "../shell/commands.js";

export interface Figure {
  label: string;
  /** Already formatted by the shared number function, or undefined while there is none. */
  value?: string;
}

const LABELS = ["Plot area", "Footprint", "Built-up area", "Coverage", "Floor area ratio"];

export function Figures({ figures }: { figures?: Figure[] }) {
  const rows: Figure[] = figures ?? LABELS.map((label) => ({ label }));
  return (
    <dl className="figures">
      {rows.map((f) => (
        <div key={f.label} className="figure-row">
          <dt>{f.label}</dt>
          <dd>{f.value ?? "–"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The rule sheet's limits beside the figures, greyed until B0.6; in the panel's heading. */
export function FigureLimits() {
  const limits = control("panels.figures.limits-from-the-rule-sheet");
  return (
    <IconButton
      kind="head"
      size="sm"
      icon={limits.icon}
      label={limits.label}
      later={limits.phase}
      control={limits.id}
    />
  );
}
