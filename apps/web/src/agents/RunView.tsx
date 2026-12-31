/**
 * B0.7 module D: one run: what each agent is doing, Stop; then the options, Keep and Discard.
 */
import { Notice } from "../design/parts.js";
import { useCallback, useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import { formatNumber } from "../format.js";
import { useProposal } from "../state/proposal.js";
import { ServerError, type AgentRun } from "../state/server.js";
import { useAgentsServer } from "./agentsContext.js";
import { Compare } from "./Compare.js";
import { Findings } from "./Findings.js";
import { OptionCard } from "./OptionCard.js";
import { openSettings } from "../shell/settingsPath.js";
import { useShell } from "../shell/useShell.js";
import {
  inShort,
  isBusy,
  NO_WORK,
  noWork,
  offered,
  runWords,
  taskWords,
  together,
} from "./words.js";
import { useChoice, useSaved } from "./useChoice.js";
import { Said, SaidInShort } from "./Said.js";

/** A cap in rupees that the person confirmed: it can be raised in the settings (B0.29 R19). A run
 * may also stop at a limit in tokens, with the same code, and no cap lifts that. */
const atCap = ({ code, message }: { code: string; message: string }) =>
  code === "server.gateway.day_reached" ||
  code === "server.gateway.month_reached" ||
  (code === "server.gateway.budget_reached" && message.includes("₹"));
const NOT_SENT =
  "Stop could not be sent: the server cannot be reached. The agents may still be at work.";

/** Ends the work of the agents, from the run's own view and from the folded chat (B0.24 R4). */
export function StopRun({
  run,
  onRun,
  onFault,
}: {
  run: AgentRun;
  onRun: (run: AgentRun) => void;
  onFault: (e: unknown) => void;
}) {
  const server = useAgentsServer();
  if (server === null) return null;
  return (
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
  );
}

/** Takes a Keep back. What was kept stays with its run, and can be kept again. */
export function GoBack({ run, onFault }: { run: AgentRun; onFault: (e: unknown) => void }) {
  const server = useAgentsServer();
  const saved = useSaved(onFault);
  const [going, setGoing] = useState(false);
  if (server === null) return null;
  return (
    <div className="ai-confirm" data-go-back>
      <p>
        You are on the option you kept from “{inShort(run.request)}”. Go back, and every option of
        that work waits for your choice again. What you drew since stays with the option you kept.
      </p>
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
  const { keep, discard, keeping, question } = useChoice(run, onRun, onFault);
  const ghost = useProposal((x) => (x.shown?.run === run.id ? x.shown : null));
  const picture = useCallback(
    (task: number) =>
      server === null ? Promise.reject(new Error("closed")) : server.picture(run.id, task),
    [server, run.id],
  );
  const comparing = useShell((s) => s.comparing);
  const compare = useShell((s) => s.compare);
  const newScreen = useShell((s) => s.newScreen);
  // The comparison belongs to this work while it waits: leaving either ends it.
  const waits = run.state === "waiting";
  useEffect(
    () => () => {
      compare(false);
    },
    [compare, run.id, waits],
  );
  if (server === null) return null;
  const tasks = run.tasks ?? [];
  const busy = isBusy(run);
  const options = busy ? [] : tasks.filter(offered);
  // At work, every task; afterwards those with no option to look at, each with what it found.
  const listed = busy
    ? tasks
    : tasks.filter((t) => !offered(t) && (t.number > 0 || t.state === "failed"));
  const waiting = run.state === "waiting";
  // On the new screen the chat stands under the table, and leaves it the room (B0.26 F25).
  const besideTable = newScreen && waiting && comparing;
  const onKeep =
    waiting && !keeping && !off
      ? (n: number) => {
          keep(n, false);
        }
      : undefined;
  return (
    <section className="ai-run" data-run={run.id} data-state={run.state} aria-label="This work">
      <div className="ai-row">
        <h2>{runWords(run)}</h2>
        {busy && <StopRun run={run} onRun={onRun} onFault={onFault} />}
      </div>
      {run.trial != null && (
        <p>
          A try of {tasks.find((t) => t.agent === run.trial)?.agent_name ?? "an agent"}, as it was
          being written. The agent itself is not changed by it.
        </p>
      )}
      {inShort(run.request) === run.request ? (
        <p className="ai-quiet">{run.request}</p>
      ) : (
        <details className="ai-quiet">
          <summary>{inShort(run.request)}</summary>
          <p className="ai-method">{run.request}</p>
        </details>
      )}
      {run.headline != null && <p data-headline>{run.headline}</p>}
      {run.explanation != null && (
        <SaidInShort before="The agent says: ">{run.explanation}</SaidInShort>
      )}
      {noWork(run) && <p data-no-work>{NO_WORK}</p>}
      {/* Beside the work, an agent's own words are named as such. */}
      {run.summary !== null && !besideTable && (
        <SaidInShort {...(options.length === 0 ? { before: "The agent says: " } : {})}>
          {run.summary}
        </SaidInShort>
      )}
      {together(run.not_looked_at ?? []).map((w) => (
        <p key={w} data-odd>
          Look at this: <Said>{w}</Said>.
        </p>
      ))}
      {run.error !== null && (
        <Notice role="alert" data-error={run.error.code}>
          <Said>{run.error.message}</Said>
        </Notice>
      )}
      {newScreen && run.error !== null && atCap(run.error) && (
        <Button
          onClick={() => {
            openSettings("limits", "caps");
          }}
        >
          Change the caps
        </Button>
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
      {waiting && (options.length > 1 || ghost !== null) && (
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
          stands={ghost?.difference.before ?? null}
          ratios={newScreen}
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
              {...(waiting && newScreen ? { ghostOf: run.id } : {})}
              {...(onKeep === undefined ? {} : { onKeep })}
            />
          ))}
        </ul>
      )}
      {question}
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
