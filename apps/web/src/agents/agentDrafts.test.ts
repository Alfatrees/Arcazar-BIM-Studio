import { expect, test } from "vitest";
import { contentOf, same, type Typed } from "./agentDrafts.js";
import { agentsPageOf } from "./agentsPath.js";

const typed: Typed = {
  name: "Namer",
  purpose: "Names",
  method: "Name rooms.",
  rules: ["One"],
  tools: ["a", "b"],
  steps: "12",
  tokens: "",
  rule: "",
};

test("a rule that is typed and not added is sent too", () => {
  expect(contentOf({ ...typed, rule: " Two " }, true)).toMatchObject({ rules: ["One", "Two"] });
});
test("limits are read as people write them, and nothing else is guessed", () => {
  expect(contentOf({ ...typed, tokens: "60,000" }, true)).toMatchObject({
    steps: 12,
    tokens: 60_000,
  });
  expect(contentOf(typed, true)).toMatchObject({ tokens: null });
  for (const bad of ["", "6.5", "-1", "many", "6e3"])
    expect(contentOf({ ...typed, steps: bad }, true)).toBe("Write the steps as a whole number.");
  expect(contentOf({ ...typed, tokens: "lots" }, true)).toBe("Write the tokens as a whole number.");
});
test("the name of a built-in agent is not sent", () => {
  expect(contentOf(typed, true)).not.toHaveProperty("name");
  expect(contentOf(typed, false)).toMatchObject({ name: "Namer", purpose: "Names" });
});
test("ticking a tool off and on again is no change", () => {
  expect(same(typed, { ...typed, tools: ["b", "a"] })).toBe(true);
  expect(same(typed, { ...typed, tools: ["b"] })).toBe(false);
});
test("the address names the project and the agent", () => {
  expect(agentsPageOf("/projects/p1/agents")).toEqual({ project: "p1", agent: null });
  expect(agentsPageOf("/projects/p1/agents/namer")).toEqual({ project: "p1", agent: "namer" });
  expect(agentsPageOf("/projects/p1")).toBeNull();
});
