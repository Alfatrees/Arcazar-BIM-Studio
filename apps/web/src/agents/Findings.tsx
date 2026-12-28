/**
 * B0.7 module D: what the checks found of one task, in full: what breaks a rule and why, what
 * nobody could check, what is odd, and what else a person should know. The words and the figures
 * are the server's and the core's.
 */
import type { AgentTask } from "../state/server.js";
import { inNames } from "../rules/view.js";
import { BriefRows } from "./BriefRows.js";
import { Said, SaidInShort } from "./Said.js";
import { ON_AN_ANSWER } from "./words.js";

export function Findings({ result }: { result: NonNullable<AgentTask["result"]> }) {
  const unchecked = result.unchecked ?? [];
  return (
    <>
      {/* Rows read from a brief draw nothing, so no rule was checked. */}
      {result.programme !== undefined && <BriefRows found={result.programme} />}
      {result.passed === true && result.programme?.alone !== true && (
        <p>Keeps every rule that was checked.</p>
      )}
      {(result.findings ?? []).map((f, i) => {
        const why = result.reasons?.[i] ?? null;
        return (
          <p key={`${String(i)}:${f}`} className="ai-warn" data-finding>
            <Said>{inNames(why === null ? f : `${f}: ${why}`)}</Said>
          </p>
        );
      })}
      {unchecked.length > 0 && (
        <p className="ai-quiet">
          Not checked. <Said>{inNames(unchecked.map((u) => u.replace(/\.$/, "")).join(". "))}</Said>
          .
        </p>
      )}
      {(result.odd ?? []).map((o) => (
        <p key={o} data-odd>
          Look at this: <Said>{o}</Said>.
        </p>
      ))}
      {(result.notes ?? []).map((n) => (
        <p key={n} className="ai-quiet">
          <Said>{n}</Said>.
        </p>
      ))}
      {result.unverified === true && (
        <p className="ai-quiet">Bye-law values used here are not verified yet.</p>
      )}
      {result.by_answer === true && <p className="ai-quiet">{ON_AN_ANSWER}.</p>}
      {result.explanation != null && (
        <div className="ai-quiet" data-explanation>
          <SaidInShort before="The agent says: ">{result.explanation}</SaidInShort>
        </div>
      )}
      {result.summary != null && (
        <div className="ai-quiet">
          <SaidInShort>{result.summary}</SaidInShort>
        </div>
      )}
    </>
  );
}
