/**
 * B0.27 step 5 (R9 to R11): the workspace of one agent: its instructions, the person's own rules,
 * its tools and limits, what is locked, a try, and every version with the way back.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Fold } from "../design/boxes.js";
import { Button, Icon, IconButton } from "../design/controls.js";
import { Checkbox, FormRow, Notice, TextArea, TextInput } from "../design/parts.js";
import { formatNumber } from "../format.js";
import {
  ServerError,
  type AgentCall,
  type AgentSpace,
  type AgentTeam,
  type AgentVersion,
  type ServerClient,
} from "../state/server.js";
import { contentOf, draftKey, same, typedOf, useAgentDrafts, type Typed } from "./agentDrafts.js";
import { LogList } from "./Log.js";
import { Trial } from "./Trial.js";
import { toolWords, when } from "./words.js";

const LOCKED = [
  [
    "The wall between projects",
    "It works in this project only. It cannot reach another project or another account.",
  ],
  ["Your approval", "What it makes stands on an option of its own until you press Keep."],
  [
    "Figures from the core",
    "Areas, heights and rule results are worked out by the core. It cannot write one itself.",
  ],
] as const;

const PART: Record<AgentVersion["changed"][number], string> = {
  name: "name",
  purpose: "what it is for",
  method: "instructions",
  rules: "your own rules",
  tools: "tools",
  steps: "steps",
  tokens: "tokens",
  model: "model",
  thought: "how much thought",
  reply_tokens: "longest answer",
  enabled: "switched on or off",
};

interface Props {
  server: ServerClient;
  project: string;
  space: AgentSpace;
  team: AgentTeam;
  proposed: boolean;
  onTurn: () => void;
  onAgain: () => Promise<void>;
  onFault: (e: unknown) => void;
  onDrawing: () => void;
}

export function AgentWorkspace(p: Props) {
  const { server, project, space, onFault } = p;
  const { agent, limits } = space;
  const key = draftKey(project, agent.id);
  const draft = useAgentDrafts((s) => s.drafts[key]);
  const [busy, setBusy] = useState(false);
  const saved = typedOf(agent);
  const typed = draft?.typed ?? saved;
  const dirty = draft !== undefined;
  const base = draft?.base ?? agent.number;
  const stale = base !== agent.number;
  const change = (part: Partial<Typed>) => {
    const next = { ...typed, ...part };
    // Typed back to what is saved: there is nothing to save any more.
    useAgentDrafts.getState().set(key, same(next, saved) && !stale ? null : { base, typed: next });
  };
  const leave = () => {
    useAgentDrafts.getState().set(key, null);
    onFault(null);
  };
  /** One thing at a time; what the server refuses is said, and what is typed stays. */
  const send = (what: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    onFault(null);
    what()
      .then(p.onAgain)
      .catch(async (e: unknown) => {
        // Saved in another window: read it, and the bar asks which one counts.
        if (e instanceof ServerError && e.code === "agents.profiles.changed") await p.onAgain();
        else throw e;
      })
      .catch(onFault)
      .finally(() => {
        setBusy(false);
      });
  };
  const save = (from: number) => {
    const content = contentOf(typed, agent.built_in);
    if (typeof content === "string") {
      onFault(new Error(content));
      return;
    }
    send(async () => {
      await server.saveAgent(project, agent.id, from, content, agent.enabled);
      useAgentDrafts.getState().set(key, null);
    });
  };
  const back = (version: number) => {
    send(() => server.agentBack(project, agent.id, agent.number, version));
  };
  const addRule = () => {
    if (typed.rule.trim() !== "") change({ rules: [...typed.rules, typed.rule.trim()], rule: "" });
  };
  const next = String(agent.number + 1);

  return (
    <>
      <h1 className="settings-title">{agent.name}</h1>
      <p className="settings-lead">{agent.purpose}</p>
      {p.proposed && (
        <div className="agent-part">
          <Notice>The supervisor proposed this agent. It works only after you switch it on.</Notice>
          <Button tone="accent" onClick={p.onTurn}>
            Switch it on
          </Button>
        </div>
      )}
      {space.fixed ? (
        <p className="agent-part">
          This agent has no instructions to change. It is a part of the program, so that a checker
          can never be talked round.
        </p>
      ) : (
        <>
          {!agent.built_in && (
            <Part title="Name and purpose">
              <FormRow label="Name">
                <TextInput
                  value={typed.name}
                  maxLength={60}
                  onChange={(e) => {
                    change({ name: e.target.value });
                  }}
                />
              </FormRow>
              <FormRow label="What it is for">
                <TextInput
                  value={typed.purpose}
                  maxLength={300}
                  onChange={(e) => {
                    change({ purpose: e.target.value });
                  }}
                />
              </FormRow>
            </Part>
          )}
          <Part title="Instructions">
            <FormRow label="What it is told at the start of every task">
              <TextArea
                rows={9}
                value={typed.method}
                maxLength={4000}
                onChange={(e) => {
                  change({ method: e.target.value });
                }}
              />
            </FormRow>
          </Part>
          <Part title="Your own rules">
            {typed.rules.length > 0 && (
              <ul className="agent-rules">
                {typed.rules.map((rule, i) => (
                  <li key={`${String(i)}:${rule}`}>
                    <span data-rule>{rule}</span>
                    <IconButton
                      icon="close"
                      size="sm"
                      label={`Take out: ${rule}`}
                      onClick={() => {
                        change({ rules: typed.rules.filter((_, n) => n !== i) });
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
            {typed.rules.length < limits.rules && (
              <form
                className="agent-line"
                onSubmit={(e) => {
                  e.preventDefault();
                  addRule();
                }}
              >
                <FormRow label="A rule in your words">
                  <TextInput
                    value={typed.rule}
                    maxLength={300}
                    placeholder="Keep the living room on the road side"
                    onChange={(e) => {
                      change({ rule: e.target.value });
                    }}
                  />
                </FormRow>
                <Button type="submit" ready={typed.rule.trim() !== ""}>
                  Add the rule
                </Button>
              </form>
            )}
          </Part>
          <Part title="Tools it may use">
            {space.tools.length > 0 && (
              <Tools
                all={p.team.tools.filter((t) => space.tools.includes(t.name))}
                chosen={typed.tools}
                onChange={(tools) => {
                  change({ tools });
                }}
              />
            )}
            {space.own_steps.length > 0 && (
              <p className="agent-own">
                <Icon name="lock" />
                Always its own: {space.own_steps.map((t) => toolWords(t.name)).join(", ")}
              </p>
            )}
          </Part>
          <Part title="Limits of one task">
            <div className="agent-limits">
              <FormRow label="Steps at most">
                <TextInput
                  inputMode="numeric"
                  value={typed.steps}
                  onChange={(e) => {
                    change({ steps: e.target.value });
                  }}
                />
              </FormRow>
              <FormRow label="Tokens at most">
                <TextInput
                  inputMode="numeric"
                  value={typed.tokens}
                  placeholder={formatNumber(limits.tokens.most, 0)}
                  onChange={(e) => {
                    change({ tokens: e.target.value });
                  }}
                />
              </FormRow>
            </div>
            <p className="ai-quiet">
              {limits.steps.least} to {limits.steps.most} steps, and{" "}
              {formatNumber(limits.tokens.least, 0)} to {formatNumber(limits.tokens.most, 0)}{" "}
              tokens. At a limit it stops and says how far it came.
            </p>
          </Part>
        </>
      )}
      <section className="agent-part agent-locked" aria-labelledby="h-locked">
        <h2 id="h-locked">
          <Icon name="lock" />
          Locked for every agent
        </h2>
        <dl>
          {LOCKED.map(([what, why]) => (
            <div key={what}>
              <dt>{what}</dt>
              <dd>{why}</dd>
            </div>
          ))}
        </dl>
      </section>
      {!space.fixed && (
        <>
          <Part title="Try it">
            <Trial
              server={server}
              project={project}
              agent={agent.id}
              base={base}
              content={() => contentOf(typed, agent.built_in)}
              onFault={onFault}
              onDrawing={p.onDrawing}
            />
          </Part>
          <Part title="Versions">
            {dirty && (
              <p className="ai-quiet">
                Save or leave your changes before you go back to a version.
              </p>
            )}
            <ol className="agent-versions">
              {space.versions.map((v, i) => (
                <Version
                  key={v.number}
                  version={v}
                  inUse={i === 0}
                  first={space.versions[space.versions.length - 1]?.number === v.number}
                  ready={!dirty && !busy}
                  onBack={() => {
                    back(v.number);
                  }}
                />
              ))}
            </ol>
          </Part>
        </>
      )}
      <Part title="Log">
        <Done server={server} project={project} agent={agent.id} onFault={onFault} />
      </Part>
      {!space.fixed && (
        <div className="agent-save" data-save-bar aria-live="polite">
          {!dirty ? (
            <span>Version {agent.number} is in use.</span>
          ) : (
            <>
              <b>
                {stale
                  ? `Version ${String(agent.number)} was saved meanwhile`
                  : "Changed, not saved"}
              </b>
              <Button onClick={leave}>Leave the changes</Button>
              <Button
                tone="accent"
                ready={!busy}
                onClick={() => {
                  // Over a newer version only when the person, told of it, asks for that.
                  save(agent.number);
                }}
              >
                {stale ? `Save mine as version ${next}` : `Save as version ${next}`}
              </Button>
            </>
          )}
        </div>
      )}
    </>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="agent-part" aria-label={title}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Tools(p: {
  all: AgentTeam["tools"];
  chosen: string[];
  onChange: (tools: string[]) => void;
}) {
  return [false, true].map((writes) => (
    <fieldset key={String(writes)} className="agent-tools">
      <legend>{writes ? "May change its own option" : "May read"}</legend>
      {p.all
        .filter((t) => t.writes === writes)
        .map((t) => (
          <Checkbox
            key={t.name}
            checked={p.chosen.includes(t.name)}
            onChange={(on) => {
              p.onChange(on ? [...p.chosen, t.name] : p.chosen.filter((n) => n !== t.name));
            }}
          >
            {toolWords(t.name)}
          </Checkbox>
        ))}
    </fieldset>
  ));
}

function Version(p: {
  version: AgentVersion;
  inUse: boolean;
  first: boolean;
  ready: boolean;
  onBack: () => void;
}) {
  const v = p.version;
  const [open, setOpen] = useState(false);
  const by = v.made_by === "agent" ? "the supervisor" : v.author;
  const said = v.original
    ? "The original"
    : v.back !== null
      ? `Version ${String(v.back)} again`
      : `Changed: ${v.changed.map((c) => PART[c]).join(", ") || "nothing"}`;
  return (
    <li data-version={v.number}>
      <Fold
        title={`Version ${String(v.number)}${p.inUse ? ", in use" : ""}`}
        {...(v.at === null ? {} : { note: when(v.at) })}
        open={open}
        onToggle={() => {
          setOpen(!open);
        }}
      >
        <p className="ai-method">{v.method}</p>
        {v.rules.length > 0 && <p>Your own rules: {v.rules.join("; ")}</p>}
        {v.tools.length > 0 && (
          <p className="ai-quiet">May do: {v.tools.map(toolWords).join(", ")}</p>
        )}
        <p className="ai-quiet">
          {v.steps} steps at most
          {v.tokens !== null && `, ${formatNumber(v.tokens, 0)} tokens at most`}
        </p>
        {!p.inUse && (
          <Button ready={p.ready} onClick={p.onBack}>
            {p.first ? "Back to the original" : `Use version ${String(v.number)} again`}
          </Button>
        )}
      </Fold>
      <p className="ai-quiet">
        {said}
        {by !== null && `. By ${by}`}
      </p>
    </li>
  );
}

/** What it did in this project: read when it is asked for. */
function Done(p: {
  server: ServerClient;
  project: string;
  agent: string;
  onFault: (e: unknown) => void;
}) {
  const { server, project, agent, onFault } = p;
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState<AgentCall[] | null>(null);
  useEffect(() => {
    if (!open) return;
    let live = true;
    server.agentLog(project, agent).then((found) => {
      if (live) setLog(found);
    }, onFault);
    return () => {
      live = false;
    };
  }, [open, server, project, agent, onFault]);
  return (
    <Fold
      title="What it did in this project"
      open={open}
      onToggle={() => {
        setOpen(!open);
      }}
    >
      <LogList log={log} />
    </Fold>
  );
}
