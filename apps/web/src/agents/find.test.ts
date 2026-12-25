/** B0.24 V23, R40: a tool is found by its name; a sentence is for the agents. */
import { beforeAll, expect, test, vi } from "vitest";
import type { Found } from "./find.js";

let findTools: (text: string) => Found[];
beforeAll(async () => {
  // The shell's store keeps the look of the screen in the browser.
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
  ({ findTools } = await import("./find.js"));
});

const words = (text: string) => findTools(text).map((f) => f.word);

test("a tool that works is found by the start of its name, before a planned one", () => {
  const found = findTools("meas");
  expect(found[0]?.word).toMatch(/^Measure/);
  expect(found[0]?.use).toBeDefined();
  const all = findTools("wall");
  expect(all.some((f) => f.later !== undefined && f.use === undefined)).toBe(true);
  expect(all.length).toBeLessThanOrEqual(5);
});

test("a panel is found, and no name comes twice", () => {
  expect(words("layers")[0]).toBe("Layers");
  const all = words("s");
  expect(new Set(all).size).toBe(all.length);
});

test("nothing is found for no words, a sentence or several lines", () => {
  for (const t of ["", "  ", "make four massing options", "line\nline", "zzzz"])
    expect(words(t)).toEqual([]);
});
