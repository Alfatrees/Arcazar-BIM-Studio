/**
 * B0.20 module D (R7): rules as the core words them: each value with what it is for, its clause
 * and its order. Used for the element chosen, the sheet's tables and the bye-law library.
 */
import type { GoverningRule } from "../state/generated/core-api.js";
import { useInUnits } from "../state/units.js";
import { because, byKey, keyLabel, reference, STATUS } from "./view.js";

/** The rows of one value: what each is for, the figure, and where it stands. */
export function Rows({ rules }: { rules: GoverningRule[] }) {
  const shown = useInUnits();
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

export function RuleRows({ rules }: { rules: GoverningRule[] }) {
  return (
    <dl className="rules-governing">
      {byKey(rules).map(([key, rows]) => (
        <div key={key} data-rule={key}>
          <dt>
            {keyLabel(key)}
            {rows[0]?.status != null && (
              <span
                className={`rules-status${rows[0].status === "unverified" ? " is-unverified" : ""}`}
              >
                {STATUS[rows[0].status]}
              </span>
            )}
          </dt>
          <dd>
            <Rows rules={rows} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
