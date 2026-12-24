/** B0.9 `web.issues`: the repair log, newest first: what was proposed, kept or refused (R5). */
import { Said } from "../agents/Said.js";
import { Empty, Notice } from "../design/parts.js";
import type { Repair } from "../state/server.js";
import type { IssuesServer } from "./issuesContext.js";
import { markOf, useIssues } from "./store.js";
import { useAnswer } from "./useAnswer.js";
import { countWords, when } from "./words.js";

const STATE: Record<Repair["state"], string> = {
  running: "Being worked out",
  proposed: "Waits for you",
  kept: "Kept",
  refused: "Refused",
  "not fixed": "Not fixed",
};

export function Repairs({ server }: { server: IssuesServer }) {
  const list = useIssues((s) => s.list);
  const { answer: repairs, fault: note } = useAnswer(server.repairs, markOf(list));
  const { answer: counts } = useAnswer(server.counts, markOf(list));
  if (note !== null) return <Notice role="alert">{note}</Notice>;
  if (repairs === null) return null;
  const figures = counts !== null && counts.found > 0 && (
    <p className="issues-quiet" data-issue-counts data-varies>
      {countWords(counts)}
    </p>
  );
  return (
    <>
      {figures}
      {repairs.length === 0 ? <Empty>No repairs yet.</Empty> : <List repairs={repairs} />}
    </>
  );
}

function List({ repairs }: { repairs: Repair[] }) {
  const list = useIssues((s) => s.list);
  return (
    <ul className="issues-entries" aria-label="Repairs">
      {repairs.map((r) => {
        const number = list?.issues.find((i) => i.id === r.issue)?.number;
        return (
          <li key={r.id} data-repair-state={r.state}>
            <Said>{r.act?.words ?? "No repair was found"}</Said>
            <span className="issues-quiet">
              {STATE[r.state]}
              {number === undefined ? "" : `, issue ${String(number)}`}.{" "}
              <span data-varies>{when(r.finished_at ?? r.created_at)}</span>
            </span>
            {r.steps !== null && r.steps.length > 0 && (
              <details className="issues-past">
                <summary>Step by step</summary>
                <ol>
                  {r.steps.map((s, i) => (
                    <li key={i}>
                      <Said>{s.words}</Said>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
