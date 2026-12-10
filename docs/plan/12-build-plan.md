---
id: PLAN-12
title: "Build plan"
type: plan
section: 12
status: approved
owner: Prakash
updated: 2026-12-10
summary: "Design track and build track, the seven build phases, B0 work packages, starting scope, method, risks and open decisions"
read_when: "Planning a phase or checking what a phase must deliver"
source: "Arcazar BIM Studio - Core Development Plan.html, section 12"
editable_by_agent: false
---
# 12 Build plan

The web application is built in six phases. Every phase ends in something you can use and a test, and the first paid product arrives with the second phase. Mobile is the seventh.

## 12.1 Design track and build track

These are different things with different clocks. A design phase is something an architect goes through on every project, in days or weeks. A build phase is something we go through once, in months, to make that capability exist.

- **Design phases D1 to D7** (Track A · used on every project): Brief, concept, schematic design, design development, coordination, documentation, construction. They group the 11 pipeline stages S1 to S11.
- **Build phases B0 to B6** (Track B · done once): The order in which we develop the application: foundations first, then one group of design stages at a time on the web, then mobile.

### How the tracks meet

Read across a row to see what a build phase delivers. Read down a column to see when a design stage becomes usable. A filled cell is the build phase that first delivers that stage.

| Build phase | D1 Brief and feasibility |  | D2 Concept |  | D3 Schematic design |  | D4 Design development |  | D5 Technical coordination |  | D6 Documentation and tender |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | S2 | S3 | S4 | S5 | S6 | S7 | S8 | S9 | S10 | S11 |  |
| **B0** Foundations and first working slice | Foundations, plus a working slice: a site on the map, its plot, a researched rule sheet, the buildable envelope, boxes with live areas, 3D massing, a feasibility report and the self-audit. |  |  |  |  |  |  |  |  |  |  |
| **B1** Site and concept studio: first paid product | S1 | S2 | S3 | S4 |  |  |  |  |  |  |  |
| **B2** Plans, drawings and quantities |  |  |  |  | S5 | S6 |  |  |  |  |  |
| **B3** 3D BIM, the full element library and render studio |  |  |  |  |  |  | S7 | S8 |  |  |  |
| **B4** Disciplines, review and collaboration |  |  |  |  |  |  |  |  | S9 | S10 |  |
| **B5** Delivery, estimation and studio rendering |  |  |  |  |  |  |  |  |  |  | S11 |
| **B6** Mobile application | The same eleven stages on phone and tablet, voice-first, once they work on the web. |  |  |  |  |  |  |  |  |  |  |

*Columns are the design track. Rows are the build track. Earlier stages keep improving in later build phases as libraries, rule packs and agents grow.*

## 12.2 Build phases

Seven phases. B0 to B5 build the web application. B6 takes it to mobile once the web application works. Each phase ends in something usable and an exit test. B0 ends in a working slice, and B1 is the first paid product: a site and concept studio.

| Phase | Capability you get | My estimate | Exit test |
| --- | --- | --- | --- |
| **B0 Foundations and first working slice** | A working slice you can test yourself: find the site on the map, trace or enter the plot, confirm the researched rule sheet, get the buildable envelope and permissible area, place and stretch boxes with live figures, see the massing in 3D, export a feasibility report, and watch the self-audit catch and repair a fault | 2.5 to 3.5 months | Five reference sites give envelopes and permissible areas that match a hand calculation, both by hand and in an unattended agent run. Every value on a researched rule sheet shows its source. Planted faults are caught by the self-audit. No project can read another. |
| **B1 Site and concept studio: first paid product** | A product to sell: from a pin on the map to rule-checked concept options, bubble diagrams, site layouts, massing in context and a feasibility report, by hand or hands-free | 4.5 to 6 months | Three real sites of different shapes give envelopes and areas that match a manual bye-law calculation, an unattended run produces compared options and a report, a planted application defect is repaired through the pipeline, and the first customers have paid. |
| **B2 Plans, drawings and quantities** | Plans drawn and edited freely, a concept drawing set and a first bill of quantities straight from them, with provisional and approved status tracked | 5 to 7 months | A set fit for concept approval opens in AutoCAD with no clean-up, three working architects can draft and edit a floor without help, and wall, floor and finish quantities match a hand take-off. |
| **B3 3D BIM, the full element library and render studio** | Approved plans become a measured, render-ready BIM model at once, built from a complete and editable library | 6.5 to 7.5 months | Quantities for one real building match a manual take-off within an agreed tolerance, and its IFC opens cleanly in Revit. |
| **B4 Structure, review and collaboration** | The structure is modelled, and consultants work and review in their own layers, alongside agents. Services consultants' files come in as references (D-041). | 4 to 5.5 months | One floor coordinated with every clash between structure, architecture and the consultants' reference files reported, through a full review cycle with a real consultant. |
| **B5 Delivery, estimation, studio rendering, then building services** | A package ready to issue, with cost, time and final images. Building services come last of all (D-041). | 4.5 to 6.5 months, then continuing | A tender-ready package a consultant accepts without redrawing, and then one floor with mechanical, electrical, plumbing and fire layers routed and clash-checked. |
| **B6 Mobile application** | Direct an autonomous design run by voice and review the result anywhere | 2 to 3 months, after the web application works | A hands-free run from brief to compared options completed on a phone, and a review cycle completed on site. |

### What each phase builds, in full

| Phase | What we build |
| --- | --- |
| **B0 Foundations and first working slice** | Repository, automated tests, release pipeline and the library register with its licence check. Geometry layer: our own interface over proven permissive libraries. Project model, commands, history and options. Python server: sign-in, database, file storage, job system and project export. Single-person accounts, each holding any number of sealed projects, with an automated leak test. Web shell and design system: top bar, ribbon of tools by discipline, docked glass panels and a project browser (D-040), a map to find the site, a canvas to trace or enter the plot and to drag and stretch boxes, and a 3D massing view. Rule sheet and rule engine: the AI researches the rules for the location with sources, you confirm, the engine computes. A verified rule sheet for one Uttar Pradesh authority and building type. Agent runtime in Python, tool server, context pack builder and evaluation suite, with Claude as the default AI model. A feasibility report of two to three pages. Self-audit in the background after every run, with an issues list, notifications, a log, and Fix and report for issues in a project. |
| **B1 Site and concept studio: first paid product** | Verified rule sheets for ten cities in Uttar Pradesh and for Delhi, in five building categories. AI-researched sheets for any other location, which users can confirm and share with everyone through the community library. Charter with space programme. Location: address search, import of roads, neighbours and terrain as a context model, coordinate handling, units and number formats. Location analysis: road width per edge, sun and shadow, indicative overlays. Concept canvas in full: bubbles, boxes and free shapes to drag, stretch, reshape, link, stack and promote. Site layout: generators for two or three block forms, manual layout always, parking counts, open space. Feasibility: FAR, coverage, height, yield, parking and a rough cost from your own rate book. Options compared side by side. 3D massing in its surroundings. A detailed feasibility report and a project report starter, as PDF, Word and spreadsheet. Chat and voice, project brief, decision log and task threads. Visual self-check for agents. Claude as the default AI model, with the gateway ready for a second. Outside assistants (Claude, ChatGPT, the Gemini command-line tool, local models) connected to the tool server through the person's own subscription (D-046). Typed commands in the command line (D-045). AI mood images. Sample projects and guided tours. Subscription billing and usage credits. Rule and content tools. Terms and responsibility notices. Fix and report extended to content, and the application repair pipeline. |
| **B2 Plans, drawings and quantities** | A prototype of vector sections in the first month, to settle the method. Canvas-first screen with up to four linked windows. Layer tree to three depths with solo, set and all. The full plan editor: walls, rooms, openings, cores and stairs with snapping, typed dimensions, trim, extend, offset, mirror, array, curved walls and copying between levels. Floors assembled from unit, core and corridor templates, then freely edited. Levels and typical floors. Underlays from DXF, PDF and images, with assisted tracing. Composition schema, expression engine and the composition editor: add, remove, reorder and resize components, and create your own types, kept in your own library. Library families for walls, floors, openings and finishes. Quantities from the plans, measured by rule, with a bill of quantities priced from your rate book. Drawing engine with line weights, hatches, dimensions and tags. Office drawing templates. DXF and PDF to scale. Mark-up. Gates. Command palette and shortcuts. |
| **B3 3D BIM, the full element library and render studio** | One-step 3D generation with orbit and walk-through navigation, core stacking, zones and multiple blocks. Solids with openings, with cuts handled by a proven solid-modelling library. The full element library: all twelve categories and about 180 families, Indian and Western, with every type marked draft or verified. The shared library: users publish types and objects for everyone, each one audited before it is listed, and agents search the library before composing anything new. Sections and details added, moved and removed anywhere. Surfaces and materials. Asset library of textures, furniture, planting and skies. Sections and elevations. Layer-accurate quantities. Render studio (D-047): cameras, sun by date and time, skies, materials, styles and walkthrough paths in the live view, with renders from image models guided by that view, and a gallery. Computed sun and shadow studies. Export to existing render tools. Read-only share link for clients. IFC export, checked in an independent reader and in Revit, and IFC import as a reference model. |
| **B4 Structure, review and collaboration** | Structure layer with grids, members and reinforcement data. Consultants' IFC and DXF files, services included, imported as reference layers. Clash detection. Export to structural analysis software. Review workflow. Team accounts with roles, layer ownership and live collaboration. Full Agent Studio and skill sharing. Further AI models through the gateway. |
| **B5 Delivery, estimation, studio rendering, then building services** | Sheets and general arrangement drawings. Published schedules of rates beside your own rate book. Cost plan and 4D programme. Full project report generation. High-resolution renders, series and walkthrough films from image and video models (D-047). Revit add-in. Last of all (D-041): services layers for mechanical (with heating, ventilation and air conditioning), electrical, plumbing and fire, with manual routing tools and automatic fittings, risers and shafts, and clash checks with the rest of the model. |
| **B6 Mobile application** | Phone and tablet layouts of every workspace, with touch and pen gestures: pinch to zoom, drag to modify, pen to draw. An installable app or native shell, chosen after a trial. Voice-first hands-free runs. Review, mark-up and approval on site. A local cache for poor connections. |

At 15 to 20 hours of your time a week, the working slice takes about 3 months, the first paid product arrives at about 7 to 9.5 months, plans and quantities at about 12 to 16.5 months, and full 3D BIM with the whole element library and render studio at about 18.5 to 24 months. B4 and B5 bring the web application to about 27 to 36 months. Plan on 35. B6 adds 2 to 3 months for mobile.

This is the full plan, built for accuracy against what Revit and AutoCAD produce, with nothing held back to save time. Existing libraries remove the riskiest geometry work. The time goes into the plan editor, the content of the rule sheets and the element library, the discipline tools, and testing with real users.

Three ways to shorten it without cutting anything: more of your own hours, which is the largest single lever; one front-end developer for the plan editor; and independent modules built in parallel sessions.

The dates are re-planned at the B0 exit from the measured speed of B0 (D-039).

- These are my estimates, not measurements.
- Claude writes and tests the code. You direct, review and test on real projects for about 15 to 20 hours a week.
- A phase ends at its exit test, not at a date.
- The web application comes first. A phone browser can open it for viewing from B1, but phone and tablet layouts, voice-first use and an installable app are B6.
- B0 ends in a working slice of the first product, so B1 deepens something that already runs.
- Every phase after B0 ends in something that can be sold. A phase starts when the one before has passed its exit test.

## 12.3 Phase B0 work packages

This is where the build starts, and it is all that needs to be held in mind for the first two and a half to three and a half months. Each package is one specification, built in its own sessions, and it is finished only when its check passes. Together they end in something you can run and judge yourself.

| No. | Work package | Delivers | Built on | Validation check |
| --- | --- | --- | --- | --- |
| B0.1 | **Repository, pipeline and library register** | Repository layout, the short instruction file, automated build and tests, the licence check, the scan for forbidden source, the register of libraries | Standard build tools | A change that fails a test, adds a GPL library or contains a forbidden file is blocked automatically. Every library in use appears in the register with its licence. |
| B0.2 | **Geometry layer** | Our interface for polygons with holes and arcs: offset, including a different distance on each edge, union, difference, area, triangulation, nearest-point lookup | i_overlay, geo, cavalier_contours, earcut, rstar | Areas and offsets match exact formulas on convex, concave, holed and five-sided plots. Results agree with Clipper2. Randomised tests pass. It runs in the browser. |
| B0.3 | **Project model, commands and history** | The hierarchy from project to space, with sketch objects, parameters, permanent identities and the dependency graph. The command log with format versions, saved states, undo and redo, option branches. | Our own code | Replaying a history from empty equals the saved state. A hundred random commands undone return the model to its exact start. One changed parameter rebuilds only what depends on it. |
| B0.4 | **Server, accounts and isolation** | The Python server with the Rust core callable from it. One person per account, any number of projects, each sealed. The database, file storage, the job system, project export. | Python, PyO3, PostgreSQL, a hosted sign-in service | The leak test: one account cannot see another's projects, and an agent in one project cannot read or write another, through any screen, tool or query |
| B0.5 | **Web shell, map and design system** | The browser application with the core in a background worker. The design system and three themes. Top bar, ribbon of tools by discipline, docked glass panels, project browser and status bar (D-040). A map to find the site. A canvas to trace the plot, enter it by sides and angles or bearings, or import it from DXF, and to drag and stretch boxes. A 3D massing view. | React, MapLibre, Three.js, dxf-rs, a design skill | A five-sided plot entered by dimensions closes and reports the right area. A plot traced on the map and a DXF survey both land to scale. Dragging a box stays smooth on a mid-range laptop. The core's download is measured against the 5 MB target. |
| B0.6 | **Rule sheet and rule engine** | The rule sheet format: each value with its clause, source link and status. AI research that fills a sheet for a location. The engine that applies setbacks, FAR, ground coverage and height. One verified sheet, for one Uttar Pradesh authority and one building category. | Our own code on the geometry layer, and web research by the agent | With the verified sheet, the envelope and permissible area match a hand calculation on five reference sites. For three other cities, every researched value carries a working source link and is marked unverified until confirmed. |
| B0.7 | **Agent runtime and tools** | The command language published as tools, Claude as the AI model, the context pack builder, the first evaluation suite | Python, the Model Context Protocol and the Claude API | From a written brief and a located plot, an agent produces a rule-checked massing unattended. Evaluation scores are recorded. The context pack stays inside its size limit. |
| B0.8 | **Feasibility report** | A report of two to three pages: the site and plot, the rule sheet with sources and status, the area, FAR, coverage and height calculation, a plan and 3D views of the massing, assumptions and notes. PDF, with the area statement as a spreadsheet. | ReportLab, openpyxl | Every figure in the report equals the figure in the model. Unverified values are marked on every page. The report regenerates after a change. |
| B0.9 | **Self-audit and issues** | The audit that runs in the background after every agent run, save and export. The issues list with severity and evidence. Notifications. The repair log. Fix and report for issues in a project. | Python, on the checks the core already exposes | Twenty planted faults, such as an unclosed boundary, areas that do not add up, a rule value without a source and a report figure that differs from the model, are all caught and listed. Fix and report repairs the repairable ones, re-audits, and reports the rest with what it would take. Every step is in the log. Editing is as smooth with the audit running as with it switched off. |

| B0.10 | **Local database** | A permanent local PostgreSQL like the cloud one, inside the application's own data folder, started with one command, with backup, restore and a check | PostgreSQL 18 | A project made, the application closed and opened again, and the project is still there. A backup restores to the same state. |
| B0.11 | **Element properties in the database** | The property catalogue in modules: every kind's properties, each required from a level of development, families, space types and units at set-up. Every element in the database following the model, with edits turned into commands, in three layers: standard, office and project. | Our own code | The catalogue checks itself, every file is loaded, and the database never disagrees with the model. |
| B0.12 | **Space planning on the grid** | The programme from templates, room relationships, rooms as coloured flat outlines on each level, the block's grid, and the core marking every column that would stand inside a room, proposing grids that fit the rooms, and checking circulation and wet-room stacking | Our own code on the geometry layer | A worked house plan on a 300 mm module grid shows no column inside a bedroom, toilet or lobby, and the counts match a hand calculation. |

*Added 2026-12-10 (D-074, D-075).* B0.10 to B0.12 were added at the owner's direction. They are built in the order B0.10, B0.11, B0.12, then B0.6 to B0.9. Before more is built, the specifications from B0.6 onwards, and the packages of every later phase, are reworked into self-contained modules. Each module has its own interface, its own checks and its own errors, so a fault in one can be found and fixed without touching the others.

> **Phase exit.** Find a real site on the map, trace or enter its plot, confirm the researched rule sheet, get the buildable envelope and permissible area, place and stretch boxes with live FAR and coverage, see the massing in 3D and export the feasibility report, both by hand and in an unattended agent run, with the self-audit catching planted faults. Packages B0.2, B0.3 and B0.4 do not depend on each other and can be built in parallel sessions.

## 12.4 What each part starts with

Each part of the plan was tested against two questions: can it be built, and can an AI really run it? Where the answer was "not fully, today", the part starts narrower and widens later. Two things are never reduced: the checks that protect quality, and the designer's freedom to edit and customise.

| Area | Starts with |
| --- | --- |
| **Site** | Found on a map, with roads, neighbours and terrain imported as a context model. The plot is traced, entered by sides and angles or bearings, sketched to scale or imported from DXF. |
| **Rules** | Verified sheets for ten cities in Uttar Pradesh and for Delhi, in five building categories. For anywhere else, an AI-researched sheet that a user confirms and can share with everyone. The engine does every calculation. |
| **Accounts** | One person per account, with any number of projects. Team and shared accounts arrive in B4. |
| **Reports** | A feasibility report of two to three pages in B0, growing into a full project report, as PDF, Word and spreadsheet. |
| **Self-audit** | From B0: an audit after every run, an issues list, and Fix and report for issues in a project. From B1: repairs to content, and the application repair pipeline. |
| **Geometry** | Proven permissive libraries behind our own interface. We write only what is specific to buildings. |
| **Languages** | Rust for the core, TypeScript for the screens, Python for the server, agents, audit and documents. |
| **Site layouts** | Generators for two or three block forms in one project type. Dragging by hand always works. Parking starts as counts and simple bays. |
| **Floor plans** | Assembled from unit, core and corridor templates, then edited without limits in the plan editor. Free subdivision by the agent is secondary. |
| **Plan editor** | Full editing of walls, rooms, openings, cores and stairs: snapping, typed dimensions, trim, extend, offset, mirror, array, curved walls and copying between levels. It is aimed at buildings, not at general-purpose drafting. |
| **Drawings** | General arrangement drawings and schedules to one drawing standard, with tidy-up tools. Construction details follow. |
| **3D generation** | Flat roofs, straight and dog-leg stairs. Pitched roofs and other stairs follow. |
| **Wall and floor layers** | Exact in data and quantities from the start. Drawn geometry uses simple join rules at corners and openings. |
| **Element library** | All twelve categories and about 180 families by the end of B3, Indian and Western. The agent drafts each type, and a hand-checked take-off moves it from draft to verified. The status shows on every type. Users publish their own types and objects to a shared library, and agents look there first. |
| **Customising** | Any type, component, layer, level, section, detail, rule sheet or report template can be added, changed or removed, by hand or by asking. |
| **Rendering** | AI impressions in B1. The live view with renders from image models guided by it in B3, with cameras, sun, materials and walkthroughs. High-resolution output and film in B5 (D-047). |
| **Structure** | Grid, member layout and rule-of-thumb sizes from the agent, with export to analysis software. The engineer's design governs. |
| **Building services** | Manual routing tools with automatic fittings. Shafts and risers placed by rule. Consultants' own files can also come in as reference layers. |
| **Environmental studies** | Sun and shadow computed from the location. Wind and noise shown as indicative overlays, labelled as such. |
| **Options** | Combining options means copying chosen elements from one into another. |
| **Rates** | Your own rate book imported from a spreadsheet. Published schedules follow once obtained and permitted for this use. |
| **IFC** | Export checked in an independent reader and in Revit. Import as a reference model to design around. |
| **DXF and DWG** | DXF in from B0 and out from B2. A DWG conversion route is chosen in B2, because DWG is proprietary. |
| **AI models** | Claude as the default model. Any other is marked supported only after it passes the evaluation suite. |
| **Working together** | One person per account at first. Team accounts, layer ownership and live collaboration arrive in B4. |
| **Free-form geometry** | Straight and arc geometry, extrusions, sweeps and revolves. Double-curved forms as reference geometry or faceted masses. |

> **Not promised by anyone today,** and so not promised here: good free-form floor plans from an AI alone, automatic routing of all services, and wind simulation in a browser. **Deferred beyond B6:** automatic routing of services, energy and carbon analysis, tracking construction progress, and a marketplace for third-party extensions. Each is allowed for in the model so it can be added later.

### What hands-free means at each phase

1. **After B1**: A brief and a pin on the map become compared, rule-checked site options, unattended, for the first project type.
2. **After B2**: The chosen option becomes floor plans and a concept drawing set from templates, ready for the designer's edits.
3. **After B3**: Approved plans become a BIM model with types, finishes, quantities and images.
4. **After B4**: Consultants' files are checked for clashes, and the structure gets a first pass for the engineer to correct. Services get theirs at the end of B5 (D-041).
5. **Always**: The run does the production. A person judges, edits and approves.

## 12.5 Method and tools

How the application gets built without the plan and the code drifting apart, how context is kept small over a long build, and which Claude tool does which job.

### Working practices

| Practice | What it means here |
| --- | --- |
| **Specifications live in the repository** | Each module has a Markdown specification with its acceptance tests. Claude Code builds from the file, and the file is updated when a decision changes. |
| **A short instruction file** | CLAUDE.md holds only what every session needs: how to build, how to test, and the rules that never bend. Claude Code's guidance is to keep it under 200 lines and put the rest in rules that load only for matching folders. |
| **One module, one fresh session** | Each task starts with a clean context and one specification. Sessions that write the core never open Forma's repository. |
| **Tests are the referee** | Every task ends with a command Claude runs itself: unit tests, the reference take-offs, the IFC check, the agent evaluations. Done means the checks pass, with the output shown. |
| **Design skills for interface work** | Every session that writes a screen first loads a design skill and the design system file. See Visual language and design method. |
| **A second look** | A separate session reviews each finished module against its specification and reports gaps in correctness. |
| **The self-audit runs on the build too** | The audit that protects users also runs after every build session: planted faults must be caught, and a defect found in use goes through the same repair pipeline. See Self-audit, issues and repair. |
| **Reference projects** | Two or three real buildings with known areas and quantities sit in the tests folder. Every phase is measured against them. |
| **Decisions are written down** | One short record per decision, with the reason, so later sessions do not reopen it. |
| **The plan is never loaded whole** | A session reads one specification and the interfaces of the modules it depends on. Small crates and short specifications keep every task inside what one session can hold. |
| **Status lives in a file** | Each phase has a status file: what is done, what is in progress, what is next. A new session starts from that file, not from a past conversation. |
| **Automated checks on every change** | Build, tests, licence check of dependencies, and a search for any forbidden source, before anything merges. |

### Which Claude tool for which job

| Tool | Use it for | Why |
| --- | --- | --- |
| **This planning conversation** | Research, plans, reviews, documents | Its workspace is temporary, so it is the wrong home for a codebase that will grow for two years |
| **Claude Code on your computer** | The build itself, in a real repository | It works in your project folder, runs the Rust and web builds and the tests, and keeps everything in version control. The terminal, the desktop app and the editor extensions run the same engine and share project settings. |
| **Claude Code desktop app** | Interface work and reviewing changes | It shows differences visually, previews the running web application in a browser pane, and runs sessions side by side |
| **Claude Code in the terminal** | Scripted and automated work | It has the complete feature set, including scripting |
| **Claude Code cloud sessions** | Long tasks that need little steering | They keep running after you disconnect |
| **A private repository host** | The code, automated checks, review of changes | One history, backed up, with checks on every change |

> Claude Code details are from its documentation, listed under Sources, and may change. The working practices are my recommendation.

## 12.6 Risks

Scope is the largest risk, and the plan contains it by making every phase useful on its own. After scope, the five that matter most are wrong quantities, the feel of the plan editor, the quality of generated plans, clean vector sections, and keeping a two-year build consistent. Each has a containment in the register.

### Risk register: nineteen risks and how each is contained

| Risk | Why it matters | Containment |
| --- | --- | --- |
| **Scope** | The full vision is larger than any one-person build has delivered | Every phase ends in something usable and sellable. B1 ships as a product, so income and real use begin early while the full plan continues. |
| **Wrong quantities** | One bad bill of quantities ends trust in the tool | Reference tests on every component formula, measurement rules verified against code text, traceability from every number to its elements |
| **Library depth** | About 180 families, each with sized types and compositions, is a large body of content to get right | The agent drafts every type from the library data. A hand-checked take-off moves a type from draft to verified, and the status shows wherever the type is used. The most used families are verified first. |
| **Automatic repair** | An automatic fix can be wrong, or make something else worse | Repairs to a project are ordinary commands that can be undone. Repairs to the application pass the whole test suite and a staged release. Every repair is logged, and a failed one says what it would take. |
| **Shared content** | A rule sheet or component published by one user can be wrong, outdated or not theirs to share | Every shared item is audited before listing and shows its status and author. Disputes are visible to all. Projects keep the version they used. The publisher confirms the right to share. |
| **AI-researched rules** | Bye-laws are amended, and an AI can misread or invent a clause | Every value carries its source and status. Nothing counts as checked until a person confirms it. The engine does the arithmetic. Verified sheets for Uttar Pradesh. |
| **Map data** | Open data is uneven across Indian cities, and paid data restricts use | Show source and confidence on every layer. Make the context editable. Never treat a map as a survey. |
| **AI cost and change** | Model prices and features shift, and assistant integrations change without notice | The gateway isolates the product from any one provider. Usage credits pass the cost through. |
| **Licence and name** | The code must be clean of copyleft, and Forma is Autodesk's name in this industry | No Forma source, permissive libraries only, a licence check on every build and a lawyer's review before release. Arcazar BIM Studio is the working name, with a trademark and domain check before anything is public. |
| **Large models in a browser** | Memory and frame rate limit model size on phones | A first measurement in B0.5: 5,000 elements over 20 levels, memory and frame time recorded (D-039). Test with real project sizes in B1. Stream and instance geometry. |
| **Competition** | Autodesk Forma and Snaptrude already serve early design in the browser | Compete where they are thin: Indian codes and rates, component-level quantities, open AI choice, price |
| **Plan editor** | A drafting canvas that feels right is the largest piece of interface work, and architects judge it in seconds | Limit it to building elements. A feel trial at the start of B1: snapping, typed dimensions and dragging a wall, tried by two working architects before the plan editor is built (D-039). Give B2 more time. Test with working architects every two weeks. |
| **Quality of generated plans** | No AI today designs good floor plans from nothing reliably | Assemble from templates. Keep everything editable. Measure quality with the evaluation suite, not by impression. |
| **Vector sections and elevations** | Clean line drawings need hidden-line removal, which is hard to make dependable | Prototype it in the first month of B2, trying an existing edge-projection library before writing our own |
| **Cost of autonomous runs** | A long unattended run can use a great deal of AI model time | A budget on every run, cheaper models for routine steps, and usage credits so cost follows use |
| **Studio rendering** | A material must look the same in the live view and in the cloud engine, and graphics servers cost money | Fixed test scenes compared after every change. Stills before film. Every job states its credit cost first. |
| **Dependence on libraries** | A library can be abandoned, change its licence or carry a defect | Each sits behind our own interface with our own tests. Versions are pinned. The register records the route out. Critical geometry is cross-checked against a second library. |
| **A long build with short memory** | An AI session remembers nothing of the last one, so plan and code can drift over two years | Specifications, decisions and status live in files. One work package per session. Tests are the referee. |
| **Professional responsibility** | Outputs look authoritative, but the architect and engineers remain responsible for them | Clear terms, drafts marked as drafts, code checks presented as aids, sign-off by named people |

## 12.7 Decisions that are yours

1. A trademark and domain check on the name Arcazar, including similar names already used in architecture.
2. The ten Uttar Pradesh cities and their authorities for the verified rule sheets.
3. Which element families are verified first.
4. Whether customers may bring their own AI keys. Claude is the default model.
5. Whether B1 launches publicly as a feasibility tool or stays private until B3.
6. The real projects that serve as acceptance tests for each phase.
7. The legal owner named in the licence.
8. Whether to bring in a front-end developer for the plan editor.
9. Two or three working architects who will test every phase.
10. The map tile and address search providers, and the sign-in and payment services, all chosen in B0.
