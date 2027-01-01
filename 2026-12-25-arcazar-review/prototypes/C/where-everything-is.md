# Prototype C: where everything is

Made by script from the inventory in `study/01-our-screen.md` and from a run that reached each feature by real presses at 1440 and at 1024 px. "Clicks to it" counts the presses until the feature is in sight, from the drawing with nothing open (or from the state in the last column). 0 means it is always in sight in that state. The id is the `data-feature` of the control in the page.

## The ten common tasks

Counted by script with real presses. The clicks of today are those of the study.

| Task | Clicks today | Clicks here | Fields filled here |
| --- | --- | --- | --- |
| 1. Start a project | 2 | 2 | 1 |
| 2. Pin and five-sided plot by bearings | 18 | 9 | 6 |
| 3. Bye-law and road side | 8 | 4 | 1 |
| 4. House as a box, an element, three floors | 12 | 6 | 3 |
| 5. Within the limits? | 1 | 0 | 0 |
| 6. Grid and first room | 10 | 8 | 2 |
| 7. AI options, keep one | 6 | 2 | 0 |
| 8. Report and PDF | 3 | 2 | 0 |
| 9. Drawn against asked | 2 | 1 | 0 |
| 10. 3D beside the plan | 1 | 1 | 0 |
| All ten | 63 | 35 | 13 |

## Controls that work today, first list (95)

| Id | Feature | Where now | Where it goes | Clicks to it | Only when |
| --- | --- | --- | --- | --- | --- |
| A01 | Project switcher | Top bar | Top row, project name | 0 |  |
| A02 | Save state | Top bar | Top row, sign beside the project name | 0 |  |
| A03 | Undo | Top bar | Top row, always there | 0 |  |
| A04 | Redo | Top bar | Top row, always there | 0 |  |
| A05 | Theme | Top bar | Account menu, Theme | 1 |  |
| A06 | Help | Top bar | Account menu, Help and keys | 1 |  |
| A07 | Account and settings | Top bar | Top row, right end | 0 |  |
| A08 | Issues | Top bar | Rail, Issues | 0 |  |
| A09 | Arcazar AI | Top bar | Bottom middle, the chat bar | 0 |  |
| A10 | New project | File menu, project | Project menu | 1 |  |
| A11 | Open project | File menu, project | Project menu | 1 |  |
| A12 | Recent projects | File menu, project | Project menu, Recent | 1 |  |
| A13 | Project settings | File menu, project | Site panel, Project information and units | 1 |  |
| A14 | Close project | File menu, project | Project menu | 1 |  |
| A15 | Import a DXF plot | File menu, import | Stage Site, Plot menu | 2 |  |
| A16 | Feasibility report | File menu, export | Stage Report, Make report | 1 |  |
| A17 | Select | Ribbon: Home, Select | Top row, always there | 0 |  |
| A18 | Move | Ribbon: Home, Modify | Right side, tools of the chosen thing | 1 |  |
| A19 | Rotate | Ribbon: Home, Modify | Right side, tools of the chosen thing | 1 |  |
| A20 | Stretch | Ribbon: Home, Modify | Right side, tools of the chosen thing | 1 |  |
| A21 | Delete | Ribbon: Home, Modify | Right side, tools of the chosen thing; Delete | 1 |  |
| A22 | Measure | Ribbon: Home, Measure | Top row, always there | 0 |  |
| A23 | Search an address | Ribbon: Site, Location | Stage Site, Locate menu | 2 |  |
| A24 | Coordinates | Ribbon: Site, Location | Stage Site, Locate menu | 2 |  |
| A25 | Drop pin | Ribbon: Site, Location | Stage Site, Locate menu | 2 |  |
| A26 | North | Ribbon: Site, Location | North arrow on the plan; also Locate menu | 0 |  |
| A27 | Trace on the map | Ribbon: Site, Plot | Stage Site, Plot menu | 2 |  |
| A28 | Sides and angles | Ribbon: Site, Plot | Stage Site, Plot menu | 2 |  |
| A29 | Bearings and distances | Ribbon: Site, Plot | Stage Site, Plot menu | 2 |  |
| A30 | Import a DXF plot | Ribbon: Site, Plot | Stage Site, Plot menu | 2 |  |
| A31 | Move plot | Ribbon: Site, Plot | Stage Site, Plot menu | 2 |  |
| A32 | Edge roles and road widths | Ribbon: Site, Edges | Stage Site, Setbacks | 1 |  |
| A33 | Rule sheet | Ribbon: Site, Rules | Rail, Rules | 0 |  |
| A34 | Envelope | Ribbon: Site, Rules | Stage Site, Envelope | 1 |  |
| A35 | Bye-law database | Ribbon: Site, Rules | Rules panel, The bye-law in force | 2 |  |
| A36 | Select | Ribbon: Concept, Edit | Top row, always there | 0 |  |
| A37 | Move | Ribbon: Concept, Edit | Right side, tools of the chosen thing | 1 |  |
| A38 | Rotate | Ribbon: Concept, Edit | Right side, tools of the chosen thing | 1 |  |
| A39 | Delete | Ribbon: Concept, Edit | Right side, tools of the chosen thing; Delete | 1 |  |
| A40 | Measure | Ribbon: Concept, Edit | Top row, always there | 0 |  |
| A41 | Box | Ribbon: Concept, Sketch | Stage Massing | 0 |  |
| A42 | Bubble | Ribbon: Concept, Sketch | Stage Massing | 0 |  |
| A43 | Free shape | Ribbon: Concept, Sketch | Stage Massing | 0 |  |
| A44 | Import a DXF drawing | Ribbon: Concept, Sketch | Stage Massing, DXF drawing | 0 |  |
| A45 | Move a corner | Ribbon: Concept, Shape | Right side, tools of the chosen thing | 1 |  |
| A46 | Element | Ribbon: Concept, Promote to | Right side of a sketch, Make it an element | 1 |  |
| A47 | Room | Ribbon: Concept, Promote to | Right side of a sketch, Make it a room | 1 |  |
| A48 | Area schedule | Ribbon: Concept, Program | Programme panel, Areas | 1 |  |
| A49 | Room list | Ribbon: Concept, Program | Programme panel, Room list | 1 |  |
| A50 | Area targets | Ribbon: Concept, Program (in the group's pop-up) | Programme panel, Drawn and asked (opens first) | 1 |  |
| A51 | Adjacency matrix | Ribbon: Concept, Program (in the group's pop-up) | Programme panel, Next to | 1 |  |
| A52 | Rooms and areas | Ribbon: Architecture, Build | Stage Rooms, Room | 1 |  |
| A53 | Grid | Ribbon: Architecture, Datum | Stage Rooms, Grid | 1 |  |
| A54 | Figures | Ribbon: Analyze, Analyze | Rail, Rules: the figures stand first | 0 |  |
| A55 | Rule check | Ribbon: Analyze, Analyze | Rail, Rules; verdict always in the status line | 0 |  |
| A56 | Report | Ribbon: Analyze, Analyze | Stage Report, Make report | 1 |  |
| A57 | Issues | Ribbon: Analyze, Analyze | Rail, Issues | 0 |  |
| A58 | One window | Ribbon: View, Windows | Status line, Plan | 0 |  |
| A59 | Two side by side | Ribbon: View, Windows | Status line, Side by side | 0 |  |
| A60 | Plan of the ground level | Ribbon: View, Views | Status line, Plan | 0 |  |
| A61 | 3D view | Ribbon: View, Views | Status line, 3D | 0 |  |
| A62 | Shaded | Ribbon: View, Visual style | Beside the view cube, sign Shaded or wireframe | 1 |  |
| A63 | Wireframe | Ribbon: View, Visual style | Beside the view cube, sign Shaded or wireframe | 1 |  |
| A64 | Project browser | Ribbon: View, Panels | Status line, the level: Levels and views | 0 |  |
| A65 | Layers | Ribbon: View, Panels | Rail, Layers | 0 |  |
| A66 | Properties | Ribbon: View, Panels | Right side, opens when something is chosen | 1 |  |
| A67 | Figures | Ribbon: View, Panels | Rail, Rules | 0 |  |
| A68 | Rules | Ribbon: View, Panels | Rail, Rules | 0 |  |
| A69 | Reports | Ribbon: View, Panels | Rail, Report | 0 |  |
| A70 | Arcazar AI | Ribbon: View, Panels | Bottom middle, the chat bar | 0 |  |
| A71 | Status bar | Ribbon: View, Panels | Clear the screen menu | 1 |  |
| A72 | Show planned tools | Ribbon: View, Panels | Account menu, Show planned tools | 1 |  |
| A73 | Show annotations | Ribbon: View, Annotations | Status line, Labels | 0 |  |
| A74 | Annotation settings | Ribbon: View, Annotations | Status line, arrow beside Labels | 0 |  |
| A75 | Open | Ribbon: View, Screen state | Clear the screen menu | 1 |  |
| A76 | Collapsed | Ribbon: View, Screen state | Clear the screen menu | 1 |  |
| A77 | View only | Ribbon: View, Screen state | Clear the screen menu | 1 |  |
| A78 | Project information and units | Ribbon: Manage, Manage | Site panel, Project information and units | 1 |  |
| A79 | Location | Ribbon: Manage, Manage | Stage Site, Locate | 1 |  |
| A80 | Search views | Panel: Project browser | Status line, Levels and views, first field | 1 |  |
| A81 | Layers | Panel: Layers | Layers panel | 1 |  |
| A82 | Property values | Panel: Properties | Right side, opens when something is chosen | 1 |  |
| A83 | Change with AI | Panel: Properties | Right side, Change with AI | 1 |  |
| A84 | Figures | Panel: Figures | Rules panel, on top | 1 |  |
| A85 | Limits from the rule sheet | Panel: Figures | Rules panel, on top | 1 |  |
| A86 | Ask Arcazar AI | Panel: Arcazar AI | Bottom middle, type in the bar | 0 |  |
| A87 | Connect an assistant | Panel: Arcazar AI | Chat, Agents, Connect an assistant | 1 |  |
| A88 | Actions | Panel: Command line | Rail, Activity | 0 |  |
| A89 | Issues of this run | Panel: Command line | Activity panel | 1 |  |
| A90 | Appearance | Settings page: Application | Settings, first page | 2 |  |
| A91 | Units and number formats | Settings page: Application | Settings | 2 |  |
| A92 | Account | Settings page: Application | Settings | 2 |  |
| A93 | Notifications | Settings page: Application | Settings | 2 |  |
| A94 | Model and keys | Settings page: Arcazar AI | Settings; also in the settings of the chat | 2 |  |
| A95 | Limits and usage | Settings page: Arcazar AI | Settings; also in the settings of the chat | 2 |  |

## Controls that work today, second list (94)

| Id | Feature | Where now | Where it goes | Clicks to it | Only when |
| --- | --- | --- | --- | --- | --- |
| B01 | Panel buttons (seven: Browser, Layers, Properties, Figures, Rules, Reports, Arcazar AI) | Right end of the tab row | The rail: one named box for each panel | 0 |  |
| B02 | Corner arrow of each ribbon group, opening all its tools | Ribbon | Gone with the ribbon. A row that is too narrow gets a box More | 0 | narrow window |
| B03 | Minimise a panel | Panel header | Panel head: fold is one button, state is kept | 1 |  |
| B04 | Close a panel | Panel header | Panel head, Fold | 1 |  |
| B05 | Resize a panel by its corner (200 to 560 wide, 120 to 720 high) | Panel corner | Edge of the panel, by hand or arrows | 1 |  |
| B06 | Browser, Layers and Properties as tabs of one panel | Left panel | Three boxes: Levels and views, Layers, Elements | 0 |  |
| B07 | Rules, Reports and Issues as tabs of one panel | Right panel | Three boxes of the rail: Rules, Report, Issues | 0 |  |
| B08 | Limits on or off in Figures | Figures header | Rules panel, Show the limits | 1 |  |
| B09 | View tab: go to a view | Status bar | Status line, Plan, 3D, Side by side | 0 |  |
| B10 | View tab: close it | Status bar | Levels and views menu, last line | 1 |  |
| B11 | Open a view (Plan, 3D, Programme) | Status bar | Status line, Levels and views | 0 |  |
| B12 | Command line on or off | Status bar | Rail, Activity | 0 |  |
| B13 | Discard the unfinished drawing | Status bar | Strip of the tool, beside the hand | 0 | an outline is unfinished |
| B14 | Clear the queue (the tool waiting for the unfinished drawing) | Status bar | Strip of the tool, beside the hand | 0 | a tool waits in line |
| B15 | Readings: level, snap, units | Status bar | Status line | 0 |  |
| B16 | Scale reading | Window bar | Status line | 0 |  |
| B17 | Level reading | Window bar | Status line, first cell | 0 |  |
| B18 | Shaded or Wireframe | Window bar | Beside the view cube | 1 |  |
| B19 | Fit the project in the window | Window bar | Status line, Fit | 0 |  |
| B20 | Snap on or off | Window bar | Status line, Snap | 0 |  |
| B21 | Annotations on or off | Window bar | Status line, Labels | 0 |  |
| B22 | Annotation settings (eight ticks, three text sizes) | Window bar gear | Status line, arrow beside Labels | 1 |  |
| B23 | All levels reading | 3D window bar | Status line, first cell, in 3D | 1 |  |
| B24 | Pan the plan | Canvas | On the plan | 0 |  |
| B25 | Zoom | Canvas, buttons + and - | On the plan; status line − and + | 0 |  |
| B26 | View cube: six faces and South-east | 3D window | View cube and Look from | 1 |  |
| B27 | Orbit or Pan | 3D window | Beside the view cube | 1 |  |
| B28 | Site reading: pin, plot area, how it was entered | Top right of the canvas | Site panel, on top; name on the north arrow | 1 |  |
| B29 | North arrow | Top right of the canvas | Top right of the plan | 0 |  |
| B30 | Map credits | Bottom right of the canvas | Bottom right of the drawing | 0 |  |
| B31 | Choose an object by clicking it | Canvas | On the drawing | 0 |  |
| B32 | Drag an object, its handles, its corners or its round handle | Canvas | On the drawing | 0 |  |
| B33 | Clear the choice | Canvas | On the drawing; Esc | 0 |  |
| B34 | Take back the last corner while drawing | Canvas | On the drawing; Backspace | 0 |  |
| B35 | Box options: width, depth, floor height | Bar at the top of the canvas | Strip under the top row while Box is on, with floors besides | 1 |  |
| B36 | Bubble option: area | Bar at the top of the canvas | Strip while Bubble is on | 1 |  |
| B37 | Room options: rectangle or outline, level, room type | Bar at the top of the canvas | Strip while Room is on | 2 |  |
| B38 | Grid options: bays across, bays along | Bar at the top of the canvas | Strip while Grid is on | 2 |  |
| B39 | Grid and room handles with labels | Canvas | On the plan, stage Rooms | 0 |  |
| B40 | Edge number buttons, and "Which edge faces the road?" | Canvas, with Rules open | On the plan while Setbacks is on; question in the Site panel | 2 |  |
| B41 | Bye-law: choose the authority and building use, then Apply these bye-laws | Rules panel | Rules panel while there is no bye-law | 1 | no bye-law yet |
| B42 | Bye-law: change authority or use, keep the one in force | Rules panel | Rules panel, The bye-law in force | 2 |  |
| B43 | Bye-law: look at an update and approve or keep | Rules panel | Rules panel, The bye-law in force | 2 |  |
| B44 | Bye-law: use a sheet of your own | Rules panel | Rules panel, The bye-law in force | 2 |  |
| B45 | Bye-law: research a place by the AI | Rules panel | Rules panel, The bye-law in force | 2 |  |
| B46 | Not checked by this sheet; Where the bye-law disagrees with itself | Rules panel, two folds | Rules panel, fold | 1 |  |
| B47 | Limits with bars: coverage, built-up area, height | Rules panel | Rules panel, on top | 1 |  |
| B48 | Role of each edge (front, side, rear) and its road width | Rules panel | Site panel, Setbacks and plot edges | 1 |  |
| B49 | Use these roles (roles the application proposes) | Rules panel | Site panel, Setbacks and plot edges | 1 |  |
| B50 | Site facts: area class, circle rate | Rules panel | Site panel, Facts of the site | 1 |  |
| B51 | Rules for this plot, each with its clause | Rules panel | Rules panel, fold | 1 |  |
| B52 | Values: confirm as read in the source, or correct | Rules panel | Rules panel, fold Values to check | 1 |  |
| B53 | Issues: Look now | Issues tab | Stage Check, Look now; also Issues panel | 1 |  |
| B54 | Issues: Fix and report | Issues tab | Issues panel, on the issue | 2 | a limit is broken |
| B55 | Issues: Keep or Refuse a repair | Issues tab | Issues panel, on the issue; also in the chat | 0 | an issue is open |
| B56 | Issues: Dismiss with a reason; Open again | Issues tab | Issues panel, on the issue | 2 | a limit is broken |
| B57 | Issues: Show the element | Issues tab | Issues panel, on the issue | 2 | a limit is broken |
| B58 | Issues: Open the design as it was before; What happened | Issues tab | Issues panel, Repairs | 2 | a repair waits |
| B59 | Ready to submit: Broken, Missing, Not checked | Issues tab | Issues panel, To submit | 1 |  |
| B60 | Repairs, the list | Issues tab | Issues panel, Repairs | 1 |  |
| B61 | Reports: Make report | Reports tab | Report panel; also stage Report | 1 |  |
| B62 | Reports: PDF, Spreadsheet | Reports tab | Report panel, on each report | 2 |  |
| B63 | Planning checks panel (opens by itself when rooms exist) | Left | Issues panel, Layout (opens first, never by itself) | 1 |  |
| B64 | AI: Massing options (number of elements, floors) | Arcazar AI, Work | Stage Massing; also in the chat | 0 |  |
| B65 | AI: Programme from a brief | Arcazar AI, Work | Stage Rooms; also in the chat | 1 |  |
| B66 | AI: Broken rules | Arcazar AI, Work | Stage Check; also in the chat | 1 |  |
| B67 | AI: Report | Arcazar AI, Work | Stage Report; also in the chat | 1 |  |
| B68 | AI: Stop a run | Arcazar AI, Work | Chat bar and open chat | 0 | a run works |
| B69 | AI: Compare side by side; Show on the plan | Arcazar AI, Work | Chat, on each option | 0 | a proposal waits |
| B70 | AI: Keep this; Keep it all the same; Discard all | Arcazar AI, Work | Chat, on each option; strip on the plan | 0 | a proposal waits |
| B71 | AI: Go back to the earlier option | Arcazar AI, Work | Chat, after keeping | 0 | an option was kept |
| B72 | AI: Ask for something else; Earlier work | Arcazar AI, Work | Chat, Earlier work | 0 |  |
| B73 | AI team: the eight agents; Add, Change, Switch an agent | Arcazar AI, Team | Chat, Agents | 0 |  |
| B74 | Connect an assistant: address, token shown once, Copy, End | Arcazar AI, Team | Chat, Agents, Connect an assistant | 1 |  |
| B75 | AI log of each agent | Arcazar AI, Log | Chat, Earlier work, or Log on each agent | 1 |  |
| B76 | Command line filter: Everyone, People, Agents; Exact form | Command line | Activity panel | 1 |  |
| B77 | Properties and Elements as two tabs | Properties | Values at the right, Elements in the rail | 0 |  |
| B78 | Elements table: Needs input, edit, confirm | Properties, Elements | Elements panel | 1 |  |
| B79 | Questions about an element; level reached; target | Properties | Right side, Questions about it | 1 |  |
| B80 | Programme: use a template or start empty | Programme, Area schedule | Programme panel, Areas | 2 |  |
| B81 | Programme: circulation share and totals | Programme, Area schedule | Programme panel, Areas | 2 |  |
| B82 | Room list: add, remove, details (department, storey, tag, notes, clear height) | Programme, Room list | Programme panel, Room list | 2 |  |
| B83 | Room list: import a list (paste or file, match the columns) | Programme, Room list | Programme panel, Room list | 2 |  |
| B84 | Room list: Save as Excel, Save as CSV | Programme, Room list | Programme panel, Room list | 2 |  |
| B85 | Area targets: Rooms, Departments, Storeys; five filters; tolerance | Programme, Area targets | Programme panel, Drawn and asked | 1 |  |
| B86 | Adjacency matrix: A, N, X, F or none for each pair | Programme, Adjacency | Programme panel, Next to | 2 |  |
| B87 | Show, hide, Solo, Set, All | Layers | Layers panel | 1 |  |
| B88 | Search and open a view | Browser | Status line, Levels and views | 1 |  |
| B89 | Site tool forms: Apply, Add a side, Remove the last side | Left, Site panel | Site panel, while a way to enter the plot is chosen | 3 |  |
| B90 | Density: Compact or Comfortable; Reduce motion | Settings | Settings, Appearance | 2 |  |
| B91 | Bye-law database: state, building use, all values, add a newer version | Own page | Rules panel, The bye-law in force, Open the bye-law database | 3 |  |
| B92 | Projects page: list, new project with units, Bye-laws, Sign out | Own page | Project menu, Open another project | 2 |  |
| B93 | Sign in | Own page | Account menu, Sign out | 2 |  |
| B94 | Page for a project that cannot open | Own page | Projects page, a project that cannot open | 3 |  |

## Planned tools (185)

All behind one switch, "Planned tools" in the account menu: 1 click to the menu, 1 to the switch, then they are listed in one panel. The finder (Ctrl+K) finds them by name too.

| Id | Tool | Planned for |
| --- | --- | --- |
| P001 | Command search | B2 |
| P002 | Share | B5.11 |
| P003 | Templates | B2 |
| P004 | Version history and named versions | B1 |
| P005 | Import KML | B1 |
| P006 | Import GeoJSON and CSV | B1 |
| P007 | Underlays from DXF | B2 |
| P008 | Underlays from PDF and images | B2 |
| P009 | IFC as a reference | B3 |
| P010 | Project export | B1 |
| P011 | DXF and PDF drawings | B2 |
| P012 | Print to PDF | B2 |
| P013 | Export IFC | B3 |
| P014 | Export glTF and USD | B3 |
| P015 | Read-only link | B5.11 |
| P016 | Office team and roles | B5.10 |
| P017 | Cut | B1 |
| P018 | Copy | B1 |
| P019 | Paste | B1 |
| P020 | Select all | B2 |
| P021 | Filter | B2 |
| P022 | Copy on the canvas | B1 |
| P023 | Align | B1 |
| P024 | Scale | B1 |
| P025 | Pin | B1 |
| P026 | Split | B1 |
| P027 | Join | B1 |
| P028 | Mirror | B2 |
| P029 | Offset | B2 |
| P030 | Array | B2 |
| P031 | Trim and extend | B2 |
| P032 | Match properties | B2 |
| P033 | Context frame | B1 |
| P034 | Terrain | B1 |
| P035 | Roads and neighbouring buildings | B1 |
| P036 | Spot levels | B1 |
| P037 | Pads | B1 |
| P038 | Sun and shadow | B1 |
| P039 | Wind indication | B1 |
| P040 | Copy | B1 |
| P041 | Align | B1 |
| P042 | Scale | B1 |
| P043 | Pin | B1 |
| P044 | Mirror | B2 |
| P045 | Offset | B2 |
| P046 | Array | B2 |
| P047 | Trim and extend | B2 |
| P048 | Split | B2 |
| P049 | Match properties | B2 |
| P050 | Line | B1 |
| P051 | Polyline | B1 |
| P052 | Arc | B1 |
| P053 | Circle | B1 |
| P054 | Curve | B1 |
| P055 | Ellipse | B1 |
| P056 | Polygon | B1 |
| P057 | Freehand | B1 |
| P058 | Trace the map | B1 |
| P059 | Text note | B2 |
| P060 | Dimension | B2 |
| P061 | Reference line | B2 |
| P062 | Image underlay | B2 |
| P063 | Grid | B4 |
| P064 | L, T and U shapes | B1 |
| P065 | Courtyard | B1 |
| P066 | Round corners | B1 |
| P067 | Chamfer | B1 |
| P068 | Curve an edge | B1 |
| P069 | Taper | B1 |
| P070 | Set back floors | B1 |
| P071 | Push and pull | B1 |
| P072 | Join | B1 |
| P073 | Cut away | B1 |
| P074 | Split a shape | B1 |
| P075 | Link | B1 |
| P076 | Group | B1 |
| P077 | Stack | B1 |
| P078 | Align to | B1 |
| P079 | Distribute | B1 |
| P080 | Adjacency | B1 |
| P081 | Lock | B1 |
| P082 | Zone | B1 |
| P083 | Level | B2 |
| P084 | Core | B2 |
| P085 | Walls | B2 |
| P086 | Floor slab | B2 |
| P087 | Stair | B2 |
| P088 | Roof | B3 |
| P089 | Facade | B3 |
| P090 | New option | B1 |
| P091 | Compare | B1 |
| P092 | Make primary | B1 |
| P093 | Versions | B1 |
| P094 | Wall | B2 |
| P095 | Door | B2 |
| P096 | Window | B2 |
| P097 | Opening | B2 |
| P098 | Floor | B3 |
| P099 | Roof | B3 |
| P100 | Ceiling | B3 |
| P101 | Stair | B2 |
| P102 | Ramp | B3 |
| P103 | Railing | B3 |
| P104 | Lift | B3 |
| P105 | Facade | B3 |
| P106 | Level | B2 |
| P107 | Grid | B4 |
| P108 | Column | B4 |
| P109 | Beam | B4 |
| P110 | Slab | B4 |
| P111 | Foundation | B4 |
| P112 | Reinforcement data | B4 |
| P113 | Connections | B4 |
| P114 | Analytical model | B4 |
| P115 | Export to analysis | B4 |
| P116 | Dimension | B2 |
| P117 | Text | B2 |
| P118 | Tag | B2 |
| P119 | Mark-up | B2 |
| P120 | Sheets and title blocks | B5 |
| P121 | Revisions | B5 |
| P122 | Feasibility and rough cost | B1 |
| P123 | Quantities and bill of quantities | B2 |
| P124 | Clash check and review | B4 |
| P125 | Cost plan and programme | B5 |
| P126 | AI impression | B1 |
| P127 | Cameras | B3 |
| P128 | Sun by date and time | B3 |
| P129 | Materials | B3 |
| P130 | Styles | B3 |
| P131 | AI render from the live view | B3 |
| P132 | Gallery | B3 |
| P133 | High-resolution output and film | B5 |
| P134 | Two stacked | B2 |
| P135 | Three windows | B2 |
| P136 | Four windows | B2 |
| P137 | Plan per level | B2 |
| P138 | Schedules | B2 |
| P139 | Elevations | B3 |
| P140 | Sections | B3 |
| P141 | Saved 3D views | B3 |
| P142 | Levels | B2 |
| P143 | Materials and types | B2 |
| P144 | Office template | B2 |
| P145 | Gates | B2 |
| P146 | Agent settings | B1 |
| P147 | Duct | B5 |
| P148 | Fitting | B5 |
| P149 | Air terminal | B5 |
| P150 | Equipment | B5 |
| P151 | Systems, with heating, ventilation and air conditioning | B5 |
| P152 | Power | B5 |
| P153 | Containment (tray and conduit) | B5 |
| P154 | Lighting | B5 |
| P155 | Outlets | B5 |
| P156 | Data | B5 |
| P157 | Security | B5 |
| P158 | Earthing | B5 |
| P159 | Solar | B5 |
| P160 | Water supply | B5 |
| P161 | Drainage | B5 |
| P162 | Rainwater | B5 |
| P163 | Fixtures | B5 |
| P164 | Tanks | B5 |
| P165 | Gas | B5 |
| P166 | Sprinklers | B5 |
| P167 | Detection | B5 |
| P168 | Escape | B5 |
| P169 | Add a layer | B2 |
| P170 | Composition and quantities | B2 |
| P171 | Chat threads | B1 |
| P172 | Attached files | B1 |
| P173 | Voice | B1 |
| P174 | Type a command | B1 |
| P175 | Billing | B1 |
| P176 | Help and what is new | B1 |
| P177 | Keyboard shortcuts | B2 |
| P178 | Privacy | B1 |
| P179 | Languages other than English | B5 |
| P180 | Payment by credits or own key | B1 |
| P181 | Autonomy and agents | B1 |
| P182 | Knowledge sources | B1 |
| P183 | Image models for renders | B1 |
| P184 | Templates | B2 |
| P185 | Office team and roles | B5.10 |
