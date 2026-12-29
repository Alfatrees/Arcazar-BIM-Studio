/**
 * B0.29 R9: the model of the team, the spare one, how much thought and the longest answer; and for
 * one agent its own. The server keeps the choice and names in each run what was used.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../design/controls.js";
import { FormRow, Notice, Select } from "../design/parts.js";
import { formatNumber } from "../format.js";
import { Setting } from "../shell/Setting.js";
import type { AgentRecord, AgentThinks, AiSettingsAnswer, ServerClient } from "../state/server.js";
import { useAiSettings } from "./useAiSettings.js";
import { useQueue, useTask } from "./useTask.js";

export const THOUGHTS: Record<string, string> = {
  low: "Little: fast",
  medium: "Medium",
  high: "Much",
  xhigh: "Very much: slow",
  max: "The most: slowest",
};
export const LENGTHS = [1000, 2000, 4000, 8000, 16_000, 32_000];
export const tokens = (n: number) => `${formatNumber(n, 0)} tokens`;

/** The lengths to choose from, with the one that holds now when it is another. */
export const lengths = (now: number | null) =>
  now === null || LENGTHS.includes(now) ? LENGTHS : [...LENGTHS, now].sort((a, b) => a - b);

export function Models({ server, project }: { server: ServerClient; project: string | null }) {
  const { found, note, run, choose, again } = useAiSettings(server);
  if (found === null)
    return (
      <Notice role={note?.role ?? "status"}>
        {note?.words ?? "Looking."}{" "}
        {note !== null && <Button onClick={() => void again()}>Try again</Button>}
      </Notice>
    );
  const nameOf = (id: string) => found.models.find((m) => m.id === id)?.name ?? id;
  const change = (part: Parameters<typeof choose>[0], said: string) =>
    run(async () => (await choose(part), said));
  const NEXT = "It holds for the next question.";
  return (
    <>
      <Setting
        id="model"
        title="Model of the team"
        what="Which model the supervisor and the agents think with. A stronger one answers better and costs more."
        changed={found.model !== null}
        onBack={() =>
          // The usual one cannot be its own spare.
          change(
            { model: null, ...(found.spare === found.usual.model ? { spare: null } : {}) },
            "The usual model works again.",
          )
        }
      >
        <FormRow label="Model">
          <Select
            value={found.model ?? ""}
            onChange={(e) => {
              const v = e.currentTarget.value;
              // The spare one is another by its nature.
              const spare =
                found.spare === (v === "" ? found.usual.model : v) ? { spare: null } : {};
              void change({ model: v === "" ? null : v, ...spare }, `Kept. ${NEXT}`);
            }}
          >
            <option value="">
              {found.pays === "key" || !found.plan
                ? `The usual one: ${nameOf(found.usual.model)}`
                : "The usual one of your Claude plan"}
            </option>
            {found.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </FormRow>
        <ul className="prices">
          {found.models.map((m) => (
            <li key={m.id}>
              {m.name}: about ₹{formatNumber(m.rupees_in, 0)} for a million tokens read, ₹
              {formatNumber(m.rupees_out, 0)} for a million written.
            </li>
          ))}
        </ul>
        <p className="ai-quiet">
          Estimates for a key, from Anthropic’s prices of {found.prices_of} and ₹
          {formatNumber(found.rupees_per_dollar, 0)} for a dollar. A Claude plan has no price for
          each answer.
          {found.rupees_search != null &&
            ` The research of a bye-law also searches the web: about ₹${formatNumber(found.rupees_search, 0)} for a search, at most 5 for a place, within your caps.`}
        </p>
      </Setting>
      <Setting
        id="spare"
        title="When it is down"
        what="Which model is asked when the first one does not answer. It works with a key."
        changed={found.spare !== null}
        onBack={() => change({ spare: null }, "No other model is asked.")}
      >
        <FormRow label="The spare model">
          <Select
            value={found.spare ?? ""}
            onChange={(e) => {
              const v = e.currentTarget.value;
              void change({ spare: v === "" ? null : v }, `Kept. ${NEXT}`);
            }}
          >
            <option value="">None: the run stops and says so</option>
            {found.models
              .filter((m) => m.id !== (found.model ?? found.usual.model))
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </Select>
        </FormRow>
      </Setting>
      <Setting
        id="thought"
        title="How much thought"
        what="How long the model thinks before it answers. More is better for hard questions, slower, and costs more."
        changed={found.thought !== null}
        onBack={() => change({ thought: null }, "The usual thought again.")}
      >
        <FormRow label="Thought">
          <Select
            value={found.thought ?? ""}
            onChange={(e) => {
              const v = e.currentTarget.value;
              void change({ thought: v === "" ? null : v }, `Kept. ${NEXT}`);
            }}
          >
            <option value="">The usual: {THOUGHTS[found.usual.thought]}</option>
            {found.thoughts.map((t) => (
              <option key={t} value={t}>
                {THOUGHTS[t] ?? t}
              </option>
            ))}
          </Select>
        </FormRow>
      </Setting>
      <Setting
        id="length"
        title="Longest answer"
        what="An answer, with the thought before it, is never longer. A token is about three quarters of a word."
        changed={found.reply_tokens !== null}
        onBack={() => change({ reply_tokens: null }, "The usual length again.")}
      >
        <LengthChoice found={found} change={(n) => change({ reply_tokens: n }, `Kept. ${NEXT}`)} />
      </Setting>
      <Setting
        id="agent-models"
        title="Another one for one agent"
        what="An agent may think with a model of its own; the others stay with the team’s. It is kept as a new version of the agent, and put back by itself, not with the whole part."
      >
        {project === null ? (
          <p>The agents work in a project. Open a project first, then come back here.</p>
        ) : (
          <OneAgent server={server} project={project} found={found} nameOf={nameOf} />
        )}
      </Setting>
      <Notice key={note?.role} role={note?.role ?? "status"} className="may-note">
        {note?.words ?? "Each choice is kept at once."}
      </Notice>
    </>
  );
}

/** The longest answer of the team; also a setting of the chat. */
export function LengthChoice(p: {
  found: AiSettingsAnswer;
  change: (n: number | null) => unknown;
}) {
  const { found } = p;
  const usual = found.pays === "key" ? `: ${tokens(found.usual.reply_tokens)}` : "";
  return (
    <FormRow label="At most">
      <Select
        value={found.reply_tokens ?? ""}
        onChange={(e) => {
          const v = e.currentTarget.value;
          p.change(v === "" ? null : Number(v));
        }}
      >
        <option value="">The usual{usual}</option>
        {lengths(found.reply_tokens).map((n) => (
          <option key={n} value={n}>
            {tokens(n)}
          </option>
        ))}
      </Select>
    </FormRow>
  );
}

const TEAM: AgentThinks = { model: null, thought: null, reply_tokens: null };

function OneAgent(p: {
  server: ServerClient;
  project: string;
  found: AiSettingsAnswer;
  nameOf: (model: string) => string;
}) {
  const { server, project, found, nameOf } = p;
  const [agents, setAgents] = useState<AgentRecord[] | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const { note, run } = useTask();
  /** The newest answer: a choice is made on it, also when several follow at once. */
  const held = useRef<AgentRecord[]>([]);
  const inTurn = useQueue();
  const look = useCallback(async () => {
    const team = await server.agentTeam(project);
    // The two checkers are code: no model thinks for them.
    held.current = team.agents.filter((a) => a.role === "worker" || a.role === "supervisor");
    setAgents(held.current);
  }, [server, project]);
  useEffect(() => void run(async () => (await look(), null)), [look]);
  if (agents === null)
    return note === null ? <p>Looking.</p> : <Notice role={note.role}>{note.words}</Notice>;
  const agent = agents.find((a) => a.id === chosen) ?? agents[0];
  if (agent === undefined) return <p>This project has no agent.</p>;
  const save = (part: Partial<AgentThinks>, what: string) =>
    run(() =>
      inTurn(async () => {
        try {
          const base = held.current.find((a) => a.id === agent.id)?.number ?? agent.number;
          // Its own content without the steps every agent has, which the list also names.
          const now = (await server.agentSpace(project, agent.id)).agent;
          const { method, rules, tools, steps, tokens: most, model, thought, reply_tokens } = now;
          const content = { method, rules, tools, steps, tokens: most };
          const thinks = { model, thought, reply_tokens, ...part };
          // From the version that is in sight: one written since is not overwritten.
          await server.saveAgent(project, agent.id, base, { ...content, ...thinks }, now.enabled);
        } finally {
          await look();
        }
        return `${what}: kept. It holds for the next task.`;
      }),
    );
  const own = agent.model !== null || agent.thought !== null || agent.reply_tokens !== null;
  const pick = (
    label: string,
    value: string,
    options: [string, string][],
    onPick: (v: string | null) => Partial<AgentThinks>,
  ) => (
    <FormRow label={label}>
      <Select
        value={value}
        onChange={(e) => {
          const v = e.currentTarget.value;
          void save(onPick(v === "" ? null : v), label);
        }}
      >
        <option value="">As the team</option>
        {options.map(([v, words]) => (
          <option key={v} value={v}>
            {words}
          </option>
        ))}
      </Select>
    </FormRow>
  );
  return (
    <>
      <FormRow label="Agent">
        <Select
          value={agent.id}
          onChange={(e) => {
            setChosen(e.currentTarget.value);
          }}
        >
          {agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
              {a.model !== null && `: ${nameOf(a.model)}`}
            </option>
          ))}
        </Select>
      </FormRow>
      {pick(
        `Model of ${agent.name}`,
        agent.model ?? "",
        found.models.map((m) => [m.id, m.name]),
        (v) => ({ model: v }),
      )}
      {pick(
        `Thought of ${agent.name}`,
        agent.thought ?? "",
        found.thoughts.map((t) => [t, THOUGHTS[t] ?? t]),
        (v) => ({ thought: v }),
      )}
      {pick(
        `Longest answer of ${agent.name}`,
        agent.reply_tokens === null ? "" : String(agent.reply_tokens),
        lengths(agent.reply_tokens).map((n) => [String(n), tokens(n)]),
        (v) => ({ reply_tokens: v === null ? null : Number(v) }),
      )}
      {own && (
        <Button onClick={() => void save(TEAM, `${agent.name} as the team`)}>
          Put {agent.name} back to the team’s
        </Button>
      )}
      {note !== null && <Notice role={note.role}>{note.words}</Notice>}
    </>
  );
}
