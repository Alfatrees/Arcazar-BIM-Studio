/**
 * B0.29 R16: the log of Arcazar AI in this project: every run, task, question to a model, call of
 * a tool, error and refusal, newest first; searched by agent, kind and time, and saved as a table.
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "../design/controls.js";
import { Checkbox, FormRow, Notice, Select, TextInput } from "../design/parts.js";
import { save } from "../state/save.js";
import type { AiLogLine, AiLogWanted, ServerClient } from "../state/server.js";
import { useAgentNames } from "./useAgentNames.js";
import { useTask } from "./useTask.js";
import { providerWords, toolWords } from "./words.js";

const KIND: Record<AiLogLine["kind"], string> = {
  run: "Runs",
  task: "Tasks",
  model: "Questions to a model",
  tool: "Tools",
  server: "Tool servers",
};
const OUTCOME: Record<string, string> = {
  ok: "Answered",
  reserved: "Asked, no answer yet",
  lost: "No answer was saved",
  running: "Under way",
  waiting: "Waiting",
  done: "Done",
  finished: "Finished",
  kept: "Kept",
  discarded: "Discarded",
  stopped: "Stopped",
  failed: "Failed",
  refused: "Refused",
};
const at = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "short", timeStyle: "medium" });

/** Midnight of a day on the person's own clock, `days` later. */
function midnight(day: string, days = 0): string | undefined {
  const [y, m, d] = day.split("-").map(Number);
  if (y === undefined || m === undefined || d === undefined) return undefined;
  return new Date(y, m - 1, d + days).toISOString();
}

function what(line: AiLogLine): string {
  if (line.kind === "run")
    return line.what === "outside" ? "A connection of your own assistant" : "A run";
  if (line.kind === "task") return "A task";
  if (line.kind === "model") {
    // The provider, then its model.
    const [provider = "", ...model] = line.what.split(" ");
    const name = model.join(" ");
    return `Question to a model: ${name === provider ? "" : `${name}. `}${providerWords(provider)}`;
  }
  return toolWords(line.what);
}

interface Props {
  server: ServerClient;
  project: string;
}

export function AiLog({ server, project }: Props) {
  const [agent, setAgent] = useState("");
  const [kind, setKind] = useState<"" | AiLogLine["kind"]>("");
  const [wrong, setWrong] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [lines, setLines] = useState<AiLogLine[] | null>(null);
  const [more, setMore] = useState<string | null>(null);
  const [agents, setAgents] = useState<string[]>([]);
  const { note, busy, run } = useTask();
  const nameOf = useAgentNames(server, project);

  const since = midnight(from);
  const until = midnight(to, 1);
  const wanted: AiLogWanted = {
    ...(agent === "" ? {} : { agent }),
    ...(kind === "" ? {} : { kind }),
    ...(wrong ? { wrong } : {}),
    ...(since === undefined ? {} : { since }),
    ...(until === undefined ? {} : { until }),
  };
  const asked = JSON.stringify(wanted);
  // An answer to an earlier choice never stands under a later one.
  const latest = useRef(asked);
  latest.current = asked;
  const still = () => latest.current === asked;
  const look = () =>
    run(async () => {
      const found = await server.aiLog(project, wanted);
      if (!still()) return null;
      setLines(found.lines);
      setMore(found.more);
      setAgents(found.agents);
      return null;
    }, still);
  useEffect(() => {
    // The lines of another choice do not stand under this one, also when no answer comes.
    setLines(null);
    setMore(null);
    void look();
  }, [server, project, asked]);

  return (
    <>
      <section className="settings-card" aria-label="What to show">
        <div className="log-wanted">
          <FormRow label="Agent">
            <Select
              value={agent}
              onChange={(e) => {
                setAgent(e.currentTarget.value);
              }}
            >
              <option value="">All</option>
              {agents.map((a) => (
                <option key={a} value={a}>
                  {nameOf(a)}
                </option>
              ))}
            </Select>
          </FormRow>
          <FormRow label="Kind">
            <Select
              value={kind}
              onChange={(e) => {
                setKind(e.currentTarget.value as typeof kind);
              }}
            >
              <option value="">All</option>
              {Object.entries(KIND).map(([k, words]) => (
                <option key={k} value={k}>
                  {words}
                </option>
              ))}
            </Select>
          </FormRow>
          <FormRow label="From">
            <TextInput
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                setFrom(e.currentTarget.value);
              }}
            />
          </FormRow>
          <FormRow label="To">
            <TextInput
              type="date"
              value={to}
              min={from}
              onChange={(e) => {
                setTo(e.currentTarget.value);
              }}
            />
          </FormRow>
        </div>
        <Checkbox checked={wrong} onChange={setWrong}>
          Only what failed or was refused
        </Checkbox>
        <div className="actions">
          <Button ready={!busy} onClick={() => void look()}>
            Look again
          </Button>
          <Button
            ready={!busy && lines !== null && lines.length > 0}
            onClick={() =>
              void run(async () => {
                save(await server.aiLogFile(project, wanted), "ai-log.csv");
                return "What is chosen here is saved as a table.";
              })
            }
          >
            Save as a table
          </Button>
        </div>
      </section>
      {note !== null && <Notice role={note.role}>{note.words}</Notice>}
      {lines === null && note === null && <Notice>Looking.</Notice>}
      {lines?.length === 0 && <p>Nothing of this kind was done in this time.</p>}
      {lines !== null && lines.length > 0 && (
        <ol className="log-lines" aria-label="The log, newest first">
          {lines.map((x) => (
            <li key={x.id} data-kind={x.kind} data-outcome={x.outcome}>
              <span className="log-what">{what(x)}</span>
              <span>{OUTCOME[x.outcome] ?? x.outcome}</span>
              <span className="ai-quiet">{nameOf(x.agent)}</span>
              <span className="ai-quiet">{at(x.at)}</span>
              {x.tokens_in !== null && x.tokens_out !== null && (
                <span className="ai-quiet log-wide">
                  {x.tokens_in.toLocaleString()} tokens in, {x.tokens_out.toLocaleString()} out
                </span>
              )}
              {x.reason !== null && <span className="log-wide">{x.reason}</span>}
            </li>
          ))}
        </ol>
      )}
      {more !== null && (
        <Button
          ready={!busy}
          onClick={() =>
            void run(async () => {
              const next = await server.aiLog(project, wanted, more);
              if (!still()) return null;
              setLines([...(lines ?? []), ...next.lines]);
              setMore(next.more);
              return null;
            }, still)
          }
        >
          Show older lines
        </Button>
      )}
    </>
  );
}
