/**
 * B0.24 R36 (D-199): whether an AI can answer, as one state with its words. The states stand in
 * section 2 of the specification, the highest first; this file is that table and nothing else.
 */
import type { AgentRun, ModelInfo } from "../state/server.js";

/** What the last look at the server gave. */
export interface Seen {
  /** `off`: Arcazar AI is switched off; `gone`: the server cannot be reached; null: no answer yet. */
  answer: ModelInfo | "off" | "gone" | null;
  runs: readonly AgentRun[];
}

export type ChatState =
  | { kind: "off" | "looking" | "unreachable" | "none" }
  | { kind: "attention"; reason: string; until: string | null; assistant: string | null }
  | { kind: "ready"; model: ModelInfo["kind"] }
  | { kind: "assistant"; name: string; stage: "waits" | "used" | "over" };

const NOTHING_SET_UP = "server.gateway.key_missing";
export const SIGNED_OUT = "server.gateway.signed_out";
const over = (r: AgentRun) => r.expired === true || r.used_up === true;

/** The connection to speak of: one that works before one that waits, and that before an old one. */
function connection(runs: readonly AgentRun[]): AgentRun | undefined {
  const open = runs.filter((r) => r.source === "outside" && r.state === "running");
  return (
    open.find((r) => !over(r) && r.used === true) ?? open.find((r) => !over(r)) ?? open.find(over)
  );
}

export function chatState({ answer, runs }: Seen, now: number): ChatState {
  if (answer === "off") return { kind: "off" };
  if (answer === null) return { kind: "looking" };
  if (answer === "gone") return { kind: "unreachable" };
  const mine = connection(runs);
  const ended = answer.until !== null && Date.parse(answer.until) <= now;
  const reason = answer.ready || ended ? null : answer.reason;
  if (reason !== null && reason !== NOTHING_SET_UP) {
    const assistant = mine !== undefined && !over(mine) ? mine.request : null;
    return { kind: "attention", reason, until: answer.until, assistant };
  }
  if (answer.kind !== "none") return { kind: "ready", model: answer.kind };
  if (mine === undefined) return { kind: "none" };
  return {
    kind: "assistant",
    name: mine.request,
    stage: over(mine) ? "over" : mine.used === true ? "used" : "waits",
  };
}

/** Whether the project ever had an assistant connected: it is then not invited again (R38). */
export const everConnected = (runs: readonly AgentRun[]) =>
  runs.some((r) => r.source === "outside");

/** A time later today by its hour, another by its day too. */
function ends(until: string, now: number): string {
  const at = new Date(until);
  const time = at.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  if (at.toDateString() === new Date(now).toDateString()) return time;
  return `${at.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${time}`;
}

function wrong(reason: string, until: string | null, now: number): string {
  switch (reason) {
    case "server.gateway.plan_limit":
      return `Your Claude plan is at its limit${until === null ? "" : ` until ${ends(until, now)}`}. The agents can work again after that.`;
    case "server.gateway.paid_usage":
      return "The agents were stopped: Claude did not say plainly that your plan pays. Look at the usage settings of your plan, then start the server again.";
    case "server.gateway.program_missing":
      return "Claude Code is not found on this computer. Install it, then try again.";
    case SIGNED_OUT:
      return "Claude Code is not signed in on this computer. Sign in there, then ask again.";
    default:
      return "Arcazar AI cannot answer now.";
  }
}

/** What the chat says of the state, on its edge; null where it says nothing there. */
export function stateWords(state: ChatState, now: number): string | null {
  switch (state.kind) {
    case "off":
      return "Arcazar AI is switched off here. Whoever runs this server can switch it on.";
    case "unreachable":
      return "Arcazar AI cannot be reached. Your drawing is safe.";
    case "attention": {
      const words = wrong(state.reason, state.until, now);
      return state.assistant === null
        ? words
        : `${words} ${state.assistant} is connected and can be asked in its own window.`;
    }
    case "assistant":
      if (state.stage === "used")
        return `${state.name} is connected. Ask it in its own window; its proposals come here.`;
      return state.stage === "waits"
        ? `${state.name} waits for its first call. Ask it in its own window.`
        : `The time of ${state.name} is over. End it to see what it made, or connect again.`;
    default:
      return null;
  }
}

/** Why the agents cannot be asked, for the control that asks; null when they can. */
export function whyNot(state: ChatState, now: number): string | null {
  if (state.kind === "ready") return null;
  // Whether a person has signed in since is known only by asking (B0.24, review of point 14).
  if (state.kind === "attention" && state.reason === SIGNED_OUT) return null;
  if (state.kind === "looking") return "The server has not answered yet. Try again in a moment.";
  if (state.kind === "none") return "AI is not connected. Connect one to ask the agents.";
  if (state.kind === "assistant")
    return `Only ${state.name} is connected. Ask it in its own window.`;
  return stateWords(state, now);
}
