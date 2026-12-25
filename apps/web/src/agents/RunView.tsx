/**
 * B0.7 module D: one run: what each agent is doing, Stop; then the options, Keep and Discard.
 */
import { Notice, Question } from "../design/parts.js";
import { useCallback, useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import { formatNumber } from "../format.js";
import { ServerError, type AgentRun, type AgentTask } from "../state/server.js";
import { useAgentsServer } from "./agentsContext.js";
import { Compare } from "./Compare.js";
import { Findings } from "./Findings.js";
import { OptionCard } from "./OptionCard.js";
import { useShell } from "../shell/useShell.js";
import { inShort, isBusy, RUN_STATE, taskWords, UNSAVED } from "./words.js";
import { Said } from "./Said.js";

const NOT_SENT =
  "Stop could not be sent: the server cannot be reached. The agents may still be at work.";

/** Another option is opened only when the server holds every change made on this one. */
function useSaved(onFault: (e: unknown) => void) {
  const unsent = useShell((s) => s.link.unsent);
  return () => {
    onFault(null);
    if (unsent === 0) return true;
    onFault(new Error(UNSAVED));
    return false;
  };
}

/** Takes a Keep back. What was kept stays with its run, and can be kept again. */
export function GoBack({ run, onFault }: { run: AgentRun; onFault: (e: unknown) => void }) {
  const server = useAgentsServer();
  const saved = useSaved(onFault);
  const [going, setGoing] = useState(false);
  if (server === null) return null;
  return (
    <div className="ai-confirm" data-go-back>
      <p>You are on the option you kept from “{inShort(run.request)}”.</p>
      <Button
        onClick={() => {
          if (going || !saved()) return;
          setGoing(true);
          server
            .back(run.id)
            .catch(onFault)
            .finally(() => {
              setGoing(false);
            });
        }}
      >
        Go back to the earlier option
      </Button>
    </div>
  );
}

interface Props {
  run: AgentRun;
  onRun: (run: AgentRun) => void;
  onFault: (e: unknown) => void;
  /** Arcazar AI is switched off: what was made is read, stopped or discarded, not kept. */
  off?: boolean;
}

export function RunView({ run, onRun, onFault, off = false }: Props) {
  const server = useAgentsServer();
  const saved = useSaved(onFault);
  /** A Keep, or a Discard (no task), the server asks about once more, with its reasons. */
  const [asked, setAsked] = useState<{ task: number | null; reasons: string[] } | null>(null);
  const [keeping, setKeeping] = useState(false);
  const picture = useCallback(
    (task: number) =>
      server === null ? Promise.reject(new Error("closed")) : server.picture(run.id, task),
    [server, run.id],
  );
  const comparing = useShell((s) => s.comparing);
  const compare = useShell((s) => s.compare);
  // The comparison belongs to this work while it waits: leaving either ends it.
  const waits = run.state === "waiting";
  useEffect(
    () => () => {
      compare(false);
    },
    [compare, run.id, waits],
  );
  if (server === null) return null;
  const askOnce = (task: number | null) => (e: unknown) => {
    if (e instanceof ServerError && e.code === "agents.runtime.confirm_needed") {
      const reasons = (e.details as { reasons?: string[] } | undefined)?.reasons;
      setAsked({ task, reasons: reasons ?? [e.message] });
    } else onFault(e);
  };
  const discard = (confirm: boolean) => {
    setAsked(null);
    onFault(null);
    server.discard(run.id, confirm).then(onRun).catch(askOnce(null));
  };
  const keep = (task: number, confirm: boolean) => {
    setAsked(null);
    if (!saved()) return;
    setKeeping(true);
    server
      .keep(run.id, task, confirm)
      .catch(askOnce(task))
      .finally(() => {
        setKeeping(false);
      });
  };
  const tasks = run.tasks ?? [];
  const busy = isBusy(run);
  const offered = (t: AgentTask) =>
    t.number > 0 && t.option !== null && (t.state === "done" || t.result?.incomplete === true);
  const options = busy ? [] : tasks.filter(offered);
  // At work, every task; afterwards those with no option to look at, each with what it found.
  const listed = busy
    ? tasks
    : tasks.filter((t) => !offered(t) && (t.number > 0 || t.state === "failed"));
  const waiting = run.state === "waiting";
  const onKeep =
    waiting && !keeping && !off
      ? (n: number) => {
          keep(n, false);
        }
      : undefined;
  return (
    <section className="ai-run" data-run={run.id} data-state={run.state} aria-label="This work">
      <div className="ai-row">
        <h2>{RUN_STATE[run.state]}</h2>
        {busy && (
          <Button
            onClick={() => {
              server
                .stop(run.id)
                .then(onRun)
                .catch((e: unknown) => {
                  const unsent = e instanceof ServerError && e.status === 0;
                  onFault(unsent ? new Error(NOT_SENT) : e);
                });
            }}
          >
            Stop
          </Button>
        )}
      </div>
      {inShort(run.request) === run.request ? (
        <p className="ai-quiet">{run.request}</p>
      ) : (
        <details className="ai-quiet">
          <summary>{inShort(run.request)}</summary>
          <p className="ai-method">{run.request}</p>
        </details>
      )}
      {run.headline != null && <p data-headline>{run.headline}</p>}
      {/* Beside the work, an agent's own words are named as such. */}
      {run.summary !== null && (
        <p>
          <Said>{options.length === 0 ? `The agent says: ${run.summary}` : run.summary}</Said>
        </p>
      )}
      {(run.not_looked_at ?? []).map((w) => (
        <p key={w} data-odd>
          Look at this: <Said>{w}</Said>.
        </p>
      ))}
      {run.error !== null && (
        <Notice role="alert" data-error={run.error.code}>
          <Said>{run.error.message}</Said>
        </Notice>
      )}
      {listed.length > 0 && (
        <ul className="ai-tasks" aria-label="Tasks" aria-live="polite">
          {listed.map((t) => (
            <li key={t.number} data-task={t.number} data-state={t.state}>
              <span>{t.number === 0 ? t.agent_name : t.title}</span>
              <span className="ai-quiet">{taskWords(t)}</span>
              {!busy && t.state === "done" && t.result !== null && (
                <div className="ai-found">
                  {/* The words of a single task are the words of the work, shown above. */}
                  <Findings
                    result={
                      t.result.summary === run.summary ? { ...t.result, summary: null } : t.result
                    }
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {waiting && options.length > 1 && (
        <Button
          control="ai.compare"
          pressed={comparing}
          onClick={() => {
            compare(!comparing);
          }}
        >
          {comparing ? "Show on the plan" : "Compare side by side"}
        </Button>
      )}
      {waiting && comparing && (
        <Compare
          tasks={options}
          read={picture}
          onKeep={onKeep}
          onClose={() => {
            compare(false);
            // The button that opened it takes the keyboard back.
            document.querySelector<HTMLElement>('[data-control="ai.compare"]')?.focus();
          }}
        />
      )}
      {options.length > 0 && !comparing && (
        <ul className="ai-options" aria-label="Options">
          {options.map((t) => (
            <OptionCard
              key={t.number}
              task={t}
              read={picture}
              {...(onKeep === undefined ? {} : { onKeep })}
            />
          ))}
        </ul>
      )}
      {asked !== null && (
        <Question label={asked.task === null ? "Discard all?" : "Keep this option?"}>
          <p>Look at this before you {asked.task === null ? "discard" : "keep"} it:</p>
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
      )}
      {off && waiting && (
        <p className="ai-quiet">
          An option can be kept again when Arcazar AI is switched on. You can discard them now.
        </p>
      )}
      {!off && run.can_go_back === true && <GoBack run={run} onFault={onFault} />}
      {waiting && (
        <Button
          onClick={() => {
            discard(false);
          }}
        >
          Discard all
        </Button>
      )}
      {run.source === "outside" ? (
        <p className="ai-quiet">Made by your own assistant.</p>
      ) : (
        <p className="ai-quiet">
          {run.test_model === true && "Test model. "}
          {run.own_plan === true && "Your own Claude plan. "}
          {formatNumber(run.usage?.tokens ?? 0, 0)} of{" "}
          {formatNumber(run.usage?.most_tokens ?? 0, 0)} tokens used.
        </p>
      )}
    </section>
  );
}
