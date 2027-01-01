---
id: PLAN-09
title: "Interface"
type: plan
section: 9
status: approved
owner: Prakash
updated: 2027-01-02
summary: "Screen layout, windows, levels and layers on screen, canvas actions, input methods and the visual language; the layout proposal for the field study, what is built whatever the layout, and the agent panel"
read_when: "Building any screen, the design system (B0.5), the agent panel and approval cards (B0.7, B1.11) or touch layouts (B6)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 09; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179) and 2027-01-02 (D-213 to D-219)"
editable_by_agent: false
---
# 09 Interface

The model gets the screen. The approved workspace (D-040) has a top bar, a ribbon of icon tools, docked panels that can be minimised to their headings, and one, two or four linked windows. Everything an agent proposes appears on the canvas where you can see it, change it or refuse it.

> **Revised 2026-12-12 (D-103).** The D-040 workspace is the current layout and stays so. One alternative layout is tested with five practising architects in a field study; the owner decides after it, with D-040 as the baseline (§9.10). The parts that do not depend on the layout, such as the approval cards in three weights, are built regardless (§9.11, §9.12). Detail: `docs/core-build-plan/15-architecture.md` section 18.

> **Amended 2026-12-13 (D-121).** Properties moves from the right dock into the left dock, as a third tab beside Project browser and Layers; the right dock keeps only Arcazar AI, so nothing floats over the model on the right. Figures is hidden by default and opens in the same place when asked for. The 3D window's view cube is made small, sits clear of the model and highlights the face of the current view. These are repairs of built screens, made in B0.18 (`docs/specs/B0/B0.18-tryout-repairs-and-sitting.md`).

> **In force since 2026-12-23 (D-171, D-172, D-176, D-178).** One fixed layout is decided. The page is always whole and still, and no panel covers another. Left, 280 px: Browser, Layers and Properties in one panel (an open site tool stands under it and takes its room), above Figures. Right, 320 px: Rules and Reports in one panel, above Arcazar AI. On a window narrower than 1,240 px, one side is open at a time (D-180). Tools not built yet are hidden behind "Show planned tools". The approved drawings are in `docs/design/screens/`; a screen is done when it matches its drawing. B0.23 builds this layout. Where a dated note on this page says otherwise, this note holds.

> **The new screen, decided on 2026-12-25 (D-196, D-197), not built yet.** The owner chose desktop option C. When it becomes the standard it replaces the layout, the green accent and the switch "Show planned tools" described on this page; until then the present screen stands as written here. **Row 1:** brand, project with File, then the tabs Site, Concept, Architecture, Structure, Mechanical, Electrical, Plumbing and Fire, Annotate, Analyze, Render, View and Manage; at the right undo, redo, Plan, 3D or Both, issues and settings. **Row 2,** the full width: Select, Move and Edit, then the chosen tab's tools in named groups; one key folds it. **Left:** boxes that open one panel each: Site, Views, Layers, Elements, Rooms, Rules, Issues, Reports, Library, Activity. **Right:** Parameters, only while something is chosen. **Foot:** levels, coverage and height with "unverified", and the floor area ratio of the site, not in the first place (D-216), snap, labels, scale, units. **Chat:** floats at the bottom middle; open, it may cover part of the plan, which stays still. Tools not built yet are always in sight, grey and not selectable. The drawing shows the dimmed reference grid. The table of section 9.9 stays the one list of tools: Home goes into Select, Move and Edit, File into the project's menu, and the row "planned tools" of View goes when the switch goes. B0.24 builds the screen; B0.27 adds plot sides with letters, the agents' workspaces, the bye-law form, sizes typed on the model and ghosts.

> **Approved as prototype C2 on 2026-12-25, with changes (D-198).** Text on the drawing has a height in metres from the project's drawing scale and zooms with the building. The letters of the plot sides lie along their sides. The chat grows upwards as one types, is translucent, and has attach, voice and AI settings at its right. One drop-down at the top right takes the place of Plan, 3D and Both and holds plans, elevations, sections, 3D, plan and 3D, and four windows. The box for the 3D view is half its size. **B0.28** brings elevations, sections, a plan for each level, four windows, view settings and layer states forward from B2 and B3, at the depth of today's model. **B0.29** brings the full settings of Arcazar AI. **When no AI is connected (D-199)** the chat says so, invites the person in a small line on its own edge until they answer it, and offers the ways to connect: an assistant they already pay for, on the same computer, or a key; drawing and finding tools go on without one. Two stacked and three windows stay in B2. B0.24 points 10 and 15 change table 9.9, `commands.ts` and its list of phases together, so that each grey entry names B0.28, B0.29 or its later package; when it is built it becomes "now".

## 9.1 Screen layout

Changed by D-040 (2026-12-10). The screen was settled with the owner over three rounds of a working design canvas. The approved screens are kept in `docs/design/workspace-reference/`.

From top to bottom, the screen has a top bar, a ribbon of tabs and tools, the windows on the model and a status bar. Panels are docked at the two sides, and none covers another (D-176). Every panel has a solid heading bar and a glass body through which the drawing shows.

| Part | How it behaves |
| --- | --- |
| **Top bar** | One row, 40 px. The Arcazar brand, the project with a menu to switch project and its save state, command search, undo and redo, Issues, Share, theme, help and the account menu. Share works only when share links arrive in B5.11 (D-110). |
| **Ribbon tabs** | One row, 32 px. File, Home, Site, Concept, Architecture, Structure, Annotate, Analyze, Render, View and Manage, then Mechanical, Electrical, and Plumbing and Fire at the end (D-041). A Modify tab for the selected element appears while something is selected. The panel buttons sit at the right end. |
| **Ribbon tools** | One band, 64 px. Tools are icons only, in two rows per group, with the name on hover. A small diagonal arrow at the bottom right of each group opens every tool of the group with names and phases. Section 9.9 lists them all. |
| **Panel buttons** | Browser, Layers, Properties, Figures, Rules, Reports and Arcazar AI. A button is lit, with an underline, while its panel is open. Browser, Layers and Properties open their tab in the left dock, with Figures below; Rules and Reports open their tab in the right dock, above Arcazar AI (D-172, D-176). |
| **Windows** | One, two or four windows on the same model (section 9.2). A project opens on the plan alone; the 3D view waits in its tab, and "Two windows side by side" shows both (D-171). Each window has a control bar at its foot: scale, level, visual style, snap, and later detail and section box. |
| **Left dock** | 280 px. Browser, Layers and Properties as three tabs of one panel. An open site tool stands under that panel's tabs and takes the room it needs; the panel keeps its tabs and a few rows (D-180). Properties shows the selection as a compact list of editable values. Figures stands below, when asked for (its panel button or the Analyze tab), and covers nothing (D-121, D-176). |
| **Right dock** | 320 px. Rules and Reports as two tabs of one panel, above Arcazar AI (D-172 item 5, D-176; before that, D-121 kept Arcazar AI alone here). The Rules panel answers first: permitted or not, then each limit with its figure, a bar and its clause, a broken one first; then the rest. The Programme is a view, not a panel (B0.18). |
| **Narrow windows** | Under 1,240 px wide, one side is open at a time, so that the model keeps at least half of the width (D-176 item 3, D-180). Opening a panel brings its side forward; the other side comes back as it was. |
| **Panels** | Every panel can be minimised to its heading, closed, and resized by its corner. A closed panel comes back from its button. |
| **Project browser** (its tab reads "Browser", D-176) | Views grouped as in Revit: plans by level, elevations (four by default, more added), sections (named, any number), 3D views, sheets, schedules, types and materials, and linked files. A view opens as a tab in the status bar. |
| **Command line** | A panel docked at the bottom above the status bar, opened from its button or with one key. It lists every action by people and agents, with author, time, plain words, exact form and result, filtered by person, agent or run. Typing commands comes in B1 (D-045). |
| **Status bar** | One row, 28 px. Messages and prompts, the unfinished work and the tool that waits for it (D-152), the active level, snap and units, the open views as tabs, and the one, two or four window switch. |
| **Arcazar AI** | The assistant, at the bottom right, below Rules and Reports (D-176). It grows upwards to half the screen and then scrolls, and shrinks to a single line for typing. Its settings open from its heading. |
| **Issues** | A badge in the top bar counts the open issues from the self-audit. Each opens with its evidence and a Fix and report button, in a panel at the right beside Rules and Reports, with Ready to submit and the repairs (D-187). See Self-audit, issues and repair. |
| **Later tools** | Tools of later phases are hidden until the person switches on "Show planned tools" (D-172 item 6, which amends D-040). Shown, they are greyed, say on hover or when pressed when they arrive, and do nothing (D-176 item 6). |
| **Three states** | Open: panels showing. Collapsed: only the bars and the windows, with one key. View only: nothing but the model, for studying and presenting. |
| **Fit to what is visible** | Zoom-to-fit keeps the drawing clear of whatever panels are open, so nothing sits hidden behind one. |
| **Settings** | A settings page for the application (account, appearance with each person's own annotation settings (D-165), units, shortcuts, notifications, privacy, backup and restore, help), for Arcazar AI (model, the person's own keys, connections, limits) and for the office (templates, team). |

> **One caution from another tool.** Figma tried floating panels in the test version of its 2024 redesign and went back to fixed panels. Here panels are docked, keep clear of the fitted view, and can be minimised to their headings. Nothing floats over the canvas except ghosts, rule halos, grips, annotations when they are switched on (D-165) and the selection bar. The layout as a whole is tried with five practising architects in the field study (§9.10).

## 9.2 Windows and moving through the model

| Feature | What it does |
| --- | --- |
| **Up to four windows** | Layouts of one, two side by side, two stacked, three and four. Drag the dividers to resize. |
| **Any view in any window** | Plan, ceiling plan, section, elevation, 3D, sheet, schedule or render preview. A typical set is plan, 3D, a section and an elevation. |
| **Linked** | Select an element in one window and it highlights in all. Edit it in one and the others follow at once. |
| **Live section** | Drag the section line in the plan window and the section window redraws as it moves. |
| **Maximise** | Double-click a window's label to fill the screen with it. Double-click again to return to the layout. |
| **Orbit** | Turn, pan and zoom the 3D model, with a view cube and saved views. The view cube is small, sits clear of the model and highlights the face of the current view (top, bottom, front, back, left or right), so it is always plain which side is being looked at (D-121). Pan and orbit are separate controls: pan holds the view and moves it sideways without turning the model (the camera's look direction stays, its target moves); orbit turns the model (D-122 item 5, built in B0.18). |
| **Walk through** | Move through the building at eye height, 1.6 m, up stairs and through doors. A small plan shows where you are. Click a spot on the plan to go there. |
| **From walk to film** | A walk can be recorded as a camera path and sent to the render studio. |
| **One model behind all of it** | The windows share one model and one copy of its geometry on the graphics card. Each draws only what its own view needs. |

## 9.3 Levels and layers on screen

| Rule | How it works |
| --- | --- |
| **One active level** | Plans show and edit one level at a time. The level chip switches it. Other levels can show as a faint underlay. The 3D window can show one level, a range or all. |
| **One active layer** | New work goes on one layer at a time. Choosing a tool sets it for you: drawing a door makes Architecture, Openings, Doors the active layer. |
| **The tree opens as you go** | Select Architecture and its sublayers appear. Select Services and you see mechanical, electrical, plumbing and fire. Select Electrical and you see lighting, power outlets, containment and the rest, each with its own sub-sublayers. The full tree is under Disciplines and review. |
| **Solo, set or all** | Solo shows only the active layer. All shows the whole model. Set shows the layers you tick, at any depth, and can be saved by name, such as "Structure with services". |
| **Others as ghosts** | Layers that are visible but not active can be drawn faint and locked, so they guide the work without being disturbed. |
| **Add by hand** | A plus button adds a level above, below or between, or a layer at any depth. Levels can be renamed, reordered, copied and given a height. |
| **Add by asking** | "Add two typical floors above level 4." "Make a sublayer for solar water heating under plumbing." "Create a 200 AAC wall type with texture paint." The agent makes it and shows it for approval. |
| **The same for everything else** | Materials, element types, view sets, drawing sheets and render scenes are all added the same two ways: a plus button, or a request. |

## 9.4 How you work on the canvas

| Action | What you do | What happens |
| --- | --- | --- |
| **Direct manipulation** | Drag an element, a wall, a handle or an edge | Live dimensions follow the pointer. Type a number to be exact. Rules re-check as you move. |
| **Draw** | Lines, polylines, arcs, rectangles and freehand strokes | A stroke becomes whatever the active tool makes: a boundary, a wall, a road, a zone. |
| **Split and merge** | Draw a line across a zone, room or slab. Hold a key to cut several times. | The area divides into parts that keep their properties. Selected parts can become pads, rooms or zones. |
| **Define a surface** | Click a face, or draw a region on one | The region becomes a surface with its own finish, such as a tiled dado or a feature wall, and it measures itself. |
| **Apply a material** | Pick a material and click faces, rooms or elements | The composition updates, quantities and cost follow, and the viewport shows the result. |
| **Mark up** | Pen, cloud, arrow, text, dimension, photo or voice note | Mark-ups pin to elements and become issues that people or agents can act on. |
| **Point and speak** | Hover or select, then talk: "make this 230 brick", "move these two metres north" | "This" means what you are pointing at. The change appears as a ghost for you to accept. |
| **Chat** | Type a request or a question | Answers refer to elements you can click. Changes arrive as proposals on the canvas. |
| **Scrub time** | Drag the history bar | The model rewinds. Branch a new option from any earlier moment. |
| **Unfinished work** | Choose another tool, or press Escape, with an outline, a room or typed sides still open | The work is kept and the tool asked for waits in a queue. Escape pressed twice, or Discard, drops the open piece (D-151, D-152, B0.19). |
| **Annotate the plan** | One switch beside Snap in the plan's bar | Names and figures of elements, rooms and plot sides show, never one over another. Off by default; what shows and how large is each person's own setting (D-165, B0.21). |

## 9.5 Mouse, touch and pen

| Intent | Mouse and keyboard | Touch | Pen |
| --- | --- | --- | --- |
| **Pan** | Middle-button drag, or Space and drag | Two-finger drag | Fingers move the view while the pen draws |
| **Zoom** | Wheel | Pinch | Pinch |
| **Orbit in 3D** | Right-button drag | One-finger drag on empty space | One-finger drag |
| **Select** | Click, or drag a box | Tap. Double-tap empty space to clear. | Tap |
| **Pick something small** | Hover highlights it. Tab steps through overlapping elements. | Touch and hold opens a magnified picker | Hover, where the device supports it |
| **Modify** | Drag a handle, or type a number | Drag a handle. Handles are enlarged, and a number pad opens for exact sizes. | Drag a handle |
| **Draw** | Click points, with snapping | Tap points, with a magnifier above the fingertip | Draw directly on the surface |
| **More actions** | Right-click | Two-finger tap | Two-finger tap |
| **Walk through** | W, A, S, D keys and mouse look | A thumb pad to move, drag to look | Thumb pad |
| **Speak** | Hold a key | Hold the microphone button | Hold the microphone button |

The application is built on one input system for mouse, touch and pen from the start. On a touch screen the controls already grow to 44 pixels (D-178 item 3, B0.23). Full touch and pen layouts are phase B6. The touch-and-hold picker, two-finger tap and double-tap follow what Onshape already uses on phones and tablets. The exact mapping is tested with users before it is fixed.

## 9.6 Visual language and design method

- **Neutral and quiet**: A charcoal dark theme and a paper-light theme, with no tinted backgrounds. The model is the only colourful thing on the screen.
- **Translucent, borderless panels**: Soft blur and a soft shadow instead of lines. Panels fade further while you are drawing somewhere else.
- **Three themes**: Dark (the default), off-white light, and wireframe, which is the dark interface with the model see-through and every edge drawn (D-040).
- **One accent colour, green**: Solid green for the active tool, light see-through green for whatever is chosen in a list or panel, and a green outline on the selected object. Dark `#3CCB8F`, light `#1A7F56` (D-040). Orange is kept for rule warnings and nothing else; in the light theme it is `#a04d00` (D-176 item 8).
- **Solid headings, glass bodies**: Every panel has a solid heading bar and a 50% glass body with a light blur, so the drawing shows through.
- **Compact controls**: Icon tools with names on hover, small editable value boxes, pop-ups and a command palette instead of standing lists. Everything can be reached by keyboard and by voice.
- **A design system first**: Colours, type, spacing, panels and controls are defined once in phase B0. Every screen is built from those parts, so the application stays consistent as it grows. The parts are our own, in `apps/web/src/design/`, and a lint rule refuses a screen that writes its own. Base UI (MIT) may still come, inside `web.design` only, for dialogs, pop-ups, search lists and messages (D-172 item 7, D-178).
- **Design skills in every interface session**: Before any screen is written, the session loads a design skill: Anthropic's frontend-design skill and the community UI UX Pro Max skill, a searchable library of styles, palettes, type pairings and interface guidelines under the MIT licence. Our own design system file overrides both.
- **Tested, not assumed**: The workspace and its one alternative are tried with five practising architects in the field study (§9.10). Window layouts and touch gestures are tried with working architects in every phase (plan 12).

## 9.7 Ideas that go beyond today's tools

- **Ghost proposals**: Agent suggestions appear as translucent geometry in place. Accept the whole proposal or one element at a time.
- **Rule halos**: A failing rule glows on the element that breaks it, with the clause and, where the core can compute one, a fix one tap away (a core fix, §9.11).
- **Synced 2D and 3D**: Plan and model side by side. Select or edit in either and the other follows instantly.
- **Option cards with differences**: Each alternative is a card showing what differs from the current design: area, cost, rules, sunlight.
- **Agent lanes**: See what an agent is doing, pause it, redirect it or take over its branch, without leaving the canvas. The agent team of B0.7 runs up to four tasks side by side, each on its own option; two options are never merged (D-166; `docs/core-build-plan/08-agents-context-and-audit.md` §8.8).
- **Ask the element**: Tap anything and ask about it: why it is this size, what it costs, what depends on it.
- **Explain the proposal**: Every agent proposal comes with its reasoning and the rules it satisfied, in plain language.
- **Extensions**: Third parties add tools, skills and rule packs through the same interface the built-in agents use.

## 9.8 On every device

- **Desktop application** (First · B0 to B5): Installed on the person's computer, in its own window (D-213): full drafting, split views, all panels. Every phase is built and proven here first.
- **Tablet** (Then · B6): Touch and pen drafting, mark-up on site, voice.
- **Phone** (Then · B6): Hands-free: direct an autonomous run by voice, then review, compare options, mark up and approve within the phone's limits: a phone may pause, stop, answer a question and choose between option cards for non-statutory decisions; it never Keeps a proposal with statutory changes, never Confirms a rule value and never Issues. Detailed drafting is not a phone task.

> **About the two reference recordings.** Both show Autodesk Forma, Autodesk's commercial cloud tool for early site design: project set-up from a map, free data layers, laying out proposals by dragging, sun analysis, and splitting a zone by drawing lines. Each of those is in this plan and taken further with rule checks, agents and voice. Autodesk Forma is a different product from the open-source Rust kernel of the same name, which is one reason this product has its own name.


## 9.9 Every tool, by tab, with the phase it arrives in

Added by D-042 (2026-12-10). This is the single list that later specifications take their controls from. Every control is bound to a core command, a named query or a named screen action, and each of those is an agent tool (D-045). Each tool appears on screen from B0.5. Until its phase, it is hidden behind "Show planned tools"; shown, it is greyed, says when it arrives, and does nothing (D-040, D-172 item 6). On the new screen it is always shown, greyed (D-196 item 4). The label B1, B2 and so on beside a tool is its name on the present screen. Release 1 brings many of them forward, as § 12.2 of `docs/core-build-plan/12-phases-and-packages.md` says; a label changes here and in the code together, when its package is built. "Now" means B0.5. The order inside a group is the order on screen. The first two rows of each group show without opening it.

**Top bar and File**

| Group | Tools |
| --- | --- |
| Top bar | Project switcher, save state, undo, redo, theme, help, account: now. Issues: B0.9 (built). Arcazar AI: B0.7. Command search: B2. Share: B5.11. |
| File: project | New project, Open project, Recent projects, Project settings, Close project: now. Templates: B2. |
| File: versions | Version history and named versions: B1. |
| File: import | DXF plot: now. KML, GeoJSON and CSV: B1. Underlays from DXF, PDF and images: B2. IFC as a reference: B3. |
| File: export | Feasibility report: B0.8. Project export: B1. DXF and PDF drawings, print to PDF: B2. IFC, glTF and USD: B3. |
| File: share | Read-only link: B5.11. Office team and roles: B5.10. |

**Home**

| Group | Tools |
| --- | --- |
| Clipboard | Cut, Copy, Paste: B1. |
| Select | Select: now. Select all, Filter: B2. Menu on a right click: B1. |
| Modify | Move, Rotate, Stretch, Delete: now. Copy on the canvas, Align, Scale, Pin, Split, Join: B1. Mirror, Offset, Array, Trim and extend: B2. Match properties: B2. |
| Measure | Measure: now. |

**Site**

| Group | Tools |
| --- | --- |
| Location | Search an address, Coordinates, Drop pin, North: now. |
| Plot | Trace on the map, Sides and angles, Bearings and distances, Import a DXF plot, Move plot: now. |
| Edges | Edge roles and road widths: B0.6. |
| Rules | Rule sheet, Envelope: B0.6. Bye-law database: now. |
| Context | Context frame, terrain, roads and neighbouring buildings, landscape and parking: B1. |
| Terrain | Spot levels, pads: B1. |
| Climate | Sun and shadow, wind indication: B1. |

**Concept**

| Group | Tools |
| --- | --- |
| Edit | Select, Move, Rotate, Delete, Measure: now. Copy, Align, Scale, Pin: B1. Mirror, Offset, Array, Trim and extend, Split, Match properties: B2. |
| Sketch | Box, Bubble, Free shape, Import a DXF drawing: now. Line, Polyline, Arc, Circle, Curve, Ellipse, Polygon, Freehand, Trace the map: B1. Text note, Dimension, Reference line, Image underlay: B2. Grid: B4. |
| Shape | Move a corner: now. L, T and U shapes, Courtyard, Round corners, Chamfer, Curve an edge, Taper, Set back floors, Push and pull, Join, Cut away, Split a shape: B1. |
| Relate | Link, Group, Stack, Align to, Distribute, Adjacency, Lock: B1. |
| Promote to | Block: now. Zone: B1. Level: B2. Room: now. Core, Walls, Floor slab, Stair: B2. Roof, Facade: B3. |
| Program | Area schedule, Room list, Area targets, Adjacency matrix: now. |
| Options | New option, Compare, Make primary: B1. Versions: B1. |

*Added 2026-12-10 (D-073, D-075).* The planning grid, the Program tools and rooms as flat coloured outlines on a level arrive earlier, in B0.12. The phases in these tables, and the ribbon that is checked against them, are brought forward when B0.12 is built.

*Amended 2026-12-11 (D-102 item 1), B0.12 module E.* Program: Area schedule, Room list, Area targets and Adjacency matrix brought forward to now. Each opens the Programme panel at its tab.

*Amended 2026-12-12 (D-102 item 1), B0.12 module F.* Promote to: Room, Architecture > Build: Rooms and areas (a room drawn as a rectangle on a level) and Architecture > Datum: Grid brought forward to now. Sketch > Grid and Structure > Grid stay B4.

**Architecture, Structure and Annotate**

| Tab | Groups and tools |
| --- | --- |
| Architecture | Build: Wall, Door, Window, Opening: B2. Floor, Roof, Ceiling: B3. Rooms and areas: now. Furniture and fixtures: B2. Circulation: Stair: B2; Ramp, Railing, Lift: B3. Facade, Curtain wall: B3. Datum: Level: B2; Grid: now. |
| Structure | Grid, Column, Beam, Slab, Foundation, Reinforcement data, Connections, Analytical model, Export to analysis: B4. |
| Annotate | Dimension, Text, Tag, Mark-up, Keynotes: B2. Sheets and title blocks: B5. Revisions: B5. |

**Analyze, Render, View and Manage**

| Tab | Groups and tools |
| --- | --- |
| Analyze | Figures: now. Rule check: B0.6. Report: B0.8. Issues: B0.9. Feasibility and rough cost: B1. Quantities and bill of quantities: B2. Clash check and review, Exchange of issues with consultants: B4. Cost plan and programme: B5. Comments and review by others: B5.12. |
| Render | AI impression: B1. Cameras, sun by date and time, materials, styles, AI render from the live view, gallery: B3. High-resolution output and film: B5 (D-047). |
| View | Windows: one, two side by side: now; two stacked, three: B2; four: B0.28. Views: plan of the ground level, 3D view: now; plan per level, schedules: B2; elevations, sections: B0.28; saved 3D views, walk through, cut box: B3; section line, elevation line: B0.28. Visual style: shaded, wireframe: now; saved looks: B1. Panels: browser, layers, properties, figures, rules, reports, Arcazar AI, status bar, planned tools: now. Annotations: show annotations, annotation settings: now. Screen state: open, collapsed, view only: now. |
| Manage | Project information and units: now (units chosen once from one drop-down of unit systems, areas following, D-122 item 3). Location: now. Levels, materials and types, office template, gates, building status (existing, proposed, demolished): B2. Agent settings: B1. |

**Services, last (D-041)**

| Tab | Groups and tools |
| --- | --- |
| Mechanical | Duct, fitting, air terminal, equipment, systems, including heating, ventilation and air conditioning: B5. |
| Electrical | Power, containment (tray and conduit), lighting, outlets, data, security, earthing, solar: B5. |
| Plumbing and Fire | Water supply, drainage, rainwater, fixtures, tanks, gas, sprinklers, detection, escape: B5. |

**Panels**

| Panel | Contents and phase |
| --- | --- |
| Project browser | Views by kind, with search: now. Kinds beyond the ground plan and one 3D view: as View above. |
| Layers | The tree of section 7.1, three deep, with show and hide, solo, set and all: now for the layers that hold something; others greyed with their phase. Adding, renaming and moving layers: B2. |
| Properties | The selected object's values, each editable where the core allows: now. Composition and quantities: B2. Change with AI: B0.7. |
| Figures | Plot area, footprint, built-up area, coverage, floor area ratio achieved: now. Limits from the rule sheet: B0.6. |
| Arcazar AI | Ask, with the agents' work, team and log: B0.7. Connections to outside assistants through their own subscriptions: B0.7 (D-148). Chat threads: B1. Attached files: B1. Voice: B1. |
| Command line | Every action, live, with author, time, plain words, exact form and result; filters; select the object an entry touched: now. Typed commands with completion, revert one action: B1. Links to agent run audits: B0.9 (D-045). |

**Settings**

| Section | Items and phase |
| --- | --- |
| Application | Appearance (theme, density, reduced motion), units and number formats: now. Account: now (from B0.4's sign-in). Notifications: B0.9. Billing: B1. Help and what is new: B1. Keyboard shortcuts: B2. Privacy: B1. Languages other than English: B5. |
| Arcazar AI | Model and keys, limits and usage: B0.7. Payment by credits or own key: B1 (an open owner decision in 12.7). Autonomy and agents: B1. Knowledge sources: B1. Image models for renders: B1 (D-047). |
| Office | Templates: B2. Office team and roles: B5.10. |

*Note 2026-12-28 (B0.29, D-198).* The rows above are those of the present screen. On the new screen the settings are one page in five groups: **You** (account, notifications), **Application** (appearance, units, and the planned rest), **Drawing** (labels, snapping), **Arcazar AI** and **Office**. Arcazar AI has, working now: Overview, Providers and keys (Anthropic), Models, Spending and limits, Agents, Approvals (what is locked), Tools and permissions, Tool servers (MCP), Outside assistants, Knowledge (the bye-law in force), Chat, History, Privacy, Log. Planned there, in grey: keys of OpenAI, Google and OpenRouter (B1.30); Suggest or Propose (B1.11); own files (B1.12); voice (B1.14); Skills and memory (B1.30). Images and renders waits for the boards (B1.17, optional) or B3. The rows Billing and Payment by credits of the table name nothing that will be built: the application has no prices, credits or billing (D-213). They leave the table and the code together. A search finds each by everyday words.

*Note 2026-12-23 (D-179, D-180).* The table and the ribbon registry were changed together in B0.23 step 4: connections to outside assistants were built in B0.7 and stand in the Team tab of Arcazar AI, reachable from this computer only (D-148, D-170); chat threads (B1.14), attached files (B1.12) and voice (B1.14) have rows of their own; Rules and Reports have panel buttons; the bye-law database and the annotations have their rows. The panel named "Project browser" above has the tab "Browser" (D-176).

Tools the adopted plan adds, each entered in this table (and in the ribbon registry) by the package that builds it, so the table always matches the screen: **Suggest or Propose for each run** under Settings > Arcazar AI (B1.11, D-179); **Clash check and review of consultants' models** as the new name of Clash check and review (B4). **Added 2026-12-25 (B0.24 R34, D-198):** the planned tools that the plan promised and this table did not name stand in it now, so that the new screen can show them grey: menu on a right click, landscape and parking, furniture and fixtures, curtain wall, keynotes, exchange of issues, comments and review by others, walk through, cut box, saved looks, building status. Furniture and fixtures come in B1.24 (D-213); landscape has no package and keeps the phase of its design step. Four windows, elevations and sections moved to B0.28 (D-198). Two phases moved by D-110 and were changed in the table and the registry together in B0.18 (D-114 item 10, D-125 item 3): File > share > Read-only link and the top bar's Share are B5.11; Team and roles under File > share and under Settings > Office are B5.10, as "Office team and roles". Two more rows of the table will change when their packages are built: command search and keyboard shortcuts move to B1 (B1.14, IMP-142) from B2; "Languages other than English" is deferred to a trigger (`docs/core-build-plan/12-phases-and-packages.md` § 12.8), although the table says B5. Each changes in the table and the registry together, when its package is built.

## 9.10 The one layout proposal, for the field study

The workspace approved in D-040 is the current layout: a 40 px top bar, ribbon tabs with icon-only tools, docked panels left and right (since D-176: Browser, Layers and Properties as tabs on the left above Figures; Rules and Reports as tabs on the right above Arcazar AI), one, two or four linked windows and a 28 px status bar. It was approved after three rounds of review, and it is built; B0.23 is moving the panels to the places of D-176. Nothing else has evidence from use.

**Since D-191 (2026-12-25)** the owner chooses a new screen from three working prototypes (B0.24). He chose desktop option C (D-196). The study still runs later, on that screen.

One alternative is shown to **five practising architects from small UP offices**, as a paper or clickable prototype beside the built D-040 workspace. The owner decides after the study, with D-040 as the baseline (FO-8, `docs/core-build-plan/12-phases-and-packages.md` § 12.7). Until then `web.shell` stays as D-040 approved it, with the view cube change of D-121 and the one layout of D-172 and D-176.

| Part | The proposal |
| --- | --- |
| Frame, sized for screens of 1280 × 720, 1536 × 864 and 1920 × 1080 CSS pixels | 48 px mode rail, 40 px top bar, 36 px tool strip, 240 px left panel, one 320 px right column with tabs (Properties, Agent, Parameters, History), 28 px status bar holding the counters. The baseline it is compared with is the layout of D-176 (left 280 px, right 320 px) |
| Modes | A mode is what the person is doing; it changes the tools and the panel contents. Modes appear by phase, up to nine by B4; a mode shows only tools that work, never greyed icons |
| Lens | A saved view template (visibility, graphics overrides and a counter set) on top of plan 07's layer model, which stays. Changing mode never changes the lens |
| Panels | Docked only. Nothing floats over the canvas |
| Windows | One, two or four linked windows (D-040); a window can pop out to a second monitor |
| Colour | This plan's rule stands: no tinted backgrounds; orange for rule warnings and nothing else. A status colour is never used for a discipline |

The study gives six tasks: enter a brief and get a first layout on a UP plot; fix a setback breach; move a wall and see drawings, areas and quantities update; run an agent to produce a drawing set and approve it; coordinate a clash between a beam and a duct with a consultant; issue Revision B of a drawing set. It records where each person fails or hesitates on each layout, and the screen size and scaling of each person's own machine. It does not pick a winner by stopwatch. The frame drawn to scale, the canvas sizes at each screen and the table of modes by phase are in `docs/core-build-plan/15-architecture.md` section 18.2.

## 9.11 What is built whatever the layout

These do not wait for the layout decision. Each arrives in B1.14 unless stated.

| Item | What it is |
| --- | --- |
| Impact popover | After any direct edit: areas changed, checks changed, sheets affected, and the quantity and cost difference for the last group of changes |
| Core fixes | Where a failed check has a remedy the core can compute (move to the setback line, widen a door to the minimum), the marker offers it as your own previewed command: no agent, no approval, ordinary undo |
| Approval in three weights | **Keep** (a model change with no statutory result made worse: one click, undo as a group). **Confirm** (an input the checks rest on, or a Keep that makes a statutory result worse: the card restates the value and its consequence). **Issue** (anything that leaves the office: a declaration; on the computer, never on a phone; a new revision supersedes). Heavy approvals carry the person's signature; a passkey comes only with hosting (B1.20). A signature proves presence, not understanding. B1.11; the first option cards arrived with the agent team in B0.7 (§9.12) |
| The proposal card | Top to bottom: what got worse (computed by the core); what was not checked; what changed; the visual; the grouped change list, statutory groups first; the agent's note, marked "not verified"; buttons Discard, Review later, Keep. No "approve all". A card expires after 7 days without deciding anything: nothing is applied, the sealed branch is kept, and a fresh card is issued on request |
| Words | Never "compliant", "approved" or a bare "pass". The screen says "no breach found in N checks of pack X (assurance A2)", with a link to what was not checked |
| Feet-and-inches entry | Length entry accepts feet and inches (for example `12'6"` or `12-6`) and converts on entry; stored values stay metric. Units are chosen once: the projects page and Project information offer one drop-down of unit systems (metres, centimetres, millimetres, feet and inches; no separate Feet), and areas and plot areas follow it, square metres for the metric ones and square feet for feet and inches (D-122 item 3, D-125, built in B0.18). In a project in feet, the plot is typed in feet and inches too, read by the core (D-176 item 7) |
| Language | The interface and the agent work in English. Devanagari on sheets comes with the sanction set (B2.7), tested in PDF and DXF. Translating the interface waits for the first user who asks; all interface strings are kept translatable from now |
| No-graphics page | On start, the application tests for a hardware WebGL2 context; if there is none, a plain page says so |
| Phone limits | A phone may pause, stop, answer a question and choose between option cards for non-statutory decisions. It never Keeps a proposal with statutory changes, never Confirms a rule value, never Issues (B6) |

**Approval count.** Target (an estimate, not measured): a house to LOD 300 in no more than eight approvals, at most three of them Confirm. The evidence on approval fatigue is an analogy only: 93% of permission prompts were accepted in coding tools (Anthropic Engineering, 25 March 2026; 97% in its August 2026 announcement), which is not a measurement of statutory approvals.

## 9.12 The agent panel

**In force since D-166 and D-175.** B0.7 built the first form of this panel, with three tabs: Work, Team and Log. A supervised team works on options; each option is a card with its figures and what it breaks. Keep makes that option the current one, and asks a second time when the option breaks a rule or when the current option changed since the run began. Go back undoes a Keep until another option is current. Discard drops an option. At a limit the task ends with a report, and the work so far is offered as "not finished". B0.23 adds the comparison of options side by side. What follows is the full design; the parts not named here come with B1.11, B1.13 and B1.14.

The Agent panel (`web.chat`) holds, top to bottom: the run header (task, state, Suggest or Propose from B1.11, cost so far against the cap), the cards, and the input. The full design is in `docs/core-build-plan/15-architecture.md` section 18.3; the agent rules behind it are in `docs/core-build-plan/08-agents-context-and-audit.md` §8.8 to §8.12.

- **One control: Suggest or Propose** (B1.11, D-179). Suggest (T0): the agent explains and writes nothing. Propose (T1, the default): the agent works on a branch and a person decides. No slider. Applying without asking (T2) is an allow-list in settings, from B2 at the earliest; a signed delegation grant (T3) arrives in B4 at the earliest.
- **Fewer interruptions.** Core fixes need no approval. The plan card is skipped when the plan is one task inside the selection and the estimate is under ₹50. In a pipeline run (from B1) the brief and the boundary are confirmed once, together, at the start, with the rule values shown beside them; an unconfirmed value is marked and stops nothing (D-215). Content a person has just decided is not approved again.
- **Other cards.** A plan card (goal, design-intent values, steps, the estimate in rupees); a decision card (from B1: candidates side by side in the core's order, with the weights shown); a budget card (reaching the cap pauses the run and asks "raise the cap?"; it never kills it).
- **A running task** has Pause, Redirect (a message to the run) and Take over (open the task's branch). A stale badge shows when a person has edited inside the task's scope.
- **Ghosts.** One task at a time, or the sealed proposal; at most three overlays. Changes are shown by colour, pattern and glyph, never by colour alone.
- **The daily digest.** At the end of each day and at the next sign-in, a list of everything kept that day, by run, with the counters before and after and a one-click "undo this run", with dependants shown. More than five approvals in ten minutes brings up a summary of what was just approved before the next card opens.
- **Stage gates** (plan 02) keep their modes Off, Advisory (the default) and Required. A gate mode never switches off the approval of an agent's proposal. A statutory acknowledgement is recorded at Issue.
- **Components only.** Agents return structured data that our own components draw as cards, tables, chips and markers. Never free HTML or script.
