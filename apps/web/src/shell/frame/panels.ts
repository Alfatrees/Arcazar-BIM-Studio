/** The boxes at the left edge (B0.24 R16): which panel each opens, and whether it is open. */
import type { IconName } from "../../design/icons.js";
import { panelShown, type ShellState } from "../store.js";
import { isOff } from "../switches.js";

export interface PanelBox {
  id: string;
  word: string;
  icon: IconName;
  control?: string;
  open: (s: ShellState) => boolean;
  press: (s: ShellState) => void;
}

const shown = (s: ShellState) => s.screen !== "viewOnly";

const BOXES: PanelBox[] = [
  {
    id: "views",
    word: "Views",
    icon: "browser",
    control: "view.panels.browser",
    open: (s) => s.isLit("browser"),
    press: (s) => {
      s.runScreenAction("panel.browser");
    },
  },
  {
    id: "layers",
    word: "Layers",
    icon: "layers",
    control: "view.panels.layers",
    open: (s) => s.isLit("layers"),
    press: (s) => {
      s.runScreenAction("panel.layers");
    },
  },
  {
    id: "elements",
    word: "Elements",
    icon: "block",
    control: "view.panels.properties",
    open: (s) => s.isLit("properties"),
    press: (s) => {
      s.runScreenAction("panel.properties");
    },
  },
  {
    id: "rooms",
    word: "Rooms",
    icon: "roomList",
    open: (s) => s.views.includes("programme"),
    press: (s) => {
      if (s.views.includes("programme")) s.closeView("programme");
      else s.runScreenAction("programme.schedule");
    },
  },
  {
    id: "rules",
    word: "Rules",
    icon: "ruleSheet",
    control: "view.panels.rules",
    open: (s) => shown(s) && panelShown(s, "rules"),
    press: (s) => {
      s.runScreenAction("panel.rules");
    },
  },
  {
    id: "issues",
    word: "Issues",
    icon: "issues",
    open: (s) => shown(s) && panelShown(s, "issues"),
    press: (s) => {
      s.runScreenAction("panel.issues");
    },
  },
  {
    id: "reports",
    word: "Reports",
    icon: "report",
    control: "view.panels.reports",
    open: (s) => shown(s) && panelShown(s, "reports"),
    press: (s) => {
      s.runScreenAction("panel.reports");
    },
  },
  {
    id: "activity",
    word: "Activity",
    icon: "terminal",
    open: (s) => s.isLit("commandLine"),
    press: (s) => {
      s.runScreenAction("panel.commandLine");
    },
  },
];

/** The boxes of the modules that are switched on. */
export const panelBoxes = (): PanelBox[] =>
  BOXES.filter(
    (b) =>
      !(b.id === "rules" && isOff("web.rules")) && !(b.id === "rooms" && isOff("web.programme")),
  );
