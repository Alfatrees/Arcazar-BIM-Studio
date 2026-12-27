/** B0.29 section 2, Chat: how the chat behaves and looks for this person. */
import { useEffect, useState } from "react";
import { PlannedRow } from "../design/boxes.js";
import { Button, SegmentedControl } from "../design/controls.js";
import { Checkbox, FormRow, Notice, Select } from "../design/parts.js";
import { focusAt, Setting } from "../shell/Setting.js";
import type { AgentRecord, ServerClient } from "../state/server.js";
import { FIRST_CHAT, useChatChoice } from "./chatChoice.js";
import { LengthChoice } from "./Models.js";
import { useInvitation } from "./store.js";
import { useAiSettings } from "./useAiSettings.js";

export function ChatSettings({
  server,
  project,
}: {
  server: ServerClient;
  project: string | null;
}) {
  const choice = useChatChoice();
  const { choose } = choice;
  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [refused, setRefused] = useState(false);
  /** Whether the invitation could be put back. */
  const [back, setBack] = useState(true);
  const task = useAiSettings(server);
  const invited = !useInvitation((s) => s.answered);
  useEffect(() => {
    if (project === null) return;
    server.agentTeam(project).then(
      (team) => {
        setAgents(team.agents.filter((a) => a.role === "worker" && a.enabled));
      },
      () => {
        // The supervisor can be chosen always; the names come with the next visit.
      },
    );
  }, [server, project]);
  const tell = async (on: boolean) => {
    setRefused(false);
    if (
      on &&
      (!("Notification" in window) || (await Notification.requestPermission()) !== "granted")
    ) {
      setRefused(true);
      return;
    }
    choose({ notify: on });
  };
  return (
    <>
      <Setting
        id="first"
        title="Who answers first"
        what="Which agent a question in the chat goes to. The supervisor gives each part of it to the agent that fits."
        changed={choice.first !== FIRST_CHAT.first}
        onBack={() => {
          choose({ first: FIRST_CHAT.first });
        }}
      >
        <FormRow label="A question goes to">
          <Select
            value={choice.first}
            onChange={(e) => {
              choose({ first: e.currentTarget.value });
            }}
          >
            <option value="">The supervisor, who decides</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
            {choice.first !== "" && !agents.some((a) => a.id === choice.first) && (
              <option value={choice.first}>An agent that is not in this project</option>
            )}
          </Select>
        </FormRow>
      </Setting>
      <Setting
        id="send"
        title="Send with"
        what="Which key sends what you typed. Shift Enter always begins a new line."
        changed={choice.send !== FIRST_CHAT.send}
        onBack={() => {
          choose({ send: FIRST_CHAT.send });
        }}
      >
        <SegmentedControl
          label="Send with"
          value={choice.send}
          onChange={(send) => {
            choose({ send });
          }}
          segments={[
            { value: "enter", label: "Enter" },
            { value: "ctrl", label: "Ctrl Enter" },
          ]}
        />
      </Setting>
      <Setting
        id="chat-length"
        title="Length of answers"
        what="The longest answer of the agents, with the thought before it. The same choice stands under Models."
        changed={(task.found?.reply_tokens ?? null) !== null}
        onBack={() =>
          task.run(
            async () => (await task.choose({ reply_tokens: null }), "The usual length again."),
          )
        }
      >
        {task.found === null ? (
          <p>
            {task.note?.words ?? "Looking."}{" "}
            {task.note !== null && <Button onClick={() => void task.again()}>Try again</Button>}
          </p>
        ) : (
          <>
            <LengthChoice
              found={task.found}
              change={(n) =>
                void task.run(async () => (await task.choose({ reply_tokens: n }), "Kept."))
              }
            />
            {task.note !== null && <Notice role={task.note.role}>{task.note.words}</Notice>}
          </>
        )}
      </Setting>
      <Setting
        id="chat-text"
        title="Size of text"
        what="How large the words in the chat are."
        changed={choice.text !== FIRST_CHAT.text}
        onBack={() => {
          choose({ text: FIRST_CHAT.text });
        }}
      >
        <SegmentedControl
          label="Size of text"
          value={choice.text}
          onChange={(text) => {
            choose({ text });
          }}
          segments={[
            { value: "small", label: "Small" },
            { value: "normal", label: "Normal" },
            { value: "large", label: "Large" },
          ]}
        />
      </Setting>
      <Setting
        id="glass"
        title="How clear the chat is"
        what="How much of the drawing shows through the chat."
        changed={choice.glass !== FIRST_CHAT.glass}
        onBack={() => {
          choose({ glass: FIRST_CHAT.glass });
        }}
      >
        <SegmentedControl
          label="How clear the chat is"
          value={choice.glass}
          onChange={(glass) => {
            choose({ glass });
          }}
          segments={[
            { value: "clear", label: "Clear" },
            { value: "less", label: "Less clear" },
            { value: "solid", label: "Not at all" },
          ]}
        />
      </Setting>
      <Setting
        id="notify"
        title="Tell me when a run is finished"
        what="A message of your browser, while another page or program is in front. It never holds what you asked."
        changed={choice.notify !== FIRST_CHAT.notify}
        onBack={() => {
          choose({ notify: FIRST_CHAT.notify });
        }}
      >
        <Checkbox checked={choice.notify} onChange={(on) => void tell(on)}>
          Tell me when a run is finished
        </Checkbox>
        {(refused || (choice.notify && !mayTell())) && (
          <Notice role="alert">
            Your browser does not let this page send messages. Allow it in the settings of the
            browser for this page, then tick it again.
          </Notice>
        )}
      </Setting>
      <Setting
        id="invitation"
        title="The line that invites to connect an AI"
        what="It stands over the chat while no AI is connected, until you answer it."
      >
        {invited ? (
          <p>It is shown while no AI is connected.</p>
        ) : (
          <>
            <p>You answered it, so it stays away.</p>
            <Button
              onClick={() => {
                void useInvitation.getState().again().then(setBack);
                focusAt(document.getElementById("invitation"));
              }}
            >
              Show it again
            </Button>
          </>
        )}
        {!back && (
          <Notice role="alert">
            The server was not reached, so it stays away. Try again in a moment.
          </Notice>
        )}
      </Setting>
      <section className="settings-card" aria-label="What is still to come">
        <PlannedRow icon="attach" label="Attach files" later="B1" />
        <PlannedRow icon="voice" label="Voice" later="B1" />
      </section>
    </>
  );
}

/** Whether the browser lets this page send messages: it can be taken back there at any time. */
const mayTell = () => "Notification" in window && Notification.permission === "granted";
