/**
 * B0.9 `web.issues`: reads the issues while the project is open, for the badge, the message and
 * the panel. An audit begins by itself on the server, so the list is asked for now and then, and
 * often while something is under way.
 */
import { useEffect, useRef } from "react";
import { shellStore } from "../shell/useShell.js";
import type { IssueList } from "../state/server.js";
import { useInUnits } from "../state/units.js";
import { useIssuesServer } from "./issuesContext.js";
import { useIssues } from "./store.js";
import { newest, news } from "./words.js";

const QUIET_MS = 15_000;
const BUSY_MS = 2_000;

export function IssuesData() {
  const server = useIssuesServer();
  const asked = useIssues((s) => s.asked);
  const busy = useIssues(
    (s) =>
      s.list !== null &&
      (s.list.audit.last?.state === "running" || s.list.issues.some((i) => i.state === "fixing")),
  );
  const seen = useRef<number | null>(null);
  const inUnits = useInUnits();
  const words = useRef(inUnits);
  words.current = inUnits;

  useEffect(() => {
    seen.current = null;
  }, [server]);

  useEffect(() => {
    if (server === null) return;
    // An answer that comes after the project was left, or after a newer question, is dropped.
    let live = true;
    let reading = false;
    const took = (list: IssueList) => {
      const s = useIssues.getState();
      const said = seen.current === null ? null : news(list, seen.current);
      seen.current = newest(list);
      s.took(list);
      if (said !== null && s.messages) shellStore.getState().setStatus(words.current(said));
    };
    const look = () => {
      // One question at a time, so that a slow answer is waited for and not asked for again.
      if (document.hidden || reading) return;
      reading = true;
      server
        .list()
        .then(
          (list) => {
            if (live) took(list);
          },
          (e: unknown) => {
            if (live) useIssues.getState().failed(e instanceof Error ? e.message : String(e));
          },
        )
        .finally(() => {
          reading = false;
        });
    };
    look();
    const timer = setInterval(look, busy ? BUSY_MS : QUIET_MS);
    document.addEventListener("visibilitychange", look);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [server, busy, asked]);
  return null;
}
