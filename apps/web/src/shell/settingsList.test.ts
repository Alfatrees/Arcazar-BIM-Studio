/** B0.29 V1: thirty everyday words, each finds its setting; and what the list promises holds. */
import { expect, test } from "vitest";
import { EVERYDAY } from "./everydayWords.js";
import { findSettings, PART_NAMES, SETTINGS_LIST } from "./settingsList.js";

test("thirty everyday words find their setting", () => {
  expect(EVERYDAY).toHaveLength(30);
  for (const [word, name] of EVERYDAY)
    expect(
      findSettings(word).map((s) => s.name),
      word,
    ).toContain(name);
});

test("a setting found by its name stands first, and nothing is found by nothing", () => {
  expect(findSettings("theme")[0]?.name).toBe("Theme");
  expect(findSettings("where is the theme")[0]?.name).toBe("Theme");
  expect(findSettings("  ")).toEqual([]);
  expect(findSettings("zebrawood")).toEqual([]);
});

test("each setting stands once, in a part that has a name", () => {
  const ids = SETTINGS_LIST.map((s) => `${s.part}#${s.id ?? s.name}`);
  expect(new Set(ids).size).toBe(ids.length);
  for (const s of SETTINGS_LIST) expect(PART_NAMES[s.part], s.name).toBeDefined();
});
