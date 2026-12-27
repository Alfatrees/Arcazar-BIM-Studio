/** The one drop-down of views (B0.24 R32, B0.28 R1): which entry is on the screen, and how one is
 * chosen. Plans, elevations, sections and the sides of the 3D view open lists of their own. */
import type { MenuItem } from "../../design/Menu.js";
import { usePlanning } from "../../planning/store.js";
import type { View } from "../../state/generated/core-api.js";
import { FACE_NAMES, type FaceId } from "../../viewport3d/orbit.js";
import { ofKind, openOf, planOf, useViews, viewIn } from "../../views/store.js";
import { control } from "../commands.js";
import { shownViews, VIEWS, type DrawnKind, type ShellState, type WindowKind } from "../store.js";
import { isOff } from "../switches.js";

export type Choice =
  "plan" | "3d" | "both" | "programme" | "plan-programme" | "four" | DrawnKind | "none";

const NAMES: Record<Choice, string> = {
  plan: "Plan",
  "3d": "3D",
  both: "Plan and 3D",
  programme: "Programme",
  "plan-programme": "Plan and Programme",
  elevation: "Elevations",
  section: "Sections",
  four: "Four windows",
  none: "No view",
};

/** What the button says: an elevation and a section by their own names. */
export function viewName(choice: Choice, s?: Pick<ShellState, "drawn">): string {
  const drawn =
    s !== undefined && (choice === "elevation" || choice === "section")
      ? openOf(useViews.getState().list, choice, s.drawn[choice])
      : undefined;
  return drawn?.name ?? NAMES[choice];
}

export function chosenView(s: Pick<ShellState, "windows" | "views" | "activeView">): Choice {
  if (s.windows === "four") return "four";
  const shown = shownViews(s);
  for (const kind of ["elevation", "section"] as const) if (shown.includes(kind)) return kind;
  const plan = shown.includes("plan-ground");
  if (shown.includes("programme")) return plan ? "plan-programme" : "programme";
  const model = shown.includes("3d-south-east");
  if (plan) return model ? "both" : "plan";
  return model ? "3d" : "none";
}

/** `key`: which elevation or section; without it the one last open. */
export function chooseView(s: ShellState, choice: Choice, key?: string): void {
  if (choice === "none") return;
  if (choice === "four") {
    s.runScreenAction("windows.four");
    return;
  }
  if (choice === "elevation" || choice === "section") {
    if (key !== undefined) s.setDrawn(choice, key);
    s.setWindows("one");
    s.openView(choice);
    return;
  }
  s.closeView("elevation");
  s.closeView("section");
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

/** What the windows on the screen show, as one value that changes with them. */
export const kindsShown = (s: ShellState): string =>
  shownViews(s)
    .map((v) => VIEWS[v].kind)
    .join(" ");

/** Shows a view chosen by its name, from a list or from its line on the plan: with four windows
 * in the one used last, or where it stands already; else alone. */
export function showView(s: ShellState, kind: WindowKind, key?: string): void {
  if (s.windows !== "four") {
    chooseView(s, kind, key);
    return;
  }
  const single = kind === "plan" || kind === "3d";
  const there = s.four.findIndex((w) => w.kind === kind && (single || w.key === key));
  if (there >= 0) s.chooseQuarter(there);
  else s.showInQuarter(s.at, { kind, ...(key === undefined ? {} : { key }) });
}

/** The tools for rooms need the level of one element: the one worked on last, or the selected. */
function chooseLevel(s: ShellState, view: View): void {
  const { levels, choice } = usePlanning.getState();
  const of = (id: string) => levels.find((l) => l.id === id)?.block;
  const known = [s.selection, of(choice.level)];
  const all = view.levels ?? [];
  const level = all.find((l) => known.includes(of(l) ?? "")) ?? all[0] ?? "";
  usePlanning.getState().choose({ level });
}

/** Shows the plan of a level. */
export function openPlan(s: ShellState, view: View): void {
  chooseLevel(s, view);
  if (!["plan", "both", "plan-programme"].includes(chosenView(s))) showView(s, "plan");
}

/** The list of one of the four windows: every view it can show. */
export function quarterItems(s: ShellState, at: number): MenuItem[] {
  const list = useViews.getState().list;
  const level = usePlanning.getState().choice.level;
  const now = s.four[at];
  const own = now?.key;
  const drawn = own === undefined ? s.drawn : { elevation: own, section: own };
  const open = now === undefined ? undefined : viewIn(now.kind, list, level, drawn);
  const show = (kind: WindowKind, key?: string) => () => {
    s.showInQuarter(at, { kind, ...(key === undefined ? {} : { key }) });
  };
  const several = (kind: "plan" | DrawnKind, label: string): MenuItem[] => {
    const all = ofKind(list, kind);
    // With none, its window says how to draw one.
    if (all.length === 0) return [{ id: kind, label, onSelect: show(kind) }];
    const items = all.map((v) => ({
      id: v.key,
      label: v.name,
      checked: v === open,
      onSelect: () => {
        if (kind === "plan") chooseLevel(s, v);
        show(kind, kind === "plan" ? undefined : v.key)();
      },
    }));
    return [{ id: kind, label, checked: now?.kind === kind, items }];
  };
  return [
    ...several("plan", "Plans"),
    ...several("elevation", NAMES.elevation),
    ...several("section", NAMES.section),
    { id: "3d", label: NAMES["3d"], checked: now?.kind === "3d", onSelect: show("3d") },
  ];
}

/** The entries in the order of B0.28 R1. What is still planned is grey, with its phase. */
export function viewItems(s: ShellState): MenuItem[] {
  const now = chosenView(s);
  const list = useViews.getState().list;
  const level = usePlanning.getState().choice.level;
  const works = (choice: Choice): MenuItem => ({
    id: choice,
    label: NAMES[choice],
    checked: now === choice,
    onSelect: () => {
      chooseView(s, choice);
    },
  });
  const drawn = (kind: DrawnKind): MenuItem => {
    const line = control(`view.views.${kind}-line`);
    const all = ofKind(list, kind);
    const open = now === kind ? openOf(list, kind, s.drawn[kind]) : undefined;
    return {
      id: kind,
      label: NAMES[kind],
      checked: now === kind,
      hint: all.length === 0 ? "" : String(all.length),
      items: [
        ...all.map((v) => ({
          id: v.key,
          label: v.name,
          checked: v === open,
          onSelect: () => {
            chooseView(s, kind, v.key);
          },
        })),
        {
          id: `draw-${kind}`,
          label: `Draw ${kind === "elevation" ? "an elevation" : "a section"} line`,
          separatorBefore: true,
          control: line.id,
          onSelect: () => {
            s.use(line);
          },
        },
      ],
    };
  };
  const plans = ofKind(list, "plan");
  const plan = planOf(list, level);
  return [
    works("plan"),
    ...(plans.length === 0
      ? []
      : [
          {
            id: "plans",
            label: "Plan of a level",
            items: plans.map((v) => ({
              id: v.key,
              label: v.name,
              checked: v === plan && ["plan", "both", "plan-programme"].includes(now),
              onSelect: () => {
                openPlan(s, v);
              },
            })),
          },
        ]),
    drawn("elevation"),
    drawn("section"),
    works("3d"),
    {
      id: "look-from",
      label: "3D from a side",
      items: (Object.keys(FACE_NAMES) as FaceId[]).map((from) => ({
        id: from,
        label: FACE_NAMES[from],
        onSelect: () => {
          chooseView(s, "3d");
          s.lookFrom(from);
        },
      })),
    },
    { ...works("both"), separatorBefore: true },
    works("four"),
    ...(isOff("web.programme")
      ? []
      : [{ ...works("programme"), separatorBefore: true }, works("plan-programme")]),
  ];
}
