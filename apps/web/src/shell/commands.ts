/**
 * The command registry: every control of plan section 9.9 as data (D-042, D-045).
 *
 * Each control has its tab, group, name (the plan's own words), the label shown on screen, an
 * icon, and the phase it arrives in ("now" for B0.5). Every control that works now is bound to a
 * core command, a named core query, a core function or a named screen action, so that an agent
 * can do whatever a person can. The ribbon, the pop-ups, the menus, the panels and the settings
 * page are drawn from this list; `commands.test.ts` checks it against plan 9.9 line by line.
 */
import type { IconName } from "../design/icons.js";
import type { CoreFunctionName } from "../core.js";
import type { CommandName, QueryName } from "../state/generated/core-api.js";
import type { ScreenAction } from "./actions.js";

export type Phase =
  | "now"
  | "B0.6"
  | "B0.7"
  | "B0.8"
  | "B0.9"
  | "B0.28"
  | "B1"
  | "B2"
  | "B3"
  | "B4"
  | "B5"
  | "B5.10"
  | "B5.11"
  | "B5.12";

/**
 * The core's named queries, from the generated `QueryName`. Written as a record so the type check
 * fails if the core gains or loses a query and this list is not changed with it.
 */
const QUERY_SET: Record<QueryName, true> = {
  object: true,
  children: true,
  site_totals: true,
  history: true,
  options: true,
  site: true,
  "site.sides": true,
  steps: true,
  project: true,
  elements: true,
  readiness: true,
  definitions: true,
  show: true,
  read: true,
  element_properties: true,
  read_property: true,
  // B0.12: the planning questions.
  space: true,
  grid: true,
  "programme.from_template": true,
  "programme.totals": true,
  // B0.15 (D-183): the programme beside the design.
  "programme.comparison": true,
  "programme.read_table": true,
  "programme.difference": true,
  "programme.table": true,
  "adjacency.score": true,
  "planning.conflicts": true,
  "grid.propose": true,
  "planning.snap": true,
  // B0.18 T22 (fault C6): where a dragged room's moved edges snap.
  "planning.snap_move": true,
  // B0.18 T2 (R7): where a grid clicked on a block starts.
  "grid.start": true,
  "layout.check": true,
  templates: true,
  relations: true,
  // B0.18 T10 (R13): the space-type list for the Room list's "Add room".
  space_types: true,
  // B0.14 T9: the design graph's links of one kind from one node.
  links: true,
  // B0.14 T9 (D-133): the stored-state and result fingerprints.
  fingerprints: true,
  // B0.14 T11a (D-135): the catalogue pin and the definitions of the kinds in the model.
  pin: true,
  kind_definitions: true,
  report_data: true,
  drawing: true,
  // B0.6 module D: the rule questions.
  "rules.load": true,
  "rules.resolve": true,
  "rules.envelope": true,
  "rules.permissible": true,
  "rules.room_minimum": true,
  "rules.check": true,
  "rules.results": true,
  "rules.update_preview": true,
  "rules.governing": true,
  "rules.table": true,
  "annotations.plan": true,
  "annotations.sheet": true,
  "massing.propose": true,
  "massing.met": true,
  "massing.look": true,
  "proposal.shapes": true,
  "proposal.difference": true,
  views: true,
  layers: true,
  "view.drawing": true,
  "view.plan": true,
};
export const CORE_QUERIES = Object.keys(QUERY_SET) as QueryName[];

/**
 * The core's JSON functions outside commands and queries: undo and redo of the open project,
 * and the plot arithmetic added in B0.5 task T5 (local coordinates, traverses, DXF).
 */
export const CORE_FUNCTIONS = [
  "undo",
  "redo",
  "toLocal",
  "toGeo",
  "traverseSidesAngles",
  "traverseBearings",
  "closeTraverse",
  "translateOutline",
  "readDxf",
] as const satisfies readonly CoreFunctionName[];
export type CoreFunction = (typeof CORE_FUNCTIONS)[number];

/** What a working control does (D-045). */
export type Binding =
  | { command: CommandName }
  | { query: QueryName }
  | { core: CoreFunction }
  | { screen: ScreenAction };

export interface Control {
  /** `tab.group.name`, in lower case with dashes. */
  id: string;
  tab: string;
  group: string;
  /** The tool's name in plan 9.9. */
  name: string;
  /** The name shown on screen and given to assistive technology. */
  label: string;
  icon: IconName;
  phase: Phase;
  /** For a working control: what it does. Later controls have none. */
  binding?: Binding;
  /** The prompt in the status bar while the tool is in use. */
  prompt?: string;
  /** Whether the tool shows on the ribbon without opening its group. */
  shown: boolean;
}

interface Extra {
  label?: string;
  prompt?: string;
}

type Row = [name: string, icon: IconName, phase: Phase, binding?: Binding, extra?: Extra];

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The ribbon groups, in order, with how many of their tools show without opening them. */
export interface RibbonGroup {
  name: string;
  label: string;
  shown: number;
}

const groups = new Map<string, RibbonGroup[]>();

/** Adds one group's tools. `shown` is the number in the group's two rows on the ribbon. */
function group(tab: string, name: string, rows: Row[], shown = Math.min(rows.length, 10)) {
  const label = sentence(name);
  groups.set(tab, [...(groups.get(tab) ?? []), { name, label, shown }]);
  return rows.map(([toolName, icon, phase, binding, extra], i): Control => ({
    id: `${slug(tab)}.${slug(name)}.${slug(toolName)}`,
    tab,
    group: name,
    name: toolName,
    label: extra?.label ?? sentence(toolName),
    icon,
    phase,
    ...(binding === undefined ? {} : { binding }),
    ...(extra?.prompt === undefined ? {} : { prompt: extra.prompt }),
    shown: i < shown,
  }));
}

const cmd = (command: CommandName): Binding => ({ command });
const query = (name: QueryName): Binding => ({ query: name });
const core = (name: CoreFunction): Binding => ({ core: name });
const screen = (action: ScreenAction): Binding => ({ screen: action });

const SELECT: Row = ["Select", "select", "now", screen("tool.select")];
const MOVE: Row = [
  "Move",
  "move",
  "now",
  cmd("object.transform"),
  { prompt: "Move: pick an object, then drag it or type a distance." },
];
const ROTATE: Row = [
  "Rotate",
  "rotate",
  "now",
  cmd("object.transform"),
  { prompt: "Rotate: pick an object, then drag its round handle or type an angle." },
];
const DELETE: Row = [
  "Delete",
  "del",
  "now",
  cmd("object.delete"),
  { prompt: "Delete: pick the object to delete." },
];
const MEASURE: Row = ["Measure", "measure", "now", screen("tool.measure")];

/** Every control of plan 9.9, in the plan's order. */
export const controls: readonly Control[] = [
  ...group("Top bar", "Top bar", [
    ["Project switcher", "chevronDown", "now", screen("project.switch")],
    ["save state", "recent", "now", screen("project.saveState")],
    ["undo", "undo", "now", core("undo")],
    ["redo", "redo", "now", core("redo")],
    ["theme", "theme", "now", screen("theme.menu")],
    ["help", "help", "now", screen("help.open")],
    ["account", "team", "now", screen("account.menu"), { label: "Account and settings" }],
    ["Issues", "issues", "B0.9", screen("panel.issues")],
    ["Arcazar AI", "ai", "B0.7", screen("panel.ai")],
    ["Command search", "search", "B2"],
    ["Share", "share", "B5.11"],
  ]),
  ...group("File", "project", [
    ["New project", "newFile", "now", screen("project.new")],
    ["Open project", "open", "now", screen("project.open")],
    ["Recent projects", "recent", "now", screen("project.recent")],
    ["Project settings", "settings", "now", screen("project.settings")],
    ["Close project", "closeProject", "now", screen("project.close")],
    ["Templates", "template", "B2"],
  ]),
  ...group("File", "versions", [["Version history and named versions", "versions", "B1"]]),
  ...group("File", "import", [
    [
      "DXF plot",
      "dxf",
      "now",
      core("readDxf"),
      {
        label: "Import a DXF plot",
        prompt: "Import a DXF plot: choose a file, then pick the outline.",
      },
    ],
    ["KML", "importFile", "B1", undefined, { label: "Import KML" }],
    ["GeoJSON and CSV", "importFile", "B1", undefined, { label: "Import GeoJSON and CSV" }],
    ["Underlays from DXF", "underlay", "B2"],
    ["PDF and images", "underlay", "B2", undefined, { label: "Underlays from PDF and images" }],
    ["IFC as a reference", "importFile", "B3", undefined, { label: "IFC as a reference" }],
  ]),
  ...group("File", "export", [
    ["Feasibility report", "report", "B0.8", screen("panel.reports")],
    ["Project export", "exportFile", "B1"],
    ["DXF and PDF drawings", "exportFile", "B2"],
    ["print to PDF", "print", "B2"],
    ["IFC", "exportFile", "B3", undefined, { label: "Export IFC" }],
    ["glTF and USD", "exportFile", "B3", undefined, { label: "Export glTF and USD" }],
  ]),
  ...group("File", "share", [
    ["Read-only link", "share", "B5.11"],
    ["Office team and roles", "team", "B5.10"],
  ]),

  ...group("Home", "Clipboard", [
    ["Cut", "cut", "B1"],
    ["Copy", "copy", "B1"],
    ["Paste", "paste", "B1"],
  ]),
  ...group("Home", "Select", [
    SELECT,
    ["Select all", "selectAll", "B2"],
    ["Filter", "filter", "B2"],
    ["menu on a right click", "more", "B1"],
  ]),
  ...group(
    "Home",
    "Modify",
    [
      MOVE,
      ROTATE,
      [
        "Stretch",
        "stretch",
        "now",
        cmd("object.transform"),
        { prompt: "Stretch: drag a side handle, or type a width or depth." },
      ],
      DELETE,
      ["Copy on the canvas", "copy", "B1"],
      ["Align", "align", "B1"],
      ["Scale", "scale", "B1"],
      ["Pin", "pin", "B1"],
      ["Split", "split", "B1"],
      ["Join", "join", "B1"],
      ["Mirror", "mirror", "B2"],
      ["Offset", "offset", "B2"],
      ["Array", "array", "B2"],
      ["Trim and extend", "trim", "B2"],
      ["Match properties", "match", "B2"],
    ],
    10,
  ),
  ...group("Home", "Measure", [MEASURE]),

  ...group("Site", "Location", [
    ["Search an address", "search", "now", screen("site.search")],
    [
      "Coordinates",
      "coordinates",
      "now",
      cmd("site.set_location"),
      { prompt: "Coordinates: type the latitude and longitude of the site pin." },
    ],
    [
      "Drop pin",
      "dropPin",
      "now",
      cmd("site.set_location"),
      { prompt: "Drop pin: click the map where the plot is." },
    ],
    [
      "North",
      "north",
      "now",
      cmd("site.set_location"),
      { prompt: "North: drag the arrow, or type the angle from grid north." },
    ],
  ]),
  ...group("Site", "Plot", [
    [
      "Trace on the map",
      "trace",
      "now",
      cmd("site.set_plot"),
      {
        prompt:
          "Trace on the map: click each corner, then the first again to close. Drag a corner to move it.",
      },
    ],
    [
      "Sides and angles",
      "sides",
      "now",
      core("traverseSidesAngles"),
      { prompt: "Sides and angles: type each side's length and the angle at its end." },
    ],
    [
      "Bearings and distances",
      "bearings",
      "now",
      core("traverseBearings"),
      { prompt: "Bearings and distances: type a bearing from north and a distance for each side." },
    ],
    [
      "Import a DXF plot",
      "dxf",
      "now",
      core("readDxf"),
      { prompt: "Import a DXF plot: choose a file, then pick the outline." },
    ],
    [
      "Move plot",
      "move",
      "now",
      core("translateOutline"),
      { prompt: "Move plot: type how far to move the plot east and north, then Apply." },
    ],
  ]),
  ...group("Site", "Edges", [
    ["Edge roles and road widths", "edges", "B0.6", screen("rules.edges")],
  ]),
  ...group("Site", "Rules", [
    ["Rule sheet", "ruleSheet", "B0.6", screen("panel.rules")],
    ["Envelope", "envelope", "B0.6", screen("rules.envelope")],
    ["Bye-law database", "schedules", "now", screen("rules.byeLaws")],
  ]),
  ...group("Site", "Context", [
    ["Context frame", "context", "B1"],
    ["terrain", "terrain", "B1"],
    ["roads and neighbouring buildings", "context", "B1"],
    ["landscape and parking", "context", "B1"],
  ]),
  ...group("Site", "Terrain", [
    ["Spot levels", "terrain", "B1"],
    ["pads", "pads", "B1"],
  ]),
  ...group("Site", "Climate", [
    ["Sun and shadow", "sun", "B1"],
    ["wind indication", "wind", "B1"],
  ]),

  ...group(
    "Concept",
    "Edit",
    [
      SELECT,
      MOVE,
      ROTATE,
      DELETE,
      MEASURE,
      ["Copy", "copy", "B1"],
      ["Align", "align", "B1"],
      ["Scale", "scale", "B1"],
      ["Pin", "pin", "B1"],
      ["Mirror", "mirror", "B2"],
      ["Offset", "offset", "B2"],
      ["Array", "array", "B2"],
      ["Trim and extend", "trim", "B2"],
      ["Split", "split", "B2"],
      ["Match properties", "match", "B2"],
    ],
    10,
  ),
  ...group(
    "Concept",
    "Sketch",
    [
      [
        "Box",
        "box",
        "now",
        cmd("sketch.add"),
        { prompt: "Box: type a width and depth, then click the plan to place." },
      ],
      [
        "Bubble",
        "bubble",
        "now",
        cmd("sketch.add"),
        { prompt: "Bubble: type an area, then click the plan to place." },
      ],
      [
        "Free shape",
        "free",
        "now",
        cmd("sketch.add"),
        { prompt: "Free shape: click each corner; click the first point to close." },
      ],
      [
        "Import a DXF drawing",
        "dxf",
        "now",
        core("readDxf"),
        { prompt: "Import a DXF drawing: choose a file." },
      ],
      ["Line", "line", "B1"],
      ["Polyline", "polyline", "B1"],
      ["Arc", "arc", "B1"],
      ["Circle", "circle", "B1"],
      ["Curve", "curve", "B1"],
      ["Ellipse", "ellipse", "B1"],
      ["Polygon", "polygon", "B1"],
      ["Freehand", "freehand", "B1"],
      ["Trace the map", "trace", "B1"],
      ["Text note", "text", "B2"],
      ["Dimension", "dim", "B2"],
      ["Reference line", "refline", "B2"],
      ["Image underlay", "underlay", "B2"],
      ["Grid", "grid", "B4"],
    ],
    8,
  ),
  ...group(
    "Concept",
    "Shape",
    [
      [
        "Move a corner",
        "cornerMove",
        "now",
        cmd("object.set_outline"),
        { prompt: "Move a corner: drag a corner of a free shape, or type its position." },
      ],
      ["L, T and U shapes", "ltu", "B1"],
      ["Courtyard", "court", "B1"],
      ["Round corners", "round", "B1"],
      ["Chamfer", "chamfer", "B1"],
      ["Curve an edge", "curveEdge", "B1"],
      ["Taper", "taper", "B1"],
      ["Set back floors", "setback", "B1"],
      ["Push and pull", "push", "B1"],
      ["Join", "join", "B1"],
      ["Cut away", "cutAway", "B1"],
      ["Split a shape", "cutShape", "B1"],
    ],
    6,
  ),
  ...group(
    "Concept",
    "Relate",
    [
      ["Link", "link", "B1"],
      ["Group", "group", "B1"],
      ["Stack", "stack", "B1"],
      ["Align to", "alignTo", "B1"],
      ["Distribute", "distribute", "B1"],
      ["Adjacency", "adjacency", "B1"],
      ["Lock", "lock", "B1"],
    ],
    4,
  ),
  ...group(
    "Concept",
    "Promote to",
    [
      [
        "Block",
        "block",
        "now",
        cmd("sketch.promote"),
        { label: "Element", prompt: "Promote to element: pick a box or a free shape." },
      ],
      ["Zone", "zone", "B1"],
      ["Level", "level", "B2"],
      [
        "Room",
        "room",
        "now",
        cmd("sketch.promote"),
        {
          prompt:
            "Promote to room: choose the level and type, then click the selected box or free shape.",
        },
      ],
      ["Core", "core", "B2"],
      ["Walls", "walls", "B2"],
      ["Floor slab", "slab", "B2"],
      ["Stair", "stair", "B2"],
      ["Roof", "roof", "B3"],
      ["Facade", "facade", "B3"],
    ],
    4,
  ),
  ...group(
    "Concept",
    "Program",
    [
      // B0.12 module E (D-102 item 1): each opens the Programme panel at its tab.
      ["Area schedule", "areas", "now", screen("programme.schedule")],
      ["Room list", "roomList", "now", screen("programme.rooms")],
      ["Area targets", "targets", "now", screen("programme.targets")],
      ["Adjacency matrix", "matrix", "now", screen("programme.matrix")],
    ],
    2,
  ),
  ...group(
    "Concept",
    "Options",
    [
      ["New option", "newOption", "B1"],
      ["Compare", "compare", "B1"],
      ["Make primary", "primary", "B1"],
      ["Versions", "versions", "B1"],
    ],
    2,
  ),

  ...group("Architecture", "Build", [
    ["Wall", "wall", "B2"],
    ["Door", "door", "B2"],
    ["Window", "window", "B2"],
    ["Opening", "opening", "B2"],
    ["Floor", "floor", "B3"],
    ["Roof", "roof", "B3"],
    ["Ceiling", "ceiling", "B3"],
    [
      "Rooms and areas",
      "room",
      "now",
      cmd("space.place"),
      { prompt: "Room: choose the level and type, then click two opposite corners." },
    ],
    ["Furniture and fixtures", "fixture", "B2"],
  ]),
  ...group("Architecture", "Circulation", [
    ["Stair", "stair", "B2"],
    ["Ramp", "ramp", "B3"],
    ["Railing", "railing", "B3"],
    ["Lift", "lift", "B3"],
    ["Facade", "facade", "B3"],
    ["Curtain wall", "facade", "B3"],
  ]),
  ...group("Architecture", "Datum", [
    ["Level", "level", "B2"],
    [
      "Grid",
      "grid",
      "now",
      cmd("grid.set"),
      {
        prompt:
          "Grid: type the bays across and along, then click its first crossing in an element: near a corner it starts at the corner.",
      },
    ],
  ]),
  ...group("Structure", "Structure", [
    ["Grid", "grid", "B4"],
    ["Column", "column", "B4"],
    ["Beam", "beam", "B4"],
    ["Slab", "slab", "B4"],
    ["Foundation", "foundation", "B4"],
    ["Reinforcement data", "rebar", "B4"],
    ["Connections", "connection", "B4"],
    ["Analytical model", "analytical", "B4"],
    ["Export to analysis", "exportAnalysis", "B4"],
  ]),
  ...group("Annotate", "Annotate", [
    ["Dimension", "dim", "B2"],
    ["Text", "text", "B2"],
    ["Tag", "tag", "B2"],
    ["Mark-up", "markup", "B2"],
    ["Keynotes", "tag", "B2"],
    ["Sheets and title blocks", "sheets", "B5"],
    ["Revisions", "revisions", "B5"],
  ]),
  ...group("Analyze", "Analyze", [
    ["Figures", "figures", "now", screen("panel.figures")],
    ["Rule check", "ruleCheck", "B0.6", screen("panel.rules")],
    ["Report", "report", "B0.8", screen("panel.reports")],
    ["Issues", "issues", "B0.9", screen("panel.issues")],
    ["Feasibility and rough cost", "cost", "B1"],
    ["Quantities and bill of quantities", "quantities", "B2"],
    ["Clash check and review", "clash", "B4"],
    ["Exchange of issues with consultants", "share", "B4"],
    ["Cost plan and programme", "programme", "B5"],
    ["Comments and review by others", "markup", "B5.12"],
  ]),
  ...group("Render", "Render", [
    ["AI impression", "ai", "B1"],
    ["Cameras", "camera", "B3"],
    ["sun by date and time", "sun", "B3"],
    ["materials", "materials", "B3"],
    ["styles", "styles", "B3"],
    ["AI render from the live view", "ai", "B3"],
    ["gallery", "gallery", "B3"],
    ["High-resolution output and film", "film", "B5"],
  ]),
  ...group("View", "Windows", [
    ["one", "oneWindow", "now", screen("windows.one"), { label: "One window" }],
    ["two side by side", "twoWindows", "now", screen("windows.two"), { label: "Two side by side" }],
    ["two stacked", "twoStacked", "B2", undefined, { label: "Two stacked" }],
    ["three", "threeWindows", "B2", undefined, { label: "Three windows" }],
    ["four", "fourWindows", "B0.28", screen("windows.four"), { label: "Four windows" }],
  ]),
  ...group("View", "Views", [
    [
      "plan of the ground level",
      "planView",
      "now",
      screen("view.plan"),
      { label: "Plan of the ground level" },
    ],
    ["3D view", "view3d", "now", screen("view.3d")],
    ["plan per level", "planView", "B2"],
    ["schedules", "schedules", "B2"],
    ["elevations", "elevation", "B0.28", screen("view.elevations")],
    ["sections", "section", "B0.28", screen("view.sections")],
    ["saved 3D views", "view3d", "B3"],
    ["walk through", "camera", "B3"],
    ["cut box", "cutShape", "B3"],
    [
      "section line",
      "section",
      "B0.28",
      cmd("view.set"),
      { prompt: "Section line: click its start on the plan, then its end." },
    ],
    [
      "elevation line",
      "elevation",
      "B0.28",
      cmd("view.set"),
      { prompt: "Elevation line: click its start on the plan, then its end." },
    ],
  ]),
  ...group("View", "Visual style", [
    ["shaded", "shaded", "now", screen("style.shaded")],
    ["wireframe", "wireframe", "now", screen("style.wireframe")],
    ["saved looks", "styles", "B1"],
  ]),
  ...group("View", "Panels", [
    ["browser", "browser", "now", screen("panel.browser"), { label: "Project browser" }],
    ["layers", "layers", "now", screen("panel.layers")],
    ["properties", "props", "now", screen("panel.properties")],
    ["figures", "figures", "now", screen("panel.figures")],
    ["rules", "ruleSheet", "now", screen("panel.rules")],
    ["reports", "report", "now", screen("panel.reports")],
    ["Arcazar AI", "ai", "now", screen("panel.ai")],
    ["status bar", "statusBar", "now", screen("panel.statusbar")],
    ["planned tools", "eye", "now", screen("tools.planned"), { label: "Show planned tools" }],
  ]),
  ...group("View", "Annotations", [
    ["show annotations", "text", "now", screen("annotations.show")],
    ["annotation settings", "settings", "now", screen("settings.annotations")],
  ]),
  ...group("View", "Screen state", [
    ["open", "screenOpen", "now", screen("screen.open"), { label: "Open" }],
    ["collapsed", "screenCollapsed", "now", screen("screen.collapsed")],
    ["view only", "viewOnly", "now", screen("screen.viewOnly")],
  ]),
  ...group("Manage", "Manage", [
    [
      "Project information and units",
      "info",
      "now",
      cmd("project.set_info"),
      { prompt: "Project information and units: type the project's name and its units." },
    ],
    [
      "Location",
      "location",
      "now",
      cmd("site.set_location"),
      { prompt: "Location: drop the site pin on the map, or type its coordinates." },
    ],
    ["Levels", "level", "B2"],
    ["materials and types", "materials", "B2"],
    ["office template", "template", "B2"],
    ["gates", "gates", "B2"],
    [
      "building status (existing, proposed, demolished)",
      "versions",
      "B2",
      undefined,
      { label: "Existing, proposed and demolished" },
    ],
    ["Agent settings", "agent", "B1"],
  ]),
  ...group("Mechanical", "Mechanical", [
    ["Duct", "duct", "B5"],
    ["fitting", "fitting", "B5"],
    ["air terminal", "airTerminal", "B5"],
    ["equipment", "equipment", "B5"],
    [
      "systems, including heating, ventilation and air conditioning",
      "systems",
      "B5",
      undefined,
      { label: "Systems, with heating, ventilation and air conditioning" },
    ],
  ]),
  ...group("Electrical", "Electrical", [
    ["Power", "power", "B5"],
    ["containment (tray and conduit)", "tray", "B5"],
    ["lighting", "lighting", "B5"],
    ["outlets", "outlet", "B5"],
    ["data", "data", "B5"],
    ["security", "security", "B5"],
    ["earthing", "earthing", "B5"],
    ["solar", "solar", "B5"],
  ]),
  ...group("Plumbing and Fire", "Plumbing and Fire", [
    ["Water supply", "water", "B5"],
    ["drainage", "drainage", "B5"],
    ["rainwater", "rainwater", "B5"],
    ["fixtures", "fixture", "B5"],
    ["tanks", "tank", "B5"],
    ["gas", "gas", "B5"],
    ["sprinklers", "sprinkler", "B5"],
    ["detection", "detection", "B5"],
    ["escape", "escape", "B5"],
  ]),

  ...group("Panels", "Project browser", [
    [
      "Views by kind, with search",
      "search",
      "now",
      screen("browser.search"),
      { label: "Search views" },
    ],
  ]),
  ...group("Panels", "Layers", [
    [
      "The tree of section 7.1, three deep, with show and hide, solo, set and all",
      "layers",
      "now",
      screen("layers.show"),
      { label: "Layers" },
    ],
    ["Adding, renaming and moving layers", "plus", "B2", undefined, { label: "Add a layer" }],
  ]),
  ...group("Panels", "Properties", [
    [
      "The selected object's values, each editable where the core allows",
      "props",
      "now",
      cmd("object.set_parameter"),
      { label: "Property values" },
    ],
    ["Composition and quantities", "quantities", "B2"],
    ["Change with AI", "ai", "B0.7", screen("ai.change")],
  ]),
  ...group("Panels", "Figures", [
    [
      "Plot area, footprint, built-up area, coverage, floor area ratio achieved",
      "figures",
      "now",
      query("site_totals"),
      { label: "Figures" },
    ],
    ["Limits from the rule sheet", "ruleSheet", "B0.6", screen("figures.limits")],
  ]),
  ...group("Panels", "Arcazar AI", [
    [
      "Ask, with the agents' work, team and log",
      "ai",
      "B0.7",
      screen("ai.ask"),
      { label: "Ask Arcazar AI" },
    ],
    [
      "Connections to outside assistants through their own subscriptions",
      "link",
      "B0.7",
      screen("ai.connect"),
      { label: "Connect an assistant" },
    ],
    ["Chat threads", "ai", "B1"],
    ["Attached files", "attach", "B1"],
    ["Voice", "speak", "B1"],
  ]),
  ...group("Panels", "Command line", [
    [
      "Every action, live, with author, time, plain words, exact form and result; filters; select the object an entry touched",
      "terminal",
      "now",
      query("history"),
      { label: "Actions" },
    ],
    [
      "Typed commands with completion, revert one action",
      "terminal",
      "B1",
      undefined,
      { label: "Type a command" },
    ],
    [
      "Links to agent run audits",
      "agent",
      "B0.9",
      screen("issues.ofRun"),
      { label: "Issues of this run" },
    ],
  ]),

  ...group("Settings", "Application", [
    [
      "Appearance (theme, density, reduced motion)",
      "theme",
      "now",
      screen("settings.appearance"),
      { label: "Appearance" },
    ],
    ["units and number formats", "level", "now", screen("settings.units")],
    ["Account", "team", "now", screen("settings.account")],
    ["Notifications", "issues", "B0.9", screen("settings.notifications")],
    ["Billing", "cost", "B1"],
    ["Help and what is new", "help", "B1"],
    ["Keyboard shortcuts", "settings", "B2"],
    ["Privacy", "lock", "B1"],
    ["Languages other than English", "globe", "B5"],
  ]),
  ...group("Settings", "Arcazar AI", [
    ["Model and keys", "ai", "B0.7", screen("settings.model")],
    ["limits and usage", "figures", "B0.7", screen("settings.limits")],
    ["Payment by credits or own key", "cost", "B1"],
    ["Autonomy and agents", "agent", "B1"],
    ["Knowledge sources", "report", "B1"],
    ["Image models for renders", "camera", "B1"],
  ]),
  ...group("Settings", "Office", [
    ["Templates", "template", "B2"],
    ["Office team and roles", "team", "B5.10"],
  ]),
];

/** A ribbon tab: its groups, and the phase it arrives in when none of its tools works sooner. */
export interface RibbonTab {
  name: string;
  groups: RibbonGroup[];
  later?: Phase;
}

const TAB_ORDER = [
  "File",
  "Home",
  "Site",
  "Concept",
  "Architecture",
  "Structure",
  "Annotate",
  "Analyze",
  "Render",
  "View",
  "Manage",
  "Mechanical",
  "Electrical",
  "Plumbing and Fire",
];

const PHASE_ORDER: Phase[] = [
  "now",
  "B0.6",
  "B0.7",
  "B0.8",
  "B0.9",
  "B0.28",
  "B1",
  "B2",
  "B3",
  "B4",
  "B5",
  "B5.10",
  "B5.11",
  "B5.12",
];

/**
 * The phases whose controls have arrived and work (B0.6 module J). A control keeps the phase
 * plan 9.9 gives it, the phase it arrived in; once that phase is here it works like a "now"
 * control and needs a binding like one.
 */
const ARRIVED: readonly Phase[] = ["now", "B0.6", "B0.7", "B0.8", "B0.9"];

/** The phase a control is greyed until, or undefined when it works now. */
export function laterOf(c: { phase: Phase }): Phase | undefined {
  return ARRIVED.includes(c.phase) ? undefined : c.phase;
}

/** What the new screen has before the present one, which it replaces (B0.28, D-196). */
const NEW_SCREEN: readonly string[] = [
  "view.views.elevations",
  "view.views.sections",
  "view.views.section-line",
  "view.views.elevation-line",
  "view.windows.four",
];

/** The same on the new screen. */
export function laterOnNew(c: { phase: Phase; id: string }): Phase | undefined {
  return NEW_SCREEN.includes(c.id) ? undefined : laterOf(c);
}

/** The fourteen ribbon tabs in order, services last (D-041). */
export const RIBBON_TABS: readonly RibbonTab[] = TAB_ORDER.map((name) => {
  const phases = controls
    .filter((c) => c.tab === name)
    .map((c) => PHASE_ORDER.indexOf(laterOf(c) ?? "now"));
  const first = PHASE_ORDER[Math.min(...phases)] ?? "now";
  return { name, groups: groups.get(name) ?? [], ...(first === "now" ? {} : { later: first }) };
});

/** The control with this id. Throws if there is none: ids are fixed in this file. */
export function control(id: string): Control {
  const found = controls.find((c) => c.id === id);
  if (found === undefined) throw new Error(`No control has the id "${id}".`);
  return found;
}

/** The controls of one group, in order. */
export function controlsOf(tab: string, groupName: string): Control[] {
  return controls.filter((c) => c.tab === tab && c.group === groupName);
}
