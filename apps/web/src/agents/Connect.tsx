/**
 * B0.24 R39: the ways to let an AI work in this project, and who pays for each. The person's own
 * assistant is connected as in B0.7 (R22); a key in three steps, in place (B0.29 R20).
 */
import { useState } from "react";
import { Button } from "../design/controls.js";
import { PlannedRow } from "../design/boxes.js";
import { AddKey } from "./AddKey.js";
import { useAgentsServer, type KeysServer } from "./agentsContext.js";
import { Connections, type ConnectionsServer } from "./Connections.js";
import { useAiSettings } from "./useAiSettings.js";

interface Props {
  onFault: (e: unknown) => void;
  /** Outside a project's screen, as in the settings. */
  server?: ConnectionsServer | null;
  onEnded?: () => void;
}

/** The person's own assistant: the steps, the connections, and what comes with the go-live. */
export function OwnAssistant(p: Props) {
  return (
    <>
      <p>
        Your subscription with its maker pays; nothing is added here. You ask in the
        assistant&apos;s own window, not in the chat; its proposals wait in the chat for you to keep
        or discard.
      </p>
      <h4>Claude Code on this computer</h4>
      <ol>
        <li>Press “Connect an assistant” and give it a name.</li>
        <li>Copy the line for Claude Code and run it in a terminal on this computer.</li>
        <li>Open Claude Code and ask it to work on this project.</li>
      </ol>
      <h4>Another assistant on this computer</h4>
      <p>
        Any that takes an address and a token. <strong>Not tried yet</strong>.
      </p>
      <Connections {...p} bare />
      <PlannedRow label="ChatGPT, Claude or Gemini on the web" icon="link" later="go-live" />
    </>
  );
}

function Steps({ server, onChange }: { server: KeysServer; onChange: (() => void) | undefined }) {
  const task = useAiSettings(server);
  return <AddKey server={server} task={task} {...(onChange === undefined ? {} : { onChange })} />;
}

interface ConnectProps extends Props {
  /** Outside a project's screen, as in the settings. */
  keys?: KeysServer;
  /** The steps of a key are begun: they stay on the page until they are done or left. */
  onKey?: () => void;
  /** The state of the AI may have changed. */
  onChange?: () => void;
}

export function Connect({ keys, onKey, onChange, ...p }: ConnectProps) {
  const here = useAgentsServer();
  const server = keys ?? here?.keys;
  const [adding, setAdding] = useState(false);
  // The steps have the place to themselves, so that the next one is never out of sight.
  if (server !== undefined && adding)
    return (
      <div className="ai-connect" data-connect>
        <section aria-labelledby="connect-key">
          <h3 id="connect-key">Add a key</h3>
          <Steps server={server} onChange={onChange} />
          <div className="actions">
            <Button
              tone="quiet"
              onClick={() => {
                setAdding(false);
              }}
            >
              Other ways to connect
            </Button>
          </div>
        </section>
      </div>
    );
  return (
    <div className="ai-connect" data-connect>
      <section aria-labelledby="connect-own">
        <h3 id="connect-own">Use an assistant you already pay for</h3>
        <OwnAssistant {...p} />
      </section>
      <section aria-labelledby="connect-key">
        <h3 id="connect-key">Add a key</h3>
        <p>
          The agents answer in this chat. The provider of the key charges you by use. Anthropic
          comes first.
        </p>
        <Button
          ready={server !== undefined}
          onClick={() => {
            setAdding(true);
            onKey?.();
          }}
        >
          Add a key
        </Button>
      </section>
    </div>
  );
}
