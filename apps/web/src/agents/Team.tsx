/**
 * B0.7 module D: the Team tab: every agent with its part and its tools; add one, change one,
 * switch one on or off (R29). The built-in agents are read only.
 */
import { useCallback, useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import type { AgentBody, AgentRecord, AgentTeam } from "../state/server.js";
import { useAgentsServer } from "./agentsContext.js";
import { Connections } from "./Connections.js";
import { ROLE, toolWords } from "./words.js";

const EMPTY: AgentBody = { name: "", purpose: "", method: "", tools: [], enabled: true };

function Editor(p: {
  team: AgentTeam;
  agent: AgentRecord | null;
  onSave: (body: AgentBody) => void;
  onCancel: () => void;
}) {
  const [body, setBody] = useState<AgentBody>(p.agent ?? EMPTY);
  const [missing, setMissing] = useState(false);
  const complete =
    body.name.trim().length >= 2 && body.purpose.trim() !== "" && body.tools.length > 0;
  return (
    <form
      className="ai-job"
      aria-label={p.agent === null ? "Add an agent" : `Change ${p.agent.name}`}
      onSubmit={(e) => {
        e.preventDefault();
        setMissing(!complete);
        if (complete) p.onSave(body);
      }}
    >
      <label className="ai-field">
        Name
        <input
          value={body.name}
          maxLength={60}
          onChange={(e) => {
            setBody({ ...body, name: e.target.value });
          }}
        />
      </label>
      <label className="ai-field">
        What it is for
        <input
          value={body.purpose}
          maxLength={300}
          onChange={(e) => {
            setBody({ ...body, purpose: e.target.value });
          }}
        />
      </label>
      <label className="ai-field">
        How it works, in your words (may be left empty)
        <textarea
          rows={3}
          value={body.method}
          maxLength={4000}
          onChange={(e) => {
            setBody({ ...body, method: e.target.value });
          }}
        />
      </label>
      {[false, true].map((writes) => (
        <fieldset key={String(writes)}>
          <legend>{writes ? "May change its own option" : "May read"}</legend>
          {p.team.tools
            .filter((t) => t.writes === writes)
            .map((t) => (
              <label key={t.name} className="ai-tool">
                <input
                  type="checkbox"
                  checked={body.tools.includes(t.name)}
                  onChange={(e) => {
                    setBody({
                      ...body,
                      tools: e.target.checked
                        ? [...body.tools, t.name]
                        : body.tools.filter((n) => n !== t.name),
                    });
                  }}
                />
                <span>{toolWords(t.name)}</span>
                {/* The core describes some of its commands by their code: that says nothing more. */}
                {!t.description.includes(t.name) && (
                  <span className="ai-quiet">{t.description.replaceAll("`", "")}</span>
                )}
              </label>
            ))}
        </fieldset>
      ))}
      {missing && <p role="alert">Give a name, what it is for, and at least one tool.</p>}
      <div className="ai-actions">
        {/* Submitted by its click, like Enter in a field. */}
        <button type="submit" className="button tone-accent">
          Save agent
        </button>
        <Button onClick={p.onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function Team({ onFault }: { onFault: (e: unknown) => void }) {
  const server = useAgentsServer();
  const [team, setTeam] = useState<AgentTeam | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  /** The agent being written: null for none, "" for a new one. */
  const [editing, setEditing] = useState<string | null>(null);
  const read = useCallback(async () => {
    if (server !== null) setTeam(await server.team());
  }, [server]);
  useEffect(() => {
    read().catch(onFault);
  }, [read, onFault]);
  if (server === null || team === null) return null;
  // The step that ends a task belongs to every worker: it is not for a person to tick or send.
  const ticked = (tools: string[]) => tools.filter((n) => team.tools.some((t) => t.name === n));
  const save = (agent: string | null, body: AgentBody) => {
    server
      .write(agent, { ...body, tools: ticked(body.tools) })
      .then(async () => {
        setEditing(null);
        await read();
      })
      .catch(onFault);
  };
  if (editing !== null) {
    const agent = team.agents.find((a) => a.id === editing) ?? null;
    return (
      <Editor
        team={team}
        agent={agent}
        onSave={(body) => {
          save(agent?.id ?? null, body);
        }}
        onCancel={() => {
          setEditing(null);
        }}
      />
    );
  }
  return (
    <>
      <ul className="ai-list" aria-label="Agents">
        {team.agents.map((a) => (
          <li key={a.id} data-agent={a.id} data-enabled={a.enabled}>
            <button
              type="button"
              className="ai-item"
              aria-expanded={open === a.id}
              onClick={() => {
                setOpen(open === a.id ? null : a.id);
              }}
            >
              <span>{a.name}</span>
              <span className="ai-quiet">
                {ROLE[a.role] ?? a.role}
                {!a.enabled && ", switched off"}
              </span>
            </button>
            {open === a.id && (
              <div className="ai-about">
                <p>{a.purpose}</p>
                {/* Read before it is switched on: the supervisor may have written it. */}
                {a.method !== "" && (
                  <p className="ai-method" data-method>
                    How it works: {a.method}
                  </p>
                )}
                {a.tools.length > 0 && (
                  <p className="ai-quiet">May do: {a.tools.map(toolWords).join(", ")}</p>
                )}
                {!a.built_in && (
                  <>
                    {!a.enabled && a.made_by === "agent" && (
                      <p>Proposed by the supervisor. It works only after you switch it on.</p>
                    )}
                    <div className="ai-actions">
                      <Button
                        onClick={() => {
                          save(a.id, { ...a, enabled: !a.enabled });
                        }}
                      >
                        {a.enabled ? "Switch off" : "Switch on"}
                      </Button>
                      <Button
                        onClick={() => {
                          setEditing(a.id);
                        }}
                      >
                        Change
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {team.faults.map((f) => (
        <p key={f.file} role="alert" data-error={f.code}>
          An agent was left out. {f.message}
        </p>
      ))}
      <Button
        onClick={() => {
          setEditing("");
        }}
      >
        Add an agent
      </Button>
      <Connections onFault={onFault} />
    </>
  );
}
