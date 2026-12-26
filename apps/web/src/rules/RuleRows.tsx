/**
 * B0.20 module D (R7): rules as the core words them: each value with what it is for, its clause
 * and its order. Used for the element chosen, the sheet's tables and the bye-law library.
 */
import type { GoverningRule } from "../state/generated/core-api.js";
import type { Reviewed } from "../state/server.js";
import { useInUnits } from "../state/units.js";
import { because, BY_ANSWER, byKey, keyLabel, oneAnswer, reference, ruleReview } from "./view.js";

/** The rows of one value: what each is for, the figure, and where it stands. */
export function Rows({ rules }: { rules: GoverningRule[] }) {
  const shown = useInUnits();
  // Where one answer stands under every row, the value says so once.
  const whole = oneAnswer(rules) !== null;
  return (
    <ul className="rules-rows">
      {rules.map((r, i) => (
        // The sheet's own order; two rows may read the same.
        <li key={i} data-rule-row={r.key}>
          {r.reason == null ? (
            <>
              <span>{shown(r.applies_to ?? "Always")}</span>
              <span className="rules-value-amount">{r.text}</span>
              <span className="rules-reference">{reference(r)}</span>
              {r.by_answer != null && !whole && (
                <span className="rules-by-answer" data-by-answer={r.by_answer.question}>
                  {BY_ANSWER}: {r.by_answer.source}
                </span>
              )}
            </>
          ) : (
            <span className="rules-reference">
              Not known. {shown(because(r.reason).reason ?? "")}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Rules by value, each with who reviewed it or why it is open, as the sheet's `values` say. */
export function RuleRows({ rules, values }: { rules: GoverningRule[]; values: Reviewed[] }) {
  return (
    <dl className="rules-governing">
      {byKey(rules).map(([key, rows]) => {
        const unverified = rows.some((r) => r.status === "unverified" && r.by_answer == null);
        const { status, said } = ruleReview(
          rows,
          values.find((v) => v.key === key),
        );
        return (
          <div key={key} data-rule={key}>
            <dt>
              {keyLabel(key)}
              {status !== null && (
                <span className={`rules-status${unverified ? " is-unverified" : ""}`}>
                  {status}
                </span>
              )}
            </dt>
            <dd>
              <Rows rules={rows} />
              {said !== null && (
                <p className="rules-reference" data-review>
                  {said}
                </p>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
