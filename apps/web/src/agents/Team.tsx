/**
 * B0.7 module D: the Team tab: every agent with its part and its tools; add one, change one,
 * switch one on or off (R29). The built-in agents are read only.
 */
import { Checkbox, FormRow, ListItem, Notice, TextArea, TextInput } from "../design/parts.js";
import { useCallback, useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import { ServerError, type AgentBody, type AgentRecord, type AgentTeam } from "../state/server.js";
import { useAgentsServer } from "./agentsContext.js";
import { Connections } from "./Connections.js";
import { toolWords } from "./words.js";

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
      <FormRow label="Name">
        {" "}
        <TextInput
          value={body.name}
          maxLength={60}
          onChange={(e) => {
            setBody({ ...body, name: e.target.value });
          }}
        />
      </FormRow>
      <FormRow label="What it is for">
        {" "}
        <TextInput
          value={body.purpose}
          maxLength={300}
          onChange={(e) => {
            setBody({ ...body, purpose: e.target.value });
          }}
        />
      </FormRow>
      <FormRow label="How it works, in your words (may be left empty)">
        {" "}
        <TextArea
          rows={3}
          value={body.method}
          maxLength={4000}
          onChange={(e) => {
            setBody({ ...body, method: e.target.value });
          }}
        />
      </FormRow>
      {[false, true].map((writes) => (
        <fieldset key={String(writes)}>
          <legend>{writes ? "May change its own option" : "May read"}</legend>
          {p.team.tools
            .filter((t) => t.writes === writes)
            .map((t) => (
              <Checkbox
                className="ai-tool"
                key={t.name}
                checked={body.tools.includes(t.name)}
                onChange={(on) => {
                  setBody({
                    ...body,
                    tools: on ? [...body.tools, t.name] : body.tools.filter((n) => n !== t.name),
                  });
                }}
              >
                <span>{toolWords(t.name)}</span>
                {/* The core describes some of its commands by their code: that says nothing more. */}
                {!t.description.includes(t.name) && (
                  <span className="ai-quiet">{t.description.replaceAll("`", "")}</span>
                )}
              </Checkbox>
            ))}
        </fieldset>
      ))}
      {missing && <Notice role="alert">Give a name, what it is for, and at least one tool.</Notice>}
      <div className="actions">
        {/* Submitted by its click, like Enter in a field. */}
        <Button type="submit" tone="accent">
          Save agent
        </Button>
        <Button onClick={p.onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function Team({
  onFault,
  onSpace,
}: {
  onFault: (e: unknown) => void;
  /** Opens the workspace of an agent (B0.27 R9); the present panel has none. */
  onSpace?: (agent: string) => void;
}) {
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
  const save = (from: AgentRecord | null, body: AgentBody) => {
    const base = from === null ? {} : { base: from.number };
    server
      .write(from?.id ?? null, { ...body, tools: ticked(body.tools), ...base })
      .then(async () => {
        setEditing(null);
        await read();
      })
      .catch(async (e: unknown) => {
        onFault(e);
        // Changed elsewhere: what is shown is read again, so that the next press counts.
        if (e instanceof ServerError && e.code === "agents.profiles.changed") await read();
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
          save(agent, body);
        }}
        onCancel={() => {
          setEditing(null);
        }}
      />
    );
  }
  return (
    <>
      <ul className="list" aria-label="Agents">
        {team.agents.map((a) => (
          <li key={a.id} data-agent={a.id} data-enabled={a.enabled}>
            <ListItem
              aria-expanded={open === a.id}
              onClick={() => {
                setOpen(open === a.id ? null : a.id);
              }}
            >
              <span className="ai-agent">
                <span>{a.name}</span>
                <span className="ai-quiet">{a.purpose}</span>
              </span>
              {!a.enabled && <span className="ai-quiet">Switched off</span>}
            </ListItem>
            {open === a.id && (
              <div className="ai-about">
                {/* Read before it is switched on: the supervisor may have written it. */}
                {a.method !== "" && (
                  <p className="ai-method" data-method>
                    How it works: {a.method}
                  </p>
                )}
                {a.tools.length > 0 && (
                  <p className="ai-quiet">May do: {a.tools.map(toolWords).join(", ")}</p>
                )}
                {onSpace !== undefined && (
                  <div className="actions">
                    <Button
                      onClick={() => {
                        onSpace(a.id);
                      }}
                    >
                      Open its workspace
                    </Button>
                  </div>
                )}
                {!a.built_in && (
                  <>
                    {!a.enabled && a.made_by === "agent" && (
                      <p>Proposed by the supervisor. It works only after you switch it on.</p>
                    )}
                    <div className="actions">
                      <Button
                        onClick={() => {
                          save(a, { ...a, enabled: !a.enabled });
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
        <Notice key={f.file} role="alert" data-error={f.code}>
          An agent was left out. {f.message}
        </Notice>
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
