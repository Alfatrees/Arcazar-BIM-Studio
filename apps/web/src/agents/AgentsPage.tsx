/**
 * B0.27 step 5 (R9 to R11): the agents of a project on a page of their own, as in C2: the list with
 * its switches at the left, the workspace of one agent beside it. The server decides what may be
 * changed; what is locked is held there and only named here.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import "./agents.css";
import { Brand, Button, Icon } from "../design/controls.js";
import { FormRow, ListItem, Notice, PlainButton, TextInput } from "../design/parts.js";
import { TooltipLayer } from "../design/Tooltip.js";
import { useFrameSizes } from "../shell/frame/measure.js";
import {
  ServerError,
  type AgentRecord,
  type AgentSpace,
  type AgentTeam,
  type ServerClient,
} from "../state/server.js";
import { AgentWorkspace } from "./AgentWorkspace.js";
import { draftKey, useAgentDrafts } from "./agentDrafts.js";
import { openAgent } from "./agentsPath.js";

/** Under this width the list stands behind a button, as in the settings. */
const NARROW = 1024;
/** Proposed by the supervisor and never switched on: it is read first, in its workspace. */
const proposed = (a: AgentRecord) => a.made_by === "agent" && !a.enabled && a.number === 1;

interface Props {
  server: ServerClient;
  project: string;
  /** The agent whose workspace is open; none yet: the first of the list. */
  agent: string | null;
  onBack: () => void;
  onSignedOut: () => void;
}

export function AgentsPage({ server, project, agent, onBack, onSignedOut }: Props) {
  const [team, setTeam] = useState<AgentTeam | null>(null);
  const [space, setSpace] = useState<AgentSpace | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [listed, setListed] = useState(false);
  const [adding, setAdding] = useState(false);
  const narrow = useFrameSizes().width < NARROW;
  const drafts = useAgentDrafts((s) => s.drafts);
  const open = agent ?? team?.agents[0]?.id ?? null;

  // The application hands over a new one each time it draws itself. That is no reason to read the
  // agent again: the fields would be built anew under the hands of the person who types.
  const signedOut = useRef(onSignedOut);
  useEffect(() => {
    signedOut.current = onSignedOut;
  });
  const fault = useCallback((e: unknown) => {
    if (e instanceof ServerError && e.signedOut) signedOut.current();
    else setNote(e === null ? null : e instanceof Error ? e.message : "Something went wrong.");
  }, []);
  const readTeam = useCallback(async () => {
    setTeam(await server.agentTeam(project));
  }, [server, project]);
  useEffect(() => {
    readTeam().catch(fault);
  }, [readTeam, fault]);
  useEffect(() => {
    setSpace(null);
    setNote(null);
    if (open === null) return;
    let live = true;
    server.agentSpace(project, open).then(
      (found) => {
        if (live) setSpace(found);
      },
      (e: unknown) => {
        if (live) fault(e);
      },
    );
    return () => {
      live = false;
    };
  }, [server, project, open, fault]);
  /** Reads the list and the open agent again, after something was saved. */
  const again = useCallback(async () => {
    if (open === null) return;
    const [, found] = await Promise.all([readTeam(), server.agentSpace(project, open)]);
    setSpace((now) => (now === null || now.agent.id === found.agent.id ? found : now));
  }, [readTeam, server, project, open]);

  /** Switched on or off: a version like any other, with the content it has. */
  const turn = (a: AgentRecord) => {
    const { method, rules, tools, steps, tokens } = a;
    const given = new Set(team?.tools.map((t) => t.name));
    const content = { method, rules, tools: tools.filter((t) => given.has(t)), steps, tokens };
    setNote(null);
    server
      .saveAgent(project, a.id, a.number, content, !a.enabled)
      .then(() => {
        // What is typed goes on from the new version: its content is the same.
        const key = draftKey(project, a.id);
        const typed = useAgentDrafts.getState().drafts[key];
        if (typed?.base === a.number)
          useAgentDrafts.getState().set(key, { ...typed, base: a.number + 1 });
        return again();
      })
      .catch(async (e: unknown) => {
        fault(e);
        // Changed elsewhere: it is read again, so that the next press counts.
        if (e instanceof ServerError && e.code === "agents.profiles.changed") await again();
      })
      .catch(fault);
  };
  const look = (id: string) => {
    setListed(false);
    openAgent(id);
  };
  const name = team?.agents.find((a) => a.id === open)?.name;

  return (
    <div className="settings agents-page" data-shell-ready data-narrow={narrow}>
      <nav
        className="settings-nav"
        aria-label="Agents"
        onKeyDown={(e) => {
          if (e.key === "Escape") setListed(false);
        }}
      >
        <div className="settings-head">
          <Brand name="Agents" />
          <a
            className="settings-back"
            href={`/projects/${project}`}
            onClick={(e) => {
              e.preventDefault();
              onBack();
            }}
          >
            Back to the drawing
          </a>
        </div>
        {narrow && (
          <Button
            className="settings-list"
            label={`Agent: ${name ?? ""}`}
            pressed={listed}
            onClick={() => {
              setListed(!listed);
            }}
          >
            {name}
            <Icon name="chevronDown" />
          </Button>
        )}
        {(!narrow || listed) && team !== null && (
          <>
            <ul className="agents-list">
              {team.agents.map((a) => (
                <li key={a.id} data-agent={a.id}>
                  <ListItem
                    className="settings-item"
                    aria-current={a.id === open ? "page" : undefined}
                    onClick={() => {
                      look(a.id);
                    }}
                  >
                    <span>{a.name}</span>
                    {drafts[draftKey(project, a.id)] !== undefined && (
                      <span className="settings-phase">Changed</span>
                    )}
                  </ListItem>
                  {a.role !== "worker" ? (
                    <span className="agents-lock" title="Always on">
                      <Icon name="lock" />
                    </span>
                  ) : proposed(a) ? (
                    <span className="settings-phase">Proposed</span>
                  ) : (
                    <PlainButton
                      className="switch-button"
                      aria-pressed={a.enabled}
                      aria-label={`${a.name}: ${a.enabled ? "on" : "off"}`}
                      onClick={() => {
                        turn(a);
                      }}
                    >
                      {a.enabled ? "On" : "Off"}
                    </PlainButton>
                  )}
                </li>
              ))}
            </ul>
            {team.faults.map((f) => (
              <Notice key={f.file} role="alert" data-error={f.code}>
                An agent was left out. {f.message}
              </Notice>
            ))}
            {adding ? (
              <AddAgent
                onLeave={() => {
                  setAdding(false);
                }}
                onAdd={async (called, purpose) => {
                  // It begins with what only reads; the rest is ticked in its workspace.
                  const tools = team.tools.filter((t) => !t.writes).map((t) => t.name);
                  const body = { name: called, purpose, method: "", tools, enabled: true };
                  const made = await server.writeAgent(project, null, body);
                  setAdding(false);
                  await readTeam();
                  look(made.id);
                }}
                onFault={fault}
              />
            ) : (
              <Button
                onClick={() => {
                  setAdding(true);
                }}
              >
                Add an agent
              </Button>
            )}
          </>
        )}
      </nav>
      {!(narrow && listed) && (
        <main className="settings-body agent-space">
          {space !== null && team !== null && (
            <AgentWorkspace
              key={space.agent.id}
              server={server}
              project={project}
              space={space}
              team={team}
              proposed={proposed(space.agent)}
              onTurn={() => {
                turn(space.agent);
              }}
              onAgain={again}
              onFault={fault}
              onDrawing={onBack}
            />
          )}
          {note !== null && (
            <div className="agent-note">
              <Notice role="alert">{note}</Notice>
            </div>
          )}
        </main>
      )}
      <TooltipLayer />
    </div>
  );
}

function AddAgent(p: {
  onAdd: (name: string, purpose: string) => Promise<void>;
  onLeave: () => void;
  onFault: (e: unknown) => void;
}) {
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = name.trim().length >= 2 && purpose.trim() !== "" && !busy;
  return (
    <form
      className="agents-add"
      aria-label="Add an agent"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        setBusy(true);
        p.onFault(null);
        p.onAdd(name.trim(), purpose.trim())
          .catch(p.onFault)
          .finally(() => {
            setBusy(false);
          });
      }}
    >
      <FormRow label="Name">
        <TextInput
          value={name}
          maxLength={60}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </FormRow>
      <FormRow label="What it is for">
        <TextInput
          value={purpose}
          maxLength={300}
          onChange={(e) => {
            setPurpose(e.target.value);
          }}
        />
      </FormRow>
      <div className="actions">
        <Button type="submit" tone="accent" ready={ready}>
          Add it
        </Button>
        <Button onClick={p.onLeave}>Leave it</Button>
      </div>
    </form>
  );
}
