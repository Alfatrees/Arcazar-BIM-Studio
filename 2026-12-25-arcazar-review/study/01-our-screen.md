# The present screen of Arcazar BIM Studio

Study for the three prototypes (B0.24, step 1). Made on 2026-12-25 by walking the running application on a throwaway test server, at 1440x900, 1280x800 and 1024x768. 78 states were photographed at each size, in `screenshots/current/` (the name says the state, the width and the theme). Nothing in the repository was changed.

How to read it: figures on the plot, the rooms and the rules are the core's own answers. "How often" and "words or icon" are this study's judgement, not a measurement. The agents' answers come from the application's scripted test model: the figures and rule checks in them are real, the sentences are fixed.

## In short

- The register holds 280 controls: 95 work today, 185 are planned. A further 94 rows on the screen are not in the register. Many of the 95 are the same thing twice or more: they come to about 73 different things.
- With the ordinary panels open, about 58.8% of a 1440x900 screen is left for the drawing, and the plot itself fills under 3% of the screen, because the plan opens too far out.
- With every panel open it is 35.3%, and 251 controls are on screen at once.

## 1. Inventory

### 1a. Controls that work today and are in the application's register (95)

| Control | Where now | Key | How often, and why | Words or icon | Also found at |
|---|---|---|---|---|---|
| Project switcher | Top bar | none | Each session: change project | Needs words | File: New, Open and Recent open this same menu |
| Save state | Top bar | none | Constantly: glance only: is my work safe | Icon with a word |  |
| Undo | Top bar | Ctrl+Z | Constantly: every correction | Icon is enough |  |
| Redo | Top bar | Ctrl+Y or Ctrl+Shift+Z | Constantly: after an undo | Icon is enough |  |
| Theme | Top bar | none | Rarely: set once | Icon is enough | Settings, Appearance |
| Help | Top bar | none | Rarely: shows three keys only | Icon is enough |  |
| Account and settings | Top bar | none | Rarely: settings, sign out | Icon is enough |  |
| Issues | Top bar | none | Each session: see what the audit found | Icon with a word | Analyze; tab beside Rules |
| Arcazar AI | Top bar | none | Constantly: ask the team | Icon is enough | View, Panels; panel buttons |
| New project | File menu, project | none | Rarely: once a project | Needs words | Projects page |
| Open project | File menu, project | none | Each session: change project | Needs words | Project switcher |
| Recent projects | File menu, project | none | Each session: change project | Needs words | Project switcher |
| Project settings | File menu, project | none | Rarely: name and units | Needs words | Manage, Project information |
| Close project | File menu, project | none | Each session: leave | Needs words | Project switcher, All projects |
| Import a DXF plot | File menu, import | none | Rarely: once a plot | Needs words | Site, Plot |
| Feasibility report | File menu, export | none | Each session: the thing handed to a client | Needs words | Analyze; View, Panels; panel buttons |
| Select | Ribbon: Home, Select | none | Constantly: the resting tool | Icon is enough | Concept, Edit |
| Move | Ribbon: Home, Modify | Arrow keys nudge | Constantly: dragging does it without the tool | Icon is enough | Concept, Edit |
| Rotate | Ribbon: Home, Modify | Arrow keys on the handle, 15 degrees | Constantly: the round handle does it too | Icon is enough | Concept, Edit |
| Stretch | Ribbon: Home, Modify | Arrow keys on a handle | Constantly: the side handles do it too | Icon is enough |  |
| Delete | Ribbon: Home, Modify | Delete | Constantly: every correction | Icon is enough | Concept, Edit |
| Measure | Ribbon: Home, Measure | none | Each session: check a distance | Icon is enough | Concept, Edit |
| Search an address | Ribbon: Site, Location | none | Rarely: once a project | Needs words |  |
| Coordinates | Ribbon: Site, Location | none | Rarely: once a project | Needs words |  |
| Drop pin | Ribbon: Site, Location | none | Rarely: once a project | Icon with a word | Manage, Location |
| North | Ribbon: Site, Location | none | Rarely: once a project | Icon with a word |  |
| Trace on the map | Ribbon: Site, Plot | Enter closes, Backspace takes back, Esc twice leaves | Rarely: one of five ways to enter a plot | Needs words |  |
| Sides and angles | Ribbon: Site, Plot | none | Rarely: one of five ways | Needs words |  |
| Bearings and distances | Ribbon: Site, Plot | none | Rarely: one of five ways | Needs words |  |
| Import a DXF plot | Ribbon: Site, Plot | none | Rarely: one of five ways | Needs words | File, Import |
| Move plot | Ribbon: Site, Plot | none | Rarely: a correction | Needs words |  |
| Edge roles and road widths | Ribbon: Site, Edges | none | Rarely: once a plot, and the rules wait for it | Needs words | Inside the Rules panel |
| Rule sheet | Ribbon: Site, Rules | none | Each session: which bye-law | Needs words | Analyze, Rule check; View, Panels; panel buttons |
| Envelope | Ribbon: Site, Rules | none | Each session: show or hide the buildable outline | Icon with a word | Layers, Envelope |
| Bye-law database | Ribbon: Site, Rules | none | Rarely: read or add a bye-law | Needs words | Rules panel; Projects page |
| Select | Ribbon: Concept, Edit | none | Constantly: the resting tool | Icon is enough | Home, Select |
| Move | Ribbon: Concept, Edit | Arrow keys nudge | Constantly: as in Home | Icon is enough | Home, Modify |
| Rotate | Ribbon: Concept, Edit | Arrow keys on the handle | Constantly: as in Home | Icon is enough | Home, Modify |
| Delete | Ribbon: Concept, Edit | Delete | Constantly: as in Home | Icon is enough | Home, Modify |
| Measure | Ribbon: Concept, Edit | none | Each session: as in Home | Icon is enough | Home, Measure |
| Box | Ribbon: Concept, Sketch | none | Constantly: the first mass is a box | Icon is enough |  |
| Bubble | Ribbon: Concept, Sketch | none | Each session: early thinking about areas | Icon is enough |  |
| Free shape | Ribbon: Concept, Sketch | Enter closes, Backspace takes back, Esc twice leaves | Each session: an irregular mass | Icon is enough |  |
| Import a DXF drawing | Ribbon: Concept, Sketch | none | Rarely: bring in a drawing | Needs words |  |
| Move a corner | Ribbon: Concept, Shape | Arrow keys on a corner | Each session: adjust a free shape | Icon is enough |  |
| Element | Ribbon: Concept, Promote to | none | Each session: a sketch must become an element before floors, rooms and rules count | Needs words |  |
| Room | Ribbon: Concept, Promote to | none | Each session: a sketch becomes a room | Needs words |  |
| Area schedule | Ribbon: Concept, Program | none | Each session: the brief as areas | Needs words | Tab of Programme |
| Room list | Ribbon: Concept, Program | none | Each session: edit the brief | Needs words | Tab of Programme |
| Area targets | Ribbon: Concept, Program (in the group's pop-up) | none | Each session: drawn against asked | Needs words | Tab of Programme |
| Adjacency matrix | Ribbon: Concept, Program (in the group's pop-up) | none | Rarely: set once, then read | Needs words | Tab of Programme |
| Rooms and areas | Ribbon: Architecture, Build | none | Constantly: the most repeated act of planning | Icon with a word |  |
| Grid | Ribbon: Architecture, Datum | none | Rarely: once an element | Icon is enough |  |
| Figures | Ribbon: Analyze, Analyze | none | Constantly: the running totals | Icon with a word | View, Panels; panel buttons |
| Rule check | Ribbon: Analyze, Analyze | none | Constantly: is it allowed | Icon with a word | Site; View, Panels; panel buttons |
| Report | Ribbon: Analyze, Analyze | none | Each session: make the report | Needs words | File; View, Panels; panel buttons |
| Issues | Ribbon: Analyze, Analyze | none | Each session: as in the top bar | Icon with a word | Top bar |
| One window | Ribbon: View, Windows | none | Each session: back from two | Icon is enough | Status bar |
| Two side by side | Ribbon: View, Windows | none | Each session: plan beside 3D | Icon is enough | Status bar |
| Plan of the ground level | Ribbon: View, Views | none | Each session: go to the plan | Needs words | Browser; tab in the status bar |
| 3D view | Ribbon: View, Views | none | Each session: go to 3D | Icon is enough | Browser; tab in the status bar |
| Shaded | Ribbon: View, Visual style | none | Rarely: seldom changed | Icon is enough | Window bar |
| Wireframe | Ribbon: View, Visual style | none | Rarely: seldom changed | Icon is enough | Window bar |
| Project browser | Ribbon: View, Panels | none | Each session: open the list of views | Icon is enough | Panel buttons; left tab |
| Layers | Ribbon: View, Panels | none | Each session: hide the map or the envelope | Icon is enough | Panel buttons; left tab |
| Properties | Ribbon: View, Panels | none | Constantly: values of what is chosen | Icon is enough | Panel buttons; left tab |
| Figures | Ribbon: View, Panels | none | Constantly: as in Analyze | Icon is enough | Panel buttons; Analyze |
| Rules | Ribbon: View, Panels | none | Constantly: as in Analyze | Icon is enough | Panel buttons; Site; Analyze |
| Reports | Ribbon: View, Panels | none | Each session: as in Analyze | Icon is enough | Panel buttons; File; Analyze |
| Arcazar AI | Ribbon: View, Panels | none | Constantly: as in the top bar | Icon is enough | Panel buttons; top bar |
| Status bar | Ribbon: View, Panels | none | Rarely: hide the bar | Needs words |  |
| Show planned tools | Ribbon: View, Panels | none | Rarely: show the greyed tools | Needs words |  |
| Show annotations | Ribbon: View, Annotations | none | Each session: names, areas and sizes on the plan | Icon with a word | Window bar; Settings |
| Annotation settings | Ribbon: View, Annotations | none | Rarely: choose what is written | Icon is enough | Window bar gear; Settings |
| Open | Ribbon: View, Screen state | F4 | Each session: bring the panels back | Icon is enough | Help menu |
| Collapsed | Ribbon: View, Screen state | F4 | Each session: clear the panels | Icon is enough | Help menu |
| View only | Ribbon: View, Screen state | Esc leaves | Rarely: show a client | Icon is enough | Help menu |
| Project information and units | Ribbon: Manage, Manage | none | Rarely: once a project | Needs words | File, Project settings |
| Location | Ribbon: Manage, Manage | none | Rarely: once a project | Needs words | Site, Drop pin |
| Search views | Panel: Project browser | none | Rarely: few views today | Icon is enough |  |
| Layers | Panel: Layers | none | Each session: hide the map or a group | Icon is enough | View, Panels |
| Property values | Panel: Properties | Tab, Enter | Constantly: type an exact size | Needs words |  |
| Change with AI | Panel: Properties | none | Each session: ask for a change to what is chosen | Icon with a word | Arcazar AI box |
| Figures | Panel: Figures | none | Constantly: the running totals | Needs words | Rules panel, Limits |
| Limits from the rule sheet | Panel: Figures | none | Constantly: is it within the limit | Needs words | Rules panel, Limits |
| Ask Arcazar AI | Panel: Arcazar AI | Enter sends | Constantly: ask in plain words | Needs words |  |
| Connect an assistant | Panel: Arcazar AI | none | Rarely: set up once | Needs words |  |
| Actions | Panel: Command line | F2 | Rarely: what was done, by whom | Icon with a word |  |
| Issues of this run | Panel: Command line | none | Rarely: follow up a run | Needs words |  |
| Appearance | Settings page: Application | none | Rarely: set once | Needs words | Theme menu |
| Units and number formats | Settings page: Application | none | Rarely: set once | Needs words | Manage |
| Account | Settings page: Application | none | Rarely: sign out | Needs words | Account menu |
| Notifications | Settings page: Application | none | Rarely: set once | Needs words |  |
| Model and keys | Settings page: Arcazar AI | none | Rarely: set once | Needs words |  |
| Limits and usage | Settings page: Arcazar AI | none | Rarely: read the limits | Needs words |  |

### 1b. Controls that work today and are on the screen but not in the register (94 rows)

| Control | Where now | Key | How often, and why | Words or icon |
|---|---|---|---|---|
| Panel buttons (seven: Browser, Layers, Properties, Figures, Rules, Reports, Arcazar AI) | Right end of the tab row | none | Constantly: open what one needs | Icon is enough |
| Corner arrow of each ribbon group, opening all its tools | Ribbon | none | Rarely: only two tools are hidden behind it today | Icon is enough |
| Minimise a panel | Panel header | none | Each session: clear a little room | Icon is enough |
| Close a panel | Panel header | none | Each session: clear room | Icon is enough |
| Resize a panel by its corner (200 to 560 wide, 120 to 720 high) | Panel corner | Arrow keys | Rarely: sized once | Icon is enough |
| Browser, Layers and Properties as tabs of one panel | Left panel | none | Constantly: move between them | Icon with a word |
| Rules, Reports and Issues as tabs of one panel | Right panel | none | Each session: move between them | Needs words |
| Limits on or off in Figures | Figures header | none | Rarely: stays on | Icon is enough |
| View tab: go to a view | Status bar | none | Constantly: plan, 3D, Programme | Needs words |
| View tab: close it | Status bar | none | Rarely: few views | Icon is enough |
| Open a view (Plan, 3D, Programme) | Status bar | none | Rarely: few views | Icon is enough |
| Command line on or off | Status bar | F2 | Rarely: a record, not a daily tool | Icon is enough |
| Discard the unfinished drawing | Status bar | Esc twice | Each session: a wrong start | Needs words |
| Clear the queue (the tool waiting for the unfinished drawing) | Status bar | none | Rarely: two tools at once | Needs words |
| Readings: level, snap, units | Status bar | none | Each session: glance only | Needs words |
| Scale reading | Window bar | none | Each session: glance only | Needs words |
| Level reading | Window bar | none | Each session: the same as in the status bar | Needs words |
| Shaded or Wireframe | Window bar | none | Rarely: seldom changed | Icon with a word |
| Fit the project in the window | Window bar | none | Constantly: after every zoom | Icon is enough |
| Snap on or off | Window bar | none | Each session: free placing now and then | Icon is enough |
| Annotations on or off | Window bar | none | Each session: read names and sizes | Icon with a word |
| Annotation settings (eight ticks, three text sizes) | Window bar gear | none | Rarely: chosen once | Icon is enough |
| All levels reading | 3D window bar | none | Rarely: glance only | Needs words |
| Pan the plan | Canvas | Arrow keys, drag | Constantly: every minute | Icon is enough |
| Zoom | Canvas, buttons + and - | + and -, wheel | Constantly: every minute | Icon is enough |
| View cube: six faces and South-east | 3D window | Arrow keys, Enter | Each session: look from a side | Icon is enough |
| Orbit or Pan | 3D window | Arrows; Shift with arrows pans | Constantly: turning the model | Icon is enough |
| Site reading: pin, plot area, how it was entered | Top right of the canvas | none | Rarely: known after the first day | Needs words |
| North arrow | Top right of the canvas | none | Each session: glance only | Icon is enough |
| Map credits | Bottom right of the canvas | none | Rarely: must be shown by licence | Needs words |
| Choose an object by clicking it | Canvas | none | Constantly: every minute | Icon is enough |
| Drag an object, its handles, its corners or its round handle | Canvas | Arrow keys | Constantly: the main way to design | Icon is enough |
| Clear the choice | Canvas | Esc | Constantly: every minute | Icon is enough |
| Take back the last corner while drawing | Canvas | Backspace | Each session: a wrong corner | Icon is enough |
| Box options: width, depth, floor height | Bar at the top of the canvas | Tab | Constantly: exact sizes | Needs words |
| Bubble option: area | Bar at the top of the canvas | Tab | Each session: exact area | Needs words |
| Room options: rectangle or outline, level, room type | Bar at the top of the canvas | Tab | Constantly: each room | Needs words |
| Grid options: bays across, bays along | Bar at the top of the canvas | Tab | Rarely: once an element | Needs words |
| Grid and room handles with labels | Canvas | Arrow keys | Constantly: adjust bays and rooms | Icon is enough |
| Edge number buttons, and "Which edge faces the road?" | Canvas, with Rules open | none | Rarely: once a plot | Needs words |
| Bye-law: choose the authority and building use, then Apply these bye-laws | Rules panel | none | Rarely: once a project | Needs words |
| Bye-law: change authority or use, keep the one in force | Rules panel | none | Rarely: seldom | Needs words |
| Bye-law: look at an update and approve or keep | Rules panel | none | Rarely: when a new version comes | Needs words |
| Bye-law: use a sheet of your own | Rules panel | none | Rarely: a place not in the database | Needs words |
| Bye-law: research a place by the AI | Rules panel | none | Rarely: a place not in the database | Needs words |
| Not checked by this sheet; Where the bye-law disagrees with itself | Rules panel, two folds | none | Rarely: read before relying on it | Needs words |
| Limits with bars: coverage, built-up area, height | Rules panel | none | Constantly: is it allowed | Needs words |
| Role of each edge (front, side, rear) and its road width | Rules panel | none | Rarely: once a plot | Needs words |
| Use these roles (roles the application proposes) | Rules panel | none | Rarely: once a plot | Needs words |
| Site facts: area class, circle rate | Rules panel | none | Rarely: once a plot | Needs words |
| Rules for this plot, each with its clause | Rules panel | none | Each session: check a value | Needs words |
| Values: confirm as read in the source, or correct | Rules panel | none | Rarely: once a value, 64 values | Needs words |
| Issues: Look now | Issues tab | none | Each session: before handing in | Needs words |
| Issues: Fix and report | Issues tab | none | Each session: an open issue | Needs words |
| Issues: Keep or Refuse a repair | Issues tab | none | Each session: after a repair | Needs words |
| Issues: Dismiss with a reason; Open again | Issues tab | none | Rarely: a false alarm | Needs words |
| Issues: Show the element | Issues tab | none | Each session: find it on the plan | Icon with a word |
| Issues: Open the design as it was before; What happened | Issues tab | none | Rarely: look back | Needs words |
| Ready to submit: Broken, Missing, Not checked | Issues tab | none | Each session: before handing in | Needs words |
| Repairs, the list | Issues tab | none | Rarely: look back | Needs words |
| Reports: Make report | Reports tab | none | Each session: the hand-over | Needs words |
| Reports: PDF, Spreadsheet | Reports tab | none | Each session: the hand-over | Needs words |
| Planning checks panel (opens by itself when rooms exist) | Left | none | Each session: faults in the layout | Needs words |
| AI: Massing options (number of elements, floors) | Arcazar AI, Work | none | Each session: start a design | Needs words |
| AI: Programme from a brief | Arcazar AI, Work | none | Rarely: once a project | Needs words |
| AI: Broken rules | Arcazar AI, Work | none | Each session: explain and try one fix | Needs words |
| AI: Report | Arcazar AI, Work | none | Each session: have the report made | Needs words |
| AI: Stop a run | Arcazar AI, Work | none | Rarely: a wrong request | Icon with a word |
| AI: Compare side by side; Show on the plan | Arcazar AI, Work | none | Each session: choose an option | Needs words |
| AI: Keep this; Keep it all the same; Discard all | Arcazar AI, Work | none | Each session: the person decides | Needs words |
| AI: Go back to the earlier option | Arcazar AI, Work | none | Rarely: a change of mind | Needs words |
| AI: Ask for something else; Earlier work | Arcazar AI, Work | none | Each session: next request | Needs words |
| AI team: the eight agents; Add, Change, Switch an agent | Arcazar AI, Team | none | Rarely: set up | Needs words |
| Connect an assistant: address, token shown once, Copy, End | Arcazar AI, Team | none | Rarely: set up once | Needs words |
| AI log of each agent | Arcazar AI, Log | none | Rarely: look back | Needs words |
| Command line filter: Everyone, People, Agents; Exact form | Command line | none | Rarely: look back | Needs words |
| Properties and Elements as two tabs | Properties | none | Each session: one object or all | Needs words |
| Elements table: Needs input, edit, confirm | Properties, Elements | none | Each session: fill many values | Needs words |
| Questions about an element; level reached; target | Properties | none | Each session: answers the core needs | Needs words |
| Programme: use a template or start empty | Programme, Area schedule | none | Rarely: once a project | Needs words |
| Programme: circulation share and totals | Programme, Area schedule | none | Each session: the brief as areas | Needs words |
| Room list: add, remove, details (department, storey, tag, notes, clear height) | Programme, Room list | none | Each session: edit the brief | Needs words |
| Room list: import a list (paste or file, match the columns) | Programme, Room list | none | Rarely: once a project | Needs words |
| Room list: Save as Excel, Save as CSV | Programme, Room list | none | Rarely: send it on | Needs words |
| Area targets: Rooms, Departments, Storeys; five filters; tolerance | Programme, Area targets | none | Each session: drawn against asked | Needs words |
| Adjacency matrix: A, N, X, F or none for each pair | Programme, Adjacency | none | Rarely: set once | Needs words |
| Show, hide, Solo, Set, All | Layers | none | Each session: clear the plan | Icon is enough |
| Search and open a view | Browser | none | Rarely: two or three views today | Icon is enough |
| Site tool forms: Apply, Add a side, Remove the last side | Left, Site panel | none | Rarely: once a plot | Needs words |
| Density: Compact or Comfortable; Reduce motion | Settings | none | Rarely: set once | Needs words |
| Bye-law database: state, building use, all values, add a newer version | Own page | none | Rarely: read or add | Needs words |
| Projects page: list, new project with units, Bye-laws, Sign out | Own page | none | Each session: start of the day | Needs words |
| Sign in | Own page | none | Each session: start of the day | Needs words |
| Page for a project that cannot open | Own page | none | Rarely: a fault | Needs words |

### 1c. Planned tools (185): greyed, and hidden until "Show planned tools" is on

None has a key of its own or does anything yet. The phase is when it is planned to arrive. How often is an estimate for its whole group.

| Tool | Where it will be | Phase | How often | Words or icon |
|---|---|---|---|---|
| Command search | Top bar | B2 | Each session | Icon with a word |
| Share | Top bar | B5.11 | Each session | Icon with a word |
| Templates | File menu, project | B2 | Rarely | Needs words |
| Version history and named versions | File menu, versions | B1 | Rarely | Needs words |
| Import KML | File menu, import | B1 | Rarely | Needs words |
| Import GeoJSON and CSV | File menu, import | B1 | Rarely | Needs words |
| Underlays from DXF | File menu, import | B2 | Rarely | Needs words |
| Underlays from PDF and images | File menu, import | B2 | Rarely | Needs words |
| IFC as a reference | File menu, import | B3 | Rarely | Needs words |
| Project export | File menu, export | B1 | Rarely | Needs words |
| DXF and PDF drawings | File menu, export | B2 | Rarely | Needs words |
| Print to PDF | File menu, export | B2 | Rarely | Needs words |
| Export IFC | File menu, export | B3 | Rarely | Needs words |
| Export glTF and USD | File menu, export | B3 | Rarely | Needs words |
| Read-only link | File menu, share | B5.11 | Rarely | Needs words |
| Office team and roles | File menu, share | B5.10 | Rarely | Needs words |
| Cut | Ribbon: Home, Clipboard | B1 | Constantly | Icon is enough |
| Copy | Ribbon: Home, Clipboard | B1 | Constantly | Icon is enough |
| Paste | Ribbon: Home, Clipboard | B1 | Constantly | Icon is enough |
| Select all | Ribbon: Home, Select | B2 | Each session | Icon is enough |
| Filter | Ribbon: Home, Select | B2 | Each session | Icon is enough |
| Copy on the canvas | Ribbon: Home, Modify | B1 | Constantly | Icon is enough |
| Align | Ribbon: Home, Modify | B1 | Constantly | Icon is enough |
| Scale | Ribbon: Home, Modify | B1 | Constantly | Icon is enough |
| Pin | Ribbon: Home, Modify | B1 | Constantly | Icon is enough |
| Split | Ribbon: Home, Modify | B1 | Constantly | Icon is enough |
| Join | Ribbon: Home, Modify | B1 | Constantly | Icon is enough |
| Mirror | Ribbon: Home, Modify (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Offset | Ribbon: Home, Modify (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Array | Ribbon: Home, Modify (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Trim and extend | Ribbon: Home, Modify (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Match properties | Ribbon: Home, Modify (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Context frame | Ribbon: Site, Context | B1 | Rarely | Needs words |
| Terrain | Ribbon: Site, Context | B1 | Rarely | Needs words |
| Roads and neighbouring buildings | Ribbon: Site, Context | B1 | Rarely | Needs words |
| Spot levels | Ribbon: Site, Terrain | B1 | Rarely | Needs words |
| Pads | Ribbon: Site, Terrain | B1 | Rarely | Needs words |
| Sun and shadow | Ribbon: Site, Climate | B1 | Rarely | Icon is enough |
| Wind indication | Ribbon: Site, Climate | B1 | Rarely | Icon is enough |
| Copy | Ribbon: Concept, Edit | B1 | Constantly | Icon is enough |
| Align | Ribbon: Concept, Edit | B1 | Constantly | Icon is enough |
| Scale | Ribbon: Concept, Edit | B1 | Constantly | Icon is enough |
| Pin | Ribbon: Concept, Edit | B1 | Constantly | Icon is enough |
| Mirror | Ribbon: Concept, Edit | B2 | Constantly | Icon is enough |
| Offset | Ribbon: Concept, Edit (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Array | Ribbon: Concept, Edit (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Trim and extend | Ribbon: Concept, Edit (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Split | Ribbon: Concept, Edit (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Match properties | Ribbon: Concept, Edit (in the group's pop-up) | B2 | Constantly | Icon is enough |
| Line | Ribbon: Concept, Sketch | B1 | Each session | Icon is enough |
| Polyline | Ribbon: Concept, Sketch | B1 | Each session | Icon is enough |
| Arc | Ribbon: Concept, Sketch | B1 | Each session | Icon is enough |
| Circle | Ribbon: Concept, Sketch | B1 | Each session | Icon is enough |
| Curve | Ribbon: Concept, Sketch (in the group's pop-up) | B1 | Each session | Icon is enough |
| Ellipse | Ribbon: Concept, Sketch (in the group's pop-up) | B1 | Each session | Icon is enough |
| Polygon | Ribbon: Concept, Sketch (in the group's pop-up) | B1 | Each session | Icon is enough |
| Freehand | Ribbon: Concept, Sketch (in the group's pop-up) | B1 | Each session | Icon is enough |
| Trace the map | Ribbon: Concept, Sketch (in the group's pop-up) | B1 | Each session | Icon is enough |
| Text note | Ribbon: Concept, Sketch (in the group's pop-up) | B2 | Each session | Icon is enough |
| Dimension | Ribbon: Concept, Sketch (in the group's pop-up) | B2 | Each session | Icon is enough |
| Reference line | Ribbon: Concept, Sketch (in the group's pop-up) | B2 | Each session | Icon is enough |
| Image underlay | Ribbon: Concept, Sketch (in the group's pop-up) | B2 | Each session | Icon is enough |
| Grid | Ribbon: Concept, Sketch (in the group's pop-up) | B4 | Each session | Icon is enough |
| L, T and U shapes | Ribbon: Concept, Shape | B1 | Each session | Icon is enough |
| Courtyard | Ribbon: Concept, Shape | B1 | Each session | Icon is enough |
| Round corners | Ribbon: Concept, Shape | B1 | Each session | Icon is enough |
| Chamfer | Ribbon: Concept, Shape | B1 | Each session | Icon is enough |
| Curve an edge | Ribbon: Concept, Shape | B1 | Each session | Icon is enough |
| Taper | Ribbon: Concept, Shape (in the group's pop-up) | B1 | Each session | Icon is enough |
| Set back floors | Ribbon: Concept, Shape (in the group's pop-up) | B1 | Each session | Icon is enough |
| Push and pull | Ribbon: Concept, Shape (in the group's pop-up) | B1 | Each session | Icon is enough |
| Join | Ribbon: Concept, Shape (in the group's pop-up) | B1 | Each session | Icon is enough |
| Cut away | Ribbon: Concept, Shape (in the group's pop-up) | B1 | Each session | Icon is enough |
| Split a shape | Ribbon: Concept, Shape (in the group's pop-up) | B1 | Each session | Icon is enough |
| Link | Ribbon: Concept, Relate | B1 | Each session | Icon with a word |
| Group | Ribbon: Concept, Relate | B1 | Each session | Icon with a word |
| Stack | Ribbon: Concept, Relate | B1 | Each session | Icon with a word |
| Align to | Ribbon: Concept, Relate | B1 | Each session | Icon with a word |
| Distribute | Ribbon: Concept, Relate (in the group's pop-up) | B1 | Each session | Icon with a word |
| Adjacency | Ribbon: Concept, Relate (in the group's pop-up) | B1 | Each session | Icon with a word |
| Lock | Ribbon: Concept, Relate (in the group's pop-up) | B1 | Each session | Icon with a word |
| Zone | Ribbon: Concept, Promote to | B1 | Each session | Icon with a word |
| Level | Ribbon: Concept, Promote to | B2 | Each session | Icon with a word |
| Core | Ribbon: Concept, Promote to (in the group's pop-up) | B2 | Each session | Icon with a word |
| Walls | Ribbon: Concept, Promote to (in the group's pop-up) | B2 | Each session | Icon with a word |
| Floor slab | Ribbon: Concept, Promote to (in the group's pop-up) | B2 | Each session | Icon with a word |
| Stair | Ribbon: Concept, Promote to (in the group's pop-up) | B2 | Each session | Icon with a word |
| Roof | Ribbon: Concept, Promote to (in the group's pop-up) | B3 | Each session | Icon with a word |
| Facade | Ribbon: Concept, Promote to (in the group's pop-up) | B3 | Each session | Icon with a word |
| New option | Ribbon: Concept, Options | B1 | Each session | Needs words |
| Compare | Ribbon: Concept, Options | B1 | Each session | Needs words |
| Make primary | Ribbon: Concept, Options (in the group's pop-up) | B1 | Each session | Needs words |
| Versions | Ribbon: Concept, Options (in the group's pop-up) | B1 | Each session | Needs words |
| Wall | Ribbon: Architecture, Build | B2 | Constantly | Icon with a word |
| Door | Ribbon: Architecture, Build | B2 | Constantly | Icon with a word |
| Window | Ribbon: Architecture, Build | B2 | Constantly | Icon with a word |
| Opening | Ribbon: Architecture, Build | B2 | Constantly | Icon with a word |
| Floor | Ribbon: Architecture, Build | B3 | Constantly | Icon with a word |
| Roof | Ribbon: Architecture, Build | B3 | Constantly | Icon with a word |
| Ceiling | Ribbon: Architecture, Build | B3 | Constantly | Icon with a word |
| Stair | Ribbon: Architecture, Circulation | B2 | Each session | Icon with a word |
| Ramp | Ribbon: Architecture, Circulation | B3 | Each session | Icon with a word |
| Railing | Ribbon: Architecture, Circulation | B3 | Each session | Icon with a word |
| Lift | Ribbon: Architecture, Circulation | B3 | Each session | Icon with a word |
| Facade | Ribbon: Architecture, Circulation | B3 | Each session | Icon with a word |
| Level | Ribbon: Architecture, Datum | B2 | Rarely | Icon with a word |
| Grid | Ribbon: Structure, Structure | B4 | Each session | Icon with a word |
| Column | Ribbon: Structure, Structure | B4 | Each session | Icon with a word |
| Beam | Ribbon: Structure, Structure | B4 | Each session | Icon with a word |
| Slab | Ribbon: Structure, Structure | B4 | Each session | Icon with a word |
| Foundation | Ribbon: Structure, Structure | B4 | Each session | Icon with a word |
| Reinforcement data | Ribbon: Structure, Structure | B4 | Each session | Icon with a word |
| Connections | Ribbon: Structure, Structure | B4 | Each session | Icon with a word |
| Analytical model | Ribbon: Structure, Structure | B4 | Each session | Icon with a word |
| Export to analysis | Ribbon: Structure, Structure | B4 | Each session | Icon with a word |
| Dimension | Ribbon: Annotate, Annotate | B2 | Each session | Icon with a word |
| Text | Ribbon: Annotate, Annotate | B2 | Each session | Icon with a word |
| Tag | Ribbon: Annotate, Annotate | B2 | Each session | Icon with a word |
| Mark-up | Ribbon: Annotate, Annotate | B2 | Each session | Icon with a word |
| Sheets and title blocks | Ribbon: Annotate, Annotate | B5 | Each session | Icon with a word |
| Revisions | Ribbon: Annotate, Annotate | B5 | Each session | Icon with a word |
| Feasibility and rough cost | Ribbon: Analyze, Analyze | B1 | Rarely | Needs words |
| Quantities and bill of quantities | Ribbon: Analyze, Analyze | B2 | Rarely | Needs words |
| Clash check and review | Ribbon: Analyze, Analyze | B4 | Rarely | Needs words |
| Cost plan and programme | Ribbon: Analyze, Analyze | B5 | Rarely | Needs words |
| AI impression | Ribbon: Render, Render | B1 | Rarely | Icon with a word |
| Cameras | Ribbon: Render, Render | B3 | Rarely | Icon with a word |
| Sun by date and time | Ribbon: Render, Render | B3 | Rarely | Icon with a word |
| Materials | Ribbon: Render, Render | B3 | Rarely | Icon with a word |
| Styles | Ribbon: Render, Render | B3 | Rarely | Icon with a word |
| AI render from the live view | Ribbon: Render, Render | B3 | Rarely | Icon with a word |
| Gallery | Ribbon: Render, Render | B3 | Rarely | Icon with a word |
| High-resolution output and film | Ribbon: Render, Render | B5 | Rarely | Icon with a word |
| Two stacked | Ribbon: View, Windows | B2 | Rarely | Icon is enough |
| Three windows | Ribbon: View, Windows | B2 | Rarely | Icon is enough |
| Four windows | Ribbon: View, Windows | B2 | Rarely | Icon is enough |
| Plan per level | Ribbon: View, Views | B2 | Each session | Needs words |
| Schedules | Ribbon: View, Views | B2 | Each session | Needs words |
| Elevations | Ribbon: View, Views | B3 | Each session | Needs words |
| Sections | Ribbon: View, Views | B3 | Each session | Needs words |
| Saved 3D views | Ribbon: View, Views | B3 | Each session | Needs words |
| Levels | Ribbon: Manage, Manage | B2 | Rarely | Needs words |
| Materials and types | Ribbon: Manage, Manage | B2 | Rarely | Needs words |
| Office template | Ribbon: Manage, Manage | B2 | Rarely | Needs words |
| Gates | Ribbon: Manage, Manage | B2 | Rarely | Needs words |
| Agent settings | Ribbon: Manage, Manage | B1 | Rarely | Needs words |
| Duct | Ribbon: Mechanical, Mechanical | B5 | Each session | Icon with a word |
| Fitting | Ribbon: Mechanical, Mechanical | B5 | Each session | Icon with a word |
| Air terminal | Ribbon: Mechanical, Mechanical | B5 | Each session | Icon with a word |
| Equipment | Ribbon: Mechanical, Mechanical | B5 | Each session | Icon with a word |
| Systems, with heating, ventilation and air conditioning | Ribbon: Mechanical, Mechanical | B5 | Each session | Icon with a word |
| Power | Ribbon: Electrical, Electrical | B5 | Each session | Icon with a word |
| Containment (tray and conduit) | Ribbon: Electrical, Electrical | B5 | Each session | Icon with a word |
| Lighting | Ribbon: Electrical, Electrical | B5 | Each session | Icon with a word |
| Outlets | Ribbon: Electrical, Electrical | B5 | Each session | Icon with a word |
| Data | Ribbon: Electrical, Electrical | B5 | Each session | Icon with a word |
| Security | Ribbon: Electrical, Electrical | B5 | Each session | Icon with a word |
| Earthing | Ribbon: Electrical, Electrical | B5 | Each session | Icon with a word |
| Solar | Ribbon: Electrical, Electrical | B5 | Each session | Icon with a word |
| Water supply | Ribbon: Plumbing and Fire, Plumbing and Fire | B5 | Each session | Icon with a word |
| Drainage | Ribbon: Plumbing and Fire, Plumbing and Fire | B5 | Each session | Icon with a word |
| Rainwater | Ribbon: Plumbing and Fire, Plumbing and Fire | B5 | Each session | Icon with a word |
| Fixtures | Ribbon: Plumbing and Fire, Plumbing and Fire | B5 | Each session | Icon with a word |
| Tanks | Ribbon: Plumbing and Fire, Plumbing and Fire | B5 | Each session | Icon with a word |
| Gas | Ribbon: Plumbing and Fire, Plumbing and Fire | B5 | Each session | Icon with a word |
| Sprinklers | Ribbon: Plumbing and Fire, Plumbing and Fire | B5 | Each session | Icon with a word |
| Detection | Ribbon: Plumbing and Fire, Plumbing and Fire | B5 | Each session | Icon with a word |
| Escape | Ribbon: Plumbing and Fire, Plumbing and Fire | B5 | Each session | Icon with a word |
| Add a layer | Panel: Layers | B2 | Rarely | Needs words |
| Composition and quantities | Panel: Properties | B2 | Each session | Needs words |
| Chat threads | Panel: Arcazar AI | B1 | Each session | Icon with a word |
| Attached files | Panel: Arcazar AI | B1 | Each session | Icon with a word |
| Voice | Panel: Arcazar AI | B1 | Each session | Icon with a word |
| Type a command | Panel: Command line | B1 | Rarely | Icon with a word |
| Billing | Settings page: Application | B1 | Rarely | Needs words |
| Help and what is new | Settings page: Application | B1 | Rarely | Needs words |
| Keyboard shortcuts | Settings page: Application | B2 | Rarely | Needs words |
| Privacy | Settings page: Application | B1 | Rarely | Needs words |
| Languages other than English | Settings page: Application | B5 | Rarely | Needs words |
| Payment by credits or own key | Settings page: Arcazar AI | B1 | Rarely | Needs words |
| Autonomy and agents | Settings page: Arcazar AI | B1 | Rarely | Needs words |
| Knowledge sources | Settings page: Arcazar AI | B1 | Rarely | Needs words |
| Image models for renders | Settings page: Arcazar AI | B1 | Rarely | Needs words |
| Templates | Settings page: Office | B2 | Rarely | Needs words |
| Office team and roles | Settings page: Office | B5.10 | Rarely | Needs words |

### Keys, all together

Ctrl+Z undo. Ctrl+Y or Ctrl+Shift+Z redo. F2 command line. F4 panels away and back. Esc leaves View only, discards an unfinished drawing (twice) or clears the choice. On the plan: arrows pan, or nudge what is chosen; + and - zoom; Enter closes an outline; Backspace takes back a corner; Delete deletes. On a handle: arrows change it. In 3D: arrows turn, Shift with arrows pans, + and - zoom. There is no key for any drawing tool, for any panel, or for Fit. Ctrl K is printed only on the planned command search.

## 2. Panels

Sizes are at 1440x900. Every panel has a black header with its name or tabs, Minimise and Close, and a corner to resize it (200 to 560 wide, 120 to 720 high). Left panels are 280 wide, right panels 320, with 8 between things.

| Panel | Typical size | What is in it | States |
|---|---|---|---|
| Browser (left, open at the start) | 280 x 352 to 480 | Search views; a tree: Views, Plans (Ground), 3D views (South-east); upper levels greyed "B2" | 6 rows in a panel up to 480 high, so mostly empty |
| Layers (left tab) | same | Solo, Set, All; Site and landscape (Map, Boundary and survey, Envelope); Annotation and sketches (Bubbles and boxes, Free shapes); Elements; an eye on each | on, off, solo |
| Properties (left tab) | same; the full content of an element is 471 high | Kind, Name, Width, Depth, Rotation, Floors, Floor-to-floor height, Height, Footprint, Built-up area, Level reached, Target, a question the core needs answered, Change with AI | "Nothing is selected. Pick an object on the plan to see its values."; element; room (Kind, Name, Area); sketch |
| Elements (tab in Properties) | content 3,728 high | Needs input; every object with its fields and a Confirm | one long list |
| Planning checks (left, opens by itself) | 280 x 360; content 471 | Preferred and Required findings on the layout, one paragraph each | none, findings, "could not check" |
| Figures (left) | 280 x 304 | Plot area, Footprint, Built-up area, Coverage, Floor area ratio; limits of coverage, built-up area, height | "No plot yet"; limits on or off |
| Site tool form (left, while a site tool is on) | 280 x 104 to 317 | One of: Search an address, Coordinates (latitude, longitude), Drop pin, North (angle), Trace (corners), Sides and angles, Bearings and distances (start, a table of sides), DXF (file, outline, units), Move plot (east, north), Project information (name, unit system, length unit, digit grouping) | Apply is dim until the form is complete; closing error shown |
| Rules (right) | 320 x 505; content about 4,040, eight times the panel | Bye-law in force; Change authority or use; database; two folds; permitted or not; Limits with bars; Buildable area; Plot edges (role, road width); Site facts; Rules for this plot; Values (64) | no bye-law: the choosing form; permitted, not permitted, not known; within, over; unverified |
| Reports (right tab) | 320 x 191 | A sentence, Make report, the reports made, PDF, Spreadsheet | "No report yet. Make one of the current option."; being made; Ready; failed |
| Issues (right tab) | 320 x 127 to 505 | Three tabs: Issues (Look now), Ready to submit (Broken, Missing, Not checked; content over 5,000 high), Repairs | "No open issues."; "No repairs yet." |
| Arcazar AI (right, open at the start) | 320 x 207, up to 450 | Work: ask box, four starters (Massing options, Programme from a brief, Broken rules, Report), the run, Earlier work. Team: eight agents, Add an agent, Connect an assistant. Log: one agent's steps | empty, form, working, ready to choose, finished, stopped, could not finish |
| Compare options | 1096 x 720 | A picture and a column for each option: Rules, Asked for, coverage, built-up area, height, elements, floors, Look at this, Keep this | covers the plan |
| Command line (bottom, F2) | 808 x 180 | Everyone, People, Agents; time, who, plain words, Exact form, result | long; some rows still show a code name such as "rules.attach" and "space.link" |
| Programme (a view, in the window) | 808 x 720 | Four tabs: Area schedule, Room list, Area targets, Adjacency matrix | "Reading the programme…"; no programme: a template or start empty |
| Window bar (bottom left of the window) | 382 x 36 | 1:504, Ground, Shaded, Fit, Snap on, Annotations, gear | 3D: Shaded, Fit, All levels |
| Tool options (top of the window) | 538 x 38 and 630 x 34 | Box, Bubble, Room, Grid fields | only while the tool is on |
| Settings (own page) | full | Appearance (theme, density, motion, annotations), Units, Account, Notifications, Model and keys, Limits and usage | |
| Projects, Bye-laws, Sign in (own pages) | full | see 1b | |

## 3. Messages, notices and states

| When | Words on screen | Where |
|---|---|---|
| At rest | "Ready." | Status bar, left |
| A tool is on | "Box: type a width and depth, then click the plan to place." and one such sentence for each tool | Status bar, far from the pointer |
| Something is chosen | "Selected Garden pavilion: drag it or its handles, or type in Properties." | Status bar |
| Unfinished drawing, another tool chosen | "Next: Box. Finish the corners with Enter, or discard it." with Discard and Clear the queue | Status bar |
| Esc on an unfinished drawing | "Press Escape again to discard 3 corners." then "Discarded …" | Status bar |
| Nothing to take back | "Nothing to undo." | Status bar |
| Rooms before there is an element | "Rooms stand on the floors of an element. Select a sketch with floors and use Promote to, Element." | Top of the window |
| Saving | "Saved", "Saving…", "Offline: 3 unsent", "Offline: 3 unsent, retrying soon", "Not saved yet: 3 unsent, retrying soon", "Sign in again to save" | Top bar |
| Loading | "Reading the programme…" | In the panel |
| Empty | "No site pin yet", "No plot yet", "Nothing is selected…", "No open issues.", "No repairs yet.", "No report yet…" | In the panel |
| Fault in one panel | "This panel stopped working." | In the panel; the rest goes on |
| No server | "The server cannot be reached. Trying again." | Notice |
| Rule kept, broken, unknown | "Within the limit, unverified"; "Over the limit, unverified"; "Not known if it is permitted here: Enter the area class…" | Rules, Figures |
| Value nobody has checked | "Unverified: Envelope, Ground coverage, Built-up area, Height" | Written across the plan, over the rooms |
| Layout finding | "Required: Dining needs daylight and has no outside wall" | Planning checks |
| Run | Working, Stopping, Ready for you to choose, Kept, Discarded, Finished, Stopped, Could not finish | Arcazar AI |
| Proposal waiting | "2 options were made. Both options are ready. Compare them, and keep one." | Arcazar AI only: nothing elsewhere shows that a choice is waiting |
| Keeping with a warning | "Look at this before you keep it:" and Keep it all the same | Arcazar AI |
| AI cannot start | "No AI model is set up yet…"; "Your last changes are still being saved. Try again in a moment." | Arcazar AI |

The words for being offline, signed out, without a server, a stopped panel, a missing AI model, and a run that is stopping, stopped or failed were read in the application's code; those states were not brought about in the walk. The others were seen on screen or in the walk's recorded text, except the Esc and undo messages, also from the code.

## 4. What covers what

The four fixed bars take 164 px of height at every size: top bar 40, tabs 32, tools 64, status 28. That is 18.2% at 900 high, 20.5% at 800 and 21.4% at 768.

Share of the whole screen left for the drawing: the window, less every panel, bar and chip over it, counted on a 4 px raster. The last column is the controls on screen at the three sizes.

| State | 1440x900 | 1280x800 | 1024x768 | Controls on screen |
|---|---|---|---|---|
| Empty project | 64.9% | 58.2% | 59.4% | 83 / 83 / 71 |
| Project with a model, as it opens | 58.8% | 53.2% | 54% | 98 / 98 / 86 |
| An element chosen, Properties open | 58.7% | 53% | 53.7% | 111 / 111 / 99 |
| Figures open | 59% | 53.4% | 54.3% | 102 / 102 / 90 |
| Rules open | 46.4% | 40.6% | 51.1% | 194 / 194 / 169 |
| Reports open | 54.1% | 47.2% | 58.4% | 107 / 107 / 82 |
| Issues open | 54.7% | 47.9% | 59.4% | 108 / 108 / 83 |
| Ready to submit open | 46.4% | 40.6% | 51.1% | 107 / 107 / 82 |
| AI team open | 52.8% | 47.2% | 59% | 102 / 102 / 77 |
| AI options waiting for a choice | 57.8% | 50.8% | 59% | 87 / 87 / 72 |
| AI options compared | 13.4% | 13.3% | 15.4% | 73 / 73 / 73 |
| Command line open | 47.6% | 41.8% | 37.5% | 158 / 158 / 146 |
| Plan and 3D side by side (both together) | 57.8% | 51.3% | 52.9% | 109 / 109 / 97 |
| Programme open (the plan's part) | 16.4% | 17% | 4.2% | 174 / 174 / 162 |
| A group's pop-up with planned tools | 51.2% | 43.4% | 46.4% | 170 / 170 / 146 |
| Annotations on | 54.3% | 48.3% | 48.1% | 98 / 98 / 86 |
| Every panel open | 35.3% | 29.4% | 37.8% | 251 / 251 / 143 |
| Panels away (F4) | 79.4% | 76.4% | 74.7% | 61 / 61 / 61 |
| View only | 98.6% | 98.3% | 97.8% | 5 / 5 / 5 |

Below 1,240 px only one side can be open, so at 1024 opening Rules closes the left side. That is why 1024 sometimes leaves a larger share than 1280, which is the worst size. The planning checks panel opens by itself a moment after the rooms are read; every villa state was measured after it had opened. One exception: the pop-up with planned tools at 1024 is from an earlier walk, and has no picture at that size.

What lies on what, at 1440x900 as the villa opens:

- The left column (Browser and Planning checks) covers 280 x 720 of the window, the right column's AI panel 320 x 207.
- The plot is drawn about 160 x 220 px, 2.7% of the screen, though 808 px of width and 720 of height are free between the columns. It could stand about three times as large.
- "Unverified: Envelope, Ground coverage, Built-up area, Height" is written about 295 px wide across the ground-floor rooms and over the grid's lower row of bubbles.
- With Rules open, five edge numbers 1 to 5 join grid numbers 1 to 4 on the same drawing, in the same round shape.
- With annotations on, thirteen numbered labels and a key of 221 x 294 px are added, the key lies over the map credits, and it ends "11 labels have no room here".
- The Program and Compare views cover the plan, so a target cannot be read beside the room it is about.

## 5. Why it is cluttered: causes, the strongest first

1. **Everything is shown for every moment.** The screen does not know what the person is doing. Entering a plot, drawing rooms and choosing an AI option all show the same eight tabs, tools, seven panel buttons, browser, AI box and window bar. 98 controls are on screen before anything is clicked, and 194 with Rules open.
2. **The same thing has many homes.** Of 95 working controls, 62 can be reached from at least one other place. Rules has four doors, Figures three, Reports four, AI three. Level and snap are each written twice. Each phase added its door and none was taken away.
3. **A full office ribbon for a small tool set.** The frame was drawn for 280 controls and 95 exist. The tools row is 64 px high and, on most tabs, over two thirds empty; Architecture has two tools in it, Manage two. 185 planned tools shape the frame of the 95 that work.
4. **Panels are long documents, not answers.** Rules is about 4,040 px of content in a 505 px panel: the three figures an architect needs (coverage, built-up area, height) sit between the bye-law's title and 64 values set once. Ready to submit has 69 lines under Not checked, nearly all of them "no person has checked it". Things used once a project have the same weight as things read every minute.
5. **Caution is repeated instead of said once.** The word "unverified" stands beside every limit, in Figures, in Rules, on the plan and in every AI answer. When all values are unverified the mark tells nothing apart, and the orange meant for broken rules is spent on it. A broken limit then looks almost like a kept one.
6. **Panels open by themselves and stay.** Browser, AI and Planning checks are open at the start. The Browser holds six rows in up to 480 px. Nothing closes when its work is done.
7. **The plan opens too far out, and labels do not know about each other.** Grid, edges, rule notes, annotations and map each draw their own marks at one fixed size. So the small plot is hidden by its own labels, which feels like clutter even with panels closed.
8. **Icons alone where words are needed, words where an icon would do.** The ribbon shows bare icons for Element, Room and Area schedule, which nobody can guess, while the window bar spells out Shaded and Snap on.
9. **Guidance is far from the hand.** What to do next is one line at the bottom left, away from the pointer. A person who misses it opens more panels to look for it.

What works well and should be kept: one accent colour; the bars for each limit with the clause beside them; exact fields at the top of the window while a tool is on; F4 and View only; the page never scrolls sideways at any size; keys work on the plan, on handles and in 3D; the person always decides what to keep from the AI.

## 6. The ten most common tasks today

Done through the real screen by a script (`clicks.mjs`), counting each click, each field entered as one click and each list choice as two. The choice of the ten is this study's judgement: no record of real use exists.

| | Task | Clicks | Fields typed | How |
|---|---|---|---|---|
| 1 | Start a project | 2 | 1 | Type the name, Create project. Units left as offered. |
| 2 | Place the site pin and type a five-sided plot by bearings | 18 | 12 | Open the Site tab, choose Coordinates, type two numbers, Set the pin; choose Bearings and distances, add a fifth side, type ten numbers, Apply. A four-sided plot takes 3 less. |
| 3 | Attach the bye-law and mark the road side | 8 | 1 | Open Rules, choose the authority and the use from two lists, Apply, mark the front, type the road width, mark the rear, choose the area class. The two choices at the end are far down the panel and easy to miss: until they are made the answer is "Not known if it is permitted here". |
| 4 | Draw a house as a box, make it an element, set three floors | 12 | 4 | Choose Box, type three sizes, place it, choose Select, click it, open Properties, type the floors, choose Element, click it again. Floors must be set before Element: the other order leaves a sketch. |
| 5 | Read whether the design keeps within the limits | 1 | 0 | Open Rules. The bars start 282 px down the panel, under the title of the bye-law and four links. |
| 6 | Set a structural grid and draw the first room on it | 10 | 2 | Architecture tab, Grid, type the bays twice, click in the element, choose Rooms and areas, choose the type from a list, click two corners. Each further room of a new type: 4 clicks. |
| 7 | Have the AI make massing options and keep one | 6 | 0 | Massing options, Make the options, Compare side by side, Show on the plan, Keep this, and Keep it all the same if there is a warning. |
| 8 | Make the feasibility report and download the PDF | 3 | 0 | Open Reports, Make report, PDF. The making itself takes some seconds. |
| 9 | Compare drawn room areas with the programme | 2 | 0 | Open the pop-up of the Program group, choose Area targets. It then covers the plan. |
| 10 | See the model in 3D beside the plan | 1 | 0 | One button in the status bar. |
| | **All ten** | **63** | **20** | |

Tasks 5, 8, 9 and 10 are short. The cost is in 2, 3, 4 and 6, the first hour of a project.

## 7. The sample project (SAMPLE DATA)

This is made-up sample data, not a client and not a real empty plot: real roads run through it on the map. The shape, rooms and brief were invented for the study; every figure below was computed by the core. All of it, with coordinates in metres, is in `sample-project.json`.

**Villa at Gomti Nagar**, Lucknow Development Authority, residential, plotted, single unit. Pin 26.8508 N, 80.9993 E. Plot corners in metres: (0, 0), (20, 0), (21.5, 14), (18.5, 29), (0, 27). Edge 1 is the front, on a 12 m road; edge 4 is the rear; 2, 3 and 5 are sides. Built-up area class, circle rate 42,000 rupees per m².

| Figure | Value |
|---|---|
| Plot area | 572.00 m² |
| Footprint | 192.00 m² |
| Built-up area | 528.00 m² |
| Coverage | 0.34 |
| Floor area ratio | 0.92 |
| Greatest height | 9.60 m |
| Setbacks: front, sides, rear | 4.50 m, 1.50 m, 4.50 m (clause 3.2.4.1) |
| Buildable area inside the setbacks | 337.72 m² |

Bye-law: Uttar Pradesh Development Authority Building Construction and Development Byelaws 2025, version 3 of the sheet. "Permitted on this plot and road", clause 3.2.1, unverified.

| Limit | Used | Allowed | Result | Clause |
|---|---|---|---|---|
| Ground coverage, m² | 192.00 | 337.72 | Within the limit, unverified | Clause 3.2.2.1, 3.2.4.1 |
| Built-up area, m² (base) | 528.00 | 1,028.00 | Within the limit, unverified | Clause 3.2.2.1 |
| Height, m | 9.60 | 15.00 | Within the limit, unverified | Clause 3.2.3 |

Greatest built-up area with purchase: 1,430.00 m² (clause 3.2.2.1). Height is on a condition: three storeys at most (clause 4.1.1; clause 3.2.4.1 allows four), with stilts (clause 3.2.3). Not checked by the application: parking, basement, distance between buildings, fire safety certificate.

**The same villa with five floors, to show a broken rule:** height 16.00 m, and 15.00 m is allowed: Over the limit (clause 3.2.3). Built-up area 864.00 m², within the limit.

Masses: Main house 14 x 12 m, 3 floors of 3.20 m; Garden pavilion 8 x 3 m, 1 floor of 3.00 m; sketches "Parking, two cars" 24.20 m² and "Garden court" 14.00 m². Levels of the Main house: Ground 0.00, Level 1 at 3.20, Level 2 at 6.40 (no rooms drawn on it). Grid: bays 5, 4, 5 across (lines 1 to 4) and 4, 4, 4 along (lines A to D).

| Level | Room | Area m² |
|---|---|---|
| Ground | Living room | 30.00 |
| Ground | Store | 10.00 |
| Ground | Powder room | 5.00 |
| Ground | Family lounge | 20.00 |
| Ground | Guest bedroom | 20.00 |
| Ground | Guest toilet | 10.00 |
| Ground | Puja room | 5.00 |
| Ground | Staircase | 16.00 |
| Ground | Foyer | 8.00 |
| Ground | Kitchen | 12.50 |
| Ground | Dining | 24.00 |
| Ground | Utility | 7.50 |
| Level 1 | Bedroom 2 | 20.00 |
| Level 1 | Master bedroom | 20.00 |
| Level 1 | Staircase, first floor | 16.00 |
| Level 1 | Master toilet | 10.00 |
| Level 1 | Dressing | 10.00 |
| Level 1 | Study | 20.00 |
| Level 1 | Bedroom 3 | 20.00 |

Planning checks:

- Preferred (Ground): Master toilet on the level above stands over Living room: wet rooms are best stacked over wet rooms
- Preferred (Ground): Powder room needs daylight and has no outside wall
- Required (Ground): Dining needs daylight and has no outside wall
- Required (Level 1): Bedroom 2 cannot be reached from the entrance: it shares no door-wide edge with a corridor or a room one may pass through
- Preferred (Level 1): Master toilet stands over Living room on the level below: wet rooms are best stacked over wet rooms
- Preferred (Level 1): Master toilet needs daylight and has no outside wall

Programme against the drawing (met within 5%):

| Room | Asked m² | Drawn m² | Stands |
|---|---|---|---|
| Living room | 30.00 | 30.00 | Met |
| Dining | 20.00 | 24.00 | Over |
| Kitchen | 14.00 | 12.50 | Under |
| Guest bedroom | 18.00 | 20.00 | Over |
| Family lounge | 20.00 | 20.00 | Met |
| Master bedroom | 22.00 | 20.00 | Under |
| Bedroom 2 | 18.00 | 20.00 | Over |
| Bedroom 3 | 18.00 | 20.00 | Over |
| Study | 15.00 | 20.00 | Over |
| Puja room | 5.00 | 5.00 | Met |
| Store | 8.00 | 10.00 | Over |
| Staff bedroom | 10.00 | 0.00 | Not drawn |
| All of these | 198.00 | 201.50 | Met |

**The agents** (names and purposes from the application):

- Brief reader: Turns a client's written brief into rows of the programme: rooms with their counts and sizes, as the brief says them. It needs no plot and no bye-law.
- Massing designer: Puts equal elements on an empty site, inside the setbacks and within the bye-law, to the number, floors and share asked for.
- Quality checker: Compares a result with what was asked, its figures with the core, and its actions with the history. It is code, not a model.
- Ready to submit: Explains what is missing, broken or not checked before the design is handed in. It changes nothing.
- Report maker: Makes the feasibility report of the model as it stands.
- Rule adviser: Explains which bye-law rule a design breaks and why, and tries one correction on an option of its own.
- Rule verifier: Reads the core's rule results after a worker finishes, and once more for the proposal. It is code, not a model.
- Supervisor: Splits a request into tasks, gives them to workers, reads their reports and recommends one result.

**A typical conversation** (scripted test model; the figures are the core's):

> You: Two massings for the villa, side by side
>
> Supervisor: gives "One element" and "Two elements" to the Massing designer.
>
> Massing designer: Reading what the bye-law allows. Working out where elements can stand. Putting the elements in its option. Checking the rules. "The best place the core found for what was asked."
>
> Option 1, recommended: 1 element, 4 floors of 3.00 m. Floor area 1,024.14 m² of 1,028.00 (99.6%). Coverage 256.04 m² of 337.72. Height 12.00 m of 15.00. Keeps every rule that was checked.
>
> Option 2: 2 elements, 4 floors of 3.00 m. Floor area 804.00 m² (78.2%). Coverage 201.00 m². Height 12.00 m.
>
> Look at this: Element 1 has 4 floors, and the height allowed is on a condition: three storeys at most (clause 4.1.1; clause 3.2.4.1 allows four), with stilts (clause 3.2.3).
>
> Supervisor: "Both options are ready. Compare them, and keep one." Keep this. Discard all.

> You: Explain the rules this option breaks, and try one fix (on the five-floor villa)
>
> Rule adviser: "Height is over the limit: 16.00 m, and 15.00 m is allowed (clause 3.2.3)." Nothing was changed.

> You: We want three bedrooms, about 150 sq ft each, a kitchen and two home theatres. 20% circulation.
>
> Brief reader: Bedroom, 3, 41.81 m². Kitchen, 9.72 m²: no size was given, the library's size M is taken. Store, 2, 8.64 m², from "two home theatres": look at it. Circulation 20.0%.

(The last answer is wrong: home theatres became stores, though the application has a room type "Home theatre". This may be only the scripted model. It shows why the prototypes need a clear "look at this" beside a row.)

## Faults seen on the way (not repaired, outside this study)

- With an element partly outside the setbacks, coverage reads "Over the limit" beside a bar that is only 43% full (168.00 of 386.28 m²).
- The command line shows code names for some actions: "rules.attach", "rules.set_facts", "space.link".
- New project, Open project and Recent projects in the File menu only open the Projects menu; they do not do what they say.
- In the scripted brief run, "two home theatres" is entered as two stores although "Home theatre" is a room type in the application.
