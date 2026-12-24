/**
 * B0.9 `web.issues`: the Issues panel (drawings 16 and 17): the issues of the self-audit, Ready
 * to submit, and the repair log. If the issues cannot be read, or the self-audit is off, it says
 * so in one line, and the rest of the screen goes on (R25).
 */
import { useState } from "react";
import { Said } from "../agents/Said.js";
import { Button } from "../design/controls.js";
import { Empty, ListItem, Notice } from "../design/parts.js";
import { Tabs } from "../design/Tabs.js";
import { planted } from "../panels/PanelBoundary.js";
import { useShell } from "../shell/useShell.js";
import type { Issue } from "../state/server.js";
import { IssueCard } from "./IssueCard.js";
import { useIssuesServer } from "./issuesContext.js";
import "./issues.css";
import { Ready } from "./Ready.js";
import { Repairs } from "./Repairs.js";
import { isOpen, useIssues, type IssuesView } from "./store.js";
import { SEVERITY, STATE, title, when } from "./words.js";

const TABS = [
  { id: "issues", label: "Issues" },
  { id: "ready", label: "Ready to submit" },
  { id: "repairs", label: "Repairs" },
];
export const UNAVAILABLE = "Issues cannot be shown just now. Your work is not affected.";

interface PanelProps {
  /** False where the design does not open: nothing can be shown in it. */
  drawn?: boolean;
  /** Changes with the design. */
  revision?: unknown;
  /** False while it stands behind Rules or Reports. */
  shown?: boolean;
}

export function IssuesPanel({ drawn = true, revision, shown = true }: PanelProps) {
  if (planted("web.issues.panel")) throw new Error("A fault planted by a test.");
  const server = useIssuesServer();
  const view = useIssues((s) => s.view);
  // The server's design is the one on the screen only when nothing is on its way to it.
  const settled = useShell((s) => s.link.unsent === 0) || !drawn;
  if (server === null) return null;
  return (
    <div className="issues-panel">
      <Tabs
        kind="body"
        label="Issues panel"
        selected={view}
        onSelect={(id) => {
          useIssues.getState().show(id as IssuesView);
        }}
        items={TABS}
      />
      {view === "issues" && <List drawn={drawn} />}
      {view === "ready" && <Ready server={server} revision={revision} shown={shown && settled} />}
      {view === "repairs" && <Repairs server={server} />}
    </div>
  );
}

function Row({ issue }: { issue: Issue }) {
  return (
    <li>
      <ListItem
        className="issues-row"
        data-issue-row={issue.number}
        data-state={issue.state}
        onClick={() => {
          useIssues.getState().choose(issue.id);
        }}
      >
        <Said>{title(issue)}</Said>
        <span className="issues-quiet">
          {SEVERITY[issue.severity]}. Issue {issue.number}, {STATE[issue.state]}
        </span>
      </ListItem>
    </li>
  );
}

function List({ drawn }: { drawn: boolean }) {
  const server = useIssuesServer();
  const { list, fault, run, chosen } = useIssues();
  /** What was said to "Look now", until an audit after it has ended. */
  const [note, setNote] = useState<{ words: string; before: string | null } | null>(null);
  if (server === null) return null;
  if (fault !== null)
    return (
      <Notice data-fault="web.issues.unavailable">
        {UNAVAILABLE} {fault}
      </Notice>
    );
  if (list === null) return <p className="issues-quiet">Reading the issues.</p>;
  if (!list.audit.on)
    return (
      <Notice data-issues-off>
        {list.audit.by_operator
          ? "The self-audit is switched off for now by those who run the application."
          : "The self-audit is switched off. It is switched on again in Settings, Notifications."}
      </Notice>
    );
  const last = list.audit.last;
  const mine = list.issues.filter((i) => run === null || i.subject === run);
  const one = list.issues.find((i) => i.id === chosen);
  const open = mine.filter((i) => isOpen(i) && i !== one);
  const past = mine.filter((i) => !isOpen(i) && i !== one);
  const before = last?.began_at ?? null;
  const look = () => {
    setNote(null);
    server.audit().then(
      () => {
        setNote({ words: "The self-audit is asked for. What it finds appears here.", before });
        useIssues.getState().readAgain();
      },
      (e: unknown) => {
        setNote({ words: e instanceof Error ? e.message : String(e), before });
      },
    );
  };
  return (
    <>
      <div className="issues-head">
        <span className="issues-quiet" data-audit={last?.state ?? "none"} data-varies>
          {last === null
            ? "Not looked at yet"
            : last.state === "running"
              ? "Looking now"
              : `Looked at ${when(last.finished_at ?? last.began_at)}`}
        </span>
        <Button onClick={look}>Look now</Button>
      </div>
      {note !== null && note.before === before && <Notice>{note.words}</Notice>}
      {run !== null && (
        <div className="issues-head">
          <span>Issues of one agent run</span>
          <Button
            tone="quiet"
            onClick={() => {
              useIssues.getState().ofRun(null);
            }}
          >
            Show all
          </Button>
        </div>
      )}
      {one !== undefined && <IssueCard key={one.id} issue={one} server={server} drawn={drawn} />}
      {open.length > 0 && (
        <section className="issues-part">
          {one !== undefined && <h3>Also open</h3>}
          <ul className="issues-rows" aria-label="Open issues">
            {open.map((i) => (
              <Row key={i.id} issue={i} />
            ))}
          </ul>
        </section>
      )}
      {open.length === 0 && one === undefined && (
        <Empty>
          {run === null
            ? last === null
              ? "No issues yet. The self-audit looks a minute after you pause."
              : "No open issues."
            : list.audit.seen.includes(run)
              ? "The self-audit found nothing wrong with this run."
              : "No issue is kept of this run. The last self-audit did not look at it."}
        </Empty>
      )}
      {past.length > 0 && (
        <details className="issues-past">
          <summary>Fixed or dismissed: {past.length}</summary>
          <ul className="issues-rows" aria-label="Fixed or dismissed issues">
            {past.map((i) => (
              <Row key={i.id} issue={i} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
