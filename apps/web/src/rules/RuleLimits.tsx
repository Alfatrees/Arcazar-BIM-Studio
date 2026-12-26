/**
 * B0.6 module J (R5, R15): the rule sheet's limits under the figures: ground coverage, built-up
 * area and height, each beside the core's figure, with the outcome, and the orange unverified
 * mark when the limit used an unverified value. Shown only while a sheet gives results.
 */
import { useUnits } from "../state/units.js";
import { planted } from "../panels/PanelBoundary.js";
import { showFigure } from "./shown.js";
import { useShownResults } from "./store.js";
import { BY_ANSWER, limitRows, noLimit, OUTCOME } from "./view.js";

export function RuleLimits() {
  if (planted("web.rules.limits")) throw new Error("A fault planted by a test.");
  const results = useShownResults();
  const units = useUnits();
  if (results === null) return null;
  return (
    <dl className="rules-figure-limits" aria-label="Limits from the rule sheet">
      {limitRows(results).map((l) => (
        <div key={l.name} data-limit={l.name} data-outcome={l.outcome}>
          <dt>{l.label} limit</dt>
          <dd>
            {l.limit === null ? noLimit(l) : showFigure(l.limit, l.quantity, units)}
            <span className={`rules-outcome is-${l.outcome}`}>{OUTCOME[l.outcome]}</span>
            {l.marked && <span className="rules-mark">unverified</span>}
            {l.answer !== undefined && (
              <span className="rules-by-answer">
                {BY_ANSWER}: {l.answer.source}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
