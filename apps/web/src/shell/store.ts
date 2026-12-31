/**
 * The screen state of the workspace: themes, visual styles, panels, screen states, windows,
 * open views, the ribbon and the active tool. It holds no model data: figures, objects and the
 * history come from the core through the state link (module C).
 *
 * The appearance (theme, visual styles, density, reduced motion, planned tools) is remembered in the
 * browser's local storage, so it survives a reload (R23).
 */
import { createStore, type StoreApi } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ScreenAction } from "./actions.js";
import type { FaceId } from "../viewport3d/orbit.js";
import { control, laterOf, laterOnNew, type Control } from "./commands.js";
import type { LayerChoice, LayerScope } from "./layers.js";
import { useAnnotations, useSheetChoice } from "../annotations/store.js";
import { openByeLaws } from "../rules/byeLawsPage.js";
import { SITE_TOOLS } from "../plot-entry/tools.js";
import { isOff } from "./switches.js";
import type { View } from "../state/generated/core-api.js";
import { openOf, useViews } from "../views/store.js";

export type Theme = "dark" | "light" | "wireframe";

export const THEME_NAMES: Record<Theme, string> = {
  dark: "Dark",
  light: "Light",
  wireframe: "Wireframe",
};

/** The themes of each screen: on the new one, wireframe is a way of drawing and not a theme. */
export const themesOf = (newScreen: boolean): readonly Theme[] =>
  newScreen ? ["light", "dark"] : ["dark", "light", "wireframe"];
export type VisualStyle = "shaded" | "wireframe";
/** The drawings of the core seen from the side (B0.28). */
export type DrawnKind = "elevation" | "section";
export type WindowKind = "plan" | "3d" | DrawnKind;
/** Something for each window; an elevation or a section has none until it is first asked for. */
type PerWindow<T> = Record<"plan" | "3d", T> & Partial<Record<DrawnKind, T>>;
export type Density = "compact" | "comfortable";
export type Screen = "open" | "collapsed" | "viewOnly";
export type PanelId =
  "left" | "figures" | "ai" | "commandLine" | "planning" | "rules" | "reports" | "issues";

/** One panel with three tabs: one opens in the others' place. */
const CHECKS: readonly PanelId[] = ["rules", "reports", "issues"];
/** The two sides of the one layout (B0.23 R13). */
export type Side = "left" | "right";
/** The tabs of the left dock: Browser, Layers and Properties (D-121 item 4, D-176 item 2). */
export type LeftTab = "browser" | "layers" | "properties";
/** The Programme panel's tabs, one per Program tool (B0.12 module E). */
export type ProgrammeTab = "schedule" | "rooms" | "targets" | "matrix";
/** The five panel buttons, and the command line's button in the status bar. */
export type PanelButton = "browser" | "layers" | "properties" | "figures" | "ai" | "commandLine";
/** The panels of the new screen, one at a time at the left edge (B0.24 R16, D-196 item 6). */
export type ShelfId =
  | "site"
  | "views"
  | "layers"
  | "elements"
  | "rooms"
  | "rules"
  | "issues"
  | "reports"
  | "library"
  | "activity";
export type ViewId = "plan-ground" | "3d-south-east" | "programme" | DrawnKind;
export type MenuId = "projects" | "theme" | "help" | "account" | "views" | null;

export interface PanelState {
  open: boolean;
  minimised: boolean;
  width: number;
  /** Undefined while the panel takes the height of its contents. */
  height?: number;
}

/** How small and how large a panel may be made, in CSS pixels. */
export const PANEL_LIMITS = { minWidth: 200, maxWidth: 560, minHeight: 120, maxHeight: 720 };

/** The side each panel stands on. The command line stands between the two, at the foot. */
export const SIDE_OF: Partial<Record<PanelId, Side>> = {
  left: "left",
  planning: "left",
  figures: "left",
  rules: "right",
  reports: "right",
  issues: "right",
  ai: "right",
};

/** Under this width, in CSS pixels, one side is open at a time, so that the model keeps half of
 * the width: 8 + 280 + 320 + 8 = 616 px of panels are half of 1,232 (D-180 item 1). */
export const BOTH_SIDES_FROM = 1240;

/** Narrower, the rows of a panel at an edge of the new screen would be cut. */
export const LEAST_SIDE = 280;

/** What the screen in use calls the place where the values of what is chosen are typed. */
export const valuesPlace = (s: Pick<ShellState, "newScreen">): string =>
  s.newScreen ? "Parameters" : "Properties";

type Edges = Pick<ShellState, "newScreen" | "narrow" | "selection" | "front" | "panels"> &
  Partial<Pick<ShellState, "windows" | "activeView">>;

/** Parameters stands at the right edge of the new screen while something is chosen; short of
 * room it gives way to a panel at the left that was asked for later (B0.24 point 12). The
 * Programme alone on the screen shows nothing of the drawing to choose or change (B0.26 F49). */
export const parametersShown = (s: Edges): boolean =>
  s.newScreen &&
  s.selection !== null &&
  !(s.windows === "one" && s.activeView === "programme") &&
  !(s.narrow && s.front === "left" && s.panels.left.open);

/** Whether the panel at the left edge of the new screen is in sight. */
export const shelfShown = (s: Edges): boolean =>
  s.panels.left.open && !(s.narrow && parametersShown(s));

/** Where the new screen shows what is a panel of its own on the present one. */
const SHELF_OF: Partial<Record<PanelId | PanelButton, ShelfId>> = {
  browser: "views",
  layers: "layers",
  properties: "elements",
  // The figures stand with their limits, and the checks of the rooms with the issues.
  figures: "rules",
  rules: "rules",
  reports: "reports",
  issues: "issues",
  planning: "issues",
  commandLine: "activity",
};

/** Whether a panel is on the screen: open, and not on the side put away in a narrow window. */
export function panelShown(
  s: Pick<ShellState, "panels" | "narrow" | "side" | "comparing" | "newScreen" | "shelf">,
  id: PanelId,
): boolean {
  // The chat of the new screen stands over the drawing, beside no panel.
  if (s.newScreen && id === "ai") return s.panels.ai.open;
  if (s.newScreen && id !== "left") return s.shelf === SHELF_OF[id] && panelShown(s, "left");
  const side = SIDE_OF[id];
  // The comparison of options stands in the place of the left side and the command line.
  if (s.comparing && side !== "right") return false;
  return s.panels[id].open && (!s.narrow || side === undefined || side === s.side);
}

/** Whether the panels are drawn. On the new screen the folded state folds the row of tools only,
 * so that no panel moves the drawing (B0.24 R17). */
export const docksShown = (s: Pick<ShellState, "screen" | "newScreen">): boolean =>
  s.screen === "open" || (s.newScreen && s.screen === "collapsed");

/** What a window shows: the model, as a plan or in 3D, or the Programme's tables. */
export type ViewKind = WindowKind | "programme";

/** The views B0.5 offers, with the window each is drawn in. The Programme is a view too, in the
 * 3D window's place while it is open (B0.18 F7, D-130), as schedules are in BIM tools. */
export const VIEWS: Record<ViewId, { label: string; kind: ViewKind }> = {
  "plan-ground": { label: "Plan: Ground", kind: "plan" },
  "3d-south-east": { label: "3D: South-east", kind: "3d" },
  programme: { label: "Programme", kind: "programme" },
  elevation: { label: "Elevation", kind: "elevation" },
  section: { label: "Section", kind: "section" },
};

/** One of the four windows: what it shows, and which elevation or section. */
export interface Quarter {
  kind: WindowKind;
  key?: string;
}
const viewOf = (kind: WindowKind): ViewId =>
  kind === "plan" ? "plan-ground" : kind === "3d" ? "3d-south-east" : kind;

/**
 * The views on screen, in their windows from the left. With two windows, the Programme takes the
 * 3D view's window, whatever the order of the tabs (B0.18 F7, D-130), and shows beside the plan
 * when no 3D view is open.
 */
export function shownViews(
  s: Pick<ShellState, "windows" | "views" | "activeView"> &
    Partial<Pick<ShellState, "four" | "at" | "full">>,
): ViewId[] {
  if (s.windows === "four") {
    const { four = [], at = 0, full = false } = s;
    return four.filter((_, i) => !full || i === at).map((w) => viewOf(w.kind));
  }
  if (s.windows === "one") return s.activeView === null ? [] : [s.activeView];
  const programme = s.views.includes("programme") && s.views.includes("3d-south-east");
  const order = programme
    ? s.views
        .filter((v) => v !== "programme")
        .map((v): ViewId => (VIEWS[v].kind === "3d" ? "programme" : v))
    : s.views;
  return order.slice(0, 2);
}

/** Requests the shell passes on to other modules, such as the project list (T9). */
export type ShellRequest = "project.new" | "project.open" | "project.recent" | "project.settings";

/** A project as the top bar names it. */
export interface ProjectName {
  id: string;
  name: string;
}

/** The link to the server, as the save state shows it (T11). */
export interface LinkView {
  connection: "connecting" | "online" | "offline" | "signedOut";
  /** Changes made here and not yet confirmed by the server. */
  unsent: number;
  /** A save the server did not take waits to be retried in the background (B0.13 R25). */
  retrying?: boolean;
}

/** What the open project lets the shell do (T9 to T12). Absent while no project is open. */
export interface Editor {
  undo: () => void;
  redo: () => void;
  /** Leaves this project for another of the person's projects. */
  switchTo: (project: string) => void;
  /** Leaves this project for the project list. */
  allProjects: () => void;
}

/** What is remembered of the windows of a project. */
export type Layout = Pick<
  ShellState,
  "windows" | "four" | "at" | "full" | "views" | "activeView" | "drawn"
>;

export interface ShellState {
  theme: Theme;
  /** The new screen of B0.24, beside the present one until the owner has tried it (R23). */
  newScreen: boolean;
  /** The theme of the screen that is not in use: each keeps its own. */
  otherTheme: Theme;
  styles: PerWindow<VisualStyle>;
  density: Density;
  reducedMotion: boolean;
  showStatusBar: boolean;
  /** B0.6 module J: the rule sheet's limits shown under the figures. */
  figureLimits: boolean;
  /** Whether the tools of later phases show, greyed (B0.23 R14, D-172 item 6). */
  plannedTools: boolean;
  snap: boolean;
  /** A window too narrow for both sides, and the side it shows. */
  narrow: boolean;
  /** The options of the agents are compared side by side (B0.23 R15). */
  comparing: boolean;
  side: Side;
  panels: Record<PanelId, PanelState>;
  leftTab: LeftTab;
  /** The new screen's panel at the left; it shows while `panels.left` is open. */
  shelf: ShelfId;
  /** Its width, and that of Rooms, whose tables need more. */
  shelfWidths: { usual: number; rooms: number };
  /** The Properties panel's heading tab: the selection's values, or the Elements table (D-098). */
  propertiesTab: "values" | "elements";
  /** The Programme panel's tab (B0.12 module E). */
  programmeTab: ProgrammeTab;
  screen: Screen;
  windows: "one" | "two" | "four";
  /** What the four windows show (B0.28 R7), which of them was used last, and whether that one
   * fills the place of all four. */
  four: Quarter[];
  at: number;
  full: boolean;
  views: ViewId[];
  activeView: ViewId | null;
  /** The view chosen when the Programme opened, chosen again when it closes. */
  beforeProgramme: ViewId | null;
  ribbonTab: string;
  fileMenu: boolean;
  popup: string | null;
  menu: MenuId;
  activeTool: string | null;
  status: string;
  /** Set by a screen action that asks for keyboard focus somewhere, such as the views search. */
  focusRequest: string | null;
  /** The last request for another module, such as opening the project list. */
  request: ShellRequest | null;
  /** The open project, and the person's other projects for the switcher. */
  project: ProjectName | null;
  projects: ProjectName[];
  link: LinkView;
  editor: Editor | null;
  /**
   * Who makes undo and redo wait and why, while a change is on its way (B0.18 T22); null when
   * they need not. Opening another project clears it.
   */
  held: { owner: string; why: string } | null;
  /** Counts the undos and redos sent to the open project: a tool drops what it waits on, such
   * as the Room tool's first corner, when it changes (F15). */
  historyMoves: number;
  /** Unfinished work on the screen, by the part that holds it (B0.19, D-152): steps placed but
   * not yet a command. While any is held, another tool asked for waits in `queue`. */
  works: Record<string, Work>;
  /** The tools asked for while work was unfinished, armed in turn as the work ends. */
  queue: { id: string; label: string; prompt: string }[];
  /** Whether a discard has asked once; the next one drops the work (D-152 item 3). */
  discardAsked: boolean;
  /** The identity of the selected object, if any. */
  selection: string | null;
  /** With the plot chosen (`site`), the side of it that is, from 0 (B0.24 point 12). */
  plotSide: number | null;
  /** On the new screen, which edge was asked for last: short of room only that one shows. */
  front: "left" | "right";
  parametersWidth: number;
  /** What the Layers panel lets the windows draw (display only, D-043). */
  layers: LayerChoice;
  /** Whether the view in hand shows the envelope, on the new screen. */
  envelopeOn: boolean;
  /** How often the new screen was asked to show or hide the envelope in the view in hand. */
  envelopeAsked: number;
  /** The elevation and the section on the screen, by their keys; none, the first of its kind. */
  drawn: Record<DrawnKind, string | null>;
  /** Asks the 3D view to look from a side, or from where it opens (B0.28 R1). */
  look: { from: FaceId | "opening"; count: number };
  /** Counts the Fit requests of each window: a window fits its drawing when its count changes. */
  fits: PerWindow<number>;
  /** The last zoom asked of each window by a button: its factor, and how many were asked. */
  zooms: PerWindow<{ factor: number; count: number }>;

  setTheme: (theme: Theme) => void;
  /** Goes to the new screen or back. The project is not touched: only what is drawn changes. */
  setNewScreen: (on: boolean) => void;
  setStyle: (window: WindowKind, style: VisualStyle) => void;
  setDensity: (density: Density) => void;
  setReducedMotion: (on: boolean) => void;
  setSnap: (on: boolean) => void;
  /**
   * Makes undo and redo wait, saying why. Refuses an empty reason (throws), and returns false
   * without change while another owner holds them.
   */
  hold: (owner: string, why: string) => boolean;
  /** Lets undo and redo go again, if `owner` is the one holding them. */
  release: (owner: string) => void;
  pressPanelButton: (button: PanelButton) => void;
  setNarrow: (narrow: boolean) => void;
  compare: (comparing: boolean) => void;
  /** Brings a side forward where a narrow window shows one at a time. */
  showSide: (side: Side) => void;
  isLit: (button: PanelButton) => boolean;
  /** Opens a panel of the new screen in the place of the one that is open. */
  openShelf: (shelf: ShelfId) => void;
  /** Opens a panel of the new screen, or folds it when it is the open one. */
  pressShelf: (shelf: ShelfId) => void;
  minimise: (panel: PanelId) => void;
  close: (panel: PanelId) => void;
  resize: (panel: PanelId, width: number, height: number) => void;
  setLeftTab: (tab: LeftTab) => void;
  setProgrammeTab: (tab: ProgrammeTab) => void;
  setPropertiesTab: (tab: "values" | "elements") => void;
  toggleCollapsed: () => void;
  setScreen: (screen: Screen) => void;
  setWindows: (windows: ShellState["windows"]) => void;
  /** Works on in one of the four windows. */
  chooseQuarter: (at: number) => void;
  /** Shows a view in one of the four windows. The plan and the 3D view stand in one window only,
   * so a window that asks for one of them changes places with it. */
  showInQuarter: (at: number, view: Quarter) => void;
  setFull: (full: boolean) => void;
  openView: (view: ViewId) => void;
  closeView: (view: ViewId) => void;
  chooseView: (view: ViewId) => void;
  setRibbonTab: (tab: string) => void;
  setFileMenu: (open: boolean) => void;
  setPopup: (group: string | null) => void;
  setMenu: (menu: MenuId) => void;
  setStatus: (status: string) => void;
  /** A part reports its unfinished work, or `null` once it holds none (its command was accepted,
   * or it closed); when no work is left, the first queued tool is armed. `onDiscard` drops it. */
  setWork: (owner: string, work: Work | null, onDiscard?: () => void) => void;
  /** Escape or the Discard button: false with no unfinished work; else the first call asks, the
   * second drops the work and the queue moves on (D-152 item 3). */
  discard: () => boolean;
  /** Closes the armed tool; with unfinished work it asks first, as `discard` does. */
  stopTool: () => void;
  clearQueue: () => void;
  /** Uses a control: a greyed one does nothing; a working one runs its binding. */
  use: (control: Control) => void;
  runScreenAction: (action: ScreenAction, from?: Control) => void;
  clearFocusRequest: () => void;
  /** Set by the open project; `null` when it closes. */
  setProject: (project: ProjectName | null, editor: Editor | null) => void;
  setProjects: (projects: ProjectName[]) => void;
  /** A project under its new name, in the top row and in the list. */
  renameProject: (project: ProjectName) => void;
  setLink: (link: LinkView) => void;
  /** Selects an object by its identity. */
  select: (id: string | null) => void;
  setParametersWidth: (width: number) => void;
  /** Chooses what the drawing does not draw as an object, by a name for the status line. */
  choose: (id: string, name: string, plotSide?: number) => void;
  /** Ticks or unticks a layer; the panel then shows the ticked set. */
  toggleLayer: (layer: string) => void;
  setLayerScope: (scope: LayerScope) => void;
  chooseLayer: (layer: string) => void;
  setDrawn: (kind: DrawnKind, key: string) => void;
  lookFrom: (from: FaceId | "opening") => void;
  /** Asks a window to fit its drawing to the space clear of the panels. */
  fitView: (window: WindowKind) => void;
  /** Asks a window to come closer (above 1) or go further, about its middle. */
  zoomView: (window: WindowKind, factor: number) => void;
}

export const READY = "Ready.";

/** Unfinished work: how many of what, and how it is finished (Enter unless said). */
export interface Work {
  count: number;
  what: string;
  finish?: string;
}

/** Every panel of a side has the same width: the side's. */
const PANELS: Record<PanelId, PanelState> = {
  left: { open: true, minimised: false, width: 280, height: 480 },
  // D-121 item 4, D-125 item 3: Figures is closed until asked for.
  figures: { open: false, minimised: false, width: 280 },
  ai: { open: true, minimised: false, width: 320 },
  commandLine: { open: false, minimised: false, width: 880, height: 180 },
  // B0.12 module F: shown whenever rooms are drawn, until closed.
  planning: { open: true, minimised: false, width: 280 },
  // B0.6 module J: the Rules panel, closed until asked for (as Figures, D-121 item 4).
  rules: { open: false, minimised: false, width: 320 },
  // B0.8 module E: the Reports panel, closed until asked for. It shares its place with Rules.
  reports: { open: false, minimised: false, width: 320 },
  // B0.9: the Issues panel, in the same place.
  issues: { open: false, minimised: false, width: 320 },
};

/** How wide the panels of the new screen open. */
const SHELF_WIDTHS = { usual: 300, rooms: 460 };

/** The new screen opens with its panels folded away, the drawing free (B0.24 R17). */
const FOLDED = Object.fromEntries(
  Object.entries(PANELS).map(([id, p]) => [
    id,
    {
      ...p,
      open: false,
      ...(SIDE_OF[id as PanelId] === "left" ? { width: SHELF_WIDTHS.usual } : {}),
    },
  ]),
) as Record<PanelId, PanelState>;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The buttons of the left dock's tabs. */
const isLeftTab = (button: PanelButton): button is LeftTab =>
  button === "browser" || button === "layers" || button === "properties";

const panelOf = (button: PanelButton): PanelId => (isLeftTab(button) ? "left" : button);

/** Runs `job`, a change of the model, once no drag's own change is on its way (`held`); at once
 * when none is. Changes that wait go in the order they were asked for, after the drag's own
 * (B0.26); the drag lets go within its own limit of time. */
export function afterHold<T>(shell: StoreApi<ShellState>, job: () => Promise<T>): Promise<T> {
  if (shell.getState().held === null) return job();
  return new Promise<void>((free) => {
    const stop = shell.subscribe((s) => {
      if (s.held !== null) return;
      stop();
      free();
    });
  }).then(() => afterHold(shell, job));
}

/** Makes the store. `storage` is where the appearance is remembered: local storage in the browser. */
export function createShellStore(storage: Storage): StoreApi<ShellState> {
  const store = createStore<ShellState>()(
    persist(
      (set, get) => {
        const setPanel = (id: PanelId, change: Partial<PanelState>) => {
          set((s) => {
            const panels = { ...s.panels, [id]: { ...s.panels[id], ...change } };
            if (change.open !== true) return { panels };
            if (CHECKS.includes(id))
              for (const other of CHECKS)
                if (other !== id) panels[other] = { ...panels[other], open: false };
            // A panel whose place the comparison holds takes it back.
            const comparing = s.comparing && SIDE_OF[id] === "right";
            return { panels, side: SIDE_OF[id] ?? s.side, comparing };
          });
        };
        /** Opens a panel that is not on the screen, and closes one that is. */
        const toggle = (id: PanelId) => {
          setPanel(id, panelShown(get(), id) ? { open: false } : { open: true, minimised: false });
        };
        /** A panel's button: on the new screen the panel stands at the left edge. */
        const press = (id: PanelId) => {
          const shelf = SHELF_OF[id];
          if (get().newScreen && shelf !== undefined) get().pressShelf(shelf);
          else toggle(id);
        };
        /** Brings a panel on the screen, wherever the screen in use shows it. */
        const bring = (id: PanelId, shelf = SHELF_OF[id]) => {
          if (get().newScreen && shelf !== undefined) get().openShelf(shelf);
          else setPanel(id, { open: true, minimised: false });
        };
        const styleOfActive = (style: VisualStyle) => {
          const view = get().activeView;
          const kind = view === null ? null : VIEWS[view].kind;
          // With the Programme chosen, the style is for the 3D view: setStyle closes the
          // Programme and brings the 3D view back (D-130).
          if (kind !== null) get().setStyle(kind === "programme" ? "3d" : kind, style);
        };
        /** A 3D view or 3D control chosen with the Programme open closes it and shows the 3D
         * view, in One window too, even if the plan was shown before it (D-130). */
        const threeDChosen = () => {
          if (!get().views.includes("programme")) return;
          get().closeView("programme");
          const views = get().views;
          set({
            views: views.includes("3d-south-east") ? views : [...views, "3d-south-east"],
            activeView: "3d-south-east",
          });
        };
        /** What drops each part's unfinished work, kept out of the state. */
        const discards = new Map<string, () => void>();
        /** Whether the discard under way also closes the tool (`stopTool`). */
        let closeAfter = false;
        const firstWork = (): Work | undefined => Object.values(get().works)[0];
        const nextWords = () => {
          const work = firstWork();
          const labels = get().queue.map((q) => q.label);
          if (work === undefined || labels.length === 0) return null;
          return `Next: ${labels.join(", then ")}. Finish the ${work.what} with ${work.finish ?? "Enter"}, or discard it.`;
        };
        /** No work is left: the first queued tool is armed, or the tool closes after a discard. */
        const moveOn = (fallback: string) => {
          const [next, ...rest] = get().queue;
          const close = closeAfter;
          closeAfter = false;
          if (next !== undefined)
            set({ activeTool: next.id, status: next.prompt, queue: rest, discardAsked: false });
          else if (close) set({ activeTool: null, status: READY, discardAsked: false });
          else set({ status: fallback, discardAsked: false });
        };
        const arm = (c: Control, prompt: string) => {
          const s = get();
          if (Object.keys(s.works).length > 0 && c.id !== s.activeTool) {
            // D-152 item 2: the work stays; the tool asked for waits its turn, once.
            if (!s.queue.some((q) => q.id === c.id))
              set({ queue: [...s.queue, { id: c.id, label: c.label, prompt }] });
            // The discard question is no longer on screen, so it is asked again.
            closeAfter = false;
            set({ status: nextWords() ?? s.status, discardAsked: false });
            return;
          }
          // A site tool's form stands on the left; pressed again, it comes back in sight.
          const side = SITE_TOOLS[c.id] === undefined ? s.side : "left";
          // Nothing can be drawn under the comparison of options, so a tool ends it.
          set({ activeTool: c.id, status: prompt, side, comparing: false });
          if (s.newScreen && SITE_TOOLS[c.id] !== undefined) s.openShelf("site");
        };
        return {
          // The new screen is the standard and opens light (D-196, D-207); the earlier one, dark.
          theme: "light",
          newScreen: true,
          otherTheme: "dark",
          styles: { plan: "shaded", "3d": "shaded" },
          look: { from: "opening", count: 0 },
          density: "compact",
          reducedMotion: false,
          showStatusBar: true,
          figureLimits: true,
          plannedTools: false,
          snap: true,
          narrow: false,
          comparing: false,
          side: "left",
          panels: PANELS,
          leftTab: "browser",
          shelf: "views",
          shelfWidths: SHELF_WIDTHS,
          propertiesTab: "values",
          programmeTab: "schedule",
          screen: "open",
          // The plan fills the screen; the 3D view waits in its tab (D-171).
          ...LAYOUT,
          beforeProgramme: null,
          ribbonTab: "Concept",
          fileMenu: false,
          popup: null,
          menu: null,
          activeTool: null,
          status: READY,
          works: {},
          queue: [],
          discardAsked: false,
          focusRequest: null,
          request: null,
          project: null,
          projects: [],
          link: { connection: "connecting", unsent: 0 },
          editor: null,
          held: null,
          historyMoves: 0,
          selection: null,
          plotSide: null,
          front: "left",
          parametersWidth: 300,
          layers: { scope: "all", hidden: [], active: null },
          envelopeOn: true,
          envelopeAsked: 0,
          fits: { plan: 0, "3d": 0 },
          zooms: { plan: { factor: 1, count: 0 }, "3d": { factor: 1, count: 0 } },

          setTheme: (theme) => {
            set(
              theme === "wireframe"
                ? {
                    theme,
                    styles: { plan: "wireframe", "3d": "wireframe" },
                  }
                : { theme },
            );
          },
          setNewScreen: (newScreen) => {
            const { theme, otherTheme } = get();
            if (newScreen !== get().newScreen)
              set({
                newScreen,
                theme: otherTheme,
                otherTheme: theme,
                panels: newScreen ? FOLDED : PANELS,
                // Four windows are the new screen's.
                ...(get().windows === "four" ? { windows: "two" as const, full: false } : {}),
                // So are elevations and sections.
                ...(newScreen ? {} : withoutDrawings(get().views, get().activeView)),
              });
          },
          setStyle: (window, style) => {
            if (window === "3d") threeDChosen();
            set((s) => ({ styles: { ...s.styles, [window]: style } }));
          },
          setDensity: (density) => {
            set({ density });
          },
          setReducedMotion: (reducedMotion) => {
            set({ reducedMotion });
          },
          hold: (owner, why) => {
            if (why.trim() === "") throw new Error("A hold must say why undo and redo wait.");
            const { held } = get();
            if (held !== null && held.owner !== owner) return false;
            set({ held: { owner, why } });
            return true;
          },
          release: (owner) => {
            if (get().held?.owner === owner) set({ held: null });
          },
          setSnap: (snap) => {
            set({ snap });
          },
          openShelf: (shelf) => {
            const { shelfWidths, screen } = get();
            set({
              shelf,
              front: "left",
              comparing: false,
              ...(screen === "viewOnly" ? { screen: "open" } : {}),
            });
            const width = shelfWidths[shelf === "rooms" ? "rooms" : "usual"];
            setPanel("left", { open: true, minimised: false, width });
          },
          pressShelf: (shelf) => {
            const s = get();
            if (s.shelf === shelf && docksShown(s) && shelfShown(s)) s.close("left");
            else s.openShelf(shelf);
          },
          pressPanelButton: (button) => {
            const shelf = SHELF_OF[button];
            if (get().newScreen && shelf !== undefined) {
              get().pressShelf(shelf);
              return;
            }
            if (!docksShown(get())) {
              set({ screen: "open" });
              if (isLeftTab(button)) set({ leftTab: button });
              setPanel(panelOf(button), { open: true, minimised: false });
              return;
            }
            if (isLeftTab(button)) {
              if (get().isLit(button)) setPanel("left", { open: false });
              else {
                set({ leftTab: button });
                setPanel("left", { open: true, minimised: false });
              }
              return;
            }
            toggle(panelOf(button));
          },
          setNarrow: (narrow) => {
            if (narrow !== get().narrow) set({ narrow });
          },
          compare: (comparing) => {
            if (comparing !== get().comparing)
              set(comparing ? { comparing, side: "right" } : { comparing });
          },
          showSide: (side) => {
            set(side === "left" ? { side, comparing: false } : { side });
          },
          isLit: (button) => {
            const s = get();
            const open = panelShown(s, panelOf(button)) && docksShown(s);
            if (s.newScreen && button !== "ai") return open && s.shelf === SHELF_OF[button];
            return isLeftTab(button) ? open && s.leftTab === button : open;
          },
          minimise: (id) => {
            setPanel(id, { minimised: !get().panels[id].minimised });
          },
          close: (id) => {
            setPanel(id, { open: false });
          },
          resize: (id, width, height) => {
            const L = PANEL_LIMITS;
            setPanel(id, { height: clamp(Math.round(height), L.minHeight, L.maxHeight) });
            const wide = clamp(Math.round(width), L.minWidth, L.maxWidth);
            set((s) => {
              const panels = { ...s.panels };
              for (const p of Object.keys(panels) as PanelId[])
                if (p === id || (SIDE_OF[p] !== undefined && SIDE_OF[p] === SIDE_OF[id]))
                  panels[p] = { ...panels[p], width: wide };
              return { panels };
            });
            if (id === "left")
              set(({ shelf, shelfWidths }) => ({
                shelfWidths: { ...shelfWidths, [shelf === "rooms" ? "rooms" : "usual"]: wide },
              }));
          },
          setPropertiesTab: (propertiesTab) => {
            set({ propertiesTab });
          },
          setLeftTab: (leftTab) => {
            set({ leftTab });
          },
          setProgrammeTab: (programmeTab) => {
            set({ programmeTab });
          },
          toggleCollapsed: () => {
            set({ screen: get().screen === "collapsed" ? "open" : "collapsed" });
          },
          setScreen: (screen) => {
            set({ screen });
          },
          setWindows: (windows) => {
            set({ windows, full: false, comparing: false });
            if (windows === "four") get().chooseQuarter(get().at);
          },
          chooseQuarter: (at) => {
            const w = get().four[at];
            if (w === undefined) return;
            // The foot, the lists and the settings work on the window used last.
            if (w.key !== undefined && w.kind !== "plan" && w.kind !== "3d")
              get().setDrawn(w.kind, w.key);
            set({ at, activeView: viewOf(w.kind), comparing: false });
          },
          showInQuarter: (at, view) => {
            const four = [...get().four];
            const was = four[at];
            if (was === undefined) return;
            const other = four.findIndex(
              (w) =>
                w.kind === view.kind &&
                (view.kind === "plan" || view.kind === "3d" || w.key === view.key),
            );
            if (other >= 0) four[other] = was;
            four[at] = view;
            set({ four });
            get().chooseQuarter(at);
          },
          setFull: (full) => {
            set({ full });
          },
          openView: (view) => {
            if (get().windows === "four") {
              const { kind } = VIEWS[view];
              if (kind !== "programme") {
                const { four, at } = get();
                const there = four.findIndex((w) => w.kind === kind);
                if (there >= 0) get().chooseQuarter(there);
                else get().showInQuarter(at, { kind });
                return;
              }
              get().setWindows("two");
            }
            // A 3D view opened while the Programme is open closes it (D-130).
            if (VIEWS[view].kind === "3d") threeDChosen();
            const { views: open, activeView } = get();
            if (view === "programme" && !open.includes(view)) {
              // Its tab goes before the 3D view's, whose window it takes.
              const at = open.indexOf("3d-south-east");
              set({
                views: at < 0 ? [...open, view] : [...open.slice(0, at), view, ...open.slice(at)],
                beforeProgramme: activeView,
              });
            } else if (!open.includes(view)) set({ views: [...open, view] });
            set({ activeView: view, comparing: false });
          },
          closeView: (view) => {
            const { views: open, activeView, beforeProgramme } = get();
            if (!open.includes(view)) return;
            const views = open.filter((v) => v !== view);
            const back =
              view === "programme" && beforeProgramme !== null && views.includes(beforeProgramme)
                ? beforeProgramme
                : (views[0] ?? null);
            set({ views, activeView: activeView === view ? back : activeView });
          },
          chooseView: (view) => {
            if (VIEWS[view].kind === "3d") threeDChosen();
            set({ activeView: view, comparing: false });
          },
          setRibbonTab: (tab) => {
            set(
              tab === "File"
                ? { fileMenu: true, popup: null }
                : { ribbonTab: tab, popup: null, fileMenu: false },
            );
          },
          setFileMenu: (fileMenu) => {
            set({ fileMenu });
          },
          setPopup: (popup) => {
            set({ popup });
          },
          setMenu: (menu) => {
            set({ menu });
          },
          setStatus: (status) => {
            // Any other message replaces the discard question, so the next discard asks again.
            closeAfter = false;
            set({ status, discardAsked: false });
          },
          setWork: (owner, work, onDiscard) => {
            const { works } = get();
            if (work === null) {
              discards.delete(owner);
              if (!(owner in works)) return;
              const rest = Object.fromEntries(Object.entries(works).filter(([k]) => k !== owner));
              // Work that ends by its command, not by a discard, never closes the tool.
              closeAfter = false;
              set({ works: rest, discardAsked: false });
              if (Object.keys(rest).length === 0) moveOn(get().status);
              return;
            }
            if (onDiscard !== undefined) discards.set(owner, onDiscard);
            const was = works[owner];
            if (was?.count === work.count && was.what === work.what && was.finish === work.finish)
              return;
            closeAfter = false;
            set({ works: { ...works, [owner]: work }, discardAsked: false });
            // The queue's words follow the work as it grows or shrinks.
            if (get().queue.length > 0) set({ status: nextWords() ?? get().status });
          },
          discard: () => {
            const work = firstWork();
            if (work === undefined) return false;
            if (!get().discardAsked) {
              set({
                discardAsked: true,
                status: `Press Escape again to discard ${String(work.count)} ${work.what}.`,
              });
              return true;
            }
            const drops = [...discards.values()];
            discards.clear();
            set({ works: {} });
            for (const drop of drops) drop();
            moveOn(`Discarded ${String(work.count)} ${work.what}.`);
            return true;
          },
          stopTool: () => {
            if (firstWork() === undefined) {
              set({ activeTool: null, status: READY });
              return;
            }
            closeAfter = true;
            get().discard();
          },
          clearQueue: () => {
            set({ queue: [], status: get().discardAsked ? get().status : (nextWords() ?? READY) });
          },
          use: (c) => {
            const later = get().newScreen ? laterOnNew(c) : laterOf(c);
            if (later !== undefined || c.binding === undefined) return;
            if ("screen" in c.binding) {
              get().runScreenAction(c.binding.screen, c);
            } else if (
              "core" in c.binding &&
              (c.binding.core === "undo" || c.binding.core === "redo")
            ) {
              const { editor, held } = get();
              if (held !== null) set({ status: `Wait: ${held.why}.` });
              else if (editor === null) {
                set({
                  status: c.binding.core === "undo" ? "Nothing to undo." : "Nothing to redo.",
                });
              } else {
                set({ historyMoves: get().historyMoves + 1 });
                if (c.binding.core === "undo") editor.undo();
                else editor.redo();
              }
            } else if (c.prompt !== undefined) {
              // The line of a section or an elevation is drawn on the plan.
              if (["view.views.section-line", "view.views.elevation-line"].includes(c.id)) {
                get().setWindows("one");
                get().openView("plan-ground");
              }
              arm(c, c.prompt);
            }
          },
          runScreenAction: (action, from) => {
            const s = get();
            switch (action) {
              case "project.switch":
                s.setMenu("projects");
                return;
              case "project.saveState":
                s.setStatus(
                  s.link.unsent === 0
                    ? "All changes are saved."
                    : `${String(s.link.unsent)} ${s.link.unsent === 1 ? "change waits" : "changes wait"} to be sent to the server.`,
                );
                return;
              case "theme.menu":
                s.setMenu("theme");
                return;
              case "help.open":
                s.setMenu("help");
                return;
              case "account.menu":
                s.setMenu("account");
                return;
              case "project.new":
              case "project.open":
              case "project.recent":
              case "project.settings":
                // F57: the new screen opens the project's own form.
                if (action === "project.settings" && s.newScreen) {
                  s.use(control("manage.manage.project-information-and-units"));
                  return;
                }
                set({
                  request: action,
                  status: REQUEST_WORDS[action],
                  menu: action === "project.settings" ? s.menu : "projects",
                });
                return;
              case "project.close":
                set({
                  menu: "projects",
                  status: "Close project: choose All projects in the menu at the top left.",
                });
                return;
              case "tool.select":
                arm(
                  from ?? control("home.select.select"),
                  "Select: click an object, or drag a box around several.",
                );
                return;
              case "tool.measure":
                arm(from ?? control("home.measure.measure"), "Measure: click two points.");
                return;
              case "site.search":
                arm(
                  from ?? control("site.location.search-an-address"),
                  "Search an address: type at least three letters.",
                );
                return;
              case "windows.one":
                s.setWindows("one");
                return;
              case "windows.two": {
                const { activeView } = get();
                s.setWindows("two");
                s.openView("plan-ground");
                // With the Programme open it stays beside the plan, in the 3D view's window.
                if (!get().views.includes("programme")) s.openView("3d-south-east");
                else if (!get().views.includes("3d-south-east")) {
                  set({ views: [...get().views, "3d-south-east"] });
                }
                // The view a person was in stays the chosen one, so One window goes back to it.
                if (activeView === "plan-ground") set({ activeView });
                return;
              }
              case "windows.four": {
                const { list } = useViews.getState();
                set((x) => ({ four: eachItsOwn(list, x.four, x.drawn) }));
                s.closeView("programme");
                s.setWindows("four");
                return;
              }
              case "view.plan":
                s.openView("plan-ground");
                return;
              case "view.3d":
                s.openView("3d-south-east");
                return;
              case "view.elevations":
              case "view.sections":
                s.setWindows("one");
                s.openView(action === "view.sections" ? "section" : "elevation");
                return;
              case "style.shaded":
                styleOfActive("shaded");
                return;
              case "style.wireframe":
                styleOfActive("wireframe");
                return;
              case "panel.browser":
              case "panel.layers":
              case "panel.properties":
              case "panel.figures":
              case "panel.ai":
              case "panel.commandLine":
                s.pressPanelButton(action.slice(6) as PanelButton);
                return;
              case "ai.ask":
              case "ai.change":
              case "ai.connect":
                // The words for the chosen element are written by the control that asks.
                setPanel("ai", { open: true, minimised: false });
                return;
              case "panel.statusbar":
                set({ showStatusBar: !s.showStatusBar });
                return;
              case "tools.planned":
                set({ plannedTools: !s.plannedTools });
                return;
              case "screen.open":
                s.setScreen("open");
                return;
              case "screen.collapsed":
                s.setScreen("collapsed");
                return;
              case "screen.viewOnly":
                s.setScreen("viewOnly");
                return;
              case "browser.search":
                set({ leftTab: "browser", focusRequest: "views-search" });
                bring("left", "views");
                return;
              case "layers.show":
                set({ leftTab: "layers" });
                bring("left", "layers");
                return;
              case "panel.rules":
                if (isOff("web.rules")) return;
                press("rules");
                return;
              case "panel.reports":
                // Opens even when reports are switched off, to say so (R22).
                press("reports");
                return;
              case "panel.issues":
                press("issues");
                return;
              case "issues.ofRun":
                bring("issues");
                return;
              case "rules.edges":
                if (isOff("web.rules")) return;
                // The new screen has the plot's edges with the site.
                bring("rules", "site");
                return;
              case "rules.envelope":
                if (isOff("web.rules")) return;
                if (s.newScreen) set((x) => ({ envelopeAsked: x.envelopeAsked + 1 }));
                else s.toggleLayer("envelope");
                return;
              case "rules.byeLaws":
                if (!isOff("web.rules")) openByeLaws();
                return;
              case "annotations.show":
                if (s.newScreen)
                  useSheetChoice.getState().choose({ on: !useSheetChoice.getState().on });
                else useAnnotations.getState().choose({ on: !useAnnotations.getState().on });
                return;
              case "figures.limits":
                set({ figureLimits: !s.figureLimits });
                return;
              case "programme.schedule":
              case "programme.rooms":
              case "programme.targets":
              case "programme.matrix":
                if (isOff("web.programme")) return;
                set({ programmeTab: action.slice(10) as ProgrammeTab });
                if (!docksShown(get())) set({ screen: "open" });
                get().openView("programme");
                return;
              case "settings.appearance":
              case "settings.annotations":
              case "settings.units":
              case "settings.model":
              case "settings.limits":
              case "settings.account":
              case "settings.notifications":
                set({ focusRequest: action });
                return;
            }
          },
          clearFocusRequest: () => {
            set({ focusRequest: null });
          },
          setProject: (project, editor) => {
            const changed = (get().project?.id ?? null) !== (project?.id ?? null);
            // The Programme belongs to the project left behind.
            if (changed) get().closeView("programme");
            set({
              project,
              editor,
              selection: null,
              plotSide: null,
              held: null,
              // Each project has its own windows and views on the new screen; the first time, those
              // that a project opens with (D-171).
              ...(changed && get().newScreen
                ? project === null
                  ? LAYOUT
                  : keptLayout(storage, project.id)
                : {}),
            });
            // So do the unfinished work and the queue (B0.19 R10).
            if (changed) {
              discards.clear();
              closeAfter = false;
              set({ works: {}, queue: [], discardAsked: false });
            }
          },
          setProjects: (projects) => {
            set({ projects });
          },
          renameProject: (named) => {
            const now = (p: ProjectName) => (p.id === named.id ? { ...p, name: named.name } : p);
            const { project, projects } = get();
            set({ project: project === null ? null : now(project), projects: projects.map(now) });
          },
          setLink: (link) => {
            set({ link });
          },
          select: (selection) => {
            set({
              selection,
              plotSide: null,
              ...(selection === null ? {} : { front: "right" }),
              status: selection === null ? READY : `Selected ${selection}.`,
            });
          },
          setParametersWidth: (width) => {
            const L = PANEL_LIMITS;
            set({ parametersWidth: clamp(Math.round(width), LEAST_SIDE, L.maxWidth) });
          },
          choose: (selection, name, plotSide) => {
            set({
              selection,
              plotSide: plotSide ?? null,
              front: "right",
              status: `Selected ${name}.`,
            });
          },
          toggleLayer: (layer) => {
            const hidden = get().layers.hidden;
            set((s) => ({
              layers: {
                ...s.layers,
                scope: "set",
                hidden: hidden.includes(layer)
                  ? hidden.filter((l) => l !== layer)
                  : [...hidden, layer],
              },
            }));
          },
          setLayerScope: (scope) => {
            set((s) => ({ layers: { ...s.layers, scope } }));
          },
          chooseLayer: (active) => {
            set((s) => ({ layers: { ...s.layers, active } }));
          },
          setDrawn: (kind, key) => {
            set((s) => ({ drawn: { ...s.drawn, [kind]: key } }));
          },
          lookFrom: (from) => {
            set((s) => ({ look: { from, count: s.look.count + 1 } }));
          },
          fitView: (window) => {
            if (window === "3d") threeDChosen();
            set((s) => ({ fits: { ...s.fits, [window]: (s.fits[window] ?? 0) + 1 } }));
          },
          zoomView: (window, factor) => {
            set((s) => ({
              zooms: { ...s.zooms, [window]: { factor, count: (s.zooms[window]?.count ?? 0) + 1 } },
            }));
          },
        };
      },
      {
        name: "arcazar.appearance",
        // Version 1: the new screen became the standard (D-207). Who still had the earlier one is
        // moved once, each screen with its own theme; who then goes back to it stays there.
        version: 1,
        migrate: (kept) => {
          const was = kept as Pick<ShellState, "newScreen" | "theme" | "otherTheme">;
          return was.newScreen
            ? was
            : { ...was, newScreen: true, theme: was.otherTheme, otherTheme: was.theme };
        },
        storage: createJSONStorage(() => storage),
        partialize: (s) => ({
          theme: s.theme,
          newScreen: s.newScreen,
          otherTheme: s.otherTheme,
          styles: s.styles,
          density: s.density,
          reducedMotion: s.reducedMotion,
          plannedTools: s.plannedTools,
          snap: s.snap,
        }),
        merge: (kept, first) => {
          const all = { ...first, ...(kept as Partial<ShellState> | undefined) };
          // Snap is a setting of the new screen (B0.29); the present one opens with it on, as ever.
          return all.newScreen ? { ...all, panels: FOLDED } : { ...all, snap: first.snap };
        },
      },
    ),
  );
  store.subscribe((s, was) => {
    if (!s.newScreen || s.project === null || s.project.id !== was.project?.id) return;
    if (LAYOUT_PARTS.some((part) => s[part] !== was[part]))
      storage.setItem(windowsOf(s.project.id), JSON.stringify(layoutOf(s)));
  });
  return store;
}

/** The four windows, each with a view that is there: the one it had, or where that has gone the
 * first of its kind that no other window shows. */
function eachItsOwn(list: View[], four: Quarter[], drawn: ShellState["drawn"]): Quarter[] {
  const there = (key: string | null | undefined) => list.some((v) => v.key === key);
  const taken = new Set(four.map((w) => w.key).filter(there));
  return four.map((w): Quarter => {
    if (w.kind === "plan" || w.kind === "3d" || there(w.key)) return w;
    const free = list.filter((v) => v.kind === w.kind && !taken.has(v.key));
    const open = openOf(free, w.kind, drawn[w.kind]) ?? openOf(list, w.kind, null);
    if (open === undefined) return { kind: w.kind };
    taken.add(open.key);
    return { kind: w.kind, key: open.key };
  });
}

/** What a project opens with: the plan alone (D-171). */
const LAYOUT: Layout = {
  windows: "one",
  four: [{ kind: "plan" }, { kind: "elevation" }, { kind: "section" }, { kind: "3d" }],
  at: 0,
  full: false,
  views: ["plan-ground", "3d-south-east"],
  activeView: "plan-ground",
  drawn: { elevation: null, section: null },
};
const LAYOUT_PARTS = Object.keys(LAYOUT) as (keyof Layout)[];
/** Where the windows of a project are remembered (B0.28): each project by itself, so that two
 * open pages do not undo each other's. */
const windowsOf = (project: string) => `arcazar.windows.${project}`;

/** The windows and views a project was left with on the new screen; what it opens with, when
 * there are none or they cannot be read, as after another version of the application. */
function keptLayout(storage: Storage, project: string): Layout {
  try {
    const kept = JSON.parse(storage.getItem(windowsOf(project)) ?? "null") as Layout | null;
    if (kept === null) return LAYOUT;
    const known = (v: string | null) => v === null || (v in VIEWS && v !== "programme");
    const good =
      ["one", "two", "four"].includes(kept.windows) &&
      kept.four.length === 4 &&
      kept.four.every((w) => ["plan", "3d", "elevation", "section"].includes(w.kind)) &&
      kept.four[kept.at] !== undefined &&
      kept.views.every(known) &&
      known(kept.activeView) &&
      "elevation" in kept.drawn &&
      "section" in kept.drawn;
    return good ? { ...LAYOUT, ...kept } : LAYOUT;
  } catch {
    return LAYOUT;
  }
}
/** The Programme is opened anew: its tab is no view of the model. */
const layoutOf = (s: ShellState): Layout => ({
  windows: s.windows,
  four: s.four,
  at: s.at,
  full: s.full,
  views: s.views.filter((v) => v !== "programme"),
  activeView: s.activeView === "programme" ? "plan-ground" : s.activeView,
  drawn: s.drawn,
});

/** The views of the present screen: the plan stands where an elevation or a section was. */
function withoutDrawings(views: ViewId[], active: ViewId | null) {
  const drawing = (v: ViewId | null) => v === "elevation" || v === "section";
  const left = views.filter((v) => !drawing(v));
  return {
    views:
      left.length === 0 || drawing(active) ? [...new Set<ViewId>(["plan-ground", ...left])] : left,
    activeView: drawing(active) ? ("plan-ground" as const) : active,
  };
}

const REQUEST_WORDS: Record<ShellRequest, string> = {
  "project.new": "New project: choose All projects in the menu at the top left to make one.",
  "project.open": "Open project: choose one in the menu at the top left.",
  "project.recent": "Recent projects: your projects are listed in the menu at the top left.",
  "project.settings":
    "Project settings: the project's name, location and units open when you sign in.",
};
