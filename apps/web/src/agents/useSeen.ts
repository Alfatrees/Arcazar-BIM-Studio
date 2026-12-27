/**
 * B0.24 R36: looks whether an AI can answer: on opening, every 20 seconds, when the page comes
 * back into view or on the net, and at once when asked to, as after a refusal.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { isOff } from "../shell/switches.js";
import { ServerError, type ModelInfo } from "../state/server.js";
import type { AgentsServer } from "./agentsContext.js";
import type { Seen } from "./chatState.js";
import { useInvitation } from "./store.js";

const EVERY_MS = 20_000;
/** A server that says nothing for so long is out of reach. */
const LONGEST_MS = 15_000;
export const OFF = "agents.runtime.switched_off";

const answerOf = (found: PromiseSettledResult<ModelInfo>): Seen["answer"] => {
  if (found.status === "fulfilled") return found.value;
  return found.reason instanceof ServerError && found.reason.code === OFF ? "off" : "gone";
};

export function useSeen(server: Pick<AgentsServer, "model" | "look"> | null): {
  seen: Seen;
  look: () => void;
} {
  const [seen, setSeen] = useState<Seen>({ answer: isOff("web.chat") ? "off" : null, runs: [] });
  const asked = useRef(0);
  const waiting = useRef(false);
  /** Asked for while a look was under way: one more follows it. */
  const next = useRef(false);
  const look = useCallback(() => {
    if (server === null) return;
    if (waiting.current) {
      next.current = true;
      return;
    }
    const mine = ++asked.current;
    waiting.current = true;
    const before = useInvitation.getState().changes;
    const late = new Promise<null>((done) => setTimeout(done, LONGEST_MS, null));
    void Promise.race([Promise.allSettled([server.model(), server.look()]), late]).then((found) => {
      // The answer for a project that was left is not shown.
      if (mine !== asked.current) return;
      waiting.current = false;
      if (next.current) {
        next.current = false;
        look();
      }
      if (found === null) {
        setSeen((was) => ({ answer: "gone", runs: was.runs }));
        return;
      }
      const [model, runs] = found;
      const answer = answerOf(model);
      // Without the runs nobody knows whether an assistant is connected.
      if (runs.status === "fulfilled") setSeen({ answer, asked: before, ...runs.value });
      else setSeen((was) => ({ answer: answer === "off" ? "off" : "gone", runs: was.runs }));
    });
  }, [server]);
  useEffect(() => {
    const again = () => {
      if (!waiting.current && document.visibilityState === "visible") look();
    };
    look();
    const timer = setInterval(again, EVERY_MS);
    window.addEventListener("focus", again);
    window.addEventListener("online", look);
    document.addEventListener("visibilitychange", again);
    return () => {
      asked.current++;
      waiting.current = false;
      next.current = false;
      clearInterval(timer);
      window.removeEventListener("focus", again);
      window.removeEventListener("online", look);
      document.removeEventListener("visibilitychange", again);
    };
  }, [look]);
  return { seen, look };
}

/** The invitation answered in another browser is answered here too (B0.29 R21). */
export function useHeard({ answer, asked = 0 }: Seen) {
  useEffect(() => {
    if (typeof answer === "object" && answer !== null)
      useInvitation.getState().heard(answer.invitation_answered, asked);
  }, [answer, asked]);
}
