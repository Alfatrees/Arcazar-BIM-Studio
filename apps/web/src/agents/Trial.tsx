/**
 * B0.27 (R10): a try of an agent as it is being written. The work stands on an option of its own;
 * it is looked at, kept or discarded beside the drawing, as any other work.
 */
import { useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import { FormRow, Notice, TextArea } from "../design/parts.js";
import { shellStore } from "../shell/useShell.js";
import type { AgentContent, AgentRun, ServerClient } from "../state/server.js";
import { useAi } from "./store.js";
import { isBusy, RUN_STATE, taskWords } from "./words.js";

const WAIT_MS = 1000;

export function Trial(p: {
  server: ServerClient;
  project: string;
  agent: string;
  /** The version the content was written from. */
  base: number;
  /** What is typed now, or why it cannot be sent. */
  content: () => Partial<AgentContent> | string;
  onFault: (e: unknown) => void;
  onDrawing: () => void;
}) {
  const { server, project, onFault } = p;
  const [request, setRequest] = useState("");
  const [run, setRun] = useState<AgentRun | null>(null);
  const [starting, setStarting] = useState(false);
  const busy = run !== null && isBusy(run);
  const id = run?.id;
  useEffect(() => {
    if (!busy || id === undefined) return;
    let live = true;
    const timer = setInterval(() => {
      server.agentRun(project, id).then((found) => {
        if (live) setRun(found);
      }, onFault);
    }, WAIT_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [busy, id, server, project, onFault]);
  const start = () => {
    const content = p.content();
    if (typeof content === "string") {
      onFault(new Error(content));
      return;
    }
    if (starting || request.trim() === "") return;
    setStarting(true);
    onFault(null);
    server
      .tryAgent(project, p.agent, p.base, content, request.trim())
      .then(setRun, onFault)
      .finally(() => {
        setStarting(false);
      });
  };
  const see = () => {
    if (run === null) return;
    useAi.setState({ run: run.id, tab: "work" });
    shellStore.getState().runScreenAction("ai.ask");
    p.onDrawing();
  };
  return (
    <>
      <p className="ai-quiet">
        It works on an option of its own with what stands on this page, saved or not. The agent is
        not changed by it.
      </p>
      <form
        className="agent-line"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        <FormRow label="A request to try it with">
          <TextArea
            rows={2}
            value={request}
            maxLength={20_000}
            placeholder="Two storeys, as much garden as possible"
            onChange={(e) => {
              setRequest(e.target.value);
            }}
          />
        </FormRow>
        <Button type="submit" ready={request.trim() !== "" && !starting && !busy}>
          Try it
        </Button>
      </form>
      {run !== null && (
        <div className="agent-trial" data-trial={run.state} aria-live="polite">
          <b>{RUN_STATE[run.state]}</b>
          {busy &&
            (run.tasks ?? [])
              .filter((t) => t.state === "running")
              .map((t) => (
                <span key={t.number} className="ai-quiet">
                  {taskWords(t)}
                </span>
              ))}
          {run.headline != null && <p>{run.headline}</p>}
          {run.summary !== null && <p>The agent says: {run.summary}</p>}
          {run.error !== null && <Notice>{run.error.message}</Notice>}
          <div className="actions">
            {busy ? (
              <Button
                onClick={() => {
                  server.endAgents(project, run.id, "stop").then(setRun, onFault);
                }}
              >
                Stop
              </Button>
            ) : (
              <Button tone="accent" onClick={see}>
                See it on the drawing
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
