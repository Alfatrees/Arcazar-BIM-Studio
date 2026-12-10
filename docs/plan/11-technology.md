---
id: PLAN-11
title: "Technology"
type: plan
section: 11
status: approved
owner: Prakash
updated: 2026-12-10
summary: "Architecture, the three languages, the geometry layer and library register, engineering rules, database and folder structure"
read_when: "Any architectural choice, adding a library, the database or the repository layout"
source: "Arcazar BIM Studio - Core Development Plan.html, section 11"
editable_by_agent: false
---
# 11 Technology

What the application is made of: four layers on one Rust core, a geometry layer assembled from proven permissive libraries, a conventional database, and a repository laid out so each part can be built and tested on its own.

## 11.1 System architecture

Four layers, each calling only the one below. The project core is the product and is entirely your own code. The geometry layer beneath it is assembled from permissive libraries behind your own interface.

> **Diagram.** Four layers: apps, agent layer, project core, geometry kernel.

### Technology choices, part by part

| Part | Choice | Reason and current status |
| --- | --- | --- |
| **Core and kernel** | Rust, compiled natively and to WebAssembly | One code base for browser, phone and server |
| **Rendering** | Live view on Three.js with WebGPU, WebGL as fallback. Final images from a path tracer on cloud graphics servers. | A mature open-source library saves months against writing a renderer, and studio quality needs an offline engine. See Render studio. WebGPU ships in Chrome, Edge, Firefox and Safari, including Chrome on Android and Safari on iOS 26. Firefox on Android and Linux was still in progress in November 2025. |
| **Interface** | TypeScript and React, with the Rust core in a background worker | Matches your current app. The canvas stays responsive while the core computes. |
| **Maps** | MapLibre with open data, optional paid backdrop | Open renderer and data, so the context model can be stored and edited |
| **Mobile** | After the web application works, in phase B6: an installable web app or a native shell | Tauri 2 has supported iOS and Android since October 2024. Its authors said the mobile developer experience lagged desktop, so the shell is chosen after a trial at the start of B6. |
| **Desktop** | Not built now (D-039). The same application can later be wrapped in a light desktop shell (Tauri) if customers need to work without a connection. | The browser gives sharing by link, instant updates and no installer. A review of an earlier desktop attempt found that its installer, signing, updates and bundled Python took effort without shipping (D-039). |
| **Supported browsers** | First: Chrome and Edge on computers, current and previous version. Second: Firefox, and Safari 26 or later, with a smoke test on every build (D-039). | Chrome and Edge have WebGPU and 64-bit WebAssembly memory. Safari has WebGPU from version 26 but not 64-bit memory yet. |
| **Database** | PostgreSQL for records and history, object storage for snapshots and files, a queue for long jobs | Standard, well-understood parts. Detail under Database. |
| **Voice** | Speech to text in the browser or through the model gateway | Hold-to-talk first, then continuous listening |
| **Server** | Python for sign-in, payments, jobs, the agent service, self-audit and repair, and documents. The Rust core is called from Python for all calculation. | Python has the AI, IFC, spreadsheet and document libraries. Rust carries the speed path. |
| **Storage** | Every change saved as a command in an append-only log | Undo, options as branches and the audit trail from one mechanism |
| **Collaboration** | One person per account at first. When team accounts arrive in B4, commands are ordered by the server. | Simple and correct |
| **Billing** | Subscription plans with usage credits for AI and cloud rendering | The two costs that scale with use are metered |

## 11.2 Rust: how heavy it is, and how modelling works in it

Rust is a compiled language in the same family as C++, with no large runtime behind it. The designer never sees it. There is nothing to install: the core arrives in the browser as one WebAssembly file and runs in the background.

| Question | Answer | What the plan does about it |
| --- | --- | --- |
| **How big is the download?** | Small. The Rust mesh kernel examined for this plan compiles to about 0.8 MB of WebAssembly. Our core does far more, so the target is under 5 MB compressed, downloaded once and then cached. | Size is measured on every build from B0. Rarely used parts such as IFC and DXF export load on demand. |
| **How fast is it?** | Close to a native desktop program and much faster than doing geometry in JavaScript, with no pauses for memory clean-up. | The core runs in a background worker, so the canvas never freezes. Targets: one edited element inside a screen frame, a typical floor in well under a second. Measured from B0. |
| **How much memory?** | A WebAssembly program in a browser can address at most 4 GB, and phones allow much less. | Repeated units share one geometry. Detail is built only for what is in view. Large projects load a block or a level at a time. A real large project is tested in B1. |
| **Can it use several processor cores?** | In a browser, only when the server sends special isolation headers. | One worker to begin with. Parallel regeneration is added when measurements call for it. Server jobs use every core from the start. |
| **Is it heavy to develop in?** | Rust is strict and compiles slowly: minutes for a full build, seconds for a small change. | The core is split into small crates that compile and test on their own. The strictness helps: the compiler rejects whole classes of mistakes before a test runs, which suits code written by an AI. |
| **Where is Rust not used?** | Screens, drawing to the graphics card, the server, agents and documents. | TypeScript and Three.js for the screens. Python for the server, agents and documents. |

### How a design action becomes a model

1. **Action**: A drag, a typed number, a spoken request, or an agent's tool call
2. **Command**: One small instruction, saved to the project history
3. **Model graph**: The parameter changes. Everything that depends on it is marked.
4. **Kernel**: Only the marked elements rebuild: outline, openings, solid
5. **Display data**: Triangles for 3D and lines for 2D, passed to the screen as arrays of numbers
6. **Checks**: Rules and quantities re-run for what changed

Nobody draws geometry by hand in Rust. An element is a small record of parameters and a rule for generating itself, and its geometry is always rebuilt from that record. This is what makes the model parametric, exact and light to store.

```text
Wall W-12                                the record that is stored
  type        230 brick, plastered both faces
  level       L2, from floor to the slab above
  path        (0.0, 0.0) to (6.0, 0.0)
  hosts       Door D-04, Window W-07
  layer       Architecture / walls

  generated   rebuilt by the kernel whenever a parameter changes
  outline     6.0 m long, 262 mm thick: 230 core, 12 and 20 plaster
  solid       two openings cut in 2D, then extruded 3.0 m
  quantities  masonry 3.243 m³, plaster 14.10 m² and 18.00 m²
```

### Three languages, each where it is strongest

| Language | Used for | Why |
| --- | --- | --- |
| **Rust** | The core: geometry, the model, rules and quantities. It runs in the browser and on the server. | Speed and exactness, and one core everywhere |
| **TypeScript** | The screens in the browser | It is the browser's language, and Three.js and the map are written in it |
| **Python** | The server: sign-in, jobs, the agent service, self-audit and repair, reports, spreadsheets, Word and PDF output, reading bye-law documents, IFC checks | The largest set of AI, document and BIM libraries, so there is less to write and more examples to follow |

The cost of a third language is a second place where data shapes are defined. Two things contain it: the shared shapes are generated from one definition, and every calculation stays in the Rust core, which Python calls directly.

## 11.3 Geometry kernel: assembled, and still yours

The condition is complete freedom to publish, market and sell a closed-source product. That does not require writing every algorithm. Generic geometry, file formats, maps, display and reports come from proven libraries under permissive licences. Your own code is everything that is specific to buildings, and that is where the value is.

- **What is already solved** (We take): Polygon unions and offsets, triangulation, spatial indexing, solid cuts, intersection tests, IFC and DXF reading and writing, map display, 3D drawing, PDF, Excel and Word output.
- **What makes it a building tool** (We write): The parametric model and regeneration, plan topology and rooms, wall joins and openings, compositions and measurement rules, the bye-law rule engine, layout solvers, the drawing engine, the agent tools.
- **The right to swap** (We keep): Every library sits behind an interface of our own. The application never calls one directly, so any of them can be replaced without touching the rest.

### Library register

Each licence below was read on the library's own repository or package page. Names link to it where one was opened.

| Library | What it does for us | Licence | Proven by | Place in the plan |
| --- | --- | --- | --- | --- |
| **Display, maps and reports** |  |  |  |  |
| **[Three.js](https://github.com/mrdoob/three.js)** | Draws the 3D and 2D views on the graphics card | MIT | About 120,000 stars. Speckle's and That Open's BIM viewers are built on it, and Autodesk's web viewer uses it. | Default, from B0 |
| **[That Open components](https://github.com/ThatOpen/engine_components)** | Ready BIM viewer parts on Three.js: dimensions, floor-plan navigation, DXF export | MIT | The main open toolkit for BIM in the browser | Used where a part fits, B2 and B3 |
| **[MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js)** | Displays the map and the site's surroundings | BSD 3-Clause | Sponsored by AWS, Microsoft and MapTiler | Default, from B0 |
| **[three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer)** | Preview path tracing in the browser | MIT | By the author of three-mesh-bvh, which Matterport and ifc.js are listed as using | B3 |
| **Blender Cycles** | Studio rendering on the server | Apache 2.0. Blender itself is GPL and runs only as a separate program on our servers. | Film and architectural production | B5 |
| **2D geometry** |  |  |  |  |
| **[i_overlay](https://github.com/iShape-Rust/iOverlay)** | Union, difference, intersection and offset of polygons, in Rust | MIT or Apache 2.0 | Powers the boolean operations inside geo | Default 2D engine, from B0 |
| **[geo](https://github.com/georust/geo)** | Geometry algorithms in Rust: containment tests, buffers, repair, distances | MIT or Apache 2.0 | The standard Rust library for map geometry, about 1,900 stars | Default, from B0 |
| **[cavalier_contours](https://github.com/jbuckmccready/cavalier_contours)** | Offsets and joins outlines that contain true arcs, without flattening them to lines | MIT or Apache 2.0 | Rust continuation of an established C++ library. Its limits are stated in its own documentation. | For curved walls and plots, guarded by our tests, from B0 |
| **[earcut](https://github.com/georust/earcut)** | Cuts polygons into triangles for display and area | MIT or Apache 2.0, from Mapbox's ISC original | A port of the triangulator used in Mapbox maps | Default, from B0 |
| **[rstar](https://github.com/georust/rstar)** | Spatial index: finds what is near a point, for snapping and selection | MIT or Apache 2.0 | Used inside geo | Default, from B0 |
| **[Clipper2](https://github.com/AngusJohnson/Clipper2)** | Polygon clipping and offsetting | Boost 1.0 | Long established, about 2,500 stars. Development moved to new maintainers in October 2026. | Cross-check in tests, and the fallback |
| **3D geometry and drawings** |  |  |  |  |
| **[Manifold](https://github.com/elalish/manifold)** | Cuts and joins solids and always returns a closed solid | Apache 2.0 | OpenSCAD, Blender, Godot, IFCjs, Arcol and BRL-CAD are among its listed users | Default for solid cuts, from B3 |
| **[parry](https://github.com/dimforge/parry)** | Intersection and distance tests in 2D and 3D | Apache 2.0 | About 900 stars | Clash detection, B4 |
| **[three-edge-projection](https://github.com/gkjohnson/three-edge-projection)** | Turns the visible edges of a 3D model into flat lines | MIT | About 350 stars, from the author of the path tracer | Candidate for the vector-section prototype, B2 |
| **[Truck](https://github.com/ricosjp/truck)** | Exact solids with curved surfaces, in Rust | Apache 2.0 | About 1,500 stars. No formal releases listed. | Watched, for curved forms later |
| **File formats** |  |  |  |  |
| **[web-ifc](https://github.com/ThatOpen/engine_web-ifc)** | Reads and writes IFC in the browser | MPL 2.0: allowed in a closed product, but changes to its own files must be published | The common IFC engine for web BIM | Default for IFC, used unmodified, from B3 |
| **[ifc-lite](https://github.com/louistrue/ifc-lite)** | IFC engine in Rust with 2D drawings and clash checks | MPL 2.0 | Young: about 450 stars | Watched. Trialled against web-ifc in B3. |
| **[dxf-rs](https://github.com/ixmilia/dxf-rs)** | Reads and writes DXF in Rust | MIT | About 140 stars | Default for DXF: import from B0, export from B2, proven by opening every export in AutoCAD |
| **On the server, in Python** |  |  |  |  |
| **[IfcOpenShell](https://github.com/IfcOpenShell/IfcOpenShell)** | Independent IFC reader: checks our exports and reads consultants' models | LGPL 3.0 | The standard open IFC toolkit | Server only, used unmodified as a library. Never sent to the browser. From B3. |
| **[openpyxl](https://openpyxl.readthedocs.io/)** | Writes and reads Excel files: area statements, bills of quantities, rate books | MIT | The usual Python library for Excel files | Default, from B0 |
| **[python-docx](https://libraries.io/pypi/python-docx)** | Writes Word documents: project reports that the architect edits further | MIT | The usual Python library for Word files | Default, from B1 |
| **ReportLab** | Typesets reports to PDF | BSD | A long-established PDF engine | Default for PDF reports, from B0 |
| **pypdf** | Reads PDF documents, such as bye-laws and briefs | BSD 3-Clause | Widely used for reading PDFs | Default, from B0 |
| **PyO3** | Lets Python call the Rust core directly | MIT or Apache 2.0 | The standard bridge between Rust and Python | Default, from B0 |

> **How proven is "proven".** Three.js, That Open, web-ifc, IfcOpenShell, Manifold, Clipper and MapLibre have years of use in building and mapping software. The Rust geometry crates are standard in Rust mapping work but have little history in BIM, because very little BIM has been written in Rust. They are small, permissive and replaceable. That is why each sits behind our own interface, must pass our own reference tests, and has its critical results cross-checked against Clipper2.

### Libraries ruled out, and why

| Library | Licence | Why not |
| --- | --- | --- |
| **The Forma kernel** | GPL 3.0 | A web or mobile app delivers the engine to the user's device, which would make the whole application GPL. No Forma source enters the repository. |
| **OpenCascade in the browser** | LGPL 2.1 | Its relinking duties are awkward to meet once it is bundled into WebAssembly |
| **xeokit** | AGPL 3.0 | Requires a paid commercial licence for a closed product |
| **Bonsai, formerly BlenderBIM** | GPL 3.0 | Anything built on it would have to be GPL |
| **Writing every algorithm ourselves** | None needed | Possible, but slow and risky exactly where mature libraries have spent years on edge cases |

### What the geometry layer contains

| Module | What it does | Built on | What we write |
| --- | --- | --- | --- |
| **2D geometry** | Lines, arcs and polygons with holes. Offset, union, difference, clipping, triangulation. | i_overlay, geo, cavalier_contours, earcut | One interface, one tolerance policy, and setbacks that differ on each edge |
| **Plan topology** | Turns walls into a connected graph and finds rooms, areas and adjacency | rstar | All of it. This is building logic. |
| **Layout solvers** | Bubble arrangement, block placement, floor assembly from templates, parking counts | The 2D module | All of it |
| **Solids** | Extrusions, sweeps and revolves. Openings are cut in 2D before the solid is made. | Manifold for the cuts that cannot be done in 2D | Element generators: walls, slabs, beams, columns, ducts, pipes |
| **Terrain** | Surfaces from elevation data, pads, cut and fill volumes | The 2D module's triangulation | Pads and earthwork quantities |
| **Intersections** | Solid against solid tests | parry, Manifold | Clash grouping and reporting |
| **Display data** | Triangles and lines for the screen, with levels of detail and shared geometry for repeated units | earcut, then Three.js to draw | What to build for each view |
| **Sections and hidden lines** | Cuts the model and resolves what is visible, as clean vector lines | Settled by the B2 prototype: an edge-projection library, or our own method | Cut logic, line weights, annotation |
| **Spatial index** | Fast lookup by location for snapping and selection | rstar | A thin wrapper |
| **File formats** | IFC, DXF, PDF, Excel, Word, glTF | web-ifc, dxf-rs, ReportLab, openpyxl, python-docx | The mapping between our model and each format |

### Rules for every library

1. **Licences in three groups.** Allowed freely: MIT, Apache 2.0, BSD, ISC, Boost and Zlib. Allowed only unmodified and kept separate: MPL 2.0. Allowed only on the server, unmodified: LGPL. Never allowed: GPL and AGPL.
2. **Checked on every build.** An automatic licence check covers every library, including the ones our libraries depend on. A disallowed licence stops the build.
3. **Behind our own interface.** The rest of the application never calls a library directly.
4. **Our tests decide.** A library is accepted when it passes our reference set. Critical 2D results are cross-checked against a second library.
5. **A register.** One file records each library's version, licence, purpose, other users, last release and the route out if it has to be replaced.
6. **Pinned versions.** Upgrades are deliberate, with the tests re-run.
7. **Notices shipped.** The licence notices the libraries require go out with the application.
8. **No Forma source,** from any version. Sessions that write the core never open that repository.
9. **A lawyer's review before release,** covering the register, ownership of AI-assisted code and the product name.

> **Speed targets, to be measured from Phase B0, not yet achieved.** One edited element regenerates within a single screen frame. A typical floor regenerates in well under a second in the browser. Only what depends on a change rebuilds.

## 11.4 Engineering rules fixed from the first day

These are cheap to build in at the start and expensive to add later. Every module specification repeats the ones that apply to it.

1. **Identities never change.** Every element has a permanent identity. Regeneration, undo, options, exports and reviews all rely on it.
2. **A dependency graph from the start.** Only what depends on a change rebuilds.
3. **Geometry is rebuilt from parameters, never edited in place.** One tolerance policy applies across the kernel, so rounding error cannot build up.
4. **The same commands always give the same model.** Replay, tests and collaboration depend on it.
5. **Every command carries a format version** with upgrade steps, so a project saved today opens after every future update.
6. **Saved states at intervals,** so a long history opens quickly.
7. **One expression engine** serves parameters and quantity formulas. Measurement rules are tested code and are never left to the language model.
8. **Any instance can be made unique in one step.** It becomes a named variation of its type, which keeps typical units, floors and blocks tidy.
9. **Every record carries its project.** No query, tool or cache works without one.
10. **The core knows nothing about the screen.** The browser, the Python server and the tool server all call it the same way.
11. **The server's figures are the official ones** (D-039). Every area, floor area ratio, coverage, quantity and rule result that is stored or printed is computed on the server by the core. A figure from the browser is shown while drawing and never stored as a result. Each printed figure records the core version and the rule sheet version that produced it.
12. **Geometry is tested against values worked out independently** (D-039): by hand or by a second library, and by measuring the built shape, its extents, areas and positions. A saved output file is never the only reference, because it can carry the same mistake as the code that made it.

## 11.5 Database

About 50 tables in nine groups, on standard parts. The building model itself is stored as its history, not as a row for every wall.

1. **Browser**: A working copy of the model in the core, with a local cache of the last saved state
2. **Server**: Checks permissions, orders the commands, runs jobs
3. **PostgreSQL**: Records, the command history, content, runs, billing
4. **Object storage**: Saved states, uploads, exports, renders, map data, assets
5. **Queue**: Agent runs, analyses, exports and renders waiting for a worker

### Where the building model lives

The source of truth is the **commands** table: every change to a project, in order, with who or which agent made it. A saved state every few hundred commands lets a project open quickly. The core rebuilds the model from the latest saved state plus the commands after it. This one design gives undo, options, the audit trail and the history bar.

*Added 2026-12-10 (D-069).* Beside the history, every element of every project also has a row in an **elements** table, with its properties, quantities and level of development. The row is updated in the same transaction as each command, undo and redo, so the table always agrees with the model. An edit made to a row becomes a model command, and a direct write is refused. A drift check proves that the two agree.

For search, reports and dashboards, each revision also writes a plain copy of its elements and quantities into two reporting tables. They are derived, and can always be rebuilt from the history.

### The nine table groups

| Group | Tables | What they hold |
| --- | --- | --- |
| **Identity** | users, provider_keys now. organisations, memberships and invitations when team accounts arrive. | Who can sign in, and encrypted keys for AI providers. Later, which team a person belongs to and their role. |
| **Projects** | projects, project_members, options, commands, snapshots, revisions, gates, layers, decisions, project_briefs | The project record with its location and rule sheet version, its disciplines, option branches, the command history, saved states, issued revisions, gate status, layer owners and review states, the decision log and the project brief |
| **Review** | issues, issue_messages, approvals | Comments, mark-ups, clashes and change requests pinned to elements, and every sign-off |
| **Content** | project_type_packs, rule_packs, rule_sheets, library_types, materials, rate_books, rate_items, drawing_standards, assets | Versioned content at three scopes: shared by everyone, one account, or one project |
| **Agents** | agent_profiles, skills, agent_runs, evaluations, threads, thread_messages, memories | Agent settings, skills, every run with its model, usage, cost and outcome, evaluation scores over time, chat threads held by project, and memory at its three scopes |
| **Work** | jobs, renders, exports, uploads, context_layers | Long tasks and their results, and imported map layers with their source and licence |
| **Reporting** | element_index, quantity_lines | A searchable copy of every element and every measured quantity, per revision |
| **Business** | plans, subscriptions, usage_events, invoices | Subscription plans and metered use of AI and rendering |
| **Safety** | audit_log, audit_runs, repairs | Sign-ins, permission changes, exports and agent actions outside the model. Every self-audit with its findings, and every repair with what was wrong, what changed and the result. |

### One row in the command history

| Field | Example |
| --- | --- |
| Project and option | Riverside Housing, Option B |
| Sequence | 4,182 |
| Author | Planning agent, run 317, started by Prakash |
| Command | set wall type |
| Arguments | Wall W-12, type "230 brick, plastered both faces" |
| Format version | 3 |
| Time | 6 Dec 2026, 14:05 |

> Each account's data, and each project's within it, is separated at the database level, backed up daily, and exportable in full. Where customer data must stay in India, the database and storage are hosted in an Indian region.

## 11.6 Folder structure

Two structures: the repository the application is built in, and the folders a designer sees inside a project.

### The repository the application is built in

```text
arcazar/
├─ CLAUDE.md                 short working rules for Claude Code
├─ .claude/rules/            rules that load only for matching folders
├─ .claude/skills/           design skills loaded for interface work
├─ docs/
│  ├─ plan/                  this plan as Markdown, one file per section
│  ├─ specs/                 one specification per module, with acceptance tests
│  ├─ libraries.md           register of every library: version, licence, purpose, route out
│  ├─ design/                design system: colours, type, spacing, panels and controls
│  ├─ decisions/             one short record per architectural decision
│  ├─ phases/                work packages and exit test for each build phase
│  └─ status/                what is done and what is next, per phase
├─ crates/                   Rust workspace: the geometry layer and the project core
│  ├─ geom2d/                our interface over the 2D geometry libraries
│  ├─ topology/              plan graph and rooms
│  ├─ solids/                extrusions and sweeps, with cuts by a solid-modelling library
│  ├─ terrain/               surfaces, pads, cut and fill
│  ├─ tessellate/            triangles for display
│  ├─ sections/              cuts and hidden lines
│  ├─ spatial/               spatial index
│  ├─ solvers/               bubbles, layout, floor assembly, routes
│  ├─ model/                 project graph, parameters, regeneration, commands, history
│  ├─ library/               compositions and element generators
│  ├─ rules/                 rule engine and measurement rules
│  ├─ quantities/            take-off, bill of quantities, cost, programme
│  ├─ drawing/               views, annotation, sheets, DXF, PDF
│  ├─ interop/               IFC, glTF, USD, DXF import
│  ├─ render-scene/          cameras, light, environment and materials for every render engine
│  ├─ core-wasm/             browser build of the core
│  ├─ core-py/               Python access to the core
│  └─ core-cli/              command-line build for tests and heavy jobs
├─ apps/
│  ├─ web/                   TypeScript and React
│  │  └─ src/
│  │     ├─ workspaces/      one folder per workspace, charter to deliver
│  │     ├─ concept-canvas/  bubbles, boxes and free shapes
│  │     ├─ canvas2d/        plan canvas and its tools
│  │     ├─ viewport3d/      3D view
│  │     ├─ render-studio/   cameras, light, walkthrough paths, render queue
│  │     ├─ panels/          inspector, layers, levels, options, history
│  │     ├─ agent-dock/      chat, voice, agent activity
│  │     └─ state/           link to the core and the server
│  └─ mobile/                phase B6
├─ services/
│  ├─ api/                   Python: server, sign-in, payments, jobs
│  ├─ agents/                Python: agent runtime, context packs, rule research, skills, evaluations
│  ├─ audit/                 Python: self-audit checks, issue triage, repair runs
│  ├─ documents/             Python: reports, spreadsheets, Word and PDF output
│  ├─ context/               map and surroundings data
│  └─ render/                cloud render workers
├─ packs/                    versioned content
│  ├─ project-types/
│  ├─ rule-packs/
│  ├─ rule-sheets/
│  ├─ libraries/             india/ and western/
│  ├─ materials/
│  ├─ rates/
│  ├─ drawing-standards/
│  ├─ assets/
│  └─ skills/
├─ tests/
│  ├─ reference-projects/    real buildings with known quantities
│  ├─ takeoffs/              hand-checked measurements
│  ├─ ifc/                   checks in an independent IFC reader
│  ├─ isolation/             project leak tests
│  ├─ audit-faults/          planted faults the self-audit must catch
│  ├─ render-scenes/         fixed scenes compared across the three engines
│  └─ agent-evals/           briefs and sites with scoring
├─ tools/                    scripts, licence check, data import
└─ infra/                    database migrations, deployment, release pipeline
```

### Inside a project

```text
Riverside Housing/
├─ 00 Charter/               brief, programme, targets, assumptions, decision log
├─ 01 Site and context/      boundary, survey, map layers, site report
├─ 02 Studies/               concept boards, bubble, zoning, stacking and movement diagrams
├─ 03 Options/               every alternative, with its scores
├─ 04 Plans/                 levels, typical floors, unit types
├─ 05 Drawings/              sheets and drawing sets
├─ 06 Model/                 3D views, sections, elevations
├─ 07 Disciplines/           structure, services, clash reports
├─ 08 Reviews/               issues, change requests, approvals
├─ 09 Quantities and cost/   bills of quantities, cost plans, rate book
├─ 10 Programme/             construction sequence
├─ 11 Renders/               images, panoramas, walkthroughs
├─ 12 Issued/                numbered revisions, exactly as sent
└─ 13 References/            client documents, old drawings, photos
```

Project folders follow the pipeline. Most of what they show is a view of the one model, so nothing in them can fall out of date. Only Issued and References hold fixed files.
