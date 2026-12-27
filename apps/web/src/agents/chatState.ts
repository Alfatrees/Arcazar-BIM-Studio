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
  /** Why no AI may answer in this project alone, and until when (B0.29 R19). */
  reason?: string | null;
  until?: string | null;
  /** How often the invitation had been changed here when this was asked. */
  asked?: number;
}

export type ChatState =
  | { kind: "off"; here?: true }
  | { kind: "looking" | "unreachable" | "none" }
  | { kind: "attention"; reason: string; until: string | null; assistant: string | null }
  | { kind: "ready"; model: ModelInfo["kind"] }
  | { kind: "assistant"; name: string; stage: "waits" | "used" | "over" };

/** No key, or one that was removed, is no fault: nothing is connected (B0.29 R19). */
const NOTHING_SET_UP = ["server.gateway.key_missing", "server.gateway.no_key"];
const PROJECT_OFF = "server.gateway.project_off";
export const SIGNED_OUT = "server.gateway.signed_out";
const over = (r: AgentRun) => r.expired === true || r.used_up === true;

/** The connection to speak of: one that works before one that waits, and that before an old one. */
function connection(runs: readonly AgentRun[]): AgentRun | undefined {
  const open = runs.filter((r) => r.source === "outside" && r.state === "running");
  return (
    open.find((r) => !over(r) && r.used === true) ?? open.find((r) => !over(r)) ?? open.find(over)
  );
}

export function chatState(seen: Seen, now: number): ChatState {
  const { answer, runs } = seen;
  if (answer === "off") return { kind: "off" };
  if (answer === null) return { kind: "looking" };
  if (answer === "gone") return { kind: "unreachable" };
  if (seen.reason === PROJECT_OFF) return { kind: "off", here: true };
  const mine = connection(runs);
  const past = (until: string | null) => until !== null && Date.parse(until) <= now;
  const own = answer.ready || past(answer.until) ? null : answer.reason;
  const nothing = answer.kind === "none" || (own !== null && NOTHING_SET_UP.includes(own));
  const here = nothing || past(seen.until ?? null) ? null : (seen.reason ?? null);
  const reason = own !== null && !NOTHING_SET_UP.includes(own) ? own : here;
  if (reason !== null) {
    const assistant = mine !== undefined && !over(mine) ? mine.request : null;
    const until = reason === own ? answer.until : (seen.until ?? null);
    return { kind: "attention", reason, until, assistant };
  }
  if (!nothing) return { kind: "ready", model: answer.kind };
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

const goesOn = (until: string | null, now: number) =>
  until === null ? "" : ` The agents can go on from ${ends(until, now)}, or when you raise it.`;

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
    case "server.gateway.key_refused":
      return "Anthropic does not accept your key any more. Test it again, or give another one.";
    case "server.gateway.caps_missing":
      return "Your key is kept but not used yet: it costs money, so confirm first how much may be spent.";
    case "server.gateway.no_seal":
      return "This computer has no safe place for your key now. Start the application with its start command.";
    case "server.gateway.day_reached":
      return `This project reached your cap for a day.${goesOn(until, now)}`;
    case "server.gateway.month_reached":
      return `Your projects together reached your cap for a month.${goesOn(until, now)}`;
    case "server.gateway.provider_down":
      return "Anthropic did not answer. Try again in a few minutes.";
    case "server.gateway.no_credit":
      return "Your account at Anthropic has no credit left. Add credit there, then try again.";
    case "server.gateway.provider_limit":
      return "Your account at Anthropic reached its limit on spending there. Raise it there, then try again.";
    default:
      return "Arcazar AI cannot answer now.";
  }
}

/** What the chat says of the state, on its edge; null where it says nothing there. */
export function stateWords(state: ChatState, now: number): string | null {
  switch (state.kind) {
    case "off":
      if (state.here === true)
        return "Arcazar AI is switched off for this project. Your drawing and every tool work on.";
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

/** The setting that puts the state right, and the words of its button (B0.29 R19); null when it is
 * not a setting that does. */
export function remedy(state: ChatState): { words: string; part: string; setting: string } | null {
  if (state.kind === "off" && state.here === true)
    return { words: "Privacy", part: "privacy", setting: "privacy-switch" };
  if (state.kind !== "attention") return null;
  switch (state.reason) {
    case "server.gateway.key_refused":
      return { words: "Look at the key", part: "keys", setting: "key" };
    case "server.gateway.caps_missing":
      return { words: "Confirm the caps", part: "limits", setting: "caps" };
    case "server.gateway.day_reached":
    case "server.gateway.month_reached":
      return { words: "Change the caps", part: "limits", setting: "caps" };
    default:
      return null;
  }
}

/** What only the provider can say is over: its free test asks it. */
export const asksProvider = (state: ChatState) =>
  state.kind === "attention" &&
  ["provider_down", "no_credit", "provider_limit"].some(
    (r) => state.reason === `server.gateway.${r}`,
  );
