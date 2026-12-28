/**
 * B0.29 R6 to R8: the caps a key may cost, what was used in a month by day, agent and project, and
 * "Stop all". Every figure is the server's; the rupees are estimates and say so.
 */
import { useCallback, useEffect, useState } from "react";
import { PlannedRow } from "../design/boxes.js";
import { Button, SegmentedControl } from "../design/controls.js";
import { Notice, Question, Table } from "../design/parts.js";
import { formatNumber } from "../format.js";
import { openSettings } from "../shell/settingsPath.js";
import { focusSetting, Setting } from "../shell/Setting.js";
import type { AiUsage, ModelInfo, ServerClient } from "../state/server.js";
import { CapsForm, PROPOSED } from "./Caps.js";
import { Limits } from "./ModelSettings.js";
import { useAgentNames } from "./useAgentNames.js";
import { keyOf, useAiSettings } from "./useAiSettings.js";
import { useTask } from "./useTask.js";

type By = keyof AiUsage["sums"];
const BY: { value: By; label: string }[] = [
  { value: "day", label: "By day" },
  { value: "agent", label: "By agent" },
  { value: "project_name", label: "By project" },
];

/** The month before or after one written as 2026-12. */
export function monthBeside(month: string, step: 1 | -1): string {
  const [year = 0, at = 1] = month.split("-").map(Number);
  const d = new Date(Date.UTC(year, at - 1 + step, 1));
  return d.toISOString().slice(0, 7);
}
const monthWords = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
const dayWords = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export const spentWords = (u: AiUsage) =>
  u.cap === null
    ? `₹${u.month_rupees}`
    : `₹${u.month_rupees} of your cap of ₹${formatNumber(u.cap, 0)}`;

interface Props {
  server: ServerClient;
  project: string | null;
  limits: ModelInfo["limits"] | null;
  /** Why there are no limits to show yet. */
  words: string | null;
}

export function Spending({ server, project, limits, words }: Props) {
  const task = useAiSettings(server);
  const { found, note, busy, run, take } = task;
  const key = found === null ? undefined : keyOf(found);
  const [back, setBack] = useState(0);
  return (
    <>
      <Setting
        id="caps"
        title="Caps in rupees"
        changed={
          key !== undefined &&
          found !== null &&
          (found.caps.run !== PROPOSED.run ||
            found.caps.day !== PROPOSED.day ||
            found.caps.month !== PROPOSED.month)
        }
        // Money: they are filled in, and hold only when the person confirms them.
        onBack={() =>
          run(() => {
            setBack((n) => n + 1);
            return Promise.resolve(
              "The caps proposed at first are filled in. They hold when you confirm them.",
            );
          })
        }
        what="The most a key may cost. No answer is asked for that could pass a cap; the agents stop and say so."
      >
        {found === null ? (
          <p>{note?.words ?? "Looking."}</p>
        ) : key === undefined ? (
          <p>
            They hold for a key, and none is set up. Nothing here costs you money now.{" "}
            <Button
              onClick={() => {
                openSettings("keys", "key");
              }}
            >
              Providers and keys
            </Button>
          </p>
        ) : (
          <>
            <p>
              {found.caps.confirmed_at === null ? (
                <strong>
                  Not confirmed yet. A key costs money: Anthropic charges your account there for
                  every answer. Nothing is asked with it before you confirm.
                </strong>
              ) : (
                "Confirmed. Another figure holds when you confirm it."
              )}
            </p>
            <CapsForm
              key={`${String(found.caps.run)} ${String(found.caps.day)} ${String(found.caps.month)} ${String(back)}`}
              caps={found.caps}
              hold={found.caps.confirmed_at !== null}
              back={back > 0}
              busy={busy}
              confirm={found.caps.confirmed_at === null ? "Confirm the caps" : "Confirm these caps"}
              onConfirm={(caps) =>
                void run(async () => {
                  take(await server.confirmCaps(caps));
                  setBack(0);
                  // The form is made again with what holds now; the keyboard stays at the setting.
                  focusSetting("caps");
                  return "The caps are confirmed and hold at once.";
                })
              }
            />
          </>
        )}
        {found !== null && note !== null && <Notice role={note.role}>{note.words}</Notice>}
      </Setting>
      <Usage server={server} project={project} />
      <StopAll server={server} />
      <section className="settings-card" aria-labelledby="ai-limits-of-today">
        <h2 id="ai-limits-of-today">Limits of today</h2>
        {limits === null ? <p>{words ?? "Looking."}</p> : <Limits limits={limits} />}
      </section>
      <section className="settings-card" aria-label="What is still to come">
        <PlannedRow
          icon="cost"
          label="Payment by credits"
          later="B1"
          control="settings.arcazar-ai.payment-by-credits-or-own-key"
        />
      </section>
    </>
  );
}

function Usage({ server, project }: { server: ServerClient; project: string | null }) {
  const [usage, setUsage] = useState<AiUsage | null>(null);
  const [newest, setNewest] = useState<string | null>(null);
  const [by, setBy] = useState<By>("day");
  const { note, busy, run } = useTask();
  const names = useAgentNames(server, project);
  const look = useCallback(
    (month?: string) =>
      run(async () => {
        const found = await server.aiUsage(month);
        setUsage(found);
        if (month === undefined) setNewest(found.month);
        return null;
      }),
    [server],
  );
  useEffect(() => void look(), [look]);
  const rows = usage?.sums[by] ?? [];
  const untold = usage?.rows.reduce((n, r) => n + r.not_told, 0) ?? 0;
  const money = usage !== null && (usage.cap !== null || usage.month_rupees !== "0.00");
  return (
    <Setting
      id="usage"
      title="Usage of the month"
      what="What the agents used in all your projects. Rupees are estimates and only a key costs any; a Claude plan is counted in tokens."
    >
      {usage === null ? (
        <p>
          {note?.words ?? "Looking."}{" "}
          {note !== null && <Button onClick={() => void look()}>Try again</Button>}
        </p>
      ) : (
        <>
          <div className="actions spending-month">
            <Button
              label="The month before"
              ready={!busy}
              onClick={() => void look(monthBeside(usage.month, -1))}
            >
              Before
            </Button>
            <strong data-month={usage.month}>{monthWords(usage.month)}</strong>
            <Button
              label="The month after"
              ready={!busy && usage.month !== newest}
              onClick={() => void look(monthBeside(usage.month, 1))}
            >
              After
            </Button>
          </div>
          {money && (
            <p>
              Spent with your key, estimated: <strong>{spentWords(usage)}</strong>
            </p>
          )}
          {usage.near && usage.month === newest && (
            <Notice>Your cap for the month is nearly reached. At the cap the agents stop.</Notice>
          )}
          <SegmentedControl label="Usage" value={by} onChange={setBy} segments={BY} />
          {rows.length === 0 ? (
            <p>Nothing was used in this month.</p>
          ) : (
            <Table className="usage">
              <thead>
                <tr>
                  <th scope="col">{BY.find((b) => b.value === by)?.label.slice(3)}</th>
                  <th scope="col">Answers</th>
                  <th scope="col">Tokens</th>
                  {money && <th scope="col">₹, estimated</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      {by === "day"
                        ? dayWords(r.name)
                        : by === "agent"
                          ? names(r.name)
                          : /^[0-9a-f-]{32,36}$/.test(r.name)
                            ? "A deleted project"
                            : r.name}
                    </th>
                    <td>{formatNumber(r.calls, 0)}</td>
                    <td>{formatNumber(r.tokens, 0)}</td>
                    {money && <td>{r.rupees}</td>}
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {untold > 0 && (
            <p className="ai-quiet">
              Of {formatNumber(untold, 0)} {untold === 1 ? "answer" : "answers"} nobody said what
              was used: the most it could be is counted.
            </p>
          )}
          {note !== null && <Notice role={note.role}>{note.words}</Notice>}
        </>
      )}
    </Setting>
  );
}

function StopAll({ server }: { server: ServerClient }) {
  const [asking, setAsking] = useState(false);
  const { note, busy, run } = useTask();
  return (
    <Setting
      id="stop"
      title="Stop all agents"
      what="Ends the work of every agent in every project of yours, each within its present step."
    >
      {asking ? (
        <Question label="Stop all agents">
          <p>
            Stop everything that is under way? What is made so far waits in each project for you to
            keep or discard. Your designs stay as they are.
          </p>
          <div className="actions">
            <Button
              tone="accent"
              ready={!busy}
              onClick={() =>
                void run(async () => {
                  const n = await server.stopAllAgents();
                  return n === 0
                    ? "No agent was at work."
                    : n === 1
                      ? "One piece of work is stopped."
                      : `${String(n)} pieces of work are stopped.`;
                }).then(() => {
                  setAsking(false);
                })
              }
            >
              Stop them all
            </Button>
            <Button
              autoFocus
              onClick={() => {
                setAsking(false);
              }}
            >
              Let them work
            </Button>
          </div>
        </Question>
      ) : (
        <Button
          onClick={() => {
            setAsking(true);
          }}
        >
          Stop all agents
        </Button>
      )}
      {note !== null && <Notice role={note.role}>{note.words}</Notice>}
    </Setting>
  );
}
