/** B0.26, the repairs of the chat: what it says, in few words. */
import { expect, test } from "vitest";
import type { AgentRun, AgentTask } from "../state/server.js";
import { noWork, opening, runWords, shared, together } from "./words.js";

test("F26: a long answer opens with its first sentences, and loses no word", () => {
  const short = "Two towers. Both keep the rules.";
  expect(opening(short)).toEqual([short, ""]);
  const long = "The plot takes 2,224.49 m² of floor area. ".repeat(20).trim();
  const [first, rest] = opening(long);
  expect(first.length).toBeLessThanOrEqual(320);
  expect(first).toMatch(/area\.$/);
  expect(`${first} ${rest}`).toBe(long);
  // The number of a list is not the end of a sentence.
  const list = `${"1. The court is open to the sky. ".repeat(3)}2. ${"The coverage is kept ".repeat(30)}`;
  expect(opening(list)[0]).toMatch(/sky\.$/);
  // Without an end of a sentence nothing is cut in the middle.
  const one = "a".repeat(900);
  expect(opening(one)).toEqual([one, ""]);
});

test("F27: the figures that no check covers stand in one sentence, beside the other remarks", () => {
  const of = (f: string) => `You wrote "${f}", and no check covers it`;
  expect(together([of("14")])).toEqual([of("14")]);
  expect(together([of("14"), "Box has low floors", of("three")])).toEqual([
    "Box has low floors",
    'No check covers these figures of yours: "14", "three"',
  ]);
});

test("F29: a note that stands on most rows of a brief is said once", () => {
  const assumed = "No count was given: 1 is taken.";
  const rows = [[assumed], [assumed, "Of the whole home"], [assumed], []];
  expect(shared(rows.map((notes) => ({ notes })))).toEqual([assumed]);
  expect(shared([{ notes: [assumed] }, { notes: [assumed] }])).toEqual([]);
});

test("F51: a run in which nobody was given work is told from one that failed at its work", () => {
  const run = (numbers: number[], more: Partial<AgentRun> = {}) =>
    ({
      state: "failed",
      error: null,
      source: "panel",
      tasks: numbers.map((number) => ({ number }) as AgentTask),
      ...more,
    }) as AgentRun;
  expect(noWork(run([0]))).toBe(true);
  expect(noWork(run([0, 1]))).toBe(false);
  expect(noWork(run([0], { state: "stopped" }))).toBe(false);
  expect(noWork(run([0], { error: { code: "server.gateway.no_key", message: "No key." } }))).toBe(
    false,
  );
});

test("backlog 175: work that nobody was given is not called unfinished, and other words stay", () => {
  const run = (state: string, explanation: string | null) =>
    ({ state, explanation, tasks: [] }) as unknown as AgentRun;
  expect(runWords(run("failed", "That element is not in this project."))).toBe("Nothing was done");
  expect(runWords(run("failed", null))).toBe("Could not finish");
  expect(runWords(run("stopped", "Words."))).toBe("Stopped");
});
