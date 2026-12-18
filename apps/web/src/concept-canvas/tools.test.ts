/**
 * Review of pull request 160: whether the Room tool keeps a pending first corner when the plan's
 * model changes. It keeps it only when the one change since the room this tool placed is that
 * room itself: the core's history from that room's entry holds that entry alone. Anything after
 * it (an Undo, a Redo, any other command) drops the corner, as F15 asks.
 */
import { describe, expect, test } from "vitest";
import type { Entry } from "../state/generated/core-api.js";
import { keepsCorner } from "./tools.js";

const entry = (sequence: number, kind: Entry["kind"] = "command"): Entry => ({
  author: { person: "p" },
  kind,
  option: "o",
  project: "p",
  sequence,
  time: 0,
});

describe("the Room tool's pending corner when the model changes", () => {
  test("kept when the change is the room this tool just placed, and nothing after it", () => {
    expect(keepsCorner(7, [entry(7)])).toBe(true);
  });
  test("dropped after an Undo or a Redo of it", () => {
    expect(keepsCorner(7, [entry(7), entry(8, "undo")])).toBe(false);
    expect(keepsCorner(7, [entry(7), entry(8, "undo"), entry(9, "redo")])).toBe(false);
  });
  test("dropped after any other command", () => {
    expect(keepsCorner(7, [entry(7), entry(8)])).toBe(false);
  });
  test("dropped when this tool placed no room, or its entry is not found", () => {
    expect(keepsCorner(null, [entry(7)])).toBe(false);
    expect(keepsCorner(7, [])).toBe(false);
    expect(keepsCorner(7, [entry(6)])).toBe(false);
  });
});
