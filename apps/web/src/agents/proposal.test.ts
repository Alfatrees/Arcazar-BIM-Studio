/** B0.27 R17: what stands beside a ghost never says that a rule is kept which nobody checked. */
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { named, type ShownProposal } from "../state/proposal.js";
import { Breaks } from "./Proposal.js";

// The project's units are not the matter here: the words stand as the server gave them.
vi.mock("./Said.js", () => ({ Said: ({ children }: { children: ReactNode }) => children }));

/** The words of each paragraph, one after the other; a tag within a paragraph would show. */
const said = (result: Parameters<typeof Breaks>[0]["result"]) =>
  renderToStaticMarkup(createElement(Breaks, { result }))
    .split("</p>")
    .map((paragraph) => paragraph.slice(paragraph.indexOf(">") + 1))
    .join("");

describe("what a proposal breaks", () => {
  it("names the first and counts the others", () => {
    const findings = ["The plot is too small for this use", "Height is over the limit"];
    const words = said({ passed: false, findings, reasons: [null, "18.00 m"] });
    expect(words).toBe("Breaks first: The plot is too small for this use. 1 more");
    expect(said({ passed: false, findings: findings.slice(1), reasons: ["18.00 m"] })).toBe(
      "Breaks first: Height is over the limit: 18.00 m",
    );
  });
  it("says what was not checked, and never that every rule is kept", () => {
    expect(said(null)).toBe("Not checked.");
    expect(said({ passed: false, unchecked: ["Attach a bye-law."] })).toBe(
      "Not checked: Attach a bye-law.",
    );
  });
  it("does not take what was asked for and is missing for a broken rule", () => {
    expect(said({ findings: ["3 elements were asked for"], unmet: ["3 elements"] })).toBe(
      "Keeps every rule that was checked.",
    );
  });
  it("says nothing of an old check once the option has changed", () => {
    const old = { passed: true, findings: [] };
    const words = renderToStaticMarkup(createElement(Breaks, { result: old, changedSince: true }));
    expect(words).toContain("Changed since it was checked");
    expect(words).not.toContain("Keeps every rule");
  });
  it("says that the work is not finished", () => {
    expect(said({ passed: true, incomplete: true })).toContain("Not finished.");
  });
  it("says on what the limits rest", () => {
    expect(said({ passed: true, unverified: true })).toContain("not verified yet");
    expect(said({ passed: true, by_answer: true })).toContain("your answer");
  });
});

describe("the words beside the ghosts", () => {
  it("are at most 24, elements before rooms", () => {
    const change = (id: number, kind: string) => ({
      change: "added" as const,
      element: {
        id: String(id),
        kind,
        name: kind,
        rings: [],
        lines: [],
        faces: [],
        base: 0,
        height: 0,
        floors: 0,
      },
    });
    const rooms = Array.from({ length: 200 }, (_, i) => change(i, "space"));
    const difference = { changes: [...rooms, change(999, "block")] };
    const all = named({ difference } as unknown as ShownProposal);
    expect(all).toHaveLength(24);
    expect(all[0]?.element.kind).toBe("block");
  });
});
