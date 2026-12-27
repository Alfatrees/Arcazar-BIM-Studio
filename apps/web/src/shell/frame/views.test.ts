/** B0.24 R32: one entry is chosen at a time, whatever was on the screen before. */
import { expect, test } from "vitest";
import { createShellStore } from "../store.js";
import { chooseView, chosenView, viewItems, viewName, type Choice } from "./views.js";

const kept = new Map<string, string>();
const storage = {
  getItem: (k: string) => kept.get(k) ?? null,
  setItem: (k: string, v: string) => void kept.set(k, v),
  removeItem: (k: string) => void kept.delete(k),
} as unknown as Storage;

const ALL: Choice[] = ["plan", "3d", "both", "programme", "plan-programme"];

test("each entry can be reached from each other one, and is then the chosen one", () => {
  for (const from of ALL) {
    for (const to of ALL) {
      const store = createShellStore(storage);
      chooseView(store.getState(), from);
      chooseView(store.getState(), to);
      expect(chosenView(store.getState()), `${from} to ${to}`).toBe(to);
      const checked = viewItems(store.getState()).filter((i) => i.checked === true);
      expect(checked.map((i) => i.label)).toEqual([viewName(to)]);
    }
  }
});

test("elevations, sections and four windows open, and nothing of the list is grey", () => {
  const items = viewItems(createShellStore(storage).getState());
  expect(items.filter((i) => i.later !== undefined)).toEqual([]);
  for (const [choice, label] of [
    ["elevation", "Elevations"],
    ["section", "Sections"],
    ["four", "Four windows"],
  ] as const) {
    const store = createShellStore(storage);
    chooseView(store.getState(), "plan");
    chooseView(store.getState(), choice);
    expect(chosenView(store.getState())).toBe(choice);
    const checked = viewItems(store.getState()).filter((i) => i.checked === true);
    expect(checked.map((i) => i.label)).toEqual([label]);
  }
});
