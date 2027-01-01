// Study only: the inventory tables, from the application's own register of controls plus the controls found on screen that are not in it.
import { controls, laterOf } from "file:///C:/Users/arpra/claude-api-apps/apps/Arcazar_BIM_App/apps/web/src/shell/commands.ts";
const F = { C: "Constantly", S: "Each session", R: "Rarely" }, W = { I: "Icon is enough", W: "Needs words", B: "Icon with a word" };
// name after the last dot(s) -> [how often, reason, words, key, the same thing also at]
const J = {
"top-bar.top-bar.project-switcher": ["S","change project","W","","File: New, Open and Recent open this same menu"],
"top-bar.top-bar.save-state": ["C","glance only: is my work safe","B","",""],
"top-bar.top-bar.undo": ["C","every correction","I","Ctrl+Z",""], "top-bar.top-bar.redo": ["C","after an undo","I","Ctrl+Y or Ctrl+Shift+Z",""],
"top-bar.top-bar.theme": ["R","set once","I","","Settings, Appearance"], "top-bar.top-bar.help": ["R","shows three keys only","I","",""],
"top-bar.top-bar.account": ["R","settings, sign out","I","",""], "top-bar.top-bar.issues": ["S","see what the audit found","B","","Analyze; tab beside Rules"],
"top-bar.top-bar.arcazar-ai": ["C","ask the team","I","","View, Panels; panel buttons"],
"file.project.new-project": ["R","once a project","W","","Projects page"], "file.project.open-project": ["S","change project","W","","Project switcher"],
"file.project.recent-projects": ["S","change project","W","","Project switcher"], "file.project.project-settings": ["R","name and units","W","","Manage, Project information"],
"file.project.close-project": ["S","leave","W","","Project switcher, All projects"], "file.import.dxf-plot": ["R","once a plot","W","","Site, Plot"],
"file.export.feasibility-report": ["S","the thing handed to a client","W","","Analyze; View, Panels; panel buttons"],
"home.select.select": ["C","the resting tool","I","","Concept, Edit"], "home.modify.move": ["C","dragging does it without the tool","I","Arrow keys nudge","Concept, Edit"],
"home.modify.rotate": ["C","the round handle does it too","I","Arrow keys on the handle, 15 degrees","Concept, Edit"], "home.modify.stretch": ["C","the side handles do it too","I","Arrow keys on a handle",""],
"home.modify.delete": ["C","every correction","I","Delete","Concept, Edit"], "home.measure.measure": ["S","check a distance","I","","Concept, Edit"],
"site.location.search-an-address": ["R","once a project","W","",""], "site.location.coordinates": ["R","once a project","W","",""],
"site.location.drop-pin": ["R","once a project","B","","Manage, Location"], "site.location.north": ["R","once a project","B","",""],
"site.plot.trace-on-the-map": ["R","one of five ways to enter a plot","W","Enter closes, Backspace takes back, Esc twice leaves",""], "site.plot.sides-and-angles": ["R","one of five ways","W","",""],
"site.plot.bearings-and-distances": ["R","one of five ways","W","",""], "site.plot.import-a-dxf-plot": ["R","one of five ways","W","","File, Import"], "site.plot.move-plot": ["R","a correction","W","",""],
"site.edges.edge-roles-and-road-widths": ["R","once a plot, and the rules wait for it","W","","Inside the Rules panel"], "site.rules.rule-sheet": ["S","which bye-law","W","","Analyze, Rule check; View, Panels; panel buttons"],
"site.rules.envelope": ["S","show or hide the buildable outline","B","","Layers, Envelope"], "site.rules.bye-law-database": ["R","read or add a bye-law","W","","Rules panel; Projects page"],
"concept.edit.select": ["C","the resting tool","I","","Home, Select"], "concept.edit.move": ["C","as in Home","I","Arrow keys nudge","Home, Modify"], "concept.edit.rotate": ["C","as in Home","I","Arrow keys on the handle","Home, Modify"],
"concept.edit.delete": ["C","as in Home","I","Delete","Home, Modify"], "concept.edit.measure": ["S","as in Home","I","","Home, Measure"],
"concept.sketch.box": ["C","the first mass is a box","I","",""], "concept.sketch.bubble": ["S","early thinking about areas","I","",""], "concept.sketch.free-shape": ["S","an irregular mass","I","Enter closes, Backspace takes back, Esc twice leaves",""],
"concept.sketch.import-a-dxf-drawing": ["R","bring in a drawing","W","",""], "concept.shape.move-a-corner": ["S","adjust a free shape","I","Arrow keys on a corner",""],
"concept.promote-to.block": ["S","a sketch must become an element before floors, rooms and rules count","W","",""], "concept.promote-to.room": ["S","a sketch becomes a room","W","",""],
"concept.program.area-schedule": ["S","the brief as areas","W","","Tab of Programme"], "concept.program.room-list": ["S","edit the brief","W","","Tab of Programme"], "concept.program.area-targets": ["S","drawn against asked","W","","Tab of Programme"], "concept.program.adjacency-matrix": ["R","set once, then read","W","","Tab of Programme"],
"architecture.build.rooms-and-areas": ["C","the most repeated act of planning","B","",""], "architecture.datum.grid": ["R","once an element","I","",""],
"analyze.analyze.figures": ["C","the running totals","B","","View, Panels; panel buttons"], "analyze.analyze.rule-check": ["C","is it allowed","B","","Site; View, Panels; panel buttons"], "analyze.analyze.report": ["S","make the report","W","","File; View, Panels; panel buttons"], "analyze.analyze.issues": ["S","as in the top bar","B","","Top bar"],
"view.windows.one": ["S","back from two","I","","Status bar"], "view.windows.two-side-by-side": ["S","plan beside 3D","I","","Status bar"],
"view.views.plan-of-the-ground-level": ["S","go to the plan","W","","Browser; tab in the status bar"], "view.views.3d-view": ["S","go to 3D","I","","Browser; tab in the status bar"],
"view.visual-style.shaded": ["R","seldom changed","I","","Window bar"], "view.visual-style.wireframe": ["R","seldom changed","I","","Window bar"],
"view.panels.browser": ["S","open the list of views","I","","Panel buttons; left tab"], "view.panels.layers": ["S","hide the map or the envelope","I","","Panel buttons; left tab"], "view.panels.properties": ["C","values of what is chosen","I","","Panel buttons; left tab"],
"view.panels.figures": ["C","as in Analyze","I","","Panel buttons; Analyze"], "view.panels.rules": ["C","as in Analyze","I","","Panel buttons; Site; Analyze"], "view.panels.reports": ["S","as in Analyze","I","","Panel buttons; File; Analyze"], "view.panels.arcazar-ai": ["C","as in the top bar","I","","Panel buttons; top bar"],
"view.panels.status-bar": ["R","hide the bar","W","",""], "view.panels.planned-tools": ["R","show the greyed tools","W","",""],
"view.annotations.show-annotations": ["S","names, areas and sizes on the plan","B","","Window bar; Settings"], "view.annotations.annotation-settings": ["R","choose what is written","I","","Window bar gear; Settings"],
"view.screen-state.open": ["S","bring the panels back","I","F4","Help menu"], "view.screen-state.collapsed": ["S","clear the panels","I","F4","Help menu"], "view.screen-state.view-only": ["R","show a client","I","Esc leaves","Help menu"],
"manage.manage.project-information-and-units": ["R","once a project","W","","File, Project settings"], "manage.manage.location": ["R","once a project","W","","Site, Drop pin"],
};
const P = {
"panels.project-browser": [["R","few views today","I","",""]], "panels.layers": [["S","hide the map or a group","I","","View, Panels"]],
"panels.properties": [["C","type an exact size","W","Tab, Enter",""],["S","ask for a change to what is chosen","B","","Arcazar AI box"]],
"panels.figures": [["C","the running totals","W","","Rules panel, Limits"],["C","is it within the limit","W","","Rules panel, Limits"]],
"panels.arcazar-ai": [["C","ask in plain words","W","Enter sends",""],["R","set up once","W","",""]],
"panels.command-line": [["R","what was done, by whom","B","F2",""],["R","follow up a run","W","",""]],
"settings.application": [["R","set once","W","","Theme menu"],["R","set once","W","","Manage"],["R","sign out","W","","Account menu"],["R","set once","W","",""]],
"settings.arcazar-ai": [["R","set once","W","",""],["R","read the limits","W","",""]] };
// planned: per group, how often it will be needed and words or icon
const L = { "Top bar.Top bar":["S","B"],"File.project":["R","W"],"File.versions":["R","W"],"File.import":["R","W"],"File.export":["R","W"],"File.share":["R","W"],"Home.Clipboard":["C","I"],"Home.Select":["S","I"],"Home.Modify":["C","I"],"Site.Context":["R","W"],"Site.Terrain":["R","W"],"Site.Climate":["R","I"],
"Concept.Edit":["C","I"],"Concept.Sketch":["S","I"],"Concept.Shape":["S","I"],"Concept.Relate":["S","B"],"Concept.Promote to":["S","B"],"Concept.Options":["S","W"],"Architecture.Build":["C","B"],"Architecture.Circulation":["S","B"],"Architecture.Datum":["R","B"],"Structure.Structure":["S","B"],"Annotate.Annotate":["S","B"],"Analyze.Analyze":["R","W"],"Render.Render":["R","B"],
"View.Windows":["R","I"],"View.Views":["S","W"],"Manage.Manage":["R","W"],"Mechanical.Mechanical":["S","B"],"Electrical.Electrical":["S","B"],"Plumbing and Fire.Plumbing and Fire":["S","B"],"Panels.Layers":["R","W"],"Panels.Properties":["S","W"],"Panels.Arcazar AI":["S","B"],"Panels.Command line":["R","B"],"Settings.Application":["R","W"],"Settings.Arcazar AI":["R","W"],"Settings.Office":["R","W"] };
const place = (c) => c.tab === "Top bar" ? "Top bar" : c.tab === "Panels" ? `Panel: ${c.group}` : c.tab === "Settings" ? `Settings page: ${c.group}` : c.tab === "File" ? `File menu, ${c.group}` : `Ribbon: ${c.tab}, ${c.group}${c.shown ? "" : " (in the group's pop-up)"}`;
const used = {}; const missing = []; const rows = [], later = [];
for (const c of controls) { const g = c.id.split(".").slice(0, 2).join("."); const l = laterOf(c);
  if (l) { const d = L[`${c.tab}.${c.group}`]; if (!d) missing.push(c.id); else later.push({ c, l, d }); continue; }
  const j = J[c.id] ?? P[g]?.[(used[g] = (used[g] ?? -1) + 1)]; if (!j) { missing.push(c.id); continue; } rows.push({ c, j }); }
if (missing.length) throw new Error("no judgement for " + missing.join(", "));
// On screen, not in the register. [name, where, key, how often, reason, words]
export const U = `
Panel buttons (seven: Browser, Layers, Properties, Figures, Rules, Reports, Arcazar AI)|Right end of the tab row||C|open what one needs|I
Corner arrow of each ribbon group, opening all its tools|Ribbon||R|only two tools are hidden behind it today|I
Minimise a panel|Panel header||S|clear a little room|I
Close a panel|Panel header||S|clear room|I
Resize a panel by its corner (200 to 560 wide, 120 to 720 high)|Panel corner|Arrow keys|R|sized once|I
Browser, Layers and Properties as tabs of one panel|Left panel||C|move between them|B
Rules, Reports and Issues as tabs of one panel|Right panel||S|move between them|W
Limits on or off in Figures|Figures header||R|stays on|I
View tab: go to a view|Status bar||C|plan, 3D, Programme|W
View tab: close it|Status bar||R|few views|I
Open a view (Plan, 3D, Programme)|Status bar||R|few views|I
Command line on or off|Status bar|F2|R|a record, not a daily tool|I
Discard the unfinished drawing|Status bar|Esc twice|S|a wrong start|W
Clear the queue (the tool waiting for the unfinished drawing)|Status bar||R|two tools at once|W
Readings: level, snap, units|Status bar||S|glance only|W
Scale reading|Window bar||S|glance only|W
Level reading|Window bar||S|the same as in the status bar|W
Shaded or Wireframe|Window bar||R|seldom changed|B
Fit the project in the window|Window bar||C|after every zoom|I
Snap on or off|Window bar||S|free placing now and then|I
Annotations on or off|Window bar||S|read names and sizes|B
Annotation settings (eight ticks, three text sizes)|Window bar gear||R|chosen once|I
All levels reading|3D window bar||R|glance only|W
Pan the plan|Canvas|Arrow keys, drag|C|every minute|I
Zoom|Canvas, buttons + and -|+ and -, wheel|C|every minute|I
View cube: six faces and South-east|3D window|Arrow keys, Enter|S|look from a side|I
Orbit or Pan|3D window|Arrows; Shift with arrows pans|C|turning the model|I
Site reading: pin, plot area, how it was entered|Top right of the canvas||R|known after the first day|W
North arrow|Top right of the canvas||S|glance only|I
Map credits|Bottom right of the canvas||R|must be shown by licence|W
Choose an object by clicking it|Canvas||C|every minute|I
Drag an object, its handles, its corners or its round handle|Canvas|Arrow keys|C|the main way to design|I
Clear the choice|Canvas|Esc|C|every minute|I
Take back the last corner while drawing|Canvas|Backspace|S|a wrong corner|I
Box options: width, depth, floor height|Bar at the top of the canvas|Tab|C|exact sizes|W
Bubble option: area|Bar at the top of the canvas|Tab|S|exact area|W
Room options: rectangle or outline, level, room type|Bar at the top of the canvas|Tab|C|each room|W
Grid options: bays across, bays along|Bar at the top of the canvas|Tab|R|once an element|W
Grid and room handles with labels|Canvas|Arrow keys|C|adjust bays and rooms|I
Edge number buttons, and "Which edge faces the road?"|Canvas, with Rules open||R|once a plot|W
Bye-law: choose the authority and building use, then Apply these bye-laws|Rules panel||R|once a project|W
Bye-law: change authority or use, keep the one in force|Rules panel||R|seldom|W
Bye-law: look at an update and approve or keep|Rules panel||R|when a new version comes|W
Bye-law: use a sheet of your own|Rules panel||R|a place not in the database|W
Bye-law: research a place by the AI|Rules panel||R|a place not in the database|W
Not checked by this sheet; Where the bye-law disagrees with itself|Rules panel, two folds||R|read before relying on it|W
Limits with bars: coverage, built-up area, height|Rules panel||C|is it allowed|W
Role of each edge (front, side, rear) and its road width|Rules panel||R|once a plot|W
Use these roles (roles the application proposes)|Rules panel||R|once a plot|W
Site facts: area class, circle rate|Rules panel||R|once a plot|W
Rules for this plot, each with its clause|Rules panel||S|check a value|W
Values: confirm as read in the source, or correct|Rules panel||R|once a value, 64 values|W
Issues: Look now|Issues tab||S|before handing in|W
Issues: Fix and report|Issues tab||S|an open issue|W
Issues: Keep or Refuse a repair|Issues tab||S|after a repair|W
Issues: Dismiss with a reason; Open again|Issues tab||R|a false alarm|W
Issues: Show the element|Issues tab||S|find it on the plan|B
Issues: Open the design as it was before; What happened|Issues tab||R|look back|W
Ready to submit: Broken, Missing, Not checked|Issues tab||S|before handing in|W
Repairs, the list|Issues tab||R|look back|W
Reports: Make report|Reports tab||S|the hand-over|W
Reports: PDF, Spreadsheet|Reports tab||S|the hand-over|W
Planning checks panel (opens by itself when rooms exist)|Left||S|faults in the layout|W
AI: Massing options (number of elements, floors)|Arcazar AI, Work||S|start a design|W
AI: Programme from a brief|Arcazar AI, Work||R|once a project|W
AI: Broken rules|Arcazar AI, Work||S|explain and try one fix|W
AI: Report|Arcazar AI, Work||S|have the report made|W
AI: Stop a run|Arcazar AI, Work||R|a wrong request|B
AI: Compare side by side; Show on the plan|Arcazar AI, Work||S|choose an option|W
AI: Keep this; Keep it all the same; Discard all|Arcazar AI, Work||S|the person decides|W
AI: Go back to the earlier option|Arcazar AI, Work||R|a change of mind|W
AI: Ask for something else; Earlier work|Arcazar AI, Work||S|next request|W
AI team: the eight agents; Add, Change, Switch an agent|Arcazar AI, Team||R|set up|W
Connect an assistant: address, token shown once, Copy, End|Arcazar AI, Team||R|set up once|W
AI log of each agent|Arcazar AI, Log||R|look back|W
Command line filter: Everyone, People, Agents; Exact form|Command line||R|look back|W
Properties and Elements as two tabs|Properties||S|one object or all|W
Elements table: Needs input, edit, confirm|Properties, Elements||S|fill many values|W
Questions about an element; level reached; target|Properties||S|answers the core needs|W
Programme: use a template or start empty|Programme, Area schedule||R|once a project|W
Programme: circulation share and totals|Programme, Area schedule||S|the brief as areas|W
Room list: add, remove, details (department, storey, tag, notes, clear height)|Programme, Room list||S|edit the brief|W
Room list: import a list (paste or file, match the columns)|Programme, Room list||R|once a project|W
Room list: Save as Excel, Save as CSV|Programme, Room list||R|send it on|W
Area targets: Rooms, Departments, Storeys; five filters; tolerance|Programme, Area targets||S|drawn against asked|W
Adjacency matrix: A, N, X, F or none for each pair|Programme, Adjacency||R|set once|W
Show, hide, Solo, Set, All|Layers||S|clear the plan|I
Search and open a view|Browser||R|two or three views today|I
Site tool forms: Apply, Add a side, Remove the last side|Left, Site panel||R|once a plot|W
Density: Compact or Comfortable; Reduce motion|Settings||R|set once|W
Bye-law database: state, building use, all values, add a newer version|Own page||R|read or add|W
Projects page: list, new project with units, Bye-laws, Sign out|Own page||S|start of the day|W
Sign in|Own page||S|start of the day|W
Page for a project that cannot open|Own page||R|a fault|W`.trim().split("\n").map((l) => l.split("|"));
for (const u of U) if (u.length !== 6) throw new Error("bad row: " + u);
const dup = rows.filter((r) => r.j[4]).length;
export const counts = { registered: controls.length, works: rows.length, planned: later.length, extra: U.length, dup };
let t = "";
t += "\n### 1a. Controls that work today and are in the application's register (" + rows.length + ")\n\n| Control | Where now | Key | How often, and why | Words or icon | Also found at |\n|---|---|---|---|---|---|\n";
for (const { c, j } of rows) t += `| ${c.label} | ${place(c)} | ${j[3] || "none"} | ${F[j[0]]}: ${j[1]} | ${W[j[2]]} | ${j[4] || ""} |\n`;
t += "\n### 1b. Controls that work today and are on the screen but not in the register (" + U.length + " rows)\n\n| Control | Where now | Key | How often, and why | Words or icon |\n|---|---|---|---|---|\n";
for (const u of U) t += `| ${u[0]} | ${u[1]} | ${u[2] || "none"} | ${F[u[3]]}: ${u[4]} | ${W[u[5]]} |\n`;
t += "\n### 1c. Planned tools (" + later.length + "): greyed, and hidden until \"Show planned tools\" is on\n\nNone has a key of its own or does anything yet. The phase is when it is planned to arrive. How often is an estimate for its whole group.\n\n| Tool | Where it will be | Phase | How often | Words or icon |\n|---|---|---|---|---|\n";
for (const { c, l, d } of later) t += `| ${c.label} | ${place(c)} | ${l} | ${F[d[0]]} | ${W[d[1]]} |\n`;
export const text = t; console.log(counts, "constant", rows.filter((r) => r.j[0] === "C").length, "session", rows.filter((r) => r.j[0] === "S").length, "rare", rows.filter((r) => r.j[0] === "R").length);
