/**
 * B0.29 section 2, Providers and keys: whose key thinks, who added it and when it was used; test,
 * replace, remove; and whether the person's plan or the key pays. Never the key itself.
 */
import { useState } from "react";
import { PlannedRow } from "../design/boxes.js";
import { Button, SegmentedControl } from "../design/controls.js";
import { Notice, Question } from "../design/parts.js";
import { openSettings } from "../shell/settingsPath.js";
import { focusSetting, Setting } from "../shell/Setting.js";
import type { ServerClient } from "../state/server.js";
import { AddKey, KeyField, tested } from "./AddKey.js";
import { ANTHROPIC, keyOf, useAiSettings } from "./useAiSettings.js";
import { when } from "./words.js";

export function Providers({ server }: { server: ServerClient }) {
  const task = useAiSettings(server);
  const { found, note, busy, run, look, choose, again } = task;
  const [asked, setAsked] = useState<"replace" | "remove" | null>(null);
  if (found === null)
    return (
      <Notice role={note?.role ?? "status"}>
        {note?.words ?? "Looking."}{" "}
        {note !== null && <Button onClick={() => void again()}>Try again</Button>}
      </Notice>
    );
  const key = keyOf(found);
  const confirmed = found.caps.confirmed_at !== null;
  const pays = found.pays ?? (found.plan ? "plan" : null);
  // What was pressed goes when the key begins to pay: the keyboard stays at the setting.
  const ready = key !== undefined && confirmed && found.pays === "key" && key.test !== "refused";
  return (
    <>
      <Setting
        id="key"
        title="Anthropic"
        what="A key lets the agents answer in the chat of every project of yours."
      >
        {key !== undefined && (
          <>
            <dl className="key-facts" data-key={key.test ?? "untested"}>
              <dt>Key</dt>
              <dd>ending in {key.last_four}</dd>
              <dt>Test</dt>
              <dd>
                {key.test === "ok"
                  ? "Accepted"
                  : key.test === "refused"
                    ? "Not accepted by Anthropic"
                    : "Not tested yet"}
                {key.tested_at !== null && `, ${when(key.tested_at)}`}
              </dd>
              {!confirmed && (
                <>
                  <dt>Needs attention</dt>
                  <dd>Not used yet: its caps are not confirmed.</dd>
                </>
              )}
              <dt>Added</dt>
              <dd>
                {key.added_by !== null && key.added_by !== "" && `by ${key.added_by}, `}
                {when(key.added_at)}
              </dd>
              <dt>Last used</dt>
              <dd>{key.last_used_at === null ? "Not yet" : when(key.last_used_at)}</dd>
            </dl>
            <div className="actions">
              <Button
                ready={!busy}
                onClick={() =>
                  void run(async () => {
                    try {
                      return tested(await server.testAiKey(ANTHROPIC));
                    } finally {
                      await look();
                    }
                  })
                }
              >
                Test
              </Button>
              <Button
                pressed={asked === "replace"}
                onClick={() => {
                  setAsked(asked === "replace" ? null : "replace");
                }}
              >
                Replace
              </Button>
              <Button
                ready={!busy}
                onClick={() => {
                  setAsked("remove");
                }}
              >
                Remove
              </Button>
            </div>
            {asked === "replace" && (
              <KeyField
                server={server}
                task={task}
                onDone={() => {
                  setAsked(null);
                }}
              />
            )}
            {asked === "remove" && (
              <Question label="Remove the key">
                <p>
                  Remove the key ending in {key.last_four} from this application? Agents that work
                  with it stop at their next step. In your account at Anthropic it stays until you
                  delete it there. What was spent stays in the usage.
                </p>
                <div className="actions">
                  <Button
                    tone="accent"
                    ready={!busy}
                    onClick={() =>
                      void run(async () => {
                        await server.removeAiKey(ANTHROPIC);
                        // Nothing takes its place by itself: with a plan, the person says so.
                        await look();
                        setAsked(null);
                        focusSetting("key");
                        return found.plan
                          ? "The key is removed. Say below if your Claude plan pays now."
                          : "The key is removed.";
                      })
                    }
                  >
                    Remove the key
                  </Button>
                  <Button
                    autoFocus
                    onClick={() => {
                      setAsked(null);
                    }}
                  >
                    Keep it
                  </Button>
                </div>
              </Question>
            )}
          </>
        )}
        {!ready && asked === null && <AddKey server={server} task={task} />}
        {ready && (
          <>
            <p>
              It pays for the agents, within your caps.{" "}
              <Button
                onClick={() => {
                  openSettings("limits", "caps");
                }}
              >
                Spending and limits
              </Button>
            </p>
          </>
        )}
        {/* The steps of a key say it themselves. */}
        {(ready || asked !== null) && note !== null && (
          <Notice role={note.role}>{note.words}</Notice>
        )}
      </Setting>
      <Setting
        id="pays"
        title="Who pays for the agents"
        what="Only the one you choose is ever used: when it cannot answer, the other never takes its place by itself."
        changed={found.plan && found.pays === "key"}
        onBack={() => run(async () => (await choose({ pays: null }), "Your Claude plan pays."))}
      >
        {found.plan && key !== undefined ? (
          <SegmentedControl
            label="Who pays for the agents"
            value={pays ?? "plan"}
            onChange={(v) => {
              if (!busy)
                void run(async () => {
                  await choose({ pays: v });
                  return v === "key" ? "Your key pays." : "Your Claude plan pays.";
                });
            }}
            segments={[
              { value: "plan", label: "My Claude plan" },
              { value: "key", label: "My key" },
            ]}
          />
        ) : (
          <>
            <p>
              {pays === "key" && key !== undefined
                ? "Your key. Its provider charges you for what the agents use."
                : pays === "key"
                  ? "Nobody: your key is removed."
                  : pays === "plan"
                    ? "Your own Claude plan. Nothing is charged beyond it."
                    : "Nobody yet: no key is set up."}
            </p>
            {found.plan && pays === "key" && (
              <Button
                ready={!busy}
                onClick={() =>
                  void run(async () => (await choose({ pays: null }), "Your Claude plan pays."))
                }
              >
                Let my Claude plan pay
              </Button>
            )}
          </>
        )}
      </Setting>
      <section className="settings-card" aria-label="What is still to come">
        <PlannedRow icon="ai" label="OpenAI" later="B1.13" />
        <PlannedRow icon="ai" label="Google" later="B1.13" />
        <PlannedRow icon="ai" label="OpenRouter" later="B1.13" />
      </section>
    </>
  );
}
