---
id: PLAN-14
title: "Modules and fault isolation"
type: plan
section: 14
status: approved
owner: Prakash
updated: 2027-01-02
summary: "Every module of the application across all phases, the contract each one keeps, how a fault stays inside its module, and how every package is specified, built, tested and fixed module by module; revised to the adopted plan with core.graph and core.authority"
read_when: "Planning or specifying any work package, adding a module, or fixing a fault"
source: "Added at the owner's direction, 2026-12-10 (D-074, D-076); revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179)"
editable_by_agent: false
---
# 14 Modules and fault isolation

The application is built from modules. Each module does one job, owns its own data, and talks to other modules only through its published interface. A fault in one module is found, fixed and tested in that module, without touching the others. While it is being fixed, the rest of the application keeps working.

This section governs every package from B0.6 onwards, in every phase. A package delivers or extends one or more of the modules listed in 14.3.

> **Revised 2026-12-12 (D-103).** The dotted ids of this map are the only module names; `just modules` checks the register against them, so a package built under another name fails its own check. Two modules are added, `core.graph` and `core.authority`, each needing a contract card before any code (B0.14). Several modules change job or phase (14.6). Office accounts, share links and review by others move to the last group of B5 (B5.10 to B5.12, D-110). The tool server for outside assistants was built in B0.7 and answers on this computer only until go-live (D-148, D-170, which replace D-108 here). The components of each layer, with their connections and diagrams, are in `docs/core-build-plan/15-architecture.md` section 5.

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
| `core.geometry` | Polygons with holes and arcs: offsets, unions, areas, triangulation (`crates/geom2d/`). Holds the one tolerance module; the length tolerance stays 1e-6 m | B0.2 |
| `core.spatial` | Spatial index and nearest-point lookup (`crates/spatial/`) | B0.2 |
| `core.tessellate` | Shapes made ready for display (`crates/tessellate/`) | B0.5 |
| `core.model` | The project model, commands, history, undo and options (`crates/core-model/`). Rebuilt once in B0.14, the old crate since deleted (D-141): typed ids, change-set replay, validated undo, the catalogue pinned per project, state and result fingerprints, versioned references for all free text | B0.3, rebuilt in B0.14 |
| `core.graph` | The design graph (`crates/core-graph/`): stored decisions (for example "this room fulfils that programme row") and computed facts (for example "these two rooms share an edge"), with queries, and the memo tables that mark results stale. No command may write a computed fact. Contract card required before any code | B0.14 (first slice), grows every phase |
| `core.authority` | Ordering of commands, version check, validation, and applying a proposal by re-execution, for one project, as a pure Rust library with no input or output, hosted in the Python server by `server.app` (`crates/core-authority/`). Verifies approval signatures from B1.11 (D-179), and cannot sign. Contract card required before any code | B0.14 |
| `core.catalogue` | Properties, kinds, families, space types, and the three layers (`crates/core-model/src/catalogue.rs`) | B0.11 |
| `core.lod` | Levels of development: target, reached, and the questions. Reports information completeness against Arcazar's own checklist for each deliverable; the LOD label is assigned by a named person at a gate | B0.11, grows in B2 |
| `core.units` | Every value shown or typed, in the project's units (`crates/units/`) | B0.11 |
| `core.planning` | Programme, adjacency score, column conflicts, grid proposals, layout checks. Then programme import checks and a typed brief turned into a programme (B0.15), the judge of solver layouts and the area statement without "super built-up" as a legal area (B1) | B0.12, grows in B0.15 and B1 |
| `core.rules` | The rule engine (`crates/core-rules/`): whether the use is permitted, envelope, FAR, coverage, height, room minimums, and the place of a site. Two layers: the rule sheet that works in any city, and verified rule packs of format 2 with a small rule language, built in B0.6 (D-147) | B0.6, grows in B0.20, B0.22 and B1 |
| `core.site` | Location analysis: road width per edge, site facts on edges and plots (edge roles, corner flag, road widths), sun and shadow, indicative overlays | B1.1, grows in B1.2 and B3 |
| `core.layout` | Site layout generators for block forms, parking counts, open space, and the judge of solver candidates. The layout engine is our own, in the core, and works on shared walls (D-217); it only proposes, and the judge shares no code with it | B1.6, grows in B1.27 and B1.29 |
| `core.cost` | Cost from quantities and rates: rough cost first, then the cost plan and 4D programme | B1, grows in B5 |
| `core.interop` | DXF in, the PDF writer (D-159), then IFC and DXF out (`crates/interop/`) | B0.5, grows in B0.8, B2 and B3 |
| `core.api` | The one interface the server and the browser call (`crates/core-api/`, with `core-py` and `core-wasm`), with an engine-version handshake. Rebuilt with `core.model` in B0.14. Answers the agents' questions `massing.propose`, `massing.met` and `massing.look` (D-166, D-175) | B0.3, rebuilt in B0.14, grows in B0.7 |
| `core.topology` | Walls joined into a graph, and rooms and openings found | B2.2 (Release 1) |
| `core.drawings` | Plans, sections and elevations as vectors, with dimensions, and the placing of labels so that none overlaps (`crates/drawing/`) | B0.8 (the report's plot plan and axonometric), grows in B0.21 (annotations on the plan, D-165), B1 (preliminary design set), B2 (sanction set, then working drawings) |
| `core.quantities` | Take-off by measurement rule | B2 |
| `core.compositions` | The composition schema and the expression engine that sizes and measures components (5.3) | B2 |
| `core.solids` | 3D solids with openings, by our own sweep-and-clip kernel on the 2D libraries; a mesh-boolean fallback behind the geometry port for four cases, decided by a trial in the same package (D-109) | B3 (B3.1) |
| `core.structure` | Pre-sizes for the sanction set as proposals a structural engineer accepts (labelled LOD 200); then members and the analytical model; the reinforcement part ("BBS draft for checking") last | B2.9 and B1.27 (first layout), grows in B2, B4 and B5 |
| `core.clash` | Clash detection | B4 |
| `core.services` | Services runs and their routing | B5 |

**Data**

| Id | Job | Arrives |
| --- | --- | --- |
| `data.catalogue` | The catalogue modules (`crates/core-model/catalogue/`) | B0.11 |
| `data.templates` | Programme templates by project type | B0.12 |
| `data.rule_sheets` | The governing bye-laws as one database: rule sheets by use type, and the list of places that says which authority governs where. In B0, 55 sheets of the UP 2025 bye-laws for the development authorities, version 3, unverified until a person confirms them (D-147, D-156, D-173); the ten UP cities and Delhi in B1 (D-008, D-108) | B0.6, grows in B0.20, B0.22 and B1 |
| `data.library` | Families, types and compositions on the three shelves | B3 |
| `data.rates` | Your own rate book, then published schedules of rates | B1, grows in B5 |

**Server (Python)**

| Id | Job | Arrives |
| --- | --- | --- |
| `server.base` | What every server module stands on: settings, the database connection, errors, the bridge to the core, the packed files, and the rows of a project and an option. Core calls on worker threads with Python's lock released (B0.13) | B0.4, a module of its own from B1.22 |
| `server.storage` | The one way to the files of projects, on this computer or in a cloud's store | B0.4, a module of its own from B1.22 |
| `server.app` | The server's frame: start-up, the HTTP layer, the worker, and the one list of the server's parts (`parts.py`). It knows every module and no module knows it, so each can be loaded and tested without those that use it (B1.22 R37). The module switches (14.2, item 6); hosts `core.authority` and one session and lock per open project (B0.14) | B0.4, switches from B0.6 |
| `server.accounts` | Sign-in, accounts and project isolation | B0.4 |
| `server.history` | The store of an option: its commands, its saved states and the rule results beside them | B0.4, a module of its own from B1.22 |
| `server.projects` | Projects, changes, repair and the routes of the history | B0.4 |
| `server.files` | Uploads and exports. Stores a file before its record (built); write-once storage still to come (D-112); starts a sandboxed parser for every uploaded file | B0.4 |
| `server.jobs` | The job queue and workers. It is also the engine of the agents, and stays: DBOS was tried and not taken (D-166). A long search for layouts may run in it (D-189) | B0.4, grows in B0.7 |
| `server.register` | The elements table, following the model (D-069) | B0.11 |
| `server.library` | The office and project layers of the catalogue, the account's rule sheets and the governing bye-law of a place, then the shared library | B0.11, grows in B0.6, B0.20 and B3 |
| `server.research` | AI research that fills a rule sheet | B0.6 |
| `server.context` | Roads, neighbours and terrain fetched for a site and stored as its context model | B1 |
| `server.approvals` | Gates: provisional and approved status, and who approved what. Same id, wider job and earlier: a server-side approval record (B0.13); keeping an option (B0.7); the only signer of approvals, with its own key file (moved from B0.7 to B1.11, D-179), the three weights Keep, Confirm and Issue and the gate modes (B1.11); its own process, origin and key service at go-live | B0.13, grows in B0.7 and B1 |
| `server.share` | Read-only share links for clients, served as server-rendered pages | B5.11 (D-110) |
| `server.reports` | Feasibility report, built from sections each filled by one module (D-154), then the full project report | B0.8, grows in B0.22 and B5 |
| `server.audit` | Self-audit with "Fix and report", issues and repair, and the list Ready to submit (D-011, D-184). A person approves every release of application code (D-103) | B0.9 |
| `server.gateway` | The AI model gateway, with budget and usage records | B0.6 (for rule research), grows in B0.7 and B4 |
| `server.collab` | Office accounts and roles (B5.10), comments and review by others (B5.12), and live collaboration. Until then one person per account (D-006, D-110) | B5.10, grows in B5.12 |
| `server.renders` | Render jobs | B3, grows in B5 |
| `server.billing` | Plans and payment; decided only by the owner | Only with hosting (B1.20) |

**Agents**

| Id | Job | Arrives |
| --- | --- | --- |
| `agents.runtime` | Agent runs, the agent tool layer, the context pack. One module with named parts: gates, policy, budget, journal and stage workflows. In B0.7 a supervised team: a supervisor, workers side by side each on its own option, and checkers that are code, on our own queue (`server.jobs`) with our own journal tables (D-166). The stage template and its `advance()` step from B1 | B0.7, grows each phase |
| `agents.profiles` | One profile per stage: brief, rules, planning, structure and the others. In B0.7: supervisor, massing designer, rule adviser, report maker, rule verifier and quality checker, and agents a person adds (`packs/skills/`, D-166) | B0.7, grows each phase |
| `agents.evals` | The evaluation suites: 10 to 15 tasks graded by the core and a 10-case safety set first; a public scoreboard in B4 | B0.7, grows in B4 |
| `agents.tool_server` | The tool server that outside assistants connect to through the person's own subscription (D-046). Exposes every model command as a tool, on an option of its own that waits to be kept, one project per connection (D-150, D-170). Reached from this computer only, unless hosting is ordered | B0.7 (D-148) |
| `agents.servers` | The tool servers of a project: servers of someone else that a person adds, what they allow of each tool, for each agent and field, and the guarded way out to them. An answer is content: it approves nothing, changes nothing and is no source of a figure (B0.29 R11 to R13) | B0.29 |

**Web**

| Id | Job | Arrives |
| --- | --- | --- |
| `web.shell` | Top bar, ribbon, panels, status bar, project browser, and Settings with the module switches. Stays as D-040 approved it until the owner decides after the field study (FO-8), with the one layout of D-172 and D-176. Keeps the record of unfinished work and the queue of tools (D-152) | B0.5, switches from B0.6, grows in B0.19 and B0.23 |
| `web.design` | The design system, themes and the standard parts that every screen uses (D-178) | B0.5, grows in B0.23 |
| `web.state` | The working copy, the change queue and the link to the server; the history panel is a tab here. Changed, not rebuilt, with B0.14: the fault is the whole-model re-read on every change (D-112) | B0.5, changed in B0.14 |
| `web.map` | The map and the site pin | B0.5 |
| `web.plot` | Plot entry, tracing and DXF import | B0.5 |
| `web.canvas` | The concept canvas: boxes, bubbles, links, stacking; annotations on the plan (D-165) | B0.5, grows in B0.19, B0.21 and B1 |
| `web.view3d` | The 3D view | B0.5, grows in B3 |
| `web.properties` | The Properties panel and the questions | B0.5, grows in B0.11 |
| `web.elements` | The Elements table | B0.11 |
| `web.programme` | Programme table and adjacency matrix | B0.12 |
| `web.planning` | Rooms on the plan, the grid, conflict markers, the checks panel | B0.12 |
| `web.rules` | The Rules panel, the envelope and the bye-laws page `/bye-laws` (D-164) | B0.6, grows in B0.20 and B0.22 |
| `web.chat` | The panel of Arcazar AI. In B0.7: Work, Team and Log, with option cards to keep or discard (D-166, D-175). Then the agent chat card: Suggest or Propose, the proposal card, Keep, Confirm and Issue | B0.7, grows in B0.23 and B1 |
| `web.voice` | Voice input and hands-free runs | B1, grows in B6 |
| `web.onboarding` | Sample projects and guided tours | B1 |
| `web.agent_studio` | Agent Studio and skill sharing | B4 |
| `web.services` | Services layers: routing tools, fittings, risers and shafts | B5 |
| `web.reports` | Report preview and export; presentation boards (B1) | B0.8, grows in B1 |
| `web.issues` | The Issues panel: the issues with Fix and report, Ready to submit, the repairs; the badge and the switch of the self-audit | B0.9 |
| `web.plan_editor` | The full plan editor | B2.2 (Release 1) |
| `web.drawings` | Drawing sets and sheets | B2.6 (Release 1), grows in B2 |
| `web.quantities` | Quantities and the bill of quantities | B2 |
| `web.library` | The library shelves | B3 |
| `web.render_studio` | The render studio | B3 |
| `web.review` | The person's own notes and mark-up pinned to elements, then the review workflow for consultants' models; comments and review by others last (D-110) | B2, grows in B4 and B5.12 |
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
| `infra.desktop` | The desktop shell: the window, the start and stop of the server and the database, the installer, updates (`apps/desktop/`) (D-213) | B1.22, grows in B1.23 |
| `infra.migrations` | Database changes, one module's tables at a time. Row-level security switched on and forced on every table that holds account or project data; a migration test fails any new table without it (D-105, from B0.13) | B0.4, forced isolation from B0.13 |
| `infra.deploy` | Cloud deployment, part by part (D-061) | Scaffold built (B0.4); used only if hosting is ordered (B1.20) |

## 14.4 Modules by phase

Each phase is specified as packages over these modules. A phase plan checks that every capability of its row in 12.2 falls inside a module listed here. Where one does not, the map is amended first.

| Phase | New modules | Modules extended |
| --- | --- | --- |
| **B0** | Every module marked B0 above, including `core.graph` and `core.authority` (B0.14) | `infra.migrations` and `server.app` (B0.13), `core.model` and `core.api` (rebuilt in B0.14), `web.state` (B0.14), `server.approvals` (B0.13, B0.7), `core.planning` (B0.15), `web.shell`, `web.canvas` and `web.plot` (unfinished work, B0.19), `core.rules`, `data.rule_sheets`, `server.library` and `web.rules` (B0.20, B0.22), `core.drawings` and `web.canvas` (annotations, B0.21), `web.design`, `web.shell` and `web.chat` (B0.23) |
| **B1** | `infra.desktop`, `core.topology`, `core.layout`, `core.site`, `core.structure`, `core.cost`, `data.rates`, `server.context`, `web.plan_editor`, `web.drawings`, `web.voice`, `web.onboarding` | `agents.evals`, `agents.profiles`, `agents.runtime`, `core.api`, `core.authority`, `core.catalogue`, `core.drawings`, `core.geometry`, `core.graph`, `core.interop`, `core.model`, `core.planning`, `core.rules`, `core.tessellate`, `core.units`, `data.catalogue`, `data.rule_sheets`, `data.templates`, `infra.localdb`, `infra.pipeline`, `server.accounts`, `server.app`, `server.approvals`, `server.audit`, `server.files`, `server.gateway`, `server.library`, `server.projects`, `server.reports`, `server.research`, `web.canvas`, `web.chat`, `web.map`, `web.planning`, `web.plot`, `web.programme`, `web.properties`, `web.reports`, `web.rules`, `web.shell`, `web.state`, `web.view3d`. Which package builds what: plan 12 § 12.2 |
| **B2** | `core.quantities`, `core.compositions`, `web.quantities` | `core.structure` (pre-sizes for sanction), `core.drawings` and `web.drawings` (sanction set, working drawings), `core.rules` (Delhi, sanction checks), `core.lod`, `core.interop` (the portal's format), `agents.runtime` (agent form 3), `web.review` (a person's own notes), `server.approvals` (Issue) |
| **B3** | `core.solids` (own kernel and the fallback trial), `data.library`, `server.renders`, `web.library`, `web.render_studio` | `core.interop` (IFC out and in), `core.site` (computed sun and shadow), `web.view3d`, `server.library` (shared library) |
| **B4** | `core.clash`, `web.agent_studio` | `core.structure` (members, analytical model), `core.interop` (consultants' files, analysis export), `web.review` (review workflow for consultants' models), `server.gateway` (further models), `agents.runtime` (agent form 5), `agents.evals` (public scoreboard) |
| **B5** | `core.services`, `web.services`, `addin.revit`; last, `server.collab` (B5.10) and `server.share` (B5.11) | `core.cost` (cost plan, 4D), `data.rates` (published schedules), `core.drawings` and `web.drawings` (sheets), `server.reports` (full project report), `server.renders` (films), `core.structure` (reinforcement part, the last group before the collaboration packages), `server.collab` and `web.review` (comments and review by others, B5.12) |
| **B6** | `web.mobile` | `web.voice` (voice first), `web.state` (local cache), `web.review` (on site) |

## 14.5 How work follows the modules

1. **Specifications.**
   - A package's specification lists the modules it builds or changes, each with its contract card and its own acceptance checks.
   - Checks that need several modules together are listed separately as integration checks.
2. **Branches.** One branch and one pull request per module (D-066). Modules that change the same crate and are reviewed together may share one (D-150).
3. **Tests.**
   - A change runs its module's tests and the contract tests of the modules that depend on it.
   - The complete suite runs once on GitHub, on each pull request (D-131).
   - The commit check chooses the tests by module, from the module register `tools/modules/modules.toml`.
   - `just test-module <id>` runs one module's tests, and the quick tests of the modules that depend on it. With `--own`, the local run, it runs the module's own tests only (D-150).
   - The pipeline chooses by area on a push, and runs everything on a pull request (D-066, D-077).
4. **Fixing.**
   - A fault is reproduced by a test in the module where it lies, then fixed there.
   - If the fix changes the interface, every module that depends on it is checked through its contract tests.
5. **Growing.** A later phase extends a module through its contract card. It never reaches into another module's data.

## 14.6 Changes made by the adopted plan

Added 2026-12-12 (D-103). The map in 14.3 already carries these changes; this section records them in one place.

**New modules.** Each gets a contract card, written and approved in specification B0.14, before any code is written for it.

| Module | Its one job | First built | Depends on | Note |
| --- | --- | --- | --- | --- |
| `core.graph` | The design graph: stored decisions and computed facts, with queries; the memo tables that mark results stale | B0.14 (first slice), grows every phase | `core.model`, `core.geometry` | The first slice holds the stored links `Contains`, `OnLevel`, `Fulfils`, `InDepartment`, `Requires`, `AlignedTo`, `ProposedBy`, whose types belong to `core.model` (D-116), and the computed `AdjacentTo`, `ConnectsVia`, `Reaches`, which `core.graph` owns with the queries and memo tables. Its acceptance test: `Reaches` agrees with the D-102 circulation check on every B0.12 test layout, and no command can write a computed link. Memo tables keyed by element version first; salsa only if the measurement at 50,000 elements fails |
| `core.authority` | Ordering of commands, version check, validation, and applying a proposal by re-execution; a pure Rust library with no input or output, hosted in the Python server by `server.app` | B0.14 | `core.model` only; the bindings of `core.api` depend on `core.authority` where they expose it (D-116) | A library, not a service (FO-3). Three written conditions make the command log's key the fence: the insert asserts its predecessor; command, change set, projections and approval record commit in one transaction; effects outside the database come after commit or are safe to repeat |

**Names proposed elsewhere that are not modules.** These names appeared in earlier drafts of the architecture. None is a module; each job lives in a module of 14.3. They are written here without the module-name format on purpose, so the register check never takes them for modules.

| Name proposed | Where the job lives | Why |
| --- | --- | --- |
| agents.orchestrator | A named part of `agents.runtime` | One agent runtime with named parts (gates, policy, budget, journal, stage workflows) |
| core.pipeline | Stale marking and the generator register in `core.graph`; the stage template and its `advance()` step in `agents.runtime` (a proposal, checked when the B1 pipeline packages are specified) | The same name meant different things in two drafts |
| server.solver, core.solver | `core.layout`: our own layout engine (D-189, D-217); there is no solver on the server | The map already has `core.layout` |
| server.intake | `server.files`, with the quarantined reader in `agents.runtime` (a proposal) | Uploads already belong to `server.files` |
| web.present | `web.reports` (a proposal) | Boards are report surfaces |
| web.timeline | `web.state`; history is a tab (a proposal) | No new module for one panel |
| The `arc-*` crate names | The ids of 14.3 | One naming scheme only |

**Moved phases.**

| Item | Earlier phase in this map | Now | Reason |
| --- | --- | --- | --- |
| Approval record and signing (`server.approvals`) | B2 | B0.13 (record), B1.11 (signing, D-179, and three weights) | A confirmed audit fault; the first agent needs a gate |
| Tool server for outside assistants (`agents.tool_server`) | B1 (D-108) | B0.7, reached from this computer only, unless hosting is ordered | D-148, D-170 |
| Pre-size for the sanction set (`core.structure`) | B4 | B2, first part | The sanction set needs frame and footing sizes an engineer accepts |
| Office accounts and roles (`server.collab`) | B4 | B5.10 | D-110 |
| Share links (`server.share`) | B3 | B5.11 | D-110 |
| Comments and review by others (`web.review`, `server.collab`) | B2 to B4 | B5.12 | D-110. The person's own notes and mark-up stay earlier |
| Retirement of the leased job queue (`server.jobs`) | B0.7, when DBOS lands | Withdrawn: the queue stays and runs the agents | D-166. Still one job mechanism |
| Agent Studio scope limits (`web.agent_studio`) | B4 | B4 (unchanged) | Plan 08's own schedule stands |
| Memory beyond full-text search (`server.context`) | — | At trigger | A retrieval test set must show full-text failing |

**What `just modules` checks.** The register `tools/modules/modules.toml` lists only modules that already have code. `core.graph` and `core.authority` enter it with their first code in B0.14, in the same change, as every other module of this map did.
