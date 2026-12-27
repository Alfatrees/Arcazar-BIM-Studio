/**
 * B0.6 module J (R7, R23): starts rule research for a place and building category, follows the
 * job, and shows its report: what was found, each with a checked source, and what was not
 * found with the reason. The sheet found is stored in the library only when the person says so;
 * every value in it stays unverified until confirmed.
 */
import { Notice, TextInput } from "../design/parts.js";
import { useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import { formatNumber } from "../format.js";
import type { ResearchReport } from "../state/server.js";
import { useRulesServer } from "./rulesContext.js";
import { keyLabel } from "./view.js";

const WAIT_MS = 2000;

type Run =
  | { state: "idle" }
  | { state: "running"; job: string }
  | { state: "done"; report: ResearchReport }
  | { state: "failed"; message: string };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Why the research ended before its last topic: at a cap, or since the AI model could not go on. */
function stopped(code: string | null): string {
  if (code === null) return "";
  if (code === "server.research.time_over") return " The research stopped: its time was over.";
  return code.endsWith("_reached")
    ? " The research stopped at its budget."
    : " The research stopped early: the AI model could not go on.";
}

export function Research({ refresh }: { refresh: () => void }) {
  const server = useRulesServer();
  const [ask, setAsk] = useState({ state: "", city: "", category: "" });
  const [run, setRun] = useState<Run>({ state: "idle" });
  const [stored, setStored] = useState(false);
  const job = run.state === "running" ? run.job : null;

  useEffect(() => {
    if (server === null || job === null) return;
    let live = true;
    const stillLive = () => live;
    const look = () => {
      server
        .job(job)
        .then(async (j) => {
          if (!live) return;
          if (j.state === "succeeded") {
            const report = await server.report(job);
            // Read again after the wait: the panel may have closed meanwhile.
            if (stillLive()) setRun({ state: "done", report });
          } else if (j.state === "failed" || j.state === "cancelled")
            setRun({ state: "failed", message: j.error ?? "The research job did not finish." });
          else timer = setTimeout(look, WAIT_MS);
        })
        .catch((e: unknown) => {
          if (live) setRun({ state: "failed", message: message(e) });
        });
    };
    let timer = setTimeout(look, WAIT_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [server, job]);

  const field = (name: keyof typeof ask, label: string) => (
    <label>
      {label}
      <TextInput
        value={ask[name]}
        onChange={(e) => {
          setAsk({ ...ask, [name]: e.target.value });
        }}
      />
    </label>
  );
  const ready = ask.state.trim() !== "" && ask.city.trim() !== "" && ask.category.trim() !== "";
  const start = () => {
    if (server === null) return;
    if (!ready) {
      setRun({ state: "failed", message: "Type the state, the city and the building category." });
      return;
    }
    setStored(false);
    server
      .research({ state: ask.state.trim(), city: ask.city.trim(), category: ask.category.trim() })
      .then(
        (id) => {
          setRun({ state: "running", job: id });
        },
        (e: unknown) => {
          setRun({ state: "failed", message: message(e) });
        },
      );
  };

  return (
    <div className="rules-research" aria-label="Research a sheet">
      <h3>Research a sheet</h3>
      <div className="rules-research-fields">
        {field("state", "State")}
        {field("city", "City")}
        {field("category", "Building category")}
      </div>
      <Button onClick={start}>Start research</Button>
      {run.state === "running" && (
        <Notice>Researching. Each value found is checked against its source.</Notice>
      )}
      {run.state === "failed" && <Notice>{run.message}</Notice>}
      {run.state === "done" && (
        <div className="rules-report" data-research-report>
          <p className="panel-note">
            {run.report.sheet === null
              ? "No value was found with a source that holds it."
              : "Values found with a checked source. Each stays unverified until you confirm it."}
            {stopped(run.report.stopped)} Model calls: {formatNumber(run.report.usage.calls, 0)},
            tokens: {formatNumber(run.report.usage.tokens, 0)}.
          </p>
          {run.report.not_found.length > 0 && (
            <ul aria-label="Not found">
              {run.report.not_found.map((m, i) => (
                <li key={i} data-not-found={m.key}>
                  {keyLabel(m.key)}: {m.reason}
                </li>
              ))}
            </ul>
          )}
          {run.report.sheet !== null && !stored && (
            <Button
              tone="accent"
              onClick={() => {
                server?.store(run.report.sheet).then(
                  () => {
                    setStored(true);
                    refresh();
                  },
                  (e: unknown) => {
                    setRun({ state: "failed", message: message(e) });
                  },
                );
              }}
            >
              Store in your library
            </Button>
          )}
          {stored && <p className="panel-note">Stored in your library.</p>}
        </div>
      )}
    </div>
  );
}
