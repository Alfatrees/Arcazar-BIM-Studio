/**
 * B0.7 module D: the Work tab: ask in words, or choose a ready job; then watch the run. A ready
 * job names its tasks itself, so no model plans it.
 */
import { ListItem, Notice, TextArea } from "../design/parts.js";
import { Button, IconButton } from "../design/controls.js";
import { useOnScreen } from "../design/planned.js";
import { control } from "../shell/commands.js";
import type { AgentRun, ModelInfo } from "../state/server.js";
import type { AgentsServer } from "./agentsContext.js";
import { LONGEST, ReadyJobs, TOO_LONG } from "./Jobs.js";
import { GoBack, RunView } from "./RunView.js";
import { useAi } from "./store.js";
import { useWork } from "./useWork.js";
import { inShort, RUN_STATE, when } from "./words.js";

const LATER = ["chat-threads", "attached-files", "voice"].map((n) =>
  control(`panels.arcazar-ai.${n}`),
);
const LIST = (server: AgentsServer) => server.runs();

/** The runs so far, each opened by a press. */
export function Earlier({
  runs,
  onOpen,
  onFault,
  off = false,
}: {
  /** Switched off: what was made is read, and nothing goes back. */
  off?: boolean;
  runs: readonly AgentRun[];
  onOpen?: () => void;
  onFault: (e: unknown) => void;
}) {
  const kept = runs.find((r) => r.can_go_back === true);
  return (
    runs.length > 0 && (
      <>
        {!off && kept !== undefined && <GoBack run={kept} onFault={onFault} />}
        <h2>Earlier work</h2>
        <ul className="list" aria-label="Earlier work">
          {runs.map((r) => (
            <li key={r.id}>
              <ListItem
                onClick={() => {
                  useAi.getState().setRun(r.id);
                  onOpen?.();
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
    )
  );
}

export function Work({ model, onFault }: { model: ModelInfo; onFault: (e: unknown) => void }) {
  const ask = useAi((s) => s.ask);
  const { setAsk } = useAi.getState();
  const onScreen = useOnScreen();
  const { server, runs, run, busy, note, setNote, setShown, start, back } = useWork(LIST, onFault);
  if (server === null) return null;
  const send = () => {
    if (ask.trim().length > LONGEST) setNote(TOO_LONG);
    else if (ask.trim() !== "") start(ask.trim(), []);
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
  const earlier = <Earlier runs={runs} onFault={onFault} />;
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
      <ReadyJobs onStart={start}>
        {onScreen(LATER[0]?.phase) && (
          <div className="actions" role="group" aria-label="Planned">
            {LATER.map((c) => (
              <Button key={c.id} tone="quiet" later={c.phase} control={c.id}>
                {c.label}
              </Button>
            ))}
          </div>
        )}
      </ReadyJobs>
      {note !== null && <Notice>{note}</Notice>}
      {model.kind === "test" && <p className="ai-quiet">Test model. It follows a fixed script.</p>}
      {model.kind === "own-plan" && (
        <p className="ai-quiet">Arcazar AI thinks with your own Claude plan.</p>
      )}
      {earlier}
    </>
  );
}
