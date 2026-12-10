---
id: PLAN-14
title: "Modules and fault isolation"
type: plan
section: 14
status: approved
owner: Prakash
updated: 2026-12-10
summary: "Every module of the application across all phases, the contract each one keeps, how a fault stays inside its module, and how every package is specified, built, tested and fixed module by module"
read_when: "Planning or specifying any work package, adding a module, or fixing a fault"
source: "Added at the owner's direction, 2026-12-10 (D-074, D-076)"
editable_by_agent: false
---
# 14 Modules and fault isolation

The application is built from modules. Each module does one job, owns its own data, and talks to other modules only through its published interface. A fault in one module is found, fixed and tested in that module, without touching the others. While it is being fixed, the rest of the application keeps working.

This section governs every package from B0.6 onwards, in every phase. A package delivers or extends one or more of the modules listed in 14.3.

## 14.1 What a module is

Every module has a **contract card**. The card is written in the specification of the package that builds the module, and kept up to date whenever the module changes.

| Field | What it states |
| --- | --- |
| **Id** | A lasting name, such as `core.rules`. The first part is its layer: `core`, `data`, `server`, `agents`, `web`, `addin` (code that runs inside another program) or `infra`. |
| **Job** | One sentence. If it needs two, it is two modules. |
| **Interface** | What other modules may call: functions, commands, routes, events or files. Nothing else is public. |
| **Owns** | The data only it writes: tables, files, or parts of the model. |
| **Depends on** | The modules it calls, through their interfaces only. Dependencies never form a loop. |
| **Errors** | Every error it can return, each with a code `<module>.<error>` and a message a person can act on. |
| **If it fails** | What the rest of the application does meanwhile, such as "the Rules panel says the rule engine is unavailable; drawing and editing go on". |
| **Checks** | Its own tests, its contract tests, and the one command that runs both: `just test-module <id>`. |
| **Format version** | The version of every file, message or table it publishes. A change that breaks a reader is a new version with an upgrade. |

## 14.2 How a fault stays inside its module

1. **Core (Rust).**
   - A core function never panics on bad input. It returns an error with its module's code.
   - A command is applied completely or not at all, so a failed command leaves the model as it was.
   - One failing check, such as the rule engine on a broken sheet, returns its error and does not stop the other checks.
2. **Data.**
   - Every data file (catalogue module, rule sheet, template, rate book) is checked when it is loaded, and a fault names the file and the line.
   - A faulty file is refused on its own. The last good version stays in use, and the fault is reported.
3. **Server (Python).**
   - Each module has its own routes and its own job types.
   - An error leaves the module as a structured problem response that carries the module id and the error code.
   - A failed job is retried within its limits and then reported. It never blocks other jobs.
   - Each module has a health check.
4. **Agents.**
   - An agent acts only through the published commands, so its changes pass the same checks as a person's.
   - A failed tool call is returned to the agent as an error to handle. A run that fails stops cleanly and leaves the project as it was before the failed step, with the failure in the log.
5. **Web.**
   - Each panel, view and tool sits inside its own error boundary.
   - If one fails, it shows "This panel stopped working", with the error and Report, and the rest of the screen keeps working.
   - The work in progress is never lost: changes are in the queue (B0.5).
6. **Switching off.** Every module that a person can see has a switch. A module that keeps failing can be turned off for one account or for everyone, and the application goes on without it.
7. **The audit (B0.9).** The audit compares the modules with each other, for example the register against the model or a report figure against the model. It reports any disagreement as an issue, which names the module at fault.

## 14.3 The module map

The modules of the whole application, by layer, with the phase in which each arrives. A module arriving later may be started small and grow in later phases; its contract card says what each phase adds.

**Core (Rust)**

| Id | Job | Arrives |
| --- | --- | --- |
| `core.geometry` | Polygons with holes and arcs: offsets, unions, areas, triangulation (`crates/geom2d/`) | B0.2 |
| `core.spatial` | Spatial index and nearest-point lookup (`crates/spatial/`) | B0.2 |
| `core.tessellate` | Shapes made ready for display (`crates/tessellate/`) | B0.2 |
| `core.model` | The project model, commands, history, undo and options (`crates/model/`) | B0.3 |
| `core.catalogue` | Properties, kinds, families, space types, and the three layers (`crates/model/src/catalogue.rs`) | B0.11 |
| `core.lod` | Levels of development: target, reached, and the questions | B0.11 |
| `core.units` | Every value shown or typed, in the project's units | B0.11 |
| `core.planning` | Programme, adjacency score, column conflicts, grid proposals, layout checks | B0.12 |
| `core.rules` | The rule engine: envelope, FAR, coverage, height, room minimums | B0.6 |
| `core.site` | Location analysis: road width per edge, sun and shadow, indicative overlays | B1, grows in B3 |
| `core.layout` | Site layout generators for block forms, parking counts, open space | B1 |
| `core.cost` | Cost from quantities and rates: rough cost first, then the cost plan and 4D programme | B1, grows in B5 |
| `core.interop` | DXF in, then IFC and DXF out (`crates/interop/`) | B0.5, grows in B2 and B3 |
| `core.api` | The one interface the server and the browser call (`crates/core-api/`, with `core-py` and `core-wasm`) | B0.3 |
| `core.topology` | Walls joined into a graph, and rooms and openings found | B2 |
| `core.drawings` | Plans, sections and elevations as vectors, with dimensions | B0.8 (the report's plot plan and axonometric), grows in B2 |
| `core.quantities` | Take-off by measurement rule | B2 |
| `core.compositions` | The composition schema and the expression engine that sizes and measures components (5.3) | B2 |
| `core.solids` | 3D solids with openings, over a proven solid-modelling library | B3 |
| `core.structure` | Members, reinforcement data, the analytical model | B4 |
| `core.clash` | Clash detection | B4 |
| `core.services` | Services runs and their routing | B5 |

**Data**

| Id | Job | Arrives |
| --- | --- | --- |
| `data.catalogue` | The catalogue modules (`crates/model/catalogue/`) | B0.11 |
| `data.templates` | Programme templates by project type | B0.12 |
| `data.rule_sheets` | One rule sheet per authority and building category | B0.6 |
| `data.library` | Families, types and compositions on the three shelves | B3 |
| `data.rates` | Your own rate book, then published schedules of rates | B1, grows in B5 |

**Server (Python)**

| Id | Job | Arrives |
| --- | --- | --- |
| `server.app` | The server's frame: settings, the database connection, errors, start-up, the bridge to the core, and the module switches (14.2, item 6) | B0.4, switches from B0.6 |
| `server.accounts` | Sign-in, accounts and project isolation | B0.4 |
| `server.projects` | Projects, the command store and saved states | B0.4 |
| `server.files` | Uploads, exports and saved states in file storage | B0.4 |
| `server.jobs` | The job queue and workers | B0.4 |
| `server.register` | The elements table, following the model (D-069) | B0.11 |
| `server.library` | The office and project layers of the catalogue, then the shared library | B0.11, grows in B3 |
| `server.research` | AI research that fills a rule sheet | B0.6 |
| `server.context` | Roads, neighbours and terrain fetched for a site and stored as its context model | B1 |
| `server.approvals` | Gates: provisional and approved status, and who approved what | B2 |
| `server.share` | Read-only share links for clients | B3 |
| `server.reports` | Feasibility report, then the full project report | B0.8, grows in B5 |
| `server.audit` | Self-audit, issues and repair | B0.9 |
| `server.gateway` | The AI model gateway, with budget and usage records | B0.6 (for rule research), grows in B0.7 and B4 |
| `server.collab` | Teams, roles and live collaboration | B4 |
| `server.renders` | Render jobs | B3, grows in B5 |
| `server.billing` | Plans and payment; decided only by the owner | B1 |

**Agents**

| Id | Job | Arrives |
| --- | --- | --- |
| `agents.runtime` | Agent runs, tools from the command language, the context pack | B0.7 |
| `agents.profiles` | One profile per stage: brief, rules, planning, structure and the others | B0.7, grows each phase |
| `agents.evals` | The evaluation suites | B0.7 |
| `agents.tool_server` | The tool server that outside assistants connect to through the person's own subscription (D-046) | B0.7 (one project per connection, D-079), grows in B1 |

**Web**

| Id | Job | Arrives |
| --- | --- | --- |
| `web.shell` | Top bar, ribbon, panels, status bar, project browser, and Settings with the module switches | B0.5, switches from B0.6 |
| `web.design` | The design system and themes | B0.5 |
| `web.state` | The working copy, the change queue and the link to the server | B0.5 |
| `web.map` | The map and the site pin | B0.5 |
| `web.plot` | Plot entry, tracing and DXF import | B0.5 |
| `web.canvas` | The concept canvas: boxes, bubbles, links, stacking | B0.5, grows in B1 |
| `web.view3d` | The 3D view | B0.5, grows in B3 |
| `web.properties` | The Properties panel and the questions | B0.5, grows in B0.11 |
| `web.elements` | The Elements table | B0.11 |
| `web.programme` | Programme table and adjacency matrix | B0.12 |
| `web.planning` | Rooms on the plan, the grid, conflict markers, the checks panel | B0.12 |
| `web.rules` | The rule sheet panel and the envelope | B0.6 |
| `web.chat` | The agent chat card | B0.7 |
| `web.voice` | Voice input and hands-free runs | B1, grows in B6 |
| `web.onboarding` | Sample projects and guided tours | B1 |
| `web.agent_studio` | Agent Studio and skill sharing | B4 |
| `web.services` | Services layers: routing tools, fittings, risers and shafts | B5 |
| `web.reports` | Report preview and export | B0.8 |
| `web.issues` | The issues list | B0.9 |
| `web.plan_editor` | The full plan editor | B2 |
| `web.drawings` | Drawing sets and sheets | B2 |
| `web.quantities` | Quantities and the bill of quantities | B2 |
| `web.library` | The library shelves | B3 |
| `web.render_studio` | The render studio | B3 |
| `web.review` | Mark-up, then the review workflow | B2, grows in B4 |
| `web.mobile` | Phone and tablet layouts | B6 |

**Add-ins**

| Id | Job | Arrives |
| --- | --- | --- |
| `addin.revit` | The Revit add-in | B5 |

**Infrastructure**

| Id | Job | Arrives |
| --- | --- | --- |
| `infra.pipeline` | Build, checks by module, merge (D-066) | B0.1 |
| `infra.localdb` | The local database (D-067, D-068) | B0.10 |
| `infra.migrations` | Database changes, one module's tables at a time | B0.4 |
| `infra.deploy` | Cloud deployment, part by part (D-061) | At go-live |

## 14.4 Modules by phase

Each phase is specified as packages over these modules. A phase plan checks that every capability of its row in 12.2 falls inside a module listed here. Where one does not, the map is amended first.

| Phase | New modules | Modules extended |
| --- | --- | --- |
| **B0** | Every module marked B0 above | None |
| **B1** | `core.site`, `core.layout`, `core.cost`, `data.rates`, `server.context`, `server.billing`, `web.voice`, `web.onboarding` | `data.rule_sheets` (eleven cities, five categories), `web.canvas` (full concept canvas, options side by side), `web.programme` (charter), `server.reports` (detailed report, Word), `server.library` (community sheets), `server.gateway` (a second model), `server.audit` (content and application repair), `agents.profiles`, `agents.tool_server` (shared skills, several assistants), `web.chat`, `web.rules` |
| **B2** | `core.topology`, `core.drawings`, `core.quantities`, `core.compositions`, `server.approvals`, `web.plan_editor`, `web.drawings`, `web.quantities` | `core.interop` (DXF and PDF out), `web.review` (mark-up), `web.shell` (command palette, four windows, layer tree), `data.library` (wall, floor, opening and finish families) |
| **B3** | `core.solids`, `data.library`, `server.share`, `server.renders`, `web.library`, `web.render_studio` | `core.interop` (IFC out and in), `core.site` (computed sun and shadow), `web.view3d`, `server.library` (shared library) |
| **B4** | `core.structure`, `core.clash`, `server.collab`, `web.agent_studio` | `core.interop` (consultants' files, analysis export), `web.review` (review workflow), `server.gateway` (further models) |
| **B5** | `core.services`, `web.services`, `addin.revit` | `core.cost` (cost plan, 4D), `data.rates` (published schedules), `core.drawings` and `web.drawings` (sheets), `server.reports` (full project report), `server.renders` (films) |
| **B6** | `web.mobile` | `web.voice` (voice first), `web.state` (local cache), `web.review` (on site) |

## 14.5 How work follows the modules

1. **Specifications.**
   - A package's specification lists the modules it builds or changes, each with its contract card and its own acceptance checks.
   - Checks that need several modules together are listed separately as integration checks.
2. **Branches.** One branch and one pull request per module (D-066).
3. **Tests.**
   - A change runs its module's tests and the contract tests of the modules that depend on it.
   - The complete suite runs once per package.
   - The commit check chooses the tests by module, from the module register `tools/modules/modules.toml`.
   - `just test-module <id>` runs one module's tests, and the quick tests of the modules that depend on it.
   - The pipeline chooses by area on a push, and runs everything on a pull request (D-066, D-077).
4. **Fixing.**
   - A fault is reproduced by a test in the module where it lies, then fixed there.
   - If the fix changes the interface, every module that depends on it is checked through its contract tests.
5. **Growing.** A later phase extends a module through its contract card. It never reaches into another module's data.
