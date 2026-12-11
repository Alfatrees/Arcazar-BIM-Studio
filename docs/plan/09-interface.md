---
id: PLAN-09
title: "Interface"
type: plan
section: 9
status: approved
owner: Prakash
updated: 2026-12-12
summary: "Screen layout, windows, levels and layers on screen, canvas actions, input methods and the visual language"
read_when: "Building any screen, the design system (B0.5) or touch layouts (B6)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 09"
editable_by_agent: false
---
# 09 Interface

The model gets the screen. Navigation is one thin bar, tools float in a dock, and panels appear when called and get out of the way. Everything an agent proposes appears on the canvas where you can grab it, change it or refuse it.

## 9.1 Screen layout

Changed by D-040 (2026-12-10). The screen was settled with the owner over three rounds of a working design canvas. The approved screens are kept in `docs/design/workspace-reference/`.

From top to bottom, the screen has a top bar, a ribbon of tabs and tools, the windows on the model and a status bar. Panels are docked at the two sides over the windows. Every panel has a solid heading bar and a glass body through which the drawing shows.

| Part | How it behaves |
| --- | --- |
| **Top bar** | One row, 40 px. The Arcazar brand, the project with a menu to switch project and its save state, command search, undo and redo, Issues, Share, theme, help and the account menu. |
| **Ribbon tabs** | One row, 32 px. File, Home, Site, Concept, Architecture, Structure, Annotate, Analyze, Render, View and Manage, then Mechanical, Electrical, and Plumbing and Fire at the end (D-041). A Modify tab for the selected element appears while something is selected. The panel buttons sit at the right end. |
| **Ribbon tools** | One band, 64 px. Tools are icons only, in two rows per group, with the name on hover. A small diagonal arrow at the bottom right of each group opens every tool of the group with names and phases. Section 9.9 lists them all. |
| **Panel buttons** | Project browser, Layers, Properties, Figures and Arcazar AI. A button is lit, with an underline, while its panel is open. |
| **Windows** | One, two or four windows on the same model (section 9.2). Each window has a control bar at its foot: scale, level, visual style, snap, and later detail and section box. |
| **Left dock** | Project browser and Layers as two tabs of one panel, with Figures below. |
| **Right dock** | Properties of the selection as a compact list of editable values, with Arcazar AI below. |
| **Panels** | Every panel can be minimised to its heading, closed, and resized by its corner. A closed panel comes back from its button. |
| **Project browser** | Views grouped as in Revit: plans by level, elevations (four by default, more added), sections (named, any number), 3D views, sheets, schedules, types and materials, and linked files. A view opens as a tab in the status bar. |
| **Command line** | A panel docked at the bottom above the status bar, opened from its button or with one key. It lists every action by people and agents, with author, time, plain words, exact form and result, filtered by person, agent or run. Typing commands comes in B1 (D-045). |
| **Status bar** | One row, 28 px. Messages and prompts, the active level, snap and units, the open views as tabs, and the one, two or four window switch. |
| **Arcazar AI** | The assistant, at the bottom right of the right dock. It grows upwards to half the screen and then scrolls, and shrinks to a single line for typing. Its settings open from its heading. |
| **Issues** | A badge in the top bar counts the open issues from the self-audit. Each opens with its evidence and a Fix and report button. See Self-audit, issues and repair. |
| **Later tools** | Tools of later phases are shown greyed. They say on hover when they arrive and do nothing when used (D-040). |
| **Three states** | Open: panels showing. Collapsed: only the bars and the windows, with one key. View only: nothing but the model, for studying and presenting. |
| **Fit to what is visible** | Zoom-to-fit keeps the drawing clear of whatever panels are open, so nothing sits hidden behind one. |
| **Settings** | A settings page for the application (account, appearance, units, shortcuts, language, notifications, privacy, billing, help), for Arcazar AI (model, payment, connections, limits) and for the office (templates, team). |

> **One caution from another tool.** Figma tried floating panels in the test version of its 2024 redesign and went back to fixed panels. Here panels are docked, keep clear of the fitted view, and can be minimised to their headings. Docked against floating panels is still tried with working architects in B2.

## 9.2 Windows and moving through the model

| Feature | What it does |
| --- | --- |
| **Up to four windows** | Layouts of one, two side by side, two stacked, three and four. Drag the dividers to resize. |
| **Any view in any window** | Plan, ceiling plan, section, elevation, 3D, sheet, schedule or render preview. A typical set is plan, 3D, a section and an elevation. |
| **Linked** | Select an element in one window and it highlights in all. Edit it in one and the others follow at once. |
| **Live section** | Drag the section line in the plan window and the section window redraws as it moves. |
| **Maximise** | Double-click a window's label to fill the screen with it. Double-click again to return to the layout. |
| **Orbit** | Turn, pan and zoom the 3D model, with a view cube and saved views. |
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
| **Direct manipulation** | Drag a block, a wall, a handle or an edge | Live dimensions follow the pointer. Type a number to be exact. Rules re-check as you move. |
| **Draw** | Lines, polylines, arcs, rectangles and freehand strokes | A stroke becomes whatever the active tool makes: a boundary, a wall, a road, a zone. |
| **Split and merge** | Draw a line across a zone, room or slab. Hold a key to cut several times. | The area divides into parts that keep their properties. Selected parts can become pads, rooms or zones. |
| **Define a surface** | Click a face, or draw a region on one | The region becomes a surface with its own finish, such as a tiled dado or a feature wall, and it measures itself. |
| **Apply a material** | Pick a material and click faces, rooms or elements | The composition updates, quantities and cost follow, and the viewport shows the result. |
| **Mark up** | Pen, cloud, arrow, text, dimension, photo or voice note | Mark-ups pin to elements and become issues that people or agents can act on. |
| **Point and speak** | Hover or select, then talk: "make this 230 brick", "move these two metres north" | "This" means what you are pointing at. The change appears as a ghost for you to accept. |
| **Chat** | Type a request or a question | Answers refer to elements you can click. Changes arrive as proposals on the canvas. |
| **Scrub time** | Drag the history bar | The model rewinds. Branch a new option from any earlier moment. |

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

The web application is built on one input system for mouse, touch and pen from the start, so pan, zoom and select already work in a tablet browser. Full touch and pen layouts, with controls no smaller than 44 pixels, are phase B6. The touch-and-hold picker, two-finger tap and double-tap follow what Onshape already uses on phones and tablets. The exact mapping is tested with users before it is fixed.

## 9.6 Visual language and design method

- **Neutral and quiet**: A charcoal dark theme and a paper-light theme, with no tinted backgrounds. The model is the only colourful thing on the screen.
- **Translucent, borderless panels**: Soft blur and a soft shadow instead of lines. Panels fade further while you are drawing somewhere else.
- **Three themes**: Dark (the default), off-white light, and wireframe, which is the dark interface with the model see-through and every edge drawn (D-040).
- **One accent colour, green**: Solid green for the active tool, light see-through green for whatever is chosen in a list or panel, and a green outline on the selected object. Dark `#3CCB8F`, light `#1A7F56` (D-040). Orange is kept for rule warnings and nothing else.
- **Solid headings, glass bodies**: Every panel has a solid heading bar and a 50% glass body with a light blur, so the drawing shows through.
- **Compact controls**: Icon tools with names on hover, small editable value boxes, pop-ups and a command palette instead of standing lists. Everything can be reached by keyboard and by voice.
- **A design system first**: Colours, type, spacing, panels and controls are defined once in phase B0. Every screen is built from those parts, so the application stays consistent as it grows.
- **Design skills in every interface session**: Before any screen is written, the session loads a design skill: Anthropic's frontend-design skill and the community UI UX Pro Max skill, a searchable library of styles, palettes, type pairings and interface guidelines under the MIT licence. Our own design system file overrides both.
- **Tested, not assumed**: Floating against pinned panels, the window layouts and the touch gestures are tried by working architects every two weeks from B2.

## 9.7 Ideas that go beyond today's tools

- **Ghost proposals**: Agent suggestions appear as translucent geometry in place. Accept the whole proposal or one element at a time.
- **Rule halos**: A failing rule glows on the element that breaks it, with the clause and a suggested fix one tap away.
- **Synced 2D and 3D**: Plan and model side by side. Select or edit in either and the other follows instantly.
- **Option cards with differences**: Each alternative is a card showing what differs from the current design: area, cost, rules, sunlight.
- **Agent lanes**: See several agents working at once, pause one, redirect another, without leaving the canvas.
- **Ask the element**: Tap anything and ask about it: why it is this size, what it costs, what depends on it.
- **Explain the proposal**: Every agent proposal comes with its reasoning and the rules it satisfied, in plain language.
- **Extensions**: Third parties add tools, skills and rule packs through the same interface the built-in agents use.

## 9.8 On every device

- **Web application** (First · B0 to B5): A desktop browser: full drafting, split views, all panels. Every phase is built and proven here first.
- **Tablet** (Then · B6): Touch and pen drafting, mark-up on site, voice.
- **Phone** (Then · B6): Hands-free: direct an autonomous run by voice, then review, compare options, mark up and approve. Detailed drafting is not a phone task.

> **About the two reference recordings.** Both show Autodesk Forma, Autodesk's commercial cloud tool for early site design: project set-up from a map, free data layers, laying out proposals by dragging, sun analysis, and splitting a zone by drawing lines. Each of those is in this plan and taken further with rule checks, agents and voice. Autodesk Forma is a different product from the open-source Rust kernel of the same name, which is one reason this product has its own name.


## 9.9 Every tool, by tab, with the phase it arrives in

Added by D-042 (2026-12-10). This is the single list that later specifications take their controls from. Every control is bound to a core command, a named query or a named screen action, and each of those is an agent tool (D-045). Each tool appears on screen from B0.5. Until its phase, it is greyed, says when it arrives, and does nothing (D-040). "Now" means B0.5. The order inside a group is the order on screen. The first two rows of each group show without opening it.

**Top bar and File**

| Group | Tools |
| --- | --- |
| Top bar | Project switcher, save state, undo, redo, theme, help, account: now. Issues: B0.9. Arcazar AI: B0.7. Command search: B2. Share: B3. |
| File: project | New project, Open project, Recent projects, Project settings, Close project: now. Templates: B2. |
| File: versions | Version history and named versions: B1. |
| File: import | DXF plot: now. KML, GeoJSON and CSV: B1. Underlays from DXF, PDF and images: B2. IFC as a reference: B3. |
| File: export | Feasibility report: B0.8. Project export: B1. DXF and PDF drawings, print to PDF: B2. IFC, glTF and USD: B3. |
| File: share | Read-only link: B3. Team and roles: B4. |

**Home**

| Group | Tools |
| --- | --- |
| Clipboard | Cut, Copy, Paste: B1. |
| Select | Select: now. Select all, Filter: B2. |
| Modify | Move, Rotate, Stretch, Delete: now. Copy on the canvas, Align, Scale, Pin, Split, Join: B1. Mirror, Offset, Array, Trim and extend: B2. Match properties: B2. |
| Measure | Measure: now. |

**Site**

| Group | Tools |
| --- | --- |
| Location | Search an address, Coordinates, Drop pin, North: now. |
| Plot | Trace on the map, Sides and angles, Bearings and distances, Import a DXF plot: now. |
| Edges | Edge roles and road widths: B0.6. |
| Rules | Rule sheet, Envelope: B0.6. |
| Context | Context frame, terrain, roads and neighbouring buildings: B1. |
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
| Architecture | Build: Wall, Door, Window, Opening: B2. Floor, Roof, Ceiling: B3. Rooms and areas: now. Circulation: Stair: B2; Ramp, Railing, Lift: B3. Facade: B3. Datum: Level: B2; Grid: now. |
| Structure | Grid, Column, Beam, Slab, Foundation, Reinforcement data, Connections, Analytical model, Export to analysis: B4. |
| Annotate | Dimension, Text, Tag, Mark-up: B2. Sheets and title blocks: B5. Revisions: B5. |

**Analyze, Render, View and Manage**

| Tab | Groups and tools |
| --- | --- |
| Analyze | Figures: now. Rule check: B0.6. Report: B0.8. Issues: B0.9. Feasibility and rough cost: B1. Quantities and bill of quantities: B2. Clash check and review: B4. Cost plan and programme: B5. |
| Render | AI impression: B1. Cameras, sun by date and time, materials, styles, AI render from the live view, gallery: B3. High-resolution output and film: B5 (D-047). |
| View | Windows: one, two side by side: now; two stacked, three, four: B2. Views: plan of the ground level, 3D view: now; plan per level, schedules: B2; elevations, sections, saved 3D views: B3. Visual style: shaded, wireframe: now. Panels: browser, layers, properties, figures, Arcazar AI, status bar: now. Screen state: open, collapsed, view only: now. |
| Manage | Project information and units: now. Location: now. Levels, materials and types, office template, gates: B2. Agent settings: B1. |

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
| Arcazar AI | Chat, attach, voice: B0.7. |
| Command line | Every action, live, with author, time, plain words, exact form and result; filters; select the object an entry touched: now. Typed commands with completion, revert one action: B1. Links to agent run audits: B0.9 (D-045). |

**Settings**

| Section | Items and phase |
| --- | --- |
| Application | Appearance (theme, density, reduced motion), units and number formats: now. Account: now (from B0.4's sign-in). Notifications: B0.9. Billing: B1. Help and what is new: B1. Keyboard shortcuts: B2. Privacy: B1. Languages other than English: B5. |
| Arcazar AI | Model and keys, limits and usage: B0.7. Payment by credits or own key: B1 (an open owner decision in 12.7). Autonomy and agents: B1. Knowledge sources: B1. Connections to outside assistants through their own subscriptions: B1 (D-046). Image models for renders: B1 (D-047). |
| Office | Templates: B2. Team and roles: B4. |
