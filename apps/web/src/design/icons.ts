/**
 * Our own icon set: stroked outlines on a 20-unit square, drawn in the current text colour.
 * The first part is taken from the approved screens (`docs/design/workspace-reference/`);
 * the rest is drawn in the same hand, 1.5-unit strokes with round joins.
 */
export const ICONS = {
  // Top bar and frame (from the approved screens).
  brand: "M10 2L18 17H2z",
  chevronDown: "M6 8l4 4 4-4",
  chevronRight: "M7.5 4.2L13.3 10l-5.8 5.8",
  search: "M8.8 3.5a5.6 5.6 0 110 11.2 5.6 5.6 0 010-11.2zM13 13l4.5 4.5",
  undo: "M6.7 4.4L2.8 8.3l3.9 3.9M3.3 8.3h8.9a4.4 4.4 0 010 8.9H8.9",
  redo: "M13.3 4.4l3.9 3.9-3.9 3.9M16.7 8.3H7.8a4.4 4.4 0 000 8.9h3.3",
  issues: "M10 2.5a7.5 7.5 0 110 15 7.5 7.5 0 010-15zM10 5.6v5M10 13.5v.9",
  theme: "M10 3.3a6.7 6.7 0 110 13.4 6.7 6.7 0 010-13.4zM10 3.3v13.4",
  help: "M10 1.9a8.1 8.1 0 110 16.2 8.1 8.1 0 010-16.2zM7.7 7.7a2.4 2.4 0 113.8 1.9c-1 .5-1.5 1.1-1.5 2M10 14.1v.8",
  share:
    "M14 3.5a2 2 0 110 4 2 2 0 010-4zM6 8a2 2 0 110 4 2 2 0 010-4zM14 12.5a2 2 0 110 4 2 2 0 010-4zM7.8 9.1l4.4-2.3M7.8 10.9l4.4 2.3",
  minus: "M4.2 10h11.6",
  close: "M5 5l10 10M15 5L5 15",
  plus: "M10 2.5v15M2.5 10h15",
  expand: "M5 12.5l5-5 5 5",
  corner: "M2 2l13.3 13.3M16.5 6.5v10h-10",
  eye: "M1.9 10S5 4.4 10 4.4 18.1 10 18.1 10 15 15.6 10 15.6 1.9 10 1.9 10zM10 7.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5z",
  oneWindow: "M2.5 3.5h15v13h-15z",
  twoWindows: "M2.5 3.5h15v13h-15zM10 3.5v13",
  twoStacked: "M2.5 3.5h15v13h-15zM2.5 10h15",
  threeWindows: "M2.5 3.5h15v13h-15zM10 3.5v13M10 10h7.5",
  /** One window in the place of all. */
  enlarge: "M12 3.5h4.5v4.5M16.5 3.5l-5 5M8 16.5h-4.5v-4.5M3.5 16.5l5-5",
  fourWindows: "M2.5 3.5h15v13h-15zM10 3.5v13M2.5 10h15",
  ai: "M10 2l1.8 5.2L17 9l-5.2 1.8L10 16l-1.8-5.2L3 9l5.2-1.8z",
  settings:
    "M10 7.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5zM10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6",
  voice:
    "M10 2.5a2.5 2.5 0 012.5 2.5v4.5a2.5 2.5 0 01-5 0V5A2.5 2.5 0 0110 2.5zM5 9.5a5 5 0 0010 0M10 14.5v3M7 17.5h6",
  earlier: "M3.5 10a6.5 6.5 0 102-4.7M3 3.5v3.3h3.3M10 6.5V10l2.5 1.7",
  send: "M10 16V4M5 9l5-5 5 5",
  attach: "M14 9l-5 5a3 3 0 01-4-4l6-6a2 2 0 013 3l-6 6",
  speak:
    "M10 3a2.5 2.5 0 012.5 2.5v4a2.5 2.5 0 01-5 0v-4A2.5 2.5 0 0110 3zM5 10a5 5 0 0010 0M10 15v2.5",
  terminal: "M2.5 3.5h15v13h-15zM5.5 8l2.5 2-2.5 2M9.5 13h4.5",

  // Panels (from the approved screens).
  browser: "M3 4h14v12H3zM8 4v12",
  layers: "M10 3l7 4-7 4-7-4zM3 10.5l7 4 7-4M3 14l7 4 7-4",
  props: "M4 5h12M4 10h12M4 15h12M7 3v4M13 8v4M9 13v4",
  figures: "M4 16V9M8 16V5M12 16v-6M16 16V7",
  statusBar: "M2.5 3.5h15v13h-15zM2.5 13h15",

  // Edit and Home (from the approved screens, with additions).
  select: "M5 3l10 6-4.5 1.5L13 16l-2 1-2.5-5.5L5 14z",
  move: "M10 2v16M2 10h16M7 5l3-3 3 3M7 15l3 3 3-3M5 7l-3 3 3 3M15 7l3 3-3 3",
  rotate: "M15.5 6.5A6.5 6.5 0 1016.5 11M16 2.5v4h-4",
  stretch: "M3 7h8v6H3zM13 10h5M16 8l2 2-2 2",
  copy: "M7 7h10v10H7zM3 13V3h10",
  cut: "M5 4l10 9M15 4L5 13M5 13a2 2 0 110 4 2 2 0 010-4zM15 13a2 2 0 110 4 2 2 0 010-4z",
  paste: "M6 4H4v13h12V4h-2M7 2.5h6v3H7z",
  selectAll:
    "M3 3h3M8.5 3h3M14 3h3v3M17 8.5v3M17 14v3h-3M11.5 17h-3M6 17H3v-3M3 11.5v-3M3 6V3M7 7h6v6H7z",
  filter: "M3 4h14l-5.5 6.5V16l-3 1.5v-7z",
  mirror: "M10 2v16M8 5L3 15h5zM12 5l5 10h-5z",
  align: "M3 3v14M6 6h10M6 14h6",
  offset: "M4 16V9a5 5 0 015-5h7M8 16v-6a2 2 0 012-2h6",
  del: "M4 6h12M8 6V4h4v2M6 6l1 11h6l1-11",
  measure: "M3 13l10-10 4 4-10 10zM6 10l1.5 1.5M8.5 7.5L10 9M11 5l1.5 1.5",
  match: "M4 16l6-6M10 10l2-6 4 4-6 2",
  array: "M3 4h4v4H3zM8 4h4v4H8zM13 4h4v4h-4zM3 12h4v4H3zM8 12h4v4H8zM13 12h4v4h-4z",
  scale: "M3 17V9h8v8zM11 9l6-6M12 3h5v5",
  trim: "M2 10h8M13 10h5M11.5 3v14",
  split: "M3 10h14M10 3l-2 7 2 7",
  pin: "M10 17v-6M6 11h8l-1.5-3V4h-5v4z",
  join: "M3 3h9v5h5v9H8v-5H3z",

  // Sketch (from the approved screens).
  box: "M4 4h12v12H4z",
  bubble: "M10 3a7 7 0 110 14 7 7 0 010-14z",
  free: "M3 15l2-10 6 3 6-4-2 12z",
  line: "M4 16L16 4",
  polyline: "M3 15l4-8 5 5 5-8",
  arc: "M3 15a8 8 0 0114 0",
  circle: "M10 3a7 7 0 110 14 7 7 0 010-14zM10 9.5v1",
  curve: "M3 15c3-10 6 0 9-6s4-4 5-5",
  ellipse: "M2 10a8 5 0 1016 0 8 5 0 10-16 0z",
  polygon: "M10 2l7 5-3 9H6L3 7z",
  freehand: "M3 14c2-4 3 2 5-2s3-6 5-3 2 4 4 1",
  text: "M5 5h10M10 5v11",
  dim: "M3 7v7M17 7v7M3 11h14M5 9l-2 2 2 2M15 9l2 2-2 2",
  refline: "M3 17L17 3M2 15l3 3M15 2l3 3",
  grid: "M3 7h14M3 13h14M7 3v14M13 3v14",
  trace: "M3 3h14v14H3zM6 14l3-6 3 3 2-4",
  underlay: "M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4",
  dxf: "M10 3v9M6 8l4 4 4-4M4 15h12",

  // Shape (from the approved screens).
  cornerMove: "M4 16V4h12M4 4l6 6M10 6v4H6",
  ltu: "M4 3v14h12v-5H9V3z",
  court: "M3 3h14v14H3zM7 7h6v6H7z",
  round: "M4 16V10a6 6 0 016-6h6",
  chamfer: "M4 16V9l5-5h7",
  curveEdge: "M3 15c4-10 10-10 14 0",
  taper: "M6 17L8 3h4l2 14z",
  setback: "M3 17v-6h5V7h4V3h5",
  push: "M4 14h12M10 13V3M7 6l3-3 3 3",
  cutAway: "M3 3h10v6H9v4H3zM9 9h8v8H9z",
  cutShape: "M3 3h14v14H3zM3 17L17 3",

  // Relate, promote, program and options (from the approved screens).
  link: "M8 12l4-4M7 9l-2 2a3 3 0 004 4l2-2M13 11l2-2a3 3 0 00-4-4l-2 2",
  group: "M3 3h6v6H3zM11 11h6v6h-6zM11 3h6v6h-6z",
  stack: "M4 15h12M4 10.5h12M4 6h12",
  alignTo: "M17 3v14M4 6h10M8 14h6",
  distribute: "M3 3v14M17 3v14M7 7h2v6H7zM11 7h2v6h-2z",
  adjacency: "M3 8h4v4H3zM13 3h4v4h-4zM13 13h4v4h-4zM7 10h3M10 5v10M10 5h3M10 15h3",
  lock: "M5 9h10v8H5zM7 9V6a3 3 0 016 0v3",
  block: "M4 7l6-4 6 4v9l-6 2-6-2zM4 7l6 3 6-3M10 10v8",
  zone: "M3 3h14v14H3zM3 10h14",
  level: "M2 4v14M5 16h12M5 11h12M5 6h12",
  room: "M3 3h14v14H3zM10 3v8M10 14v3",
  core: "M3 3h14v14H3zM7 7h6v6H7zM7 7l6 6",
  walls: "M3 3h14v14H3zM5.5 5.5h9v9h-9z",
  slab: "M2 12l8-4 8 4-8 4zM2 12v2l8 4 8-4v-2",
  roof: "M2 11l8-6 8 6M4 10v7h12v-7",
  facade: "M3 3h14v14H3zM8 3v14M13 3v14M3 9h14",
  stair: "M3 17h4v-4h4V9h4V5h2",
  areas: "M4 5h12M4 10h8M4 15h10",
  roomList: "M3 4h14M3 8h14M3 12h14M3 16h9",
  targets: "M10 3a7 7 0 110 14 7 7 0 010-14zM10 7a3 3 0 110 6 3 3 0 010-6z",
  matrix: "M3 3h14v14H3zM3 8h14M3 13h14M8 3v14M13 3v14",
  newOption: "M6 3v14M6 9c4 0 8-2 8-6",
  compare: "M3 4h6v12H3zM11 4h6v12h-6z",
  primary: "M4 10l4 4 8-8",
  versions: "M10 3a7 7 0 110 14 7 7 0 010-14zM10 6v4l3 2",

  // File.
  newFile: "M5 2.5h6.5L15 6v11.5H5zM11.5 2.5V6H15M10 9v6M7 12h6",
  open: "M2.5 5.5h5l1.5 2h8.5v9h-15z",
  recent: "M10 3a7 7 0 110 14 7 7 0 010-14zM10 6v4l3 2",
  template: "M3 3h14v14H3zM3 7h14M8 7v10",
  closeProject: "M3 3h14v14H3zM7 7l6 6M13 7l-6 6",
  importFile: "M10 3v9M6 8l4 4 4-4M4 15h12",
  exportFile: "M10 12V3M6 7l4-4 4 4M4 15h12",
  report: "M5 2.5h10v15H5zM8 6h4M8 9h4M8 12h2",
  print: "M5 7V3h10v4M5 14H3V7h14v7h-2M5 11h10v6H5z",
  globe:
    "M10 2.5a7.5 7.5 0 110 15 7.5 7.5 0 010-15zM2.5 10h15M10 2.5c2.5 2.5 2.5 12.5 0 15M10 2.5c-2.5 2.5-2.5 12.5 0 15",
  team: "M7 9a3 3 0 110-6 3 3 0 010 6zM2 17a5 5 0 0110 0M14 9a2.5 2.5 0 100-5M13.5 12a4.5 4.5 0 014.5 5",

  // Site.
  dropPin:
    "M10 18s-5.5-5.5-5.5-9.5a5.5 5.5 0 0111 0C15.5 12.5 10 18 10 18zM10 6.5a2 2 0 110 4 2 2 0 010-4z",
  coordinates: "M10 2v4M10 14v4M2 10h4M14 10h4M10 6a4 4 0 110 8 4 4 0 010-8z",
  north: "M10 2l4 14-4-3-4 3z",
  sides: "M3 16l2-11 10 2 2 9zM5 5l2 2M3 16l2.5-1",
  bearings: "M10 2.5a7.5 7.5 0 110 15 7.5 7.5 0 010-15zM10 10l4-6M10 2.5v2",
  edges: "M3 17h14M3 13h14M3 3h14v6H3z",
  ruleSheet: "M5 2.5h10v15H5zM8 7l1.5 1.5L12.5 5.5M8 12h4",
  envelope: "M3 17h14M4 17V8l6-5 6 5v9M7 17v-5h6v5",
  context: "M2 17h16M3 17V8h4v9M8 17V4h5v13M14 17v-6h3v6",
  terrain: "M2 15c3-4 5-6 8-6s5 2 8 6M5 11c2-2 3-3 5-3M2 18h16",
  pads: "M2 16h16M4 16v-3h5v3M11 16v-5h5v5",
  sun: "M10 6.5a3.5 3.5 0 110 7 3.5 3.5 0 010-7zM10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4",
  wind: "M2 8h10a2.5 2.5 0 10-2.5-2.5M2 12h13a2.5 2.5 0 11-2.5 2.5",

  // Architecture.
  wall: "M2 6h16v8H2zM2 10h16",
  door: "M5 17V3h10v14M3 17h14M12 10v1",
  window: "M4 4h12v12H4zM10 4v12M4 10h12",
  opening: "M3 4h14v12H3zM7 8h6v8H7z",
  floor: "M2 12l8-4 8 4-8 4z",
  ceiling: "M2 7l8 4 8-4-8-4zM2 7v2M18 7v2",
  ramp: "M2 16h16L2 9z",
  railing: "M2 7h16M2 16h16M4 7v9M8 7v9M12 7v9M16 7v9",
  lift: "M4 2.5h12v15H4zM8 7l2-2 2 2M8 13l2 2 2-2",

  // Structure.
  column: "M7 2.5h6M7 17.5h6M8.5 2.5v15M11.5 2.5v15",
  beam: "M2 7h16M2 13h16M2 7v6M18 7v6",
  foundation: "M6 3v8M14 3v8M2 11h16v4H2z",
  rebar: "M3 6h14M3 10h14M3 14h14M6 4v12M14 4v12",
  connection: "M3 10h14M10 3v14M7 7h6v6H7z",
  analytical: "M3 16L10 4l7 12zM3 16h14M10 4v12",
  exportAnalysis: "M3 3h8v8H3zM10 10l7 7M13 17h4v-4",

  // Services.
  duct: "M2 7h11l5 5v3H2zM13 7v8",
  fitting: "M3 5h6v6h6v6H9v-6H3z",
  airTerminal: "M3 4h14v12H3zM6 8h8M6 12h8",
  equipment: "M3 6h14v9H3zM7 6V3h6v3M10 9a1.8 1.8 0 110 3.6A1.8 1.8 0 0110 9z",
  systems:
    "M5 4a2 2 0 110 4 2 2 0 010-4zM15 4a2 2 0 110 4 2 2 0 010-4zM10 12a2 2 0 110 4 2 2 0 010-4zM6.5 7.5l2.5 4.5M13.5 7.5L11 12M7 6h6",
  power: "M11 2L5 11h5l-1 7 6-9h-5z",
  tray: "M2 8h16v4H2zM5 8v4M9 8v4M13 8v4",
  lighting: "M7 13a5 5 0 116 0v2H7zM8 18h4",
  outlet: "M4 4h12v12H4zM8 8v2M12 8v2M8 13h4",
  data: "M3 5h14v7H3zM7 15h6M10 12v3M6 8h1M9 8h1",
  security: "M10 2.5l6 2.5v4.5c0 4-3 7-6 8-3-1-6-4-6-8V5z",
  earthing: "M10 3v8M4 11h12M6.5 14h7M9 17h2",
  solar: "M3 15l3-9h11l-3 9zM8 6l-2 9M13 6l-2 9M4.5 10.5h11",
  water: "M10 2.5S4.5 9 4.5 12.5a5.5 5.5 0 0011 0C15.5 9 10 2.5 10 2.5z",
  drainage: "M2 6h16M4 6v5a6 6 0 0012 0V6",
  rainwater: "M4 9a6 6 0 0112 0zM10 9v7a2 2 0 01-4 0",
  fixture: "M3 8h14v3a7 7 0 01-14 0zM7 8V5h6v3",
  tank: "M4 4h12v13H4zM4 8h12",
  gas: "M10 2.5c3 3 5 5.5 5 9a5 5 0 01-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-7.5z",
  sprinkler: "M10 3v6M6 9h8M7 12l-2 4M10 12v5M13 12l2 4",
  detection: "M3 6a7 7 0 0114 0zM10 6v3M6 13a5 5 0 008 0M4 16a8 8 0 0012 0",
  escape: "M11 3a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM6 10l3-3 2 3 3 1M9 7l-1 6-3 4M8 13l3 2v3",

  // Annotate.
  tag: "M3 3h7l7 7-7 7-7-7zM7 6.5a.5.5 0 110 1",
  markup: "M3 17l3-1 10-10-2-2L4 14zM12 6l2 2",
  sheets: "M4 2.5h12v15H4zM4 13h12M10 13v4.5",
  revisions: "M3 10a7 7 0 1112.5 4.3M3 15V10h5",

  // Analyze.
  ruleCheck: "M4 10l4 4 8-8",
  cost: "M6 4h8M6 8h8M9 4c3 0 3 4 0 4H6l6 8",
  quantities: "M3 3h14v14H3zM3 8h14M8 8v9",
  clash: "M3 3h9v9H3zM8 8h9v9H8z",
  programme: "M3 4h8M6 8h9M5 12h7M9 16h8",

  // Render and View.
  camera: "M2.5 6h15v10h-15zM7 6l1.5-2.5h3L13 6M10 8.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5z",
  materials: "M10 2.5a7.5 7.5 0 110 15 7.5 7.5 0 010-15zM2.5 10h15M10 2.5v15",
  styles: "M3 17l7-14 7 14z",
  gallery: "M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM11 11h6v6h-6z",
  film: "M3 4h14v12H3zM6 4v12M14 4v12M3 8h3M3 12h3M14 8h3M14 12h3",
  planView: "M3 3h14v14H3zM3 10h7v7M10 3v4",
  view3d: "M10 2.5l7 4v7l-7 4-7-4v-7zM3 6.5l7 4 7-4M10 10.5v7",
  elevation: "M2 17h16M4 17V8h12v9M4 8l6-5 6 5M8 17v-5h4v5",
  section: "M3 3h14v14H3zM10 1v18M8 3h4M8 17h4",
  schedules: "M3 4h14M3 8h14M3 12h14M3 16h14M8 4v12",
  shaded: "M10 2.5l7 4v7l-7 4-7-4v-7z",
  wireframe: "M10 2.5l7 4v7l-7 4-7-4v-7zM3 6.5l7 4 7-4M10 10.5v7M3 13.5l7-3 7 3",
  screenOpen: "M2.5 3.5h15v13h-15zM6 3.5v13M14 3.5v13",
  screenCollapsed: "M2.5 3.5h15v13h-15zM2.5 6.5h15",
  viewOnly: "M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4",

  // Manage.
  info: "M10 2.5a7.5 7.5 0 110 15 7.5 7.5 0 010-15zM10 9v5M10 6v.8",
  location: "M10 18s-5.5-5.5-5.5-9.5a5.5 5.5 0 0111 0C15.5 12.5 10 18 10 18z",
  gates: "M3 17V5l7-2 7 2v12M3 10h14M10 3v14",
  agent: "M5 7h10v9H5zM10 7V4M8 11h.5M11.5 11h.5M3 10v3M17 10v3",

  // The new screen (B0.24, prototype C2).
  check: "M4 10.5l4 4 8-9",
  warn: "M10 3l7.8 13.5H2.2zM10 8v4M10 13.9v.7",
  stop: "M5.5 5.5h9v9h-9z",
  back: "M12.5 4.5L7 10l5.5 5.5M7 10h10",
  eyeOff: "M1.9 10S5 4.4 10 4.4 18.1 10 18.1 10 15 15.6 10 15.6 1.9 10 1.9 10zM4 16.5L16 3.5",
  snap: "M5 3v7a5 5 0 0010 0V3M5 6h3.5M12 6h3M8.5 3v7a1.5 1.5 0 003 0V3M5 3h3.5M11.5 3H15",
  busy: "M10 3.3a6.7 6.7 0 106.7 6.7",
  library: "M4 3v14M7.5 3v14M11 3.5l4.5 13M3 17h14",
  more: "M4 10h.1M10 10h.1M16 10h.1",
  unverified:
    "M10 2.5a7.5 7.5 0 110 15 7.5 7.5 0 010-15zM7.7 7.7a2.4 2.4 0 113.8 1.9c-1 .5-1.5 1.1-1.5 2M10 14.1v.7",
} as const;

/** The signs that only the new screen uses (B0.24): the present screen's gallery leaves them out. */
export const NEW_SIGNS: readonly string[] = [
  "enlarge",
  "check",
  "warn",
  "stop",
  "back",
  "eyeOff",
  "snap",
  "busy",
  "library",
  "more",
  "unverified",
  "voice",
  "earlier",
];

/** The name of an icon of our set. */
export type IconName = keyof typeof ICONS;
