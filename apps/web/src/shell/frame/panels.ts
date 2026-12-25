/** The boxes at the left edge (B0.24 R16): which panel each opens, and whether it is open. */
import type { IconName } from "../../design/icons.js";
import { panelShown, type ShelfId, type ShellState } from "../store.js";
import { isOff } from "../switches.js";
import { shellStore } from "../useShell.js";

export interface PanelBox {
  id: ShelfId;
  word: string;
  icon: IconName;
  control?: string;
}

const BOXES: PanelBox[] = [
  { id: "site", word: "Site", icon: "location" },
  { id: "views", word: "Views", icon: "browser", control: "view.panels.browser" },
  { id: "layers", word: "Layers", icon: "layers", control: "view.panels.layers" },
  { id: "elements", word: "Elements", icon: "block", control: "view.panels.properties" },
  { id: "rooms", word: "Rooms", icon: "roomList" },
  { id: "rules", word: "Rules", icon: "ruleSheet", control: "view.panels.rules" },
  { id: "issues", word: "Issues", icon: "issues" },
  { id: "reports", word: "Reports", icon: "report", control: "view.panels.reports" },
  { id: "library", word: "Library", icon: "library" },
  { id: "activity", word: "Activity", icon: "terminal" },
];

/** The boxes of the modules that are switched on. With the rules off, the figures stay. */
export const panelBoxes = (): PanelBox[] =>
  BOXES.filter((b) => !(b.id === "rooms" && isOff("web.programme"))).map((b) =>
    b.id === "rules" && isOff("web.rules")
      ? { id: "rules", word: "Figures", icon: "figures", control: "view.panels.figures" }
      : b,
  );

export const isOpen = (s: ShellState, id: ShelfId) => s.shelf === id && panelShown(s, "left");

/**
 * Escape folds the panel, unless a tool in hand or work not finished is what Escape ends; the
 * keyboard then goes on from the box that opened it.
 */
export function escapeShelf(): void {
  const s = shellStore.getState();
  if (s.activeTool !== null || Object.keys(s.works).length > 0 || !isOpen(s, s.shelf)) return;
  foldShelf();
}

export function foldShelf(): void {
  const box = document.querySelector<HTMLElement>('.rail-box[aria-expanded="true"]');
  shellStore.getState().close("left");
  box?.focus();
}
