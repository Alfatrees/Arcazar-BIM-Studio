/**
 * Figures: plot area, footprint, built-up area, coverage and floor area ratio achieved
 * (plan 9.9, R10). Every number comes from the core's `site_totals` question, asked after each
 * change (T20), and is formatted by the shared function; until there is a plot each says so,
 * "No plot yet" (B0.18 T22, fault F19), and before the model is read each shows a dash.
 */
import { IconButton } from "../design/controls.js";
import { formatNumber } from "../format.js";
import { control } from "../shell/commands.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { useSnapshot } from "../state/modelContext.js";
import { useMeasure, type Measure } from "../state/units.js";

/** The five figures: the core's name for each, its label, and how it is shown. */
const FIGURES: [name: string, label: string, show: (v: number, m: Measure) => string][] = [
  ["plot_area", "Plot area", (v, m) => m.plotArea(v)],
  ["footprint_area", "Footprint", (v, m) => m.area(v)],
  ["built_up_area", "Built-up area", (v, m) => m.area(v)],
  ["ground_coverage", "Coverage", (v) => formatNumber(v, 2)],
  ["far_achieved", "Floor area ratio", (v) => formatNumber(v, 2)],
];

export function Figures() {
  const snapshot = useSnapshot();
  const measure = useMeasure();
  const totals = snapshot?.totals ?? {};
  const missing = snapshot !== null && totals.plot_area === undefined ? "No plot yet" : "–";
  return (
    <dl className="figures">
      {FIGURES.map(([name, label, show]) => {
        const v = totals[name];
        return (
          <div key={name} className="figure-row">
            <dt>{label}</dt>
            <dd data-figure={name}>{v === undefined ? missing : show(v, measure)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** Shows or hides the rule sheet's limits under the figures (B0.6 module J); in the panel's
 * heading. */
export function FigureLimits() {
  const limits = control("panels.figures.limits-from-the-rule-sheet");
  const shown = useShell((s) => s.figureLimits);
  return (
    <IconButton
      kind="head"
      size="sm"
      icon={limits.icon}
      label={limits.label}
      control={limits.id}
      pressed={shown}
      onClick={() => {
        shellStore.getState().runScreenAction("figures.limits");
      }}
    />
  );
}
