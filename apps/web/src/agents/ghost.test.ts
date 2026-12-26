import { describe, expect, it } from "vitest";
import type { AgentRun, AgentTask } from "../state/server.js";
import { ghostOf } from "./useGhost.js";

const task = (number: number, more: Partial<AgentTask> = {}): AgentTask => ({
  number,
  agent: "massing-designer",
  agent_name: "Massing designer",
  title: `Option ${String(number)}`,
  state: "done",
  steps: 3,
  last: null,
  option: `o${String(number)}`,
  recommended: false,
  result: {},
  error: null,
  ...more,
});
const run = (tasks: AgentTask[], state: AgentRun["state"] = "waiting"): AgentRun => ({
  id: "r1",
  request: "Three options",
  state,
  source: "panel",
  summary: null,
  error: null,
  created_at: "2026-12-26T10:00:00Z",
  tasks,
});

describe("the option whose ghost is drawn", () => {
  it("is the recommended one, else the first", () => {
    expect(ghostOf(run([task(1), task(2, { recommended: true })]), null)?.number).toBe(2);
    expect(ghostOf(run([task(1), task(2)]), null)?.number).toBe(1);
  });
  it("is the one the person chose; put away, the first still has its figures", () => {
    const r = run([task(1), task(2)]);
    expect(ghostOf(r, { run: "r1", task: 2 })?.number).toBe(2);
    expect(ghostOf(r, { run: "r1", task: null })?.number).toBe(1);
    // A choice made for other work says nothing of this one.
    expect(ghostOf(r, { run: "r0", task: 2 })?.number).toBe(1);
  });
  it("is none while the agents work, after the choice, or without an option", () => {
    expect(ghostOf(null, null)).toBeUndefined();
    expect(ghostOf(run([task(1)], "running"), null)).toBeUndefined();
    expect(ghostOf(run([task(1)], "kept"), null)).toBeUndefined();
    expect(ghostOf(run([task(0), task(1, { state: "failed" })]), null)).toBeUndefined();
    expect(ghostOf(run([task(1, { option: null })]), null)).toBeUndefined();
  });
  it("is none for the rows of a brief, which draw nothing", () => {
    const programme = { added: [], refused: [], circulation: null, alone: true };
    expect(ghostOf(run([task(1, { result: { programme } })]), null)).toBeUndefined();
  });
});
