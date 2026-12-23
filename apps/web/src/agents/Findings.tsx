/**
 * B0.7 module D: what the checks found of one task, in full: what breaks a rule and why, what
 * nobody could check, what is odd, and what else a person should know. The words and the figures
 * are the server's and the core's.
 */
import type { AgentTask } from "../state/server.js";

export function Findings({ result }: { result: NonNullable<AgentTask["result"]> }) {
  const unchecked = result.unchecked ?? [];
  return (
    <>
      {result.passed === true && <p>Keeps every rule that was checked.</p>}
      {(result.findings ?? []).map((f, i) => {
        const why = result.reasons?.[i] ?? null;
        return (
          <p key={`${String(i)}:${f}`} className="ai-warn" data-finding>
            {why === null ? f : `${f}: ${why}`}
          </p>
        );
      })}
      {unchecked.length > 0 && (
        <p className="ai-quiet">
          Not checked. {unchecked.map((u) => u.replace(/\.$/, "")).join(". ")}.
        </p>
      )}
      {(result.odd ?? []).map((o) => (
        <p key={o} data-odd>
          Look at this: {o}.
        </p>
      ))}
      {(result.notes ?? []).map((n) => (
        <p key={n} className="ai-quiet">
          {n}.
        </p>
      ))}
      {result.unverified === true && (
        <p className="ai-quiet">Bye-law values used here are not verified yet.</p>
      )}
      {result.explanation != null && (
        <p className="ai-quiet" data-explanation>
          The agent says: {result.explanation}
        </p>
      )}
      {result.summary != null && <p className="ai-quiet">{result.summary}</p>}
    </>
  );
}
