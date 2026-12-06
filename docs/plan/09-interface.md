---
id: PLAN-09
title: "Interface"
type: plan
section: 9
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Screen layout, windows, levels and layers on screen, canvas actions, input methods and the visual language"
read_when: "Building any screen, the design system (B0.5) or touch layouts (B6)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 09"
editable_by_agent: false
---
# 09 Interface

The model gets the screen. Navigation is one thin bar, tools float in a dock, and panels appear when called and get out of the way. Everything an agent proposes appears on the canvas where you can grab it, change it or refuse it.

## 9.1 Screen layout

There is no permanent sidebar. One thin bar across the top holds navigation, tools float in a dock at the bottom, and panels float over the canvas only when called. Panels are translucent, have no hard borders, and collapse to a tab at the edge. Use the buttons to try the layouts.

> **Wireframe (interactive in the HTML plan).** Wireframe of the workspace: a top bar, up to four windows on the model, floating layer, inspector and chat panels, and a floating tool dock. Top bar with the project name, phase chip, ten workspace tabs, and Issues, Render and Share. Chips on the canvas for active level, active layer, visibility (solo, set, all), window count and focus. Up to four windows: plan, 3D, section, elevation. Floating panels: layers tree on the left, inspector and AI co-designer on the right. Tool dock at the bottom centre: Select, Draw, Split, Surface, Material, Measure, Mark up, Cut. Options and History chips at the bottom left. Panel states: open, collapsed to edge tabs, view only.

| Part | How it behaves |
| --- | --- |
| **Top bar** | The project, the ten workspaces as tabs, and issues, render and share. One row, about 40 pixels high. It is the only fixed part of the screen. |
| **Issues** | A badge in the top bar counts the open issues from the self-audit. Each opens with its evidence and a Fix and report button. See Self-audit, issues and repair. |
| **Level and layer chips** | Two small chips on the canvas show the active level and the active layer. Click one to switch, to add one, or to open the full tree. A third chip sets what is visible: solo, a chosen set, or all. |
| **Windows** | One, two or four windows on the same model: plan, 3D, section and elevation, or any other mix. |
| **Tool dock** | Select, draw, split, surface, material, measure, mark up and cut, floating at the bottom centre. It shows only the tools of the current workspace, and a tool's options appear just above it. |
| **Layers panel** | Floats on the left when called, showing the layer tree to its full depth. Collapses to a tab at the left edge. |
| **Inspector** | Floats on the right when something is selected: properties, composition and quantities. It closes itself when nothing is selected. |
| **AI co-designer** | A floating chat card at the bottom right. It collapses to a microphone button, and can be dragged anywhere on the screen. |
| **Options and history** | Two chips at the bottom left that open into the option cards and the history bar. |
| **Three states** | Open: panels showing. Collapsed: only the bar, chips and dock, with one key. View only: nothing but the model, for studying and presenting. |
| **Fit to what is visible** | Zoom-to-fit keeps the drawing clear of whatever panels are open, so nothing sits hidden behind one. |
| **Pin if you prefer** | Any panel can be pinned to the edge. The windows then make room for it instead of running underneath. |

> **One caution from another tool.** Figma shipped floating panels in the test version of its 2024 redesign and went back to fixed panels for the full release. Its team reported that floating panels cramped the canvas and slowed people down, and kept them only for its minimised view. That is why panels here start collapsed, stay out of the fitted view, and can be pinned. Floating against pinned is tested with working architects in B2 before it is fixed as the default.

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
- **One accent colour**: For selection, the active layer and agent proposals. Orange is kept for rule warnings and nothing else.
- **Compact controls**: Chips, pop-ups and a command palette instead of standing lists. Everything can be reached by keyboard and by voice.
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

