/**
 * B0.24 point 15: the settings of Arcazar AI on the new screen, in the order of B0.29 section 2.
 * What works today works from here; every other part is listed with the phase it arrives in. No figure is worked out here.
 */
import { useCallback, useMemo, useState, type ReactNode } from "react";
import "./agents.css";
import "./chat.css";
import { PlannedRow } from "../design/boxes.js";
import { Button } from "../design/controls.js";
import type { IconName } from "../design/icons.js";
import { Notice } from "../design/parts.js";
import type { ModelInfo, ServerClient } from "../state/server.js";
import { chatState, stateWords, type ChatState } from "./chatState.js";
import { Connect, OwnAssistant } from "./Connect.js";
import type { ConnectionsServer } from "./Connections.js";
import { Limits, MODEL } from "./ModelSettings.js";
import { openAgents } from "./agentsPath.js";
import { AiLog } from "./AiLog.js";
import { Permissions } from "./Permissions.js";
import { Privacy } from "./Privacy.js";
import { Talks } from "./Talks.js";
import { ToolServers } from "./ToolServers.js";
import { useSeen } from "./useSeen.js";

export type AiPart =
  | "overview"
  | "limits"
  | "agents"
  | "permissions"
  | "servers"
  | "outside"
  | "talks"
  | "privacy"
  | "log";

/** The parts, in the order the owner approved. `control` is the line of the register it holds. */
export const AI_PARTS: { label: string; part?: AiPart; later?: string; control?: string }[] = [
  { label: "Overview", part: "overview", control: "model-and-keys" },
  { label: "Providers and keys", later: "B0.29" },
  { label: "Models", later: "B0.29" },
  { label: "Spending and limits", part: "limits", control: "limits-and-usage" },
  { label: "Agents", part: "agents", control: "autonomy-and-agents" },
  { label: "Approvals", later: "B0.29" },
  { label: "Tools and permissions", part: "permissions" },
  { label: "Tool servers (MCP)", part: "servers" },
  { label: "Outside assistants", part: "outside" },
  { label: "Skills", later: "B1" },
  { label: "Knowledge", later: "B0.29", control: "knowledge-sources" },
  { label: "Chat", later: "B0.29" },
  { label: "Files and voice", later: "B1" },
  { label: "History and memory", part: "talks" },
  { label: "Privacy", part: "privacy" },
  { label: "Images and renders", later: "B1", control: "image-models-for-renders" },
  { label: "Log", part: "log" },
];

const PAYS: Record<ModelInfo["kind"], string> = {
  none: "Nobody: no AI is set up.",
  test: "Nobody: the test model costs nothing.",
  "own-plan": "Your own Claude plan. Nothing is charged beyond it.",
  real: "Whoever set up the key on this server. Its provider charges by use. The key is kept on the server only and never shown here.",
};
const NO_PROJECT = "An assistant is connected to one project. Open a project first.";

function Card({ title, children }: { title: string; children: ReactNode }) {
  const id = `ai-${title.toLowerCase().replaceAll(" ", "-")}`;
  return (
    <section className="settings-card" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

interface Props {
  part: AiPart;
  server: ServerClient;
  /** The project the settings were opened from. */
  project: string | null;
  onPart: (part: AiPart) => void;
}

export function AiSettings({ part, server, project, onPart }: Props) {
  const [fault, setFault] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const onFault = useCallback((e: unknown) => {
    setFault(e === null ? null : e instanceof Error ? e.message : "Something went wrong.");
  }, []);
  const connections = useMemo<ConnectionsServer | null>(
    () =>
      project === null
        ? null
        : {
            runs: () => server.agentWork(project),
            connect: (label) => server.connectAssistant(project, label),
            stop: (run) => server.endAgents(project, run, "stop"),
          },
    [server, project],
  );
  const looks = useMemo(
    () => ({
      model: () => server.aiModel(),
      work: () => (project === null ? Promise.resolve([]) : server.agentWork(project)),
    }),
    [server, project],
  );
  const { seen, look } = useSeen(looks);
  const now = Date.now();
  const state = chatState(seen, now);
  const own = {
    server: connections,
    onFault,
    onEnded: () => {
      setEnded(true);
      look();
    },
  };
  return (
    <div className="ai-settings" data-ai-settings={part === "overview" ? "model" : part}>
      {fault !== null && <Notice role="alert">{fault}</Notice>}
      {part === "overview" && (
        <>
          <h1 className="settings-title">Overview</h1>
          <p className="settings-lead">Arcazar AI at a glance: what thinks, and who pays.</p>
          {state.kind === "none" &&
            (connections === null ? (
              <Card title="Connect an AI">
                <p>{NO_PROJECT}</p>
              </Card>
            ) : (
              <div className="settings-card">
                <Connect {...own} />
              </div>
            ))}
          <Overview
            state={state}
            model={typeof seen.answer === "object" ? seen.answer : null}
            words={stateWords(state, now)}
            project={project}
            assistants={seen.runs
              .filter((r) => r.source === "outside" && r.state === "running")
              .map((r) => r.request)}
            look={look}
            onOutside={() => {
              onPart("outside");
            }}
          />
        </>
      )}
      {part === "limits" && (
        <>
          <h1 className="settings-title">Spending and limits</h1>
          <p className="settings-lead">
            Every run stops at these limits and says so. What a run has used is shown with the run.
          </p>
          <Card title="Limits of today">
            {typeof seen.answer === "object" && seen.answer !== null ? (
              <Limits limits={seen.answer.limits} />
            ) : (
              <p>{stateWords(state, now) ?? "Looking."}</p>
            )}
          </Card>
          <Planned
            rows={[
              ["figures", "Caps for a run, a day and a month, with a warning before", "B0.29"],
              ["report", "Usage by day, agent and project", "B0.29"],
              ["stop", "Stop all agents", "B0.29"],
              ["cost", "Payment by credits", "B1", "payment-by-credits-or-own-key"],
            ]}
          />
        </>
      )}
      {/* With a project open its row leads to the workspaces of the agents (`Settings.tsx`). */}
      {part === "agents" && (
        <>
          <h1 className="settings-title">Agents</h1>
          <p className="settings-lead">
            The agents work in a project. Open a project first, then come back here.
          </p>
        </>
      )}
      {part === "permissions" && (
        <>
          <h1 className="settings-title">Tools and permissions</h1>
          <p className="settings-lead">
            What each agent may do. A tick is saved at once, as a new version of the agent. A lock
            stays, whatever anybody asks, and says why.
          </p>
          {project === null ? (
            <p>The agents work in a project. Open a project first, then come back here.</p>
          ) : (
            <Permissions
              server={server}
              project={project}
              onAgents={() => {
                openAgents(project);
              }}
            />
          )}
        </>
      )}
      {part === "servers" && (
        <>
          <h1 className="settings-title">Tool servers (MCP)</h1>
          <p className="settings-lead">
            Tools of somebody else that your agents may ask, in the project you came from. All of
            them start switched off. What a server answers is only read: it cannot approve, change
            the design or give a figure.
          </p>
          {project === null ? (
            <p>A tool server belongs to one project. Open a project first, then come back here.</p>
          ) : (
            <ToolServers server={server} project={project} />
          )}
        </>
      )}
      {part === "talks" && (
        <>
          <h1 className="settings-title">History and memory</h1>
          <p className="settings-lead">
            What you asked Arcazar AI in the project you came from, and what it answered: how long
            it is kept, a copy for you, and deleting it.
          </p>
          {project === null ? (
            <p>Talks belong to one project. Open a project first, then come back here.</p>
          ) : (
            <Talks server={server} project={project} />
          )}
        </>
      )}
      {part === "privacy" && (
        <>
          <h1 className="settings-title">Privacy</h1>
          <p className="settings-lead">
            What leaves this application for the project you came from, to whom, and the switch that
            stops it.
          </p>
          {project === null ? (
            <p>This is chosen for one project. Open a project first, then come back here.</p>
          ) : (
            <Privacy server={server} project={project} />
          )}
        </>
      )}
      {part === "log" && (
        <>
          <h1 className="settings-title">Log</h1>
          <p className="settings-lead">
            Everything Arcazar AI did in the project you came from, newest first. It holds no key.
          </p>
          {project === null ? (
            <p>Each project has its own log. Open a project first, then come back here.</p>
          ) : (
            <AiLog server={server} project={project} />
          )}
        </>
      )}
      {part === "outside" && (
        <>
          <h1 className="settings-title">Outside assistants</h1>
          <p className="settings-lead">
            Your own Claude, or another assistant, working on the project you came from.
          </p>
          <div className="settings-card">
            {connections === null ? <p>{NO_PROJECT}</p> : <OwnAssistant {...own} />}
            {ended && <Notice>It is ended. What it made waits in the chat of the project.</Notice>}
          </div>
        </>
      )}
    </div>
  );
}

function Planned({ rows }: { rows: [IconName, string, string, string?][] }) {
  return (
    <section className="settings-card" aria-label="What is still to come">
      {rows.map(([icon, label, later, control]) => (
        <PlannedRow
          key={label}
          icon={icon}
          label={label}
          later={later}
          {...(control === undefined ? {} : { control: `settings.arcazar-ai.${control}` })}
        />
      ))}
    </section>
  );
}

function Overview(p: {
  state: ChatState;
  model: ModelInfo | null;
  words: string | null;
  project: string | null;
  assistants: string[];
  look: () => void;
  onOutside: () => void;
}) {
  const { state, model, words } = p;
  const trouble =
    state.kind === "attention" || state.kind === "unreachable" || state.kind === "off";
  return (
    <>
      <Card title="What thinks now">
        <p>
          {model !== null
            ? MODEL[model.kind]
            : state.kind === "looking"
              ? "Looking."
              : "Not known now."}
        </p>
      </Card>
      <Card title="Who pays">
        <p>{model === null ? "Not known now." : PAYS[model.kind]}</p>
        {p.assistants.length > 0 && (
          <p>An assistant of your own is paid by your subscription with its maker.</p>
        )}
      </Card>
      <Card title="Connected">
        <p>
          {p.project === null
            ? NO_PROJECT
            : p.assistants.length === 0
              ? "No assistant is connected to this project."
              : `${p.assistants.join(", ")}.`}
        </p>
        <Button onClick={p.onOutside}>Outside assistants</Button>
      </Card>
      <Card title="Needs attention">
        <p>
          {trouble ? words : state.kind === "looking" ? "Looking." : "Nothing needs attention."}
        </p>
        {trouble && state.kind !== "off" && <Button onClick={p.look}>Try again</Button>}
      </Card>
      <Planned rows={[["cost", "Spent this month", "B0.29"]]} />
    </>
  );
}
