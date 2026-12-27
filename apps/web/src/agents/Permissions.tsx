/**
 * B0.29 R10: every agent and every tool in one table: has it, may be given it, or never, and why.
 * A tick is a new version of the agent, as in its workspace. Where the names of the agents do not
 * fit side by side, one agent is shown at a time, with each reason written out. Which tool may be given is the server's to say; nothing is decided here.
 */
import { useCallback, useEffect, useState } from "react";
import { Fold } from "../design/boxes.js";
import { Button, Icon } from "../design/controls.js";
import { Checkbox, FormRow, Notice, Select, Table } from "../design/parts.js";
import { tooltip } from "../design/Tooltip.js";
import { useFrameSizes } from "../shell/frame/measure.js";
import type { PermissionAgent, PermissionTable, ServerClient } from "../state/server.js";
import { toolWords } from "./words.js";

type Tool = PermissionTable["tools"][number];
const MAY = ["always", "on", "off"];
/** What the page keeps for the list of settings and the names of the tools, and each agent's
 * column, in pixels: under their sum one agent is shown at a time. */
const REST = 480;
const COLUMN = 100;

interface Props {
  server: ServerClient;
  project: string;
  onAgents: () => void;
}

export function Permissions({ server, project, onAgents }: Props) {
  const { width } = useFrameSizes();
  const [table, setTable] = useState<PermissionTable | null>(null);
  const [note, setNote] = useState<{ role: "alert" | "status"; words: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [one, setOne] = useState<string | null>(null);
  const [open, setOpen] = useState<string[]>([]);
  const fault = useCallback((e: unknown) => {
    setNote({ role: "alert", words: e instanceof Error ? e.message : "Something went wrong." });
  }, []);
  const look = useCallback(
    () => server.agentPermissions(project).then(setTable),
    [server, project],
  );
  useEffect(() => {
    look().catch(fault);
  }, [look, fault]);
  if (table === null)
    return note === null ? <p>Looking.</p> : <Notice role={note.role}>{note.words}</Notice>;

  const turn = async (agent: PermissionAgent, tool: Tool, on: boolean) => {
    setBusy(true);
    setNote(null);
    try {
      const now = (await server.agentSpace(project, agent.id)).agent;
      const { method, rules, steps, tokens, enabled } = now;
      const tools = on ? [...now.tools, tool.name] : now.tools.filter((t) => t !== tool.name);
      // From the version that is in sight: one written since is not overwritten.
      await server.saveAgent(
        project,
        agent.id,
        agent.number,
        { method, rules, steps, tokens, tools },
        enabled,
      );
      const said = on ? "may now use" : "no longer uses";
      setNote({ role: "status", words: `${agent.name} ${said}: ${toolWords(tool.name)}.` });
    } catch (e) {
      fault(e);
    }
    await look().catch(fault);
    setBusy(false);
  };

  const narrow = width < REST + COLUMN * table.agents.length;
  const agents = narrow
    ? table.agents.filter((a) => a.id === (one ?? table.agents[0]?.id))
    : table.agents;
  const given = (t: Tool) => table.agents.some((a) => MAY.includes(a.may[t.name] ?? ""));
  const parts: [string, string, Tool[]][] = [
    ["reads", "Read", table.tools.filter((t) => given(t) && !t.proposes)],
    ["proposes", "Propose a change", table.tools.filter((t) => given(t) && t.proposes)],
    ["never", "Never: only a person", table.tools.filter((t) => !given(t) && !t.screen)],
    ["screen", "Never: only the screen asks", table.tools.filter((t) => t.screen)],
  ];
  const shown = (id: string) => (id === "reads" || id === "proposes") !== open.includes(id);

  return (
    <>
      {note !== null && <Notice role={note.role}>{note.words}</Notice>}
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
      {parts.map(([id, title, tools]) => (
        <Fold
          key={id}
          title={title}
          note={String(tools.length)}
          open={shown(id)}
          onToggle={() => {
            setOpen(open.includes(id) ? open.filter((x) => x !== id) : [...open, id]);
          }}
        >
          <Table className="may-table" aria-label={title} data-one={narrow}>
            <thead>
              <tr>
                <th scope="col">Tool</th>
                {agents.map((a) => (
                  <th key={a.id} scope="col">
                    {a.name}
                    {!a.enabled && " (off)"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tools.map((t) => (
                <tr key={t.name} data-tool={t.name}>
                  <th scope="row">{toolWords(t.name)}</th>
                  {agents.map((a) => (
                    <td key={a.id} data-may={a.may[t.name]}>
                      <May
                        agent={a}
                        tool={t}
                        reasons={table.reasons}
                        busy={busy}
                        written={narrow}
                        onTurn={(on) => {
                          void turn(a, t, on);
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
        </Fold>
      ))}
      <Button onClick={onAgents}>Open the agents’ workspaces</Button>
    </>
  );
}

function May(p: {
  agent: PermissionAgent;
  tool: Tool;
  reasons: Record<string, string>;
  busy: boolean;
  written: boolean;
  onTurn: (on: boolean) => void;
}) {
  const state = p.agent.may[p.tool.name] ?? "";
  const name = `${p.agent.name}: ${toolWords(p.tool.name)}`;
  if (state === "on" || state === "off")
    return <Checkbox label={name} checked={state === "on"} disabled={p.busy} onChange={p.onTurn} />;
  const why = state === "always" ? "Always its own." : (p.reasons[state] ?? "Never.");
  const sign = <Icon name={state === "always" ? "check" : "lock"} size="sm" />;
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
      tabIndex={0}
      aria-label={`${name}: ${why}`}
      {...tooltip(why)}
    >
      {sign}
    </span>
  );
}
