/**
 * B0.24 point 15: the settings of Arcazar AI on the new screen, in the order of B0.29 section 2.
 * What is planned is listed with the phase it arrives in. No figure is worked out here.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import "./agents.css";
import "./chat.css";
import { Button } from "../design/controls.js";
import { Notice } from "../design/parts.js";
import { openSettings } from "../shell/settingsPath.js";
import type { AiUsage, ModelInfo, ServerClient } from "../state/server.js";
import { chatState, stateWords, type ChatState } from "./chatState.js";
import { Connect, OwnAssistant } from "./Connect.js";
import type { ConnectionsServer } from "./Connections.js";
import { Approvals } from "./Approvals.js";
import { ChatSettings } from "./ChatSettings.js";
import { Knowledge } from "./Knowledge.js";
import { Models } from "./Models.js";
import { MODEL } from "./ModelSettings.js";
import { openAgents } from "./agentsPath.js";
import { AiLog } from "./AiLog.js";
import { Permissions } from "./Permissions.js";
import { Privacy } from "./Privacy.js";
import { Providers } from "./Providers.js";
import { Remedy } from "./Remedy.js";
import { Spending, spentWords } from "./Spending.js";
import { Talks } from "./Talks.js";
import { ToolServers } from "./ToolServers.js";
import { useHeard, useSeen } from "./useSeen.js";

export type AiPart =
  | "overview"
  | "keys"
  | "models"
  | "limits"
  | "agents"
  | "approvals"
  | "permissions"
  | "servers"
  | "outside"
  | "knowledge"
  | "chat"
  | "talks"
  | "privacy"
  | "log";

/** The parts, in the order the owner approved. `control` is the line of the register it holds. */
export const AI_PARTS: { label: string; part?: AiPart; later?: string; control?: string }[] = [
  { label: "Overview", part: "overview", control: "model-and-keys" },
  { label: "Providers and keys", part: "keys" },
  { label: "Models", part: "models" },
  { label: "Spending and limits", part: "limits", control: "limits-and-usage" },
  { label: "Agents", part: "agents", control: "autonomy-and-agents" },
  { label: "Approvals", part: "approvals" },
  { label: "Tools and permissions", part: "permissions" },
  { label: "Tool servers (MCP)", part: "servers" },
  { label: "Outside assistants", part: "outside" },
  { label: "Skills", later: "B1" },
  { label: "Knowledge", part: "knowledge", control: "knowledge-sources" },
  { label: "Chat", part: "chat" },
  { label: "Files and voice", later: "B1" },
  { label: "History and memory", part: "talks" },
  { label: "Privacy", part: "privacy" },
  { label: "Images and renders", later: "B1", control: "image-models-for-renders" },
  { label: "Log", part: "log" },
];

export const isAiPart = (part: string): part is AiPart => AI_PARTS.some((p) => p.part === part);

const PAYS: Record<ModelInfo["kind"], string> = {
  none: "Nobody: no AI is set up.",
  test: "Nobody: the test model costs nothing.",
  "own-plan": "Your own Claude plan. Nothing is charged beyond it.",
  real: "The owner of the key: Anthropic charges by use. The key is kept on the server only and never shown here.",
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
  /** The steps of a key stay in sight until this part is left, whatever the state becomes. */
  const [adding, setAdding] = useState(false);
  const onFault = useCallback((e: unknown) => {
    setFault(e === null ? null : e instanceof Error ? e.message : "Something went wrong.");
  }, []);
  const connections = useMemo<ConnectionsServer | null>(
    () =>
      project === null
        ? null
        : {
            runs: async () => (await server.agentWork(project)).runs,
            connect: (label) => server.connectAssistant(project, label),
            stop: (run) => server.endAgents(project, run, "stop"),
          },
    [server, project],
  );
  const looks = useMemo(
    () => ({
      model: () => server.aiModel(),
      look: () =>
        project === null
          ? Promise.resolve({ runs: [], reason: null, until: null })
          : server.agentWork(project),
    }),
    [server, project],
  );
  const { seen, look } = useSeen(looks);
  useHeard(seen);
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
          {(state.kind === "none" || adding) &&
            (connections === null ? (
              <Card title="Connect an AI">
                <p>{NO_PROJECT} A key of yours needs none: it holds for all your projects.</p>
                <Button
                  onClick={() => {
                    openSettings("keys", "key");
                  }}
                >
                  Add a key
                </Button>
              </Card>
            ) : (
              <div className="settings-card">
                <Connect
                  {...own}
                  keys={server}
                  onKey={() => {
                    setAdding(true);
                  }}
                  onChange={look}
                />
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
            server={server}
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
          <Spending
            server={server}
            project={project}
            limits={
              typeof seen.answer === "object" && seen.answer !== null ? seen.answer.limits : null
            }
            words={stateWords(state, now)}
          />
        </>
      )}
      {part === "keys" && (
        <>
          <h1 className="settings-title">Providers and keys</h1>
          <p className="settings-lead">
            Whose AI thinks for the agents. A key is yours for all your projects, locked away on the
            server, and never shown again: here you see its last four signs.
          </p>
          <Providers server={server} />
        </>
      )}
      {part === "models" && (
        <>
          <h1 className="settings-title">Models</h1>
          <p className="settings-lead">
            Which model the agents think with, and how much. Each run names what it used.
          </p>
          <Models server={server} project={project} />
        </>
      )}
      {part === "approvals" && (
        <>
          <h1 className="settings-title">Approvals</h1>
          <p className="settings-lead">
            What no agent may do without you. These locks hold for everybody and cannot be opened.
          </p>
          <Approvals server={server} project={project} />
        </>
      )}
      {part === "knowledge" && (
        <>
          <h1 className="settings-title">Knowledge</h1>
          <p className="settings-lead">What the agents know about the project you came from.</p>
          <Knowledge server={server} project={project} />
        </>
      )}
      {part === "chat" && (
        <>
          <h1 className="settings-title">Chat</h1>
          <p className="settings-lead">
            How the chat over the drawing behaves and looks. Kept for you on this browser.
          </p>
          <ChatSettings server={server} project={project} />
        </>
      )}
      {/* With a project open its row leads to the workspaces of the agents (`Settings.tsx`). */}
      {part === "agents" && (
        <>
          <h1 className="settings-title">Agents</h1>
          {project === null ? (
            <p className="settings-lead">
              The agents work in a project. Open a project first, then come back here.
            </p>
          ) : (
            <>
              <p className="settings-lead">
                Each agent has a page of its own, with its instructions, rules, tools and versions.
              </p>
              <Button
                onClick={() => {
                  openAgents(project);
                }}
              >
                Open the agents
              </Button>
            </>
          )}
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

function Overview(p: {
  state: ChatState;
  model: ModelInfo | null;
  words: string | null;
  project: string | null;
  assistants: string[];
  server: ServerClient;
  look: () => void;
  onOutside: () => void;
}) {
  const { state, model, words } = p;
  const trouble =
    state.kind === "attention" || state.kind === "unreachable" || state.kind === "off";
  // A key may be chosen and be gone, or have no caps yet: then nothing thinks and nobody pays.
  const kind =
    model !== null && !model.ready && (state.kind === "none" || state.kind === "assistant")
      ? "none"
      : model?.kind;
  return (
    <>
      <Card title="What thinks now">
        <p>
          {kind !== undefined
            ? MODEL[kind]
            : state.kind === "looking"
              ? "Looking."
              : "Not known now."}
        </p>
      </Card>
      <Card title="Who pays">
        <p>{kind === undefined ? "Not known now." : PAYS[kind]}</p>
        {trouble && <p>It cannot answer now: see “Needs attention” below.</p>}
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
        {trouble && <Remedy state={state} server={p.server} look={p.look} />}
      </Card>
      <Card title="Spent this month">
        <Spent server={p.server} />
        <Button
          onClick={() => {
            openSettings("limits", "usage");
          }}
        >
          Spending and limits
        </Button>
      </Card>
    </>
  );
}

function Spent({ server }: { server: ServerClient }) {
  const [usage, setUsage] = useState<AiUsage | "gone" | null>(null);
  useEffect(() => {
    server.aiUsage().then(setUsage, () => {
      setUsage("gone");
    });
  }, [server]);
  if (usage === null) return <p>Looking.</p>;
  if (usage === "gone") return <p>Not known now.</p>;
  return (
    <>
      <p>{spentWords(usage)}, estimated. Only a key costs rupees.</p>
      {usage.near && <Notice>Your cap for the month is nearly reached.</Notice>}
    </>
  );
}
