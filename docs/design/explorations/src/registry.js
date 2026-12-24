// Every control of the application, read at build time from apps/web/src/shell/commands.ts, so
// the prototypes cannot forget one. `check.mjs` proves each is reachable in each prototype.
import { controls, laterOf } from "../../../../apps/web/src/shell/commands.ts";
import { ICONS as APP } from "../../../../apps/web/src/design/icons.ts";
import { useApp } from "./store.js";

export const ICONS = { ...APP, menu: "M3 6h14M3 10h14M3 14h14", more: "M4.5 10h.1M10 10h.1M15.5 10h.1", fx: "M12 3c-3 0-3 2-3.5 5S7.500 17 4 17M5.500 8h6M11 11l5 6M16 11l-5 6", unlock: "M5 9h10v8H5zM7 9V6a3 3 0 015.800-1", reset: "M4 4v5h5M4.500 9a6.500 6.500 0 111 5", check: "M4 10.500l4 4 8-9", up: "M5 12.500l5-5 5 5", home: "M3 9.500L10 4l7 5.500V17h-5v-4.500H8V17H3z", drag: "M7 5h.1M7 10h.1M7 15h.1M13 5h.1M13 10h.1M13 15h.1", library: "M3 4h4v13H3zM7 4h4v13H7zM12 5l3.500-1L18 16l-3.500 1z", keyboard: "M2 5h16v10H2zM5 8h.1M8 8h.1M11 8h.1M14 8h.1M6 12h8" };

export const ALL = controls.map((c) => ({ ...c, later: laterOf(c) }));
const strip = (tab, not = []) => { const g = new Map(); for (const c of ALL) if (c.tab === tab && !not.includes(c.group)) g.set(c.group, [...(g.get(c.group) ?? []), c]); return [...g].map(([n, items]) => ({ n: n[0].toUpperCase() + n.slice(1), items })); };

// Fourteen ribbon tabs become eight workspaces. Editing tools, files and views stop being tabs:
// they are always at hand.
export const WORKSPACES = [
  { n: "Site", icon: "dropPin", groups: strip("Site") },
  { n: "Concept", icon: "bubble", groups: strip("Concept", ["Edit"]) },
  { n: "Architecture", icon: "walls", groups: strip("Architecture") },
  { n: "Structure", icon: "column", groups: strip("Structure") },
  { n: "Services", icon: "systems", groups: [...strip("Mechanical"), ...strip("Electrical"), ...strip("Plumbing and Fire")] },
  { n: "Documents", icon: "sheets", groups: strip("Annotate") },
  { n: "Analyze", icon: "figures", groups: strip("Analyze") },
  { n: "Render", icon: "camera", groups: strip("Render") },
];
const home = strip("Home");
export const EDIT = ["Select", "Modify", "Measure", "Clipboard"].map((n) => home.find((g) => g.n === n));
const conceptEdit = ALL.filter((c) => c.tab === "Concept" && c.group === "Edit");
// The Concept tab repeats the editing tools of Home. One button stands for both.
export const twins = (c) => (c.tab === "Home" ? conceptEdit.filter((q) => q.name === c.name || (c.name === "Copy on the canvas" && q.name === "Copy")).map((q) => q.id) : []);
export const FILE = strip("File"), MANAGE = strip("Manage"), VIEW = strip("View"), SETTINGS = strip("Settings"), TOP = strip("Top bar"), PANEL_ROWS = strip("Panels");
export const byId = Object.fromEntries(ALL.map((c) => [c.id, c]));

const OPENS = {
  "panel.issues": "issues", "panel.ai": "ai", "panel.reports": "reports", "panel.rules": "rules", "panel.figures": "rules", "panel.browser": "browser", "panel.layers": "layers", "panel.properties": "props",
  "rules.edges": "site", "rules.envelope": "rules", "rules.byeLaws": "rules", "programme.schedule": "programme", "programme.rooms": "programme", "programme.targets": "programme", "programme.matrix": "programme",
  "project.switch": "project", "project.new": "project", "project.open": "project", "project.recent": "project", "project.settings": "settings", "project.close": "project", "project.saveState": "history", "theme.menu": "view", "help.open": "help", "account.menu": "settings",
  "settings.annotations": "settings", "settings.appearance": "settings", "settings.units": "settings", "settings.account": "settings", "settings.notifications": "settings", "settings.model": "settings", "settings.limits": "settings", "browser.search": "browser", "layers.show": "layers", "ai.ask": "ai", "ai.connect": "ai", "ai.change": "ai", "figures.limits": "rules", "issues.ofRun": "issues", "site.search": "site",
};
const PREVIEW = { "Architecture.Wall": "wall-1-S", "Architecture.Door": "door-1-flat-l", "Architecture.Window": "win-1-w-1", "Structure.Column": "col-1-A1", "Structure.Slab": "slab-1", "Architecture.Level": "level-1", "Architecture.Facade": "wall-1-S" };
const PLANNED_PANEL = { "Quantities and bill of quantities": "quant", "Feasibility and rough cost": "quant", Compare: "compare", "New option": "compare", "Sun and shadow": "render", "sun by date and time": "render", Cameras: "render", materials: "render", "AI impression": "render", "schedules": "programme", "Levels": "browser", "materials and types": "library", "Version history and named versions": "history", "Sheets and title blocks": "browser", "Command search": "search", "Keyboard shortcuts": "help" };

/** What pressing a control does in the prototype. */
export function run(c) {
  const s = useApp.getState(), scr = c.binding?.screen, label = c.label;
  s.set({ menu: null });
  if (c.binding?.core === "undo") return s.undo();
  if (c.binding?.core === "redo") return s.redo();
  if (scr === "view.plan") return s.set({ view: "plan" });
  if (scr === "view.3d") return s.set({ view: "3d" });
  if (scr === "windows.one") return s.set({ view: s.view === "split" ? "3d" : s.view });
  if (scr === "windows.two") return s.set({ view: "split" });
  if (scr === "style.shaded") return s.set({ style: "shaded" });
  if (scr === "style.wireframe") return s.set({ style: "wireframe" });
  if (scr === "annotations.show") return s.set({ notes: !s.notes });
  if (scr === "tools.planned") return s.set({ planned: !s.planned });
  if (scr === "screen.open") return s.set({ bars: true });
  if (scr === "screen.collapsed") return s.fold();
  if (scr === "screen.viewOnly") { s.fold(); return s.set({ bars: false }); }
  if (scr === "panel.statusbar") return s.show("history");
  if (c.name === "Command search") return s.set({ search: true });
  if (scr && OPENS[scr]) return s.show(OPENS[scr]);
  if (c.binding?.query === "history") return s.show("history");
  if (c.binding?.query === "site_totals") return s.show("rules");
  if (c.tab === "Panels" && c.group === "Properties") return s.select(s.sel ?? "building");
  if (c.tab === "Site" || c.id === "manage.manage.location" || c.id === "file.import.dxf-plot") { s.show(PLANNED_PANEL[c.name] ?? "site"); if (c.later) s.say_(`${label} arrives in ${c.later}.`); return; }
  if (PLANNED_PANEL[c.name]) return s.show(PLANNED_PANEL[c.name]);
  const pv = PREVIEW[`${c.tab}.${c.name}`];
  if (pv) { s.select(pv); return s.say_(`${label} arrives in ${c.later}. Its parameters are shown on a sample.`); }
  if (c.later) return s.say_(`${label} arrives in ${c.later}. It will stand here.`);
  if (c.tab === "Settings" || c.tab === "Manage") return s.show("settings");
  s.set({ tool: c.id, points: [], ...(["Box", "Bubble", "Free shape", "Measure", "Rooms and areas", "Grid"].includes(c.name) && s.view === "3d" ? { view: "plan" } : {}) });
}
export const PROMPT = (s) => { const c = byId[s.tool]; return c?.prompt ?? (c?.name === "Select" || !c ? "Select: click any part of the building." : c.name === "Measure" ? "Measure: click two points on the plan." : c.label); };
