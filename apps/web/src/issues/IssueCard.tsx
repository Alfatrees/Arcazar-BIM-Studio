/**
 * B0.9 `web.issues`: one issue, opened: what was found, what was expected, and its repair with
 * what it would change. Nothing changes before Keep (R3, R13).
 */
import { useEffect, useRef, useState } from "react";
import { Said } from "../agents/Said.js";
import { Button } from "../design/controls.js";
import { FormRow, Notice, TextInput } from "../design/parts.js";
import { shellStore } from "../shell/useShell.js";
import type { Issue, IssueDetail } from "../state/server.js";
import type { IssuesServer } from "./issuesContext.js";
import { markOf, useIssues } from "./store.js";
import { elementOf, KIND, SEVERITY, STATE, title, when } from "./words.js";

interface Props {
  issue: Issue;
  server: IssuesServer;
  /** Whether the design is on the screen, so that an element can be shown in it. */
  drawn: boolean;
}

export function IssueCard({ issue, server, drawn }: Props) {
  const [detail, setDetail] = useState<IssueDetail | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { id, state } = issue;
  const mark = useIssues((s) => markOf(s.list));
  const inUse = useIssues((s) => s.list?.option ?? null);
  const [leaving, setLeaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  /** The control of this card that has the focus, or had it when it was taken away. */
  const held = useRef<Element | null>(null);
  useEffect(() => {
    // Opened from a row that is gone now: the keyboard goes on from the card.
    if (document.activeElement === document.body) heading.current?.focus();
  }, []);
  useEffect(() => {
    if (held.current === null || held.current.isConnected) return;
    held.current = null;
    if (document.activeElement === document.body) heading.current?.focus();
  });
  useEffect(() => {
    let live = true;
    server.one(id).then(
      (d) => {
        if (live) setDetail(d);
      },
      (e: unknown) => {
        if (live) setNote(e instanceof Error ? e.message : String(e));
      },
    );
    return () => {
      live = false;
    };
  }, [server, id, mark]);

  /** One act of the person at a time; the list is read again after it, also after a refusal. */
  const act = (what: () => Promise<void>) => () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    what()
      .then(
        () => {
          setReason(null);
          setLeaving(false);
        },
        (e: unknown) => {
          setNote(e instanceof Error ? e.message : String(e));
        },
      )
      .finally(() => {
        setBusy(false);
        useIssues.getState().readAgain();
      });
  };

  const { found, expected, needs, earlier } = issue.evidence;
  const repair = detail?.repairs[0];
  const waits = state === "proposed" && repair?.state === "proposed" ? repair : undefined;
  // Only the design in use can be left for the one before it: see `option_from` on the server.
  const before = earlier !== null && issue.option === inUse ? earlier : null;
  const element = drawn ? elementOf(issue) : null;
  const asks = ["open", "reopened", "partly fixed", "not fixed"].includes(state);
  return (
    <section
      className="issues-one"
      data-issue={issue.number}
      data-state={state}
      onFocus={(e) => {
        held.current = e.target;
      }}
      onBlur={(e) => {
        if (e.target.isConnected) held.current = null;
      }}
    >
      <h3 ref={heading} tabIndex={-1}>
        <Said>{title(issue)}</Said>
      </h3>
      <p className="issues-quiet">
        {SEVERITY[issue.severity]}. Issue {issue.number}, {STATE[state]}. {KIND[issue.kind]}.
      </p>
      <dl className="issues-proof">
        <dt>Found</dt>
        <dd>
          <Said>{found}</Said>
        </dd>
        <dt>Expected</dt>
        <dd>
          <Said>{expected}</Said>
        </dd>
      </dl>
      {state === "fixing" && <Notice>Working out a repair. Nothing has changed yet.</Notice>}
      {waits !== undefined && (
        <Notice>
          <p data-repair-words>
            <Said>{waits.act?.words ?? ""}</Said>.
          </p>
          <p>
            <Said>{waits.after?.words ?? ""}</Said>
          </p>
          <p>Nothing changes until you keep it.</p>
        </Notice>
      )}
      {asks && repair?.state === "not fixed" && repair.reason !== null && (
        <Notice>
          <Said>{repair.reason}</Said>
        </Notice>
      )}
      {asks && issue.repairable !== "yes" && needs !== null && (
        <p className="issues-quiet">
          <Said>{`${issue.repairable === "partly" ? "It can be repaired in part. It would still take" : "It cannot be repaired here. It would take"}: ${needs}`}</Said>
        </p>
      )}
      {note !== null && <Notice role="alert">{note}</Notice>}
      <div className="actions">
        {waits !== undefined && (
          <>
            <Button tone="accent" ready={!busy} onClick={act(() => server.keep(waits.id))}>
              Keep
            </Button>
            <Button ready={!busy} onClick={act(() => server.refuse(waits.id))}>
              Refuse
            </Button>
          </>
        )}
        {asks && issue.repairable !== "no" && (
          <Button tone="accent" ready={!busy} onClick={act(() => server.fix(id))}>
            Fix and report
          </Button>
        )}
        {asks && before !== null && !leaving && (
          <Button
            onClick={() => {
              setLeaving(true);
            }}
          >
            Open the design as it was before
          </Button>
        )}
        {element !== null && (
          <Button
            tone="quiet"
            onClick={() => {
              shellStore.getState().select(element);
            }}
          >
            Show the element
          </Button>
        )}
        {asks && reason === null && (
          <Button
            tone="quiet"
            onClick={() => {
              setReason("");
            }}
          >
            Dismiss
          </Button>
        )}
        {state === "dismissed" && (
          <Button ready={!busy} onClick={act(() => server.reopen(id))}>
            Open again
          </Button>
        )}
      </div>
      {asks && before !== null && leaving && (
        <Notice>
          <p data-leaving>
            The project will open as it was before change {before + 1}, as a new option. Everything
            done from change {before + 1} on stays in the option you leave, and is not shown any
            more. Changes not yet sent from this computer are added to the new option.
          </p>
          <div className="actions">
            <Button ready={!busy} onClick={act(() => server.openEarlier(id))}>
              Open it
            </Button>
            <Button
              tone="quiet"
              onClick={() => {
                setLeaving(false);
              }}
            >
              Stay here
            </Button>
          </div>
        </Notice>
      )}
      {asks && reason !== null && (
        <form
          className="issues-dismiss"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim() !== "") act(() => server.dismiss(id, reason.trim()))();
          }}
        >
          <FormRow label="Why is this no fault?">
            <TextInput
              autoFocus
              value={reason}
              maxLength={1000}
              onChange={(e) => {
                setReason(e.currentTarget.value);
              }}
            />
          </FormRow>
          <div className="actions">
            <Button type="submit" ready={!busy && reason.trim() !== ""}>
              Dismiss it
            </Button>
            <Button
              tone="quiet"
              onClick={() => {
                setReason(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
      {detail !== null && (
        <details className="issues-past">
          <summary>What happened</summary>
          <ol>
            {detail.messages.map((m) => (
              <li key={m.row}>
                <span className="issues-quiet" data-varies>
                  {when(m.at)}
                </span>{" "}
                <Said>{m.words}</Said>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
