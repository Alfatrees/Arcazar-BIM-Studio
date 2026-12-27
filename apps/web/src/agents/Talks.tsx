/**
 * B0.29 R15: the talks of a project: how long their words are kept, all of them as a text, and
 * deleting them. Only words are deleted; the server keeps the usage, the approvals and the
 * history of the design.
 */
import { useEffect, useRef, useState } from "react";
import { PlannedRow } from "../design/boxes.js";
import { Button } from "../design/controls.js";
import { FormRow, Notice, Question, Select } from "../design/parts.js";
import { save } from "../state/save.js";
import { ServerError, type ServerClient, type Talk } from "../state/server.js";
import { useTask } from "./useTask.js";
import { inShort, when } from "./words.js";

const TIMES: [number, string][] = [
  [7, "7 days"],
  [30, "30 days"],
  [90, "90 days"],
  [180, "180 days"],
  [365, "1 year"],
  [1095, "3 years"],
  [3650, "10 years"],
];
const GOES =
  "Its words go: what was asked, what the agents answered, and what was sent. The design, its history, your approvals and what was spent stay, and so does the name of an option made for it. A kept proposal can then no longer be taken back in one step.";

interface Props {
  server: ServerClient;
  project: string;
}

export function Talks({ server, project }: Props) {
  const [talks, setTalks] = useState<Talk[] | null>(null);
  const [more, setMore] = useState(false);
  const [days, setDays] = useState(0);
  /** What is asked before it is done: a talk, all of them, or a shorter time and its words. */
  const [asking, setAsking] = useState<Talk | "all" | { days: number; why: string } | null>(null);
  const { note, busy, run } = useTask();
  const heading = useRef<HTMLHeadingElement>(null);
  /** Where the keyboard was when a question was asked: there it goes on. */
  const from = useRef<HTMLElement | null>(null);
  const ask = (what: typeof asking) => {
    from.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setAsking(what);
  };
  const answered = () => {
    setAsking(null);
    from.current?.focus();
  };

  const read = async () => {
    const [now, page] = await Promise.all([server.aiPrivacy(project), server.talks(project)]);
    setDays(now.keep_days);
    setTalks(page.talks);
    setMore(page.more);
  };
  const look = () => run(async () => (await read(), null));
  useEffect(() => void look(), [server, project]);

  const forget = async (talk?: string) => {
    const done = await run(async () => {
      const gone = await server.forgetTalks(project, talk);
      await read();
      return gone === 1 ? "The talk is deleted." : `${String(gone)} talks are deleted.`;
    });
    setAsking(null);
    // The button that was pressed is gone with its talk.
    if (done) heading.current?.focus();
  };
  const keep = (wanted: number, confirm: boolean) =>
    run(async () => {
      try {
        const now = await server.setAiPrivacy(project, { keep_days: wanted, confirm });
        setDays(now.keep_days);
        if (confirm) answered();
      } catch (e) {
        if (!(e instanceof ServerError) || e.code !== "agents.runtime.confirm_needed") throw e;
        ask({ days: wanted, why: e.message });
        return null;
      }
      if (confirm) await read();
      return `Talks are now kept for ${timeWords(wanted)}.`;
    });

  if (talks === null)
    return (
      <Notice role={note?.role ?? "status"}>
        {note?.words ?? "Looking."}{" "}
        {note !== null && <Button onClick={() => void look()}>Try again</Button>}
      </Notice>
    );
  const cancel = (
    <Button autoFocus onClick={answered}>
      Keep
    </Button>
  );
  const shorter = asking !== null && asking !== "all" && "days" in asking ? asking : null;
  return (
    <>
      <section className="settings-card" aria-labelledby="talks-time">
        <h2 id="talks-time">How long talks are kept</h2>
        <FormRow label="Kept for">
          <Select
            value={shorter?.days ?? days}
            disabled={busy}
            onChange={(e) => void keep(Number(e.currentTarget.value), false)}
          >
            {!TIMES.some(([n]) => n === days) && <option value={days}>{timeWords(days)}</option>}
            {TIMES.map(([n, words]) => (
              <option key={n} value={n}>
                {words}
              </option>
            ))}
          </Select>
        </FormRow>
        <p className="ai-quiet">
          After that their words are deleted by themselves. It is 180 days unless you change it.
        </p>
        {shorter !== null && (
          <Question label="Delete older talks">
            <p>{shorter.why}</p>
            <div className="actions">
              <Button tone="accent" ready={!busy} onClick={() => void keep(shorter.days, true)}>
                Delete them and keep for {timeWords(shorter.days)}
              </Button>
              {cancel}
            </div>
          </Question>
        )}
      </section>
      <section className="settings-card" aria-labelledby="talks-list">
        <h2 id="talks-list" ref={heading} tabIndex={-1}>
          Talks of this project
        </h2>
        {talks.length === 0 ? (
          <p>No talk is kept. A talk begins when you ask Arcazar AI for something.</p>
        ) : (
          <>
            <div className="actions">
              <Button
                ready={!busy}
                onClick={() =>
                  void run(async () => {
                    save(await server.talkFile(project), "talks.md");
                    return "All talks are saved as a file.";
                  })
                }
              >
                Save all as a file
              </Button>
              <Button
                ready={!busy && talks.some((t) => t.over)}
                onClick={() => {
                  ask("all");
                }}
              >
                Delete all
              </Button>
            </div>
            {asking === "all" && (
              <Question label="Delete all talks">
                <p>
                  Delete every talk that is over, also those not shown here? This cannot be undone.{" "}
                  {GOES}
                </p>
                <div className="actions">
                  <Button tone="accent" ready={!busy} onClick={() => void forget()}>
                    Delete all talks
                  </Button>
                  {cancel}
                </div>
              </Question>
            )}
            <ul className="talks">
              {talks.map((t) => {
                const name = t.outside ? `Your own assistant: ${t.request}` : inShort(t.request);
                return (
                  <li key={t.id} data-talk={t.id}>
                    <span className="talk-words">
                      {name}
                      <span className="ai-quiet">
                        {when(t.at)}
                        {!t.over &&
                          ". Under way, or waiting for you: it can be deleted afterwards."}
                      </span>
                    </span>
                    <span className="actions">
                      <Button
                        label={`Save “${name}”`}
                        ready={!busy}
                        onClick={() =>
                          void run(async () => {
                            save(await server.talkFile(project, t.id), "talk.md");
                            return "The talk is saved as a file.";
                          })
                        }
                      >
                        Save
                      </Button>
                      <Button
                        label={`Delete “${name}”`}
                        ready={!busy && t.over}
                        onClick={() => {
                          ask(t);
                        }}
                      >
                        Delete
                      </Button>
                    </span>
                    {asking === t && (
                      <Question label="Delete this talk">
                        <p>Delete this talk? This cannot be undone. {GOES}</p>
                        <div className="actions">
                          <Button tone="accent" ready={!busy} onClick={() => void forget(t.id)}>
                            Delete the talk
                          </Button>
                          {cancel}
                        </div>
                      </Question>
                    )}
                  </li>
                );
              })}
            </ul>
            {more && (
              <Button
                ready={!busy}
                onClick={() =>
                  void run(async () => {
                    const next = await server.talks(project, talks.at(-1)?.id);
                    setTalks([...talks, ...next.talks]);
                    setMore(next.more);
                    return null;
                  })
                }
              >
                Show older talks
              </Button>
            )}
          </>
        )}
      </section>
      <section className="settings-card" aria-label="What is still to come">
        <PlannedRow icon="ai" label="Memory: what Arcazar AI remembers of you" later="B1" />
      </section>
      <Notice key={note?.role} role={note?.role ?? "status"} className="may-note">
        {note?.words ?? "Deleting takes words only. The design and its history stay."}
      </Notice>
    </>
  );
}

const timeWords = (days: number) =>
  TIMES.find(([n]) => n === days)?.[1] ?? (days === 1 ? "1 day" : `${String(days)} days`);
