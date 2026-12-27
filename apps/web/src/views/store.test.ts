/** B0.28 R2, R9: which view is open, what the next section is called, and a view sent whole. */
import { expect, test, vi } from "vitest";
import type { View } from "../state/generated/core-api.js";
import type { ModelTools } from "../state/modelContext.js";

import { keepSettings, keepView, nextName, openOf, useViews } from "./store.js";

const view = (key: string, kind: View["kind"], name: string, more: Partial<View> = {}): View => ({
  key,
  kind,
  name,
  ...more,
});
const A = view("a", "section", "Section A", {
  added: true,
  own_name: "Section A",
  line: [
    [0, 0],
    [5, 0],
  ],
  settings: { depth: 4 },
});
const list = [view("elevation.0", "elevation", "Front elevation A"), A];

test("the first of its kind is open until one is chosen, and again when that one has gone", () => {
  expect(openOf(list, "elevation", null)?.key).toBe("elevation.0");
  expect(openOf(list, "elevation", "elevation.9")?.key).toBe("elevation.0");
  expect(openOf(list, "plan", null)).toBeUndefined();
});

test("the next section has the first free letter, and after Z a number", () => {
  expect(nextName(list, "section")).toBe("Section B");
  expect(nextName(list, "elevation")).toBe("Elevation 1");
  const all = Array.from({ length: 26 }, (_, i) =>
    view(String(i), "section", `Section ${String.fromCharCode(65 + i)}`),
  );
  expect(nextName(all, "section")).toBe("Section 27");
});

test("a change of the line keeps the name and the settings", async () => {
  const sent: unknown[] = [];
  const tools = { apply: (c: unknown) => Promise.resolve(sent.push(c)) } as unknown as ModelTools;
  const section = [
    [5, 0],
    [0, 0],
  ] as [[number, number], [number, number]];
  await keepView(tools, A, { place: { section } });
  expect(sent).toEqual([
    {
      name: "view.set",
      version: 1,
      args: { key: "a", name: "Section A", place: { section }, settings: { depth: 4 } },
    },
  ]);
});

test("a section that has gone is no longer in hand", () => {
  useViews.getState().show(list);
  useViews.getState().choose("a");
  useViews.getState().show(list);
  expect(useViews.getState().chosen).toBe("a");
  useViews.getState().show([]);
  expect(useViews.getState().chosen).toBeNull();
});

/** A core that answers when it is told to. */
function slowCore(kept: View[]) {
  const answers: { keep: () => void; refuse: () => void }[] = [];
  const settings: unknown[] = [];
  const tools = {
    apply: (c: { args: { settings: View["settings"] } }) => {
      settings.push(c.args.settings);
      return new Promise<void>((resolve, reject) => {
        answers.push({
          keep: () => {
            kept = kept.map((v) => (v.key === "a" ? { ...v, settings: c.args.settings ?? {} } : v));
            resolve();
          },
          refuse: () => {
            reject(new Error("refused"));
          },
        });
      });
    },
    query: () => Promise.resolve(kept),
  } as unknown as ModelTools;
  return { tools, answers, settings, now: () => kept };
}
const held = () => useViews.getState().list.find((v) => v.key === "a")?.settings;

test("two quick changes of one view are both kept, whatever is read between them", async () => {
  useViews.getState().show(list);
  const core = slowCore(list);
  const first = keepSettings(core.tools, A, { labels: false });
  const second = keepSettings(core.tools, A, { grid: false });
  expect(core.settings).toEqual([
    { depth: 4, labels: false },
    { depth: 4, labels: false, grid: false },
  ]);
  core.answers[0]?.keep();
  await first;
  // The list as it was after the first: the second still stands.
  useViews.getState().show(core.now());
  expect(held()).toEqual({ depth: 4, labels: false, grid: false });
  core.answers[1]?.keep();
  await second;
  await vi.waitFor(() => {
    useViews.getState().show([view("a", "section", "Section A", { settings: { depth: 9 } })]);
    expect(held()).toEqual({ depth: 9 });
  });
  useViews.getState().clear();
});

test("a change that is refused gives the view back as the core has it", async () => {
  useViews.getState().show(list);
  const core = slowCore(list);
  const change = keepSettings(core.tools, A, { depth: 1 });
  expect(held()).toEqual({ depth: 1 });
  core.answers[0]?.refuse();
  await expect(change).rejects.toThrow("refused");
  await vi.waitFor(() => {
    expect(held()).toEqual({ depth: 4 });
  });
  useViews.getState().clear();
});

test("a good change made while a refused one is under way is not lost with it", async () => {
  useViews.getState().show(list);
  const core = slowCore(list);
  const bad = keepSettings(core.tools, A, { depth: -1 });
  const good = keepSettings(core.tools, A, { grid: false });
  core.answers[0]?.refuse();
  // The second was sent with the first in it, so the core refuses it too.
  core.answers[1]?.refuse();
  await expect(bad).rejects.toThrow("refused");
  await vi.waitFor(() => {
    expect(core.settings[2]).toEqual({ depth: 4, grid: false });
  });
  expect(held()).toEqual({ depth: 4, grid: false });
  core.answers[2]?.keep();
  await good;
  await vi.waitFor(() => {
    useViews.getState().show([view("a", "section", "Section A", { settings: { depth: 9 } })]);
    expect(held()).toEqual({ depth: 9 });
  });
  useViews.getState().clear();
});
