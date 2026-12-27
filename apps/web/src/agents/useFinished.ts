/** B0.29 section 2, Chat: a message of the browser when a run is finished while the person looks at
 * something else, if they asked for it. It never holds what was asked. */
import { useEffect, useRef } from "react";
import type { AgentRun } from "../state/server.js";
import { useChatChoice } from "./chatChoice.js";
import { isBusy, RUN_STATE } from "./words.js";

export function useFinished(run: AgentRun | null) {
  const wasBusy = useRef<string | null>(null);
  useEffect(() => {
    if (run === null) return;
    if (isBusy(run)) {
      wasBusy.current = run.id;
      return;
    }
    if (wasBusy.current !== run.id) return;
    wasBusy.current = null;
    if (!useChatChoice.getState().notify || document.hasFocus()) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const told = new Notification("Arcazar AI", { body: RUN_STATE[run.state], tag: run.id });
    told.onclick = () => {
      window.focus();
      told.close();
    };
  }, [run]);
}
