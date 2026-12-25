/** B0.24 point 10: what fits in the tools row and in the row of tabs (D-196, R16). */
import { describe, expect, test } from "vitest";
import { controlsOf, laterOf, RIBBON_TABS } from "./commands.js";
import { fitRow, fitTabs, rowWidth, type RowGroup, type RowSizes } from "./fit.js";

const SIZES: RowSizes = { sign: 24, arrow: 24, shut: 60, pad: 13, signs: true };
const TOUCH: RowSizes = { sign: 0, arrow: 44, shut: 60, pad: 13, signs: false };

/** The real groups of a tab, each word about 6 px a letter. */
function groupsOf(tab: string): RowGroup[] {
  const groups = RIBBON_TABS.find((t) => t.name === tab)?.groups ?? [];
  return groups.map((g) => ({
    name: g.name,
    label: g.label.length * 6,
    tools: controlsOf(tab, g.name).map((c) => ({
      id: c.id,
      width: Math.max(48, c.label.length * 4),
      later: laterOf(c) !== undefined,
    })),
  }));
}

describe("the tools row", () => {
  for (const sizes of [SIZES, TOUCH]) {
    for (const { name } of RIBBON_TABS) {
      test(`${name}, ${sizes.signs ? "mouse" : "touch"}: fits, and loses no tool`, () => {
        const groups = groupsOf(name);
        for (const room of [2400, 1230, 1070, 820, 620]) {
          const parts = fitRow(groups, room, sizes);
          expect(rowWidth(groups, parts, sizes), `room ${String(room)}`).toBeLessThanOrEqual(room);
          parts.forEach((p, i) => {
            const all = groups[i]?.tools ?? [];
            expect(p.words.length + p.signs.length + p.hidden).toBe(all.length);
            // A small sign has no word, so only a tool of later may be one.
            expect(all.filter((t) => p.signs.includes(t.id)).every((t) => t.later)).toBe(true);
          });
        }
      });
    }
  }

  test("with room for all, every tool has its word", () => {
    const parts = fitRow(groupsOf("Concept"), 100_000, SIZES);
    expect(parts.every((p) => p.signs.length === 0 && p.hidden === 0 && !p.shut)).toBe(true);
  });

  test("a planned tool gives way before a working one", () => {
    const groups = groupsOf("Site");
    for (let room = 2400; room > 300; room -= 50) {
      const parts = fitRow(groups, room, SIZES);
      const lost = groups.some((g, i) =>
        g.tools.some((t) => !t.later && parts[i]?.words.includes(t.id) === false),
      );
      const plannedWord = groups.some((g, i) =>
        g.tools.some((t) => t.later && parts[i]?.words.includes(t.id) === true),
      );
      expect(lost && plannedWord, `room ${String(room)}`).toBe(false);
    }
  });
});

test("no working tool is hidden while there is room for it", () => {
  for (const { name } of RIBBON_TABS) {
    const groups = groupsOf(name);
    for (let room = 2000; room > 550; room -= 37) {
      const parts = fitRow(groups, room, TOUCH);
      const left = room - rowWidth(groups, parts, TOUCH);
      groups.forEach((g, i) => {
        const part = parts[i];
        if (part === undefined || part.shut) return;
        for (const t of g.tools.filter((x) => !x.later && !part.words.includes(x.id)))
          expect(t.width, `${name} at ${String(room)}: ${t.id}`).toBeGreaterThan(left);
      });
    }
  }
});

describe("the row of tabs", () => {
  const tabs = ["Site", "Concept", "Architecture", "View"].map((id) => ({ id, width: 100 }));

  test("all, when there is room", () => {
    expect(fitTabs(tabs, "Site", 400, 70)).toEqual(["Site", "Concept", "Architecture", "View"]);
  });
  test("the chosen one always, the rest in order, with room kept for More", () => {
    expect(fitTabs(tabs, "View", 399, 70)).toEqual(["Site", "Concept", "View"]);
    expect(fitTabs(tabs, "View", 10, 70)).toEqual(["View"]);
  });
});
