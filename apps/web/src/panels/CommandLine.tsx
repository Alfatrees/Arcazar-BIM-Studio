/**
 * The command line panel (D-045): every action by people and agents, in order, with its author,
 * time, plain words, exact form (behind a closed "Exact form", B0.18 D-130) and result, filtered
 * by author. Clicking an entry selects the object it touched. The entries come from an `ActionLog`: the live feed from the core's history
 * and the server arrives in T20a; until then the workspace passes an empty log.
 * An agent's entry leads to the issues of its run (B0.9 R35). Typing commands arrives in B1.
 */
import { ListItem } from "../design/parts.js";
import { useState, useSyncExternalStore } from "react";
import { Button, SegmentedControl } from "../design/controls.js";
import { useOnScreen } from "../design/planned.js";
import { greyed } from "../design/Tooltip.js";
import { control } from "../shell/commands.js";

/** One action, as the command line shows it. */
export interface ActionEntry {
  sequence: number;
  author: string;
  authorKind: "person" | "agent";
  /** The time, already formatted for the reader. */
  time: string;
  words: string;
  /** The exact command or query, as JSON text. */
  exact: string;
  /** The author's identities, person and agent run, as JSON text: the audit form (D-045). */
  by: string;
  result: string;
  /** The object the action touched, if any. */
  objectId?: string;
}

/** Where the command line reads its entries from. */
export interface ActionLog {
  entries: () => readonly ActionEntry[];
  subscribe: (listener: () => void) => () => void;
}

/** A log with fixed entries: empty in the workspace until T20a, filled in tests. */
export function fixedActionLog(entries: readonly ActionEntry[] = []): ActionLog {
  return { entries: () => entries, subscribe: () => () => undefined };
}

type Filter = "all" | "person" | "agent";

interface CommandLineProps {
  log: ActionLog;
  onSelect: (id: string) => void;
  /** Opens the issues of the agent run that made this change. */
  onRunIssues: (sequence: number) => void;
}

export function CommandLine({ log, onSelect, onRunIssues }: CommandLineProps) {
  const entries = useSyncExternalStore(log.subscribe, log.entries);
  const [filter, setFilter] = useState<Filter>("all");
  const typed = control("panels.command-line.typed-commands-with-completion-revert-one-action");
  const audits = control("panels.command-line.links-to-agent-run-audits");
  const onScreen = useOnScreen();
  const shown = entries.filter((e) => filter === "all" || e.authorKind === filter);
  return (
    <div className="command-line">
      <div className="command-tools">
        <SegmentedControl
          label="Show actions by"
          value={filter}
          onChange={setFilter}
          segments={[
            { value: "all", label: "Everyone" },
            { value: "person", label: "People" },
            { value: "agent", label: "Agents" },
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <p className="panel-note">
          No actions yet. Every change made by you or by an agent is listed here, in order.
        </p>
      ) : (
        <ol className="action-list" aria-label="Actions">
          {shown.map((e) => (
            <li key={e.sequence}>
              <ListItem
                className="action-entry"
                onClick={() => {
                  if (e.objectId !== undefined) onSelect(e.objectId);
                }}
              >
                <span className="action-time">{e.time}</span>
                <span className="action-author">{e.author}</span>
                <span className="action-words">{e.words}</span>
                <span className="action-result">{e.result}</span>
              </ListItem>
              {/* The exact form, for audit (D-045), one click away and closed at first, so the
                  history a person reads names nothing by a code (B0.18 R29, D-130). */}
              {e.authorKind === "agent" && (
                <Button
                  tone="quiet"
                  control={audits.id}
                  onClick={() => {
                    onRunIssues(e.sequence);
                  }}
                >
                  {audits.label}
                </Button>
              )}
              <details className="action-details">
                <summary className="action-summary">Exact form</summary>
                <code className="action-exact">{e.exact}</code>
                <code className="action-by">{e.by}</code>
              </details>
            </li>
          ))}
        </ol>
      )}
      {onScreen(typed.phase) && (
        <div
          className="command-input is-later"
          role="textbox"
          tabIndex={0}
          aria-label={typed.label}
          data-control={typed.id}
          {...greyed(typed.label, typed.phase)}
        >
          {typed.label}: arrives in {typed.phase}
        </div>
      )}
    </div>
  );
}
