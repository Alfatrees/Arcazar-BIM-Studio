/**
 * B0.7 module D: the Log tab: what one agent did in this project and when, newest first. Kept in
 * the background; shown only here, when asked for.
 */
import { Empty, FormRow, Select } from "../design/parts.js";
import { useEffect, useState } from "react";
import type { AgentCall, AgentRecord } from "../state/server.js";
import { useAgentsServer } from "./agentsContext.js";
import { toolWords } from "./words.js";

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "short", timeStyle: "medium" });

/** The name the server logs the person's own assistants under. */
const OUTSIDE = "outside-assistant";

export function Log({ onFault }: { onFault: (e: unknown) => void }) {
  const server = useAgentsServer();
  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [agent, setAgent] = useState("supervisor");
  const [log, setLog] = useState<AgentCall[] | null>(null);
  useEffect(() => {
    server
      ?.team()
      .then((t) => {
        setAgents(t.agents);
      })
      .catch(onFault);
  }, [server, onFault]);
  useEffect(() => {
    let live = true;
    setLog(null);
    server
      ?.log(agent)
      .then((found) => {
        if (live) setLog(found);
      })
      .catch(onFault);
    return () => {
      live = false;
    };
  }, [server, agent, onFault]);
  return (
    <>
      <FormRow label="Agent">
        {" "}
        <Select
          value={agent}
          onChange={(e) => {
            setAgent(e.target.value);
          }}
        >
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
          <option value={OUTSIDE}>Your own assistants</option>
        </Select>
      </FormRow>
      <LogList log={log} />
    </>
  );
}

/** What an agent did, newest first. */
export function LogList({ log }: { log: AgentCall[] | null }) {
  return (
    <>
      {log?.length === 0 && <Empty>Nothing done yet.</Empty>}
      {log !== null && log.length > 0 && (
        <ol className="list" aria-label="What it did">
          {log.map((c) => (
            <li
              key={`${c.run}:${String(c.task)}:${String(c.step)}:${String(c.call)}`}
              className="ai-entry"
              data-tool={c.tool}
              data-state={c.state}
            >
              <span>{toolWords(c.tool)}</span>
              <span className="ai-quiet">{when(c.at)}</span>
              <span className="ai-quiet">{c.title}</span>
              {c.sent !== null && (
                <span className="ai-sent">
                  {c.sent ? "Sent: " : "Not sent: "}
                  {c.arguments === null
                    ? "too long to show here"
                    : JSON.stringify(c.arguments, null, 1)}
                </span>
              )}
              {c.error !== null && <span>Refused: {c.error.message}</span>}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
