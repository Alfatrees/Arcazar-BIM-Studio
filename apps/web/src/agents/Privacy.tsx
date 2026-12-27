/**
 * B0.29 R14: whether Arcazar AI may work in this project, and what its last run and its last
 * research sent, to whom, exactly as it went out. The server keeps the requests and never a key.
 */
import { useEffect, useState } from "react";
import { Fold } from "../design/boxes.js";
import { Button } from "../design/controls.js";
import { Checkbox, Notice } from "../design/parts.js";
import { Setting } from "../shell/Setting.js";
import { save } from "../state/save.js";
import type { AiPrivacy, AiSent, ServerClient } from "../state/server.js";
import { useTask } from "./useTask.js";
import { useAgentNames } from "./useAgentNames.js";
import { inShort, providerWords, toolWords, when } from "./words.js";

interface Props {
  server: ServerClient;
  project: string;
}

export function Privacy({ server, project }: Props) {
  const [found, setFound] = useState<AiPrivacy | null>(null);
  const { note, busy, run } = useTask();
  const nameOf = useAgentNames(server, project);
  const look = () =>
    run(async () => {
      setFound(await server.aiPrivacy(project));
      return null;
    });
  useEffect(() => void look(), [server, project]);

  if (found === null)
    return (
      <Notice role={note?.role ?? "status"}>
        {note?.words ?? "Looking."}{" "}
        {note !== null && <Button onClick={() => void look()}>Try again</Button>}
      </Notice>
    );
  const one = (s: AiSent) => (
    <Request key={s.id} s={s} name={nameOf(s.agent)} server={server} project={project} />
  );
  const last = found.run;
  const turn = (on: boolean) =>
    run(async () => {
      // The tick follows the hand; it goes back when the server did not take it.
      setFound({ ...found, off: !on });
      try {
        setFound(await server.setAiPrivacy(project, { off: !on }));
      } catch (e) {
        setFound(found);
        throw e;
      }
      return on
        ? "Arcazar AI may work in this project again."
        : "Arcazar AI is off for this project. Nothing more is sent.";
    });
  return (
    <>
      <Setting
        id="privacy-switch"
        title="Arcazar AI in this project"
        changed={found.off}
        onBack={() => turn(true)}
      >
        <Checkbox
          checked={!found.off}
          onChange={(on) => {
            if (busy) return;
            void turn(on);
          }}
        >
          Arcazar AI may work in this project
        </Checkbox>
        <p>
          Without the tick nothing of this project is sent any more: to no AI provider, to no tool
          server and to no assistant of your own. Work that is under way ends before its next step.
          Drawing, checking and reports go on without an AI.
        </p>
      </Setting>
      <section className="settings-card" aria-labelledby="privacy-run">
        <h2 id="privacy-run">What the last run sent</h2>
        <p className="ai-quiet">
          The last one that asked an AI provider. A run that was stopped before that sent nothing.
        </p>
        {last === null ? (
          <p>
            Nothing is kept: no agent has worked here since this page exists, or its talk was
            deleted.
          </p>
        ) : (
          <>
            <p>
              “{inShort(last.request)}”, {when(last.at)}
            </p>
            {last.sent.length === 0 && <p>It sent nothing to an AI provider.</p>}
            <div className="sent-list">{last.sent.map(one)}</div>
            <h3>To tool servers</h3>
            {last.servers.length === 0 && <p>Nothing.</p>}
            <ul className="sent-servers">
              {last.servers.map((s) => (
                <li key={`${String(s.task)}:${String(s.step)}:${s.tool}:${s.at}`}>
                  <span>
                    {s.server ?? "A server that was removed"}: {toolWords(s.tool)}
                  </span>
                  <span className="ai-quiet">
                    {nameOf(s.agent)}, {when(s.at)}
                  </span>
                  <span className="ai-sent">{JSON.stringify(s.arguments, null, 1)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section className="settings-card" aria-labelledby="privacy-research">
        <h2 id="privacy-research">What the last bye-law research sent</h2>
        {found.research.length === 0 && <p>Nothing is kept.</p>}
        <div className="sent-list">{found.research.map(one)}</div>
      </section>
      <p className="ai-quiet">
        Only the last run and the last research are kept whole. A request to a provider that could
        not be reached is shown too: how far it came is not known. What a research sent goes with
        “Delete all” under History and memory, or when its time is over. A key goes beside a
        request, never in it, and is not kept here. An assistant of your own reads the project by
        itself: what it asked for is in the log.
      </p>
      <Notice key={note?.role} role={note?.role ?? "status"} className="may-note">
        {note?.words ?? "The switch holds at once."}
      </Notice>
    </>
  );
}

/** With the line breaks within its texts as line breaks, for the eye; the file has their signs. */
const readable = (json: string) =>
  json.replace(/\\(.)/g, (pair, sign: string) => (sign === "n" ? "\n" : pair));

/** One request: to whom and when; opened, all of it. */
function Request(p: { s: AiSent; name: string; server: ServerClient; project: string }) {
  const { s, server, project } = p;
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const { note, run } = useTask();
  const title = s.step === null ? p.name : `${p.name}, step ${String(s.step)}`;
  return (
    <Fold
      title={title}
      note={`${providerWords(s.provider)}, ${when(s.at)}`}
      open={open}
      onToggle={() => {
        setOpen(!open);
        if (!open && text === null)
          void run(async () => {
            setText(await server.aiSent(project, s.id));
            return null;
          });
      }}
    >
      <div className="sent-one">
        <p className="ai-quiet">
          {s.model === s.provider ? "" : `Model ${s.model}. `}
          Every word and figure as it was sent; only line breaks are added, to read it.
        </p>
        {text === null ? (
          <Notice role={note?.role ?? "status"}>{note?.words ?? "Looking."}</Notice>
        ) : (
          <>
            {/* Long: it scrolls by itself, also with the keyboard. */}
            <div className="sent-body" role="region" aria-label={`Sent by ${title}`} tabIndex={0}>
              {readable(text)}
            </div>
            <Button
              label={`Save what ${title} sent`}
              onClick={() => {
                save(new Blob([text], { type: "application/json" }), "sent.json");
              }}
            >
              Save as a file
            </Button>
          </>
        )}
      </div>
    </Fold>
  );
}
