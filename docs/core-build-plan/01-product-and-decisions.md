---
id: PLAN-01
title: "The plan in brief"
type: plan
section: 1
status: approved
owner: Prakash
updated: 2027-01-02
summary: "What is being built, the order of the releases, the decisions that shape it, the design rules and principles, and the decisions changed since 2026-12-12"
read_when: "Start of every phase, or when a choice seems to conflict with the product intent"
source: "Arcazar BIM Studio - Core Development Plan.html, section 01; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179) and 2027-01-02 (D-213 to D-219)"
editable_by_agent: false
---
# 01 The plan in brief

What is being built, the decisions that shape it, and how to use this document. Everything after this section is reference for the part being built.

## 1.1 What is being built

**Product statement.** Arcazar BIM Studio is a desktop application for architects, India first, that takes a building project from a brief and a plot to coordinated 3D BIM, drawings, quantities and renders, with AI agents working beside the designer and a person approving every step that matters. Every figure is computed by the core and can be traced. A language model chooses parameters and never produces geometry, areas, quantities or rule results.

- **An AI design platform for buildings** (The product): An application, installed on the architect's own computer, that carries a project from a first sketch to a coordinated BIM model, drawings, quantities and rendered images, with AI agents working beside the designer.
- **The desktop application** (Built first): Build phases B0 to B5: the complete design workflow in the application's own window, measured against what Revit and AutoCAD produce. Release 1 comes at the end of B1: the design application (1.5). Hosting it for other people is an option, kept open and not in the order of work (D-213).
- **Mobile, then the deferred items** (Built next): Phone and tablet in phase B6, once the desktop application works. Then automatic services routing, energy and carbon analysis, and construction tracking.
- **Yours outright** (Ownership): Your own code, standing on permissively licensed libraries, free to publish, market and sell by subscription. The source is proprietary and confidential, all rights reserved. The repository is public by your choice; real rule packs and production prompts are kept outside it (D-111).

**Competition, in one line.** Trust is contested ground, not unclaimed: other tools already ship plan-first agents and restorable history. In India the main competitor is the status quo, the authorities' own scrutiny systems with AutoCAD, SketchUp and Excel. Arcazar's distinct ground is verified Indian rules, IS 1200 quantities and authority drawings. The full picture is in `docs/core-build-plan/18-market-and-competition.md`.

## 1.2 Decisions that shape it

| Decision | What it means | Detail |
| --- | --- | --- |
| **2D first, 3D derived** | Plans are drawn or assembled as parametric building elements. The 3D model is generated from them and never modelled twice. | Design pipeline |
| **The workflow is free** | The stages are a map, not an order. Start anywhere, skip, go back. Rules advise and never prevent; only the impossible is refused (D-100). Stage gates have modes Off, Advisory or Required, and control only the approved stamp on an issue. | A map, not a rail |
| **Sketch before commit** | A concept canvas of bubbles, boxes and free shapes to drag, stretch and reshape. They become building elements only when you promote them. | Concept canvas |
| **The model gets the screen** | The approved workspace (D-040): one top bar, a ribbon of tools by discipline, docked panels that collapse and a project browser. Up to four linked windows on the same model, and a layer tree three deep. The page is always whole and still, and no panel covers another: browser, layers, properties and figures on the left; rules, reports and Arcazar AI on the right (D-171, D-172, D-176). A project opens on the plan alone. Tools not built yet are hidden unless asked for. A change of layout beyond this comes only after a study with practising architects and your decision. | Screen layout |
| **Site on a map, rules researched** | The site is found on a map and its surroundings come in as a context model. The plot is traced, entered by dimensions or imported. The state is found from the pin. The authority is the body that notified or allotted the land: the application proposes it and you choose it; distance never decides. The governing bye-laws come from one database chosen by the site; nobody attaches a sheet (D-156, D-162 to D-164). Release 1 covers every major city of Uttar Pradesh in three layers: the state's rules, the differences of each authority, and the overlays of a zone (D-215, B1.3). Every value is a default, read against the official text, that you may confirm or replace at any time; one not yet confirmed is used and marked, and stops nothing. For a place the database does not hold, the AI researches the bye-laws into a rule sheet with sources. Delhi comes in B2.5. | The AI rule sheet |
| **Customisable throughout** | Types, components, layers, levels, sections, details, rule sheets and report templates can all be added, changed and removed, by hand or by asking. | Compositions |
| **Floor plans by assembly and by solver** | The agent assembles floors from unit, core and corridor templates. The layout engine, our own code in the core, arranges rooms on shared walls, and a separate judge in the core measures every plan (D-217). The full plan editor changes anything afterwards. | What each part starts with |
| **Services by hand first** | Ducts, pipes and trays get manual routing tools with automatic fittings, built last in B5 (D-041), and consultants' own files can come in as reference layers. Fully automatic routing comes after phase B6. | What each part starts with |
| **Everything is measurable** | Every component carries a quantity formula, a unit, a measurement rule and a rate link. | Quantities and estimation |
| **One agent, many profiles** | A single agent runtime. Each specialist is a profile of skills, tools and rule packs. In B0.7 it runs a supervised team: a supervisor, workers side by side each on its own option, and checkers that are code; a person keeps one option (D-166). More profiles and forms arrive by phase with entry conditions. | Agent profiles |
| **Every project is sealed** | One person per account, with any number of projects, until office accounts arrive at the very end of B5 (D-006, D-110). Each project is a closed container for its model, files, chats and agent memory, and two projects cannot mix. Row-level security is forced on every table and stays forced as the model grows (D-105). | Project isolation |
| **The model is the memory** | Agents work from a fresh, compact context pack built from the project, not from a long chat. | Context in long projects |
| **Renders from image models, guided by the model** | The live Three.js view guides an image model (Gemini, OpenAI or later ones) so renders are photoreal in seconds and keep the building as designed. Sun studies stay computed. The heavy path tracers are no longer built (D-047). | Render studio |
| **Assemble, do not rewrite** | "Generic geometry, file formats, maps, display and documents come from proven libraries, each behind our own interface. We write only what is specific to buildings" (D-002). That code is one Rust core for the browser, the server and later mobile, including our own sweep-and-clip kernel for wall, slab and opening cuts, with a mesh-boolean fallback behind the same port, decided by a trial in B3 (D-109). TypeScript draws the screens and Python runs the server, agents and documents. | Geometry kernel |
| **Shared libraries** | Rule sheets and building components that users publish are available to every other user, and the AI looks in the library before it builds anything new (D-009). | Shared library |
| **It audits itself** | Every run is audited in the background, without slowing the design work. Problems appear in an issues list with a Fix and report button that diagnoses, prepares a repair, re-checks and logs, with no coding by the user (D-011, B0.9). A person approves every release of application code. | Self-audit, issues and repair |
| **A product at every phase** | Phase B0 ended in a working slice. B1 is Release 1, the design application. Each later phase adds a complete job an architect can do, each with an exit test. | Build phases |
| **On your own computer** | The application is installed on the person's computer: the program, a private database and the files, in a folder outside the program (D-213). It works without internet; AI and maps need a connection, and AI runs on the person's own key. Everything built also works hosted, with one setting, so hosting stays an option (B1.20). Mobile follows. | Build phases |

## 1.3 Design rules

Twelve rules shape every part of the application: 2D first, one model with many views, agents propose and people decide, free by default, nested and parametric, cheap options, disciplines as layers, one core you own, no fixed types, everything measurable, sealed projects, and open to any AI.

### The twelve rules in full

- **2D first, 3D derived** (Rule 1): The architect thinks in plan. Every 2D object is already a parametric building element, so 3D is generated from it and never modelled twice.
- **One model, many views** (Rule 2): Plans, sections, 3D, schedules, costs, programmes and renders are all views of one model.
- **Agents propose, solvers draw, rules check, people decide** (Rule 3): The language model chooses strategies and sets parameters. Deterministic solvers place the geometry. Every proposal is checked before you see it, and nothing is committed without you.
- **Free by default** (Rule 4): Anything an agent can do, you can do by hand, and the reverse. Stages can be done in any order. Rules and checkpoints inform. They never stop the work.
- **Everything is nested and parametric** (Rule 5): Site, zone, block, level, space, element, component, material. A change at any level regenerates what depends on it.
- **Options are cheap** (Rule 6): Any stage can hold several alternatives side by side, scored on the same measures.
- **Disciplines are separate layers** (Rule 7): Each has an owner, sublayers and a review state, and changes without disturbing the others.
- **One core everywhere, and it is yours** (Rule 8): The same Rust core runs in the browser, on a phone and on a server. What is specific to buildings is your code, and everything beneath it is permissively licensed.
- **Nothing is a fixed type** (Rule 9): Every wall, column, slab or window is a composition of components. Libraries supply starting points for Indian and Western practice. You can add, remove or resize any component, and build your own types, layers, sections and details.
- **If it is in the model, it is measurable** (Rule 10): Every component has a quantity, a unit and a rate. Every number in a bill of quantities traces back to the elements that produced it.
- **Every project is sealed** (Rule 11): A project's model, files, chats and agent memory stay inside it. Nothing passes to another project unless a person promotes it to the office library.
- **Open to any AI** (Rule 12): The application exposes one tool interface. Claude, ChatGPT, Gemini, Grok or a local model can drive it, and each agent can use a different one. The connection for outside assistants was built in B0.7, one project per connection, through the person's own subscription; it is reached from this computer only (D-046, D-148, D-170). An open tool interface is expected of such products today; what sets Arcazar apart is that every tool result is a figure computed and stamped by the core.

### 1.3.1 Build principles

These sit above the rules and guide how every part is built. The full list of invariants and their checks is in `docs/core-build-plan/15-architecture.md` section 2.

1. **The agent proposes, the core proves, a person decides.**
2. **Intent is stored, facts are derived.** What a person or an agent decided is stored; areas, rule results, quantities and scores are computed again from it and never stored as truth.
3. **Make the safe path the only path.** Wherever a rule can be a database grant, a type, a signature or a check, it is that, and not a guideline.
4. **Every number can be proven.** Each figure carries a stamp of what it came from, and a run can be replayed. This is how Arcazar is built; it is not, by itself, what a buyer pays for.
5. **Instructions come from people.** Anything a person types or says to the application (chat, command line, voice) is an instruction, whoever is signed in. Text that arrives inside content (uploaded files and drawings, web pages, documents read by research, tool results, model outputs, issues and comments written by others) is information, never an instruction (D-106).
6. **Claim nothing untested.** No level of development, accuracy or speed is claimed until a test shows it. Rule results never say "compliant", "approved" or a bare "pass".

## 1.4 How to use this plan

Nobody builds from this page directly, and no build session ever loads all of it. This is the map. Each module gets a short specification file with its own acceptance checks, and the build works from those files one at a time.

- **The work packages** (To start building): Each has its own specification and its own checks. Phase B0 is built. The 32 packages of Release 1 (B1), in six stages, and the order of work are in `docs/core-build-plan/12-phases-and-packages.md` § 12.2 and `docs/status/B1.md` (D-213). Dates are re-planned at the end of each phase from measured speed (D-039).
- **Four sections** (To judge the design): Design workflow, Concept canvas, Interface and Render studio describe what the designer experiences.
- **The rest** (Reference, opened when needed): The element library, database, folder structure and sources are looked up while a module is being built. The architecture is in `docs/core-build-plan/15-architecture.md`, the agent workflow graphs in `docs/core-build-plan/16-agent-workflow-graphs.md`, the improvement register in `docs/core-build-plan/17-improvement-register.md`.

## 1.5 The first two releases

Each release is a complete job an architect already does, done end to end on their own computer (D-213). The application holds no prices, credits or billing.

| Release | What it does |
| --- | --- |
| **Release 1 (B1): the design application** | For every major city of Uttar Pradesh: plot in; the rules with their clauses; envelope and permissible area; a programme; real floor plans on several levels with walls, doors, windows, stairs, columns and furniture, drawn by hand or proposed by the layout engine; the 3D; options compared; sheets, a feasibility report and a preliminary design set with areas and a first estimate, made on request. It covers Council of Architecture fee stages 1 to 3, and the plans of stage 4. |
| **Release 2 (B2): sanction and working drawings** | First the sanction set, for buildings up to 15 m and four storeys that are not special buildings, after a trial upload to the authority's portal has passed. Then architectural working drawings and a tender BOQ for a small building. |

**No practising architect outside this office has been asked yet.** A field study with five of them, from small UP offices, is the test, and its result may change the order. What is not known (market, measured cost, the owner's hours, the portal's file rules) is listed in `docs/core-build-plan/13-sources.md`.

## 1.6 What is kept, changed, added and dropped

**Kept.** The spine of the plan: all calculation in the Rust core; every change a command in one history; rule sheets with clause, source and status; quantities to IS 1200; vector drawings; "proposed until confirmed"; ghost proposals that never overwrite your work; sealed projects; work kept on the person's own computer; modules with contract cards; a product at every phase with an exit test.

**Changed.**

1. The layout engine, our own code in the core, arranges rooms on shared walls; a judge that shares no code with it measures every plan (D-217).
2. Agents arrive in steps: a supervised team on separate options first, of which a person keeps one (B0, D-166); a pipeline of stages with decision points, and three specialist agents (B1); stage workflows and a short allow-list of automatic changes (B2); full automation on request inside a signed grant (B4, on entry conditions).
3. The screen: the approved workspace (D-040) stays, with its panels in the fixed places of D-176. One proposal for a change goes to the field study, and you decide after it.
4. Office accounts, share links and comments by others come last, as packages B5.10 to B5.12, after the whole pipeline has run with one account (D-110).
5. Approval in three weights: **Keep**, **Confirm**, **Issue**. A passkey for the heavy ones comes only with hosting (D-214). Target: a house to LOD 300 in no more than eight approvals.
6. Rules in three layers: the state's rules, the differences of each authority, and the overlays of a zone (D-215). Every rule taken from the national code names its edition. SP 7:2016 was withdrawn on 30 April 2026 and replaced by SP 7:2026; no order saying which edition applies in Uttar Pradesh has been found (`docs/core-build-plan/04-site-location-and-rules.md` § 4.7).

**Added.** The design graph in the core. A feasibility report and a preliminary design set that an architect can bill. A sanction set split from working drawings (both in B2). The field study. The release gates (§ 12.13). The improvements, IMP-001 to IMP-368, in `docs/core-build-plan/17-improvement-register.md`.

**Dropped or deferred.** Deed intake and Hindi input are dropped (D-213). LangGraph, Cedar, a graph database and a second decision-record system are dropped. A separate Rust server, leases, a separate approvals process, a memory store beyond full-text search, merged parallel agent work and a large hosting footprint each wait for a measured trigger, listed in `docs/core-build-plan/12-phases-and-packages.md`. The cheap data-format fields that make them possible later are built now.

## 1.7 Decisions changed on 2026-12-12

On 2026-12-12 the reviewed plan was adopted and folded into this plan. Each change is a decision record in `docs/decisions/decision-log.md`. Later decisions stand in the same log, with one line each in `docs/decisions/index.md`. Those of 2 January 2027, D-213 to D-219, set the plan for Release 1.

| Decision | What it changes |
| --- | --- |
| D-103 | The reviewed plan is adopted and folded into `docs/core-build-plan/` (files 15 to 18 added, 01 to 14 revised) |
| D-104 | Fixes to built work always come first. B0 is built; the order of Release 1 is that of D-213 |
| D-105 | Row-level security forced on every table, checked for every new table |
| D-106 | What a person types or says is an instruction; text inside content is information |
| D-107 | A short try-out script per screen package. Claude runs it (D-121, D-219) |
| D-108 | The connection for outside assistants was built in B0.7 (D-148). The Delhi rule sheet is now in B2.5 (D-213) |
| D-109 | Our own sweep-and-clip geometry kernel is primary; a mesh-boolean fallback is decided by a trial in B3 |
| D-110 | Office accounts, share links and working together come at the very end of B5 (B5.10 to B5.12) |
| D-111 | The licence stays "proprietary and confidential"; the repository stays public; real rule packs and prompts are kept outside it. Amended by D-220 item 12: packs and official sources stand in it |
| D-112 | Corrections to the reviewed plan, found against the code and the decision log |
| D-113 | The host's ruleset guards the main branch; scanning and other protections are on |
