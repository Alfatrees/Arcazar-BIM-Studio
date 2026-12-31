/**
 * B0.8 module E, `web.reports`: the Reports panel. Make a feasibility report of the current
 * option, follow it while it runs, download its PDF or spreadsheet, and see which reports are
 * out of date because the model has changed, and why a report failed, in plain words (R8,
 * R25). Every figure is in the files, made by the server from the core's; the panel shows none.
 * Uses the server's report routes only.
 */
import { Empty, Notice } from "../design/parts.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { save } from "../state/save.js";
import "./reports.css";
import { Button } from "../design/controls.js";
import { planted } from "../panels/PanelBoundary.js";
import { isOff } from "../shell/switches.js";
import { useShell } from "../shell/useShell.js";
import { useSnapshot } from "../state/modelContext.js";
import { ServerError, type ReportRecord } from "../state/server.js";
import { latestOnly } from "./latestOnly.js";
import { useReportsServer } from "./reportsContext.js";

const WAIT_MS = 2000;
const OFF = "server.reports.switched_off";
const OFF_TEXT = "Reports are switched off for this account.";

const STATE_TEXT: Record<ReportRecord["state"], string> = {
  running: "Being made",
  done: "Ready",
  failed: "Failed",
  "out of date": "Out of date: the model has changed since",
};

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** `again` changes when a report may have been made elsewhere: the list is then read again. */
export function ReportsPanel({ again = 0 }: { again?: number }) {
  if (planted("web.reports.panel")) throw new Error("A fault planted by a test.");
  const server = useReportsServer();
  const [reports, setReports] = useState<ReportRecord[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  /** Why the list could not be read. */
  const [unread, setUnread] = useState<string | null>(null);
  const [off, setOff] = useState(isOff("web.reports"));

  const fault = useCallback((e: unknown) => {
    if (e instanceof ServerError && e.code === OFF) setOff(true);
    else setNote(e instanceof Error ? e.message : String(e));
  }, []);

  const missed = useCallback((e: unknown) => {
    if (e instanceof ServerError && e.code === OFF) setOff(true);
    else setUnread(e instanceof Error ? e.message : String(e));
  }, []);

  // Reads can overlap (one on each saved change): only the latest one's answer is shown.
  const list = useMemo(
    () => (server === null ? null : latestOnly(() => server.list(), setReports)),
    [server],
  );
  const read = useCallback(async () => {
    if (list === null || off) return;
    await list();
    setUnread(null);
  }, [list, off]);

  // Read on opening, and again each time a change to the model is saved: the server then
  // lists an earlier report as out of date (R8).
  const model = useSnapshot()?.revision;
  const saved = useShell((s) => s.link.unsent === 0);
  useEffect(() => {
    if (saved) read().catch(missed);
  }, [read, missed, model, saved, again]);

  // While a report is being made, look again every two seconds.
  const running = reports?.some((r) => r.state === "running") ?? false;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      read().catch(missed);
    }, WAIT_MS);
    return () => {
      clearInterval(timer);
    };
  }, [running, read, missed]);

  if (off)
    return (
      <div className="reports-panel" data-reports-off>
        <p className="panel-note">{OFF_TEXT}</p>
      </div>
    );

  const start = () => {
    if (server === null) return;
    setNote(null);
    server.start().then(read).catch(fault);
  };
  const download = (report: string, kind: "pdf" | "xlsx") => {
    if (server === null) return;
    server
      .file(report, kind)
      .then((blob) => {
        save(blob, `feasibility-report.${kind}`);
      })
      .catch(fault);
  };

  return (
    <div className="reports-panel">
      <p className="panel-note">
        A feasibility report of the design as it is now: the figures, each rule with its clause, and
        the drawings.
      </p>
      <div className="reports-actions">
        <Button tone="accent" control="reports.make" onClick={start}>
          Make report
        </Button>
      </div>
      {note !== null && <Notice>{note}</Notice>}
      {unread !== null && (
        <Notice>
          The reports cannot be read just now. Your design is kept. {unread}
          <div className="actions">
            <Button
              onClick={() => {
                setUnread(null);
                read().catch(missed);
              }}
            >
              Try again
            </Button>
          </div>
        </Notice>
      )}
      {reports === null && unread === null && saved && (
        <p className="panel-note">Reading the reports…</p>
      )}
      {reports !== null && reports.length === 0 && (
        <Empty>No report yet. Make one of the current option.</Empty>
      )}
      {reports !== null && reports.length > 0 && (
        <ul className="reports-list" aria-label="Reports">
          {reports.map((r) => (
            <li key={r.id} data-report={r.id} data-state={r.state}>
              <div className="reports-row">
                <span data-varies>{when(r.created_at)}</span>
                <span className={r.state === "out of date" ? "reports-stale" : "reports-state"}>
                  {STATE_TEXT[r.state]}
                </span>
              </div>
              {r.state === "failed" && r.error !== null && (
                <p className="reports-error" data-error={r.error.code}>
                  {r.error.message}
                </p>
              )}
              {(r.state === "done" || r.state === "out of date") && (
                <div className="reports-actions">
                  <Button
                    label="Download the PDF"
                    onClick={() => {
                      download(r.id, "pdf");
                    }}
                  >
                    PDF
                  </Button>
                  <Button
                    label="Download the spreadsheet"
                    onClick={() => {
                      download(r.id, "xlsx");
                    }}
                  >
                    Spreadsheet
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
