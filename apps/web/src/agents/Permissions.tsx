/**
 * B0.29 R10: every agent and every tool in one table: has it, may be given it, or never, and why.
 * A tick is a new version of the agent, as in its workspace. Where the names of the agents do not
 * fit side by side, one agent is shown at a time, with each reason written out. Which tool may be
 * given is the server's to say; nothing is decided here.
 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Fold } from "../design/boxes.js";
import { Button, Icon } from "../design/controls.js";
import { Checkbox, FormRow, Notice, Select, Table } from "../design/parts.js";
import { tooltip } from "../design/Tooltip.js";
import { useFrameSizes } from "../shell/frame/measure.js";
import type { PermissionAgent, PermissionTable, ServerClient } from "../state/server.js";
import { toolWords } from "./words.js";

type Tool = PermissionTable["tools"][number];
/** What the page keeps for the list of settings and the names of the tools, and each agent's
 * column, in pixels: under their sum one agent is shown at a time. */
const REST = 480;
const COLUMN = 100;
const HINT = "A change holds for work that begins after it.";

/** The groups, each with the tools that stand in it, and whether it is open at first. */
const PARTS: { title: string; open: boolean; has: (t: Tool) => boolean }[] = [
  { title: "Read", open: true, has: (t) => agents(t) && !t.proposes },
  { title: "Propose a change", open: true, has: (t) => agents(t) && t.proposes },
  { title: "Steps of its own work", open: false, has: (t) => own(t) },
  { title: "Never: only a person", open: false, has: (t) => t.label === "person" },
  { title: "Never: only the screen asks", open: false, has: (t) => t.label === "screen" },
];
const own = (t: Tool) => t.label === "team" || t.label === "work";
const agents = (t: Tool) => !own(t) && t.label !== "person" && t.label !== "screen";
const words = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
const pair = (agent: string, tool: string) => `${agent} ${tool}`;

interface Props {
  server: ServerClient;
  project: string;
  onAgents: () => void;
}
interface Note {
  role: "alert" | "status";
  words: string;
  again?: boolean;
}

export function Permissions({ server, project, onAgents }: Props) {
  const { width } = useFrameSizes();
  const [table, setTable] = useState<PermissionTable | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  // What is pressed and not saved yet. Quick presses are saved one after the other, each from the
  // version that the one before it made.
  const [pressed, setPressed] = useState<Record<string, boolean>>({});
  const held = useRef<PermissionTable | null>(null);
  const line = useRef(Promise.resolve());
  const [one, setOne] = useState<string | null>(null);
  const [turned, setTurned] = useState<string[]>([]);

  const look = useCallback(
    () =>
      server.agentPermissions(project).then((found) => {
        held.current = found;
        setTable(found);
      }),
    [server, project],
  );
  const again = useCallback(() => {
    look().then(
      () => {
        setNote(null);
      },
      (e: unknown) => {
        setNote({ role: "alert", words: words(e), again: true });
      },
    );
  }, [look]);
  useEffect(again, [again]);

  const tell = (
    <Notice key={note?.role} role={note?.role ?? "status"} className="may-note">
      {note?.words ?? (table === null ? "Looking." : HINT)}{" "}
      {note?.again === true && <Button onClick={again}>Try again</Button>}
    </Notice>
  );
  if (table === null) return tell;

  const save = async (id: string, tool: Tool, on: boolean) => {
    let said: Note;
    try {
      const agent = held.current?.agents.find((a) => a.id === id);
      if (agent === undefined) throw new Error("This agent is no longer here.");
      const now = (await server.agentSpace(project, id)).agent;
      const { method, rules, steps, tokens, enabled } = now;
      const rest = now.tools.filter((t) => t !== tool.name);
      const tools = on ? [...rest, tool.name] : rest;
      // From the version that is in sight: one written since is not overwritten.
      const content = { method, rules, steps, tokens, tools };
      await server.saveAgent(project, id, agent.number, content, enabled);
      const does = on ? "may now use" : "no longer uses";
      said = { role: "status", words: `${agent.name} ${does}: ${toolWords(tool.name)}.` };
    } catch (e) {
      said = { role: "alert", words: words(e) };
    }
    try {
      await look();
    } catch {
      const missing = "The table could not be read again.";
      said = { role: "alert", words: `${said.words} ${missing}`, again: true };
    }
    setNote(said);
    setPressed((p) =>
      Object.fromEntries(Object.entries(p).filter(([k]) => k !== pair(id, tool.name))),
    );
  };
  const turn = (id: string, tool: Tool, on: boolean) => {
    setPressed((p) => ({ ...p, [pair(id, tool.name)]: on }));
    line.current = line.current.then(() => save(id, tool, on));
  };

  const narrow = width < REST + COLUMN * table.agents.length;
  const shown = narrow
    ? table.agents.filter((a) => a.id === (one ?? table.agents[0]?.id))
    : table.agents;

  return (
    <>
      <p className="may-way">
        <Button onClick={onAgents}>Open the agents’ workspaces</Button>
      </p>
      {table.faults.map((f) => (
        <Notice key={f.file} role="alert">
          An agent was left out. {f.message}
        </Notice>
      ))}
      {narrow && (
        <FormRow label="Agent">
          <Select
            value={one ?? table.agents[0]?.id}
            onChange={(e) => {
              setOne(e.currentTarget.value);
            }}
          >
            {table.agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </FormRow>
      )}
      {PARTS.map(({ title, open, has }) => {
        const tools = table.tools.filter(has);
        return (
          <Fold
            key={title}
            title={title}
            note={String(tools.length)}
            open={open !== turned.includes(title)}
            onToggle={() => {
              setTurned(
                turned.includes(title) ? turned.filter((x) => x !== title) : [...turned, title],
              );
            }}
          >
            <Pairs
              title={title}
              tools={tools}
              agents={shown}
              reasons={table.reasons}
              pressed={pressed}
              narrow={narrow}
              onTurn={turn}
            />
          </Fold>
        );
      })}
      {tell}
    </>
  );
}

const STEP: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** One group. Side by side it is one stop of the Tab key, and the arrow keys go from cell to cell. */
function Pairs(p: {
  title: string;
  tools: Tool[];
  agents: PermissionAgent[];
  reasons: Record<string, string>;
  pressed: Record<string, boolean>;
  narrow: boolean;
  onTurn: (agent: string, tool: Tool, on: boolean) => void;
}) {
  const [at, setAt] = useState<[number, number]>([0, 0]);
  const body = useRef<HTMLTableSectionElement>(null);
  const keys = (e: KeyboardEvent) => {
    const step = STEP[e.key];
    if (step === undefined || p.narrow) return;
    e.preventDefault();
    const cell = body.current?.rows[at[0] + step[0]]?.cells[at[1] + 1 + step[1]];
    cell?.querySelector<HTMLElement>("input, [role=img]")?.focus();
  };
  return (
    <Table
      className="may-table"
      aria-label={p.title}
      data-one={p.narrow}
      {...(p.narrow ? {} : { role: "grid", onKeyDown: keys })}
    >
      <thead>
        <tr>
          <th scope="col">Tool</th>
          {p.agents.map((a) => (
            <th key={a.id} scope="col">
              {a.name}
              {!a.enabled && " (off)"}
            </th>
          ))}
        </tr>
      </thead>
      <tbody ref={body}>
        {p.tools.map((t, r) => (
          <tr key={t.name} data-tool={t.name}>
            <th scope="row">{toolWords(t.name)}</th>
            {p.agents.map((a, c) => (
              <td
                key={a.id}
                data-may={a.may[t.name]}
                onFocus={() => {
                  setAt([r, c]);
                }}
              >
                <May
                  name={`${a.name}: ${toolWords(t.name)}`}
                  state={a.may[t.name] ?? ""}
                  on={p.pressed[pair(a.id, t.name)]}
                  reasons={p.reasons}
                  written={p.narrow}
                  tabIndex={p.narrow || (at[0] === r && at[1] === c) ? 0 : -1}
                  onTurn={(on) => {
                    p.onTurn(a.id, t, on);
                  }}
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function May(p: {
  name: string;
  state: string;
  on: boolean | undefined;
  reasons: Record<string, string>;
  written: boolean;
  tabIndex: number;
  onTurn: (on: boolean) => void;
}) {
  if (p.state === "on" || p.state === "off")
    return (
      <Checkbox
        label={p.name}
        checked={p.on ?? p.state === "on"}
        tabIndex={p.tabIndex}
        onChange={p.onTurn}
      />
    );
  const always = p.state === "always";
  const why = always ? "Always its own." : (p.reasons[p.state] ?? "Never.");
  const sign = <Icon name={always ? "check" : "lock"} size="sm" />;
  if (p.written)
    return (
      <span className="may-fixed">
        {why}
        {sign}
      </span>
    );
  return (
    <span
      className="may-fixed"
      role="img"
      tabIndex={p.tabIndex}
      aria-label={p.name}
      {...tooltip(why)}
    >
      {sign}
    </span>
  );
}
