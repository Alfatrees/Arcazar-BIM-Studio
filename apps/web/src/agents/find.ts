/**
 * B0.24 point 14: what the chat's line can do with the words in it: ask the agents, or use a tool
 * or open a panel found by its name. The first of the list is what Enter does.
 */
import type { IconName } from "../design/icons.js";
import { controls, laterOnNew, RIBBON_TABS } from "../shell/commands.js";
import { panelBoxes } from "../shell/frame/panels.js";
import { groupOff, toolOff } from "../shell/switches.js";
import { shellStore } from "../shell/useShell.js";

export interface Found {
  id: string;
  word: string;
  /** Where it stands, or its phase. */
  where: string;
  icon: IconName;
  later?: string;
  /** Uses it. Not given for asking, which the chat does itself, and for what is planned. */
  use?: () => void;
}

const MOST = 5;
/** Longer than this it is a sentence, and meant for the agents. */
const WORDS = 3;
/** Tabs of the present screen that the new one has in another place. */
const PLACE: Record<string, string> = { Home: "Select and edit", File: "The project's menu" };
const TABS = new Set(RIBBON_TABS.map((t) => t.name));

/** How well a name fits: its start, the start of one of its words, or a part of it. */
function closeness(name: string, typed: string): number {
  const n = name.toLowerCase();
  if (n.startsWith(typed)) return 3;
  if (n.split(/[\s,(]+/).some((w) => w.startsWith(typed))) return 2;
  return typed.length > 2 && n.includes(typed) ? 1 : 0;
}

/** The tools and panels whose names hold the words, the best first; none for a sentence. */
export function findTools(text: string): Found[] {
  const typed = text.trim().toLowerCase();
  if (typed === "" || typed.includes("\n") || typed.split(/\s+/).length > WORDS) return [];
  const found = new Map<string, Found & { rank: number }>();
  const add = (rank: number, f: Found) => {
    const was = found.get(f.word);
    if (rank > 0 && (was === undefined || was.rank < rank)) found.set(f.word, { ...f, rank });
  };
  for (const c of controls) {
    if (!TABS.has(c.tab) || toolOff(c.id) || groupOff(c.tab, c.group)) continue;
    const later = laterOnNew(c);
    if (later === undefined && c.binding === undefined) continue;
    const rank = closeness(c.label, typed);
    add(rank > 0 && later !== undefined ? rank - 0.5 : rank, {
      id: c.id,
      word: c.label,
      icon: c.icon,
      where: later === undefined ? (PLACE[c.tab] ?? c.tab) : `Arrives in ${later}`,
      ...(later === undefined
        ? {
            use: () => {
              shellStore.getState().use(c);
            },
          }
        : { later }),
    });
  }
  for (const b of panelBoxes())
    add(closeness(b.word, typed) && closeness(b.word, typed) + 0.2, {
      id: `panel.${b.id}`,
      word: b.word,
      icon: b.icon,
      where: "Panel at the left",
      use: () => {
        shellStore.getState().openShelf(b.id);
      },
    });
  return [...found.values()].sort((a, b) => b.rank - a.rank).slice(0, MOST);
}
