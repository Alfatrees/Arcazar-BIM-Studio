/** Opens the issues of the agent run that made a change (B0.9 R35), from the list of actions. */
import { useEffect, useRef } from "react";
import { useIssuesServer } from "../issues/issuesContext.js";
import { useIssues } from "../issues/store.js";
import { shellStore } from "./useShell.js";

export function useRunIssues(): (sequence: number) => void {
  const issues = useIssuesServer();
  /** The project on the screen: an answer about another one is dropped. */
  const here = useRef(issues);
  useEffect(() => {
    here.current = issues;
    return () => {
      here.current = null;
    };
  }, [issues]);
  return (sequence) => {
    const s = shellStore.getState();
    issues?.runOf(sequence).then(
      (run) => {
        if (here.current !== issues) return;
        if (run === null) s.setStatus("Nothing is kept of this agent run.");
        else useIssues.getState().ofRun(run);
        s.runScreenAction("issues.ofRun");
      },
      (e: unknown) => {
        if (here.current !== issues) return;
        s.setStatus(e instanceof Error ? e.message : String(e));
      },
    );
  };
}
