/** The one drop-down of views (B0.24 R32): which entry is on the screen, and how one is chosen. */
import type { MenuItem } from "../../design/Menu.js";
import { control, laterOf } from "../commands.js";
import { shownViews, type ShellState } from "../store.js";
import { isOff } from "../switches.js";

export type Choice = "plan" | "3d" | "both" | "programme" | "plan-programme" | "none";

const NAMES: Record<Choice, string> = {
  plan: "Plan",
  "3d": "3D",
  both: "Plan and 3D",
  programme: "Programme",
  "plan-programme": "Plan and Programme",
  none: "No view",
};

export const viewName = (choice: Choice) => NAMES[choice];

export function chosenView(s: Pick<ShellState, "windows" | "views" | "activeView">): Choice {
  const shown = shownViews(s);
  const plan = shown.includes("plan-ground");
  if (shown.includes("programme")) return plan ? "plan-programme" : "programme";
  const model = shown.includes("3d-south-east");
  if (plan) return model ? "both" : "plan";
  return model ? "3d" : "none";
}

export function chooseView(s: ShellState, choice: Choice): void {
  if (choice === "none") return;
  if (choice === "programme" || choice === "plan-programme") {
    s.setWindows(choice === "programme" ? "one" : "two");
    if (choice === "plan-programme") s.openView("plan-ground");
    s.openView("programme");
    return;
  }
  s.closeView("programme");
  if (choice === "both") s.runScreenAction("windows.two");
  else {
    s.setWindows("one");
    s.openView(choice === "plan" ? "plan-ground" : "3d-south-east");
  }
}

/** The entries in the order of B0.28 R1. What B0.28 builds is grey until it is built. */
export function viewItems(s: ShellState): MenuItem[] {
  const now = chosenView(s);
  const works = (choice: Choice): MenuItem => ({
    id: choice,
    label: NAMES[choice],
    checked: now === choice,
    onSelect: () => {
      chooseView(s, choice);
    },
  });
  const planned = (id: string, label: string): MenuItem => {
    const later = laterOf(control(id));
    return { id, label, control: id, ...(later === undefined ? {} : { later }) };
  };
  return [
    works("plan"),
    planned("view.views.elevations", "Elevations"),
    planned("view.views.sections", "Sections"),
    works("3d"),
    { ...works("both"), separatorBefore: true },
    planned("view.windows.four", "Four windows"),
    ...(isOff("web.programme")
      ? []
      : [{ ...works("programme"), separatorBefore: true }, works("plan-programme")]),
  ];
}
