/** B0.24 V23: the table of section 2, line by line, and what wins when more than one is true. */
import { describe, expect, test } from "vitest";
import type { AgentRun, ModelInfo } from "../state/server.js";
import {
  asksProvider,
  chatState,
  everConnected,
  remedy,
  stateWords,
  whyNot,
  type Seen,
} from "./chatState.js";

const NOW = Date.parse("2026-12-26T10:00:00Z");
const model = (more: Partial<ModelInfo>): ModelInfo =>
  ({ kind: "own-plan", ready: true, reason: null, until: null, ...more }) as ModelInfo;
const NONE = model({ kind: "none", ready: false, reason: "server.gateway.key_missing" });
const LATER = "2026-12-26T12:00:00Z";
const limit = model({ ready: false, reason: "server.gateway.plan_limit", until: LATER });
const link = (more: Partial<AgentRun> = {}): AgentRun =>
  ({ source: "outside", state: "running", request: "Claude", ...more }) as AgentRun;
const see = (answer: Seen["answer"], ...runs: AgentRun[]) => chatState({ answer, runs }, NOW);
const words = (answer: Seen["answer"], ...runs: AgentRun[]) =>
  stateWords(see(answer, ...runs), NOW);

describe("the state", () => {
  test("each line of the table alone", () => {
    expect(see("off").kind).toBe("off");
    expect(see(null).kind).toBe("looking");
    expect(see("gone").kind).toBe("unreachable");
    expect(see(limit)).toMatchObject({ kind: "attention", until: LATER, assistant: null });
    expect(see(model({}))).toEqual({ kind: "ready", model: "own-plan" });
    expect(see(model({ kind: "test" }))).toEqual({ kind: "ready", model: "test" });
    expect(see(NONE).kind).toBe("none");
    expect(see(NONE, link())).toEqual({ kind: "assistant", name: "Claude", stage: "waits" });
    expect(see(NONE, link({ used: true }))).toMatchObject({ stage: "used" });
    expect(see(NONE, link({ used: true, expired: true }))).toMatchObject({ stage: "over" });
    expect(see(NONE, link({ used: true, used_up: true }))).toMatchObject({ stage: "over" });
  });

  test("the higher line wins", () => {
    for (const answer of ["off", null, "gone"] as const)
      expect(see(answer, link()).kind).toBe(see(answer).kind);
    expect(see(limit, link())).toMatchObject({ kind: "attention", assistant: "Claude" });
    expect(see(limit, link({ expired: true }))).toMatchObject({ assistant: null });
    expect(see(model({}), link({ used: true })).kind).toBe("ready");
  });

  test("an ended connection is none, and one that works stands before an old one", () => {
    expect(see(NONE, link({ state: "stopped" })).kind).toBe("none");
    expect(everConnected([link({ state: "stopped" })])).toBe(true);
    expect(everConnected([link({ source: "panel" })])).toBe(false);
    const old = link({ request: "Old", expired: true });
    expect(see(NONE, old, link({ request: "New" }), link({ request: "Busy", used: true }))).toEqual(
      { kind: "assistant", name: "Busy", stage: "used" },
    );
    expect(see(NONE, old, link({ request: "New" }))).toMatchObject({ name: "New" });
  });

  test("a limit ends by itself when its time passes", () => {
    const past = model({ ...limit, until: "2026-12-26T09:59:00Z" });
    expect(see(past)).toEqual({ kind: "ready", model: "own-plan" });
  });
});

describe("the words", () => {
  test("nothing is said while looking, ready, or where the invitation stands", () => {
    expect([words(null), words(model({})), words(NONE)]).toEqual([null, null, null]);
  });
  test("every other state says what is so and what to do", () => {
    expect(words("off")).toContain("Arcazar AI is switched off here");
    expect(words("gone")).toBe("Arcazar AI cannot be reached. Your drawing is safe.");
    expect(words(limit)).toMatch(/at its limit until \d.*work again after that/);
    expect(words(limit, link())).toContain("Claude is connected");
    expect(words(NONE, link({ used: true }))).toBe(
      "Claude is connected. Ask it in its own window; its proposals come here.",
    );
    expect(words(NONE, link())).toContain("waits for its first call");
    expect(words(NONE, link({ expired: true }))).toContain("End it to see what it made");
  });
  test("each reason of the server has words of its own", () => {
    const all = ["plan_limit", "paid_usage", "program_missing", "signed_out", "anything_else"].map(
      (r) => words(model({ ready: false, reason: `server.gateway.${r}` })),
    );
    expect(new Set(all).size).toBe(5);
  });
  test("asking is off with its reason, but where an AI answers or only asking can tell", () => {
    expect(whyNot(see(model({})), NOW)).toBeNull();
    // Whether a person has signed in since is known only by asking.
    const out = see(model({ ready: false, reason: "server.gateway.signed_out" }));
    expect(whyNot(out, NOW)).toBeNull();
    for (const s of [see("off"), see(null), see("gone"), see(limit), see(NONE), see(NONE, link())])
      expect(whyNot(s, NOW)).toMatch(/\w+\./);
  });
});

describe("B0.29: a key and a project", () => {
  const gateway = (r: string, more = {}) =>
    see(model({ ready: false, reason: `server.gateway.${r}`, ...more }));
  const REASONS = [
    "key_refused",
    "caps_missing",
    "no_seal",
    "day_reached",
    "month_reached",
    "provider_down",
    "no_credit",
    "provider_limit",
  ];
  test("each reason has its own words, and one way out: a setting, or asking again", () => {
    const all = REASONS.map((r) => gateway(r));
    expect(new Set(all.map((s) => stateWords(s, NOW))).size).toBe(REASONS.length);
    for (const s of all) expect(s.kind).toMatch(/attention|unreachable/);
    expect(remedy(gateway("caps_missing"))).toMatchObject({ part: "limits", setting: "caps" });
    expect(remedy(gateway("month_reached"))).toMatchObject({ part: "limits", setting: "caps" });
    expect(remedy(gateway("key_refused"))).toMatchObject({ part: "keys", setting: "key" });
  });
  test("what only the provider can say is over is asked of the provider", () => {
    expect(REASONS.filter((r) => asksProvider(gateway(r)))).toEqual(
      expect.arrayContaining(["provider_down", "no_credit"]),
    );
    expect(asksProvider(gateway("day_reached"))).toBe(false);
  });
});
