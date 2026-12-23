/**
 * B0.15 R21: what was read from a brief, for the person who is to keep it: each row with the words
 * it came from and what was assumed, then what was not taken, and why. The areas are the core's.
 */
import { formatNumber } from "../format.js";
import type { BriefResult } from "../state/server.js";
import { useMeasure } from "../state/units.js";
import { Said } from "./Said.js";

export function BriefRows({ found }: { found: BriefResult }) {
  const measure = useMeasure();
  return (
    <>
      {found.added.length > 0 && (
        <ul className="ai-options" aria-label="Rows from the brief">
          {found.added.map((r, i) => (
            <li key={i} className="ai-agent" data-brief-row>
              <div className="ai-row">
                <span>
                  {r.name}
                  {r.count > 1 && `, ${formatNumber(r.count, 0)}`}
                </span>
                <span>{measure.area(r.area)}</span>
              </div>
              <p className="ai-quiet">
                “<Said>{r.words}</Said>”
              </p>
              {r.notes.map((n) => (
                <p key={n} className="ai-quiet">
                  <Said>{n}</Said>
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
      {found.circulation !== null && (
        <p>Circulation: {formatNumber(found.circulation * 100, 1)}%, as the brief says.</p>
      )}
      {found.refused.map((r, i) => (
        <p key={i} data-brief-refused>
          Not taken: “<Said>{r.words}</Said>”. <Said>{r.why}</Said>.
        </p>
      ))}
    </>
  );
}
