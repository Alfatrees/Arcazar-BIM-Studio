/**
 * What fits in the new screen's row of tools and row of tabs (B0.24, D-196). Widths in, a choice
 * out: nothing here reads the screen. Every tool stays in reach: what finds no place in the row
 * stands in the list behind its group's arrow.
 */
export interface RowTool {
  id: string;
  /** The width of the tool with its word, in pixels. */
  width: number;
  /** A tool of a later phase. */
  later: boolean;
}

export interface RowGroup {
  name: string;
  /** The width of the group's name. */
  label: number;
  tools: RowTool[];
}

export interface RowSizes {
  /** A planned tool as a small sign; two stand above each other. */
  sign: number;
  /** The arrow that opens the group's list. */
  arrow: number;
  /** The least width of a group shut into one button. */
  shut: number;
  /** The edges of a group. */
  pad: number;
  /** Whether small signs are allowed: not for a finger. */
  signs: boolean;
}

export interface RowPart {
  name: string;
  /** The tools with their words, in the group's order. */
  words: string[];
  /** The planned tools as small signs. */
  signs: string[];
  /** How many stand only behind the arrow. */
  hidden: number;
  /** The whole group is one button. */
  shut: boolean;
}

function widthOf(group: RowGroup, part: RowPart, sizes: RowSizes): number {
  // Shut, the group is itself the button: its name, with a small arrow in the edge.
  if (part.shut) return Math.max(sizes.shut, group.label + sizes.pad) + sizes.pad;
  const words = group.tools
    .filter((t) => part.words.includes(t.id))
    .reduce((sum, t) => sum + t.width, 0);
  const signs = Math.ceil(part.signs.length / 2) * sizes.sign;
  const arrow = part.signs.length + part.hidden > 0 ? sizes.arrow : 0;
  return Math.max(words + signs + arrow, group.label) + sizes.pad;
}

export function rowWidth(groups: RowGroup[], parts: RowPart[], sizes: RowSizes): number {
  return groups.reduce((sum, g, i) => {
    const part = parts[i];
    return part === undefined ? sum : sum + widthOf(g, part, sizes);
  }, 0);
}

export function fitRow(groups: RowGroup[], room: number, sizes: RowSizes): RowPart[] {
  const parts = groups.map((g): RowPart => ({
    name: g.name,
    words: g.tools.map((t) => t.id),
    signs: [],
    hidden: 0,
    shut: false,
  }));
  const each = groups.map((group, i) => ({ group, part: parts[i] as RowPart }));
  const fits = () => rowWidth(groups, parts, sizes) <= room;
  const planned = ({ group, part }: (typeof each)[number]) =>
    group.tools.filter((t) => t.later && part.words.includes(t.id)).map((t) => t.id);

  // First the planned tools become small signs, the largest crowd of them first.
  if (sizes.signs) {
    for (const e of [...each].sort((a, b) => planned(b).length - planned(a).length)) {
      if (fits()) return parts;
      e.part.signs = planned(e);
      e.part.words = e.part.words.filter((id) => !e.part.signs.includes(id));
    }
  }
  // Then they go behind their group's arrow, from the group that shows the most.
  while (!fits()) {
    const shown = (e: (typeof each)[number]) => e.part.signs.length + planned(e).length;
    const [most] = [...each].sort((a, b) => shown(b) - shown(a));
    if (most === undefined || shown(most) === 0) break;
    const last = most.part.signs.pop() ?? planned(most).at(-1);
    most.part.words = most.part.words.filter((id) => id !== last);
    most.part.hidden += 1;
  }
  // A working tool goes last, from the end of the row; then whole groups shut.
  for (const { part } of [...each].reverse()) {
    while (!fits() && part.words.length > 1) {
      part.words.pop();
      part.hidden += 1;
    }
  }
  for (const { group, part } of [...each].reverse()) {
    if (fits()) break;
    Object.assign(part, { shut: true, words: [], signs: [], hidden: group.tools.length });
  }
  // Shutting a group may leave more room than was missing: what still fits comes back.
  const back = (part: RowPart, change: Partial<RowPart>) => {
    const was = { ...part };
    Object.assign(part, change);
    if (!fits()) Object.assign(part, was);
  };
  for (const { group, part } of each) {
    const [first] = group.tools.filter((t) => !t.later);
    if (part.shut && first !== undefined)
      back(part, { shut: false, words: [first.id], hidden: group.tools.length - 1 });
  }
  for (const { group, part } of each) {
    for (const t of group.tools) {
      if (part.shut || t.later || part.words.includes(t.id)) continue;
      back(part, { words: [...part.words, t.id], hidden: part.hidden - 1 });
    }
  }
  return parts;
}

/** The tabs with a place in the row; the others go into More, which takes `more` pixels. */
export function fitTabs(
  tabs: { id: string; width: number }[],
  chosen: string,
  room: number,
  more: number,
): string[] {
  if (tabs.reduce((sum, t) => sum + t.width, 0) <= room) return tabs.map((t) => t.id);
  let left = room - more - (tabs.find((t) => t.id === chosen)?.width ?? 0);
  let full = false;
  return tabs
    .filter((t) => {
      if (t.id === chosen) return true;
      full ||= t.width > left;
      if (!full) left -= t.width;
      return !full;
    })
    .map((t) => t.id);
}
