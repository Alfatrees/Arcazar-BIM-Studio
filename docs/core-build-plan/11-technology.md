---
id: PLAN-11
title: "Technology"
type: plan
section: 11
status: approved
owner: Prakash
updated: 2027-01-02
summary: "Architecture, the three languages, the geometry layer and library register, engineering rules, database and folder structure; the authority inside the Python server, deferred parts and their triggers, named library changes, the public repository"
read_when: "Any architectural choice, adding a library, the database or the repository layout"
source: "Arcazar BIM Studio - Core Development Plan.html, section 11; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179) and 2027-01-02 (D-213 to D-219)"
editable_by_agent: false
---
# 11 Technology

What the application is made of: four layers on one Rust core, a geometry layer assembled from proven permissive libraries, a conventional database, and a repository laid out so each part can be built and tested on its own.

> **Revised 2026-12-12 (D-103).** The design is one Python server that hosts the Rust core, one PostgreSQL 18 database and one file store, with the screen running the same core. In Release 1 all of them run on the person's own computer, inside one desktop application (D-213). Walls, slabs and openings are cut by our own sweep-and-clip kernel (D-109). The authority that orders and checks commands is a Rust library inside the Python server (§11.7). Heavier parts wait for a measured trigger (§11.7). Every library change is named (§11.8). The repository is public and the licence stays proprietary (§11.9). **In force since D-166 and D-159:** the agents run on our own job queue and our own loop, not on DBOS and Pydantic AI, and the core writes the PDF. The full architecture, with its diagrams and decision records ADR-001 to ADR-066, is in `docs/core-build-plan/15-architecture.md`.

## 11.1 System architecture

Four layers, each calling only the one below. The project core is the product and is entirely your own code. The geometry layer beneath it is assembled from permissive libraries behind your own interface.

> **Diagram.** Four layers: apps, agent layer, project core, geometry kernel.

### Technology choices, part by part

| Part | Choice | Reason and current status |
| --- | --- | --- |
| **Core and kernel** | Rust, compiled natively and to WebAssembly | One code base for browser, phone and server |
| **Rendering** | Live view on Three.js, WebGL2 first, behind our own renderer interface; WebGPU only at a measured need (§11.7). Renders from image models guided by the live view (D-047). | A mature open-source library saves months against writing a renderer. See Render studio. WebGPU ships in Chrome, Edge, Firefox and Safari, including Chrome on Android and Safari on iOS 26. Firefox on Android and Linux was still in progress in November 2025. |
| **Interface** | TypeScript and React, with the Rust core in a background worker. The standard screen parts are our own (D-178). | Matches your current app. The canvas stays responsive while the core computes. |
| **Maps** | MapLibre with open data, optional paid backdrop | Open renderer and data, so the context model can be stored and edited |
| **Mobile** | After the desktop application works, in phase B6: an installable web app or a native shell | Tauri 2 has supported iOS and Android since October 2024. Its authors said the mobile developer experience lagged desktop, so the shell is chosen after a trial at the start of B6. |
| **Desktop** | Release 1 (D-213): a window in Tauri 2 that starts and stops a private PostgreSQL and the present Python server on the person's computer. The data and the files are in a folder outside the program (B1.22). The installer, updates, backup and restore come in B1.23. Electron is the way back if the graphics trial of B1.22 fails. | Everything stays on the person's computer and works without internet. The server and the migrations stay one set for desktop and hosting, chosen by one setting. |
| **Supported browsers** | For development, and if the service is ever hosted (B1.20). First: Chrome and Edge on computers, current and previous version. Second: Firefox, and Safari 26 or later, with a smoke test on every build (D-039). | Chrome and Edge have WebGPU and 64-bit WebAssembly memory. Safari has WebGPU from version 26 but not 64-bit memory yet. |
| **Database** | PostgreSQL 18 (D-067) for records, history and the agent journal; file storage by content hash for snapshots and files; our own leased job queue (`server.jobs`) for long jobs and agent runs (D-166) | Standard, well-understood parts. Detail under Database. |
| **Voice** | Speech to text in the browser or through the model gateway | Hold-to-talk first, then continuous listening |
| **Server** | Python for sign-in, jobs, the agent service, self-audit and repair, and documents. The Rust core is called from Python for all calculation, on worker threads with Python's lock released (added in B0.13, D-112). The authority (`core.authority`) is a Rust library inside this server (§11.7). | Python has the AI, IFC, spreadsheet and document libraries. Rust carries the speed path. D-003 stands. |
| **Agents** | Our own queue (`server.jobs`) behind a small interface, and our own loop of model calls and tools through the gateway. DBOS Transact passed its trial on 2026-12-22 and was not taken; it stays the way back if our engine fails its restart check. Pydantic AI is not used. No LangGraph (D-166). | One database, every table under forced row-level security, no extra server to run. See `docs/core-build-plan/08-agents-context-and-audit.md` §8.11. |
| **Storage** | Every change saved as a command in an append-only log | Undo, options as branches and the audit trail from one mechanism |
| **Collaboration** | One person per account until office accounts arrive in B5.10 (D-110). Commands are ordered by the authority library on the server from the start. | Simple and correct |
| **Billing** | None. The application holds no prices, credits or billing; a person uses their own AI key (D-213) | Payment belongs to hosting (B1.20, optional) |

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
3. **Model graph**: The parameter changes. Everything that depends on it is marked stale in the design graph's memo tables (`core.graph`, from B0.14).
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
| **Python** | The server: sign-in, jobs, the agent service, self-audit and repair, reports, spreadsheets and Word output (the core writes the PDF, D-159), reading bye-law documents, IFC checks | The largest set of AI, document and BIM libraries, so there is less to write and more examples to follow |

The cost of a third language is a second place where data shapes are defined. Two things contain it: the shared shapes are generated from one definition, and every calculation stays in the Rust core, which Python calls directly.

## 11.3 Geometry kernel: assembled, and still yours

The condition is complete freedom to publish, market and sell a closed-source product. That does not require writing every algorithm. As D-002 says: "Generic geometry, file formats, maps, display and documents come from proven libraries, each behind our own interface. We write only what is specific to buildings." That is where the value is.

**The solid kernel (D-109).** Wall, slab and opening cuts use our own sweep-and-clip kernel: a 2D profile built with the existing 2D libraries, swept, then clipped by planes, with stairs and roofs generated procedurally. Level of development 300 does not need a solid-modelling kernel, and this is building-specific geometry, which D-002 says we write ourselves. Four cases need a true mesh boolean: non-convex roofs, wall-to-roof trims, openings in curved or sloped walls, and skewed junctions. For those a mesh-boolean fallback sits behind the same geometry port, with `manifold-rust` (a pure-Rust port of Manifold) as the candidate. A trial in B3 decides it; its acceptance check is identical results native and in the browser. Until then fallback meshes stay out of fingerprints. The official Manifold library is C++ and is no longer the plan.

- **What is already solved** (We take): Polygon unions and offsets, triangulation, spatial indexing, intersection tests, IFC reading in the browser and IFC validation, map display, 3D drawing, PDF, Excel and Word output.
- **What makes it a building tool** (We write): The parametric model and regeneration, plan topology and rooms, wall joins and openings, solids by sweep and clip (D-109), compositions and measurement rules, the bye-law rule engine, layout solvers, the drawing engine, the DXF reader and writer, the IFC writer, the agent tools.
- **The right to swap** (We keep): Every library sits behind an interface of our own. The application never calls one directly, so any of them can be replaced without touching the rest.

### Library register

Each licence below was read on the library's own repository or package page. Names link to it where one was opened. The binding register is `docs/libraries.md`: every licence is read again on the day a library enters it, and nothing is used before it is there. Changes made by the adopted plan are listed in §11.8.

| Library | What it does for us | Licence | Proven by | Place in the plan |
| --- | --- | --- | --- | --- |
| **Display, maps and reports** |  |  |  |  |
| **[Three.js](https://github.com/mrdoob/three.js)** | Draws the 3D and 2D views on the graphics card | MIT | About 120,000 stars. Speckle's and That Open's BIM viewers are built on it, and Autodesk's web viewer uses it. | Default, from B0 |
| **[That Open components](https://github.com/ThatOpen/engine_components)** | Ready BIM viewer parts on Three.js: dimensions, floor-plan navigation, DXF export | MIT | The main open toolkit for BIM in the browser | Used where a part fits, B2 and B3 |
| **[MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js)** | Displays the map and the site's surroundings | BSD 3-Clause | Sponsored by AWS, Microsoft and MapTiler | Default, from B0 |
| **[three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer)** | Preview path tracing in the browser | MIT | By the author of three-mesh-bvh, which Matterport and ifc.js are listed as using | Backlog (D-047) |
| **Blender Cycles** | Studio rendering on the server | Apache 2.0. Blender itself is GPL and would run only as a separate program on our servers. | Film and architectural production | Backlog (D-047) |
| **2D geometry** |  |  |  |  |
| **[i_overlay](https://github.com/iShape-Rust/iOverlay)** | Union, difference, intersection and offset of polygons, in Rust | MIT or Apache 2.0 | Powers the boolean operations inside geo | Default 2D engine, from B0 |
| **[geo](https://github.com/georust/geo)** | Geometry algorithms in Rust: containment tests, buffers, repair, distances | MIT or Apache 2.0 | The standard Rust library for map geometry, about 1,900 stars | Default, from B0 |
| **[cavalier_contours](https://github.com/jbuckmccready/cavalier_contours)** | Offsets and joins outlines that contain true arcs, without flattening them to lines | MIT or Apache 2.0 | Rust continuation of an established C++ library. Its limits are stated in its own documentation. | For curved walls and plots, guarded by our tests, from B0 |
| **[earcut](https://github.com/georust/earcut)** | Cuts polygons into triangles for display and area | MIT or Apache 2.0, from Mapbox's ISC original | A port of the triangulator used in Mapbox maps | Default, from B0 |
| **[rstar](https://github.com/georust/rstar)** | Spatial index: finds what is near a point, for snapping and selection | MIT or Apache 2.0 | Used inside geo | Default, from B0 |
| **[Clipper2](https://github.com/AngusJohnson/Clipper2)** | Polygon clipping and offsetting | Boost 1.0 | Long established, about 2,500 stars. Development moved to new maintainers in October 2026. | Cross-check in tests, and the fallback. The cross-check stays. |
| **3D geometry and drawings** |  |  |  |  |
| **[Manifold](https://github.com/elalish/manifold)** | Cuts and joins solids and always returns a closed solid | Apache 2.0 | OpenSCAD, Blender, Godot, IFCjs, Arcol and BRL-CAD are among its listed users | No longer the plan (D-109): the official library is C++ and is not linked into the core. Its pure-Rust port `manifold-rust` is the fallback candidate, decided by a trial in B3 |
| **[parry](https://github.com/dimforge/parry)** | Intersection and distance tests in 2D and 3D | Apache 2.0 | About 900 stars | Clash detection, B4 |
| **[three-edge-projection](https://github.com/gkjohnson/three-edge-projection)** | Turns the visible edges of a 3D model into flat lines | MIT | About 350 stars, from the author of the path tracer | Candidate for the vector-section prototype, B2 |
| **[Truck](https://github.com/ricosjp/truck)** | Exact solids with curved surfaces, in Rust | Apache 2.0 | About 1,500 stars. No formal releases listed. | Watched, for curved forms later; not needed at LOD 300 |
| **File formats** |  |  |  |  |
| **[web-ifc](https://github.com/ThatOpen/engine_web-ifc)** | Reads IFC in the browser, for import | MPL 2.0: allowed in a closed product, but changes to its own files must be published | The common IFC engine for web BIM | Browser import only, used unmodified and kept separate, from B3. IFC files are written by our own Rust IFC writer (§11.8) |
| **[ifc-lite](https://github.com/louistrue/ifc-lite)** | IFC engine in Rust with 2D drawings and clash checks | MPL 2.0 | Young: about 450 stars | Watched. Trialled against web-ifc in B3. |
| **[dxf-rs](https://github.com/ixmilia/dxf-rs)** | Reads and writes DXF in Rust | MIT | About 140 stars | Watched (D-049): it reads the clock and draws random numbers on every load, which the core may not do. DXF is read by our own narrow reader in `crates/interop/` (built in B0.5 and fuzzed; sandboxed parsing of uploads is to come, ADR-059) and written by our own writer from B2.6, proven by opening every export in AutoCAD |
| **On the server, in Python** |  |  |  |  |
| **[IfcOpenShell](https://github.com/IfcOpenShell/IfcOpenShell)** | Independent IFC checker: a validation report on our exports and on consultants' models | LGPL 3.0 | The standard open IFC toolkit | Validation only. Server only, used unmodified as a library. Never sent to the browser. From B3. |
| **[openpyxl](https://openpyxl.readthedocs.io/)** | Writes and reads Excel files: area statements, bills of quantities, rate books | MIT | The usual Python library for Excel files | Default, from B0 |
| **[python-docx](https://libraries.io/pypi/python-docx)** | Writes Word documents: project reports that the architect edits further | MIT | The usual Python library for Word files | Default, from B1 |
| **[pdf-writer](https://github.com/typst/pdf-writer), [read-fonts](https://github.com/googlefonts/fontations) and [subsetter](https://github.com/typst/subsetter)** | Write the PDF with its embedded fonts, in the Rust core (`crates/interop/`), not in Python | MIT or Apache 2.0 | Listed in `docs/libraries.md` | Default for PDF, from B0. They replaced ReportLab, which was removed on 2026-12-22 (D-155, D-159) |
| **pypdf** | Reads PDF documents, such as bye-laws and briefs | BSD 3-Clause | Widely used for reading PDFs | Default, from B0 |
| **PyO3** | Lets Python call the Rust core directly | MIT or Apache 2.0 | The standard bridge between Rust and Python | Default, from B0 |

> **How proven is "proven".** Three.js, That Open, web-ifc, IfcOpenShell, Clipper and MapLibre have years of use in building and mapping software. The Rust geometry crates are standard in Rust mapping work but have little history in BIM, because very little BIM has been written in Rust. They are small, permissive and replaceable. That is why each sits behind our own interface, must pass our own reference tests, and has its critical results cross-checked against Clipper2.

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
| **Layout solvers** | Bubble arrangement, element placement, floor assembly from templates, parking counts | The 2D module | All of it |
| **Solids** | Extrusions, sweeps and revolves. Openings are cut in 2D before the solid is made, then clipped by planes (D-109). | Our own sweep-and-clip kernel on the 2D module; a mesh-boolean fallback (`manifold-rust`, after the B3 trial) for the four cases that need one | Element generators: walls, slabs, beams, columns, ducts, pipes, and the kernel itself |
| **Terrain** | Surfaces from elevation data, pads, cut and fill volumes | The 2D module's triangulation | Pads and earthwork quantities |
| **Intersections** | Solid against solid tests | parry (`parry3d`, read before use in B4) | Clash grouping and reporting |
| **Display data** | Triangles and lines for the screen, with levels of detail and shared geometry for repeated units | earcut, then Three.js to draw | What to build for each view |
| **Sections and hidden lines** | Cuts the model and resolves what is visible, as clean vector lines | Settled by the B2 prototype: an edge-projection library, or our own method | Cut logic, line weights, annotation |
| **Spatial index** | Fast lookup by location for snapping and selection | rstar | A thin wrapper |
| **File formats** | IFC, DXF, PDF, Excel, Word, glTF | web-ifc (browser import), IfcOpenShell (validation), pdf-writer with read-fonts and subsetter (D-159), openpyxl, python-docx | The mapping between our model and each format; our own DXF reader and writer; our own IFC 4 writer |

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
2. **A dependency graph from the start.** Only what depends on a change rebuilds. From B0.14 the design graph (`core.graph`) holds memo tables keyed by element version; a full rebuild must equal an incremental update. A ready-made incremental framework (salsa) comes in only if the measurement at 50,000 elements fails.
3. **Geometry is rebuilt from parameters, never edited in place.** One tolerance policy applies across the kernel, so rounding error cannot build up.
4. **The same commands always give the same model.** Replay, tests and collaboration depend on it. From B0.14 two fingerprints prove it: a **state fingerprint** over the stored model only, and a **result fingerprint** over the computed values (D-112).
5. **Every command carries a format version** with upgrade steps, so a project saved today opens after every future update.
6. **Saved states at intervals,** so a long history opens quickly.
7. **One expression engine** serves parameters and quantity formulas. Measurement rules are tested code and are never left to the language model. *Named change (D-103):* rule packs of format 2 add a small rule language, evaluated by the core's rule engine. It is a second, separate expression engine, used only for rules; see `docs/core-build-plan/04-site-location-and-rules.md` and `docs/core-build-plan/15-architecture.md` section 9.
8. **Any instance can be made unique in one step.** It becomes a named variation of its type, which keeps typical units, floors and blocks tidy.
9. **Every record carries its project.** No query, tool or cache works without one. Row-level security is switched on and forced on every table that holds account or project data, and a check fails any new table without it (D-105).
10. **The core knows nothing about the screen.** The browser, the Python server and the tool server all call it the same way.
11. **The server's figures are the official ones** (D-039). Every area, floor area ratio, coverage, quantity and rule result that is stored or printed is computed on the server by the core. A figure from the browser is shown while drawing and never stored as a result. Each printed figure records the core version and the rule sheet version that produced it.
12. **Geometry is tested against values worked out independently** (D-039): by hand or by a second library, and by measuring the built shape, its extents, areas and positions. A saved output file is never the only reference, because it can carry the same mistake as the code that made it.
13. **Derived facts are never stored as truth.** Adjacency, bounding and reachability are computed by the core from stored decisions; no command may write a computed fact, and each derived value records what it was derived from. One tolerance module holds the length tolerance of 1e-6 m.

## 11.5 Database

About 50 tables in nine groups, on standard parts. The building model itself is stored as its history, not as a row for every wall.

1. **Browser**: A working copy of the model in the core, with a local cache of the last saved state
2. **Server**: Checks permissions, orders the commands through the authority library, runs jobs
3. **PostgreSQL 18**: Records, the command history, content, runs and their journal
4. **File storage**: Saved states, uploads, exports, renders, map data, assets, stored by content hash. A file is stored before its record (built); write-once storage is still to come (D-112)
5. **Durable workflows**: Agent runs, analyses, exports and renders. They run on our own leased job queue (`server.jobs`), which stays (D-166)

### Where the building model lives

The source of truth is the **commands** table: every change to a project, in order, with who or which agent made it. A saved state every few hundred commands lets a project open quickly. The core rebuilds the model from the latest saved state plus the commands after it. This one design gives undo, options, the audit trail and the history bar.

*Added 2026-12-10 (D-069).* Beside the history, every element of every project also has a row in an **elements** table, with its properties, quantities and level of development. The row is updated in the same transaction as each command, undo and redo, so the table always agrees with the model. An edit made to a row becomes a model command, and a direct write is refused. A drift check proves that the two agree.

For search, reports and dashboards, each revision also writes a plain copy of its elements and quantities into two reporting tables. They are derived, and can always be rebuilt from the history.

### The nine table groups

| Group | Tables | What they hold |
| --- | --- | --- |
| **Identity** | users, provider_keys now. organisations, memberships and invitations when office accounts arrive in B5.10 (D-110). | Who can sign in, and encrypted keys for AI providers. Later, which office a person belongs to and their role. |
| **Projects** | projects, project_members, options, commands, snapshots, revisions, gates, layers, decisions, project_briefs | The project record with its location and rule sheet version, its disciplines, option branches, the command history, saved states, issued revisions, gate status, layer owners and review states, the decision log and the project brief |
| **Review** | issues, issue_messages, approvals | Comments, mark-ups, clashes and change requests pinned to elements, and every sign-off |
| **Content** | project_type_packs, rule_packs, rule_sheets, library_types, materials, rate_books, rate_items, drawing_standards, assets | Versioned content at three scopes: shared by everyone, one account, or one project |
| **Agents** | Built in B0.7: agents, agent_runs, agent_tasks, agent_steps, agent_calls, agent_tokens. Later: evaluations, threads, thread_messages, memories | Agent settings, skills, every run with its model, usage, cost and outcome, evaluation scores over time, chat threads held by project, and memory at its three scopes. The journal tables are our own record of every run and what a run restarts from (D-166) |
| **Work** | jobs, renders, exports, uploads, context_layers | Long tasks and their results, and imported map layers with their source and licence |
| **Reporting** | element_index, quantity_lines | A searchable copy of every element and every measured quantity, per revision |
| **Business** | plans, subscriptions, invoices | Not built. Only if hosting is ordered (B1.20) |
| **Safety** | audit_log, audit_runs, issues, issue_messages, repairs, audit_marks, audit_switch | Sign-ins, permission changes, exports and agent actions outside the model. Every self-audit with its findings, and every repair with what was wrong, what changed and the result. |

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

> Each account's data, and each project's within it, is separated at the database level by row-level security that is switched on and forced on every table (D-105), backed up, and exportable in full. In Release 1 it stays on the person's own computer, and backup and restore are on the screen (B1.23).

## 11.6 Folder structure

Two structures: the repository the application is built in, and the folders a designer sees inside a project.

### The repository the application is built in

**In force since B0.14, D-147 and D-154.** The tree below is the first proposal. The folders that exist, and the module that owns each, are in `tools/modules/modules.toml`. Where they differ today: the model is in `crates/core-model/`, with `core-graph`, `core-authority`, `core-rules`, `core-api` and `units` beside it; agents, documents, the gateway and research are parts of the one server, `services/api/`; this plan is in `docs/core-build-plan/` and the package logs in `docs/records/`; the screens' agent panel is `apps/web/src/agents/`.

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
│  ├─ solids/                extrusions and sweeps, our own sweep-and-clip kernel (D-109)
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
│  ├─ desktop/               the desktop shell (Tauri 2), from B1.22
│  └─ mobile/                phase B6
├─ services/
│  ├─ api/                   Python: server, sign-in, jobs
│  ├─ agents/                Python: agent runtime, context packs, rule research, skills, evaluations
│  ├─ audit/                 Python: self-audit checks, issue triage, repair runs
│  ├─ documents/             Python: reports, spreadsheets, Word and PDF output
│  ├─ context/               map and surroundings data
│  └─ render/                render jobs through the image-model interface (D-047)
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
│  ├─ render-scenes/         fixed test scenes for the live view and the image-model guides
│  └─ agent-evals/           briefs and sites with scoring
├─ tools/                    scripts, licence check, data import
└─ infra/                    database migrations, installer, release pipeline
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

## 11.7 The server, the authority, and what waits for a trigger

**One server, one database, one file store.** The application server is one always-on Python process. It hosts the Rust core and, inside it, the **authority** (`core.authority`): a pure Rust library with no input or output of its own that orders commands, checks their version, validates them, and applies a proposal by re-executing it. It is to verify approval signatures and never to sign; signing belongs to the approvals component (`server.approvals`), which gets its own key file in B1.11 (moved from B0.7, D-179), and its own process, origin and key service only if the service is hosted (B1.20). Until B1.11 an approval is a server-side record (B0.13), and only a person's own sign-in can keep an option. This is FO-3's default (`docs/core-build-plan/12-phases-and-packages.md` § 12.7): a library inside the Python server, not a separate Rust service, so D-003 stands. It needs one instance that stays on while projects are open; hosted, it does not fit a server that scales to zero or to many copies.

The fault this answered was measured: core calls ran on the server's request loop, so one slow call stalled every user. B0.13 moved core calls to worker threads with Python's lock released (D-112).

**The log key is the fence.** Three written conditions make the command log's key enough to keep one writer per project: the insert asserts its predecessor; the command, its change set, its projections and its approval record commit in one transaction; effects outside the database come after the commit or are safe to repeat.

**On the person's computer; hosting is an option (D-213).** Release 1 runs whole on the person's own computer. If the owner orders hosting (B1.20), the same server and the same migrations run on Google Cloud, Mumbai (D-037), chosen by one setting. The mapping of each part to its local and cloud form is in `docs/core-build-plan/15-architecture.md` section 21.1.

**Deferred parts and their triggers.** Each heavier part has one measured trigger. Until it is met, the part is not built and not designed further. All triggers are proposals adopted with the plan (D-103).

| Deferred part | First form in its place | Trigger |
| --- | --- | --- |
| The authority as a separate Rust service | A Rust library inside the Python server, with Python's lock released | Command acknowledgement p95 above 150 ms under the load test, or one node cannot hold the open projects (FO-3) |
| Leases and fencing tokens | The log key with the three conditions | More than one writer node per project is deployed and a test shows the key is not enough |
| A second always-on instance, with project placement | One instance | The first instance's memory or processor is the measured limit under real load |
| A second region | Mumbai only; the backup bucket | A customer contract requires it, or the recovery targets set for hosting cannot be met without it |
| Self-hosted telemetry | Managed logging, metrics and tracing | The managed bill exceeds the cost of running our own, with an operator in place |
| An incremental framework (salsa) | Hand-written memo tables from B0.14 | The 50,000-element measurement fails with memo tables |
| Log partitioning | One table, project first in every key | A size alarm on the log tables |
| Loading a project in parts | Whole project in memory, limit 250,000 elements | A real project exceeds a reference machine's memory budget |
| WebGPU renderer | WebGL2 | A measured frame-time failure that WebGL2 cannot fix |
| Vector search; a knowledge graph | Exact lookup and PostgreSQL full-text search | The retrieval test set fails with full-text search |
| Tool server for outside assistants, reachable from the internet | Built in B0.7 and in use, from this computer only (D-148, D-170) | Hosting (B1.20), with sign-in by OAuth |
| A live co-editing engine for text and comments | Server-ordered commands | Live co-editing of long text is built (with office accounts, B5.10 to B5.12, D-110) and command ordering proves too coarse |
| A policy engine (Cedar, OpenFGA) | One permission check over one table | A customer needs to define their own policy |
| Per-person encryption keys | Erasure by deleting rows | A lawyer says they are required |
| A successor secret scanner | `gitleaks` | `gitleaks` stops receiving fixes |
| Merged parallel agent tasks | Up to four tasks side by side, each on its own option, never merged (D-166) | Tasks proven not to overlap and a measured gain (agent form 3) |
| Provisional work ahead of a decision | None | Measured waiting at decision points justifies it |
| A service level of 99.5% | Business hours, best effort | A second responder exists |
| In-place workflow changes during a run | Cancel, seal, restart from the last gate | Interrupted runs at updates become a measured nuisance |
| DBOS Transact, then Temporal, in place of our own queue | Our own leased queue (D-166) | Our queue fails its restart check, which brings DBOS back. Temporal only if DBOS is then outgrown, or its licence terms for production use are unacceptable |

## 11.8 Library changes named by the adopted plan

Status words: **in use now** · **at phase or trigger** · **candidate (trial first)** · **dropped**. No library is added to `docs/libraries.md` by this revision; each enters it, with its licence read again on that day, in the package that first uses it. Licences marked *unverified* are from general knowledge (`docs/core-build-plan/13-sources.md` §13.1, U-32, U-33).

| Library or service | Status | Licence | Note |
| --- | --- | --- | --- |
| Rust core; TypeScript and React screens; Python server; PyO3 0.30.1 | In use now | PyO3: MIT or Apache-2.0 | D-003 stands |
| PostgreSQL 18 | In use now (D-067) | PostgreSQL | One private instance, shipped with the application |
| Google Cloud, Mumbai (D-037) | Only for hosting (B1.20, optional) | Service terms | Not used by Release 1 (D-213) |
| DBOS Transact | At trigger (the way back) | MIT | Passed the trial of 2026-12-22 and not taken: its 15 tables carry no account or project and no row-level security, and it brings about 27 packages (D-166). Its library is free for production use; its control program Conductor needs a paid key there (read 2026-12-24) |
| Pydantic AI, with its DBOS integration | Not taken | MIT | The loop is our own, through the gateway (D-166) |
| `mcp` (the Model Context Protocol's Python library) | In use now (B0.7) | MIT | Behind the tool server alone (D-170) |
| Temporal | At trigger (upgrade path only) | MIT | If DBOS comes back and is outgrown |
| pdf-writer, read-fonts, subsetter | In use now (B0.8) | MIT or Apache-2.0 | The core writes the PDF (D-159). ReportLab and Pillow were removed |
| Base UI | Candidate | MIT (read 2026-12-24; what it brings, from the package record, MIT) | Inside `web.design` only, for dialogs, pop-ups, search lists and messages (D-172, D-178) |
| LangGraph | Dropped | — | Not the engine and not a fallback |
| OR-Tools CP-SAT, server-side | Not taken (D-189) | Apache-2.0, but its ready-built package holds parts under EPL-2.0, which our policy does not list | Tried in B0.16. Our own layout engine is used (D-217) |
| petgraph | Not on the technology list | MIT or Apache-2.0 (read 2026-12-24) | Any use passes through `docs/libraries.md` first |
| salsa | At trigger | MIT or Apache-2.0 (read 2026-12-24) | Trigger: the 50,000-element measurement fails |
| Own sweep-and-clip solid kernel | B3 (B3.1) | Own code | The primary kernel (D-109) |
| `manifold-rust` (pure-Rust port of Manifold) | Candidate (trial in B3) | Apache-2.0 | Mesh-boolean fallback for four cases. Acceptance: identical results native and in the browser (U-06). Young, one maintainer |
| Manifold (C++) | Dropped from the core | Apache-2.0 | Not linked into the fingerprinted core (D-109) |
| Clipper2 | In use now (cross-check) | BSL-1.0 | Stays |
| web-ifc | B3 | MPL-2.0, unmodified and kept separate | Browser import only |
| IfcOpenShell | B3 | LGPL, unmodified, server only | Validation only |
| Own Rust IFC writer | B3 | Own code | Writes IFC 4 from the design graph; a new entry in the register |
| Own DXF reader and writer | In use now (reader); writer from B2.6, in Release 1 | Own code | Reader fuzzed (built); sandboxed parsing of uploads to come (ADR-059) (D-049) |
| Tauri 2 | In B1.22 (D-213) | MIT or Apache-2.0 | The desktop shell. Its licence and those of what it brings are read again in B1.22. Electron is the way back |
| DWG | Route decided at B2 entry by the portal trial | LibreDWG is GPL-3.0 (forbidden); `acadrust` is MPL-2.0 (a candidate only after its origin is checked) | No DWG claim before the decision |
| `parry3d` | Candidate, B4 | Apache-2.0 | Clash queries; read before use |
| PostgreSQL full-text search; pgvector and a knowledge graph | Full-text from B1.30; the rest at trigger | PostgreSQL for full-text; pgvector PostgreSQL Licence (read 2026-12-24) | Trigger: a retrieval test set shows full-text failing |
| Cedar, OpenFGA | Dropped | — | Return only if a customer must define their own policy |
| Kùzu; Neo4j | Dropped; never | — | No graph database |
| Passkeys (WebAuthn) with an authenticator-app fallback | Only for hosting (B1.20) | — | Heavy approvals only |
| krilla, harfrust | Candidates | MIT or Apache-2.0; MIT (read 2026-12-24) | Text shaping, and other PDF needs of the drawing sheets; the core already writes PDF with pdf-writer (D-159) |
| three-gpu-pathtracer, Blender Cycles | Backlog (D-047) | MIT; Apache-2.0 (Blender GPL, server only) | Kept in case customers need physically exact light |
| Uniclass and OmniClass tables; carbon factor data | Read (B0.16) | Uniclass CC BY-ND 4.0: not settled, it needs a decision record and an answer from its owner. OmniClass: not without a licence from CSI. ICE carbon data: no commercial use | No open Indian carbon source was found; `docs/libraries.md` has the details |

The record of why each architectural choice was made is in the decision records of `docs/core-build-plan/15-architecture.md` section 23, notably ADR-013 to ADR-015 (the agent engine; D-166 now holds), ADR-008 (the authority in Rust, inside the server), ADR-025 (the renderer port, WebGL2 first) and ADR-060 (our own solid kernel).

## 11.9 The repository: public, proprietary, protected

- **Public by choice.** The repository stays public by the owner's choice (free pipeline minutes). It holds no secrets.
- **The licence stays "proprietary and confidential"** (D-111). `LICENSE` is unchanged: all rights reserved. D-001 stands apart from the word "private". A lawyer's review before release stays open (O-12 of the decision log).
- **What stays out of the public repository.** Real rule packs with quoted bye-law and BIS text, and production prompts, are kept in a private store and loaded by hash. The engine, the pack format and synthetic packs are public. No verbatim BIS text enters the repository.
- **Protections on** (D-113). A ruleset guards the main branch: pull request only, the required checks, squash only, no force push, no deletion, no bypass. Also on: secret scanning, push protection, Dependabot alerts and security updates, private vulnerability reporting, CodeQL, actions pinned by commit, and interactions limited to collaborators until 2027-06-12. Two scanning options need a paid plan and stay off. `just merge` stays the only way to merge, and our own main guard stays.
