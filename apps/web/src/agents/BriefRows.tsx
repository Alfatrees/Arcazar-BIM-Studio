/**
 * B0.15 R21: what was read from a brief, for the person who is to keep it: each row with the words
 * it came from and what was assumed, then what was not taken, and why. The areas are the core's.
 */
import { formatNumber } from "../format.js";
import type { BriefResult } from "../state/server.js";
import { useMeasure } from "../state/units.js";
import { Said } from "./Said.js";
import { shared } from "./words.js";

/** Words with the client's own between “ and ”, which stay as they were written. */
function Quoting({ children }: { children: string }) {
  return children
    .split(/(“[^”]*”)/)
    .map((part, i) => (i % 2 === 1 ? part : <Said key={i}>{part}</Said>));
}

export function BriefRows({ found }: { found: BriefResult }) {
  const measure = useMeasure();
  const once = shared(found.added);
  /** The rows a shared note stands on, by name unless it stands on every one. */
  const rowsWith = (n: string) => {
    const on = found.added.filter((r) => r.notes.includes(n));
    return on.length === found.added.length ? "Every row" : on.map((r) => r.name).join(", ");
  };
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
              <p className="ai-quiet">“{r.words}”</p>
              {r.notes
                .filter((n) => !once.includes(n))
                .map((n) => (
                  <p key={n} className="ai-quiet">
                    <Quoting>{n}</Quoting>
                  </p>
                ))}
            </li>
          ))}
        </ul>
      )}
      {once.map((n) => (
        <p key={n} className="ai-quiet" data-brief-shared>
          {rowsWith(n)}: <Quoting>{n}</Quoting>
        </p>
      ))}
      {found.circulation !== null && (
        <p>Circulation: {formatNumber(found.circulation * 100, 1)}%, as the brief says.</p>
      )}
      {found.refused.map((r, i) => (
        <p key={i} data-brief-refused>
          Not taken: “{r.words}”. <Quoting>{r.why.replace(/\.$/, "")}</Quoting>.
        </p>
      ))}
    </>
  );
}
