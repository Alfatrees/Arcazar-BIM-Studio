/**
 * The work of the agents in the open project: the runs so far, the one looked at, read again
 * while it is busy, and the start of a new one. For the present panel and the new screen's chat.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "../shell/useShell.js";
import type { AgentRun, AgentTaskAsk } from "../state/server.js";
import { useAgentsServer, type AgentsServer } from "./agentsContext.js";
import { useAi } from "./store.js";
import { isBusy, UNSAVED } from "./words.js";

const WAIT_MS = 1000;

/** `list` reads the runs. `onMissed` is told of a read that nobody asked for and that failed. All
 * three must stay the same functions from one drawing to the next. */
export function useWork(
  list: (server: AgentsServer) => Promise<AgentRun[]>,
  onFault: (e: unknown) => void,
  onMissed: (e: unknown) => void = onFault,
) {
  const server = useAgentsServer();
  const chosen = useAi((s) => s.run);
  const { setRun } = useAi.getState();
  const unsent = useShell((s) => s.link.unsent);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [run, setShown] = useState<AgentRun | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  const starting = useRef(false);
  const shown = useRef<string | null>(null);
  useEffect(() => {
    shown.current = run?.id ?? null;
  }, [run?.id]);

  // On opening: the runs so far; one still at work or waiting for a choice is shown at once.
  useEffect(() => {
    let live = true;
    if (server === null) return;
    list(server)
      .then((found) => {
        if (!live) return;
        setRuns(found);
        const open = found.find(
          // A connected assistant is at work until it is ended: it is shown in Team.
          (r) => (isBusy(r) && r.source === "panel") || r.state === "waiting",
        );
        if (useAi.getState().run === null && open !== undefined) setRun(open.id);
      })
      .catch(onMissed);
    return () => {
      live = false;
    };
  }, [server, list, onMissed, setRun, turn]);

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
    else
      read(chosen).catch((e: unknown) => {
        // Just started, so shown already: it stays, and is read again while it is busy.
        if (shown.current === chosen) {
          onMissed(e);
          return;
        }
        // Not shown, so not chosen either: it can be opened again.
        if (useAi.getState().run === chosen) setRun(null);
        onFault(e);
      });
  }, [chosen, read, onFault, onMissed, setRun]);

  const busy = run !== null && isBusy(run);
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => {
      read(run.id).catch(onMissed);
    }, WAIT_MS);
    return () => {
      clearInterval(timer);
      useAi.setState((s) => ({ ended: s.ended + 1 }));
    };
  }, [busy, run?.id, read, onMissed]);

  const start = (request: string, tasks: AgentTaskAsk[]) => {
    if (server === null || starting.current) return;
    // The agents begin from what the server holds.
    if (unsent > 0) {
      setNote(UNSAVED);
      return;
    }
    setNote(null);
    onFault(null);
    starting.current = true;
    server
      .start(request, tasks)
      .then((made) => {
        // Only what was sent is taken away, not what was typed since.
        const { ask, brief } = useAi.getState();
        if (ask.trim() === request) useAi.setState({ ask: "", tab: "work" });
        if (tasks.length > 0) useAi.setState({ job: null });
        if (brief.trim() === request) useAi.setState({ brief: "" });
        setRun(made.id);
        setShown(made);
      })
      .catch(onFault)
      .finally(() => {
        starting.current = false;
      });
  };
  const back = () => {
    setRun(null);
    if (server !== null) list(server).then(setRuns).catch(onFault);
  };
  /** Reads the runs again, as when the server is back. */
  const again = useCallback(() => {
    setTurn((n) => n + 1);
  }, []);
  return { server, runs, run, busy, note, setNote, setShown, start, back, again };
}
