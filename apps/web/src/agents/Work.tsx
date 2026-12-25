/**
 * B0.7 module D: the Work tab: ask in words, or choose a ready job; then watch the run. A ready
 * job names its tasks itself, so no model plans it.
 */
import { Checkbox, FormRow, ListItem, Notice, TextArea, TextInput } from "../design/parts.js";
import { useCallback, useEffect, useState } from "react";
import { Button, IconButton } from "../design/controls.js";
import { useOnScreen } from "../design/planned.js";
import { control } from "../shell/commands.js";
import { useShell } from "../shell/useShell.js";
import type { AgentRun, AgentTaskAsk, ModelInfo } from "../state/server.js";
import { useAgentsServer } from "./agentsContext.js";
import { GoBack, RunView } from "./RunView.js";
import { useAi } from "./store.js";
import { inShort, isBusy, RUN_STATE, UNSAVED, when } from "./words.js";

const WAIT_MS = 1000;
const LATER = ["chat-threads", "attached-files", "voice"].map((n) =>
  control(`panels.arcazar-ai.${n}`),
);
/** The longest request the server takes: a whole brief. */
const LONGEST = 20_000;
const TOO_LONG = "This is longer than 20,000 characters. Shorten it, or give it in two parts.";
const COUNTS = [1, 2, 3, 4, 5, 6];
const whole = (text: string): number | undefined =>
  /^\d+$/.test(text.trim()) ? Number(text.trim()) : undefined;

function MassingJob({ onStart }: { onStart: (request: string, tasks: AgentTaskAsk[]) => void }) {
  const [counts, setCounts] = useState<number[]>([1, 2]);
  const [floors, setFloors] = useState("4");
  const n = whole(floors);
  const ready = counts.length > 0 && n !== undefined && n >= 1 && n <= 100;
  return (
    <div className="ai-job" role="group" aria-label="Massing options">
      <fieldset>
        <legend>Elements on the site. Each number you tick becomes an option.</legend>
        <div className="ai-ticks">
          {COUNTS.map((c) => (
            <Checkbox
              key={c}
              checked={counts.includes(c)}
              onChange={(on) => {
                setCounts(
                  on ? [...counts, c].sort((a, b) => a - b) : counts.filter((x) => x !== c),
                );
              }}
            >
              {c}
            </Checkbox>
          ))}
        </div>
      </fieldset>
      <FormRow label="Floors">
        {" "}
        <TextInput
          inputMode="numeric"
          value={floors}
          onChange={(e) => {
            setFloors(e.target.value);
          }}
        />
      </FormRow>
      {!ready && <Notice role="alert">Tick at least one number, and give 1 to 100 floors.</Notice>}
      <Button
        tone="accent"
        onClick={() => {
          if (!ready) return;
          onStart(
            `Massing options with ${String(n)} floors`,
            counts.map((c) => ({
              agent: "massing-designer",
              title: `${String(c)} ${c === 1 ? "element" : "elements"}, ${String(n)} ${n === 1 ? "floor" : "floors"}`,
              text: "Use as much of the floor area allowed as fits.",
              asked: { blocks: c, floors: n },
            })),
          );
        }}
      >
        Make the options
      </Button>
    </div>
  );
}

/** B0.15 R21: a client's brief, read into rows of the programme. It needs no plot. */
function BriefJob({ onStart }: { onStart: (request: string, tasks: AgentTaskAsk[]) => void }) {
  const [brief, setBrief] = useState("");
  const long = brief.trim().length > LONGEST;
  return (
    <div className="ai-job" role="group" aria-label="Programme from a brief">
      <FormRow label="Paste or type the brief. Only rooms it names are taken.">
        <TextArea
          rows={6}
          value={brief}
          onChange={(e) => {
            setBrief(e.target.value);
          }}
        />
      </FormRow>
      {long && <Notice role="alert">{TOO_LONG}</Notice>}
      <Button
        tone="accent"
        onClick={() => {
          if (long || brief.trim() === "") return;
          onStart(brief.trim(), [
            {
              agent: "brief-reader",
              title: "Programme from the brief",
              text: "Turn the brief into rows of the programme.",
            },
          ]);
        }}
      >
        Read the brief
      </Button>
    </div>
  );
}

export function Work({ model, onFault }: { model: ModelInfo; onFault: (e: unknown) => void }) {
  const server = useAgentsServer();
  const ask = useAi((s) => s.ask);
  const chosen = useAi((s) => s.run);
  const { setAsk, setRun } = useAi.getState();
  const onScreen = useOnScreen();
  const unsent = useShell((s) => s.link.unsent);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [run, setShown] = useState<AgentRun | null>(null);
  const [job, setJob] = useState<"massing" | "brief" | null>(null);
  const [note, setNote] = useState<string | null>(null);

  // On opening: the runs so far; one still at work or waiting for a choice is shown at once.
  useEffect(() => {
    let live = true;
    server
      ?.runs()
      .then((found) => {
        if (!live) return;
        setRuns(found);
        const open = found.find(
          // A connected assistant is at work until it is ended: it is shown in Team.
          (r) => (isBusy(r) && r.source === "panel") || r.state === "waiting",
        );
        if (useAi.getState().run === null && open !== undefined) setRun(open.id);
      })
      .catch(onFault);
    return () => {
      live = false;
    };
  }, [server, onFault, setRun]);

  const read = useCallback(
    async (id: string) => {
      if (server === null) return;
      const found = await server.run(id);
      // An answer that comes after another run was chosen is not shown.
      if (useAi.getState().run === id) setShown(found);
    },
    [server],
  );
  useEffect(() => {
    if (chosen === null) setShown(null);
    else read(chosen).catch(onFault);
  }, [chosen, read, onFault]);

  const busy = run !== null && isBusy(run);
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => {
      read(run.id).catch(onFault);
    }, WAIT_MS);
    return () => {
      clearInterval(timer);
    };
  }, [busy, run?.id, read, onFault]);

  if (server === null) return null;
  const start = (request: string, tasks: AgentTaskAsk[]) => {
    // The agents begin from what the server holds.
    if (unsent > 0) {
      setNote(UNSAVED);
      return;
    }
    setNote(null);
    onFault(null);
    server
      .start(request, tasks)
      .then((made) => {
        setAsk("");
        setJob(null);
        setRun(made.id);
        setShown(made);
      })
      .catch(onFault);
  };
  const send = () => {
    if (ask.trim().length > LONGEST) setNote(TOO_LONG);
    else if (ask.trim() !== "") start(ask.trim(), []);
  };
  const back = () => {
    setRun(null);
    server.runs().then(setRuns).catch(onFault);
  };

  if (run !== null) {
    return (
      <>
        <RunView run={run} onRun={setShown} onFault={onFault} />
        {!busy && (
          <Button tone="quiet" onClick={back}>
            Ask for something else
          </Button>
        )}
      </>
    );
  }
  const kept = runs.find((r) => r.can_go_back === true);
  const earlier = runs.length > 0 && (
    <>
      {kept !== undefined && <GoBack run={kept} onFault={onFault} />}
      <h2>Earlier work</h2>
      <ul className="list" aria-label="Earlier work">
        {runs.map((r) => (
          <li key={r.id}>
            <ListItem
              onClick={() => {
                setRun(r.id);
              }}
            >
              <span>{inShort(r.request)}</span>
              <span className="ai-quiet">
                {RUN_STATE[r.state]}, {when(r.created_at)}
              </span>
            </ListItem>
          </li>
        ))}
      </ul>
    </>
  );
  if (model.kind === "none") {
    return (
      <>
        <p className="panel-note" data-no-model>
          No AI model is set up yet. The drawing, the rules and the reports work without one. You
          can connect your own assistant in Team.
        </p>
        {earlier}
      </>
    );
  }
  return (
    <>
      <form
        className="ai-ask"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <TextArea
          look="bare"
          aria-label="Ask Arcazar AI"
          placeholder="Ask Arcazar AI"
          rows={ask.length > 40 ? 3 : 1}
          value={ask}
          data-control="panels.arcazar-ai.ask-with-the-agents-work-team-and-log"
          onChange={(e) => {
            setAsk(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <IconButton icon="send" label="Send" kind="head" onClick={send} />
      </form>
      <div className="actions" role="group" aria-label="Ready jobs">
        <Button
          pressed={job === "massing"}
          onClick={() => {
            setJob(job === "massing" ? null : "massing");
          }}
        >
          Massing options
        </Button>
        <Button
          pressed={job === "brief"}
          onClick={() => {
            setJob(job === "brief" ? null : "brief");
          }}
        >
          Programme from a brief
        </Button>
        <Button
          onClick={() => {
            start("Explain the rules this option breaks, and try one fix", [
              {
                agent: "rule-adviser",
                title: "Broken rules explained",
                text: "Explain each broken rule and try one correction.",
              },
            ]);
          }}
        >
          Broken rules
        </Button>
        <Button
          onClick={() => {
            start("Make the feasibility report", [
              {
                agent: "report-maker",
                title: "Feasibility report",
                text: "Make the feasibility report of the model as it stands.",
              },
            ]);
          }}
        >
          Report
        </Button>
      </div>
      {onScreen(LATER[0]?.phase) && (
        <div className="actions" role="group" aria-label="Planned">
          {LATER.map((c) => (
            <Button key={c.id} tone="quiet" later={c.phase} control={c.id}>
              {c.label}
            </Button>
          ))}
        </div>
      )}
      {job === "massing" && <MassingJob onStart={start} />}
      {job === "brief" && <BriefJob onStart={start} />}
      {note !== null && <Notice>{note}</Notice>}
      {model.kind === "test" && <p className="ai-quiet">Test model. It follows a fixed script.</p>}
      {model.kind === "own-plan" && (
        <p className="ai-quiet">Arcazar AI thinks with your own Claude plan.</p>
      )}
      {earlier}
    </>
  );
}
