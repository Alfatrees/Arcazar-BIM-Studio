/**
 * Review and recheck of pull request 160: whether the Room tool keeps a pending first corner when
 * the plan's model changes. It keeps it only when the one change since the room was sent is that
 * room: the core's history after the entry that was last then holds the room's entry alone.
 * Anything else, before or after the room (an Undo, a Redo, any other command), drops the corner,
 * as F15 asks.
 */
import { describe, expect, test } from "vitest";
import type { Entry } from "../state/generated/core-api.js";
import { freshName, keepsCorner, lastSequence, namesOf } from "./tools.js";

const entry = (sequence: number, kind: Entry["kind"] = "command"): Entry => ({
  author: { person: "p" },
  kind,
  option: "o",
  project: "p",
  sequence,
  time: 0,
  // B0.14: the fields every entry now carries; these tests read none of them.
  epoch: 1,
  engine: "0.14.0",
  design_stage: "P0",
  params_hash: "",
  change: {},
});

describe("the Room tool's pending corner when the model changes", () => {
  // The last entry was 6 when room 8 was sent: only the room may follow it.
  test("kept when the one change since the room was sent is that room", () => {
    expect(keepsCorner(6, 8, [entry(8)])).toBe(false);
    expect(keepsCorner(7, 8, [entry(8)])).toBe(true);
  });
  test("dropped when anything reached the core between sending and the room", () => {
    // An Undo sent while the room's snap was asked lands before the room (recheck of 160).
    expect(keepsCorner(6, 8, [entry(7, "undo"), entry(8)])).toBe(false);
    expect(keepsCorner(6, 8, [entry(7), entry(8)])).toBe(false);
  });
  test("dropped after an Undo, a Redo or any other command after the room", () => {
    expect(keepsCorner(7, 8, [entry(8), entry(9, "undo")])).toBe(false);
    expect(keepsCorner(7, 8, [entry(8), entry(9, "redo")])).toBe(false);
    expect(keepsCorner(7, 8, [entry(8), entry(9)])).toBe(false);
  });
  test("dropped when no room was sent, or its entry is not found", () => {
    expect(keepsCorner(null, 8, [entry(8)])).toBe(false);
    expect(keepsCorner(7, null, [entry(8)])).toBe(false);
    expect(keepsCorner(7, 8, [])).toBe(false);
    expect(keepsCorner(7, 8, [entry(9)])).toBe(false);
    expect(keepsCorner(7, 8, [entry(8, "undo")])).toBe(false);
  });
});

describe("the last entry of the core's history", () => {
  const history = (n: number) => (from: number, limit: number) =>
    Promise.resolve(
      Array.from({ length: Math.max(0, Math.min(limit, n - from + 1)) }, (_, k) => entry(from + k)),
    );
  test("read page by page from a known entry", async () => {
    expect(await lastSequence(history(0), 1, 1000)).toBe(0);
    expect(await lastSequence(history(5), 1, 1000)).toBe(5);
    expect(await lastSequence(history(2500), 1, 1000)).toBe(2500);
    expect(await lastSequence(history(2500), 2400, 1000)).toBe(2500);
  });
});

describe("a new element's name (V14 of B0.8: two elements called Box could not be told apart)", () => {
  test("the plain name when free, else the first free number from 2", () => {
    expect(freshName("Box", new Set())).toBe("Box");
    expect(freshName("Box", new Set(["Box"]))).toBe("Box 2");
    expect(freshName("Box", new Set(["Box", "Box 2", "Box 4"]))).toBe("Box 3");
  });
  test("names are read from sketches and from promoted elements alike", () => {
    const answer = (parameters: unknown) => ({ answer: { parameters } as never });
    const names = namesOf([answer({ label: "Box" }), answer({ name: "House" }), {}]);
    expect([...names]).toEqual(["Box", "House"]);
  });
});
