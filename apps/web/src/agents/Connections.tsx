/**
 * B0.7 module C (R22): the person's own assistants, connected to this project from outside. One
 * is connected here, its token is shown once, and it is ended here; what it made then waits in
 * Work to be kept.
 */
import { FormRow, Notice, TextInput } from "../design/parts.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../design/controls.js";
import type { AgentRun, Connected } from "../state/server.js";
import { useAgentsServer, type AgentsServer } from "./agentsContext.js";
import { useAi } from "./store.js";
import { when } from "./words.js";

/** The line that connects Claude Code; other assistants ask for the address and the token. */
const claudeCode = (made: Connected) =>
  `claude mcp add --transport http arcazar ${made.address} --header "Authorization: Bearer ${made.token}"`;

function Once({ made, onDone }: { made: Connected; onDone: () => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  // Shown once, so it is brought into sight at once.
  const place = useRef<HTMLElement>(null);
  useEffect(() => {
    place.current?.scrollIntoView({ block: "start" });
  }, []);
  const copy = (what: string, text: string) => {
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(`${what} copied.`);
      },
      () => {
        setCopied("The browser did not allow copying. Select the text and copy it.");
      },
    );
  };
  return (
    <section
      ref={place}
      className="ai-job"
      aria-label="The new connection"
      data-connection={made.run.id}
    >
      <p>
        Give these to your assistant. The token is shown only now. Keep it like a password: it opens
        this project for {made.days} days, or until you end the connection.
      </p>
      <FormRow label="Address">
        {" "}
        <TextInput readOnly value={made.address} />
      </FormRow>
      <FormRow label="Token">
        {" "}
        <TextInput readOnly value={made.token} />
      </FormRow>
      <div className="actions">
        <Button
          onClick={() => {
            copy("Address", made.address);
          }}
        >
          Copy address
        </Button>
        <Button
          onClick={() => {
            copy("Token", made.token);
          }}
        >
          Copy token
        </Button>
        <Button
          onClick={() => {
            copy("Line for Claude Code", claudeCode(made));
          }}
        >
          Copy line for Claude Code
        </Button>
        <Button tone="accent" onClick={onDone}>
          Done
        </Button>
      </div>
      {copied !== null && <Notice>{copied}</Notice>}
    </section>
  );
}

export type ConnectionsServer = Pick<AgentsServer, "runs" | "connect" | "stop">;

interface Props {
  onFault: (e: unknown) => void;
  /** Without its own heading, where the words around it say what it is. */
  bare?: boolean;
  /** Outside a project's screen, as in the settings: its routes, and what follows an end. */
  server?: ConnectionsServer | null;
  onEnded?: () => void;
}

export function Connections({ onFault, bare = false, server: given, onEnded }: Props) {
  const around = useAgentsServer();
  const server = given ?? around;
  const [open, setOpen] = useState<AgentRun[]>([]);
  const [naming, setNaming] = useState(false);
  const [label, setLabel] = useState("");
  const [made, setMade] = useState<Connected | null>(null);
  const read = useCallback(async () => {
    if (server === null) return;
    const runs = await server.runs();
    setOpen(runs.filter((r) => r.source === "outside" && r.state === "running"));
  }, [server]);
  useEffect(() => {
    read().catch(onFault);
  }, [read, onFault]);
  if (server === null) return null;
  return (
    <>
      {!bare && (
        <>
          <h2>Your own assistants</h2>
          <p className="ai-quiet">
            Connect Claude, Codex or another assistant you already use. It works on an option of its
            own, and you decide whether to keep it.
          </p>
        </>
      )}
      {open.length > 0 && (
        <ul className="list" aria-label="Your own assistants">
          {open.map((r) => (
            <li key={r.id} className="ai-row" data-connection-open={r.id}>
              <span>{r.request}</span>
              <span className="ai-quiet">
                {r.expired === true
                  ? "Its 30 days are over. End it to see what it made."
                  : r.used_up === true
                    ? "Its calls are used up. End it to see what it made."
                    : `Connected ${when(r.created_at)}${r.used === true ? "" : ", waits for its first call"}`}
              </span>
              <Button
                label={`End ${r.request}`}
                onClick={() => {
                  server
                    .stop(r.id)
                    .then(() => {
                      setMade(null);
                      // What it made is checked now, and then waits in Work.
                      useAi.getState().setRun(r.id);
                      useAi.getState().setTab("work");
                      // The server may still be checking what it made.
                      setOpen((was) => was.filter((o) => o.id !== r.id));
                      onEnded?.();
                    })
                    .catch(onFault);
                }}
              >
                End
              </Button>
            </li>
          ))}
        </ul>
      )}
      {made !== null && (
        <Once
          made={made}
          onDone={() => {
            setMade(null);
          }}
        />
      )}
      {naming ? (
        <form
          className="ai-job"
          aria-label="Connect an assistant"
          onSubmit={(e) => {
            e.preventDefault();
            if (label.trim() === "") return;
            server
              .connect(label.trim())
              .then(async (found) => {
                setMade(found);
                setNaming(false);
                setLabel("");
                await read();
              })
              .catch(onFault);
          }}
        >
          <FormRow label="What you call it">
            {" "}
            <TextInput
              value={label}
              maxLength={60}
              required
              onChange={(e) => {
                setLabel(e.target.value);
              }}
            />
          </FormRow>
          <div className="actions">
            <Button type="submit" tone="accent">
              Connect
            </Button>
            <Button
              onClick={() => {
                setNaming(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button
          control="panels.arcazar-ai.connections-to-outside-assistants-through-their-own-subscriptions"
          onClick={() => {
            setMade(null);
            setNaming(true);
          }}
        >
          Connect an assistant
        </Button>
      )}
    </>
  );
}
