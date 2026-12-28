/**
 * Keep and Discard of a run's options, with the question the server asks first when there is
 * something to look at (B0.7 R6): for the work in the panel, and for the ghost over the drawing.
 */
import { useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import { Question } from "../design/parts.js";
import { ServerError, type AgentRun } from "../state/server.js";
import { useSnapshot } from "../state/modelContext.js";
import { useShell } from "../shell/useShell.js";
import { useAgentsServer } from "./agentsContext.js";
import { Said } from "./Said.js";
import { standing, type Asked } from "./standing.js";
import { UNSAVED } from "./words.js";

/** Another option is opened only when the server holds every change made on this one. */
export function useSaved(onFault: (e: unknown) => void) {
  const unsent = useShell((s) => s.link.unsent);
  return () => {
    onFault(null);
    if (unsent === 0) return true;
    onFault(new Error(UNSAVED));
    return false;
  };
}

/** The question, in the chat or beside the ghost. */
const ASKED = '[role="alertdialog"]';

export function useChoice(
  run: AgentRun | null,
  onRun: (run: AgentRun) => void,
  onFault: (e: unknown) => void,
) {
  const server = useAgentsServer();
  const saved = useSaved(onFault);
  /** A Keep or a Discard the server asks about once more, with its reasons. */
  const [waits, setAsked] = useState<Asked | null>(null);
  const design = useSnapshot()?.hash;
  // After a change of the run or of the design the server is asked anew, so that no reason is
  // passed over unread.
  const asked = standing(waits, run?.id, design);
  if (asked !== null && asked.design !== waits?.design) setAsked(asked);
  const [keeping, setKeeping] = useState(false);
  const askOnce = (of: string, task: number | null) => (e: unknown) => {
    if (e instanceof ServerError && e.code === "agents.runtime.confirm_needed") {
      const reasons = (e.details as { reasons?: string[] } | undefined)?.reasons;
      setAsked({ run: of, design, task, reasons: reasons ?? [e.message] });
    } else onFault(e);
  };
  const discard = (confirm: boolean) => {
    setAsked(null);
    if (server === null || run === null) return;
    onFault(null);
    server.discard(run.id, confirm).then(onRun).catch(askOnce(run.id, null));
  };
  const keep = (task: number, confirm: boolean) => {
    setAsked(null);
    if (server === null || run === null || !saved()) return;
    setKeeping(true);
    server
      .keep(run.id, task, confirm)
      .catch(askOnce(run.id, task))
      .finally(() => {
        setKeeping(false);
      });
  };
  // The chat may show only a part of itself: the question comes into sight, wherever it stands.
  useEffect(() => {
    if (waits !== null) document.querySelector(ASKED)?.scrollIntoView({ block: "nearest" });
  }, [waits]);
  const name = run?.tasks?.find((t) => t.number === asked?.task)?.title ?? "this option";
  const question =
    asked === null ? null : (
      <Question label={asked.task === null ? "Discard all?" : `Keep ${name}?`}>
        <p>Look at this before you {asked.task === null ? "discard them" : `keep ${name}`}:</p>
        <ul>
          {asked.reasons.map((r) => (
            <li key={r}>
              <Said>{r}</Said>
            </li>
          ))}
        </ul>
        <div className="actions">
          <Button
            tone="accent"
            onClick={() => {
              if (asked.task === null) discard(true);
              else keep(asked.task, true);
            }}
          >
            {asked.task === null ? "Discard all the same" : "Keep it all the same"}
          </Button>
          <Button
            onClick={() => {
              setAsked(null);
            }}
          >
            Cancel
          </Button>
        </div>
      </Question>
    );
  /** The option the question is about; undefined without one, null for all. */
  return { keep, discard, keeping, question, about: asked?.task };
}
