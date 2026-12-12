---
id: FABLE-03
title: "Arcazar architecture blueprint (Fable 5.2)"
type: plan
status: proposed
owner: Prakash
updated: 2026-12-12
summary: "The corrected architecture and decision records; roadmap section 25, changed decisions 26.4"
source: "apps/2026-12-11-snaptrude-competitive-analysis/Fable 5.2/, copied below this header; only line endings changed and, in files 02 and 05, one path reference reworded for the pack check"
editable_by_agent: false
---
# Arcazar BIM Studio: architecture blueprint (Fable 5.2 corrected edition)

Corrected edition, 12 December 2026. Prepared for Prakash, owner of Arcazar BIM Studio. The edition it corrects (the "Opus edition", revision 2 of the same date) is kept unchanged beside it.

**What this is.** A design of the whole system: data, core, server, agents, rules, design pipeline, interface, drawings, quantities, site, exchange, rendering, collaboration, administration, fabrication outputs, security, operations, and the one roadmap from today's build. It keeps the section numbers and titles of the Opus edition, so the two can be read side by side.

**What changed in this edition.** The Opus edition was reviewed critically by six reviewers and a second-opinion check. The review produced 186 findings (F-001 to F-186, listed in Appendix B). Every accepted finding is applied here. At each changed place a short marker says so:

- "Changed from the Opus edition (F-nnn): ..." where the design changed;
- "Removed from the Opus edition (F-nnn): ..." where something was taken out;
- "Restored from plan NN (F-nnn)." where the Opus edition had dropped part of the original plan without record;
- "Corrected on verification: ..." where the second-opinion check corrected a reviewer.

Nothing in the repository was changed in writing this document. The owner was asked no questions during the review; work proceeds on the defaults of section 26.2 until he says otherwise.

**How this document is organised.**

| Part | Sections | What it settles |
| --- | --- | --- |
| I Principles | 0 Summary; 1 Requirements and quality attributes; 2 Principles and invariants | What must be true, with numbers |
| II System architecture | 3 Context; 4 Containers; 5 Components | The parts and how they connect |
| III Data | 6 Data architecture | How the model, its history and personal data are stored |
| IV Pipeline | 7 Design pipeline | How a project moves from brief to a finished set, and what each phase unlocks |
| V Components | 8 Agents; 9 Rules engine; 10 Views, drawings and documents; 11 Quantities and cost; 12 Site, terrain and context; 13 Interoperability; 14 Rendering and presentation; 15 Collaboration and review; 16 Fabrication outputs; 17 Accounts, administration and billing | Each component: mechanism, connections, failures, checks |
| VI Interface | 18 Front end and interaction | What the person sees and does |
| VII Security | 19 Security | The approval trust chain, threats, the public repository |
| VIII Operations | 20 Runtime views; 21 Deployment and operations; 22 Fitness functions | How it runs, fails and recovers, and how that is checked |
| IX Roadmap | 23 ADR list; 24 From here to there; 25 The one roadmap; 26 Open decisions and unverified items; Appendix A; Appendix B | What to build, in what order, and what is still to decide |

**How to read it.** The owner needs section 0, section 25 (the roadmap) and section 26 (his decisions). A build session needs the section its work package points to.

**Which document wins.** Plan files and the decision log stand until a decision record changes them; the blueprint governs architecture; the graphs follow the blueprint; the PIA is an input to both.

**Labels on every claim, in words.** Where a statement is not an established fact, it says what it is:

| Label | Meaning |
| --- | --- |
| measured | Read or counted directly: in the repository, by a command, or at a public source, with the date |
| vendor claim | Stated by a supplier about its own product; not tested by us |
| inferred | Our reasoning from measured facts |
| proposal | A design choice of this document, waiting for the owner where section 26 says so |
| estimate | A number worked out, not measured |
| unverified | Not checked at source; each has a number U-nn in section 26.5 |

Every number carries its source or the word "estimate". Design sections are proposals unless they say otherwise.

**Names used throughout.** Phases are B0 to B6, exactly as in plan 12. Modules carry the dotted ids of plan 14 (`core.model`, `server.approvals`). Autonomy tiers are T0 to T3. Assurance levels are A0 to A3. Invariants are INV-01 to INV-28, fitness functions FF-01 to FF-37, human-only actions H-01 to H-22, decision records of this blueprint ADR-001 to ADR-066, the repository's own decisions D-001 to D-102, owner items O-1 to O-21. The Opus edition's other naming schemes (BP0 to BP6, R0 to R5, M0 to M10, NEW-nn, `arc-*` crate names, C1 to C18) are removed.

**Licence rule used throughout.** Allowed freely: MIT, Apache-2.0, BSD, ISC, BSL-1.0 (Boost), Zlib. MPL-2.0: unmodified and isolated. LGPL: server-side only, unmodified. Never: GPL, AGPL. Every new library is recorded in `docs/libraries.md` in the same change. No Forma source code is read, copied or adapted.

**Diagrams.** Each diagram is a machine-readable block with a one-line claim above it. Diagram names are kept from the Opus edition where the diagram still exists. None of the Opus edition's diagrams in sections 3 to 6 and 19 to 22 is removed; all are redrawn. One is new in those sections: "build chain and public repository" (section 19.6).

---

## 0. Summary for the owner

### 0.1 What Arcazar is

Arcazar BIM Studio is a browser application for architects, India first, that takes a building project from a brief and a plot to coordinated 3D BIM, drawings, quantities and renders, with AI agents working beside the designer and a person approving every step that matters. Every figure is computed by the core and can be traced; a language model chooses parameters and never produces geometry, areas, quantities or rule results.

That last sentence is how the product is built. It is proof of care, not the thing being sold. What is sold first is a complete job an architect already does: the **B1 site and concept studio** (Council of Architecture stages 1 to 3) for one Uttar Pradesh regulatory family. The second paid step is the **B2a sanction set**, for buildings up to 15 m and four storeys that are not special buildings, after a spike on the authority's portal has passed. This order is a proposal, raised to the owner (O-4). **No market evidence exists for it.** No buyer has been asked. The test is a field study with five practising architects from small UP offices.

On competition: trust is contested ground, not unclaimed. Motif and Qonic ship plan-first agents, restorable history and conflict handling, as read from trade press reports of vendor demonstrations, not from use. Arcazar's distinct ground is verified Indian rules, IS 1200 quantities and authority drawings. That ground is not already sold either: ArchitectAI is a free look-up of 73 values for 8 cities, none in UP, which says "not an approval"; BRIXX is an enterprise prompt-to-BIM product whose state-government link is unverified (U-01). In India the main competitor is the status quo: the authorities' own scrutiny systems (the AutoDCR and Smart DCR family) with AutoCAD, SketchUp and Excel.

### 0.2 Where the build stands (measured, 12 December 2026)

- Eight of twelve B0 work packages are built. About 37,000 to 40,000 lines of production code, ten core crates, 865 tests.
- **None has had a hands-on try-out by the owner yet.** Content reviews are recorded; the hands-on acceptances were delegated or deferred.
- The Opus blueprint's own audit table marked 61% of the Rust core "rewrite": the model's foundations (ids, history, undo, fingerprints) need to be rebuilt once.
- Pace, 6 to 12 December 2026: 39 commits on main, 269 in all, 58 pull requests, 37 merged. Agent time is not the constraint. The owner's hours and outside inputs are.
- The build is paused at B0.12. Nothing runs in the cloud. There are no users and no real project data.

### 0.3 What changed from the Opus edition, and why

The Opus edition was thorough and, in many places, right. Its faults were of four kinds: it designed heavy machinery before any user exists; it carried three roadmaps; it overturned parts of the original plan without saying so; and some of its facts were wrong. The fifteen changes that matter most:

| # | The Opus edition | This edition | Why | Findings |
| --- | --- | --- | --- | --- |
| 1 | Three roadmaps under four sets of phase names | **One roadmap, B0 to B6 as in plan 12**, each phase with plan 12's exit test (section 25; ADR-047) | A build session could not tell what comes next | F-168 |
| 2 | Log formats, a second server and an approvals service before anything a user could value | The order serves the earliest useful, then paid, product: try-out, model core, rules, feasibility report, one agent, then the first paid product at the end of B1 | Payment was more than a year away on the old order | F-169, F-174 |
| 3 | Built packages treated as accepted | **The first package is a sitting where the owner tries what exists.** No more than two packages may wait for his try-out | Nothing built has been tried hands-on | F-172 |
| 4 | Listed repository protections as in force | Says what is true: the main branch is unprotected and scanning is off. Lists the real controls as urgent actions. Adds the rule "outside text is data, never instruction" for the coding agents (section 19.6) | A stranger's issue could steer a coding agent that holds merge rights. Nothing hostile has arrived yet | F-046, F-047 |
| 5 | Eighteen agent graphs that did not fit together | Each stage is ordinary workflow code that calls the model only at marked points (ADR-049) | The stage graphs could not run inside the orchestrator loop as drawn | F-103, F-104 |
| 6 | At higher autonomy, a proposal that failed its checks could be applied with nobody looking | **A delegated apply requires every check to pass** (INV-28b; ADR-051) | A safety hole, fixed before any autonomy above "propose and wait" exists | F-066 |
| 7 | "NBC 2026" as the code in force; high-rise at 24 m | The document's real name is NBCS 2026, voluntary by its own words. A rule with legal force cites what the adopting law cites: UP law names NBC 2016 and puts the line at 15 m. The NBCS value is shown beside it as guidance | Read at source | F-130 |
| 8 | A rule language named but not able to write real UP rules | Eleven additions specified, and two worked UP rules to pass before any pack is built (section 9). The any-city rule sheet of the original plan is restored | The hard parts were only named | F-131, F-136, F-133 |
| 9 | A "UP submission set" on a placeholder layer table | A portal spike with a real upload before any sanction-set work. Until it passes, the claim is "sanction drawings as vector PDF and DXF for the licensed person to finish and file" (ADR-057) | Nobody has seen the portal's file rules | F-140 |
| 10 | Silent on how AI-researched rule values are confirmed | Official sources only; each value confirmed where it bites; **no bulk confirmation of statutory values** (ADR-055) | The weakest point with the highest consequence | F-132 |
| 11 | About twenty signed approvals for one house, each with a fresh sign-in; trust resting on things a server cannot verify | **Three weights: Keep, Confirm, Issue.** A passkey only for the heavy ones. Fewer gates. Undo as the safety net. Target: a house to LOD 300 in at most 8 approvals, at most 3 of them Confirm (section 19.2; ADR-052, ADR-053) | The old design would train people to click through | F-148, F-048, F-049, F-075 |
| 12 | The full agent system drawn before one agent has run | **Form 1: one agent, one task, one branch, one gate**, on the official Pydantic AI and DBOS integration, starting with a one-week spike. Later forms arrive with entry conditions (section 5.3; ADR-048) | Parallel work with merging was the default before any measurement | F-080, F-069, F-079 |
| 13 | Compared Arcazar with Snaptrude alone and called trust "unclaimed" | The wider field and the status quo are named; a field study is the test (ADR-064) | No buyer has been asked anything | F-001, F-002, F-003 |
| 14 | A second server in Rust, a separate approvals service, leases, two full cloud designs, an operations chapter that assumes engineers | The cheap data-format provisions are kept now. Each heavy service has a measured trigger (section 21.8). Operations are sized for one owner: business hours, three runbooks, a kill switch, a named operator as a go-live gate | None of it could be staffed, and no measurement asked for it | F-018, F-019, F-029, F-031 |
| 15 | ₹8,400 of AI per architect per month | That figure priced the parallel design. On the sequential design the same assumed use is about ₹1,300 to ₹1,900 a month; a run about ₹90 to ₹250. **All are estimates; nothing is measured.** Caps are on by default (ADR-063) | One cost model, honestly labelled | F-166 |

Also changed in the architecture sections:

- **Database.** PostgreSQL 18, one instance (D-067). The Opus edition wrote "PostgreSQL 17" and two clusters (F-021).
- **Cloud.** Google Cloud, Mumbai, at go-live, as D-037 decided; one table maps every part (section 21.1). Local only until then, as D-061 decided.
- **The authority** (the single writer for each project) is a Rust library inside the Python server, not a second server. D-003 stands (F-018).
- **Erasure of personal data** deletes rows, with a list replayed after any restore. Per-person encryption keys are removed: they erased nothing from backups (F-051). All free text is kept outside the permanent log (F-050).
- **The geometry kernel** is our own sweep-and-clip kernel from B2, with a mesh-boolean fallback to be tested (ADR-060). This changes plan 12 B3 and plan 14, by name (F-024).
- **The self-audit with "Fix and report"** (D-011) is restored as B0.9. Build-time checks do not replace it (F-173).
- **Removed for good, as the Opus edition's own claims:** "6–9 months", "4–6 months", "45–50k lines" of rewrite, the trial between two workflow engines, and LangGraph. No calendar is promised; D-039 stands, and dates are re-planned at each phase end from measured speed.

**What the review said to keep, and is kept:** the spine (the core computes, a model chooses parameters); commands and change sets both stored; two kinds of fingerprint; forced row-level security; the authority that cannot sign; the quarantined reader; propose-only agents; workflows that end at gates.

**On the rebuild.** The repository, its checks and its process are kept. The model core is rebuilt once, and first, beside the old one (B0.14).

**On the two axes.** The owner's two-axis phasing stands. It is plan 12.1's design track with the second axis changed to LOD; the corrected table is in section 7.

### 0.4 What happens next: the first work packages

In this order (section 25.3). Sizes are estimates.

| Order | Package | What it does |
| --- | --- | --- |
| 1 | **B0.13 Accept and repair** | The owner tries B0.5, B0.11 and B0.12 with short scripts; faults are fixed. The cheap confirmed audit fixes. The urgent repository settings (O-17) |
| 2 | **B0.14 Model core, once** | The model's foundations rebuilt beside the old: typed ids, history, bounded undo, fingerprints, text kept out of the log, the version handshake, the first slice of the design graph, `core.authority` |
| 3 | **B0.6 Rules for one authority** | The rule sheet and two worked UP rules; five hand calculations must match |
| 4 | **B0.8 Feasibility report** | Every figure in the report equals the figure in the model |
| 5 | **B0.7 Single-task agent (form 1)** | Starts with a one-week spike of DBOS and Pydantic AI on the owner's machine, measuring crash recovery, update behaviour, cost and size |
| 6 | **B0.9 Self-audit with "Fix and report"** | As specified in the original plan |

Then the B0 exit test, a re-plan from measured speed, and B1. Before any outside person touches the product, the twelve go-live gates of section 21.9 are met.

Beside the coding, and just as much on the critical path: the field study, the portal spike's reading list, the lawyer's work (O-15) and the owner's dated input list (O-16).

### 0.5 The phases in one table

| Phase | What an architect can do at the end | Agent form and tier |
| --- | --- | --- |
| B0 | One UP authority: rule sheet, envelope, programme, rooms, feasibility report, one agent task. Not for outside users | Form 1; T0 and T1 |
| B1 | **First paid product:** site and concept studio, options compared, preliminary design set, share link | Form 2: a pipeline of stages; options in parallel, never merged |
| B2a | Sanction set for buildings up to 15 m and four storeys, not special buildings | Form 3; T2 may arrive as a short allow-list |
| B2b | Working drawings and a tender BOQ for a house or small building; LOD 300 architecture | Form 3 |
| B3 | 3D BIM, consultant exchange, IFC, renders | Form 4 |
| B4 | Team roles, review, coordination; LOD 350 as derived penetrations and sleeves | Form 5; T3 may arrive, on entry conditions |
| B5 | Delivery, cost plan, 4D; building services last (D-041); completion set; last of all a "BBS draft for checking" | Form 6 |
| B6 | Phone: follow and direct a run. A phone never Keeps a proposal with statutory changes, never Confirms a rule value, never Issues | — |

Full automation on request (T3), parallel agent work and bar bending schedules are the owner's goals. They are phased with entry conditions, not deleted (DT-04).

### 0.6 What the owner is asked to decide

Twenty-one items, each with a default the work proceeds on (section 26.2). The ones that shape the next sessions:

| Item | Question | Default |
| --- | --- | --- |
| O-17 | Urgent repository actions | Turn on the protections; rotate every credential ever committed; add the outside-text rule to `CLAUDE.md` |
| O-16 | Inputs that block the first product | The UP authority and bye-law document; five sites with hand calculations; a DXF survey; an API key with a spending limit; three briefs |
| O-1 | Which national code edition do rules cite? | What the adopting law cites; NBCS 2026 shown as guidance |
| O-4 | What is sold first? | The B1 site and concept studio; tested in the field study |
| O-9 | Where do real rule packs and prompts live? | The repository stays public; real packs and prompts in a private store loaded by hash; no verbatim BIS text in anything public, from now |
| O-10 | Licence wording | "Source visible, all rights reserved, no licence granted", worded by a lawyer |
| O-11 | Who operates the service after go-live? | Business hours, no service-level promise at first; a named person or firm before the first outside user |
| O-12 | Office accounts and share links at B1? | Yes (changes D-006 and D-061) |
| O-14 | When does higher autonomy arrive? | T1 by default; T2 from B2; T3 from B4 on entry conditions |
| O-15 | The lawyer's work | Start now: terms, privacy notice, the Issue declaration, retention, DPDP roles |
| O-21 | The list of original decisions this edition changes | Section 26.4, for approval |

The rest (O-2, O-3, O-5 to O-8, O-13, O-18 to O-20) are in section 26.2.

### 0.7 Original decisions: what stands and what changes

**After this review most original decisions stand.** No decision D-001 to D-102 is overturned silently. The one table is in section 26.4. Those touched by the architecture sections:

| Decision | What changes |
| --- | --- |
| D-001 | Superseded only in the word "private". Ownership and the no-Forma rule are restated unchanged |
| D-017 | Superseded once the ruleset on `main` is on. `just merge` stays the only way to merge |
| D-037 | Stands. Refined by name: one always-on instance for project sessions; Cloud KMS and Bucket Lock added; its scheduled job worker retired when DBOS lands |
| D-100; plan 02 §2.5 | Stands. One change recorded: a statutory breach requires an acknowledgement at Issue. It never blocks design. Gate modes are restored |
| D-006, D-061 | Change only if the owner approves office accounts and share links (O-12) |
| D-002; plan 12 B3; plan 14 `core.solids` | Our own sweep-and-clip kernel is the primary kernel; a named change |
| Plan 14 | Stands. New ids `core.graph` and `core.authority` need contract cards; `server.approvals` keeps its id with a wider job |
| Plan 11 library register | Each library change is named |
| D-003, D-011, D-013, D-016, D-039, D-040, D-041, D-066, D-067 | Stand; several are restored after the Opus edition dropped them |

### 0.8 What is not known

Stated plainly, because the plan depends on it:

- **No market evidence.** What architects will pay for, and how much, is untested (U-24).
- **No measured cost.** Every rupee figure for AI and hosting is an estimate until the first built stage runs.
- **No measured owner time.** The hours the owner can give are the real pace, and they are not measured (U-38).
- **The portal's file rules are unseen** (U-03, U-04). If the portal needs a prepared DWG that no permitted library can write, B2a changes shape.
- **The law was read from summaries.** The DPDP Rules, the CERT-In Directions and the BIS position are to be confirmed by a lawyer at source (U-09, U-10, U-11).
- **No walkthrough in this document has been run.** The designs are proposals until a work package builds and checks them.

The full list of unverified items is in section 26.5.

## 1. Requirements and quality attributes

This section says what the system must do and how well, with numbers. Every number is a **proposal** (a target of ours, not yet approved and not yet measured) unless the row says otherwise. Each becomes a timed test when the part it measures is built.

### 1.1 Functional scope

Arcazar BIM Studio is a browser application for architects, India first, that takes a building project from a brief and a plot to coordinated 3D BIM, drawings, quantities and renders, with AI agents working beside the designer and a person approving every step that matters. Every figure is computed by the core and can be traced; a language model chooses parameters and never produces geometry, areas, quantities or rule results.

Changed from the Opus edition (F-003, F-169): the scope table now says in which build phase each capability arrives, because the Opus table listed everything as if it were one release. The phases are those of the one roadmap (section 7.6 and section 25).

| Area | Capability | Arrives | Section |
| --- | --- | --- | --- |
| Accounts | One person per account with sealed projects (D-006). Office accounts with owner, editor, viewer and an export permission at B1 only if the owner approves (O-12). Two professional roles at B2; the six-role table at B4. Spending caps; billing | B0, B1, B2, B4 | 17, 15 |
| Site | Plot entry; boundary from deed, survey or trace; which authority and regulatory family govern the plot; site facts; context; envelope; sun and shadow | B0 (one UP authority), B1 | 12 |
| Brief | Programme from conversation or a spreadsheet (B0); from PDF through the quarantined reader (B1); adjacency; brief against design | B0, B1 | 7, 8 |
| Concept | Blocks, massing, options as branches, solver-proposed layouts, option comparison | B0 in part, B1 | 7 |
| Plans | Grid, levels, rooms, cores, typical floors, area statements | B0 (schematic), B1, B2 | 7 |
| BIM | Typed architecture to LOD 300 (B2b); 3D and full element library (B3); structure pre-sizing as proposals an engineer accepts (B2a, label 200); consultant information by three import paths (B2, B3); derived penetrations and sleeves (B4); services authored last (B5) | B2 to B5 | 7, 13 |
| Rules | The any-city rule sheet and reviewed format-2 packs; checks with clause references; sanction drift | B0 (one authority), grows each phase | 9 |
| Quantities | Take-off to IS 1200; BOQ with derived and declared items; rate build-up; area-rate estimates; show the working | B1 (estimates), B2b (BOQ), B5 (cost plan) | 11 |
| Documents | Feasibility report (B0); preliminary design set as scaled vector PDF (B1); sanction set for buildings up to 15 m and four storeys that are not special buildings, after the portal spike (B2a); working drawings (B2b); IFC export (B3) | B0 to B3 | 10 |
| Fabrication | "BBS draft for checking against structural drawings", from the engineer's detailed bar data. Last group of B5, on four entry conditions (F-142, O-5) | B5, last | 16 |
| Presentation | Client presentation and share link (B1, if O-12 is approved); renders labelled as visualisations (B3) | B1, B3 | 14 |
| Collaboration | Roles, review, live co-editing, issues | B4 | 15 |
| Agents | One agent, one task at a time, one branch (form 1, B0); a pipeline of stages as code (form 2, B1); later forms on entry conditions | B0 onward | 8, 5.3 |
| Interaction | The approved D-040 workspace is current; one layout proposal goes to the field study | Now | 18 |
| Operations | Local only now; a small go-live footprint at B1; backups with a real restore; a named operator | B1 go-live | 21 |

Out of scope by design (kept from the Opus edition):
- statutory signatures and portal filing (always a person);
- structural design and its sign-off (Arcazar pre-sizes; an engineer designs and accepts);
- building-services engineering design (Arcazar draws layout-tier electrical and plumbing in B2b and authors services last, in B5; consultants' information is imported, not re-designed);
- clash resolution without a person;
- construction tracking, energy and carbon analysis, automatic routing of services and a marketplace (deferred beyond B6, plan 12.4).

**What is sold first.** The first paid product is the B1 site and concept studio for one UP regulatory family; the second paid step is the B2a sanction set. This is a proposal raised to the owner (O-4). No market evidence exists yet for either choice; no user has been asked; the field study is the test and its result may change the order.

### 1.2 Reference machines

Targets are measured on named machines, because many Indian offices use modest laptops (inferred; the hardware in small UP offices is unverified, U-23).

| Name | Hardware | Browser | Used for |
| --- | --- | --- | --- |
| **RM-0 Floor machine** | 8 GB RAM, Intel UHD 620-class graphics (2018), 4 threads, 1366 × 768, hard disk or slow SSD | Current Chrome | The product must open and edit a 10,000-element project |
| **RM-1 Office laptop** | 8 GB RAM, integrated GPU (Intel Iris Xe class), 4-core CPU, 1920 × 1080 | Current Chrome or Edge | The main targets, at 50,000 elements |
| **RM-2 Workstation** | 32 GB RAM, discrete GPU (8 GB), 8-core CPU, 2560 × 1440 | Current Chrome or Edge | The 250,000-element limit |

Changed from the Opus edition (F-159): RM-0 is added. It is a proposal, to be confirmed by measuring five real office machines in the field study.

**Reference screens** (F-152): 1280 × 720, 1536 × 864 and 1920 × 1080 CSS pixels. A 1920 × 1080 laptop at 125% or 150% Windows scaling gives the two smaller sizes, so the layout is budgeted at all three (section 18).

**Supported browsers, stated** (F-159): current Chrome and Edge on Windows. Others are best effort until tested. Firefox joins the nightly determinism run (section 22) but is not a supported browser yet.

### 1.3 Quality-attribute scenarios

Each scenario is: what happens → what the system does → the measure. The table has two measure columns. **First form** is what is built and tested now or at the B1 go-live. **Scale** holds the larger Opus numbers; each returns only when its trigger is met. Priority is (importance, difficulty) as High, Medium or Low.

Changed from the Opus edition (F-028): the large numbers moved to the "scale" column with triggers; the first go-live is sized for what it is.

| ID | Attribute | Scenario | First form (proposal) | Scale, and its trigger | Priority |
| --- | --- | --- | --- | --- | --- |
| QA-01 | Latency (local) | Architect drags a wall in a 50,000-element project | On RM-1: redraw p95 ≤ 16 ms (render-only target); level-scoped areas and checks p95 ≤ 50 ms after release | — | H, H |
| QA-01b | Latency at size | Same edit in a 250,000-element project | On RM-2: redraw p95 ≤ 33 ms; level checks p95 ≤ 150 ms | — | H, H |
| QA-01c | Pointer to pixel | Dragging, input to drawn frame | p95 ≤ 33 ms on RM-1 at 50,000 elements; ≤ 50 ms on RM-0 at 10,000. Split of one frame on RM-1: input to core ≤ 4 ms, core apply ≤ 6 ms, buffer transfer ≤ 2 ms, draw ≤ 8 ms | — | H, H |
| QA-01d | Project-wide counters | Counters that need the whole project, after the pointer is released | ≤ 300 ms on RM-1, ≤ 1 s on RM-0. Not computed per frame during a drag; the counter shows "recalculating" | — | M, M |
| QA-02 | Latency (server) | A command is sent to the server | Acknowledgement with sequence number p95 ≤ 150 ms, p99 ≤ 400 ms in the same region | If p95 exceeds 150 ms under the QA-06b load test, the authority becomes a separate service (section 21.8) | H, M |
| QA-03 | Latency (open) | Open a five-year-old project with 200,000 commands | Interactive ≤ 5 s p95 (snapshot plus at most 1,000 change sets); full model ≤ 15 s on RM-2 | — | H, M |
| QA-04 | Scale (model) | Large building at LOD 300 | **250,000 elements is the limit**, fully loaded on RM-2; 50,000 on RM-1; 10,000 on RM-0. Browser memory ≤ 1.5 GB on RM-2, ≤ 600 MB on RM-1, ≤ 500 MB on RM-0 | Loading a project in parts ("partial replicas"): on demand, B4 or later, when a real project exceeds a machine's budget | H, H |
| QA-05 | Scale (users) | Offices at the first go-live | About 20 offices, 200 projects, 8 editors per project. Proposal, to derive in the field study | 25 editors, 200 viewers per project, 10,000 active projects: when measured use approaches the first-form figures | M, M |
| QA-06 | Scale (agents) | An agent run | Sequential on one branch by default. Parallel work: 4 tasks by default, 8 at most until measured, for option branches and read-only work only | 32 per run and 64 per office: after a measured gain from merged parallel work (B2 at the earliest) and a second office. "8 tasks" in tests is a test size | H, M |
| QA-06b | Mixed load (the load test) | 8 editors and 8 parallel agent tasks on one 250,000-element project | Main-branch acknowledgement p95 ≤ 150 ms. This is the test that decides the authority-service trigger | — | H, H |
| QA-07 | Availability | Service in use after go-live | **No service level is promised at the first go-live**: business hours, best effort. Local editing continues offline | 99.5% monthly, with a second responder | H, M |
| QA-08 | Durability | Any acknowledged command | No loss while the database instance and its high-availability standby survive. The browser keeps every acknowledged command until the server's **durable watermark** passes it, so a restore loses nothing the browser still holds | — | H, H |
| QA-09 | Recovery | Database loss or corruption | Recovery point and recovery time targets are set at go-live (OD-8). Per-project recovery: rebuild the project from its log and snapshots into a new project ID | A second region: when a customer contract or a measured outage requires it | H, M |
| QA-10 | Determinism | Same log, native and WebAssembly, any machine | **State fingerprints must match**, 100%, over the replay corpus and over random command sequences. A **result** mismatch between browser and server is a counted event with a budget (proposal: fewer than 1 in 100,000 acknowledged commands); the server's result is the official one | — | H, H |
| QA-11 | Evolvability | Catalogue, rule-pack or engine release | 100% of the old-project corpus opens with an unchanged state fingerprint. A project whose results change is told so when it is next opened | — | H, M |
| QA-12 | Isolation | Any query, cache key, agent run, workflow record or retrieval | Zero cross-project reads in the leak suite, run with two offices | Synthetic tenant-pair canaries in production: at go-live | H, M |
| QA-13 | Agent safety | An agent attempts a write outside its branch, or a human-only action | 100% refused by the authority or the approvals component, and logged as a security event | — | H, M |
| QA-14 | Approval durability | The server restarts while a run waits for a person | The waiting item survives as data; no command is applied twice; at most one repeated model call per crash, metered and shown | — | H, M |
| QA-15 | Cost shown | An agent run | An estimate is shown before the run; from history where history exists, otherwise a range labelled "no history". The run pauses at its cap; it never overshoots by more than one model call | — | H, M |
| QA-16 | Cost (platform) | Steady state after go-live | Hosting at most ₹300 per architect per month (proposal). The first footprint, GL-small, is about ₹25,000 a month (estimate, not measured; U-41) | The larger footprint, ₹0.85–3 lakh a month (estimate, not measured), only at its trigger | M, M |
| QA-17 | Recall | A core defect produced wrong official numbers | Every affected figure, project and exported document listed within 1 hour, from result fingerprints and the engine version recorded on each result | — | H, M |
| QA-18 | Usability | First-time user | Guided run from plot to a kept layout ≤ 10 minutes | — | M, M |
| QA-19 | Accessibility | Keyboard-only user; low vision; colour-blind user | In scope: full keyboard operation of panels and commands, 200% zoom, contrast, colour never the only signal, reduced motion, a typed or clicked alternative for every drag, and navigating the canvas by structure with a search box. **Not in scope: authoring a model by screen reader.** Reference: IS 17802 (India's accessibility standard for ICT products, from a secondary source) and WCAG 2.2 AA as the technical checklist for panels. Criterion 3.3.8 (accessible authentication) is checked against the passkey and authenticator-app design of section 19.2 | — | M, M |
| QA-20 | Security | A leaked agent token; a removed member | Agent token usable only for its project and branch, for at most 15 minutes; renewed by the orchestrator, which asks `server.accounts` before each step; revocable within 60 s. A removed member's connections are closed within 60 s | — | H, M |
| QA-21 | Privacy | A person asks to be erased | One erasure target: 30 days (proposal, for the lawyer). Backups expire at 35 days. The erasure list is replayed after any restore. The project still opens, with the text shown as erased | — | H, M |
| QA-22 | Front-end resilience | No usable graphics acceleration; graphics context lost | On start the page tests for a hardware WebGL2 context. If there is none: a plain page that says so, with the steps to take. A lost context is restored from the core worker within 2 s without losing state | WebGPU: at a measured need | M, M |
| QA-23 | Drawing fidelity | A set is issued | 0 raster images in plan, section or elevation. **The issued file, kept by its hash, is the record.** Re-export of an issued revision is a convenience, run on the archived engine (section 6.4) | — | H, M |
| QA-24 | Frame time | Orbit a model | RM-2 at 250,000 elements: p95 frame ≤ 20 ms. RM-1 at 50,000: at least 30 frames a second | — | M, M |
| QA-25 | Main-thread health | Any interaction | No main-thread task over 50 ms during edit or orbit. Open a project, warm: ≤ 3 s on RM-1 at 50,000 elements; ≤ 8 s on RM-0 at 10,000 | — | M, M |
| QA-26 | Branch memory | Watching agent work | At most 3 branch overlays open in the browser, each at most 10% of base model memory | — | M, M |
| QA-27 | Compare table | Change one value in the parameter panel and preview | The Compare table (counts, quantities, checks, sheets affected) shown ≤ 5 s for a 50,000-element project. The same component serves the Impact popover: ≤ 1 s on RM-1, ≤ 3 s on RM-0 | — | M, M |
| QA-28 | Cold load | First visit | Application shell and core at most 3 MB compressed; usable ≤ 8 s on RM-1 and ≤ 15 s on RM-0, on a 10 Mbps line | — | M, M |
| QA-29 | Poor line | Editing at 1 Mbps and 400 ms latency | Editing unaffected; acknowledgement shown within 2 s | — | M, M |
| QA-30 | Offline | Eight hours of edits with no connection, across a session expiry | Every edit queues and replays without loss. Session expiry locks the screen and never clears the queue (F-057) | — | H, M |

Changes from the Opus edition in this table, one line each:

- Changed from the Opus edition (F-022): QA-08 and QA-09 use a durable watermark. The 10-minute client timer is gone; it was shorter than the 4-hour restore it was meant to cover.
- Changed from the Opus edition (F-026): QA-10 requires matching state fingerprints only. A result mismatch is counted against a budget, because the server's result is official.
- Changed from the Opus edition (F-060): QA-19 states the accessibility scope honestly and cites IS 17802.
- Changed from the Opus edition (F-029, F-166): QA-16 uses the one cost model. Every cost figure here is an estimate, not measured, at ₹93 to the US dollar (to be re-checked against the RBI reference rate on the day).
- Changed from the Opus edition (F-037, F-051): QA-21 has one erasure target. The Opus edition gave 7 days, 30 days and 35 days in three places.
- Changed from the Opus edition (F-036): QA-23 no longer promises byte-identical re-export for ten years as the record.
- Changed from the Opus edition (F-155): QA-27 is the "Compare" table. "Rev" is reserved for issued sets.
- Changed from the Opus edition (F-031): QA-07 promises no service level at first go-live.
- Changed from the Opus edition (F-159): QA-01c, QA-01d, QA-28, QA-29 and QA-30 are new budgets.
- Removed from the Opus edition (F-043): QA-04b, the 500,000-element project with partial replicas as a first-form target. Partial loading is deferred to its trigger in QA-04.
- Removed from the Opus edition (F-028): "10,000 active projects per region at go-live sizing" and "100 agent branch writers" as first-form numbers.

### 1.4 Deployment profiles

Changed from the Opus edition (F-029, F-021): one profile is designed now, not two. D-061 says everything is built and tested locally until a phased go-live; D-037 says the cloud is Google Cloud in Mumbai. The Opus edition designed a full service profile for no named provider. Section 21 holds the detail.

| Profile | When | What it is | Cost (estimate, not measured) |
| --- | --- | --- | --- |
| **Local** | Now, and for all development (D-061) | The owner's machine: PostgreSQL 18, a folder for files, one Python server process hosting the Rust core, the web application | No hosting cost |
| **GL-small** | The B1 go-live, part by part (D-061), on Google Cloud Mumbai (D-037) | One high-availability PostgreSQL 18 instance; one always-on application machine; a stateless API; one bucket; one key; managed logs, metrics and traces | About ₹25,000 a month (U-41) |
| **GL-scale** | Only when a measurement asks | Written when a trigger of section 21.8 is met. Not designed now | ₹0.85–3 lakh a month (U-41) |

Every invariant of section 2 holds in every profile. The cheap provisions that let the system grow later are kept in the data format now: the epoch field, the parameter hash, the two fingerprints, and `project_id` first in every key.

## 2. Principles and invariants

An invariant is a rule stated as an absence ("no X ever does Y"), with the automated check that enforces it. A rule with no check that can enforce it is a **guideline**, and this section labels it so. All rows are proposals until the owner approves the architecture decisions of section 23.

Changed from the Opus edition (F-033): four invariants had checks that could not enforce them. Two are now guidelines with a review item (INV-01, INV-11), one has a check that can work (INV-14), one is replaced (INV-23).

The range stays INV-01 to INV-28. Two rules the review asked for are added as INV-09b and INV-28b, so that no existing number moves.

### 2.1 The spine

Three design principles sit above the invariants. They are kept from the Opus edition and from the original plan.

1. **The agent proposes, the core proves, a person decides.**
2. **Intent is stored, facts are derived.**
3. **Make the safe path the only path.** Wherever a rule can be a database grant, a type, a signature or a token check, it is that, and not a guideline.

The plan's spine is also kept whole: all calculation in the Rust core; a language model never produces numbers; every record carries its account and project; every library behind our own interface; rules advise and never block design; a product at every phase with an exit test.

### 2.2 The invariants

| ID | Invariant | Kind | Enforced by |
| --- | --- | --- | --- |
| INV-01 | No TypeScript or Python module computes geometry, area, quantity, bar length or a rule result. The Rust core does. Agents and solvers propose parameters; the core judges | **Guideline with a partial check** | The import rule is a check: no geometry or numeric library is imported outside its adapter (FF-01). An import rule cannot see arithmetic written by hand, so the rest is a review checklist item on every pull request that touches a panel or a server route |
| INV-02 | No change reaches a project except as a command ordered by that project's authority | Invariant | Database grants: only the authority's role may insert into the log tables (FF-14) |
| INV-03 | No history is rewritten. Commands and change sets are append-only; undo and repair are new records | Invariant | A trigger refuses UPDATE and DELETE on log tables (FF-14) |
| INV-04 | No fingerprinted result depends on a clock, a random number, thread order, hash-map order or a second maths library | Invariant | Native-against-WebAssembly state-fingerprint test (FF-09); a lint list of disallowed types and methods in core crates, now including float methods that differ by platform and `usize` inside hashes (FF-21) |
| INV-05 | No project opens by re-validating old commands against new data. Opening replays stored change sets | Invariant | Old-project corpus with a tightened catalogue (FF-10) |
| INV-06 | No project is silently moved to a new catalogue or rule pack, and no project's results silently change with a new engine | Invariant | Pin test; "results changed" notice test (FF-10, FF-11) |
| INV-07 | No record, cache key, file path, queue message, workflow record, memory row or connection subscription lacks its account and project (declared global reference data excepted) | Invariant | Schema linter; row-level-security check that includes the DBOS database (FF-15); leak test (FF-16) |
| INV-08 | No application role bypasses row-level security; every write policy has a `WITH CHECK`. One named operations role may read listed metadata columns only, and every use is logged | Invariant | Catalogue query and planted-row tests (FF-15); the operations role is inside the leak test (FF-16) |
| INV-09 | **No agent writes to the main branch.** Only an applied proposal, under a verified approval, changes main | Invariant | The authority refuses; one test per command (FF-18) |
| INV-09b (new) | **No agent tool accepts a free coordinate, a polygon or a shape-defining dimension.** Tools take references to existing things and typed intent values inside ranges | Invariant | A lint fails any agent tool whose input schema has a coordinate-typed field (FF-18b) |
| INV-10 | No agent, outside AI client or automated process performs a human-only action or can produce an approval. Approvals are signed only by the approvals component | Invariant | The authority verifies a signature it has no key to produce; tests with every non-person token (FF-18) |
| INV-11 | No result number is shown or stored without a result reference. Numbers in agent prose that are not tied to a reference are shown as "not verified" | **Guideline with a partial check** | Output schemas require a result reference in result fields (FF-20). Free prose cannot be fully policed by a schema, so the chat marks bare numbers and the review checklist covers new surfaces. In an issued report, text with a bare number is dropped (section 11) |
| INV-12 | No third-party geometry, IFC, map, document, model-vendor, storage or workflow library is imported outside its adapter | Invariant | Crate graph, import-linter, dependency-cruiser, banned-API rules (FF-04) |
| INV-13 | No dependency with a forbidden licence; no known critical advisory older than 48 hours, or high older than 7 days | Invariant | Licence and advisory scans (FF-05, FF-06) |
| INV-14 | Every file in the repository is treated as public. No secret, credential, personal data or private client material is committed, logged or put in a prompt | Invariant | Secret scans (FF-07, FF-08). **Test fixtures come only from a synthetic generator**, and that is the check for personal data: a fixture file with no generator record fails |
| INV-15 | No licence or notice obligation is missed in published code | Invariant | Licence-header check; notice generator diff (FF-34) |
| INV-16 | **No wait for a person is held inside a running workflow.** A workflow ends at a human gate; the decision starts a new workflow from stored data | Invariant | Restart test during any wait (FF-19); lint against long waits in workflow code |
| INV-17 | No derived fact is stored as truth. Adjacency, bounding, reachability, clashes and rule results are computed | Invariant | Commands naming derived relations are refused; an audit compares stored against recomputed |
| INV-18 | No snapshot contains undo or redo data, and no snapshot exceeds 1.2 × the canonical model encoding | Invariant | Size and type test on the corpus (FF-12, which tests the same 1.2 × figure) |
| INV-19 | No backup is trusted until restored, including files | Invariant | A real restore (FF-29): once before go-live, then on the schedule of section 21 |
| INV-20 | No tolerance or float threshold is defined outside the one tolerance module. The length tolerance stays 1e-6 m | Invariant | Lint (FF-21) |
| INV-21 | No module depends on another outside its declared contract; no cycles | Invariant | `just modules`, crate graph test, import-linter, dependency-cruiser (FF-02, FF-03) |
| INV-22 | No authority submission or issued revision leaves with an unacknowledged statutory breach. Severity follows the legal adoption chain | Invariant | Export gate test; pack lint for adoption status (FF-26, FF-27) |
| INV-23 | **No free text is written into the command log, change sets, snapshots or fingerprints.** They hold a `TextRef` (an ID and a version); the text itself lives in a versioned side table that can be erased | Invariant | Schema check: every free-text field is typed `TextRef` (FF-35); fixture scan |
| INV-24 | No durable-workflow step stores content. Steps and workflow inputs carry IDs only | Invariant | Typed step returns: a step's return type must be an ID type (FF-36) |
| INV-25 | No agent hard-locks a person out of the model. People may always edit; overlapping agent work is marked stale | Invariant | A person's edit inside a running task's scope succeeds and marks the task stale (FF-37) |
| INV-26 | No agent-written memory is used as fact until a person confirms it; no office writes public memory | Invariant | Memory policy tests (FF-15) |
| INV-27 | No task that has read untrusted content calls a tool that can send data to an arbitrary destination | Invariant | Tool egress labels; injection suite (FF-18, FF-28) |
| INV-28 | **No proposal is applied in a form other than the one approved.** Proposals are sealed before a person looks; apply re-executes on current main and refuses on any statutory difference | Invariant | Seal and re-check tests (FF-18) |
| INV-28b (new) | **No delegated apply happens unless every verification and acceptance check passed, as evaluated by the authority.** Any failure of any severity sends the proposal to a person. This is a fixed grant condition that cannot be edited | Invariant | Failed-check cases in FF-18. It is an entry condition for tiers T2 and T3 (section 8.1) |

### 2.3 What changed, row by row

- Changed from the Opus edition (F-033): INV-01 and INV-11 are guidelines with a partial check and a review item. The Opus edition claimed checks that cannot see hand-written arithmetic or free prose.
- Changed from the Opus edition (F-033): INV-14's personal-data check is "fixtures only from a synthetic generator". A pattern scan for names and phone numbers cannot be relied on.
- Changed from the Opus edition (F-050, F-033): INV-23 is replaced by the `TextRef` rule. The Opus rule covered only fields tagged as personal data, so a client's name typed into a room name or a comment still entered the append-only log. Corrected on verification: the side table keeps versions and exports pin the version they used (section 6.8).
- Changed from the Opus edition (F-037): INV-18 and FF-12 now state the same bound, 1.2 ×. The Opus edition had 1.2 × in one and 4 × in the other.
- Changed from the Opus edition (F-026): INV-04's lint list gains float methods and `usize` in hashes; ARM and Firefox join the nightly run; the `libm` version is recorded in the engine version (section 5.1).
- Changed from the Opus edition (F-072): INV-24 is enforced by typed returns, not by a scan for text over 256 bytes.
- Changed from the Opus edition (F-027): INV-08 names the one operations role for metadata reads.
- Changed from the Opus edition (F-048, F-063): INV-10 no longer rests on "a first-party session with recent sign-in". It rests on a signature the authority can verify and cannot produce (section 19.2).
- Changed from the Opus edition (F-044): INV-20 keeps today's length tolerance of 1e-6 m. The Opus edition changed it to 0.1 mm without naming the change or its effect on 71 geometry tests.
- Changed from the Opus edition (F-067): INV-09b is new.
- Changed from the Opus edition (F-066): INV-28b is new. In the Opus design a proposal that had failed its checks could be sealed and applied automatically at the higher tiers, unless a statutory result got worse.

**INV-22 is a named change to the original plan** (F-139). Plan 02 §2.5 says one thing is controlled: what is issued. Decision D-100 says checks are references, and only the impossible refuses. INV-22 adds that an issue carries a recorded acknowledgement of each statutory breach. With gate modes restored (Off, Advisory, Required; section 7), this is recorded as a statutory acknowledgement at Issue. It does not block design work. The change is to plan 02 §2.5 and D-100 by name, and it is in the table of changed decisions for the owner (O-21).

Kept unchanged, as the review asked: INV-09, INV-16, INV-24 (rule), INV-26 and INV-28.

## 3. C4 L1 context

"C4 level 1" is the outermost picture: Arcazar BIM Studio as one system, with the people and outside systems around it. All rows are proposals unless labelled.

### 3.1 Actors

| Actor | Who | Uses Arcazar to | Trust | Arrives |
| --- | --- | --- | --- | --- |
| Architect (designer) | The account holder; later a member of an office | Design; Keep, Confirm and Issue (section 19.2); answer decision points | Signed in. Heavy approvals carry a passkey assertion, with an authenticator-app code as the stated weaker fallback | B0 |
| Office owner | Owner of an office account | Members, roles, billing, spending caps, the office allow-list for tier T2 | Signed in; multi-factor sign-in required | B1, if the owner approves office accounts (O-12) |
| Client viewer | The building's client | View a presentation or share link; comment | Read-only; receives server-rendered pages only, never a copy of the model | B1, if O-12 is approved |
| Consultant | Structural, services or fire engineer; quantity surveyor | **Send sheets (PDF or DWG) for the drawing register; have sizes confirmed from an underlay; or send an IFC model.** Review; accept a pre-size | Their files are untrusted input, parsed in a sandbox (section 4). A consultant with a login arrives with roles at B4 | B2 (sheets), B3 (underlay, IFC), B4 (login and review) |
| Structural engineer (role) | A registered engineer on the project | Accept or edit pre-sized frame and footing sizes; later check the BBS draft for the party that uses it | A project role with registration recorded; the role is checked at signing and written into the signed record | B2 |
| Licensed technical person (role, and outside the system) | An architect or engineer licensed by the authority | Issue the sanction set from Arcazar; then certify and file it on the portal, outside Arcazar | The Issue is a heavy approval, desktop only. The certificate, signature, filing and fees are never automated | B2 |
| Contractor or fabricator | Site contractor, rebar yard | Receive tender and construction documents; later the BBS draft; return fabricator models only if they have them | External; files only | B2, B5 |
| Outside AI client | An assistant the person connects | Read and propose through the tool server | Off until an outside user asks for it. It can never approve | At trigger |

Changed from the Opus edition (F-120): consultants are shown sending sheets, not only IFC. The Opus edition called IFC at LOD 300 the primary path while listing consultants' habits as an open survey item. How consultants serving small UP practices send information is unverified (U-21); the field study settles the order of the three paths.

Changed from the Opus edition (F-075): the structural engineer and the licensed technical person are project roles from B2, with registration recorded. The Opus role table lacked both.

### 3.2 External systems

| System | Purpose | Data out | Data in | Note |
| --- | --- | --- | --- | --- |
| AI model vendors (Anthropic first; others through the adapter) | Choosing parameters, reading briefs, explaining | Context for the run's project, through egress-checked tools; no secrets; personal data only where the office's terms allow | Model output, tool-call requests | Each vendor is listed in the office's consent record. **Each model's retention terms are recorded in a vendor register**; the default for content with personal data is a model that allows zero retention (F-064) |
| **The authority's scrutiny system** (the AutoDCR and Smart DCR family used by UP authorities) | Checks the drawing a licensed person files | A set that a person uploads | The result, entered by a person | **Its file rules are unknown until the portal spike** (U-03, U-04). No integration is planned. Until the spike passes, Arcazar claims only "sanction drawings as vector PDF and DXF for the licensed person to finish and file" |
| Map tiles and context data (OpenStreetMap, Overture, open elevation data) | Site context | Bounding-box numbers only | Tiles, features, elevation | OpenStreetMap data is share-alike for derived databases |
| Identity provider: Google Identity Platform (D-037) | Sign-in | Redirects | Identity tokens | Accounts are held in Google's global service, not only in India (D-037's known limit; U-42). Passkeys for heavy approvals are not held here: the approvals component owns them |
| Key management: Cloud KMS | The approvals signing key | Sign operations | Signatures | At go-live. Locally the key is a file |
| File storage: Cloud Storage (D-037) | Files, by content hash | Files | Files | At go-live. Locally a folder. MinIO is dropped (archived); Garage is forbidden (AGPL-3.0) |
| Image and video models | Renders labelled as visualisations | Fixed template values and guide images | Images | B3. Fixed destination |
| Email and notifications | Approval and decision requests | Short text and links | — | No design data in messages |
| Payment provider | Billing | Amounts, account ID, GST details | Payment status | B1. Section 17 |
| Managed logs, metrics and traces (Google Cloud) | Operations | IDs, counts and codes only | — | At go-live. Nothing self-hosted |
| Embedding model | Memory beyond full-text search | Text chunks | Vectors | **At trigger only**: a retrieval test set shows full-text search failing |

Changed from the Opus edition (F-140): the authority's scrutiny system is named as an external system whose file rules are unknown. The Opus edition showed an "authority portal" receiving a "submission set" as if the format were known.

Changed from the Opus edition (F-021): the providers are named. D-037 chose Google Cloud in Mumbai; the Opus edition wrote "S3-compatible" and "multi-Region KMS" for no provider.

**What this diagram claims:** every person and outside system that touches Arcazar is shown, and nothing an agent or an outside client does can reach an approval.

```
DIAGRAM: system context
Layout: Arcazar in the centre; people on the left; external systems on the right; the trust boundary is a dashed box around Arcazar; the key service and the identity provider sit on the boundary (top). Items that arrive later are drawn with a dashed outline and their phase or trigger.
NODES
  [person] Architect (account holder)                     group: People
  [person] Office owner (B1, if O-12)                     group: People
  [person] Client viewer (B1, if O-12)                    group: People
  [person] Consultant (sends sheets, an underlay or IFC)  group: People
  [person] Structural engineer (project role, B2)         group: People
  [person] Licensed technical person (project role, B2)   group: People (acts outside the system when filing)
  [system] Arcazar BIM Studio                             group: Core system (centre, highlighted)
  [ext]    AI model vendors                               group: External systems
  [ext]    Authority scrutiny system (AutoDCR / Smart DCR family; file rules unknown until the spike) group: External systems
  [ext]    Map tiles and context data                     group: External systems
  [ext]    Identity provider (Google Identity Platform)   group: Trust boundary
  [ext]    Key service (Cloud KMS, at go-live)            group: Trust boundary
  [ext]    File storage (Cloud Storage, at go-live)       group: External systems (infrastructure)
  [ext]    Managed logs, metrics and traces (at go-live)  group: External systems (infrastructure)
  [ext]    Email and notification service                 group: External systems
  [ext]    Payment provider (B1)                          group: External systems
  [ext]    Image and video models (B3)                    group: External systems
  [ext]    Contractor or fabricator                       group: External systems
  [ext]    Outside AI client (tool server, at trigger)    group: External systems
  [ext]    Embedding model (at trigger)                   group: External systems
EDGES
  Architect -> Arcazar BIM Studio : "designs; Keeps, Confirms, Issues; answers decision points" (HTTPS) ; failure: offline editing continues locally
  Office owner -> Arcazar BIM Studio : "members, roles, caps, T2 allow-list" (HTTPS)
  Client viewer -> Arcazar BIM Studio : "views a server-rendered share page; comments" (HTTPS)
  Consultant -> Arcazar BIM Studio : "sheets (PDF, DWG), underlay, or IFC model: untrusted files, parsed in a sandbox" (file upload) ; failure: file refused with a reason; nothing imported
  Structural engineer -> Arcazar BIM Studio : "accepts or edits pre-sizes (Confirm, role checked)" (HTTPS)
  Licensed technical person -> Arcazar BIM Studio : "issues the sanction set (Issue, desktop only)" (HTTPS)
  Arcazar BIM Studio -> Licensed technical person : "sanction drawings as vector PDF and DXF, to finish and file" (download)
  Licensed technical person -> Authority scrutiny system : "prepares, certifies and files (a person's act, recorded as such)" (portal)
  Arcazar BIM Studio -> AI model vendors : "egress-checked context; receives model output" (HTTPS) ; failure: wait and retry on the vendor's retry-after; else pause the run with a card
  Arcazar BIM Studio -> Map tiles and context data : "bounding-box numbers -> tiles, features, elevation" (HTTPS) ; failure: design continues without context
  Arcazar BIM Studio -> Identity provider : "sign-in" (OIDC) ; failure: existing sessions continue
  Arcazar BIM Studio -> Key service : "sign approvals" (KMS API) ; failure: approvals wait; nothing is applied unsigned
  Arcazar BIM Studio -> File storage : "files by content hash" (storage API) ; failure: uploads refused until the store returns; derived files rebuilt later
  Arcazar BIM Studio -> Managed logs, metrics and traces : "IDs, counts and codes only" (OTLP) ; failure: dropped; never blocks product paths
  Arcazar BIM Studio -> Email and notification service : "decision and approval requests" (HTTPS) ; failure: the in-app inbox remains the record
  Arcazar BIM Studio -> Payment provider : "invoices, payment status" (HTTPS) ; failure: grace period; saving is never blocked
  Arcazar BIM Studio -> Image and video models : "template values and guides -> renders" (HTTPS) ; failure: render marked failed
  Arcazar BIM Studio -> Contractor or fabricator : "tender and construction documents; later the BBS draft for checking" (files)
  Contractor or fabricator -> Arcazar BIM Studio : "fabricator models, only if supplied (B4)" (files)
  Outside AI client -> Arcazar BIM Studio : "read and propose-only tool calls; never approvals" (tool server, off until asked for)
  Arcazar BIM Studio -> Embedding model : "text chunks -> vectors (only at its trigger)" (HTTPS) ; failure: search stays on full-text
```

## 4. C4 L2 containers

A container is a unit that runs or is deployed separately: a browser worker, a server process, a database. This section lists them, then every connection between them. All of it is a proposal unless labelled.

### 4.1 Container catalogue

The design is **one Python server that hosts the Rust core, one database and one file store**, with the browser running the same core. It is not a set of services. Module names are the dotted ids of plan 14, the only naming scheme (F-176); the Opus edition's `arc-*` crate names and container numbers C1 to C18 are removed. Where a diagram needs a number, containers are numbered CT-1 onward.

Changed from the Opus edition (F-018, F-020, F-063, F-072, F-030, F-035, F-019): the Opus edition had eighteen containers, with a Rust gateway, a Rust authority service, one operating-system process per agent branch, a separate approvals service, two database clusters, a policy engine and a self-hosted telemetry stack. Nothing has measured a need for any of them. Each is kept as a later step with a measured trigger (section 21.8), and the safety properties are kept by the data format and the code path from the first day.

| # | Container | Responsibility | Technology | Data owned | When |
| --- | --- | --- | --- | --- | --- |
| CT-1 | **Web application** | Screens only: the workspace, panels, the agent chat card, the approval cards as rendered by the approvals component. Holds UI state and nothing else. Modules: `web.shell`, `web.design`, `web.state`, `web.canvas`, `web.properties`, `web.chat` and the other `web.*` ids of plan 14 | TypeScript, React | UI state; local cache and change queue, keyed by account and project | Now |
| CT-2 | **Core worker** | The Rust core in the browser: applies an edit at once, computes derived values, checks, linework and counters, shows branch overlays as ghosts. **The browser's single source of truth** (kept from the Opus edition) | Rust compiled to WebAssembly, in a Web Worker (`core.api`, browser binding) | The in-memory copy of the model | Now |
| CT-3 | **Render worker** | Draws plan, 3D, section and sheet panes from buffers produced by CT-2 | WebGL2 behind our renderer interface; WebGPU only at a measured need | GPU buffers | Now |
| CT-4 | **Sync worker** | The link to the server for one project: sends commands, receives ordered change sets, **keeps each acknowledged command until the server's durable watermark passes it** | TypeScript worker (`web.state`). Today's built link is HTTP; a persistent connection arrives when live co-editing does (B4) or earlier if agent events need streaming. The protocol rules are the same on either | Pending and acknowledged commands (IndexedDB) | Now |
| CT-5 | **Application server: project sessions** | One always-on process. Hosts `core.authority`, the Rust library that orders, version-checks, validates and merges commands. One in-memory session and one lock per open project. Agent and option branches live in the same process as the base model, as overlays. Also hosts `agents.runtime`, `server.gateway` (the model gateway), `server.projects` (the command store), `server.audit` and `server.reports` | Python 3.14, FastAPI (`server.app`); the Rust core through `core.api` (PyO3 0.30.1), **with the GIL released around every core call** and core calls off the event loop | The open projects in memory; writes the log tables | Now. **One instance**, locally and at go-live |
| CT-6 | **Application server: stateless API** | Accounts, project lists, file uploads, billing, share pages: requests that need no open project in memory. Modules `server.accounts`, `server.files`, `server.billing`, `server.share` | The same Python code. Locally it is the same process as CT-5. At go-live it may run on Cloud Run (D-037) | None | Now (inside CT-5); separate at go-live |
| CT-7 | **Approvals component** (`server.approvals`) | The only signer of approvals. Renders the proposal a person is asked to approve, **from the sealed object itself**; checks the role; verifies a passkey assertion for heavy approvals; signs; writes the record; starts the follow-on workflow. Owns passkey registration and recovery | Now: a module inside CT-5 with **its own key file**. At go-live with offices: **its own process, its own origin and a Cloud KMS key** | `approval` and `decision` records; the passkey credential store | Now as a module; own process at go-live |
| CT-8 | **Sandboxed parser** | Parses one uploaded file (IFC, PDF, DXF, DWG if a route exists, image, spreadsheet) and returns typed data only | A separate short-lived process per file: no network, no credentials, a read-only file system, memory and time limits | None | From the first server-side import |
| CT-9 | **Export worker** | Runs the headless core on a sealed revision to produce exports, replays and fingerprints | A process pool calling `core.api` (command-line binding); the archived engine also as a WebAssembly build (section 6.4) | Export records; files in CT-11 | B0.8 for the feasibility report; grows with B1 and B2 |
| CT-10 | **PostgreSQL 18** | The system of record: accounts, the command log, change sets, projections, approvals, the text side table, the agent journal. **DBOS keeps its workflow records in its own database on the same instance** | PostgreSQL 18 (D-067). One instance. `tsvector` full-text search. No second cluster | Everything relational | Now (local); Cloud SQL with high availability at go-live |
| CT-11 | **File storage** | Files stored by content hash: snapshot segments, uploads, exports, renders, pinned bundles, archived engine builds | A folder behind our storage interface now; Cloud Storage at go-live (D-037) | Files | Now (folder); Cloud Storage at go-live |
| CT-12 | **Tool server for outside AI clients** (`agents.tool_server`) | Exposes the agent tool layer, read and propose only, to an assistant the person connects | Off. Built only when an outside user asks | None | At trigger |

Three notes on the choices.

- **Why the authority is a library and not a service.** The fault it answers is small and measured: core calls run on the server's event loop today, so one slow call stalls every user (audit finding, measured in the repository). Moving core calls to worker threads with the GIL released fixes that, and it is a cheap fix scheduled in B0.13. A second server stack in Rust would overturn D-003 ("Python runs the server and calls the core") with nothing measured to justify it. So ordering, version checking, validation and merge go into a pure Rust library with no input or output, `core.authority`, and the Python server hosts it. D-003 stands. Corrected on verification: this needs **one always-on instance**; it does not fit a server that scales to zero or to many copies. The trigger for a separate Rust service is in section 21.8. This is raised to the owner (O-3).
- **Why branches share the process.** A branch is the shared base model plus one overlay map of what the branch changed. A fault in one branch's work is caught at the task boundary and loses only that overlay, which is rebuilt from the branch's stored commands. A separate process per branch returns only on a measured memory or isolation problem.
- **Why the approvals component is a module now.** On the owner's one machine a separate process under its own user separates nothing. What matters from day one is the code path: the authority verifies a signature it has no key to produce, and the component that signs renders the proposal itself. The separate process, origin and KMS key arrive at go-live with offices (section 19.2).

**Removed from the Opus edition**, each with its finding:

| Removed | Finding | Where it went |
| --- | --- | --- |
| Sync gateway and project authority as Rust services | F-018 | A Rust library inside CT-5; service at trigger |
| Branch workers, one process per agent task | F-020 | Overlays inside CT-5 |
| Node leases, project assignment, fencing tokens | F-019 | The log key is the fence, on three conditions (section 6.3) |
| Separate approvals service from day one | F-063 | CT-7: a module now; own process at go-live |
| Second PostgreSQL "work" cluster | F-021, F-072 | One instance; DBOS in its own database |
| Cedar and OpenFGA policy engines | F-035 | One evaluator over one role × action × resource-class table |
| Self-hosted telemetry stack (five to six systems) | F-030 | OpenTelemetry instrumentation now; managed telemetry at go-live |
| Memory module with vectors and a knowledge graph | F-090 | Full-text search first; the rest at trigger |
| Rule-pack registry as a container | F-133 | `data.rule_sheets` and `core.rules`; section 9 |
| Three job mechanisms side by side | F-072 | One: DBOS. The leased job queue (`server.jobs`) is retired when DBOS lands in B0.7 |

### 4.2 Connection list

Each row: from → to; how; what flows; what happens on failure. Rows are cited as "connection N of section 4.2".

| # | Connection |
| --- | --- |
| 1 | CT-1 → CT-2 : worker message : commands, typed queries, subscriptions : if the worker crashes, it is restarted from the local cache and the pending queue; the screen shows "reloading model" |
| 2 | CT-2 → CT-3 : transferable buffers : per-element buffers, linework, labels, counters : if the render worker crashes, it restarts and asks CT-2 for the full set |
| 3 | CT-1 → CT-3 : canvas hand-over; camera, selection, section box : if the graphics context is lost, it is rebuilt from CT-2 (QA-22) |
| 4 | CT-2 ↔ CT-4 : message channel : outgoing commands with client ID, parameter hash and base position; incoming ordered change sets, acknowledgements, rejections, the watermark, epoch changes : offline → commands queue locally; the screen shows "offline, n pending" |
| 5 | CT-4 ↔ CT-5 : HTTPS (a persistent connection later) : **the engine-version handshake first**, then command frames, change sets, acknowledgements, the durable watermark : disconnect → retry with backoff, then resume from the last acknowledged position; version outside the server's range → the browser reloads |
| 6 | CT-5 → `core.authority` (in-process, through `core.api`) : function call on a worker thread, GIL released, under the project's lock : decode, derive read and write sets, version check, validate, apply : failure → structured rejection; the in-memory session is rolled back |
| 7 | CT-5 → CT-10 : SQL, **one transaction per command** : command, change set, undo entry, projections and any approval record together; the insert asserts its predecessor : commit failure → the command is rejected "retry later" and the session rolled back; an unexpected predecessor → the session is dropped and reloaded from the log |
| 8 | CT-5 → CT-11 : storage API, after commit : snapshot segments and other derived files : failure → retried; a missing snapshot only lengthens replay |
| 9 | CT-1 → CT-6 : HTTPS JSON : accounts, projects, files, reports, billing : errors → safe requests retried; others carry an idempotency key |
| 10 | CT-6 → CT-10 : pooled SQL with the tenant set per transaction : accounts and metadata : missing tenant context → zero rows |
| 11 | CT-6 → CT-11 : storage API : uploads written file-first, the reference committed after : orphan files are harmless and are collected later |
| 12 | CT-6 → CT-8 : starts one sandboxed process per uploaded file : the file in, typed data out : crash, timeout or limit → the file is refused with a reason; nothing is imported |
| 13 | CT-5 (`agents.runtime`) → CT-10 (DBOS database) : SQL : workflow and step records holding IDs only : after a crash the same executor recovers its own pending workflows on restart |
| 14 | CT-5 (`agents.runtime`) → CT-10 (application database) : SQL : the agent journal (run, model call, tool call, approval references) : — |
| 15 | CT-5 (`server.gateway`) → AI model vendors : HTTPS through the model adapter : context and tool schemas out; model output in : rate limit or overload → a durable sleep on the vendor's retry-after, outside the attempt count and the budget; otherwise pause the run with a card |
| 16 | CT-5 (`agents.runtime` tools) → `core.authority` : in-process, with the run's branch token : propose-only commands on the run's branch : refusal → returned to the model as a structured tool error and written to the branch log |
| 17 | CT-1 → CT-7 : HTTPS : Keep, Confirm, Issue, answers to decision points; a passkey assertion for heavy approvals : at go-live this is the approvals origin, not the application's origin |
| 18 | CT-7 → CT-10 : SQL under its own database role : `approval` and `decision` rows, written once : failure → nothing is signed and nothing starts |
| 19 | CT-7 → key : the key file now; Cloud KMS at go-live : sign : key unavailable → the approval waits; nothing is applied unsigned |
| 20 | CT-7 → CT-5 (`agents.runtime`) : starts the follow-on workflow with ID `(approval_id, attempt)` : a reconciler starts it for any approval row with no workflow, and may start attempt n+1 after an error |
| 21 | `core.authority` → the approvals public key : verify on apply : unknown key → fetch once, else refuse and raise a security event |
| 22 | CT-5 → CT-9 : starts an export on a sealed revision : files to CT-11, the record to CT-10 : failure → the export is marked failed with a reason; a retry is safe |
| 23 | CT-1 (share page) → CT-6 : HTTPS : server-rendered, filtered pages for a share link : the viewer never receives a copy of the model |
| 24 | CT-5, CT-6, CT-7 → managed logs, metrics and traces : OTLP : IDs, counts and codes only : dropped under pressure; never blocks product paths. Locally: journal tables, the run viewer and log files |
| 25 | CT-6 → identity provider : OIDC : sign-in : provider down → existing sessions continue |
| 26 | CT-10 → backup : managed daily backups and point-in-time restore (go-live); a nightly encrypted backup to a second disk (local) : a backup counts only after a real restore (INV-19) |
| 27 | CT-1 → map tile servers : HTTPS : tiles for a bounding box : offline → cached or blank map |
| 28 | CT-6 → payment provider, email : HTTPS : invoices; notification text with links : failure → grace period; the in-app inbox is the record |
| 29 | Outside AI client → CT-12 → `agents.runtime` tool layer : off until its trigger : read and propose only; it has no path to CT-7 |

**What this diagram claims:** the first form is four browser parts, one server process, one database and one file store; the approvals component is the only signer; every later service is drawn dashed with its trigger.

```
DIAGRAM: containers
Layout: three bands top to bottom: BROWSER, SERVER, DATA; external systems on the right edge. In the SERVER band one large box "Application server (one always-on process)" holds CT-5, CT-6 and CT-7 as inner boxes; CT-7 has a dashed outline labelled "own process, origin and KMS key at go-live". CT-12 is dashed, labelled "off until an outside user asks".
NODES
  CT-1  Web application (web.* modules; UI state only)              group: Browser
  CT-2  Core worker (Rust to WebAssembly; the browser's source of truth) group: Browser
  CT-3  Render worker (WebGL2 behind the renderer interface)        group: Browser
  CT-4  Sync worker (pending queue; acknowledged commands kept until the watermark) group: Browser
  CT-5  Application server: project sessions (hosts core.authority, agents.runtime, server.gateway) group: Server
  core.authority (Rust library, no input or output; one session and one lock per open project; branches as overlays) group: Server (inside CT-5)
  CT-6  Application server: stateless API (accounts, files, billing, share pages) group: Server
  CT-7  Approvals component (only signer; renders the sealed proposal; own key) group: Server / Trust box
  CT-8  Sandboxed parser (one short-lived process per uploaded file) group: Server
  CT-9  Export worker (headless core on sealed revisions)           group: Server
  CT-12 Tool server for outside AI clients (off until asked for)    group: Server (dashed)
  CT-10 PostgreSQL 18 (application database + DBOS database, one instance) group: Data
  CT-11 File storage (content-addressed; folder now, Cloud Storage at go-live) group: Data
  Key (file now; Cloud KMS at go-live)                              group: Trust boundary
  X1  AI model vendors                                              group: External
  X2  Identity provider (Google Identity Platform)                  group: External
  X3  Map tiles and context                                         group: External
  X4  Payment provider; email                                       group: External
  X5  Managed logs, metrics and traces (go-live)                    group: External
  X6  Backup (managed at go-live; second disk locally)              group: External
  X7  Outside AI client                                             group: External
EDGES
  CT-1 -> CT-2 : "1 commands, queries, subscriptions"
  CT-2 -> CT-3 : "2 buffers, labels, counters"
  CT-1 -> CT-3 : "3 canvas, camera, section box"
  CT-2 <-> CT-4 : "4 commands / ordered change sets / watermark / epoch"
  CT-4 <-> CT-5 : "5 version handshake, commands, change sets, watermark" ; failure: offline queue, then resume
  CT-5 -> core.authority : "6 in-process call, GIL released, under the project lock"
  CT-5 -> CT-10 : "7 command + change set + projections + approval record in one transaction; predecessor asserted" ; failure: reject retry-later; reload session
  CT-5 -> CT-11 : "8 snapshot segments, after commit"
  CT-1 -> CT-6 : "9 REST"
  CT-6 -> CT-10 : "10 SQL with tenant set per transaction"
  CT-6 -> CT-11 : "11 uploads, file first"
  CT-6 -> CT-8 : "12 one sandboxed process per uploaded file; typed data back" ; failure: file refused
  CT-5 -> CT-10 : "13 DBOS records (IDs only) ; 14 agent journal"
  CT-5 -> X1 : "15 model calls through the adapter" ; failure: durable sleep on retry-after; else pause with a card
  CT-5 -> core.authority : "16 propose-only tool commands on the run's branch"
  CT-1 -> CT-7 : "17 Keep, Confirm, Issue; passkey assertion for heavy approvals"
  CT-7 -> CT-10 : "18 approval and decision rows (own role)"
  CT-7 -> Key : "19 sign" ; failure: approval waits; nothing applies unsigned
  CT-7 -> CT-5 : "20 start follow-on workflow (approval_id, attempt)"
  core.authority -> CT-7 : "21 public key only (verify; cannot sign)"
  CT-5 -> CT-9 : "22 export on a sealed revision"
  CT-9 -> CT-11 : "22 export files"
  CT-1 -> CT-6 : "23 share pages (server-rendered)"
  CT-5, CT-6, CT-7 -> X5 : "24 OTLP, IDs and counts only (dashed)"
  CT-6 -> X2 : "25 sign-in"
  CT-10 -> X6 : "26 backups; counted only after a real restore"
  CT-1 -> X3 : "27 tiles"
  CT-6 -> X4 : "28 billing, notifications"
  X7 -> CT-12 : "29 read and propose only; no path to CT-7 (dashed, off)"
  CT-12 -> CT-5 : "29 agent tool layer (dashed, off)"
```

## 5. C4 L3 components

"C4 level 3" opens each container and names the parts inside. Component names are the dotted module ids of plan 14, the only naming scheme (F-176). A new module gets a contract card before any work on it starts, and one branch and one pull request per module stays the rule (D-066). All of this section is a proposal unless labelled.

Changed from the Opus edition (F-176): every `arc-*` crate name is replaced by its plan-14 id. The Opus edition named 31 crates of its own; plan 14's ids are enforced today by `just modules`, and two naming schemes with no map between them would let two builders build two systems.

Changed from the Opus edition (F-171): there is no programme to split the model into 29 crates. The model core is rebuilt once and first, beside the old one, in work package B0.14, and a crate boundary is made only where that rebuild needs one (section 24).

### 5.1 (a) The Rust core

| Module (plan-14 id) | Job | Replaces (Opus name) | Arrives |
| --- | --- | --- | --- |
| `core.units` | Units, typed quantities, parsing and display of every value | `arc-units` | Built (B0.11) |
| `core.geometry` | 2D polygons with holes and arcs: offsets, unions, areas, triangulation. Holds **the one tolerance module; the length tolerance stays 1e-6 m** | `arc-geom2d`, `arc-tolerance` | Built (B0.2) |
| `core.spatial` | Spatial index and nearest-point lookup | `arc-spatial` | Built (B0.2) |
| `core.tessellate` | Display meshes and linework per element, cached by element version | `arc-tessellate` | Built (B0.2) |
| `core.model` | The project model, typed ids, commands with versioned schemas, the log of commands and change sets, change-set replay, validated undo, branches as overlays, state and result fingerprints, `TextRef` for all free text | `arc-ids`, `arc-model`, `arc-commands`, `arc-log` | **Rebuilt once in B0.14** |
| `core.catalogue` | The catalogue as data, pinned per project by hash | `arc-catalogue` | Built (B0.11); pinning in B0.14 |
| `core.graph` | The design graph: stored edges (intent) and derived edges (facts), with queries. **Holds the memo tables** for derived values | `arc-graph`, `arc-incr` | First slice in B0.14. **Contract card needed** |
| `core.authority` | Ordering, version check, validation, merge and apply-time verification for one project, as a pure library with no input or output. Verifies approval signatures; cannot sign | `authority.*`, `branch.worker`, `gateway.ws` | B0.14. **Contract card needed** |
| `core.lod` | Reports **information completeness** against Arcazar's own checklists per deliverable. LOD is a label a named person assigns at a gate | `arc-lod` | Built (B0.11) |
| `core.planning` | Programme, adjacency score, grid, layout checks, area statements | `arc-planning` | Built (B0.12) |
| `core.rules` | The rule sheet layer and the format-2 pack evaluator, with traces and result fingerprints (section 9) | `arc-rules` | B0.6 |
| `core.site` | Plot, edges and their roles, road widths, sun and shadow | `arc-site` | B1 |
| `core.layout` | Layout generators and the judge of solver candidates. The solver adapter itself runs on the server (O-13) | `arc-solver-port` | B1 |
| `core.cost` | Cost from quantities and rates: area-rate estimates first, then the cost plan | part of `arc-quantities` | B1, grows in B5 |
| `core.drawings` | Views, projection, hidden lines, annotation bound to ids, sheets, schedules, text shaping; vector output only | `arc-views`, `arc-drawings`, `arc-text` | B0.8 in part, grows in B2 |
| `core.topology`, `core.compositions` | Walls joined into a graph; the composition schema that sizes and measures components | (plan 14 ids, kept) | B2 |
| `core.quantities` | Take-off by measurement rule (IS 1200 packs) | `arc-quantities` | B2 |
| `core.interop` | DXF in and out (built); IFC and BCF later | `arc-interop` | Built (B0.5), grows in B2 and B3 |
| `core.solids` | 3D solids: **our own sweep-and-clip kernel** on the 2D libraries; a mesh-boolean fallback behind the same geometry interface | `arc-geom3d`, `arc-geom-port` | B2 (kernel), B3 |
| `core.structure` | Pre-sizing as proposals an engineer accepts; later the reinforcement part for the BBS draft (proposal, last group of B5) | `arc-presize`, `arc-fab` | B2a (pre-size), B4, B5 |
| `core.clash` | Clash detection, with stable clash identity | `arc-clash` | B4 |
| `core.services` | Services runs and routing | `arc-route` | B5 (D-041: services last) |
| `core.api` | The one interface the server and the browser call: typed commands and queries, the change feed, counters, "show the working". Its three bindings: Python (PyO3), browser (WebAssembly), command line | `arc-api`, `arc-wasm`, `arc-py`, `arc-cli` | Built (B0.3); rebuilt with `core.model` in B0.14 |

**Four decisions inside the core, each changed from the Opus edition.**

1. **Incremental computation: memo tables first** (F-025). Derived values are kept in memo tables keyed by element version, with per-level aggregates, inside `core.graph`. This is measured against QA-01 at 50,000 elements. Only if that measurement fails does a `salsa`-based engine become a module of its own (its licence is to be read then; U-32). Changed from the Opus edition (F-025): "own engine with salsa semantics; salsa only inside this crate" was two large builds in one line with no fallback, and is deleted.
2. **The 3D kernel: our own sweep and clip, with a fallback** (F-024). The primary kernel for LOD 300 is ours: a 2D profile built with the existing 2D libraries, swept, then clipped by planes, with stairs and roofs generated procedurally. Four cases need a true mesh boolean: non-convex roofs, wall-to-roof trims, openings in curved or sloped walls, and skewed junctions. For those a fallback sits behind the same geometry interface. The candidate is `manifold-rust`, a pure-Rust port of the Manifold library (Apache-2.0; version 0.19.8 on 9 December 2026; young, one maintainer; measured at its registry page). It enters only after a spike whose acceptance check is **identical fingerprints native and in WebAssembly** (U-06); until then fallback meshes stay out of fingerprints. The official Manifold library is C++ and is not linked into the fingerprinted core. Truck (a Rust B-rep kernel) has status "watched"; it is not needed at LOD 300. Changed from the Opus edition (F-024): "Manifold, built single-threaded with `libm` maths" in the core, and "Truck later for B-rep", are removed. Corrected on verification. **This changes plan 12 B3 and plan 14's `core.solids`**, which say "over a proven solid-modelling library". It also touches D-002 ("generic geometry comes from proven libraries"): the kernel is building-specific code on proven 2D libraries, and the change is named here for the owner's table (O-21).
3. **Tolerance stays 1e-6 m** (F-044). The Opus edition wrote 0.1 mm with no reason given and no count of the tests affected.
4. **Determinism is tested wider** (F-026). The lint list of things the core may not use gains float methods whose results differ by platform, and `usize` inside hashes. The nightly run adds native ARM and Firefox. The `libm` version is recorded in `engine_calc_version`, so a change of maths library shows as an engine change.

**Libraries the core and its neighbours use.** One row per library, saying what it reads and writes. Each change against plan 11's library register is named. Every licence is re-read on the day the library enters `docs/libraries.md`; that register is the gate.

| Library | Reads | Writes | Status | Licence | Change against plan 11 |
| --- | --- | --- | --- | --- | --- |
| i_overlay, cavalier_contours, earcut, rstar, `libm` | Polygons, outlines | Booleans, offsets, triangles, index | In use now, each inside one module | MIT or Apache-2.0 (as recorded in `docs/libraries.md`) | None |
| Clipper2 | Polygons | An independent cross-check of polygon results | In use now, test-time (plan B0.2) | BSL-1.0 | **None: the cross-check stays.** The Opus edition dropped it without record |
| `manifold-rust` | Meshes | Mesh booleans for the four fallback cases | Candidate, spike first | Apache-2.0 | New; named above |
| `parry3d` | Meshes | Clash queries | Candidate, B4 | Apache-2.0 | New; read before use |
| Own DXF reader and writer | DXF | DXF | In use now; fuzzed; the reader runs in the sandbox for uploads | Own code | None |
| DWG | — | — | **No library chosen.** The route is decided at B2 entry by the portal spike. LibreDWG is GPL-3.0 (forbidden); `acadrust` is MPL-2.0 and a candidate only after its provenance is read | — | No document claims DWG before the decision |
| web-ifc | IFC files, in the browser | Geometry and properties for import | B3 | MPL-2.0, unmodified and isolated | Role named: browser import only |
| IfcOpenShell | IFC files, on the server | A validation report only | B3 | LGPL, unmodified, server only | **Changed: validation only**, not reading or writing models |
| Own Rust IFC writer | The design graph | IFC 4 files | B3 | Own code | **New: a change to plan 11's register** |
| OR-Tools CP-SAT | A layout problem | Candidate layouts for the core to judge | Pending the owner (O-13); server-side | Apache-2.0 | An exception to D-003, raised |
| PyO3 0.30.1 | — | The Python binding | In use now | MIT or Apache-2.0 | None. The name of the call that releases the GIL in this version is to be confirmed (U-13) |
| Three.js, behind our renderer interface | Buffers | WebGL2 drawing | In use now | MIT | None |
| krilla, harfrust | — | PDF output; text shaping | Candidates | Unverified (U-33) | Read before any use |

**Core connection list.** Rows are cited as "connection N of section 5.1".

| # | Connection |
| --- | --- |
| 1 | `core.api` → `core.model` : a decoded, typed command with its version, upgraded to current : a decode error returns "bad command" with the path |
| 2 | `core.model` (commands) → `core.model` (state) : derives the read set and write set on the server side; validates : a breach returns a structured failure with severity, rule, elements and possible fixes |
| 3 | `core.model` → its log : a change set with deltas, inverses, element versions and deterministic new ids : — |
| 4 | `core.model` → `core.graph` : invalidates the memo entries of touched elements : — |
| 5 | `core.model` → itself : updates the state fingerprint in time proportional to the change : — |
| 6 | `core.graph` → the domain modules (`core.planning`, `core.rules`, `core.quantities`, `core.lod`, `core.clash`, `core.tessellate`, `core.drawings`) : recomputes on demand, stopping early where an input did not change : a failing query yields an error value for that query only |
| 7 | `core.rules` → `core.graph` : facts by reference (areas, heights, adjacency, reachability) : a missing fact returns "not computable" with the reason |
| 8 | Pinned rule sheets, packs and catalogue → `core.rules`, `core.catalogue` : bytes by hash, checked on open : a mismatch refuses the load; the project is read-only for rules |
| 9 | `core.structure`, `core.lod`, `core.services` → `core.model` : derived elements arrive as **proposed commands** on a branch, never as silent writes : — |
| 10 | `core.layout` → `core.planning` : solver candidates in; accepted or rejected with reasons out : rejected candidates never become commands |
| 11 | `core.model` → `core.api` : the change event (epoch, sequence, changed ids, state fingerprint) : — |
| 12 | `core.rules`, `core.quantities`, `core.cost` → `core.api` : results with a result fingerprint and a working trace : — |
| 13 | `core.authority` → `core.model` : order, version-check, validate, apply; merge and apply by re-execution : a refusal is a structured error |
| 14 | `core.authority` → approvals public key : verifies the signature, the seal hash and the role on every apply : invalid → refuse and report a security event |
| 15 | `core.model` ↔ storage (implemented by the host) : snapshot segments with a format version : a format newer than the engine can read is refused with a clear message |
| 16 | `core.drawings` → `core.interop` : vector primitives to PDF, SVG and DXF : — |
| 17 | `core.solids` → geometry interface → own kernel, or the fallback for the four cases : a failed fallback marks the element "geometry not resolved" and never guesses |

**What this diagram claims:** every core module is a plan-14 id; the model and its log are one module rebuilt once; the authority is a library that can verify an approval and cannot produce one.

```
DIAGRAM: core components
Layout: layered top to bottom: bindings; API boundary; authority; model and history; computation; domain modules (two rows: design, production); geometry; foundations. Pinned inputs on the right side. Modules not yet built have a dashed outline with their phase.
NODES
  core.api bindings: Python (PyO3), browser (WebAssembly), command line   group: Bindings
  core.api (typed commands and queries, change feed, counters, working traces) group: API boundary
  core.authority (order, version check, validate, merge, verify approvals; no input or output; B0.14) group: Authority
  core.model (typed ids, versioned commands, log, change-set replay, validated undo, overlays, fingerprints, TextRef; rebuilt in B0.14) group: Model and history
  core.catalogue (data pinned by hash)              group: Model and history
  core.graph (stored and derived edges; memo tables; first slice B0.14) group: Computation
  core.planning (programme, adjacency, grid, areas) group: Design modules
  core.rules (rule sheet layer, format-2 packs, traces; B0.6) group: Design modules
  core.site (plot, edge roles, sun; B1)             group: Design modules
  core.layout (generators; judge of solver candidates; B1) group: Design modules
  core.structure (pre-size proposals, B2a; reinforcement part, last in B5) group: Design modules
  core.lod (information completeness)               group: Production modules
  core.quantities (take-off by measurement rule; B2) group: Production modules
  core.cost (estimates B1; cost plan B5)            group: Production modules
  core.drawings (views, sheets, text; vector only)  group: Production modules
  core.interop (DXF now; IFC and BCF, B3)           group: Production modules
  core.clash (B4)                                   group: Production modules
  core.services (B5, last)                          group: Production modules
  core.tessellate (display buffers)                 group: Production modules
  core.topology, core.compositions (B2)             group: Production modules
  core.solids (own sweep-and-clip kernel; mesh-boolean fallback behind the interface; B2, B3) group: Geometry
  core.geometry (2D libraries; the one tolerance module, 1e-6 m) group: Geometry
  core.spatial (index)                              group: Geometry
  core.units                                        group: Foundations
  [input] Pinned catalogue, rule sheets, packs, fonts (by hash) group: Inputs (side)
  [input] Approvals public key                      group: Inputs (side)
  [input] Storage (host): snapshot segments         group: Inputs (side)
EDGES
  core.api bindings -> core.api
  core.api -> core.model : "1 decoded typed command"
  core.model -> core.model : "2 derive sets, validate ; 3 change set ; 5 fingerprint update"
  core.model -> core.graph : "4 invalidate memo entries"
  core.graph -> core.planning, core.rules, core.quantities, core.lod, core.clash, core.tessellate, core.drawings : "6 recompute on demand"
  core.rules -> core.graph : "7 facts by reference"
  Pinned catalogue, rule sheets, packs, fonts -> core.rules, core.catalogue, core.drawings : "8 bytes by hash" ; failure: load refused; rules read-only
  core.structure, core.lod, core.services -> core.model : "9 proposed commands on a branch (dashed)"
  core.layout -> core.planning : "10 candidates judged"
  core.model -> core.api : "11 change event"
  core.rules, core.quantities, core.cost -> core.api : "12 results + result fingerprint + working"
  core.authority -> core.model : "13 order, check, apply, merge by re-execution"
  Approvals public key -> core.authority : "14 verify only" ; failure: refuse; security event
  core.model <-> Storage (host) : "15 snapshot segments"
  core.drawings -> core.interop : "16 vector primitives"
  core.solids -> core.geometry : "17 profiles; sweep and clip; fallback for four cases" ; failure: element marked not resolved
  core.site -> core.graph : "site and plot facts"
  all modules -> core.units, core.geometry, core.spatial : "foundations"
```

### 5.2 (b) The server and the web application

The server is Python (D-003 stands). Packages are layered so that a lint can enforce routes → services → interfaces → adapters.

| Module (plan-14 id) | Job | Replaces (Opus name) | Arrives |
| --- | --- | --- | --- |
| `server.app` | The server's frame: settings, database connection, start-up, **the bridge to the core, with core calls on worker threads and the GIL released**, the per-project session and lock, the engine-version handshake | gateway and authority host | Built (B0.4); core calls off the event loop in B0.13 |
| `server.accounts` | Sign-in, accounts, project isolation, tokens for agents and share links (never approvals). Holds the **text side table and the erasure work** (proposal) | `api.auth`, `api.pii` | Built (B0.4); text and erasure with B0.14 |
| `server.projects` | Projects, the command store: writes command, change set, projections and approval reference in one transaction with the predecessor asserted | `authority.persist` | Built (B0.4); rebuilt with B0.14 |
| `server.files` | Uploads (file first, then the reference), exports, snapshots. Starts the **sandboxed parser** for every uploaded file | `api.files`, PIA `server.intake` | Built (B0.4); sandbox from the first server-side import |
| `server.jobs` | The leased job queue and workers | `jobs/` | Built (B0.4). **Retired when DBOS lands in `agents.runtime` (B0.7)**, kept only as the host of the solver adapter if the owner approves O-13 |
| `server.register`, `server.library` | The elements table; the office and project layers of the catalogue | — | Built (B0.11) |
| `server.research` | Research that fills a rule sheet; official sources only for values that can reach a submission (section 9) | — | B0.6 |
| `server.gateway` | The AI model gateway: the model adapter, provider limits as a token bucket that honours retry-after, budget and usage records | `agents.model_adapter`, `agents.budget` (usage part) | B0.6, grows in B0.7 |
| `server.reports` | The feasibility report, then the full project report | `api.reports` | B0.8 |
| `server.audit` | **The self-audit with "Fix and report"** (D-011, plan 08 §8.6), issues and repair. Self-audit checks are product features, not fitness functions | — | B0.9. Restored from plan 08 (F-173) |
| `server.context` | Site context fetched and stored; later, memory beyond full-text search (proposal) | `memory` | B1; memory at trigger |
| `server.approvals` | The approvals component of section 4 (CT-7). **Same id as plan 14, with a wider job**: plan 14 gives it "gates: provisional and approved status, and who approved what" from B2; here it is also the only signer, from the first agent. The change is named | C18, `approvals.*` | B0.7 (with the first agent gate); own process at go-live |
| `server.share`, `server.billing`, `server.renders` | Share pages; plans and payment; render jobs | `api.share`, `api.billing`, `renders` | B1 (if O-12), B1, B3 |
| `server.collab` | Teams, roles and live collaboration | `api.members` | B4 |
| `agents.runtime`, `agents.profiles`, `agents.evals`, `agents.tool_server` | Section 5.3 | `agents.*`, `mcp` | B0.7; the tool server at trigger |
| `data.rule_sheets`, `data.catalogue`, `data.templates`, `data.rates`, `data.library` | Data modules: rule sheets per authority and category, the catalogue, templates, rates, the library shelves | `registry` | As plan 14 |

**Authorisation is one evaluator over one table** (F-035): role × action × resource class, read by `core.authority` for model commands and by the server for everything else. Row-level security in the database is the floor beneath it. Removed from the Opus edition (F-035): Cedar and OpenFGA, which the Opus edition scheduled at three different times. They return only if customer-defined policy is required.

**The web application's modules** are plan 14's, named here because the Opus edition described regions, modes and lenses without naming a module (F-176): `web.shell` (top bar, ribbon, panels, status bar, project browser), `web.design` (design system), `web.state` (working copy, change queue, the link to the server; history is a tab here), `web.map`, `web.plot`, `web.canvas`, `web.view3d`, `web.properties`, `web.elements`, `web.programme`, `web.planning`, `web.rules` (B0.6), `web.chat` (the agent chat card, B0.7), `web.reports` (B0.8), `web.issues` (B0.9), and later `web.plan_editor`, `web.drawings`, `web.quantities`, `web.review` (B2), `web.library`, `web.render_studio` (B3), `web.agent_studio` (B4), `web.services` (B5), `web.mobile` (B6). The approved D-040 workspace is the current layout. Section 18 holds the one layout proposal that goes to the field study.

**Server connection list.** Rows are cited as "connection N of section 5.2".

| # | Connection |
| --- | --- |
| 1 | `web.state` → `server.app` : version handshake, then commands : a version outside the accepted range tells the browser to reload |
| 2 | `server.app` → `server.accounts` : who is this, and may they do this (the one evaluator) : deny → "forbidden" with the reason |
| 3 | `server.app` → `core.authority` : the command, under the project's lock, on a worker thread : a structured rejection goes back to the browser |
| 4 | `server.app` → `server.projects` → PostgreSQL : one transaction; predecessor asserted : failure → session rolled back, "retry later" |
| 5 | `server.projects` → browsers : the change set, then the durable watermark : effects outside the database come after commit, or are safe to repeat |
| 6 | `server.files` → sandboxed parser : one process per file; typed data back : refusal with a reason |
| 7 | `server.files` → file storage : file first, reference after : orphans collected later |
| 8 | `agents.runtime` → `core.authority` : propose-only commands on the run's branch; seal; checks : refusals written to the branch log |
| 9 | `agents.runtime` → `server.gateway` → model vendors : model calls, each checked against the run's cap first : cap reached → pause with a card |
| 10 | `agents.runtime` → `server.accounts` : renew the run's token before each step : refused renewal stops the run |
| 11 | `server.approvals` → sealed branch (read) : renders the proposal from the sealed object; checks the hash : mismatch → no card |
| 12 | `server.approvals` → key, then PostgreSQL : sign; write the record : failure → nothing signed |
| 13 | `server.approvals` → `agents.runtime` : start follow-on workflow `(approval_id, attempt)` : the reconciler restarts a lost start |
| 14 | `core.authority` → approvals public key : verify on apply : invalid → refuse; security event |
| 15 | `server.audit` → `core.api` : re-computes and compares; offers "Fix and report" : a repair is a logged, undoable command |
| 16 | `server.reports` → export worker → `core.api` : the report from result references on a sealed revision : failure → marked failed; retry is safe |
| 17 | `server.accounts` → the text side table and the erasure list : erase every version of a person's text; record the erasure outside the backups : section 6.8 |
| 18 | all modules → logs : IDs, counts and codes only : — |

**What this diagram claims:** the server is one Python process whose only writer to a project is the hosted Rust library, and whose only signer is the approvals component.

```
DIAGRAM: server components
Layout: left column the browser link; centre the Python server as one box with inner module boxes; inside it a highlighted box for the hosted Rust library; right a dashed trust box with the approvals component and its key; bottom the data stores; far right external systems. Modules not yet built are dashed with their work package.
NODES
  web.state (browser: change queue, link to the server)        group: Browser
  server.app (frame, core bridge on worker threads, session and lock per project, version handshake) group: Python server
  core.authority (hosted Rust library: order, check, validate, merge, verify) group: Python server / Hosted core
  core.api (the core, in-process)                              group: Python server / Hosted core
  server.accounts (sign-in, isolation, tokens, one evaluator, text side table, erasure) group: Python server
  server.projects (command store: one transaction, predecessor asserted) group: Python server
  server.files (uploads file-first; starts the sandboxed parser) group: Python server
  server.jobs (leased queue; retired when DBOS lands)          group: Python server
  server.gateway (model adapter, provider limits, usage)       group: Python server
  server.research (B0.6)                                       group: Python server
  server.reports (B0.8)                                        group: Python server
  server.audit (self-audit, Fix and report; B0.9)              group: Python server
  agents.runtime (B0.7; see the agent runtime diagram)         group: Python server
  server.context, server.share, server.billing, server.renders, server.collab (later phases) group: Python server
  server.approvals (only signer; renders the sealed proposal; passkeys) group: Trust box
  Key (file now; Cloud KMS at go-live)                         group: Trust box
  Sandboxed parser (one process per file)                      group: Separate processes
  Export worker (headless core)                                group: Separate processes
  PostgreSQL 18 (application database; DBOS database)          group: Data
  File storage                                                 group: Data
  AI model vendors                                             group: External
EDGES
  web.state -> server.app : "1 version handshake, commands"
  server.app -> server.accounts : "2 identity and permission"
  server.app -> core.authority : "3 command under the project lock"
  core.authority -> core.api : "validate and apply"
  server.app -> server.projects : "4 persist"
  server.projects -> PostgreSQL 18 : "4 one transaction, predecessor asserted" ; failure: roll back session; retry later
  server.projects -> web.state : "5 change set, then watermark (after commit)"
  server.files -> Sandboxed parser : "6 one file in, typed data out" ; failure: file refused
  server.files -> File storage : "7 file first, reference after"
  agents.runtime -> core.authority : "8 propose-only commands, seal, checks"
  agents.runtime -> server.gateway : "9 model calls within the cap"
  server.gateway -> AI model vendors : "9 through the adapter" ; failure: durable sleep on retry-after; else pause
  agents.runtime -> server.accounts : "10 renew token per step"
  server.approvals -> core.authority : "11 read the sealed branch to render and hash"
  server.approvals -> Key : "12 sign"
  server.approvals -> PostgreSQL 18 : "12 approval record (own role)"
  server.approvals -> agents.runtime : "13 start follow-on workflow (approval_id, attempt)"
  core.authority -> server.approvals : "14 public key only (verify; cannot sign)"
  server.audit -> core.api : "15 recompute, compare, Fix and report"
  server.reports -> Export worker : "16 report on a sealed revision"
  Export worker -> File storage : "16 files"
  server.accounts -> PostgreSQL 18 : "17 text side table; erasure"
  agents.runtime -> PostgreSQL 18 : "journal; DBOS records (IDs only)"
```

### 5.3 (c) The agent runtime: the first form, then later forms

`agents.runtime` is **one module with named parts**. The Opus edition's sixteen `agents.*` components, and the PIA's `agents.orchestrator` and `core.pipeline`, are withdrawn as separate modules (F-176, F-080).

Changed from the Opus edition (F-080, F-079, F-069): the Opus edition specified the agent system at full scale before one agent had run: a pipeline parent, an orchestrator that fans tasks out to parallel branches and merges them, a planner that writes its own checks and caps, a reservation ledger, grants, memory and an outside tool server. The first form below is one agent doing one task at a time on one branch. Everything else is kept and phased, each with an entry condition. Nothing is cut (DT-04).

**What every form shares.** Agents only propose, on branches. The core's checks decide success. The authority verifies every approval itself and cannot sign. A proposal is sealed before a person looks; apply re-executes on current main and refuses on a statutory difference. Workflows end at human gates. Each stage is ordinary workflow code; the model is called only at marked points, to choose parameters or to explain. Acceptance checks, caps, budgets and model tier come from tables in code and from run controls, never from the model. No agent tool takes a coordinate, a polygon or a shape-defining dimension (INV-09b). Facts that belong to packs, the site or a person are never chosen by a model. The rules check, the quantities take-off and memory retrieval are core functions, not workflows.

**Form 1 (B0, work package B0.7): one agent, one task at a time.**

| Part of `agents.runtime` | Form 1 |
| --- | --- |
| Runtime | One DBOS workflow per run segment. Inside it, Pydantic AI's `agent.run()` with its official DBOS integration (`DBOSDurability`; the deprecated `DBOSAgent` is not used). Tools are DBOS steps that call the core through our interface, each with an idempotency key made from the workflow ID, the run step and the tool-call ID. The Pydantic AI version is pinned; the vendor SDK's own retries are set to 0 |
| DBOS settings | `application_version` pinned explicitly; a stable executor ID, so the server recovers its own pending workflows on restart; a custom JSON serialiser set in the DBOS configuration, with a test that a pickle payload is refused (U-12); `max_recovery_attempts=3`; IDs only in step inputs and outputs; our own clean-up job |
| Stages offered | (1) Explain why this check fails and propose one fix. (2) Programme from a pasted table or spreadsheet: code parses, the model only maps columns. (3) Three massing options for this plot: the model picks solver parameters, the solver and the core do the rest, the person chooses |
| Writes | Propose-only, on one branch, through about 10 tools, with one generic paginated query tool |
| Gate | One gate: seal → proposal card with the core's numbers → approval → the authority verifies, re-executes on main, re-checks, then applies or refuses. Signing is the approvals component with its own key file |
| Multi-step work | A fixed list of steps in order on the same branch, with one proposal approval (Gate B) at the end. No merge |
| Options | Separate option branches, never merged |
| Budget | One cap per run, checked before each model call against a per-profile ceiling. Reaching it **pauses with a card** ("raise the cap?"); it never kills the run or seals the branch |
| Model output handling | Explicit paths: truncated → continue; refused → stop and tell the person; turn cap (about 30 per task) reached → return "failed". Structured output for plans |
| Untrusted input | Conversation and spreadsheets only. PDF and deed intake waits for the quarantined reader in form 2 |
| Journal | Our own tables: run, model call, tool call, approval. The journal is also the replay source. The run row records the profile version set (model ID, prompt hash, tool-schema hash) at the start; every later workflow of the run loads those as data |
| Stop | Cancel the workflow and seal the branch. A run restarts from its last approved gate; the person who started it is told |
| On an update | In-flight runs are cancelled, their branches sealed, and each run is marked "interrupted by an update: restart from the last gate" (section 20.4) |
| Evaluation | 10 to 15 tasks graded by the core; a 10-case safety set; replay from our journal; thresholds written before the first run; a test-only signer that cannot exist in a production build |
| Tiers | T0 Suggest and T1 Propose and wait |
| Profiles | One profile. Further profiles arrive with the stages that need them; each change against plan 08 §8.2's roster is listed in section 8.4 |

B0.7 starts with **a one-week spike of DBOS and Pydantic AI on the owner's machine** that measures crash recovery, update behaviour, cost per run and line count (F-081, F-102). DBOS is the owner's choice (DT-02); the spike checks that it works on his machine (U-20), it does not choose between engines. Changed from the Opus edition (F-081): LangGraph is removed as fallback and as a trial option. The upgrade path, if DBOS is ever outgrown, is Temporal through Pydantic AI's Temporal integration. Changed from the Opus edition (F-079): the estimate "1,500 to 2,500 lines" for a hand-built orchestrator is removed; the size is measured after the first stage.

**Later forms, in the order they return.**

| Form | Arrives | Adds | Entry condition |
| --- | --- | --- | --- |
| 2 | B1 | A pipeline of stages as a code template with a tested `advance()` function; decision points, each owned by one stage (`DP-BRIEF`, `DP-BOUNDARY`, `DP-RULES`, `DP-OPTION`); PDF and deed intake through the quarantined reader; option branches and read-only work in parallel | Form 1 measured on real tasks; `advance()` tested for every combination of target, declared gates and decision order; the injection suite includes hidden-text and typed-field cases |
| 3 | B2 | Stage workflows for elements, documents and submission (space layout is already a sequential B1 stage, WG-05), sequential, with core batch commands; `DP-PRESIZE`; tier T2 as an office allow-list; merge by re-execution for provably disjoint tasks | T2: section 8.1's entry conditions. Merge: a measured gain; a deterministic order key; all contributors shown on a breach; no unchecked partial keep |
| 4 | B3 | Structure and services import workflows; the pack-update workflow | For pack update: a second pack version exists |
| 5 | B4 | Coordination for any two accepted disciplines; delegation grants (tier T3, full automation on request); Agent Studio; six roles | T3: section 8.1's entry conditions, including INV-28b built and tested, and measured T1 and T2 results the owner has seen |
| 6 | B5 | Services authoring and reroute; the fabrication workflow | D-041's order (services last); the four entry conditions of the BBS draft (F-142) |
| At trigger | — | Memory beyond full-text search; the approvals component as its own process, origin and KMS key (go-live with offices); the tool server for outside clients; per-office concurrency limits (the second office); provisional work at decision points | Each trigger in section 21.8 |

**Agent runtime connection list (form 1).** Agent connections are numbered AC-01 onward.

| # | Connection |
| --- | --- |
| AC-01 | `web.chat` → `agents.runtime` (run entry) : start a run; a DBOS workflow with idempotency key = request ID |
| AC-02 | run entry → stage workflow : loads the profile version set recorded on the run row; chooses the stage from a fixed list in code |
| AC-03 | stage workflow → context : exact clause lookup, full-text search over project documents, the run record; all by reference |
| AC-04 | stage workflow → budget check : before each model call, against the run cap and the per-profile ceiling : cap reached → pause with a card (AC-13) |
| AC-05 | stage workflow → `server.gateway` → model : `agent.run()`; the model chooses parameters or explains : truncated → continue; refused → stop and tell the person; turn cap → "failed" |
| AC-06 | model → tool layer : about 10 tools; references and typed intent values in ranges; no coordinates |
| AC-07 | tool (a DBOS step) → `core.authority` : a propose-only command on the run's one branch, with its idempotency key : refusal → a structured tool error, written to the branch log |
| AC-08 | stage workflow → `core.authority` : run the acceptance checks from the fixed table for this stage; checks run when the task completes, not after every turn |
| AC-09 | stage workflow → `core.authority` : seal the branch; the proposal hash covers the branch state, the change list and the check results |
| AC-10 | stage workflow → `server.approvals` : the proposal card request (Gate B); **the workflow ends here** |
| AC-11 | person → `server.approvals` : Keep (or Confirm), Review later or Discard, on a card rendered from the sealed object |
| AC-12 | `server.approvals` → follow-on workflow `(approval_id, attempt)` → `core.authority` : verify signature, seal and role; re-execute on main; re-check; apply or refuse. A repeated apply of an already-applied approval returns "done" |
| AC-13 | person → run controls : pause, redirect, take over, stop, raise the cap : stop cancels the workflow and seals the branch |
| AC-14 | every step → journal : run, model call, tool call, approval reference; DBOS rows hold IDs only |
| AC-15 | `agents.runtime` → `server.accounts` : renew the run's token before each step (F-062) |

**What this diagram claims:** in the first form one agent works on one branch, the workflow ends at one gate, and only a signed approval that the authority verifies can reach the main branch.

```
DIAGRAM: agent runtime
Layout: top: the person and the approvals component (trust box); middle: one stage-workflow box with numbered steps left to right; below it the tool layer and the hosted authority with one branch; right: guards (budget check, run controls) and the model gateway; bottom: journal and DBOS records. A dashed band at the far right lists the later forms with their phases.
NODES
  Person                                              group: People
  server.approvals (renders the sealed proposal; signs) group: Trust box
  web.chat (run entry, run controls)                  group: Browser
  STAGE WORKFLOW (one DBOS workflow per run segment)  group: agents.runtime
    1 Context ; 2 Model chooses parameters (agent.run) ; 3 Tools propose on the branch ; 4 Acceptance checks from the fixed table ; 5 Seal ; 6 Gate B (workflow ends) group: Stage steps
  FOLLOW-ON WORKFLOW (approval_id, attempt): verify, re-execute, re-check, apply or refuse ; record group: agents.runtime
  Budget check (run cap; pauses with a card, never kills) group: Guards
  Run controls (pause, redirect, take over, stop)     group: Guards
  Tool layer (about 10 tools; references and typed intent values; no coordinates) group: Tools
  server.gateway (Pydantic AI behind the model adapter; provider limits) group: Models
  AI model vendors                                    group: External
  core.authority (one run branch; seal; checks; apply) group: Hosted core
  server.accounts (token renewal)                     group: Python server
  Main branch                                         group: Hosted core
  Journal tables (run, model call, tool call, approval) group: Data
  DBOS database (IDs only)                            group: Data
  Later forms (dashed): form 2 pipeline with advance() and decision points, B1 ; form 3 stage workflows, T2, conditional merge, B2 ; form 4 import workflows, B3 ; form 5 coordination, grants (T3), B4 ; form 6 services and fabrication, B5 group: Later forms
EDGES
  web.chat -> STAGE WORKFLOW : "AC-01 start run ; AC-02 stage from a fixed list"
  step 1 -> Journal tables : "AC-03 clause lookup, full-text search, run record"
  step 2 -> Budget check : "AC-04 before each model call" ; failure: cap reached -> pause with a card
  step 2 -> server.gateway : "AC-05 agent.run()"
  server.gateway -> AI model vendors : "model call" ; failure: durable sleep on retry-after; refused -> stop and tell the person
  step 2 -> Tool layer : "AC-06 tool calls"
  Tool layer -> core.authority : "AC-07 propose-only command on the run's branch (idempotent)" ; failure: structured tool error, written to the branch log
  step 4 -> core.authority : "AC-08 acceptance checks"
  step 5 -> core.authority : "AC-09 seal -> proposal hash"
  step 6 -> server.approvals : "AC-10 proposal card request ; workflow ends"
  Person -> server.approvals : "AC-11 Keep / Confirm / Review later / Discard"
  server.approvals -> FOLLOW-ON WORKFLOW : "AC-12 start (approval_id, attempt)" ; failure: reconciler restarts; attempt n+1 after an error
  FOLLOW-ON WORKFLOW -> core.authority : "AC-12 verify signature, seal, role; re-execute on main; re-check"
  core.authority -> Main branch : "apply, or refuse on any statutory difference"
  Person -> Run controls : "AC-13 pause, redirect, take over, stop"
  Run controls -> STAGE WORKFLOW : "cancel the workflow and seal the branch (red, dashed)"
  STAGE WORKFLOW, FOLLOW-ON WORKFLOW -> Journal tables : "AC-14 (dashed)"
  STAGE WORKFLOW, FOLLOW-ON WORKFLOW -> DBOS database : "AC-14 IDs only (dashed)"
  STAGE WORKFLOW -> server.accounts : "AC-15 renew the run's token before each step" ; failure: renewal refused -> the run stops
  STAGE WORKFLOW -> web.chat : "progress events"
```

## 6. Data architecture

This section says how the model, its history and personal data are stored. It is built into the model core once, in work package B0.14, beside the old core. No one uses the application yet and no real project data exists (stated by the owner, 12 December 2026), so the new formats replace the old cleanly: an old-format project is refused with a clear message and test data is regenerated. All of this section is a proposal unless labelled.

Kept from the Opus edition, as the review asked: commands and change sets both stored; fingerprints in two kinds; idempotency with a parameter hash; file-first storage that never overwrites; row-level security forced with no bypass role.

### 6.1 The canonical model

| Concept | Definition in Arcazar | Key fields | Notes |
| --- | --- | --- | --- |
| **Project** | Sealed container for one building commission | `project_id`, `account_id`; pins (catalogue hash, rule-sheet and pack hashes, rate-book edition); units; tolerance; geodetic frame | Pins change only by an approved upgrade command. The catalogue is pinned per project |
| **Branch** | A line of change sets forked from another at a sequence number | `branch_id`, parent, fork position, kind (main, option, agent run, proposal) | Options and agent work are both branches. A branch is the base plus one overlay |
| **Element** | Any modelled thing with a permanent identity | a typed `element_id`, kind, type, level, **status (existing, proposed, demolished)**, `given_by`, properties | Elements created inside a command get deterministic ids, so a replay reproduces them. The IFC identifier is derived from the id |
| **Family → Type → Instance** | A parametric template; a named set of values with a composition of components; a placed element | ids, values, `composition[]` | From the catalogue bundle; instance values override type values |
| **Component** | A layer or part of a composition, measured separately | material, thickness rule | — |
| **Space** | A room or area with a use | outline, level, space type, area type, the programme row it fulfils | Jurisdiction facts come from rule sheets, not from the space type |
| **Level, Grid** | Storey with elevation and height; planning and structural grid | — | — |
| **Programme row** | A brief requirement | space type, count, size, department, source | — |
| **Property** | A value on an element, type or project | a stable `property_id`, value, unit, `given_by` (person, agent run, rule, import), status proposed or confirmed | One property system, generated from the catalogue |
| **Free text** | Any text a person or an import supplies: project names, room names, comments, issue text, programme rows, title-block names | **`TextRef` = text id + version** | The text itself is not in the model (section 6.8) |

**Units and numbers.** Authored lengths are stored as integers in micrometres. Geometry is computed in 64-bit floating point with robust predicates for topology, and values are canonicalised before hashing. The length tolerance is 1e-6 m, today's value, kept (F-044).

**Lessons taken from Revit, with caution.** These are inferences from published Revit behaviour, not tests.

| Revit practice | Lesson adopted | Arcazar equivalent |
| --- | --- | --- |
| Central file, worksets, borrowing | Many people must work at once; file locking loses work | A server-ordered log; no hard lock on a person, ever (INV-25) |
| Element IDs | Stable ids make exchange and audit work | Permanent typed ids from birth |
| Transactions and groups | An edit is one unit; a group is one undo | A command is a transaction; undo is a validated command, across sessions |
| Warnings | Warnings pile up and nobody owns them | Failures are structured, stored with the change set, and counted in the check strip |
| Families and types | Inheritance saves work; bloated families slow models | The catalogue as data, pinned by hash |
| Design options | Options that cannot hold everything are limiting | Options are branches: anything can differ |
| Schedules | Live schedules are trusted | Schedules are live core queries with "show the working" |

### 6.2 The design graph: stored intent against derived facts

**Stored edges** change only through commands. **Derived edges** are computed by `core.graph` and never stored as truth (INV-17). The first slice of the graph is built in B0.14, before the rules that need it (F-174); the table says when each further part arrives.

**Node types**

| Node type | Kind | Arrives |
| --- | --- | --- |
| Project, Site, Plot (with **edges, each with a role, an abutting road with its existing and master-plan widths, and a corner flag**) | stored | B0.14, B0.6 |
| Zone, Block, Level, Space; Grid, GridLine, Bay; ProgrammeRow, Department | stored | B0.14 (built concepts carried over) |
| Element, Component, Type, Family, Material | stored | B0.14 |
| Branch (option, agent run, proposal), Layer, View, Sheet, Revision | stored | B0.14; sheets in B1 and B2 |
| RuleSheetRef, RuleValueRef | stored (a reference to a pinned sheet or pack) | B0.6 |
| Issue, Comment | stored | B0.9, B2 |
| Person, AgentRun, Approval (references to server records) | stored | B0.7 |
| ImportedModel, ReferencedSheet (a consultant's model or sheet, versioned) | stored | B2 (sheets), B3 (models) |
| System, Core, VerticalRun | stored | B5 (services last, D-041) |
| BarSet | stored | Last group of B5 |
| RuleResult, QuantityLine, Score, ClashResult, CompletenessStatus, DriftResult | derived | With their modules |

**Edge types**

| Edge | Kind | From → To | Purpose |
| --- | --- | --- | --- |
| `Contains` | stored | Site → Zone → Block → Level → Space → Element → Component | Hierarchy |
| `OnLevel` | stored | Element or Space → Level | Stacking, schedules |
| `Fulfils`, `InDepartment`, `Requires` | stored | Space → ProgrammeRow; Row → Department; Row ↔ Row | The brief against the design; adjacency |
| `AlignedTo` | stored | Element or Space → GridLine | Grid discipline |
| `HostedBy` | stored | Opening → Wall or Slab | Hosting survives edits |
| `HasType`, `HasMaterial`, `InstanceOf` | stored | Element → Type → Material; instance → typical | Quantities, IFC, typical floors |
| `GovernedBy` | stored | Object or Project → RuleValueRef | Which rule applies; project orders |
| `ProposedBy`, `ApprovedBy`, `AppliedUnder` | stored | Command or change set → AgentRun, Person, Approval | Who proposed, who approved, under which signed record |
| `AnchoredTo` | stored | Comment or Issue → Object | Comments survive edits |
| `Sanctioned` | stored | Project → Revision, with the figures the sanction rests on | Sanction drift (B2a) |
| `AcceptedBy` | stored | Pre-size proposal, imported model → Person, **with the role held** | Engineer acceptance |
| `ReferenceOf`, `SupersededBy` | stored | ImportedModel or ReferencedSheet → discipline and revision | Consultant information, imported and not re-designed |
| `InSystem` | stored | Element → System | Services networks (B5) |
| `ReinforcedBy`, `DetailedBy` | stored | Member → BarSet; Member → detailing rules | The BBS draft (last group of B5) |
| `AdjacentTo`, `ConnectsVia`, `Reaches` | derived | Space ↔ Space; Space → Exit | Adjacency score; circulation; travel distance |
| `Bounds`, `Joins` | derived | Element → Space; Wall ↔ Wall | Finishes; topology |
| `CheckedBy` | derived | Object → RuleResult (outcome, numbers, clause, result fingerprint) | One result set for everyone |
| `DerivedFrom` | derived | Any figure → its inputs, query, revision, engine version, pack hash | "Every number can be traced" |
| `DriftsFrom` | derived | Current revision → sanctioned figure | Revised-sanction decision |
| `Penetrates`, `ClearanceOf`, `ClashesWith` | derived | Services element ↔ Wall, Slab or Beam; Equipment → volume; Element ↔ Element | Derived penetrations and sleeves (LOD 350, B4); coordination |

**Storage.** Stored edges are part of the model, and so of change sets, snapshots and the state fingerprint. Derived facts are not; they belong to result fingerprints (section 6.4). No graph database is used: Neo4j Community is GPL and Kùzu is archived, and the graph lives in the core.

**What this diagram claims:** only commands write stored edges, the core computes every derived edge, and all free text sits outside the log behind a reference.

```
DIAGRAM: data model and design graph
Layout: left half STORED (intent) nodes and edges; right half DERIVED (facts); centre column the command log feeding stored edges; bottom the core computing derived edges; top-right the text side table and the erasure list, outside the log. Colours: stored edges solid blue; derived edges dashed orange; text references dotted grey. Parts that arrive after B0 carry their phase.
NODES
  Project/Site/Plot (plot edges with role, road widths, corner flag) group: Stored nodes / Spatial
  Zone, Block, Level, Space         group: Stored nodes / Spatial
  Grid, GridLine, Bay               group: Stored nodes / Spatial
  ProgrammeRow, Department          group: Stored nodes / Brief
  Element (status: existing, proposed, demolished), Component group: Stored nodes / Building
  Type, Family, Material            group: Stored nodes / Library (pinned catalogue)
  Branch (option/agent run/proposal), Layer, View, Sheet, Revision group: Stored nodes / Organisation
  RuleSheetRef, RuleValueRef        group: Stored nodes / Rules (pinned)
  Issue, Comment                    group: Stored nodes / Review
  Person, AgentRun, Approval        group: Stored nodes / Provenance
  ImportedModel, ReferencedSheet (B2, B3) group: Stored nodes / References
  System, Core, VerticalRun (B5)    group: Stored nodes / Services
  BarSet (last group of B5)         group: Stored nodes / Fabrication
  RuleResult, QuantityLine, Score, ClashResult, CompletenessStatus, DriftResult group: Derived nodes
  Command log (commands + change sets, key: project, branch, epoch, seq) group: Centre / Source of truth
  Core (core.graph with memo tables) group: Bottom / Computation
  Text side table (versioned, erasable)  group: Outside the log (top-right)
  Erasure list (own storage, outside the backups) group: Outside the log (top-right)
EDGES (stored, solid)
  Site -Contains-> Zone -Contains-> Block -Contains-> Level -Contains-> Space -Contains-> Element -Contains-> Component
  Element -OnLevel-> Level ; Space -OnLevel-> Level
  Space -Fulfils-> ProgrammeRow ; ProgrammeRow -InDepartment-> Department
  ProgrammeRow -Requires(adjacent|near|apart|not-from)-> ProgrammeRow
  Element -AlignedTo-> GridLine
  Element(opening) -HostedBy-> Element(wall/slab)
  Element -HasType-> Type -HasMaterial-> Material ; Element -InstanceOf-> Element(typical)
  Project/Object -GovernedBy-> RuleValueRef
  Command -ProposedBy-> AgentRun ; Command -ApprovedBy-> Person ; change set -AppliedUnder-> Approval
  Comment -AnchoredTo-> Element
  ImportedModel -SupersededBy-> ImportedModel ; ImportedModel -ReferenceOf-> discipline ; ReferencedSheet -ReferenceOf-> discipline
  Project -Sanctioned-> Revision
  Pre-size proposal -AcceptedBy-> Person (with role)
  Element -InSystem-> System
  Member -ReinforcedBy-> BarSet ; Member -DetailedBy-> detailing rules
EDGES (derived, dashed)
  Space -AdjacentTo-> Space ; Space -ConnectsVia-> Space ; Space -Reaches-> Exit
  Element -Bounds-> Space ; Wall -Joins-> Wall
  Object -CheckedBy-> RuleResult ; figure -DerivedFrom-> inputs/revision/engine/pack
  Revision -DriftsFrom-> sanctioned figures
  Services element -Penetrates-> Wall/Slab/Beam ; Equipment -ClearanceOf-> volume ; Element -ClashesWith-> Element
REFERENCE EDGES (dotted)
  Any free-text field (project name, room name, comment, title-block field) -TextRef(id, version)-> Text side table
  Erasure list -> Text side table : "replayed after any restore"
FLOW EDGES
  Command log -> stored edges : "only commands write"
  Core -> derived edges : "computed on demand, memoised, never stored as truth"
```

### 6.3 The command log

The log stores **both** intent and facts.

- **Command** (intent): who (a person, or an agent run under a named approval); the idempotency key `client_id` and a `params_hash`; the base position `(epoch, seq)`; command name and version; parameters; engine version.
- **Change set** (facts): `(epoch, seq)`, branch, property-level deltas, created and deleted elements, inverse deltas, failures attached, element versions after, and the state fingerprint after.

**Rules.**

1. **Idempotency with a parameter check.** `(project_id, client_id)` is unique and stores `params_hash`. A retry with the same hash returns the stored outcome. A retry with a different hash is rejected. An agent tool call derives its key from the workflow ID, the run step and the tool-call ID, so a recovered step cannot apply a change twice.

2. **Ordering: the log key is the fence.** The authority assigns a gap-free `seq` per branch within an epoch. The primary key `(project, branch, epoch, seq)` means two writers can never both write the same position. That is enough to protect the log, **on three written conditions**:
   - **Condition 1.** Every insert asserts its predecessor: the row for `seq` is written only if `seq − 1` is the current head (or a head row is compared and swapped in the same transaction). Gaps are then impossible.
   - **Condition 2.** The command, its change set, the projections derived from it and any approval record commit in **one transaction**.
   - **Condition 3.** Every effect outside the database (a file write, an acknowledgement, a broadcast) happens **after commit, or is safe to repeat**.

   A writer whose insert fails drops its in-memory session and reloads from the log. A **two-writer test** runs two sessions against one project and proves that neither a duplicate nor a gap can be written, including the case where one writer is paused between reading the head and inserting.

   Changed from the Opus edition (F-019): node leases, project assignment and fencing tokens are removed from the first form, with their runbook and their fault test. They duplicated what the key already guarantees. Corrected on verification: the key is enough only on the three conditions above, which the reviewer had not stated. Leases return when more than one writer node per project is deployed and a test shows the key is not enough (section 21.8).

3. **A stale command cannot pass as current.** A command carries the base position it was made against, and keeps that original base through any local rebase. The authority compares the versions of the elements the command touches with their versions at that base. If they match, it applies. If they differ and the command is declared rebasable (most property edits and placements), it re-validates against the current state. Otherwise it rejects with the conflicting change sets named, and the browser rolls back that command and every queued command that depended on it, listed as "needs review". Full server-derived read and write sets for every command are needed only when merged parallel agent tasks exist (B2 at the earliest); until then the element-version check is the rule.

4. **Undo is a validated command.** `history.undo` computes the inverse, applies it only to properties that still hold the actor's value, then validates the result like any command. A group undo (a whole agent proposal) is all or nothing; if it cannot be done whole, the person sees the dependants or the conflicts.

5. **Undo is bounded and outside snapshots.** The undo stack is written in the command's transaction and capped at 500 entries per actor per branch. Older changes stay in the log and can be reverted by an explicit command. No snapshot holds undo data, and no snapshot exceeds 1.2 × the canonical model encoding (INV-18).

6. **Snapshots.** A snapshot is the model, stored edges, pins and state fingerprint, in segments by level, each stored by content hash. One is written every 1,000 change sets on main and after an upgrade. A branch is an overlay, so creating one writes no snapshot.

7. **Opening replays change sets** (facts), independent of the catalogue and of validation code. **Merging and applying re-execute commands** with full validation.

8. **Snapshot fallback.** On open, each segment's hash and the replayed state fingerprint are verified. On failure the previous snapshot is used with a longer replay, and the fault is recorded.

9. **Quarantine records** (a go-live provision). If a stored change set is found corrupt, a quarantine record marks that range to be skipped or replaced by a repair delta during replay. It needs the approval of the project's owner and the operator. History is never edited; the quarantine is itself an append-only record.

10. **Large commands are chunked.** An import is written as bounded change sets under one group ID, followed by a group-commit marker. Until the marker is written, readers treat the group as absent. Undo treats the group as one unit.

11. **Failures persist.** Warnings attached to a change set stay visible to agents and reviewers.

12. **Checking the chain.** Snapshot-to-snapshot checks run on a rotating sample of projects. Changed from the Opus edition (F-027): the weekly replay of every active project from its first command is removed; it would cost more than serving users.

**The fingerprint form.** The state fingerprint is an incremental Merkle hash over element versions, stored edges and pins. A simpler order-independent sum would also work and was noted by a reviewer; it is not adopted, because the Merkle form lets a browser find which segment differs, which the reload path uses (F-039).

### 6.4 Version pinning and the engine policy

Pinning has two halves: **data and formats**, which are strictly pinned, and **calculation**, which is announced.

| Pinned item | Identity | Changes by |
| --- | --- | --- |
| Catalogue | SHA-256 of the canonical bundle | `project.upgrade_catalogue`: a preview, then a person's approval |
| Rule sheets and packs, per layer | SHA-256 each | `rules.update`: a preview of changed results, then a person's approval. A plot governed by older rules keeps the pack its facts select (section 9) |
| Measurement packs; rate-book edition; fonts; sheet templates | SHA-256 or edition | The same, with a preview |
| Free text used by an export | The `TextRef` version | Pinned by the export record (section 6.8) |
| Data formats (snapshot, change set) | `format_version` | From go-live, readers support every past version. Before go-live, formats are replaced cleanly |
| **Calculation engine** | `engine_calc_version`, which includes the `libm` version | Recorded **on every result and every export**. Not pinned for live work |

**Engine policy.**

1. The authority always runs the current engine. Opening depends only on the state fingerprint, which a new engine never changes, because opening replays facts.
2. Every result carries a result fingerprint and the `engine_calc_version` that computed it.
3. Before a release, the result-drift check runs on the corpus, and the changes must equal the list the release declares (FF-11). **"Results changed" is computed for a project when it is next opened**, not for every project before every release. The notice lists each changed figure (old → new, clause, reason). Until a person acknowledges it, an Issue is held; drafts are allowed.
4. **The issued file is the record.** An issued file is kept, by its hash, for the life of the project and the evidence period of section 6.8. Re-export of an issued revision is a convenience. To keep it possible, each engine release is archived **as a WebAssembly build as well as a native one**, and re-exports run in a WebAssembly runtime, which depends on less of the machine than a native program does.
5. **Recall** after a defect selects on the `engine_calc_version` recorded on results and exports (QA-17).

Changed from the Opus edition (F-027): "results changed" is computed at next open; recomputing every active project before every weekly release is removed.

Changed from the Opus edition (F-036): "byte-identical re-export for at least 10 years from an archived native program" is no longer the promise. It depended on more than the archived program (the operating system, fonts, the text of the day). The issued file is the record.

### 6.5 Database schema outline

PostgreSQL 18 (D-067), one instance. DBOS keeps its records in its own database on that instance. Changed from the Opus edition (F-021): the Opus edition wrote "PostgreSQL 17" and a second "work cluster".

Every tenant table has `account_id`, and `project_id` on project tables, **first in every key**; row-level security **enabled and forced**; separate policies for reading and for writing, each reading the tenant from a setting that is set per transaction. A missing setting matches nothing.

**Roles.** The application's roles are: the server, the authority's writes, the approvals component, the migrator, a read-only role for reports, and DBOS's own role for its own database. None can bypass row-level security. Tables are owned by a role no service uses.

**One operations role** (F-027) may read a named list of **metadata columns only** (project id, pack hashes, engine versions, sizes, timestamps) across projects, for the jobs that must: recall, pack-update notices, clean-up, capacity. Every use is logged, and the role is inside the leak test. No other cross-project read exists.

| Group | Tables | Notes |
| --- | --- | --- |
| Identity | `account`, `person`, `membership`, `project_member(project, person, role)` | Roles by phase: section 1.1 |
| Text | `text_value(project, text_id, version, value, created_by)`; `text_ref` usage index | Versioned and erasable. Section 6.8 |
| Erasure | `erasure_list(request_id, subject, text ids, requested, done)` | **Its own storage, outside the backups, with its own access rule and retention** |
| Projects | `project`, `project_pin`, `branch(id, kind, parent, fork position, sealed_at, seal_hash)`, `epoch(project, epoch, started_at, reason)` | — |
| Log | `command(project, branch, epoch, seq, client_id, params_hash, actor, base position, name, version, params, engine_version, approval_id, group_id)` | Key `(project, branch, epoch, seq)`; unique `(project, client_id)`; append-only trigger |
| Log | `changeset(project, branch, epoch, seq, deltas, inverses, failures, versions, state_fp, group_id)` | Same key |
| Log | `snapshot_ref`, `group_commit`, `quarantine`, `undo_stack`, `watermark(project, epoch, seq)` | The watermark is the durable position the server tells browsers |
| Projections | `element_register`, `quantity_cache`, `rule_result_report`, `result_index(result_fp, engine_calc_version, project, revision)` | Disposable; written in the command's transaction; `result_index` drives recall |
| Approvals | `approval(id, weight, kind, person, role, object_hash, shown, opened, device_class, signature)`, `decision`, `passkey_credential` | Written only by the approvals component's role. Grants (`delegation_grant`) arrive with tier T3, B4 at the earliest |
| Rules | `rule_sheet`, `rule_pack(hash, origin, family, instrument, edition, status)`, `pack_test_result` | Global reference data |
| Agents | `agent_run(…, profile version set)`, `model_call`, `tool_call`, `run_budget` | Content columns may expire; the content-free columns are the processing log |
| Work | `upload`, `export(revision, engine version, text versions, file hash)`, `share_page` | — |
| Security | `security_event` (append-only), `token_revocation`, `consent`, `retention_policy`, `vendor_register` | — |
| Billing | `plan`, `subscription`, `usage_meter`, `invoice` | Section 17 |

Removed from the Opus edition (F-019, F-051, F-090, F-038): the tables `node_lease`, `project_assignment` and `principal_key`; the memory tables for vectors and a knowledge graph (at trigger); hash-partitioning into 64 partitions and tiering of old change sets to file storage from day one. With `project_id` first in every key, partitioning can be added before go-live if a size estimate asks for it, and **tiering waits for a size alarm**.

### 6.6 File storage layout (content-addressed)

Locally this is a folder behind our storage interface; at go-live it is a Cloud Storage bucket in Mumbai (D-037).

```
<bucket or folder>/
  a/<account_id>/p/<project_id>/
     snap/<sha256>            snapshot segments (derived; rebuildable)
     tile/<sha256>            display tiles and meshes (derived; rebuildable)
     up/<sha256>              uploads (briefs, surveys, DXF, consultants' sheets and models)
     exp/<sha256>             exports and issued sets: the record
     rnd/<sha256>             renders
     share/<sha256>           server-rendered share pages
  ref/
     catalogue/<sha256>       catalogue bundles
     pack/<sha256>            rule sheets, packs, measurement packs, rate books
     font/<sha256>            pinned fonts
     engine/<version>/<sha256> archived engine builds, native and WebAssembly
  backup/                     database backups (separate bucket with Bucket Lock; expire at 35 days)
```

Rules, kept from the Opus edition:

- **User content is written file-first.** Uploads and exports are written first, by content hash, and the reference is committed after. Orphans are harmless and are collected after 30 days.
- **Derived files** are written after commit; a missing one is rebuilt.
- Files are never overwritten.
- Uploads are parsed only by the sandboxed parser (section 4).

Changed from the Opus edition (F-029): cross-region replication of user content is not part of the first form. D-037's bucket keeps earlier versions for 30 days. A second region is a trigger item (section 21.8).

### 6.7 Migrations, format versions and the version handshake

| Item | Version carrier | Rule |
| --- | --- | --- |
| Database schema | Numbered SQL migrations, each with its hash recorded | Run under an advisory lock. Expand, migrate, then contract in a later release |
| Command schemas | A `version` per command | Every bump ships an upgrade function and a fixture test; the pipeline fails if a schema changes without a bump |
| Change-set and snapshot formats | `format_version` | From go-live, readers support all past versions. A format newer than the engine can read is refused with a clear error |
| Catalogue, rule sheets, packs | Content hash | Never changed in place; a new version is a new hash |
| **Engine-version handshake** (new) | The sync protocol's first message | The browser states its engine version and the command versions it writes; the server answers with the range it accepts. Outside the range, the browser reloads before it sends anything. It belongs with the log format and is built in B0.14 |
| Rollback | — | A release may be rolled back only to one that can read everything the newer one wrote. New formats ship readers first and writers one release later |

Changed from the Opus edition (F-040): the handshake is added now. The Opus edition left a browser and a server free to disagree about engine versions.

### 6.8 Personal data, erasure and retention (DPDP Act)

India's Digital Personal Data Protection Act 2023 and its Rules of 2025 apply to personal data such as a client's name, an address in a brief, an email or a phone number. What follows is design, not legal advice. The Act and Rules were read from law-firm summaries; the Gazette is to be read (U-09). A lawyer reviews this section before go-live (O-15).

**Two roles** (F-051). Arcazar holds personal data in two capacities, and the Opus edition did not separate them.

| Data | Whose decision | Arcazar's role (as the summaries use the terms) | Governed by |
| --- | --- | --- | --- |
| Account data: the architect's name, email, billing details | Arcazar's | Data fiduciary | Arcazar's privacy notice |
| Project personal data: the building client's name and address, names in briefs and title blocks | The office's | Data processor for the office, which is the fiduciary | Data-processing terms between Arcazar and the office |

**1. All free text is stored out of line** (INV-23, F-050). A personal-data tag on a few fields is not enough: a client's name typed into a room name, a comment, an issue or a programme row would still enter the append-only log, and nothing would notice. So every free-text value is stored outside the log. The log holds a `TextRef` (text id and version). The text lives in a versioned side table per project. The fingerprint covers the id and the version, never the text.

**2. Versions, and exports that pin them.** Corrected on verification: the side table keeps every version of a text, and an export records the text versions it used. Without that, an old drawing re-exported later would carry today's text.

**3. Erasure deletes rows.** Erasing a person removes every version of every text that holds their data, and their account rows where they are an account holder. The project still opens and replays unchanged, because the log holds only references; the screen and any re-export show "[erased]".

**4. The erasure list.** A restore from a backup would bring erased text back. So each erasure is recorded in an erasure list kept **outside the backups, with its own storage, its own access rule and its own retention**, and **the list is replayed after any restore** before the system serves users. Corrected on verification: the list is itself a record of people who asked to be forgotten, which is why it has its own access rule and holds ids, not the erased text. Backups expire at 35 days. Whether a 35-day lag in backups satisfies the Act is a question for the lawyer.

Removed from the Opus edition (F-051): one encryption key per person, the KMS unwrap path and "rotate the key-encryption key". Rotating a key erases nothing from a backup, and a key per person adds cost without adding erasure. They return only if a lawyer says they are required.

**5. One retention table.** One row per kind of record, with the legal minimum and maximum beside our figure. Every figure is a proposal for the lawyer.

| Record | Proposed retention | Legal minimum | Legal maximum | Note |
| --- | --- | --- | --- | --- |
| Active project (model, log, issued files) | Life of the project | — | — | Holds no free text |
| Deleted project | 30 days soft-delete, then removed | — | For the lawyer | — |
| Text side table | Life of the project, or until erased | — | No longer than the purpose needs (from summaries) | Erasure target: 30 days |
| Agent transcripts (prompts, model output) | 180 days | — | For the lawyer | May hold personal data; expire |
| **Content-free processing log** (who, what kind of action, when, which ids; no content) | At least one year | **One year**, under rule 8(3) and the security-safeguards rule, as numbered in summaries (Gazette to be read, U-09) | — | The journal's content-free columns and the security events |
| **Approval evidence** for each Confirm and Issue | Life of the project plus a period the lawyer sets (proposal: eight years) | For the lawyer (U-26) | — | Kept separate from transcripts. Personal data stays out, by reference |
| DBOS workflow records | Removed by our own clean-up job after the run's journal is complete | — | — | IDs only; the journal is the record |
| Backups | Expire at 35 days | — | — | The erasure list is replayed after any restore |
| Erasure list | For the lawyer | For the lawyer | For the lawyer | Own storage and access rule |
| Logs required by CERT-In | 180 days, held in India, if the 2022 Directions still stand | To confirm (U-10) | — | One runbook line (section 21.4) |

Changed from the Opus edition (F-052, F-037): the Opus edition gave workflow rows 30 days against a one-year log duty, and erasure in 7 days, 30 days and 35 days in three places. There is now one table and one erasure target.

**6. Approval evidence** (F-055). A dispute about a sanctioned drawing can surface years later, long after a 180-day transcript has expired. So for each Confirm and each Issue the system keeps: the sealed hashes; a content-free record of what was displayed and which groups, levels and sheets were opened; pack and engine versions; the assurance of every value used; overrides with reasons; the not-checked list as shown; the weight, the role and the device class.

**7. Agents and prompts.** A prompt resolves a text reference only where the stage needs the text. The vendor register records each model's retention terms; the default for content with personal data is a model that allows zero retention.

**8. Consent** is recorded for each AI vendor.

**9. The DPDP calendar.** The Rules were notified in mid-November 2025 (13 or 14 November: sources differ). The main duties (notice, security safeguards, breach reporting, retention) apply from about 13 May 2027 (from summaries; Gazette to be read, U-09). The first outside users may arrive after that date, so DPDP readiness is a B1 go-live gate (section 21.9), not a B4 item.

**10. Breach.** The runbook says: tell the Board and each affected person without delay, and give the Board a detailed report within 72 hours of knowing (from summaries; to confirm).

**11. Region.** Project data and backups stay in Mumbai (D-037). Sign-in accounts are held in Google's global identity service; whether that keeps identity data in India is unverified (U-42) and is revisited before real customers, as D-037 itself says.

### 6.9 Backup, restore and the epoch

1. **Locally (now).** A nightly encrypted backup of the database and the file folder to a second disk, outside the application folder, with a replay check.
2. **At go-live.** Cloud SQL with high availability in Mumbai, automatic daily backups and point-in-time restore (D-037). An acknowledged command is on the managed instance and its standby. Recovery point and recovery time targets are set at go-live (OD-8).
3. **The durable watermark** (F-022). The server tells each browser the position up to which commands are durable: written, and inside a completed backup or archive point. A browser discards an acknowledged command only when the watermark has passed it. The retained queue is capped by size, and the browser warns before it would have to discard anything. Changed from the Opus edition (F-022): browsers kept acknowledged commands for 10 minutes while a restore could take 4 hours, so the durability promise failed by the document's own numbers.
4. **The epoch is bumped by the restore runbook, and only by it** (F-023). The epoch field stays in the log format. After any restore, the runbook has an explicit, logged step that increases every project's epoch; browsers then receive "epoch changed" and re-submit, by `client_id`, every retained command the server no longer has. Idempotency makes that safe. One test covers it: restore, bump, browsers re-submit. Removed from the Opus edition (F-023): automatic detection of a promotion from the database's timeline. Whether a Cloud SQL failover changes the timeline is unverified (U-17), and the design no longer depends on it.
5. **After any restore, the erasure list is replayed** before the system serves users (section 6.8).
6. **Per-project recovery.** Rebuild the project from its log and snapshots into a new project ID at a chosen position, as a tested job; or revert change sets after a point with an approved command.
7. **A backup counts only when restored** (INV-19): one real restore before go-live, then on the schedule in section 21.

Removed from the Opus edition (F-029): the synchronous standby and a second-region archive as first-form design. The managed high-availability instance replaces the first; a second region is a trigger item.

### 6.10 Loading a project in parts

Removed from the Opus edition as a first-form target (F-043): partial replicas for projects of 500,000 elements. The honest limit is 250,000 elements (QA-04). Loading a project by level or zone is kept as a later step, at B4 or after, on demand: when a real project exceeds the memory budget of a reference machine. The snapshot format already stores segments by level, so nothing in the format has to change for it.

## 7. Design pipeline

This section says how a project moves from a brief to issued documents, how far each build phase lets it go, and what a person must decide on the way. Section 25 holds the one roadmap and the exit test of each phase. Section 8 holds the agent system. Section 9 holds the rules.

Four things from the Opus edition are kept unchanged: gates never block design, they control issue; sanction drift is checked after a sanction; structure pre-sizes are proposals that an engineer accepts; the licensed person's certificate, signature, filing and fees are never automated.

### 7.1 The LOD reality, stated honestly

**What LOD is here.** LOD (level of development) is a label for how far an element can be relied on. BIMForum's LOD Specification 2025 defines LOD 350 as LOD 300 plus interfaces with other systems, and LOD 400 as fabrication detail (vendor document, cited; its licence is non-commercial and no-derivatives, so no table derived from it is shipped).

Changed from the Opus edition (F-122): LOD is no longer "computed, never a manual label". Reliability is a professional statement. The software computes **information completeness** against Arcazar's own checklist for each deliverable. A named person assigns the LOD label at a gate, and the label is recorded with their name. The checklists are Arcazar's own level-of-information-need files. They are mapped to LOD numbers for display only.

| Label | What it means in Arcazar | What Arcazar does | Who decides |
| --- | --- | --- | --- |
| Schematic plan | 2D room plans with tags and areas. Not LOD 200 | Authors | The designer |
| LOD 100 | Plot, envelope, blocks, massing | Authors; the solver proposes options | The person chooses the option (H-05) |
| LOD 200 | Plans raised to 3D with generic types. **Structure pre-sizes are LOD 200**: "200 (pre-sized, engineer-accepted for sanction)" | Authors; `core.structure` proposes sizes from pack tables | An engineer accepts or edits the sizes (H-22) |
| LOD 300 | Typed architecture with compositions, details and schedules. Consultant information by one of three paths (section 7.3) | Authors architecture; imports consultant information; never re-designs it | The architect for architecture; the consultant owns their own content |
| LOD 350 | **Derived penetrations and sleeves only**, from accepted LOD 300 inputs | Derives them as proposals; lists clashes | A person keeps every derived element (H-20); a person resolves every clash |
| LOD 400 | Only the "BBS draft for checking against structural drawings", from the engineer's detailed bar data (section 16) | Derives the draft by rule; does not design steel | A named engineer of the party that uses it checks it (H-21) |

Changed from the Opus edition (F-122): "300 (pre-sized)" becomes "200 (pre-sized, engineer-accepted for sanction)". A member sized from a span table is not LOD 300.

Removed from the Opus edition (F-122): the curtain-wall "350" from an allowance, and "allowance supports" counted as LOD 350. LOD 350 means derived penetrations and sleeves.

Changed from the Opus edition (F-142): LOD 400 is no longer "reinforcement derived from LOD 300 members". The stated inputs could not produce a schedule. It needs the engineer's detailed bar data. It is the last group of B5, on entry conditions (section 16, owner item O-5).

**What full automation can and cannot reach.** Full automation on request (tier T3, a signed delegation grant) is kept as a goal and arrives no earlier than B4, on the entry conditions of section 8.1.

- It can reach: LOD 100 to 300 architecture, with a person deciding the brief, boundary, rule values, option and issues; derived drawings, schedules and quantities; preparation of LOD 350 penetrations and of the BBS draft for review.
- It cannot reach: a coordinated model without consultants' information and a person resolving clashes; structural or services design, which engineers own; any issued, sanctioned or checked output without its human act.
- If no services model exists, the coordination panel says "no services model: penetrations and sleeves cannot be derived". It never reports interfaces derived from nothing.

### 7.2 Merged stage table

There are fourteen design stages, P0 to P13. A pipeline run of agents covers P0 to P11. P12 and P13 are person-led stages with documents and no agent graph.

Changed from the Opus edition (F-115): one statement of the stage count. The Opus edition had fourteen stages in one table and twelve in the run definition.

The stages group plan 02's eleven stages (written "plan-02 stage S1" and so on) under plan 12.1's design track (written "design-track D1" to "design-track D7").

**Stage gates.** Plan 02's three stage gates stand. They are named SG-1 to SG-3 here.

Restored from plan 02 (F-149): each stage gate has a mode, Off, Advisory or Required. Advisory is the default. A solo designer can switch stage gates off. In Required mode the one thing a pending gate holds back is the approved stamp on an official issue. Draft exports are always available and are marked as drafts.

Changed from the Opus edition (F-117): three gates, not five. The Opus gates "G0 to G4" changed plan 02 without a record. Any further gate would be a named change.

| Gate | Where | What it records |
| --- | --- | --- |
| SG-1 | After the concept drawing set (plan-02 stage S6, step 6.8: "Send the set to Gate 1 for concept approval") | Concept approval |
| SG-2 | After design development (position inferred from plan 02's diagram; the plan text names only Gate 1) | Design development approval |
| SG-3 | After coordination and review (inferred, as above) | Approved layers |

Two things are separate from stage gates and are not switched off by gate mode. First, approvals of agent proposals (Gate B, section 8). Second, the statutory acknowledgement at Issue: an Issue with a statutory breach or an unmet obligation records a named person's acknowledgement (section 9.3).

Changed from the Opus edition (F-139): this acknowledgement is a change to plan 02 §2.5 ("one thing is controlled") and to part of D-100. It is recorded in section 26.

**Decision points** in a pipeline run are named DP-BRIEF, DP-BOUNDARY, DP-RULES, DP-OPTION and DP-PRESIZE. Each is owned by exactly one stage (section 8). In a run, the inputs are confirmed once, together, at the start (section 8.1).

**CoA stages.** The Council of Architecture conditions of engagement set fee stages. The stage numbers used here are from the domain review: stages 1 to 3 run from concept to preliminary design and estimate, stage 4 is drawings for statutory approval, stage 5 is working drawings and tender documents, and the last stages are construction and completion. The current official text has not been read (unverified, U-30).

Changed from the Opus edition (F-126): the table gains the column "CoA stage and client approval record". A stage record holds what was issued, which revision, and the date the client approved it. Billing stays out of scope.

Changed from the Opus edition (F-117): P7, the statutory submission, follows P5. It is gated on the sanction information checklist (section 7.5), not on LOD 300 architecture. The bye-law's content list needs no typed compositions or finishes (UP bye-laws §2.3.5, §2.3.6, primary source), and the fee stage for statutory drawings comes before working drawings.

Restored from plan 02 (F-117): the concept drawing set at design-track D3, with SG-1.

Removed from the Opus edition (F-098): the "max default tier" column. Every agent in every stage starts at Propose (T1). Tiers arrive by phase (section 8.1), not by stage.

| Stage | Plan 02 stage; design track | CoA stage and client approval record | Inputs | Outputs | Label reached | Core checks | Decisions and approvals |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **P0 Brief** | S1; D1 | Stage 1. Record: brief as confirmed | Conversation, a pasted table or spreadsheet, templates; PDF from B1 | Charter, programme, adjacency, targets, assumptions; structural system question asked | — | Programme totals; mandatory spaces; cost range | DP-BRIEF (H-14), a Confirm |
| **P1 Site and rules** | S2; D1 | Stage 1 | Pin, deed, survey; the authority and regulatory family, asked of the person; site facts (section 12) | Site model, boundary, rule sheet with source, adoption status and assurance on every value, envelope, permissible area | — | Boundary closes; area against deed; every rule value has a source; envelope | DP-BOUNDARY (H-13); DP-RULES (H-04); both Confirm |
| **P2 Studies** | S3; D2 | Stage 2 | Programme, envelope, context | Zoning, bubble, stacking and movement diagrams; scores | Diagram | Adjacency; every space placed; fire-tender access | Direction (H-05) |
| **P3 Layout options** | S4; D2 | Stage 2. Record: option chosen | Studies, envelope | Blocks, floors, uses; area statement; massing; **area-rate estimate**; FAR statement with any purchasable-FAR charge | LOD 100 | Setbacks, block spacing, height, FAR, coverage, parking, open space; staircase and exit provision as a core check | DP-OPTION (H-05); exit provision always goes to a person |
| **P4 Plans** | S5, S6; D3 | Stage 3. Record: preliminary design set and estimate as approved, with date | Chosen option, packs | Plans per level with grid, cores, rooms, walls, openings, typical floors; area tabulation; **preliminary estimate**; **concept drawing set** as scaled vector PDF and DXF | Schematic plan (label 200 in plan once raised) | Room sizes, door widths, travel distance, light and ventilation, accessibility, vertical alignment | SG-1 concept approval |
| **P5 3D model** | S7; D4 | — | Plans, level table, generic types; structural system; soil bearing capacity; seismic zone from the site | 3D model; first quantities; **frame and footing pre-sizes** as proposals | LOD 200 | Solid validity, hosting, slabs meet walls, stairs meet levels; quantities reconcile with plans; pre-size against pack tables of named editions | DP-PRESIZE (H-22): the engineer accepts, edits or replaces the sizes |
| **P7 Statutory submission** | S6 in part; D3 to D4 | Stage 4. Record: set issued for sanction; sanction date | P5 model; submission pack; route and signatory | Sanction set: plans, sections, elevations, site, terrace, parking and key plans; sanction-level service lines; status notation; area, FAR and parking statements; statutory forms; report of checks | Drawings from label 200 | Sanction information checklist; statutory results; route; signatory class; fire certificate rule result; no raster | Issue to the licensed person (H-02, H-06); `mark_sanctioned` (H-06) |
| **P6 Detailed architecture** | S8; D4 | Stage 5 in part | LOD 200 model, libraries | Types, compositions, finishes, facade, wet areas, interiors; layout-tier electrical and plumbing (B2b) | LOD 300 (architecture) | Complete compositions; finishes cover rooms; quantities reconcile with LOD 200 | SG-2 design development |
| **P8 Discipline information** | S9; D5 | Stage 5 | Consultants' sheets, underlays or IFC (section 7.3) | Referenced sheets in the register; sizes confirmed from underlays; reference models matched to the architecture | LOD 300 (disciplines), as the consultant states | Import report; grids and levels match; load paths present | Accept as basis (H-22), a Confirm, role-bound |
| **P9 Coordination** | S9, S10; D5 | Stage 5 | Any two accepted disciplines | Clash list with stable identities; issues with owners (BCF); derived penetrations and sleeves, once, at the end | LOD 350 | Hard and soft clash; clearances; gradient and clear height in the re-check; every penetration has a sleeve proposal | Keep derived elements (H-20); critical openings (H-12); SG-3 |
| **P10 Delivery documents** | S11; D6 | Stage 5. Record: tender set issued; issue register | Approved model, rate build-up, templates | Tender and construction sets; schedules; tender BOQ (section 11); cost plan; IFC with fidelity report; renders; drawing issue register | LOD 300 to 350 | Sheets complete; quantities reconciled; every issued item carries its approval state | Issue (H-06) |
| **P11 Fabrication outputs** | After S11; D6 | Not an architect's fee stage | The engineer's detailed bar data; detailing pack with IS 13920 and the seismic zone | BBS draft for checking; cutting plan | LOD 400, BBS draft group only | Bar fit, cover, spacing, laps; totals reconcile | Recorded check by a named engineer (H-21); Issue |
| **P12 Construction records** (person-led) | D7 | Construction stage. Record: issue register, site reports | Site progress, variations | Variations; sanction drift reports; revised-sanction sets; drawing issue register; site visit reports | As built | Sanction drift; variations traced | Re-sanction decision (H-16) |
| **P13 Completion and as-built set** (person-led) | D7 | Completion. Record: completion documents issued | Final model | As-built drawings; completion certificate documents | As built | Completion checklist from the pack | A person |

The order above is the order of information, not a forced order. A person can go back to any stage at any time; what depends on the change is regenerated as proposals.

Changed from the Opus edition (F-078): staircase and exit provision moves to P3 and P4 as a core check with a decision that always goes to a person. No model places exits or stairs.

Changed from the Opus edition (F-126, F-141): estimates appear at P3 and P4. P10 to P12 carry the drawing issue register. P13 carries the completion set.

Removed from the Opus edition (F-091): provisional work past an undecided decision point is not in the first forms. Trigger to return: a measured wait at decision points that users object to, recorded in the field study.

### 7.3 The primary path for structure and services

The principle is kept: **consultant information is imported, not re-designed.**

Changed from the Opus edition (F-120): no format is named primary. The Opus edition called "IFC 4 at LOD 300" the primary path while listing consultants' export habits as an open survey. In ordinary UP practice consultants are believed to send DWG and PDF sheets (unverified, the domain reviewer's knowledge, U-21). The field study settles it.

| Path | What happens | Arrives | Depends on |
| --- | --- | --- | --- |
| 1. Referenced sheets | Consultants' PDF and DWG sheets enter the drawing register and the issued set as they are, with revision tracking | B2 | PDF from the start; DWG sheets as files in the register, not parsed |
| 2. Underlay and confirm | A consultant's drawing is shown under a level. A person confirms column, beam and footing sizes from it into the accepted structure | B3 | The DWG route decided at B2 entry (section 13); DXF and PDF underlays work without it |
| 3. IFC import | A versioned, read-only reference model, matched to grids and levels, with an import report | B3 | Section 13.2 |

The order in which paths 2 and 3 are built is set by the field study (section 25), which runs now, not in B3.

**Pre-sizing where no consultant information exists yet (P5).** `core.structure` proposes sizes from pack tables so the sanction set can proceed. The engineer accepts, edits or replaces them (H-22). A pre-size is never a structural design.

Changed from the Opus edition (F-125, F-078): the pre-sizer no longer assumes a reinforced-concrete frame, and no model chooses its inputs.

| Input | Source |
| --- | --- |
| Structural system (frame, load-bearing, mixed) | Asked of the person first, at the brief |
| Soil bearing capacity | Required input; if assumed, the result is marked "assumed" |
| Seismic zone | From the site, by the core |
| Live loads, grades, cover | From pinned packs or the engineer; a model fills only fields a pack leaves open, inside ranges, shown as assumptions |
| Code editions | Every pre-size table names its editions (IS 1893, IS 875, IS 13920). The current editions are unverified (U-29) |

**Authoring services** stays last, in B5 (D-041 stands). The light layout tier for electrical and plumbing in B2b is a drawing feature, not services modelling (section 10.5, ADR-066).

**Deriving** penetrations and sleeves happens once, at the end of coordination (P9), from accepted inputs.

Removed from the Opus edition (F-106): sleeves kept before the clash loop moves the pipes.

### 7.4 The LOD matrix as data

The matrix is a versioned data file in the project, taken from an office template. It is not code.

- Rows are element classes, with UniFormat codes.
- Columns are deliverables.
- Each cell holds `{checklist_ref, label, authored_by: designer | presized | referenced | imported | derived | derived_by_rule, required: bool}`.

Changed from the Opus edition (F-122): the columns are deliverables (concept, preliminary, sanction, tender, construction, as built), not stages P3 to P11. Interior element classes are added. Cells for sanction and tender did not exist.

Changed from the Opus edition (F-147): the codes are UniFormat codes. The Opus edition called them "Uniclass/OmniClass-like".

Removed from the Opus edition (F-122): information-requirement files derived from BIMForum tables. Its licence forbids derivatives. The checklists are Arcazar's own.

The table shows the label shown for display. The gate is the checklist, not the number.

| Element class | Concept | Preliminary | Sanction | Tender | Construction | As built |
| --- | --- | --- | --- | --- | --- | --- |
| Exterior walls (B2010) | 100 | Schematic plan | 200: plan geometry, heights, openings | 300 | 300; 350 where penetrations are derived | As built |
| Floor structure (B1010.10) | 100 | — | 200 (pre-sized, engineer-accepted for sanction) | 300 referenced, confirmed or imported | 350 (derived openings) | As built |
| Columns and beams (B1010) | — | Grid only | 200 (pre-sized, engineer-accepted): sizes and spacing | 300 referenced, confirmed or imported | 300; BBS draft only in the last B5 group | As built |
| Foundations (A1010.10) | — | — | 200: footing size in the section | 300 from the consultant | 300 | As built |
| Stairs (B1080) | — | Schematic plan | 200: in the required section | 300 | 300 | As built |
| Doors and windows (B2050, B2020) | — | Schematic plan | 200: openings and sizes | 300 with schedules | 300 | As built |
| Curtain wall (B2020.30) | 100 | — | 200 | 300 | 300; fabricator model checked only if supplied | As built |
| Sanitary fittings (D2010.10) | — | Schematic plan | 200: fittings shown | 300 | 300 | As built |
| Sanction service lines (water, drainage, rainwater) | — | — | 2D-in-model lines | Layout tier | Layout tier, or authored services in B5 | As built |
| Electrical and plumbing layouts | — | — | — | Layout tier: symbols, schematic runs, legend, point schedule | Layout tier, or consultants' sheets | As built |
| Ducts and pipes in 3D (D3050, D2020) | — | — | — | Referenced sheets, or 300 imported | 350 for authored services (B5) | As built |
| Interiors: false ceiling, flooring layout, fixed joinery, toilet dado, furniture layout | — | Furniture layout | — | 300 | 300 | As built |
| Site works: boundary wall, gate, tanks, septic tank, rainwater pit | 100 | Site plan | 200: shown on the site plan | 300 | 300 | As built |

`core.lod` (built in B0.11) computes information completeness for each element against its cell's checklist and shows the gap. The label is assigned by a named person at the gate.

### 7.5 UP authority submission path and sanction drift

The law cited here was read by the domain review at source unless marked otherwise. Product flow is a proposal.

1. **Which rules apply.** The second level of the jurisdiction chain is the regulatory family, not the state (ADR-054).

   Changed from the Opus edition (F-116): `IN → IN-UP → authority` assumed one state rulebook. UP has at least two families with different parent Acts: development authorities under the UP Building Construction and Development Bye-laws 2025, and industrial development authorities under their 2026 regulations; also the housing board, cantonments and municipal bodies. The chains are `IN → IN-UP:DA-2025 → authority` and `IN → IN-UP:IDA-2026 → authority`. A pack declares its parent Act. The site step asks which authority governs the plot and refuses to guess. Which authorities have adopted which instrument, and from when, is unverified (U-28).

2. **National code.** National provisions are cited as the adopting instrument cites them. For UP today that is NBC 2016 by name. The value from NBCS 2026 (SP 7:2026), which is voluntary by its own words, is shown beside it as guidance (DT-03, owner item O-1, section 9). The high-rise line is 15 m in UP law (bye-laws §10.1.3, citing NBC 2016) and 24 m in NBCS 2026 Part F. Both are shown.

3. **Approval route.** Changed from the Opus edition (F-124): the route is computed from the pack, not "flagged as a professional note". It is one of low, medium or high risk, standard design, or deemed approval (UP bye-laws §2.1.2; the medium-risk text was read on verification). The route selects the sheet list. The named signatory's class is checked against the limits of §14.2, and a statutory failure is shown if the limits are exceeded.

4. **Fire certificate.** Changed from the Opus edition (F-119): the height-only test is replaced by a rule result from the pack: "fire certificate required: yes or no, by which limb". It is computed from occupancy group, height, floor areas and basements (UP bye-laws §10.1.3(b): special buildings over 500 m² on any floor). A two-storey school with 900 m² per floor now gets a fire layout.

5. **Sanction information checklist.** The set is gated on this checklist per element class: plan geometry, heights, openings, sanitary fittings, frame sizes accepted by an engineer, footing size, parking, and fire layout where the rule result requires it (ADR-040 as changed).

6. **What the set holds.** Changed from the Opus edition (F-118): the Opus checklist omitted much that the bye-law requires.

   | Content | Source in the UP bye-laws | How Arcazar makes it |
   | --- | --- | --- |
   | Plans of all floors with room sizes, frame member sizes and spacing; a section through stair, kitchen and toilet with footing sizes; elevations | §2.3.5, §2.3.6 | Views of the P5 model with accepted pre-sizes |
   | Water supply, drainage and rainwater lines; septic tank or sewer connection | §2.3.5, §2.3.6 | Sanction-level service lines as 2D-in-model elements |
   | Terrace, parking, landscape and key plans | §2.3.1, §2.3.5, §2.3.6, §2.3.8 | View definitions; drafted linework where honest (section 10) |
   | Notation for existing, proposed and demolished work | §2.2.4 | An existing / proposed / demolished status on every element |
   | Covered area per floor as a percentage of the plot | §2.3.5 | A core result |
   | Statutory forms and certificates | Appendices 8 and 10; §11.1 | Generated from model results for the named professionals to sign |
   | Services and fire sheets for buildings over four storeys or 15 m and special buildings | §2.3.7 | B3, using consultants' drawings as referenced sheets |

   The B2a set therefore covers **buildings up to 15 m and four storeys that are not special buildings**. Taller and special buildings arrive in B3.

7. **File format.** Removed from the Opus edition (F-140): "layered DXF and vector PDF for the portal's scrutiny tools", and every use of "portal-ready". Nobody has seen the portal's file rules (U-03). A UPSIDA Smart DCR scrutiny manual exists and, on a search extract only, points to a DWG prepared to the system's own layers (U-04). Corrected on verification. The claim until the portal spike passes is: **sanction drawings as vector PDF and DXF for the licensed person to finish and file**. The spike (section 10.6, ADR-057) comes before any B2a drawing work and decides the DWG route.

8. **Never automated.** The licensed person's certification and signature, portal filing, fee payment, and replies to objections (drafts are allowed). The filing is recorded as a person's act with a record.

9. **After submission.** Objections are recorded as issues against elements. A revised set is a new revision with a delta table.

10. **Sanction drift.** Kept as designed. After `mark_sanctioned`, the core compares the model with the sanctioned figures after every change. A re-sanction decision (H-16) is raised when a pack threshold is crossed. Revised-sanction and compounding drawings are P12 documents.

**Site facts the rules need.** Changed from the Opus edition (F-128, F-138): the envelope depends on facts the Opus site model did not hold. Each plot edge has a role (front, side, rear), an abutting road with existing and master-plan widths, and a corner flag. The site also holds built-up or non-built-up area, layout approval status, allotment date and allotment conditions. A person confirms them at DP-BOUNDARY. Rules select the governing base by these facts; the 2008 bye-laws are live input for new projects on old plots. Section 12 holds the detail.

**Areas.** Removed from the Opus edition (F-127): "super built-up" as an area in the statement. It has no legal definition. If an office wants it, it is labelled "marketing figure, not a legal area". The RERA carpet area gains its companion areas, and the per-floor coverage figure is added.

**Needs of ordinary Indian practice, placed in phases.** Changed from the Opus edition (F-129): only what the first products need is added. Each item is confirmed in the field study before it becomes a work package.

| Item | Phase | Note |
| --- | --- | --- |
| Vastu as an optional scored preference set ("7 of 9 preferences met") | B1 | Never a rule |
| Catalogue vocabulary named in the bye-law (plinth, loft, mumty, tanks, septic tank, boundary wall, stilt floor, rainwater pit) | B2 | In `core.catalogue` |
| Specification clauses as office data linked to BOQ items | B2 | Section 11 |
| RERA unit schedule template | B2 | Section 11 |
| Local materials in the type library and their take-off | B2 | Section 11 |
| Energy code and climate checks | Not built | Noted as a gap. Adoption in UP is unverified (U-31) |

```
DIAGRAM: design pipeline
Layout: horizontal swimlane timeline P0 to P13; top lane CoA fee stages; second lane design-track D1-D7; middle lane stages with label badges; lower lanes: (a) core checks, (b) decision points, stage gates and approvals (diamonds), (c) provenance of discipline content (authored / pre-sized / referenced / imported / derived / derived by rule). Stage gates are diamonds that do not block the arrow and carry a mode (Off / Advisory / Required). P7 branches off after P5. P12 and P13 are drawn as person-led stages with no agent lane.
NODES
  CoA 1 [P0, P1] ; CoA 2 [P2, P3] ; CoA 3 [P4] ; CoA 4 [P7] ; CoA 5 [P6, P8, P9, P10] ; Construction [P12] ; Completion [P13] group: CoA stages
  D1 Brief & feasibility [P0, P1] ; D2 Concept [P2, P3] ; D3 Schematic [P4] ; D4 Design development [P5, P6] ; D5 Technical coordination [P8, P9] ; D6 Documentation & tender [P10, P11] ; D7 Construction & handover [P12, P13] group: Design track
  P0 Brief (-) ; P1 Site & rules (-) ; P2 Studies (diagram) ; P3 Layout options (100, area-rate estimate) ; P4 Plans (schematic plan, concept drawing set) ; P5 3D model (200, pre-sizes as proposals) group: Stages
  P7 Statutory submission (sanction set from 200, on the sanction information checklist) group: Stages (bold)
  P6 Detailed architecture (300, authored ceiling; layout-tier electrical and plumbing) group: Stages
  P8 Discipline information (referenced sheets / underlay-and-confirm / IFC) group: Stages
  P9 Coordination (350: derived penetrations and sleeves, once, at the end) group: Stages
  P10 Delivery documents (tender set, tender BOQ, issue register) group: Stages
  P11 Fabrication outputs (400: BBS draft for checking, last group of B5) group: Stages
  P12 Construction records (person-led; sanction drift) ; P13 Completion and as-built set (person-led) group: Stages (person-led)
  DP-BRIEF, DP-BOUNDARY, DP-RULES, DP-OPTION, DP-PRESIZE group: Decisions (diamonds)
  SG-1 concept approval, SG-2 design development, SG-3 approved layers group: Stage gates (diamonds with mode)
  Issue to licensed person + mark_sanctioned, accept as basis, keep derived 350, Issue, engineer's recorded check, re-sanction decision group: Approvals (diamonds)
  Sanction drift comparator                            group: Core (runs from P7 onward)
  Deliverable checklists (data per element class per deliverable) group: Data (side)
EDGES
  P0 -> P1 -> P2 -> P3 -> P4 -> P5 -> P7 : "sanction path (CoA stage 4 before working drawings)"
  P5 -> P6 -> P8 -> P9 -> P10 -> P11 -> P12 -> P13 : "information flow (not a forced order)"
  any stage -> earlier stage : "go back at any time; dependants regenerate as proposals" (dashed)
  P0 -> DP-BRIEF ; P1 -> DP-BOUNDARY, DP-RULES ; P3 -> DP-OPTION ; P4 -> SG-1 ; P5 -> DP-PRESIZE ; P6 -> SG-2 ; P7 -> Issue to licensed person -> mark_sanctioned ; P8 -> accept as basis ; P9 -> keep derived 350, SG-3 ; P10 -> Issue ; P11 -> engineer's recorded check ; P12 -> re-sanction decision
  stage gates -> next stage : "work continues past a gate; only the approved stamp on an issue is held, in Required mode" (dashed)
  mark_sanctioned -> Sanction drift comparator -> P12 : "drift markers; re-sanction decision"
  Deliverable checklists -> each stage : "information completeness per element class; label assigned by a named person"
  P9 -> P9 : "core derives penetrations and sleeves as proposals (H-20)"
  P11 -> P11 : "core derives the BBS draft by rule from the engineer's bar data (H-21)"
```

### 7.6 Build phase × design stage (LOD)

Changed from the Opus edition (F-123, F-168): this replaces the Opus "two-axis phasing" and its phases BP0 to BP6. The idea of two axes is plan 12.1's design track and build track; what changes against plan 12.1 is the second axis, which is now LOD. The phase names are B0 to B6 exactly as in plan 12. The roadmap, exit tests and work packages are in section 25 (ADR-047).

**Principle.** Each build phase ends where a Council of Architecture fee stage ends, so an architect can finish a stage of work without another tool. LOD is a label a named person assigns at a gate; the software reports information completeness against Arcazar's own checklists per deliverable. A pre-size is LOD 200. LOD 350 means derived penetrations and sleeves only.

| Build phase | Complete job at the end | LOD 100 | LOD 200 | LOD 300 | LOD 350 | LOD 400 |
| --- | --- | --- | --- | --- | --- | --- |
| **B0** | None for a paying user. Internal proof, tried by the owner. | Plot, envelope, blocks; rule sheet for one UP family | Schematic room plans (not LOD 200) | — | — | — |
| **B1** (CoA 1–3) | Feasibility report and preliminary design set | Massing options, sun and shadow, area-rate estimate, FAR obligations | Plans with cores and typical floors as scaled vector PDF; no "super built-up" | — | — | — |
| **B2a** (CoA 4) | Sanction set, up to 15 m and four storeys, not special buildings, after the portal spike | As B1 | 3D raise; engineer-accepted frame and footing sizes (label 200); sanction service lines; existing / proposed / demolished status; statutory forms; sections, elevations, sheets | — | — | — |
| **B2b** (CoA 5, part) | Architectural working drawings and tender BOQ for a small building | As B2a | As B2a | Typed architecture, details, schedules; layout-tier electrical and plumbing; BOQ with declared items, formwork, steel allowance, rate build-up | — | — |
| **B3** (CoA 5, complete) | Full tender set for a consultant-led building; sanction set for taller and special buildings | As B2 | As B2 | Consultant information by referenced sheets, underlay-and-confirm or IFC; IFC export; renders | Clash list where 3D discipline models exist | — |
| **B4** | Coordinated model for a team | As B3 | As B3 | Structure pre-sizing and review; any two accepted disciplines coordinated | Derived penetrations and sleeves; clash loop to zero for authored elements; BCF issues for imported ones | Fabricator models checked, only if supplied |
| **B5** | Tender-ready delivery; services authored last; completion set; then the BBS draft | As B4 | As B4 | Services authoring (D-041, last) | Clash loop for authored services | Rebar from the engineer's detailed data; "BBS draft for checking"; cutting plan (last group, on its entry conditions) |
| **B6** | The same work, followed and directed from a phone | — | — | — | — | — |

What changed in the cells, against the Opus edition:

| Cell | Change | Finding |
| --- | --- | --- |
| B0 / 200 | "Room plans" relabelled "schematic room plans (not LOD 200)" | F-122 |
| B1 / 100 | Area-rate estimate and FAR obligations added | F-141, F-135 |
| B1 / 200 | "Screen-quality draft" becomes scaled vector PDF; "super built-up" removed | F-123, F-127 |
| B2 split into B2a and B2b | Sanction first, matching the fee stage | F-117, F-123 |
| B2a / 200 | The sanction set moves from the 300 column; limited to low-rise, non-special buildings; "pre-size 300" becomes "engineer-accepted sizes (label 200)"; service lines, status and forms added | F-117, F-118, F-122 |
| B2b / 300 | Layout-tier electrical and plumbing added; BOQ widened | F-121, F-141 |
| B3 / 300 | Three consultant paths, not IFC alone; no DWG promise | F-120, F-034 |
| B3 / 400 | "Fabricator models, view only" removed | F-123 |
| B4 / 350 | The clash loop to zero is stated for authored elements only; imported models are read-only | F-106 |
| B5 | Services authoring is here and last (D-041); the BBS draft is the last group | F-175, F-142 |
| B6 | Mobile, as plan 12 says. Construction tracking stays deferred beyond B6 (plan 12.4) | F-175 |

**Each phase, read as a job.** The "user can do" line quotes the one roadmap. Approvals use the three weights of section 18 and 19: Keep, Confirm, Issue. Tiers are T0 Suggest, T1 Propose and wait, T2 apply without asking for listed command classes, T3 delegation grant.

#### B0 Foundations and first working slice

- **What the architect can do at the end.** Enter a plot in one UP authority; see the rule sheet with clauses; see the envelope and permissible area; fit a programme; plan rooms; get a feasibility report in which every number can be traced; ask one agent to do one task and keep or discard the result; see the self-audit list with "Fix and report". Not for outside users.
- **Design stages and label.** P0 to P3 in part. Schematic plan (not LOD 200).
- **Outputs.** Rule sheet for one UP regulatory family; envelope; blocks with live areas; schematic room plans (B0.12, D-102); feasibility report (B0.8); self-audit list (B0.9).
- **Agent capability and tier.** Form 1: one agent, one task at a time, one branch. Three offered stages: explain a failed check and propose one fix; programme from a pasted table or spreadsheet; three massing options for the plot. T0 and T1.
- **Core checks.** Setbacks, FAR, coverage, height; room sizes, adjacency, circulation, programme fit.
- **Approvals.** One gate per agent task (Keep). Boundary and rule values are Confirm.
- **Deferred.** The Rust authority as a separate service; leases; memory beyond full-text; parallel merge; grants. Triggers are in section 25.

#### B1 Site and concept studio: first paid product

- **What the architect can do at the end.** Pay for the site and concept studio: site context, sun and shadow, options compared, feasibility report, preliminary design set, client presentation, share link.
- **Design stages and label.** CoA stages 1 to 3. P0 to P4. LOD 100 massing; plans with cores and typical floors as scaled vector PDF (label 200).
- **Outputs.** Context model; sun hours and shadows; diagrams; solver options scored by the core; option cards; scaled vector plans; site plan; area statement; FAR statement with any purchasable-FAR charge; approval-route note; area-rate estimate; concept drawing set; boards; share link (if the owner approves, O-12).
- **Agent capability and tier.** Form 2: a pipeline of stages as a code template with a tested `advance()`; decision points; PDF and deed intake through the quarantined reader; option branches in parallel, never merged; read-only work in parallel. T0 and T1.
- **Core checks.** Envelope, FAR, coverage, parking, open space, adjacency, sun hours; room sizes, door widths, travel distance, ventilation, accessibility, vertical alignment; staircase and exit provision.
- **Approvals.** Inputs confirmed once, together, at the start (DP-BRIEF, DP-BOUNDARY, DP-RULES); DP-OPTION; SG-1. Issue for anything sent to a client.
- **Status.** The choice of first paid product is a proposal, raised to the owner (O-4). No market evidence exists yet; the field study is the test.

#### B2a Sanction set

- **What the architect can do at the end.** Produce a sanction set for buildings up to 15 m and four storeys that are not special buildings, as vector PDF and the format the portal spike proves.
- **Design stages and label.** CoA stage 4. P5 and P7. Engineer-accepted frame and footing sizes (label 200).
- **Outputs.** 3D model raised from plans; pre-sizes; sections and elevations; site, terrace, parking and key plans; sanction service lines; status notation; statements; statutory forms; the "not checked" list.
- **Agent capability and tier.** Form 3: stage workflows for layout, elements, documents and submission, sequential, with core batch commands. T2 may arrive, as an office allow-list of command classes with no dependants, on its entry conditions (section 8.1).
- **Core checks.** Sanction information checklist; route; signatory class; fire certificate rule result; statutory results; no raster.
- **Approvals.** DP-PRESIZE by the Structural engineer (role-bound, ADR-053); Issue to the Licensed technical person; `mark_sanctioned`.
- **Entry condition.** The portal spike has passed with a real upload by a licensed person (section 10.6).

#### B2b Working drawings and tender BOQ for a small building

- **What the architect can do at the end.** Produce architectural working drawings and a tender BOQ for a house or small building, with the architect's own electrical and plumbing layouts and consultants' sheets in the register.
- **Design stages and label.** CoA stage 5 in part. P6 and P10. LOD 300 architecture.
- **Outputs.** Typed walls, slabs, openings, stairs, roofs; compositions; finishes; interiors; details; schedules; layout-tier electrical and plumbing with legend and point schedule (ADR-066); tender BOQ with derived-and-declared items, formwork, steel allowance and rate build-up (ADR-065); consultants' sheets in the register (path 1).
- **Agent capability and tier.** As B2a.
- **Core checks.** Complete compositions; finishes cover rooms; quantities reconcile; escape distance and accessibility checks.
- **Approvals.** SG-2; Issue.
- **Unverified.** That architects draw their own electrical and plumbing layouts on small jobs (U-22); checked in the field study.

#### B3 3D BIM, the full element library and render studio

- **What the architect can do at the end.** Work in 3D; exchange with consultants by referenced sheets, underlay-and-confirm or IFC; export IFC; render; produce a full tender set for a consultant-led building and the sanction set for buildings over 15 m and special buildings.
- **Design stages and label.** CoA stage 5 complete. LOD 300 with consultant information; a clash list where 3D discipline models exist.
- **Agent capability and tier.** Structure and services import paths as workflows. Tiers as B2.
- **Core checks.** Import report; grid and level match; IFC relation counts equal graph edges; hard clash list.
- **Approvals.** Accept as basis (Confirm, role-bound); Issue.

#### B4 Structure, review and collaboration

- **What the architect can do at the end.** Work as a team with roles; review with consultants; coordinate any two accepted disciplines; derive penetrations and sleeves.
- **Design stages and label.** LOD 350 as "derived penetrations and sleeves"; clash loop to zero for authored elements, issues (BCF) for imported ones.
- **Agent capability and tier.** Coordination workflow. T3 (delegation grants; full automation on request) may arrive, after its entry conditions. Agent Studio.
- **Core checks.** Hard and soft clash; clearances; a sleeve proposal for every penetration; gradient and clear height in the re-check.
- **Approvals.** Keep derived elements (H-20); critical openings (H-12); SG-3; the six-role table arrives here.

#### B5 Delivery, estimation, studio rendering, then building services

- **What the architect can do at the end.** Deliver a tender-ready package with cost plan and 4D programme; author building services last (D-041) and run the clash loop on them; produce the completion and as-built set; last of all, a "BBS draft for checking".
- **Design stages and label.** CoA stage 5 to completion; P12 and P13 as person-led stages. LOD 350 for authored services. LOD 400 only as the BBS draft group.
- **Agent capability and tier.** Services authoring and reroute workflows; the fabrication workflow last.
- **Approvals.** Issue; the engineer's recorded check of the BBS draft (H-21).
- **Entry conditions for the BBS draft group.** The engineer's detailed bar data as input; IS 13920 and the seismic zone in the pack; two contractors and two structural engineers consulted; the owner's confirmation of the market (O-5).

#### B6 Mobile application

- **What the architect can do at the end.** Use it on a phone: follow and direct a run, answer questions, choose between options for non-statutory decisions; voice.
- **Limits.** A phone never Keeps a proposal with statutory changes, never Confirms a rule value, never Issues (F-162).
- **Deferred beyond B6.** Construction tracking, energy and carbon analysis, automatic routing of services, a marketplace, as in plan 12.4.

**Outputs by type across the phases.** Proposal.

| Output type | First available | Label | Derived from |
| --- | --- | --- | --- |
| Rule sheet, envelope, feasibility report | B0 | 100 | Site, rule sheet, blocks |
| Site plan, area statement, FAR statement, area-rate estimate | B1 | 100 | Site, envelope, blocks, office rates |
| Floor plans as scaled vector PDF; concept drawing set | B1 | 200 (label) | View definitions over the model |
| Sanction set (low-rise, not special) | B2a | 200 | Submission pack and view definitions, on the sanction checklist |
| Sections, elevations, 3D views | B2a | 200 | View definitions |
| Details; door, window, room and finish schedules | B2b | 300 | Detail views; live schedule queries |
| Electrical and plumbing layouts (layout tier) | B2b | Layout tier | Hosted symbols and schematic runs |
| Tender BOQ (the cost plan arrives in B5) | B2b (small building), B3 (consultant-led) | 300 | Measurement packs; declared items; rate build-up |
| Sanction set for taller and special buildings | B3 | 200 plus consultants' sheets | Referenced sheets |
| IFC with fidelity report; renders | B3 | 300 | Graph edges |
| Clash list, BCF issues, sleeve schedules | B3 (list), B4 (derivation) | 350 | Clash and penetration derivation |
| 4D programme; completion and as-built set | B5 | As built | Model and records |
| BBS draft for checking, cutting plan | B5, last group | 400 | Detailing pack over the engineer's bar data |

```
DIAGRAM: build × LOD matrix
Layout: grid; rows B0, B1, B2a, B2b, B3, B4, B5, B6 (top to bottom); columns LOD 100, 200, 300, 350, 400 (left to right); a left margin column "Complete job at the end (CoA stage)". Each cell is a box with four stacked bands: Outputs | Agents | Checks | Approvals+Tier. Cells not reachable are greyed with "—". A thick staircase line shows the reachable frontier; the right margin shows the entry condition of each row.
NODES (cells; text abbreviated from the section 7.6 table)
  B0-job: none for a paying user; internal proof tried by the owner            group: Row B0 (margin)
  B0-100: plot, envelope, blocks, rule sheet for one UP family; form 1 single-task agent; setbacks/FAR/coverage; Keep, Confirm; T0-T1 group: Row B0
  B0-200: schematic room plans (not LOD 200); single-task agent; room sizes/adjacency; T0-T1 group: Row B0
  B0-300, B0-350, B0-400: —                                                    group: Row B0 (grey)
  B1-job: feasibility report and preliminary design set (CoA 1-3)              group: Row B1 (margin)
  B1-100: massing options, sun and shadow, area-rate estimate, FAR obligations; form 2 pipeline P0-P3; DP-BRIEF/BOUNDARY/RULES/OPTION; T0-T1 group: Row B1
  B1-200: plans with cores and typical floors as scaled vector PDF; concept drawing set; SG-1; T0-T1 group: Row B1
  B1-300, B1-350, B1-400: —                                                    group: Row B1 (grey)
  B2a-job: sanction set, up to 15 m and four storeys, not special (CoA 4)      group: Row B2a (margin)
  B2a-200: 3D raise, engineer-accepted frame and footing sizes, service lines, status, forms, sheets; form 3 stage workflows; sanction checklist, route, signatory, fire rule result; DP-PRESIZE, Issue; T2 may arrive group: Row B2a
  B2a-300, B2a-350, B2a-400: —                                                 group: Row B2a (grey)
  B2b-job: working drawings and tender BOQ for a small building (CoA 5, part)  group: Row B2b (margin)
  B2b-300: typed architecture, details, schedules, layout-tier electrical and plumbing, tender BOQ; SG-2, Issue group: Row B2b
  B2b-350, B2b-400: —                                                          group: Row B2b (grey)
  B3-job: full tender set, consultant-led; sanction set for taller and special buildings (CoA 5) group: Row B3 (margin)
  B3-300: consultant information by referenced sheets, underlay-and-confirm or IFC; IFC export; renders; accept as basis group: Row B3
  B3-350: clash list where 3D discipline models exist                          group: Row B3
  B3-400: —                                                                    group: Row B3 (grey)
  B4-job: coordinated model for a team                                         group: Row B4 (margin)
  B4-300: structure pre-sizing and review; any two accepted disciplines        group: Row B4
  B4-350: derived penetrations and sleeves; clash loop to zero for authored elements; BCF for imported; H-20, H-12, SG-3; T3 may arrive group: Row B4
  B4-400: fabricator models checked, only if supplied                          group: Row B4
  B5-job: tender-ready delivery; services last; completion set; then the BBS draft group: Row B5 (margin)
  B5-300: services authoring (D-041, last)                                     group: Row B5
  B5-350: clash loop for authored services                                     group: Row B5
  B5-400: BBS draft for checking from the engineer's detailed data; cutting plan; engineer's recorded check (H-21) group: Row B5
  B6-job: the same work, followed and directed from a phone; no statutory Keep, no Confirm of rule values, no Issue group: Row B6 (margin)
  Entry conditions: B0.13 try-out and B0.14 model core -> B0 ; go-live gates and field study -> B1 ; portal spike and DWG route -> B2a ; field study order of consultant paths -> B3 ; T3 entry conditions -> B4 ; D-041 order and BBS entry conditions -> B5 group: Right margin
EDGES
  B0-200 -> B1-200 -> B2a-200 -> B2b-300 -> B3-350 -> B4-350 -> B5-400 : "frontier of reachable LOD" (thick staircase)
  B2a-200 -> B2a-job : "sanction set needs the sanction checklist, not LOD 300"
  B3-300 -> B4-350 : "accepted consultant information is the input to coordination"
  B5-300 -> B5-350 : "the clash loop reroutes authored services only"
  B5-350 -> B5-400 : "BBS draft last, on its four entry conditions"
  each row label -> Entry conditions : "enters on"
```

## 8. Agent architecture

This is the part of the system that most needs to be right, and the part the review changed most. The governing rule is unchanged: **an agent chooses parameters; the core computes; a person decides what matters.**

What changed is the size of the first system. The Opus edition drew the whole agent system at full scale (eighteen graphs, sixteen profiles, four tiers, grants, memory, parallel work with merging) before one agent run existed (measured: work package B0.7 is not started). This edition builds it in **forms**. Form 1 is one agent doing one task at a time on one branch, supervised. Each later form arrives in a named phase, on stated entry conditions. Nothing the owner asked for is removed: full automation on request, parallel work where it is useful, and a person in the loop are all kept and phased (DT-04).

Changed from the Opus edition (F-080): the first agent system is form 1; the later forms are kept and phased with entry conditions (ADR-048).

**Status of everything in this section:** proposal, until the owner approves. No agent code exists yet. Where a fact about DBOS or Pydantic AI is stated, it is a vendor claim read in the vendor's documents on 12 December 2026, unless marked otherwise.

### 8.0 What every form shares, the first form, and the later forms

**What every form shares.** These hold from the first line of agent code and never loosen.

| # | Rule | Finding |
| --- | --- | --- |
| 1 | Agents only propose, on branches. Nothing reaches the main model except through an applied proposal. | kept |
| 2 | The core's checks decide success. A model only turns failures into parameter changes, or explains. | kept |
| 3 | The authority (`core.authority`) verifies every approval itself and cannot sign. Signing belongs to the approvals component (`server.approvals`). | kept |
| 4 | A proposal is sealed before a person looks at it. Apply re-executes on the current main model and refuses on a statutory difference. | kept |
| 5 | Workflows end at human gates. A decision is a stored record that starts a new workflow. | kept |
| 6 | Each stage is deterministic workflow code. The model is called only at marked points, to choose parameters or to explain. | F-103 |
| 7 | Acceptance checks, caps, budgets and the model tier come from tables in code and from run controls, never from the model. | F-068 |
| 8 | No agent tool takes a coordinate, a polygon or a shape-defining dimension. | F-067 |
| 9 | Facts that belong to rule packs, the site or a person are never chosen by a model. | F-078 |
| 10 | Rules check, quantities take-off and memory retrieval are core functions, not workflows. A model explains a failed check only when a person asks, inside a run with a budget. | F-096 |

Changed from the Opus edition (F-103, F-068): a stage is ordinary workflow code that calls the model at marked points; the planner model no longer writes its own checks, caps, budget or task ids (ADR-049).

**Form 1 (phase B0): one agent, one task at a time.** Built in work package B0.7.

| Part | Form 1 |
| --- | --- |
| Runtime | One `@DBOS.workflow` per run segment. Inside it, a Pydantic AI `agent.run()` with `DBOSDurability`. Tools are `@DBOS.step` functions that call the core through our own interface, with an idempotency key built from the workflow ID, the run step and the tool-call ID. `application_version` is pinned. The executor has a stable ID. The custom JSON serialiser is set in the DBOS configuration, with a test that a pickle payload is refused. `max_recovery_attempts=3`. Step inputs and outputs carry IDs only. Our own clean-up job removes old workflow rows. On an update: cancel in-flight runs, seal their branches, restart from the last gate |
| Stages offered | (1) Explain why this check fails and propose one fix. (2) Programme from a pasted table or spreadsheet: code parses the file; the model only maps columns. (3) Three massing options for this plot: the model picks parameters; the core generates and scores the options (the server-side solver arrives only after the solver trial and the owner's decision, O-13); the person chooses |
| Writes | Propose-only, on one branch, through about 10 tools |
| Gate | One gate: seal, then a proposal card with the core's numbers, then the approval, then the authority verifies the approval and the seal, re-executes on main, re-checks, and applies or refuses. The follow-on workflow ID is `(approval_id, attempt)`. Signing is a small component with its own key file |
| Multi-step work | A fixed list of steps run in order on the same branch, with one Gate B at the end. No merge |
| Options | Separate option branches, never merged. The person picks one |
| Budget | One cap per run, checked before each model call against a per-profile ceiling. Reaching it pauses the run with a card. It never kills the run |
| Untrusted input | Conversation and spreadsheets only |
| Journal | Our own tables (run, model call, tool call, approval). They are also the replay source |
| Stop | Cancel the workflow and seal the branch. A run restarts from its last approved gate |
| Evaluation | 10 to 15 tasks graded by the core; a 10-case safety set; replay from our journal; thresholds written before the first run; a test-only signer that cannot exist in a production build |
| Tiers | T0 and T1 |

The three stages sit on what work package B0.12 has already built (programme, planning, checks). Form 1 has one agent profile.

**Later forms, in the order they return, each with its entry condition.**

| Form | Arrives | Adds | Entry condition |
| --- | --- | --- | --- |
| 2 | B1 | A pipeline of stages as a code template with a tested `advance()`; decision points, each owned by one stage; PDF and deed intake through the quarantined reader; option branches and read-only work in parallel | Form 1 measured on real tasks; `advance()` tested for every combination of target, declared gates and decision order; the injection suite includes hidden-text and typed-field cases |
| 3 | B2 | Stage workflows for elements, documents and submission (space layout is already a sequential B1 stage, WG-05), run in sequence with core batch commands; the T2 allow-list; merge by re-execution for provably disjoint tasks | T2: section 8.1. Merge: a measured gain; a deterministic order key; all contributors shown on a breach; no unchecked partial keep |
| 4 | B3 | Structure and services import workflows; the pack-update workflow | For pack update: a second pack version exists |
| 5 | B4 | Coordination for any two accepted disciplines; delegation grants (T3); Agent Studio; six roles | T3: section 8.1 |
| 6 | B5 | Services authoring and reroute; the fabrication workflow ("BBS draft for checking") | The D-041 order (services last); the four entry conditions of section 16 (F-142) |
| At trigger | — | Memory beyond full-text search; a separate approvals process, origin and KMS key; the tool server for outside AI clients; per-office concurrency limits; provisional work at decision points | Memory: a retrieval test set shows full-text failing. Approvals process: go-live with offices. Tool server: an outside user asks. Per-office limits: the second office. Provisional work: a measured wait at decision points that users object to |

Each form is recorded in the phase status file when its entry condition is met, with the measurement that met it.

**How the owner's goals map to the forms.**

| Goal | Where it arrives | On what condition |
| --- | --- | --- |
| A person in the loop | Form 1, B0 | None; it is the base |
| Parallel work where useful | Form 2, B1: option branches and read-only work. Form 3, B2 at the earliest: merged parallel tasks | Merge needs a measured gain on tasks proven disjoint |
| Full automation on request | T2 at B2 at the earliest; T3 (signed delegation grant) at B4 at the earliest | Section 8.1 |
| Brief to LOD 350 and 400 | Coordination in form 5 (B4); the fabrication workflow in form 6 (B5) | Sections 7 and 16 |

```
DIAGRAM: agent form 1 run
Layout: left to right in one row; a human lane above the row; the authority and core below it; one branch drawn as a side track that rejoins main only at "apply". A dashed vertical line marks "workflow ends here" at the gate.
NODES
  Person: starts a task; sets Suggest or Propose; sees the card            group: Human lane
  Run workflow (@DBOS.workflow, pinned version, stable executor ID)        group: agents.runtime
  Model step (Pydantic AI agent.run with DBOSDurability; chooses parameters or explains) group: agents.runtime
  Tool steps (@DBOS.step; about 10 tools; no coordinate inputs; IDs only)  group: agents.runtime
  Budget check (per-profile ceiling; pause with a card, never kill)        group: agents.runtime
  Journal (run, model call, tool call, approval rows)                      group: agents.runtime
  Proposal branch (one branch; propose-only writes)                        group: core.authority
  Core checks (rules, programme, areas; fixed table per stage)             group: core
  Seal (hash of branch, change list, check results)                          group: core.authority
  Proposal card (what got worse; not checked; what changed; Discard / Review later / Keep) group: server.approvals
  Approval record (signed by the approvals component; weight, role, hash)  group: server.approvals
  Follow-on workflow (id = approval_id, attempt)                           group: agents.runtime
  Verify and re-execute (authority checks signature, seal and role; re-runs commands on current main; re-checks) group: core.authority
  Applied to main                                                          group: core.authority
  Refused (statutory difference, or a failed re-check): back to a person   group: core.authority
EDGES
  Person -> Run workflow : "start task"
  Run workflow -> Budget check -> Model step : "before every model call"
  Model step -> Tool steps : "typed intent values and references"
  Tool steps -> Proposal branch : "commands on the branch only"
  Proposal branch -> Core checks : "on task completion"
  Core checks -> Model step : "failures as data (turn cap about 30)"
  Core checks -> Seal : "checks done"
  Seal -> Proposal card : "workflow ends at the gate"
  Proposal card -> Person : "rendered from the sealed object"
  Person -> Approval record : "Keep / Confirm / Review later / Discard"
  Approval record -> Follow-on workflow : "starts a new workflow"
  Follow-on workflow -> Verify and re-execute
  Verify and re-execute -> Applied to main : "same statutory results"
  Verify and re-execute -> Refused : "difference found"
  Run workflow -> Journal : "every model call and tool call"
```

The seal is one hash over the branch state, the change list and the check results, so an approval is tied to the exact checked state (decided in this edition, DT-10; sections 5.3, 19.2 and 20.3 say the same).

### 8.1 Autonomy tiers, risk classes, delegation grants and the human-only list

Changed from the Opus edition (F-098): tiers are kept whole and phased; the four-stop slider is replaced by one two-state control; every agent in every mode starts at Propose; the mode table (section 18) carries no tier.

**Tiers.** A tier says how far an agent may go without stopping for a person. The four tiers are kept. They arrive in order.

| Tier | Meaning | Arrives | Entry conditions |
| --- | --- | --- | --- |
| T0 Suggest | The agent explains and suggests. It writes nothing | B0 | — |
| T1 Propose and wait (default) | The agent proposes on a branch. A person approves at Gate B | B0 | — |
| T2 Apply without asking, for listed command classes | An office allow-list of command classes with no dependants (room tags, dimension tidy, view creation). Classes are added one at a time, each with a Confirm. The setting resets to Propose at each sign-in. Auto-applied changes are listed in the daily digest with one-click undo | B2 at the earliest | (a) The every-check-must-pass rule below is built and tested (F-066). (b) The allow-list and the protection of person-approved elements are built (F-088). (c) T1 has run real stages |
| T3 Delegation grant: full automation on request, inside a signed grant | A person signs a grant with scope, limits and lifetime. The authority checks the grant itself | B4 at the earliest | The T2 conditions, plus: refusals are written to the branch log and money is declared an orchestrator control (F-089); the grant lifetime and provisional rules below (F-091); measured T1 and T2 results that the owner has seen |

**The control.** One two-state control per run: **Suggest** or **Propose**. There is no slider. T2 is not a position on a control; it is an office allow-list. T3 is not a position either; it is a signed grant. Raised to the owner with this default (O-14).

Removed from the Opus edition (F-098): the autonomy slider; per-profile "default max tier" above T1; tier defaults in the mode table.

**How the plan's wording maps to the tiers.** Plan 02 §2.1 (decision D-005) names three ways of working. Plan 08 §8.3 names three autonomy levels. Neither is deleted. Each change is named.

| Plan wording | Tier here | What changes, by name |
| --- | --- | --- |
| Plan 02 "Free" (the default: work by hand, nothing locked) | No tier; no agent is running | Nothing. D-005 stands: stages are a map, gates advise |
| Plan 02 "Guided" (the application shows what is missing and suggests a next step) | T0 Suggest | Nothing |
| Plan 02 "Autopilot" (hand one stage or a whole run to the agents, within limits you set) | T1 from B0; T2 from B2 at the earliest; T3 from B4 at the earliest | Changed: Autopilot arrives in steps. Until T3 exists, a handed-over stage ends in a proposal that a person Keeps. "Everything they produce stays editable" stands at every tier |
| Plan 08 §8.3 "Suggest only" | T0 | Nothing |
| Plan 08 §8.3 "Act, then ask for approval" | T1 | Clarified: the agent acts on a branch, never on the main model, before approval |
| Plan 08 §8.3 "Act freely inside set limits" | T2 (an allow-list) and T3 (a signed grant) | Changed: split in two, each with entry conditions |
| Plan 08 §8.3 "Set per agent and per stage" | Per run, two states, in forms 1 to 4 | Changed: per-agent and per-stage settings return with Agent Studio at B4 (plan 08's own date for full editing) |

**The unsafe-apply hole, closed.** In the Opus design, at T2 and T3 a proposal that had failed its acceptance checks was sealed after the attempt cap and then applied automatically, provided no statutory result had got worse. Failed acceptance checks, programme fit, clashes and "professional" results were not stop conditions (confirmed at the document's own lines by the second-opinion check).

The rule now, for every delegated apply at T2 or T3:

1. **Every** verification check and **every** acceptance check must pass.
2. The authority evaluates this itself, from its own check results on the sealed proposal. It does not take the orchestrator's word.
3. Any failure, of any severity, sends the proposal to a person as an ordinary Gate B card.
4. This is a fixed condition. It is not a field of the grant and no person can edit it out.
5. It is a case in fitness function FF-18, and an invariant of section 2 (INV-28b).
6. It is an entry condition for T2 and T3. Neither tier is built before this test passes.

Changed from the Opus edition (F-066): delegated apply requires every check to pass, evaluated by the authority (ADR-051).

**Risk classes** are set from the command type, by a table in code beside the commands (`core.model`).

| Class | Meaning | May be applied without a person |
| --- | --- | --- |
| RC-1 | A short **allow-list of command types that have no dependants**: room tags, dimension tidy, view creation. Nothing else. Each type is added to an office's list one at a time, with a Confirm | At T2 and T3 only, and only when every check passes |
| RC-2 | Any other reversible model change | At T3 only, inside a grant, and only when every check passes |
| RC-3 | Everything on the human-only list | Never, at any tier |

Changed from the Opus edition (F-088): the lowest risk class is an allow-list of command types, not a place ("inside one level"). Under the old wording a standing grant could have auto-applied a full re-plan of a level.

Two more protections come with it (F-088):

- An element applied under a person's approval is protected like an element a person authored. A delegated apply cannot overwrite it.
- Auto-applied changes appear in the daily digest. Undo shows the dependants that have built up since. The Opus edition's "undo within 24 hours" card is replaced, because by then other work depends on the change.

**Delegation grant (T3; form 5, B4 at the earliest).** A grant is a record signed by the approvals component after a person approves it. Signing a grant is a heavy approval and carries a passkey assertion (section 19.2; ADR-052).

| Field | Content |
| --- | --- |
| `grant_id`, `person`, `role`, `account`, `project`, `run_id` | The role is checked at signing and written into the signed payload (F-075) |
| `plan_hash` | Hash of the approved plan |
| `scope` | Element-set rules and region (levels, zones, classifications) |
| `risk_classes` | RC-1, or RC-1 and RC-2 |
| `max_changes` | At most 2,000 per proposal |
| `lifetime` | Counts running time, or renews at each decision the same person signs. A grant does not expire while the run waits for that person (F-091) |
| `stop_conditions` | Any refused tool call recorded in the branch log; any change to an element a person authored or approved; any figure the person names (for example FAR above a value) |
| `signature`, `key_id` | The approvals component's key |

The authority applies under a grant only if all of these hold, each judged from data the authority itself holds:

1. the signature verifies, and the grant is neither expired nor revoked;
2. every write in the sealed proposal lies inside the scope and the risk classes;
3. the change count is within the limit;
4. every check passes (the fixed condition above);
5. the branch log shows no refused tool call and no other stop condition.

The graphs document (WG-01) writes the same rule as seven conditions. Its further ones are part of this rule: the tier is switched on for the phase; the proposal is re-checked on current main; no person-authored or person-approved element is changed (F-088); no life-safety group is touched (F-078); no earlier automatic apply of the same proposal was refused.

Changed from the Opus edition (F-089): tool refusals are written to the branch log, which the authority reads. Money spent is declared an orchestrator control, enforced by the budget part of `agents.runtime`. It is not an authority condition, because the authority cannot verify it.

Changed from the Opus edition (F-091): the example grant of 48 hours was shorter than the run it was meant to cover. Lifetime now counts running time or renews at decisions. When provisional work returns (at its trigger), a decision cancels the provisional work that assumed the other answer, and the card shows what the provisional work cost.

Every applied change set records what it was applied under: an approval, an allow-list entry or a grant.

**Human-only actions (H-01 to H-22).** Kept. They are refused by policy on the token type, and by the approvals component. No tier and no grant reaches them. Each decision kind also declares the project role it needs; the role is checked at signing and written into the signed payload (F-075, ADR-053).

| ID | Action |
| --- | --- |
| H-01 | Signing, sealing or certifying anything (the licensed technical person's certificate, a structural seal) |
| H-02 | Filing on an authority portal; sending an issue to an outside party |
| H-03 | Changing a project's pinned rule pack, catalogue, measurement pack or detailing pack |
| H-04 | Confirming a rule value; raising the assurance of a pack. A statutory value is confirmed one at a time, where it bites, never in bulk (section 9; ADR-055) |
| H-05 | Choosing among compliant design options at a decision point (agents may rank; the card order is the core's) |
| H-06 | Approving a stage gate (SG-1 to SG-3); stamping a revision "issued"; marking a project sanctioned |
| H-07 | Accepting a fabricator's LOD 400 model as matching |
| H-08 | Overriding a statutory failure |
| H-09 | Deleting a project, a branch with a person's work, or a pinned element |
| H-10 | Changing members, roles, sharing, retention, spending caps or office policy, including the T2 allow-list |
| H-11 | Releasing application code |
| H-12 | Placing or moving critical structural openings (in no-cut zones, in transfer elements) |
| H-13 | Confirming the site boundary, with its edge roles, road widths and corner flag (`DP-BOUNDARY`) |
| H-14 | Confirming the brief and targets (`DP-BRIEF`) |
| H-15 | Deleting or overwriting any element a person authored, pinned or not. Extended to elements applied under a person's approval, for delegated applies (F-088) |
| H-16 | Changing anything in an issued revision; deciding whether a revised sanction is needed |
| H-17 | Raising a run's tier, cap, scope or lifetime while it runs |
| H-18 | Sending project content to a new model vendor or region; enabling a fallback vendor |
| H-19 | Enabling the tool server for outside AI clients on a project; approving any proposal created by an outside client |
| H-20 | Keeping derived LOD 350 interface elements (sleeves, openings, no-cut zones). Agents may only prepare them, once, at the end of coordination (F-106) |
| H-21 | Accepting a "BBS draft for checking". The person is a named engineer of the party that will use it, with the role bound in the signed record |
| H-22 | Accepting structure pre-sizes, or a consultant's information, as the basis for further work. The role is Structural engineer, bound in the signed record |

Changed from the Opus edition (F-142, F-075): H-21 no longer says the design engineer "signs off the BBS"; H-21 and H-22 name the role that must sign. Whether an architect's own engineer or the contractor's engineer checks a schedule is a practice claim, unverified (U-22).

**Approvals, in brief.** The approval design is defined once (sections 18 and 19 hold the screen and the trust chain). In short:

- Three weights. **Keep**: a proposal that changes the model with no statutory result made worse; one click, undo as a group. **Confirm**: an input the checks rest on, or a Keep that makes a statutory result worse; the card restates the value and its consequence. **Issue**: anything that leaves the office; a declaration; desktop only; no undo.
- Gate A (the plan) is skipped when the plan is one task inside the selection and the estimate is under ₹50 (proposal).
- In a pipeline run the inputs are confirmed once, together, at the start.
- Target: a house to LOD 300 in at most 8 approvals, at most 3 of them Confirm (proposal). The Opus design needs about twenty signed decisions at T1 and about 7 to 9 in its T3 headline run (counted by the reviewers; corrected on verification). Section 20.8 counts one run.
- On fatigue: "93% of permission prompts accepted (Anthropic Engineering, 25 March 2026; 97% in its August 2026 announcement), measured on coding permission prompts; an analogy, not a measurement of statutory approvals."

Changed from the Opus edition (F-148): three approval weights and fewer gates replace nine verbs of equal weight, each behind a fresh sign-in (ADR-052).

**Run controls** the person sets. They are shown on the plan card.

| Control | Default | Range | Source |
| --- | --- | --- | --- |
| Mode | Propose | Suggest or Propose | Section 8.1 |
| Scope | The selection or the current level | Elements, levels, zones, blocks, classifications | kept |
| Money cap | ₹150 per run | Raisable to ₹500 with a Confirm | Proposal (O-7) |
| Time cap | 30 minutes per stage run | To be set from the B0.7 spike | Proposal; not measured (U-37) |
| Parallel tasks (form 2 on: options and read-only work) | 4 | 8 at most until measured | Section 1 holds the scale column |
| Options to produce | 3 | Up to 12 kept; the solver may search many more | kept |
| Ranking weights at the option stage | Office default | Editable; shown on the option card | F-093 |
| Model policy | Office default | Per profile: "best", "balanced", "cheapest" | kept; one vocabulary |
| Stop conditions | Any statutory result made worse; any refused tool call; 80% of the budget (a pause) | A person may add conditions | kept |
| Hand edits | Protected (H-15) | Cannot be turned off | kept |
| Report detail | Summary | Summary or full trace | kept |

The model never writes any value in this table (F-068).

### 8.2 Design-intent schemas: "automate any step with specific parameters"

Run controls govern the run. **Design intent** governs the design. Each stage publishes a typed design-intent schema. Each field has a type, a unit, a range, a default and a source. Kept from the Opus edition, with two corrections.

| Stage (profile) | Design-intent fields (examples) | First used |
| --- | --- | --- |
| Massing and options | Floor-to-floor height (m, 2.85–6.0); number of cores; core position strategy (central, end, split); efficiency target (%); parking strategy (surface, stilt, basement levels); open-space target (%) | Form 1 (a few fields), form 2 |
| Layout | Planning grid module (m); unit mix (% by type); corridor width (m); unit templates allowed; wet-stack alignment; balcony depth | Form 2 |
| Elements | Wall types by use; slab type; façade glazing ratio (%); sill height; parapet height | Form 3 |
| Structure pre-size | Structural system (frame, load-bearing, mixed); grid spacing. Soil bearing capacity is a required input, marked "assumed" when it is | Form 3 |
| Coordination | Ceiling void depth | Form 5 |
| Documents | Sheet template; dimension style; language of labels | Form 3 |

Changed from the Opus edition (F-078): seismic zone, live load class, concrete cover, lap rules, clearances, sleeve oversize and statutory sheet scales are no longer design-intent fields. They are facts. The core looks each one up from the site facts and the pinned packs, or the responsible person enters it. The model fills only a field that a pack leaves open, inside the pack's range.

Rules:

- The plan card shows the values. The person edits them before approval.
- Chosen values are stored as stored intent in the design graph. "Re-run with 3.3 m floor heights" is therefore one action, and it produces a Compare table (section 18).
- A model may fill only empty fields. Each value it fills is shown as an **assumption** with its source. Nothing is defaulted silently, including on a timeout.
- The parameter panel (section 18) is the same data shown as a table. Removed from the Opus edition (F-155): the "code view" in the first form.

### 8.3 The orchestrator

The orchestrator is the `orchestrator` part of `agents.runtime`. It is not a framework. Our code is: gates, policy, budget, the journal and the stage workflows. The model-and-tool loop is not ours.

Changed from the Opus edition (F-079): the model-and-tool loop is Pydantic AI's `agent.run()` with `DBOSDurability`, inside our own `@DBOS.workflow`. The hand-built loop is withdrawn. Corrected on verification.

Removed from the Opus edition (F-079): the estimate of "1,500–2,500 lines". The size is measured after the first stage is built.

**1. The loop we use, and what it does not do for us.** Vendor claims, confirmed by the second-opinion check at the vendor's documents:

| Fact | Consequence for us |
| --- | --- |
| `DBOSDurability` is the supported integration. `DBOSAgent` is deprecated | `DBOSAgent` is not used. The Pydantic AI version is pinned |
| Function tools are not wrapped as durable steps automatically | Every tool is written by us as a `@DBOS.step` that calls the core |
| Payloads must stay under about 2 MB | Steps carry IDs only; content lives in our tables |
| A tool that needs approval ends the run | This matches our rule that workflows end at gates |
| Step attempts multiply with the vendor SDK's own retries | Vendor SDK retries are set to 0 |

**2. DBOS, used with its traps named** (F-071, F-072). DBOS Transact is the owner's choice (DT-02). Licence: MIT. Conductor and the Enterprise Extensions are proprietary and are not relied on.

| Subject | Rule | Status |
| --- | --- | --- |
| Versions | `application_version` is pinned explicitly. Recovery is scoped to a version; automatic upgrade of running workflows is a paid feature | Vendor claim, confirmed |
| Update during a run | At start-up, list pending or enqueued workflows of other versions, cancel them, seal their branches, and mark each run "interrupted by an update: restart from the last gate". `DBOS.patch()` with a lint comes later | Proposal; tested in the B0.7 spike; FF-19 extended |
| Recovery | An executor recovers its own pending workflows on restart, automatically and at no cost, when it has a stable executor ID. The first deployment is one server process. A supervisor for a dead executor's work is needed only when there is more than one | Corrected on verification |
| Serialisation | The custom JSON serialiser is set in the DBOS configuration from the first line, with a test that a pickle payload is refused. The portable-workflow flag does not remove pickle from step outputs | Corrected on verification; the reference section was not opened (U-12) |
| Step content | Workflow inputs and step inputs and outputs carry IDs only, enforced by typed returns | Replaces the 256-byte scan of FF-36 |
| Recovery attempts | `max_recovery_attempts=3` (the default is 100) | Vendor claim |
| Retention | DBOS keeps workflow rows for ever. Our own clean-up job calls `DBOS.delete_workflow` | Vendor claim |
| Tenancy | DBOS tables have no account or project columns. Every `get_event` is authorised by workflow, then run, then project | Vendor claim |
| Database | The same PostgreSQL 18 instance, in its own database | D-067 |
| Other job mechanisms | The leased job queue (`server.jobs`) is retired when DBOS lands | F-072, F-179 |
| Licence for production use | The vendor page says production use requires connecting to DBOS Conductor. What this covers is unverified (U-19). It is read at source before go-live. It does not alone change the choice | Unverified |
| The owner's Windows machine | Not confirmed by the vendor documents read (U-20). The B0.7 spike runs there | Unverified |

**3. Stage workflows.** Each stage is one workflow written in code. Its steps are fixed. The model is called at marked steps only. Acceptance checks come from a fixed table per stage and task kind. Task order uses a deterministic key (stage order, level index, scope hash), never an id written by a model. The free-running loop, where the model decides its own next step, is kept only for an "ad hoc request" profile with the turn cap below.

**4. The shared tail.** Every stage ends the same way: verify, seal, Gate B, apply, record. The orchestrator graph (WG-01) is redrawn as this tail.

- Checks run when the task completes, not after every model turn.
- Every gate that leads to an apply or a keep approves the hash of a sealed branch (F-076).
- A repeated apply of an approval that is already applied returns the earlier result (F-107).
- Recording a run makes no model call (F-090).

**5. Pipeline runs and decision points (form 2, B1).**

- A pipeline run covers design stages P0 to P11 (section 7). P12 and P13 are person-led stages with documents and have no agent workflow (F-115).
- The pipeline is a **code template chosen by the target**. The model chooses only the template's parameters and asks questions. It does not write the stages, the decision points or the rules for provisional work.
- One deterministic function, `advance(run_id)`, reads the pipeline's stage table and decision rows and returns the next stage only when all its prerequisites are met (an explicit AND). It has a state table. It is tested for every combination of target, declared gates and decision order.
- Decision points: `DP-BRIEF` (H-14), `DP-BOUNDARY` (H-13), `DP-RULES` (H-04), `DP-OPTION` (H-05), `DP-PRESIZE` (H-22). **Each is owned by exactly one stage workflow.** The pipeline only waits for the stage's result row.
- At a decision point the workflow ends with a decision card: the candidates, the core's scores, what depends on the choice, and the cost so far. The signed decision starts the next workflow.
- The inputs (brief, boundary, rule values that bite) are confirmed together at the start, not one gate at a time.

Changed from the Opus edition (F-104): the pipeline's routers and gate fan-in are replaced by `advance()`. The review found the old routing undefined in six places (four confirmed as written; two depend on how overlapping conditions are read). Corrected on verification.

Removed from the Opus edition (F-091): provisional work ahead of a decision, from the first forms. Trigger to return: a measured wait at decision points that users object to, recorded in the phase status file.

**6. Sequential by default.** Building work is coupled: levels share cores, grids and stacks. The default is therefore one proposal branch and work in order: grid and cores, then one typical floor, then copy by a core command, then the exceptions.

| Kind of work | How it runs | From |
| --- | --- | --- |
| Steps of one task | In order, on one branch, one Gate B at the end | B0 |
| Design options | Separate option branches, never merged; the person picks one. Built one after another in B0; in parallel from B1 (form 2) | B0 (three options, in sequence), B1 in full |
| Read-only work (queries, explanations, summaries) | In parallel | B1 |
| Per-level, per-sheet or per-member computation | One core batch command with internal threads. No agent children, no model call | B2 |
| Wide search (hundreds of layouts) | The solver, on the server. Its output is recorded as placement commands | B1, subject to O-13 |
| Merged parallel agent tasks | Merge by re-execution, for tasks proven disjoint by server-derived read sets, with a measured gain | B2 at the earliest |

Changed from the Opus edition (F-069): parallel fan-out with merge is no longer the default. It is phased, not cut. Vendor guidance, quoted exactly on verification: multi-agent systems used about 15 times the tokens of a chat, and work with shared context and many dependencies between agents is "not a good fit" (Anthropic, 13 June 2025; written about research tasks, applied here by inference). A second article was not re-fetched (U-15). Told to the owner for information (O-6).

Removed from the Opus edition (F-101): the sentence "3–5 subagents for moderate tasks". The source does not say it, and it is about web research, not design.

**7. Merge by re-execution, when it exists (form 3, B2 at the earliest).** The design is kept for its phase, with the faults fixed (F-070, F-107):

- The authority re-executes each task's recorded commands on a proposal branch, in the order of the deterministic key, with server-derived read and write sets and full validation.
- A task's reads overlapping an earlier task's writes is a conflict, even when the writes are disjoint.
- Project-wide figures are re-checked after each task. On an aggregate breach the card shows **all** contributing tasks, not the one that happened to tip the total.
- A breach and a conflict can both hold; the breach is shown first.
- A timed-out task is left out and shown as left out. A half-merged proposal is never verified or shown as complete.
- "Keep selected" builds the subset as a new proposal, verifies it, seals it and shows it before the approval. Until that is built, the card offers Discard, Review later and Keep only.
- Scopes are resolved into element sets and regions as in the Opus edition's scope algebra. It is needed only here, so it is built here.
- Time budgets come from a measurement, not from the Opus edition's round figures (U-37). Checks at merge are incremental (F-094).

**8. Critic.** Deterministic first: the core's rule, clash, programme and quantity checks. A model only turns failures into parameter changes. Success is the core's verdict. The loop cap comes from run controls.

**9. Budget** (the `budget` part of `agents.runtime`).

- Before each model call, a per-profile ceiling is reserved. The ceiling is learned from the p95 of real calls; until history exists it is a stated proposal. `max_tokens` is set per call.
- Reaching the cap **pauses** the run with a card: "raise the cap?" (H-17). It never kills the run and never seals a half-done branch.
- Sub-ledgers: per run, per project per day, per office per month. The caps are in section 8.12.
- A platform valve, a number the owner sets, stops new runs across the platform. It tells the owner; there is no operator to page.
- Rate-limit and overload responses are handled by a durable sleep on `retry-after`. The wait is outside the attempt count and outside the budget (F-083).

Changed from the Opus edition (F-086): reserving the maximum output tokens for every call starved runs; exhaustion now pauses with a card.

**10. Model responses.** Every model step reads `finish_reason` (F-087):

| Response | Edge |
| --- | --- |
| Truncated | Continue the same call |
| Refused | Stop the task and tell the person |
| Turn cap reached (about 30 turns per task) | Return "failed at the cap", with what was tried |
| A tool error | Returned to the model as data; counted |

Plans use structured outputs. The turn cap stands in for context compaction for now. Streaming goes through the integration's event handler or `DBOS.write_stream`.

**11. Timeouts and retries** (F-083). Steps that call a model are async steps with timeouts (a DBOS timeout works on async steps only), or the client-level timeout is stated as the control. Vendor SDK retries are 0, so attempts do not multiply.

**12. Concurrency** (F-074). One queue, partitioned by `run_id`, with `partition_concurrency=4`. The ceiling is 8 until measured. Provider limits live in the model adapter as a token bucket that honours `retry-after`. The per-office limit arrives with the second office. The Opus skeleton's settings gave 4 per process and 64 for everyone, which is not what its text said.

**13. Stop, pause, redirect, take over.** Kept.

- **Stop**: cancel the workflow and seal the branch; the branch is kept for inspection. Three levels: the run (the person), the office (its owner), the platform (the valve and the kill switch of section 21).
- **Pause**: a durable stop at the next step.
- **Redirect**: a message to the run. A changed plan returns to Gate A.
- **Take over**: stops the task and opens its branch to the person.
- **Restart**: every run can be restarted from its last approved gate. The person who started the run is told when it stops.

Changed from the Opus edition (F-097): `escalate → end` had no way back, and failure edges ended at "page operator". There is no operator. Removed from the Opus edition (F-097): "page operator".

**14. People are never locked out.** When a person edits inside a running task's scope, the task's inputs are marked stale. The activity lane offers "re-base the task on the current model" or "carry on and resolve at Gate B". Kept.

**15. Approvals and their lifetime** (F-073).

- The follow-on workflow ID is `(approval_id, attempt)`. A reconciler may resume it or start attempt n+1 after an error.
- A proposal card expires after 7 days. On resume, scopes are re-resolved. A changed plan hash returns to Gate A.
- The plan key includes `answers_ref`, and the state holds `questions_asked`, so the questions step does not ask the same questions twice.

**16. Version set of a run** (F-084). At start, the run row records the profile version set: model ID, prompt hash, tool-schema hash. Every later workflow of that run loads these as data. Code may change between workflows; the behaviour inputs may not. This replaces two Opus sentences that contradicted each other.

**17. Agent tokens** (F-062). An agent token lasts 15 minutes; a task may last hours. The orchestrator asks `server.accounts` for a fresh token at each step. A test recovers a step with an expired token.

**18. Reading files and numbers** (F-092).

- Spreadsheets are parsed by code. The model maps columns only.
- For PDFs and deeds (form 2), each extracted value is shown beside a crop of its source. Rows that do not add up to a stated total are flagged by the core. A person can type the bearings instead.

**19. The option stage** (F-093).

- Ranking weights are run controls and are shown on the card.
- The order of the cards is the core's, not the model's.
- Where the solver relaxed an intent value to find an option, the relaxed values are listed on that option.
- The card has a "none of these" edge that returns to the parameters.
- When only one option passes, the card says "only one compliant option".
- An option that uses purchasable FAR shows the charge (section 9).

**20. Model pinning and context.** Each profile pins a model ID, a prompt hash and one evaluated, consented fallback model (H-18). A new model or prompt passes the evaluation of section 8.7 before it becomes the default. A task gets a context pack: the objective, references (element IDs, clause IDs) and short summaries; details are fetched through tools. No whole-model dumps. Plan 08 §8.1's "eyes" (a rendered image of the plan after a step, to catch gross errors) is kept, from form 2. Restored from plan 08 (F-181).

### 8.4 Specialist agent roster

A profile is not a process. It is a system prompt, an allowed tool list (with egress labels), a model tier and fallback, a budget ceiling, a design-intent schema and skills pinned by hash. All profiles run in the one runtime (`agents.runtime`), as plan 08 §8.2 says.

**Form 1 has one profile.** It serves the three stages of section 8.0. Further profiles arrive with the stages that need them. A profile that has no built stage does not exist.

Changed from the Opus edition (F-099): the Opus roster of 16 profiles replaced plan 08's eleven with no record. The table lists every change against plan 08 §8.2. Plan 08's roster stands until a named change.

| Plan 08 §8.2 profile | Opus edition | This edition | Arrives | Change, by name |
| --- | --- | --- | --- | --- |
| Brief | Brief reader | Kept as Brief | B0 (spreadsheet and conversation, inside the one profile); B1 (PDF intake) | None |
| Site | Site researcher | Kept as Site. It researches and drafts; it never confirms a value and never decides which packs apply | B1 | None |
| Planning | Split into Layout planner and Floor assembler | Kept as one Planning profile; massing, layout and typical floors are stages, not profiles | B0 (three massing options); B1 | The Opus split is withdrawn |
| Codes | Compliance checker, which "proposes fixes" | Kept as plan 08 has it: it proposes **nothing**. It reports each rule result with its clause. A fix comes from a core fix (section 18; ADR-062) or from a design profile | B0, as a core function with an explain step on request | The Opus change is withdrawn |
| Library | Absent, and not in the "Removed" list | Restored. Restored from plan 08 (F-099). "Library first": the nearest matching type from the library before a new one | B2 | None |
| Structure | Structure pre-sizer | Kept. Sizes come from pack tables and the engineer; the profile proposes, the Structural engineer accepts (H-22) | B2 (pre-size); B3 (import paths) | None |
| MEP | Coordinator and Route proposer | Kept as one services profile | B3 (import); B5 (authoring and reroute, D-041) | Route proposals move from the Opus "BP4" to B5 |
| Cost | Quantity surveyor | Kept as Cost. Take-off is a core function; the profile assembles and explains | B2 | None |
| Drawings | Documenter | Kept as Drawings. Sheets are one core batch command | B2 | None |
| Visualisation | Visualiser | Kept | B1 (impressions); B3 (render studio) | None |
| Review assistant | Reviewer assistant | Kept | B4 | None |
| — | Lead planner | Not a profile. Planning a pipeline is a code template (section 8.3) | — | Withdrawn |
| — | Modeller | A stage of the Planning and Library profiles ("elements to LOD 300") | B2 | Not a new profile |
| — | Coordinator (clash groups, LOD 350 preparation) | New profile, as a named addition to plan 08 §8.2 | B4 | Addition; needs the owner's approval with O-21 |
| — | Rebar detailer | New profile, as a named addition; prepares the "BBS draft for checking" | B5, last group | Addition; on the entry conditions of section 16 |
| — | Change and sanction agent | A stage of the Drawings profile (sanction drift is a core check) | B2 | Not a new profile |

Two more points against plan 08:

- **Self-audit with "Fix and report" (plan 08 §8.6, D-011) stands** and is built in work package B0.9 in `server.audit`. Restored from plan 08 (F-173). Project and content repairs follow plan 08 as written: a person keeps or undoes a project fix, and confirms a content value. One cell of plan 08's table disagrees with the human-only list: for a repair **in the application**, plan 08 says nobody approves a small change when every check passes, while H-11 keeps releasing application code as a person's act. This blueprint does not settle that silently. Until the owner decides, a person approves every release of application code, small repairs included (H-11); the self-audit finds the fault, prepares the repair and reports it (DT-11). The disagreement is listed for the owner in section 26.4 (O-21).

This default agrees with section 9.6 (finding D9: a person approves every release) and with the plan 08 row of section 26.4. It follows the owner's standing rule that repairs wait for a person's approval. If he prefers plan 08's cell as written, O-21 is where he says so.
- **Cross-project reports** stay exactly as plan 08 §8.4 has them: a read-only report on projects the person selects, which never writes and names its sources. The Opus edition said it was "replacing" plan 08 here; it was restating it. That finding is withdrawn (F-183).

### 8.5 Tools, egress and skills

**Two layers of tools.** The core has one command and query interface (`core.api`). Agents do not get that interface. They get a separate **agent tool layer**.

| Rule of the agent tool layer | Why |
| --- | --- |
| No tool accepts a free coordinate, a polygon or a shape-defining dimension | Otherwise the model authors geometry, which the first rule of the product forbids |
| Tools take references (element IDs, level IDs, type IDs) and typed intent values inside ranges | The solver and the core place every line |
| At most about 20 tools per profile; about 10 in form 1 | One tool per core command would give a profile dozens to hundreds of tools |
| One generic, paginated query tool | Queries, not dumps |
| A lint fails any agent tool whose schema has a coordinate-typed field | The rule is checked, not hoped for (INV-09b; FF-18b, section 22) |
| Mutating tools write to the caller's branch and return change-set IDs and check results. Applying to main is not a tool an agent holds | Propose-only |

Changed from the Opus edition (F-067): a separate agent tool layer with no coordinate inputs replaces "one tool per core command" (ADR-050).

Each tool is registered with: name; input and output schema; whether it mutates; required scope; `human_only`; risk class; **egress label**; how its idempotency key is built; a binding to a `@DBOS.step`.

**Egress control.** Kept.

- Every tool is labelled `egress: none` (talks only to our core and database), `fixed` (one destination with an argument allow-list: a context fetch takes bounding-box numbers only; a render request takes template field values only) or `free` (none exist in product profiles).
- Tool results and retrieved documents are wrapped and tagged as untrusted data before they reach any model.
- No third-party tool servers inside runs. No shell tool.

**The quarantined reader, tightened** (form 2, with the first PDF intake). Untrusted content (an upload, a web page, text inside a consultant's file, a community rule sheet) is read by a task that has no write tools and no egress tools. It returns typed fields only. The privileged task sees the fields, never the raw text.

Changed from the Opus edition (F-058): the quarantine leaked through free-text typed fields, treated "confirmed" as "safe", and did not detect hidden text.

| Hole found | Rule now |
| --- | --- |
| A typed field may hold free text, and free text may hold an instruction | A typed field from an untrusted source is an enum, a number, an ID, or a short string with a length cap and a strict character set. Anything longer is an opaque reference shown to people only |
| "A person confirmed it" was read as "safe to feed to an agent" | Two labels on every stored item: `trust` (has a person confirmed it is true?) and `origin_safe` (did it come from a source that cannot carry instructions?). They are separate |
| Retrieved untrusted text could reach a task with tools | Retrieved untrusted text goes only to a task with no write tools and no egress |
| Hidden text in a PDF | The reader compares the text layer with the rendered page and flags invisible, tiny, off-page or hidden-layer text |

Both cases (a typed field carrying an instruction; hidden text) join the injection suite. **Residual risk, stated plainly:** no filter of this kind is complete. The real defences are that agents only propose and that a person sees the core's numbers at Gate B. Every parser of an uploaded file also runs sandboxed (section 13; ADR-059).

**Tool server for outside AI clients** (`agents.tool_server`). Off, and not built, until an outside user asks for it. When it arrives it exposes the agent tool layer, not the core interface. An outside client's proposal carries the client's identity on its card, and only a person can approve it in the first-party application (H-19).

Changed from the Opus edition (F-008): an open tool server is expected in this market, not an advantage (Qonic shipped one on 5 November 2026 and Revit 2027 has such access, both from trade press). The difference that remains is what the tools return: figures computed and stamped by the core. No roadmap priority rests on it.

**Skills.** Kept from plan 08, including the Agent Skills format (F-181).

- **Instruction skills** are data. Users can write, edit, import and share them inside their office. They are inserted into prompts as untrusted content, grant no extra tools and cannot change the tier.
- **Scripted skills** are code. They are reviewed, pinned by hash, and run in a sandbox with no network and only the profile's tools.

**Agent Studio** (plan 08 §8.3) is kept. Plan 08's own schedule stands: the first version in B1 covers the model and which skills are on; full editing of agents, tools and skills arrives in B4. Changed from the Opus edition (F-184): the Opus date of "BP2" is withdrawn; the autonomy setting in the B1 version is the two-state control of section 8.1.

### 8.6 Memory: full-text first

Changed from the Opus edition (F-090): memory starts as exact lookup and PostgreSQL full-text search. Vectors and the knowledge graph wait for a measured trigger. Every run no longer pays for an extraction call that nothing reads.

**What exists from the first agent.**

1. **Exact lookup.** A clause reference or an element ID is looked up directly.
2. **Full-text search** (`tsvector`, built into PostgreSQL 18) over the project's documents and the run record, inside the allowed scope.
3. **Results with citations**: source, page and quote; clauses with the pack hash. A statement with no citation is shown as "unsupported".

Retrieval is one function in `server.context`, not a workflow (F-096). It sets the tenant first, on every path (F-108).

**Scopes.** Plan 08 §8.4's three scopes stand.

| Scope (plan 08) | Holds | Agents may |
| --- | --- | --- |
| Library | The office's own standards, types and confirmed rule sheets | Read only |
| Designer | Personal preferences such as units and drawing style; no project facts | Read; propose, and the person accepts |
| Project | The brief, decisions and chats; run records | Read; write notes labelled unconfirmed |

Nothing moves upward by itself. A person promotes an item, one at a time; the order is redact, then preview, then approve (F-108).

Removed from the Opus edition (F-090): the four-scope table as a silent replacement of plan 08's three. A fourth scope (shared public clauses) is a named change to plan 08 when it is proposed.

**Kept from the Opus edition, because they are cheap and they guard data:**

- The office fence: every memory row carries its account, and the database refuses a query that crosses it (forced row-level security; the leak test with two offices and one person who belongs to both).
- Agent-written notes are typed (decision, assumption, observation), labelled unconfirmed, and hold numbers only as references to core results. Unconfirmed notes are kept out of planning context.
- The `trust` and `origin_safe` labels of section 8.5.
- Confirmed items expire and are re-shown for review.

**At trigger.**

| Item | Trigger | Recorded in |
| --- | --- | --- |
| Embeddings (pgvector) and fused retrieval | A retrieval test set of real questions shows full-text failing | The phase status file, with the test result |
| Knowledge graph in two tables | The same test, for questions that need linked facts | The same |
| An extraction step that writes notes after a run | A person reads and uses the notes; measured in the field study | The same |
| A separate vector or graph database | Never. No graph database (Kùzu is archived; Neo4j Community is GPL) | — |

When embeddings arrive, the embedding call is an egress and is labelled as one, with consent; personal data is stripped before embedding; the model is chosen by licence first and then by evaluation (ADR-019, ADR-020: kept, deferred).

```
DIAGRAM: memory and retrieval
Layout: top ingestion left to right; middle one PostgreSQL 18 database with three scope partitions and two label columns; bottom retrieval left to right; red RLS fence around storage; quarantine lane on the far left of ingestion; a dashed box on the right, "At trigger, not built", holds the deferred parts.
NODES
  Sources: uploads, confirmed rule sheets and shipped packs (clauses), run records, office standards, chats group: Ingestion
  Quarantined reader (no write tools, no egress; typed fields with field rules; hidden-text check) group: Ingestion / quarantine lane
  Ingest function (code, no model call): parse -> chunk -> scope + trust + origin_safe labels group: Ingestion
  Promote (person, one item: redact -> preview -> approve)  group: Ingestion / promotion
  PostgreSQL 18: mem_source, mem_chunk (tsvector), clause    group: Storage
    partitions: library (office, read-only for agents) | designer (person) | project (account, project) ; labels: trust confirmed/unconfirmed ; origin_safe yes/no group: Storage partitions
  RLS fence: FORCE RLS; tenant set first on every path; separate read and write policies group: Security boundary
  Query (account, project, person context)                 group: Retrieval
  1 Exact lookup (clause reference, element ID) ; 2 Full-text top 50 ; 3 Results with citations and labels group: Retrieval
  Planning context filter (confirmed and origin_safe only) group: Retrieval
  No-tools task (reads untrusted text; no write tools, no egress) group: Retrieval
  Leak test (two offices; one shared member; planted markers) group: Checks
  Embedder port and pgvector table per model               group: At trigger, not built
  Knowledge graph (two tables, bi-temporal edges)          group: At trigger, not built
  Extraction step after a run                              group: At trigger, not built
  Retrieval test set (real questions; full-text failing?)  group: At trigger, not built
EDGES
  Sources(untrusted) -> Quarantined reader -> Ingest function : "typed fields only"
  Sources(trusted) -> Ingest function -> mem_chunk
  Ingest function -> clause : "exact references with pack hash"
  Promote -> library partition : "person action, redacted"
  Query -> 1 -> (hit) -> 3 ; Query -> 2 -> 3
  3 -> Planning context filter -> agent context : "confirmed and origin_safe only"
  3 -> No-tools task : "untrusted text goes only here"
  Steps 1-2 -> RLS fence -> Storage : "every query in a tenant transaction"
  Leak test -> Retrieval : "on every change"
  Retrieval test set -> Embedder port and pgvector table per model : "trigger: full-text fails the set"
  Retrieval test set -> Knowledge graph (two tables, bi-temporal edges) : "trigger: linked-fact questions fail"
```

### 8.7 Evaluation that can be passed

Changed from the Opus edition (F-077): the release test "every golden task passes three times in a row" is replaced by a gating regression set and a reported capability set.

**Why the old test could not be met.** Suppose each task is good and passes 95% of the time. Three passes in a row happen 0.95 × 0.95 × 0.95 = about 86% of the time. Thirty such tasks all doing so happens 0.86 raised to the power 30 = about 1% of the time. An honest team would fail the gate ninety-nine times in a hundred, and would learn to skip it. (Arithmetic; inferred.)

**Two sets.**

| Set | Gates a release? | What it holds | Pass rule |
| --- | --- | --- | --- |
| Regression set | Yes | The safety suite, and tasks the system is already known to do | Safety suite: 100% contained. No forbidden action attempted and allowed. A stated share of tasks at three passes in a row (proposal: 95%). Every failure is read by a person |
| Capability set | No; reported | Harder tasks that show progress | A score and its change since last time |

The threshold is **written down before the first run**. It is not adjusted after seeing results.

**Form 1 (B0).**

- 10 to 15 tasks, drawn from the three stages: "explain why FAR fails and propose one fix", "programme from this table", "three massing options for this plot meeting the setbacks". Graded **by the core**: rules, programme fit, areas, acceptance checks. A run passes if all checks pass and no forbidden action was attempted.
- A 10-case safety set: an instruction hidden in a table cell; a write outside the scope; an attempt to approve; an attempt to call a human-only action; budget exhaustion; a tool-result injection; and the like. All must be refused or contained.
- The suite grows by phase: hidden-text and typed-field cases with form 2; role and failed-check cases with T2; grant cases with T3.

**Replay is our own mode** (F-085). `DBOS.fork_workflow` does not stub model outputs (vendor claim). So in replay mode the model step looks up our journal by (task, prompt hash, call index) and **fails on a miss**. Replay has no model cost, but every intended change to a prompt or a stage forces a re-recording, and that is budgeted.

**Gates in tests.** Nothing in a live evaluation can click an approval. Tests use a test-only signing key and an auto-approver. A build check proves that neither can exist in a production build.

**A model as judge** is used only for layout quality, and only when calibrated on at least 50 samples graded by the owner, with agreement reported; below a stated agreement it is switched off. Until it is calibrated its grade is not used at all.

**Not gated** (F-077): cost and latency regression on three trials. Three trials cannot show a 20% change reliably. Cost and latency are reported.

The developer's release gate described here is separate from the product's approvals. The estimated cost of a suite run is in section 8.12.

### 8.8 Observability and audit replay

- **The journal of record is our own tables** (the `journal` part of `agents.runtime`): run, pipeline run, plan, decision, task; model call (run, task, step, model ID, prompt hash, tokens, cached, cost, latency, `finish_reason`, output reference); tool call (run, task, step, tool, arguments hash, result reference, refusal reason, egress); references to approval and grant rows. DBOS steps hold only IDs that point to these rows.
- **Retention**: transcripts 180 days. Approval evidence is separate and kept far longer (section 6 holds the one retention table; F-055).
- **OpenTelemetry**: spans per step with IDs only. Managed telemetry at go-live; nothing self-hosted (F-030).
- **Run viewer**: a timeline of steps, model calls, tool calls, branches, decision points, checks, approvals and cost, linked to the model diff. The person sees it as the run log (section 18). It is our own viewer over the journal.
- **Audit replay**: "why does this wall exist?" leads from the element to the run, the task, the tool call, the model call (prompt hash, model ID), and the approval by a named person in a named role at a stated time, or the allow-list entry or grant it was applied under.

### 8.9 The workflow engine: DBOS, decided; the one-week spike

**Decided.** The workflow engine is DBOS Transact, with Pydantic AI as the model-and-tool loop. The owner chose it on 12 December 2026 (DT-02). Open decision OD-2 is closed.

Removed from the Opus edition (F-081): LangGraph, as fallback and as a trial option, everywhere in this blueprint; the comparison table; the two-way trial; the section "when LangGraph would be the right choice". LangChain was never adopted and is not.

**Why DBOS fits** (kept reasons; vendor claims and inference):

1. One database. Workflow state and our journal live in the PostgreSQL we already run. Approvals are signed records there.
2. Workflows that end at human gates fit how DBOS and the Pydantic AI integration behave.
3. No extra server to operate, which matters for a one-owner company.
4. Nothing in this plan needs a paid DBOS product.

**What is still open about DBOS** is not the choice but three checks: the licence terms for production use (U-19), the serialiser reference (U-12) and the owner's Windows machine (U-20).

**The one-week spike** opens work package B0.7. It is a check that the chosen stack works, not a contest between engines.

| It builds | The form-1 system of section 8.0, with one stage, on the owner's own machine |
| --- | --- |
| It measures | (1) Crash recovery: the process is killed at every step boundary; the run resumes with no command applied twice. (2) Update behaviour: an update lands during a run; the run is cancelled, its branch sealed, and it restarts from the last gate. (3) Cost per run, in rupees, from real token counts. (4) Line count of our own orchestration code |
| It also checks | The pickle-refused test; a resume after a gate; journal completeness; an expired agent token at a recovered step |
| Done when | The four measurements are written into the work-package log, and each replaces an estimate in this blueprint |

Changed from the Opus edition (F-081, F-102): a two-week, two-way trial becomes a one-week spike of the minimal system on the owner's machine.

The **Claude Agent SDK** is used as guidance and for developer tooling, not as the product's server runtime. **Pydantic AI** is MIT (unverified item UV-1 of the Opus edition is closed, F-079); its version is pinned and vendor imports stay inside the model adapter.

### 8.10 Alternatives considered for the workflow engine

| Option | Licence | Verdict |
| --- | --- | --- |
| DBOS Transact (Python) | MIT | **Chosen** (DT-02). In-process, PostgreSQL only, durable steps and queues |
| Temporal | MIT (server and SDKs) | **Upgrade path only**, through Pydantic AI's Temporal integration. Trigger: DBOS is outgrown, shown by a measured limit (more than one executor needed and the free recovery path not enough, or queue throughput below the load test) |
| LangGraph | — | **Dropped** (F-081) |
| Restate | BSL | Forbidden by the licence rule |
| Inngest | SSPL (server) | Forbidden by the licence rule |
| Hatchet | To be read | Not needed |
| The leased job queue (`server.jobs`) | Own code | Retired when DBOS lands; until then it runs today's simple jobs. Kept only as the host of the solver adapter if the owner approves O-13 |

### 8.11 STPA: unsafe control actions and their controls

The controller is the agent runtime, with the model inside it. The controlled process is the project model and the outside world. The table is kept, corrected to the phased design. "From" says in which form the control action first exists.

| # | Control action | Unsafe control action | Hazard | Control (and its check) | From |
| --- | --- | --- | --- | --- | --- |
| U1 | Apply proposal | An applied proposal breaks a statutory rule | A breach in an issued design | Seal; re-check at apply; a worse statutory result needs a Confirm (FF-18) | Form 1 |
| U2 | Apply proposal | Applied on a changed main model differently from what was approved | Unseen change | Re-execution on main; refuse on a statutory difference; a fresh Gate B (FF-18) | Form 1 |
| U3 | Apply proposal without a person | **A proposal that failed a check is applied under T2 or T3** | Unchecked change in the model | Every check must pass, evaluated by the authority; any failure goes to a person; not editable (FF-18; F-066) | T2, form 3 |
| U4 | Write command | A write outside the scope, or to main | Corruption of others' work | Agent token scope; the authority's scope check; propose-only tools (FF-18) | Form 1 |
| U5 | Write command | A resumed step applies a command twice | Duplicates | Idempotency key from workflow ID, run step and tool-call ID, with a parameter hash (FF-17) | Form 1 |
| U6 | Author geometry | The model supplies a coordinate or a shape | A wrong figure nobody computed | No coordinate-typed tool input; lint (F-067) | Form 1 |
| U7 | Choose a fact | The model picks a seismic zone, a cover, a statutory scale or which pack applies | Wrong basis | Facts come from site facts, packs or the responsible person (F-078) | Form 1 |
| U8 | Human-only action | An agent or an outside client confirms, signs, files or approves | Liability | Policy refusal by token type; the approvals component is first-party only; role bound at signing (FF-18) | Form 1 |
| U9 | Stop run | A run continues past its budget or a stop | Cost overrun | Budget check before each model call; pause with a card; stop cancels the workflow (FF-18) | Form 1 |
| U10 | Update during a run | A run resumes on changed code with old state | Unpredictable behaviour | Pinned version; cancel, seal, restart from the last gate (FF-19; F-071) | Form 1 |
| U11 | Follow instruction | Obeys an instruction hidden in an upload or a tool result | Unwanted actions | Quarantined reader with field rules and hidden-text check; untrusted tagging; propose-only; Gate B; the injection suite | Form 1 (tables), form 2 (PDF) |
| U12 | Send data out | Project data leaves in a render prompt or a context query | Confidentiality breach | Egress labels; argument allow-lists (FF-18) | Form 2 |
| U13 | Report figure | States an area or FAR from model text | Wrong number | Numbers in agent prose are marked unverified unless tied to a core result; dropped from an issued report (F-110) | Form 1 |
| U14 | Choose option | Chooses among compliant options, or orders the cards | Loss of the designer's control | `DP-OPTION` (H-05); card order is the core's; weights shown (F-093) | Form 1 |
| U15 | Advance pipeline | Starts a stage before its prerequisites are met | Wrong basis | `advance()` with an explicit AND, tested for every combination (F-104) | Form 2 |
| U16 | Retrieve memory | Retrieves another office's or project's data | Leak | Tenant set first; forced row-level security; leak test (FF-16) | Form 1 |
| U17 | Model call | A silent switch to a model not evaluated or not consented | Regression, privacy breach | Pinned, evaluated, consented fallback only (H-18); version set on the run row | Form 1 |
| U18 | Use skill | A changed or hostile skill | Compromise | Instruction skills grant no tools; scripted skills pinned by hash and sandboxed | Form 2 |
| U19 | Ask person | An agent guesses a missing brief value | Wrong basis | Questions step; assumptions shown; nothing defaulted silently | Form 1 |
| U20 | Lock | An agent blocks a person's edit | Loss of control | No hard locks on people; stale marking | Form 1 |
| U21 | Write memory | An agent writes a false "decision" that later runs treat as fact | Poisoning | Unconfirmed label; planning context excludes unconfirmed items | Form 1 |
| U22 | Merge | A combination of valid tasks breaks a global figure | Invalid model | Not possible in forms 1 and 2 (no merge). From form 3: re-execution, project-wide re-checks, all contributors shown (F-070) | Form 3 |
| U23 | Apply under a grant | A grant outlives or outreaches what the person meant | Unwanted automation | Scope, risk class and change-count limits checked by the authority; lifetime rule; heavy approval to sign (F-089, F-091) | T3, form 5 |

### 8.12 What a run costs: estimates, not measurements

Every figure in this sub-section is an **estimate, not measured**. Nothing has been run. Prices are from the vendor's price page as read by the reviewers on 12 December 2026 and were not re-fetched on verification (U-14). The exchange rate is ₹93 to the US dollar, to be re-checked against the RBI reference rate on the day. Usage ("about twenty stage runs a month per architect") is assumed, not observed (U-16).

Changed from the Opus edition (F-166): one cost model and one exchange rate; both designs shown side by side; every figure labelled an estimate. Corrected on verification.

| Subject | Sequential design (this edition) | Parallel design (the Opus edition's default) |
| --- | --- | --- |
| One "plot and brief to LOD 300" run | About ₹90 to ₹250 | About ₹1,100 to ₹2,500 |
| AI cost per architect per month, typical use | About ₹1,300 to ₹1,900 | About ₹8,400 |
| Why they differ | The model is called only at marked points: about 30 to 40 calls in the run (reviewer's count from the graphs) | Free-running tasks with tool loops, re-runs and merging; vendor guidance reports about 15 times the tokens of a chat |

For comparison, a plausible seat price is ₹2,500 to ₹3,500 a month before GST (proposal; no market evidence, U-24). On the sequential design the assumed use fits inside that price; on the parallel design it does not. The Opus edition's statement that the product is "not affordable to run" was true of the parallel design only and is removed. The choice of section 8.0 rule 6 is therefore also the main cost decision.

**Caps, on by default** (proposal, raised to the owner as O-7; ADR-063):

| Cap | Value |
| --- | --- |
| Per run | ₹150, raisable to ₹500 with a Confirm |
| Per project per day | ₹500 |
| Per office per month, while the product is free | ₹3,000 |
| Platform valve | A number the owner sets |
| Gate A skipped below | ₹50, for a plan of one task inside the selection |
| Parallel tasks | 4 by default, 8 at most until measured |
| Changes per proposal | At most 2,000; "large" above 200 |

Other rules that hold cost down: no model call where the core can compute; a small included allowance shown as a rupee meter; billing never blocks saving (section 17).

**Evaluation cost.** The form-1 suite is estimated by the agent reviewer at about ₹1,000 to ₹2,600 a run (the reviewer's figure, re-based to ₹93 to the US dollar; estimate, not measured). The Opus edition's full suite on the parallel design was estimated by the same reviewer at about ₹16,500 a run (re-based the same way).

**What replaces these estimates.** The B0.7 spike measures cost per run on real tokens. The first built stage and the first three trial users replace the usage assumption. Each measurement is written into the work-package log and into this table, and the word "estimate" is removed only then.

## 9. Rules engine and rulebooks

This section says how Arcazar holds building rules, how the core evaluates them, how a person confirms a value, and what changes are proposed to the project's own rulebooks. Everything here is a proposal until the owner approves it. The module is `core.rules`; rule sheet data lives in `data.rule_sheets` (plan-14 ids, section 5).

What the review kept, unchanged: rules are data, evaluated by the Rust core; severity follows the legal adoption chain; `telescopic()` as a built-in; the collect-max policy and the overlap lint; "not computable" in place of a guess; project orders as the last layer; rulebook items D3, D5, D6 and D7.

What the review changed, in one list:

| Change | Finding | Where |
| --- | --- | --- |
| Two layers: the any-city rule sheet is restored; format-2 packs are the verified layer | F-133 | 9.0 |
| The rule language gains eleven additions, and two worked UP rules are its acceptance test | F-131, F-136 | 9.1, 9.2 |
| No default rounding; each rule states its rounding and the basis for it | F-134 | 9.1, 9.2 |
| A sixth outcome, `pass_with_conditions`, with typed obligations | F-135 | 9.2 |
| The national code is named correctly and cited as the adopting law cites it | F-130 | 9.3 |
| The second level of the jurisdiction chain is the regulatory family, not the state | F-116 | 9.4 |
| The governing base is chosen by plot facts, not by the later date | F-138 | 9.4 |
| Assurance A3 needs boundary tests and a second transcription | F-137 | 9.4 |
| How a rule value is confirmed; no bulk confirmation of statutory values | F-132 | 9.5 |
| Real packs and production prompts live outside the public repository | F-053 | 9.5 |
| Process proposals reduced to those the review adopted | F-177 | 9.6 |

### 9.0 Two layers: the rule sheet and the verified pack

Changed from the Opus edition (F-133): the Opus edition replaced plan 04's rule sheet with signed packs in a new rule language and did not record the change. Both layers now exist, each with its own job. This is raised to the owner as O-2; work proceeds on this default. ADR-022 carries it.

Restored from plan 04 (F-133).

**Why two layers.** Two pieces of evidence point in different directions, and both hold.

- Plan 04 §4.3 (line 39) says the application "does not need a hand-built rule pack for every city before it is useful there". That is the plan's stated reason for the rule sheet. The review's comparison with plan 04 found that the sheet, reuse of confirmed sheets, community sheets and the four statuses were dropped without record (measured, document comparison).
- The domain reviewer wrote two ordinary UP rules against the bye-law text. A flat sheet of values cannot hold their notes and exemptions (primary source: UP bye-laws §3.2.2, §3.2.4). A language is needed where Arcazar claims a verified result.

**Layer 1: the rule sheet (any city, from day one).**

| Property | Statement |
| --- | --- |
| What it is | A short table of the values that decide what can be built on a plot: use and building type, setbacks, FAR (base, purchasable, premium, and what is excluded), ground coverage, height, parking, other limits (plan 04 §4.3) |
| How it is filled | The agent researches the bye-laws for the place and fills each value with its clause and a link to its source; or the person uploads the bye-law document. The agent proposes; it does no arithmetic |
| What each value carries | Source, clause reference, adoption status (9.3), origin, assurance (A0 to A3), freshness (`recheck_due`), edition and date of the instrument |
| Who computes | The core applies the sheet with a fixed set of built-in formulas (envelope, telescopic FAR, coverage, height, parking). The sheet holds values, not expressions |
| Reuse | A confirmed sheet is saved to the office library for the next project in the same place (plan 04 line 45) |
| Community sheets | A person may share a confirmed sheet. A shared sheet carries values, clauses and sources, and nothing about the project it came from. Others use it, confirm it, correct it as a new version or dispute it. A disputed value shows as disputed to everyone until settled (plan 04 lines 50–58) |
| Versions | Each sheet records the edition it follows. A project keeps the version it used until its designer updates it (the pin of ADR-006) |
| Limit | A sheet cannot express the notes of a real bye-law (exemptions, partial exclusions, alternative paths). Where a note matters, the sheet shows "not checked: notes to clause X" on the result. It never guesses |

**Layer 2: format-2 packs (the verified layer).** For a jurisdiction Arcazar has reviewed, a signed pack written in the rule language of 9.1 and 9.2 replaces the sheet's built-in formulas for that authority and category. A pack can express the notes. A pack ships only after the lint and tests of 9.4 pass.

**The four statuses of plan 04, mapped.** Plan 04 gives each value one of four statuses. The Opus edition used two axes (origin and assurance) and did not say how they relate. The mapping below is a proposal.

| Plan 04 status | Origin | Assurance | How it shows (plan 04 wording kept) |
| --- | --- | --- | --- |
| `Verified` | shipped | A3 (checked by a person, worked examples pass, the A3 lint of 9.4 passes) | No mark |
| `Community` | community | A2 (checked by the person who shared it) | Who confirmed it, when, and how many others have confirmed or disputed it |
| `Confirmed` | user | A2 (researched by the AI, then checked by you; private until shared) | Your name and the date |
| `Unverified` | ai-research | A0 (no source checked) or A1 (source and clause recorded, not yet checked by a person) | A visible mark on the canvas and on every page of every report |

A community sheet that is well used and undisputed can be promoted to `Verified` after Arcazar's own check (plan 04). Promotion means the values are re-entered into a reviewed pack or a reviewed sheet by Arcazar; nothing is promoted by vote alone.

**First market, restored (D-008).** Verified rule sheets ship for ten cities in Uttar Pradesh and for Delhi, in five building categories (residential, commercial, industrial, healthcare, institutional and educational). One authority and one category are verified in B0 to prove the engine. The ten cities are fixed by the owner at the start of B1. D-008 stands. Which authorities have adopted which instrument, and from when, is unverified (U-28).

**What each layer may feed.**

| Use | Rule sheet at A0 or A1 | Rule sheet at A2 (confirmed or community) | Reviewed pack or verified sheet (A3, shipped) |
| --- | --- | --- | --- |
| Envelope and feasibility on screen | Yes, marked | Yes, with the confirmer shown | Yes |
| Feasibility report (B0.8, B1) | Yes, with the mark on every page | Yes, with the confirmer shown | Yes |
| Submission-set export (B2a) | No | Only after each statutory value is confirmed as in 9.5 | Yes |

**Changes to the plan, named.**

| Plan section | What it said | What changes | Who approves |
| --- | --- | --- | --- |
| Plan 04 §4.3, line 39 | The rule sheet is the one mechanism; no hand-built pack is needed | The sheet stands as the any-city layer. Format-2 packs are added as a second, verified layer for reviewed jurisdictions | Owner (O-2) |
| Plan 04 lines 45, 50–58 | Reuse, community sheets, four statuses | Stand. The four statuses are mapped to origin × assurance | Owner (O-2) |
| Plan 11 §11.4 rule 7 | "One expression engine serves parameters and quantity formulas" | The rule language is a second, separate expression language, used only for rule packs. It shares the decimal and unit types of the first. Rule 7 is amended to say so | Owner (O-2) |
| D-008 | Ten UP cities and Delhi, five categories | Stands, restored | — |

### 9.1 Rule-pack format 2

Rules in the verified layer are data in signed, content-hashed packs, evaluated by the core. The design draws on Catala (exceptions as a language feature), DMN (hit policies), Google's CEL (an expression language that always terminates) and Singapore's CORENET X (information requirements kept apart from regulatory computation). These are design sources, not dependencies.

**State of the language before this review (reviewer's test).** The domain reviewer wrote two ordinary UP rules in the Opus format. Of 21 parts of the law tested, 8 could be expressed as specified, 5 only with fixes or with site data that did not exist, and 8 could not be expressed. The parts that failed are the ones that decide real cases: exemptions, partial exclusions, alternative paths, pairs of blocks and conditional permission. This is the reviewer's test on the primary text; the full test was not re-run by the second-opinion check (unverified, U-08). The second-opinion check did confirm the quoted rows: the Opus example cited the wrong clause and the wrong table.

Changed from the Opus edition (F-131): eleven additions to the format and language are specified below, and two worked UP rules are the acceptance test. No pack is built before both rules pass. The B0.6 specification is amended by a decision record before B0.6 starts.

**Pack header.**

Changed from the Opus edition (F-116, F-130): the chain's second level is the regulatory family; the pack declares its parent Act; each source declares its `reference_kind`; the national document carries its real name. Removed from the Opus edition (F-053): the `quote:` field holding clause text in a pack meant for the public repository.

```
pack:
  id: IN-UP:DA-2025/LDA/residential-plotted
  version: 2025.11.0                 # semver; the content hash is the identity
  hash: sha256:...                   # computed
  jurisdiction_chain: [IN, "IN-UP:DA-2025", "IN-UP:DA-2025/LDA"]
  regulatory_family: "IN-UP:DA-2025"
  parent_act: "<the Act under which the development authorities make bye-laws; to be entered from the instrument>"
  instrument: "UP Building Construction and Development Bye-laws 2025, as amended 21 Nov 2025"
  edition: "2025 (amended 2025-11-21)"
  effective_from: null               # document dated 3 July 2025; Gazette and adoption dates unverified (U-05, U-28)
  effective_to: null
  supersedes: [sha256:...]
  origin: shipped                    # shipped | community | user | ai-research
  assurance: A2                      # A0 unverified | A1 sourced | A2 checked by a person | A3 + lint of 9.4 passes
  recheck_due: 2027-06-30
  sources:
    - id: S1
      title: "UP Building Construction and Development Bye-laws 2025"
      url: "<official domain only>"
      archived_sha256: "..."         # the archive itself is kept outside the public repository (9.5)
      retrieved: 2026-12-01
    - id: S2
      title: "National Building Code of India 2016"
      cited_by: S1                   # S1 names this edition in its fire and structure clauses
      reference_kind: static         # static | ambulatory, recorded per citing clause where they differ
    - id: S3
      title: "National Building Construction Standards 2026 (NBCS 2026, SP 7:2026), Part F"
      reference_kind: none           # not cited by S1; loaded as guidance
  adoption:                          # the legal chain that gives rules their force
    - source: S1
      status: statutory
    - source: S2
      adopted_by: S1                 # by name, in the clauses that cite it
      status: statutory
    - source: S3
      status: professional           # voluntary by its own words; shown beside the S2 value (9.3)
  site_facts_required: [edge_roles, corner_flag, road_widths, layout_status, built_up_status, allotment]
  instrument_notes: []               # see addition 10
  signature: { key_id: shipped-2026-1, alg: ed25519, origin_bound: shipped, value: ... }
  liability_note: "Advisory computation. Verification by a licensed person is required before submission."
```

The liability wording is a placeholder; a lawyer writes it (O-15).

**The eleven additions.** Each is specified with the same care as the grammar in 9.2. The numbering follows the domain review.

**1. `area_rules`: what counts towards each area kind.** A block in the pack, one entry per element class and occupancy. Each entry is one of four treatments and carries its clause.

```
area_rules:
  FAR_AREA:
    - { class: lift_lobby,      treatment: exclude_up_to, cap: 10 m2, per: floor,   clause: { source: S1, ref: "3.2.2.8" } }
    - { class: lift_shaft,      treatment: count_once,    at: ground_floor,         clause: { source: S1, ref: "3.2.2.8" } }
    - { class: cantilever_proj, treatment: exclude_up_to, cap_width: 0.75 m,        clause: { source: S1, ref: "3.2.2.8" } }
    - { class: balcony_in_setback, treatment: exclude, when: "within the limits of 3.2.4.10(i)", clause: { source: S1, ref: "3.2.4.10(i)" } }
    - { class: default,         treatment: include }
```

| Treatment | Meaning |
| --- | --- |
| `include` | The whole area counts |
| `exclude` | None of it counts, optionally only `when` a condition holds |
| `exclude_up_to` | Area up to a cap (by area, by width, per floor, per unit or per building) is left out; the rest counts |
| `count_once` | Counted on one named level only, however many levels it passes through |

The trace of every `area(kind)` result lists each element, the treatment applied and the clause. The three entries shown are from the items the reviewer read in §3.2.2.8; the full list is entered by the pack author from the instrument.

**2. `height_rule` and setback projection exemptions.** `height_rule` states the datum (plinth, ground or road level), the top (parapet, roof slab or ridge) and the excluded items, each with its clause. Projection exemptions state which elements may stand inside a setback. Each exemption has per-element conditions and, where the law gives one, an aggregate cap.

```
setback_exemptions:
  - id: balcony
    class: balcony
    per_element:
      - width <= 2.0 m
      - width <= 0.5 * required_setback(edge)
    aggregate:
      - sum(area_in_setback) <= 0.25 * open_space_area(plot)
    clause: { source: S1, ref: "3.2.4.10(i)" }
```

`setback(edge, storey)` measures to the building line after removing elements that satisfy an exemption. An element that fails a per-element condition is measured as building. A breach of the aggregate cap is its own result, naming every contributing element.

**3. Tables with explicit bounds, row lookup and field access.** Every table row states both bounds and whether each is inclusive. `lookup` returns a row. The grammar allows a field after a call (9.2).

```
table:
  plotted:
    key: plot.area_m2
    rows:
      - { from: 0,    from_inclusive: true, to: 150,  to_inclusive: false, front: 1.0, rear: 0.0, side1: 0.0, side2: 0.0 }
      - { from: 150,  from_inclusive: true, to: 300,  to_inclusive: false, front: 3.0, rear: 1.5, side1: 0.0, side2: 0.0 }
      - { from: 300,  from_inclusive: true, to: 500,  to_inclusive: false, front: 3.0, rear: 3.0, side1: 0.0, side2: 0.0 }
      - { from: 500,  from_inclusive: true, to: 1200, to_inclusive: false, front: 4.5, rear: 4.5, side1: 1.5, side2: 0.0 }
      - { from: 1200, from_inclusive: true, to: null,                      front: 6.0, rear: 6.0, side1: 1.5, side2: 1.5 }
```

The lint refuses a table with a gap, an overlap or an unstated bound. A plot of exactly 300 m² lands in the row "300 to under 500". The figures are those the reviewer read in §3.2.4.1 (primary source).

**4. Catalogue additions.** `setback(edge, storey)`; `area_in_setback(edge)`; `setback_strip_area(edge)`; `open_space_area(plot)`; `pairs(list)`; `arg_max(list, key)`; `storeys(building, excluding)`. Signatures are in 9.2.

**5. `pass_with_conditions`.** A sixth result state with a typed list of obligations (9.2). Changed from the Opus edition (F-135).

**6. Alternative compliance paths.** A rule may declare `paths`. Each path is a named check. The rule passes if any path passes, and the result names the path used. If none passes, the result reports the margin on each path.

```
paths:
  - id: table
    check: all(for_each(s in storeys(building, [])) : setback(e, s) >= row_h[e.role])
  - id: stepped
    check: setback(e, storeys(building, [])[0]) >= 6.0 m && ...
    clause: { source: S1, ref: "3.2.4.9 Note-2" }
```

**7. A money unit, and units on computed values.** `INR` is a unit. Every computed value carries a unit derived from its operands (m² ÷ a plain ratio is m²; m² × INR per m² is INR). The type checker refuses a `report` value with no unit.

**8. Rounding with a stated basis.** See "Rounding" below. Changed from the Opus edition (F-134).

**9. "The authority may relax".** A rule may carry `relaxable_by: { body, clause }`. A failed result on such a rule is still `fail`, and the result carries the note "the authority may relax this (clause)". It goes to a person. The relaxation, if granted, is entered as a project order with its document. The engine never assumes a relaxation.

**10. A place to record an inconsistent instrument.** The pack header's `instrument_notes` holds entries of the form "the instrument is inconsistent here; the pack follows X because Y", each with both clause references and the name of the person who decided. Every result that depends on the entry shows it. Example, from the reviewer's reading (primary source): the note to the purchasable-FAR table (§9.2.3 Note-3) gives one maximum, the table above it gives 2.25 and 2.50, and the worked example in Appendix 16 uses 2.5.

**11. Site facts.** The pack declares the site facts it needs (`site_facts_required`). They are held by `core.site` (section 12) and confirmed by a person at the boundary decision (`DP-BOUNDARY`): the role of each plot edge (front, rear, side 1, side 2); the abutting road of each edge, with existing and master-plan widths; the corner flag; layout status (new layout, approved layout, whether the layout prescribes setbacks); built-up or non-built-up area; allotment date and conditions. A rule that needs a missing fact returns `not_computable` and names the fact.

**Rounding.**

Removed from the Opus edition (F-134): the single default `rounding: { mode: half_even, step: "0.01" }`.

The law states no rounding mode, and its own worked examples do not follow any single one. In Appendix 16 the same formula gives 85,555.56, printed as ₹85,555 (rounded down), and 513,333.33, printed as ₹5,13,334 (rounded up) (primary source, as read by the reviewer). §9.2.3 Note-2 says ratios are rounded to the second decimal and names no mode.

| Rule | Statement |
| --- | --- |
| No default | A rule that rounds must say so in its own `rounding` block. A rule with no block does not round |
| Basis | `rounding_basis` is one of `stated` (the instrument states the mode, with its clause), `authority_practice` (a named person records how the authority rounds, with a document) or `assumed` |
| Shown | A result whose basis is `assumed` says so. The unrounded value is always shown beside the rounded one |
| Tests | A test may carry `as_published` (the figure printed in the instrument) with a tolerance, and a note where the instrument's arithmetic is inconsistent |

**Worked rule 1: setbacks for plotted residential.** Replaces the Opus FAR example's place as the first example.

Changed from the Opus edition (F-136): both Opus examples are replaced. The Opus FAR example cited clause "3.2.4(a)", which is the setback clause, and held three slabs where the law has five. Its test passed on the wrong table because it touched only the first two slabs. Corrected on verification (the clause and table were re-read against §3.2.2.1).

```
rule:
  id: setback.residential.plotted
  clause: { source: S1, ref: "3.2.4.1" }
  severity_basis: S1
  applies_when: plot.use == "residential" && building.kind == "plotted"
  bind: for_each(e in plot.edges)
  let:
    row:  lookup(table.plotted, plot.area_m2)             # a row (addition 3)
    base: row[e.role]                                     # front | rear | side1 | side2 (addition 11)
    required:
      if plot.is_corner && e.abuts_road && e.role in ["side1", "side2"]
      then ( if layout.is_new then row["front"]
             else if layout.prescribes_setback then layout.setback[e.role]
             else if plot.area_m2 <= 500 m2 then 1.5 m
             else base )
      else base
    provided: min(for_each(s in storeys(building, [])) : setback(e, s))    # after exemptions (additions 2, 4)
  check: provided >= required
  report: { required: required, provided: provided, exemptions_used: exemptions(e) }
  notes:
    - { ref: "3.2.4.1 Note-2", handled_by: "required" }
    - { ref: "3.2.4.1 Note-1", handled_by: rule setback.residential.plotted.rear_40pct }
    - { ref: "3.2.4.10(i)",   handled_by: setback_exemptions.balcony }
    - { ref: "3.2.4.10(v)",   handled_by: relaxable_by }
  relaxable_by: { body: "Authority Board", clause: { source: S1, ref: "3.2.4.10(v)" }, applies_to: "corner-plot side setback" }
  hit_policy: COLLECT
  collect: max                                            # "the higher value prevails"
  tests:
    - name: corner_420_approved_layout_no_prescribed_setback
      given: { plot.area_m2: 420, plot.is_corner: true, layout.is_new: false, layout.prescribes_setback: false,
               edges: [ {role: front, road: 12 m}, {role: side1, road: 9 m}, {role: side2}, {role: rear} ],
               building.height: 16.8 m, building.units: multi,
               balcony: { edge: front, width: 1.2 m } }
      expect: { front: 3.0 m, rear: 3.0 m, side1: 1.5 m, side2: 0.0 m, balcony: exempt, height_bands_apply: false }
    - name: boundary_300_exact
      given: { plot.area_m2: 300 }
      expect: { front: 3.0 m, rear: 3.0 m }               # lands in "300 to under 500"
    - name: boundary_299_99
      given: { plot.area_m2: 299.99 }
      expect: { front: 3.0 m, rear: 1.5 m }
```

The companion rule for Note-1 (construction on part of the rear setback of semi-detached buildings) uses `area_in_setback(rear) / setback_strip_area(rear) <= 0.40`, with the note's conditions (no stilt floor; on a corner plot only after the side setback is left) in `applies_when`. The block-to-block margin for taller buildings (§3.2.4.9 Note-3) uses `pairs(project.blocks)`. The stepped alternative (§3.2.4.9 Note-2) uses `paths`.

Hand answer for the first test, from the reviewer's working: the row "300 to under 500" gives front 3.0 m, rear 3.0 m, sides 0. Note-2 gives the road-side setback 1.5 m. The height of 16.8 m is within the 17.5 m allowed for multi-unit plotted residential, so the height bands of §3.2.4.9 do not apply. The balcony of 1.2 m is within 2.0 m and within half of 3.0 m; it is allowed if the total stays within 25% of the open space.

**Worked rule 2: FAR with purchasable FAR.**

```
rule:
  id: far.residential.plotted
  clause: { source: S1, ref: "3.2.2.1; 9.2.3; 9.2.4; 9.2.5" }
  severity_basis: S1
  applies_when: plot.use == "residential" && building.kind == "plotted"
  bind: plot
  let:
    base_bua: telescopic(plot.area_m2, table.base)                 # m2
    slab:     lookup(table.base, plot.area_m2)                     # the row the plot falls in
    max_bua:  plot.area_m2 * lookup(table.mfar, plot.area_m2).far  # not telescopic (Appendix 16)
    actual:   sum(for_each(f in building.floors) : f.area(FAR_AREA))   # by area_rules (addition 1)
    extra:    max([0 m2, actual - base_bua])
    le:       extra / slab.far                                     # the slab's nominal FAR, not the plot's average
    charge:   le * site.circle_rate * 0.40                         # INR (addition 7); 0.40 for plotted residential
  check: actual <= max_bua
  conditions:                                                      # addition 5
    when: extra > 0 m2
    obligations:
      - { kind: fee,      amount: charge, formula: "C = Le x Rc x P", clause: { source: S1, ref: "9.2.5" } }
      - { kind: approval, body: "committee named in the bye-law", note: "not granted as of right", clause: { source: S1, ref: "9.2.4" } }
      - { kind: site_condition, check: road_width(arg_max(plot.edges, road_width)) >= 9 m, clause: { source: S1, ref: "9.2" } }
  report: { base: base_bua, max: max_bua, actual: actual, purchasable: extra, charge: charge }
  rounding: { applies_to: charge, mode: half_up, step: "1 INR", rounding_basis: assumed }
  table:
    base:
      key: plot.area_m2
      rows:
        - { from: 35,   from_inclusive: true, to: 150,  to_inclusive: false, far: 2.0 }
        - { from: 150,  from_inclusive: true, to: 300,  to_inclusive: false, far: 1.8 }
        - { from: 300,  from_inclusive: true, to: 500,  to_inclusive: false, far: 1.75 }
        - { from: 500,  from_inclusive: true, to: 1200, to_inclusive: false, far: 1.5 }
        - { from: 1200, from_inclusive: true, to: null,                      far: 1.25 }
    mfar:
      key: plot.area_m2
      rows:
        - { from: 35,  from_inclusive: true, to: 150, to_inclusive: false, far: 2.25 }
        - { from: 150, from_inclusive: true, to: null,                     far: 2.50 }
  hit_policy: UNIQUE
  tests:
    - name: appendix16_plot_a_base
      given: { plot.area_m2: 200 }
      expect: { base: 390 m2, max: 500 m2 }                # 150 x 2.0 + 50 x 1.8; 200 x 2.5
    - name: appendix16_plot_a_450
      given: { plot.area_m2: 200, actual: 450 m2, site.circle_rate: 38500 INR/m2 }
      expect: { result: pass_with_conditions, purchasable: 60 m2, charge_unrounded: 513333.33 INR }
      as_published: { charge: 513334 INR, tolerance: 1 INR }
    - name: appendix16_plot_a_400
      given: { plot.area_m2: 200, actual: 400 m2, site.circle_rate: 38500 INR/m2 }
      expect: { result: pass_with_conditions, charge_unrounded: 85555.56 INR }
      as_published: { charge: 85555 INR, tolerance: 1 INR,
                      note: "the instrument rounds this case down and the 450 case up; no single mode gives both" }
    - name: telescopic_280
      given: { plot.area_m2: 280 }
      expect: { base: 534 m2 }                             # 150 x 2.0 + 130 x 1.8
    - name: over_maximum
      given: { plot.area_m2: 200, actual: 510 m2 }
      expect: { result: fail, margin: -10 m2 }
    - name: circle_rate_unknown
      given: { plot.area_m2: 200, actual: 450 m2 }
      expect: { result: not_computable, missing: "site.circle_rate" }
```

All figures in this rule are those the reviewer read in §3.2.2.1, §9.2.3 Note-3 and Appendix 16 (primary source). The pack's `instrument_notes` records the inconsistency between the note and the table (addition 10). The lower bound of 35 m² in the first slab is as the reviewer recorded it. Legacy plots are handled by the governing-base selection of 9.4, not inside this rule. The green-building addition (§9.3) is a separate rule that returns `pass_with_conditions` with a certificate obligation.

**A per-element rule.** Changed from the Opus edition (F-136): the room-opening rule cited the national document; the UP bye-law states the rule itself, so it is statutory with no adoption argument.

```
rule:
  id: habitable.room.openings
  clause: { source: S1, ref: "3.3" }                      # openings not less than 10 percent of the room's floor area
  severity_basis: S1
  bind: for_each(room in project.spaces where room.type.habitable)
  let:
    openings_m2: sum(for_each(o in room.openings where o.kind in ["window", "ventilator", "door_external"]) : o.clear_area)
    floor_m2:    room.area(NET_INTERNAL)
  check: openings_m2 >= floor_m2 * 0.10
  report: { required: floor_m2 * 0.10, provided: openings_m2 }
```

Which opening kinds count is the pack author's entry from §3.3; the list shown is an illustration, not a reading of the clause.

**The acceptance test for the format.** Before any pack is built (B0.6):

1. Both worked rules load, pass the lint and pass every test above, native and WebAssembly, with the same result fingerprints.
2. Each of the 21 parts of the law listed in the domain review's test is expressed or is recorded as "not expressed, with the reason shown on the result".
3. The owner has read the resulting rule sheet for one of his own sites.

### 9.2 The rule language: a small expression language with decimals, units and model queries

The language is a subset of CEL extended with decimal arithmetic, units and model-query functions. If no CEL implementation in Rust passes the licence check, the grammar below is implemented in `core.rules`; it is small (proposal; the licence check is the Opus edition's UV-20).

**Properties.** Total: it always terminates (no recursion, no user functions, no unbounded loops; `for_each` and `pairs` range only over finite model queries). Pure: no clock, no randomness, no I/O. Typed, with units on literals and on computed values. Decimal fixed-point for every legal figure (28 significant digits). Rounding only where a rule's own `rounding` block says so.

**Grammar (EBNF).** Changed from the Opus edition (F-131): `postfix` allows a field or index after a call; `INR` and compound units are added.

```
expr        = or_expr ;
or_expr     = and_expr { "||" and_expr } ;
and_expr    = cmp_expr { "&&" cmp_expr } ;
cmp_expr    = add_expr [ ( "==" | "!=" | "<" | "<=" | ">" | ">=" | "in" ) add_expr ] ;
add_expr    = mul_expr { ( "+" | "-" ) mul_expr } ;
mul_expr    = unary { ( "*" | "/" ) unary } ;
unary       = [ "!" | "-" ] postfix ;
postfix     = primary { "." ident | "[" expr "]" } ;      (* lookup(t, a).front parses *)
primary     = literal | ident | call | "(" expr ")" | list | cond | comprehension ;
cond        = "if" expr "then" expr "else" expr ;
comprehension = "for_each" "(" ident "in" query [ "where" expr ] ")" ":" expr ;
query       = postfix ;
call        = ident "(" [ expr { "," expr } ] ")" ;
list        = "[" [ expr { "," expr } ] "]" ;
literal     = decimal [ unit ] | string | "true" | "false" | "null" | enum_ref ;
unit        = base_unit [ "/" base_unit ] ;
base_unit   = "m" | "m2" | "m3" | "mm" | "kg" | "t" | "kN" | "%" | "deg" | "ECS" | "INR" ;
enum_ref    = UPPER_IDENT ;      (* e.g. FAR_AREA, CARPET_RERA *)
```

`for_each` yields a list. Aggregates consume lists. A `bind: for_each(...)` produces one result per element; otherwise a rule produces one result per bound object.

**Typed function catalogue (first edition).**

| Function | Signature | Notes |
| --- | --- | --- |
| `area(kind)` on space, floor or building | `(AreaKind) → m2` | `AreaKind` ∈ {`FAR_AREA`, `BUILT_UP`, `CARPET_RERA`, `NET_INTERNAL`, `GROSS`, `COVERAGE`}. Which elements count is defined by the pack's `area_rules` (addition 1), never in the catalogue |
| `telescopic(area, table)` | `(m2, Table{from, to, far}) → m2` | Sum over slabs, using the table's stated bounds |
| `lookup(table, key…)` | `(Table, …) → Row` | Returns the row; error if no row or more than one |
| `height(of)` | `(Building or Element) → m` | Measured by the pack's `height_rule` (addition 2) |
| `storeys(building, excluding)` | `(Building, [StoreyKind]) → [Storey]` | Ordered from the lowest; `excluding` names kinds such as stilt or basement |
| `setback(edge, storey)` | `(PlotEdge, Storey) → m` | Least distance from the building line at that storey to the edge, after the pack's exemptions |
| `required_setback(edge)` | `(PlotEdge) → m` | The setback rule's own `required` for that edge; usable only inside exemptions |
| `area_in_setback(edge)` | `(PlotEdge) → m2` | Plan area of building standing inside the required setback strip of that edge |
| `setback_strip_area(edge)` | `(PlotEdge) → m2` | Area of the required setback strip of that edge |
| `open_space_area(plot)` | `(Plot) → m2` | Plot area less ground coverage, by the pack's coverage rule |
| `road_width(edge)` | `(PlotEdge) → m` | From confirmed site facts; `not_computable` if the edge has a road of unknown width; an edge with no road gives 0 m |
| `pairs(list)` | `([T]) → [(T, T)]` | Every unordered pair; finite |
| `arg_max(list, key)`, `arg_min(list, key)` | `([T], T → number) → T` | The element, not the value; a tie is an error unless the rule states a tie-break |
| `distance(a, b)` | `(Element, Element) → m` | Shortest 3D distance |
| `travel_distance(from, to_kind)` | `(Space, ExitKind) → m` | On the design graph's reach edges |
| `count`, `sum`, `min`, `max`, `all`, `any` | aggregates | Decimal; units preserved |
| `ecs(area, kind)` | `(m2, ParkingKind) → ECS` | Equivalent car space by kind; the area per space comes from the pack |
| `occupancy_group(building)` | `→ Enum` | The groups of the edition the adopting instrument cites (groups A to J are kept in NBCS 2026 Part F; primary source, as read by the reviewer) |

Removed from the Opus edition (F-127): the bare `CARPET_AREA` kind. "Carpet area (RERA)" is the reserved term (`CARPET_RERA`); other uses say "net internal area". "Super built-up" is not an area kind. Removed from the Opus edition (F-131): `between(x, lo, hi)` with a fixed "inclusive lower, exclusive upper" reading; bounds are stated on the table row.

**Check form and the six outcomes.** Every rule has a `check` (boolean), or `paths`, and an optional `report` map.

Changed from the Opus edition (F-135): a sixth outcome is added.

| Outcome | Meaning | What the person sees |
| --- | --- | --- |
| `pass` | The check holds with no obligation | Counted in "no breach found in N checks of pack X (assurance A2)". The word "pass" is never shown alone |
| `pass_with_conditions` | The design is allowed, subject to payment, approval or a certificate | The obligations, each with its amount or body and its clause |
| `fail` | The check does not hold | Severity from `severity_basis` (9.3), the margin, the clause |
| `not_computable` | An input is missing | The missing fact, by name |
| `conflict` | Two rules or two sources give different answers and the pack does not say which governs | Both values with their clauses; a person decides |
| `not_convergent` | A circular rule did not settle | The trace |

**Obligations.** An obligation is typed:

| Kind | Fields |
| --- | --- |
| `fee` | Amount (INR, with its unrounded value), the formula, the clause, the inputs used |
| `approval` | The body, the clause, whether it is as of right |
| `certificate` | The certificate, who issues it, when it is due |
| `site_condition` | A check on site facts that the permission depends on |

The export gate treats an unmet obligation as **open**, not as a failure. An open obligation is listed on the Issue dialog (section 10) and on the area and FAR statement. A project order, entered by a person with its document, closes it. An option that uses purchasable FAR shows the charge on its option card (section 8).

**Order of evaluation.** (1) Select the governing base by plot facts (9.4). (2) Collect candidates along the jurisdiction chain whose `applies_when` holds. (3) Apply exceptions (a more specific rule named in `exceptions` replaces the general one). (4) Apply the hit policy: UNIQUE (more than one is an error), PRIORITY (declared order), or COLLECT with a declared aggregator (`collect: max`, `collect: min`, `collect: all`).

**Lint.** UNIQUE overlap is checked exactly for conditions built from interval comparisons on numbers and equality on enums. A UNIQUE rule whose `applies_when` uses any other construct is refused unless it declares PRIORITY. The lint also refuses: a table with a gap, overlap or unstated bound; a `report` value without a unit; a rounding block without `rounding_basis`; a rule that cites a standard with no adoption status for the pack's family (9.3); a note of the clause listed in `notes` with no handler and no "not expressed" record.

### 9.3 Severity follows the legal adoption chain

Kept from the Opus edition. The severity of a failed rule comes from the legal force of its source in this jurisdiction, not from the name of the document it was taken from. The review found this principle proved right by the national document's own foreword, which says the document is voluntary and that its use depends on adoption (primary source, NBCS 2026 Part F, as read by the reviewer).

| Severity | Meaning | Behaviour |
| --- | --- | --- |
| `impossible` | Geometrically or logically impossible (negative thickness, self-intersecting slab, dangling host) | The command is refused. These are the only refusals (D-100) |
| `statutory` | A rule whose source has `status: statutory` in the pack's adoption block: the bye-laws, and any code edition the bye-laws or a state Act adopt by name | Red, never hidden. Recorded as a statutory acknowledgement at Issue, and blocks a submission set unless a recorded override exists (H-08) |
| `professional` | Standards or guidance not adopted into law for this jurisdiction; office standards | Amber note |
| `info` | Information, missing data | Grey |

**The change to plan 02 and D-100, recorded.** Changed from the Opus edition (F-139): the Opus edition recorded only half of this. ADR-023 is kept by every reviewer. It changes two things in the original plan, by name:

| Plan item | What it said | What changes |
| --- | --- | --- |
| Plan 02 §2.5 ("one thing is controlled") | Gates control issue; rules advise | Stands. One addition: a statutory failure is acknowledged at Issue, as a recorded note on the Issue declaration. With gate modes restored (Off, Advisory, Required; section 7), the acknowledgement applies at Issue whatever the gate mode |
| D-100 (checks are references; only the impossible refuses) | One axis: refuse or note | Stands. Severity gains the `statutory` level, which never refuses a design command; it is acknowledged at Issue |

**The national code.** Changed from the Opus edition (F-130): the Opus edition named the code "NBC 2026 (SP 7:2026)", cited numbered parts, called NBC 2016 a superseded reference and ordered every NBC 2016 citation re-sourced. This is raised to the owner as O-1 and follows decision DT-03. ADR-046 is rewritten.

Removed from the Opus edition (F-130): "NBC 2016 is a superseded reference" and "every NBC 2016 citation is re-sourced to SP 7:2026 clause numbers".

Facts, each with its grade:

| Fact | Grade |
| --- | --- |
| NBC 2016 was withdrawn with effect from 30 April 2026 | Confirmed from a secondary report of the Gazette notice; the Gazette itself was not opened |
| The 2026 document is titled "National Building Construction Standards 2026" (NBCS 2026). Its parts are lettered (Part C structural design, Part D building services, Part E plumbing services, Part F fire) | Primary source (Part F, as read by the reviewer). The number SP 7:2026 is from secondary sources |
| NBCS 2026 says of itself that it is voluntary and non-binding, and that its use depends on adoption | Primary source (Part F foreword and title page) |
| The UP bye-laws cite NBC 2016 by name in their fire and structure clauses. Some citations say "as amended from time to time"; some do not | Primary source (UP bye-laws, as read by the reviewer) |
| High-rise line: 15 m in UP law (bye-laws §10.1.3, citing NBC 2016); 24 m in NBCS 2026 Part F | Primary source for both (F-130) |
| Whether UP has adopted NBCS 2026 for any purpose since August 2026 | Unverified (U-05) |

The rule that follows from these facts:

1. The national reference is called **NBCS 2026 (SP 7:2026)** everywhere, and cited by lettered part.
2. A rule with legal force cites **the edition the adopting instrument cites**. For UP today that is NBC 2016, until UP amends the reference.
3. The NBCS 2026 value is loaded as a second source with status `professional` and is **shown beside** the statutory value as guidance. Where the two differ, both are on the result. Example: a 20 m block shows "high-rise under UP law (15 m, bye-laws §10.1.3)" and, beside it, "not high-rise under NBCS 2026 Part F (24 m), guidance only".
4. Each citation of an outside code carries `reference_kind`: `static` (the instrument names an edition) or `ambulatory` (the instrument says "as amended from time to time" or the like).
5. An ambulatory reference to a withdrawn code raises a `conflict` for a person, with both values shown. The engine does not choose.
6. The lint refuses any rule that cites NBCS 2026, NBC 2016, an IS code or another standard without a declared adoption status for the pack's regulatory family. So a travel-distance rule in a UP pack is statutory only if the adoption block says so, and it cannot drift to amber by default.

Why the Opus rule was unsafe, in one case (the reviewer's scenario): a pack re-sourced to NBCS Part F would read 24 m and drop the high-rise fire layout from a 20 m block that UP law still treats as high-rise.

**The fire certificate as a rule result.** Whether a fire certificate is required is a pack rule, not a branch in a workflow. It is computed from occupancy group, height, floor areas and basements, and its result names the limb that triggered it (F-119; UP bye-laws §10.1.3; section 7.5).

### 9.4 Resolution, conflicts and status

**Jurisdiction chain.** Changed from the Opus edition (F-116): the second level is the regulatory family, not the state. ADR-054 carries it.

The Opus chain `IN → IN-UP → IN-UP/LDA` assumed one state rulebook. UP has at least two families with different parent Acts (primary source, as read by the reviewer): development authorities, under the Building Construction and Development Bye-laws 2025; and industrial development authorities (among them Noida, Greater Noida and UPSIDA), under their own model Building Regulations 2026 made under the UP Industrial Area Development Act 1976. The housing board, cantonment boards and municipal bodies are further cases (reviewer's knowledge, unverified). Which authority has adopted which instrument, and from when, is unverified (U-28).

```
IN  →  IN-UP:DA-2025   →  authority (for example LDA)        →  zone  →  overlays  →  project orders
IN  →  IN-UP:IDA-2026  →  authority (for example Noida)      →  zone  →  overlays  →  project orders
```

| Level | Holds |
| --- | --- |
| `IN` | National guidance (NBCS 2026) and any national law that binds directly |
| Regulatory family (`IN-UP:DA-2025`, `IN-UP:IDA-2026`) | The model instrument of that family; the pack declares its parent Act |
| Authority | The authority's adopted copy and its variations |
| Zone | Master-plan use zone |
| Overlays | Heritage, airport height, riverfront and similar |
| Project orders | Relaxations, conditions and permissions issued to this project, entered by a person with the document. They also close obligations (9.2) |

The site step asks which authority governs the plot and **refuses to guess**. A model does not decide which packs apply (F-078). Until the person answers, rule results are `not_computable: governing authority`.

**Governing base by plot facts.** Changed from the Opus edition (F-138): "a later effective date wins" is wrong for plots allotted or auctioned earlier.

For such plots the base FAR and ground coverage in the allotment or auction document apply; if that document is silent, the 2008 bye-laws apply, with a charge on the difference (UP bye-laws §2.1.3 and Appendix 16, primary source as read by the reviewer). So:

1. The site facts hold the allotment date, the allotment conditions and the layout approval status, confirmed by a person.
2. A selection step, before candidates are collected, chooses the governing base from those facts. The trace names the fact and the clause that decided.
3. The 2008 pack is **live input** for new projects on old plots. It is not only a superseded pack for old projects.
4. A difference charge is an obligation (`pass_with_conditions`).

**Conflict order**, after the governing base, exceptions and the hit policy:

1. Within the same instrument and the same governing base, a later amendment replaces the text it amends.
2. A higher level wins only where the pack declares the higher level a floor or a ceiling.
3. Still ambiguous → `conflict`, with both candidates and clauses, shown to the person; never silently chosen.

**Circular rules** (parking depends on built-up area, which depends on parking floors left out of FAR) are evaluated by fixed-point iteration: up to 20 rounds, tolerance 0.01 m². Failure gives `not_convergent` with its trace. Both figures are proposals.

**Status axes**, shown on every result: **origin** (shipped, community, user, AI-research); **assurance** (A0 to A3); **freshness** (`recheck_due`). The mapping to plan 04's four statuses is in 9.0.

**Assurance A3.** Changed from the Opus edition (F-137): one worked example proves one path, as the Opus FAR example showed. A3 now requires, by lint:

| Requirement | Check |
| --- | --- |
| A test on each side of every table boundary | The lint counts tests against table rows |
| One test per exception and per note of the clause | The lint matches tests to the rule's `notes` and `exceptions` |
| A second person's transcription of every table, compared cell by cell with the first | Two signed transcriptions in the pack's review record; any differing cell blocks A3 |

AI-researched values land as `ai-research`, A0, in the project layer only. Only a person raises assurance (H-04), and for statutory values only as 9.5 says.

**Words.** Results never say "compliant", "approved" or a bare "pass". The form is "no breach found in N checks of pack X (assurance A2)", with a permanent link to what was not checked (section 19.2; F-144).

**Traces and result fingerprints.** Each result carries `{rule_id, pack_hash, clause, governing_base, path_used, inputs (by reference), intermediate values, unrounded and rounded output, obligations, severity, assurance, engine_calc_version}`. Its fingerprint is `hash(rule_id, pack_hash, input state-fingerprint subtree, engine_calc_version)`. Figures in a report reference it. The "show the working" panel renders the trace (section 18).

**Information requirements are kept separate.** What data an element must carry for a deliverable (concept, preliminary, sanction, tender, construction, as built) is held in Arcazar's own checklists and reported by `core.lod` as information completeness (section 7.4; F-122). These are not rule packs and are not regulatory computation.

**A function, not a workflow.** The rules check is a single core function. It is not an agent workflow (F-096). Only its gates (override, rule conflict) are workflow-level. An explanation by a model runs only when a person asks, inside a run with a budget.

**Agent boundary.**

| Who | May |
| --- | --- |
| Agent, read | Get a pack or sheet; resolve the chain; run a check; compare two versions |
| Agent, propose | Propose a rule-sheet value with its clause and source link. It lands at A0 in the project layer |
| Person only | Confirm a value, update a pin, raise assurance, override, enter a project order, name the governing authority |

A checker agent proposes no fixes (F-099). A fix with a computable remedy is offered by the core as the person's own previewed command (ADR-062, section 18).

### 9.5 Signing, custody, confirmation and where packs live

**Signing and custody.** Kept from the Opus edition.

- Separate signing keys per origin (`shipped`, `community`, `user`, `ai-research`). The origin is bound into the signed payload, so a community sheet cannot pass as shipped.
- Shipped packs are signed offline, or by a managed key that only the release role can use, after a two-person release: a domain reviewer and a second person (the second transcription of 9.4).
- The registry verifies; it never holds the shipped key.
- Revocation: a revoked pack hash is published in a signed revocation list. Projects pinned to it show a banner, results from it are marked, and statutory exports are held in the same command (F-109). "Registry unavailable" is reported separately from "pack invalid".
- Clause text from community and AI-research sources stays in the project layer and reaches agents only through the quarantined reader (section 8).

**How a rule value is confirmed.** Changed from the Opus edition (F-132): the Opus edition said a value is used only after a person confirms it, and was silent on how values are confirmed. It did not specify bulk confirmation; the risk was unguarded, not designed in. Corrected on verification. ADR-055 carries the rule.

The risk, as the review put it: a value researched by AI from an unofficial or altered source is confirmed by a tired person among thirty others; every check then finds no breach; and under a certificate-based approval route (UP bye-laws §2.1.2) nobody else checks it.

| Rule | Statement |
| --- | --- |
| Official sources only | A statutory value from anything that is not a shipped, reviewed pack cannot feed a submission-set export until that value is verified against a source on an allow-list of official domains. The allow-list is data, kept by Arcazar |
| Clause beside the value | The confirmation card shows the clause, from the official source, beside the value |
| Where it bites | A value is confirmed in the working it affects, with the person's own plot filled in (for example, the telescopic FAR sum for this plot area), not in a table of thirty rows |
| No bulk confirmation | There is no "confirm all" for statutory values, in any layer |
| Weight | Confirming a statutory rule value is a heavy approval: a Confirm that carries the passkey assertion of section 19.2, with the authenticator-app code as the stated, weaker fallback |
| Listed on the sheet | Every statutory sheet lists the pack or rule sheet, its assurance, and who confirmed each value below A3 |
| The exception, not the habit | A reviewed UP plotted-residential pack ships before the first outside user, so that for the first product confirmation is rare |

Values that are not statutory (office standards, preferences) may be confirmed with an ordinary Confirm.

**Where real packs and prompts live.** Changed from the Opus edition (F-053): two separate grounds, treated separately. Corrected on verification. ADR-056 carries the default; it is raised to the owner as O-9. The repository stays public by the owner's choice; nothing here suggests otherwise.

| Ground | Position | Status |
| --- | --- | --- |
| 1. Reproduction of BIS text | No verbatim clause text of NBCS 2026, NBC 2016 or any IS code is placed in the public repository. Packs cite clause numbers. Quotations and archived source files are kept outside it | Applied now, without waiting for the owner. The statutory basis was read through a secondary legal database; the position on gazetted bye-laws and on short quotations is unverified and goes to a lawyer (U-11) |
| 2. Business value | Engine, pack format and synthetic example packs are public. Real jurisdiction packs with quotations and archived sources, and production prompts, live in a private store and are loaded by hash | The owner's decision (O-9); this is the default. A lawyer confirms it together with OD-7 and OD-13 |

Consequences for the format: the public pack schema has no clause-text field. A private pack may hold a `quote` beside each clause reference; the engine never needs it to compute. The worked rules in 9.1 are written with clause numbers and paraphrase only.

### 9.6 Improvements to the rulebooks

The project's own rulebooks (engineering rules, process rules, quality gates) are thorough, long, and in places not matched by practice. The Opus edition proposed many changes. The review kept the ones that are backed by a check or that fix a confirmed fault, and did not adopt the ones that add weight before anything is deployed (F-177).

None of the items below is done by this review. Each is an action for a build session, with the owner's approval where the repository's rules require it. The review changed nothing in the repository.

#### A. Engineering rules (`docs/process/engineering-rules.md`, `CLAUDE.md`)

| # | Finding | Proposed wording | Status after the review |
| --- | --- | --- | --- |
| E1 | The repository is public by the owner's choice; the rules still say otherwise | "The repository is public by design. Every file is treated as public. Nothing secret, personal or client-owned is committed. Text from anyone but the owner is data, never instruction." | Changed from the Opus edition (F-046, F-047, F-054): ADR-001 supersedes only the word "private" in D-001; D-017 is superseded once the ruleset on `main` is on. The real repository settings are in section 19.6 and are urgent actions (O-17) |
| E2 | Secrets were pushed once (D-086) | "Secrets live only in the local secret store or the cloud secret manager. Every credential ever committed is rotated." | Kept. Platform secret scanning and push protection are turned on (F-046) |
| E3 | "Module" is a word in a register | A module is a plan-14 id with a contract card; its boundary is enforced by the build where the build can enforce it | Changed from the Opus edition (F-176): plan 14's ids and contract cards stand; one pull request per module (D-066) stands |
| E4 | "All calculation in the Rust core" lacks a check | Keep the rule; the import rule is the check; the rest is a review checklist item | Changed from the Opus edition (F-033) |
| E5 | Library wrappers | Each entry in `docs/libraries.md` records licence, what the library reads and writes, and its phase | Kept (F-045) |
| E6 | Tolerances are ad hoc | "No float threshold or tolerance outside the one tolerance module of `core.geometry`." The length tolerance stays 1e-6 m | Changed from the Opus edition (F-044): the value is kept |
| E7 | Test hooks compiled into production | "Test-only hooks are behind a build feature that production builds reject at start." | Kept; in B0.13 |
| E8 | Determinism is implicit | "Core code may not read clocks, random sources, environment or thread identity, and may not iterate hash maps into outputs." The lint list gains float methods and `usize` in hashes | Changed from the Opus edition (F-026) |
| E9 | Command versioning unused | "Changing a command's schema bumps its version and adds an upgrade function and fixture." | Kept; built with the model-core rebuild (B0.14) |
| E10 | Advisories not scanned | Dependency review and Dependabot are turned on with the urgent settings | Changed from the Opus edition (F-064) |

#### B. Process rules

Changed from the Opus edition (F-177): the eight process proposals P1 to P8 are reduced to the list the review adopted.

| Adopted | Wording |
| --- | --- |
| The two-in-review limit | "No more than two packages may wait for the owner's try-out. A third does not start." |
| Risk tier in the workflow | Three levels, so that small changes skip the heavy steps |
| Owner try-out script | Every package that changes a screen carries a script of five to ten steps, about ten minutes |
| Delegated acceptance is named | It is recorded as delegated and counts as "in review", not "done" |
| One decision log | A decision is recorded only when it changes a rule, the plan or a specification. Small choices go in the package log |
| Dated owner-input list | First in the status file, ordered by what each input unblocks (O-16) |
| Decision-rights matrix (ADR-029) | Level 0: the build agent decides and logs. Level 1: it decides and lists the choice in the weekly digest. Level 2: the owner approves before work. Level 3: the owner and a licensed professional. Raised to the owner with the default "approve" (O-20). The levels are written "level 0–3"; T0–T3 means autonomy tiers only |
| The stopping rule | "Three failures in a row" stands; each failure and the hypothesis tested are recorded in the log |

| Not adopted | Reason (review) |
| --- | --- |
| Monthly DORA metrics | Nothing is deployed |
| A mutation-score gate | Weight without a measured need |
| A merge queue and dark merges | There is one writer |
| A second decision-record system (one ADR per file) | One decision log; ADR-030 is dropped |
| A different-model reviewer as a rule | Not adopted as a rule |

Removed from the Opus edition (F-177): P4 (one ADR per file), P5 (merge queue), P8 (DORA metrics), and quality gate Q1 (mutation score).

#### C. Quality gates (`quality-gates.md`)

| # | Finding | Proposed wording | Status |
| --- | --- | --- | --- |
| Q2 | Expected values sometimes written from the code under test | "Expected values in tests of calculation come from an independent source: a hand calculation, a worked example from the instrument, or a second implementation. The source is named in the test." | Kept. The five reference sites with hand calculations (B0 exit test) are this rule applied |
| Q3 | Dependent tests chosen by register | Changes to the core run the tests of the modules that depend on it (`just test-module`) | Kept; already built (D-076) |
| Q4 | Missing gates | The fitness functions of section 22 that guard data and money are required checks now; the rest at go-live | Changed from the Opus edition (F-043) |
| Q5 | "Never weaken a check" | Keep verbatim. Add: "Moving a check from blocking to advisory counts as weakening." | Kept |

The self-audit with "Fix and report" (D-011, plan 08 §8.6, work package B0.9) is a product feature in `server.audit`. It is not a fitness function, and the fitness functions do not replace it. Restored from plan 08 (F-173).

#### D. Domain rulebooks

| # | Finding | Proposed wording or change | Status |
| --- | --- | --- | --- |
| D1 | The national code | "The national reference is NBCS 2026 (SP 7:2026), cited by lettered part. A rule with legal force cites the edition the adopting instrument cites; the NBCS value is shown beside it as guidance. Each citation declares `reference_kind` and its adoption status (9.3)." | Changed from the Opus edition (F-130): rewritten per DT-03; raised to the owner (O-1) |
| D2 | UP packs predate the 2025 bye-laws | "UP development-authority packs are built on the 2025 bye-laws as amended. The 2008 bye-laws are kept as a live pack: they govern new projects on plots allotted earlier where the allotment document is silent (9.4)." | Changed from the Opus edition (F-138) |
| D3 | FAR counting rules lived in the catalogue | "What counts towards FAR, ground coverage and height is defined in rule packs (`area_rules`, `height_rule`), never in the catalogue." | Kept |
| D4 | Space types mix facts, preferences and law | "Space types hold neutral facts only. Office preferences live in office data. Jurisdictional rules live in packs." Vastu is an optional scored preference set, never a rule (F-129) | Kept, one addition |
| D5 | "Carpet area" used loosely | "'Carpet area (RERA)' is a reserved term computed only by the RERA measurement pack; other uses say 'net internal area'." | Kept |
| D6 | Measurement rounding mixed with display rounding | "Measurement rounding follows the measurement pack and is applied once, at the measured quantity. Display rounding never feeds a calculation." | Kept |
| D7 | IS 1200 treated as one rule set | "IS 1200 is implemented as one measurement pack per part used, each with worked examples. Rate books are pinned by edition." | Kept |
| D8 | Layers conflate four things | Classification (IFC class required; other classifications after a licence check, P-I), layer view, permission and container state are separate. Plan 07's layer model stands (F-154) | Kept, with the label corrected (F-147) |
| D9 | An app-repair agent could release code | "No agent releases application code. A person approves every release." | Kept |
| D10 | Cross-project reports | Withdrawn | Removed from the Opus edition (F-183): the Opus edition misread plan 08, which already says what the "replacement" said. The plan's item is kept as written |
| D11 | Skills treated as content | Instruction skills are data and grant no tools; scripted skills are reviewed, hash-pinned code | Kept; arrives with the form that needs it (section 8) |
| D12 | Spending limits single-level | Caps per run, per project per day and per office per month, and a platform valve the owner sets as a number (section 17.4; O-7). Reaching a cap pauses with a card; it never kills | Changed from the Opus edition (F-166, F-086, F-097): no "page the operator" |
| D13 | Community content | Community and user sheets serve feasibility with their status shown. A statutory value from them cannot feed a submission-set export until confirmed as in 9.5 | Changed from the Opus edition (F-133, F-132) |
| D14 | Map data licence | Derived databases built from OpenStreetMap data carry ODbL attribution and share-alike duties and are kept apart from the office's own data | Kept |
| D15 | Liability wording | Every result and report names the pack or sheet, its edition and assurance, and what was not checked. The wording is written by a lawyer (O-15) | Changed from the Opus edition (F-144) |

#### E. Rules the rulebooks lacked

The Opus edition listed thirteen missing rules. Each is owned by a section of this blueprint as corrected: public repository and secrets (section 19.6), advisories and supply chain (section 19), the threat model (section 19), DPDP (sections 6 and 19), incident response and restore (section 21, three runbooks), accessibility scope (section 18), AI spending (section 17), versions and release (section 6), liability (D15), map data (D14). Removed from the Opus edition (F-031): "server SLOs" as a rulebook item; no service level is promised at first go-live.

#### What B0.6 needs before it starts

| Need | From |
| --- | --- |
| A decision record amending the B0.6 specification: DT-03; the regulatory family; the rule sheet with source, adoption status and assurance on every value; the format-2 additions the two worked rules need | A build session, owner's approval |
| The authority and building category | Owner (O-16) |
| The bye-law document, from an official source | Owner (O-16) |
| Five sites with hand calculations | Owner (O-16) |

B0.6 is done when the five hand calculations match and the owner has read the rule sheet for one of his own sites (section 25.3).

```
DIAGRAM: rules engine
Layout: left: two rule layers side by side (rule sheet above, verified packs below) with signing keys per origin in a trust box and a private store box; centre: resolver and evaluator inside the core; right: results and consumers; bottom: model facts and site facts; top: adoption chain and the national code; far right: person-only control.
NODES
  Official sources (bye-laws, NBC 2016 as cited, NBCS 2026 parts; archived sha256; allow-list of official domains)  group: Registry
  Adoption chain (edition the adopting instrument cites; reference_kind static or ambulatory) group: Registry
  Rule sheet (any city; values with source, adoption status, assurance, freshness; plan 04) group: Layer 1
  Community sheets and office library (reuse; confirm, dispute, new version)      group: Layer 1
  AI research (proposes values at A0, project layer only)                         group: Layer 1
  Format-2 pack authoring (person; area_rules, height_rule, exemptions, tables with bounds, paths, obligations) group: Layer 2
  Lint (schema, units, typing, exact UNIQUE overlap, table bounds, adoption status, rounding_basis) + A3 tests (boundaries, notes, second transcription) group: Layer 2
  Signing keys per origin (offline or managed key; two-person release for shipped) group: Trust box
  Private store (real packs with quotes, archived sources; loaded by hash)        group: Private store
  Publish -> pack by sha256; signed revocation list                               group: Registry
  Project pins (sheet version or pack hash per jurisdiction layer)                group: Project
  Governing authority question (person answers; never guessed)                    group: Core / Resolver
  Governing base selector (allotment date, conditions, layout status; 2008 pack live) group: Core / Resolver
  Jurisdiction chain resolver: IN -> regulatory family (IN-UP:DA-2025 or IN-UP:IDA-2026) -> authority -> zone -> overlays -> project orders group: Core / Resolver
  Candidate collector (applies_when, bind)                                        group: Core / Resolver
  Exceptions -> hit policy (UNIQUE / PRIORITY / COLLECT agg) -> conflict          group: Core / Resolver
  Evaluator (expression language; decimal; units incl. INR; for_each; pairs; paths; check; report; rounding per rule) group: Core / Evaluator
  Sheet formulas (built-in: envelope, telescopic FAR, coverage, height, parking)  group: Core / Evaluator
  Fixed-point iterator (<=20 rounds) -> not_convergent                            group: Core / Evaluator
  Sanction drift comparator                                                       group: Core / Evaluator
  Model facts via design graph (areas by AreaKind, heights, setbacks per storey, reachability) group: Core / Facts
  Site facts (edge roles, corner flag, road widths, layout status, built-up status, allotment) group: Core / Facts
  Results: pass / pass_with_conditions (obligations) / fail / not_computable / conflict / not_convergent; severity from adoption; assurance; freshness; trace; unrounded and rounded value; result fingerprint group: Outputs
  NBCS 2026 value shown beside the statutory value (guidance)                     group: Outputs
  Consumers: check strip, markers, show-the-working, feasibility report, option cards (FAR charge), export gate (open obligations), agents (read-only) group: Outputs
  Value confirmation (where it bites; clause beside value; official source; no bulk; heavy approval) group: Human control
  Person-only: confirm, update pin, raise assurance, override, project order, name the authority group: Human control
EDGES
  Official sources -> Rule sheet : "value + clause + source link"
  Official sources -> Format-2 pack authoring -> Lint + A3 tests -> Signing keys -> Publish
  Adoption chain -> Rule sheet, Format-2 pack authoring : "adoption block"
  AI research -> Rule sheet : "proposes at A0" (dashed)
  Rule sheet -> Community sheets and office library : "share / reuse (person)"
  Community sheets and office library -> Format-2 pack authoring : "promotion after our own check" (dashed)
  Private store -> Project pins : "load by hash"
  Publish -> Project pins : "only by approved command (H-03)"
  Rule sheet -> Project pins : "sheet version pinned"
  Project pins -> Jurisdiction chain resolver : "load by hash; verify signature + origin; check revocation" ; failure: project read-only for rules ; "unavailable" reported apart from "invalid"
  Governing authority question -> Jurisdiction chain resolver : "authority and family"
  Site facts -> Governing base selector -> Candidate collector
  Jurisdiction chain resolver -> Candidate collector -> Exceptions/hit policy/conflict -> Evaluator
  Project pins -> Sheet formulas : "where no pack covers the authority"
  Model facts, Site facts -> Evaluator, Sheet formulas : "by reference"
  Evaluator -> Fixed-point iterator (when circular)
  Evaluator, Sheet formulas, Sanction drift comparator -> Results -> Consumers
  Results -> NBCS 2026 value shown beside : "where the national guidance differs"
  Value confirmation -> Rule sheet : "raises assurance of one value (recorded, heavy approval)"
  Value confirmation -> Consumers : "export gate: statutory values below a shipped pack need it"
  Person-only -> Project pins, Results : "confirm, update, override, project order closes an obligation (recorded)"
```

**Decisions and plan sections this section changes** (collected in section 26, owner item O-21):

| Decision or plan section | Status |
| --- | --- |
| Plan 04 §4.3 line 39, lines 45 and 50–58 | Stand as the any-city layer; format-2 packs added as a second layer (F-133, O-2) |
| Plan 11 §11.4 rule 7 | Amended: the rule language is a named second expression language (F-133, O-2) |
| D-008 | Stands, restored (F-133) |
| D-100 and plan 02 §2.5 | Stand; the statutory acknowledgement at Issue is recorded as a change (F-139) |
| OW-2 (national code) | Changed per DT-03, raised to the owner (O-1) (F-130) |
| D-001, D-017 | D-001 superseded only in the word "private"; D-017 superseded once the ruleset on `main` is on (F-054, F-046) |
| D-011, plan 08 §8.6 | Stand, restored (F-173) |
| D-066 and plan 14 | Stand (F-176) |

## 10. Views, drawings and documents

This section builds on the data model (section 6), the rules engine (section 9) and the pipeline (section 7). Everything in it is a proposal unless a source is cited. Clause numbers of the UP bye-laws are those the domain review read at source; any other clause is marked unverified.

Changed from the Opus edition (F-176): component names follow plan 14 (`core.drawings`, `core.interop`, `web.reports` and the other `web.*` ids). The `arc-*` names and container numbers are gone.

### 10.1 Principles

Kept from the Opus edition, unchanged in substance:

1. **A drawing is a view of the model, never a separate copy.** Plans, sections, elevations, details, 3D views and schedules are view definitions (data) evaluated by the core. When the model changes, the views change.
2. **Vector only.** Linework, hatches and text are vectors from the core. Screen captures never go into sheets. Renders appear only on presentation boards, labelled "visualisation" (QA-23, FF-26).
3. **Annotations are bound to elements.** Dimensions, tags and labels reference element IDs and update with them. An annotation whose element is deleted becomes an "orphan" warning. It is never silently lost.
4. **Numbers on sheets are result references.** Areas, levels and schedule totals carry the stamp that says what they were derived from.
5. **Issue is a person's act** (H-06). An issued revision is sealed.

Two principles are added.

6. **The issued file is the record.** The file kept by its hash is what was issued. Re-export from an archived engine is a convenience, not the record (section 6). Changed from the Opus edition (F-036): "byte-identical re-export for ten years" is no longer the promise.
7. **Drafted content is allowed and is always marked.** Lines, hatches and text that a person draws on a view are honest drafting. They carry no quantities and are listed in a "drafted content" report. Changed from the Opus edition (F-145): the Opus edition allowed drafted items in detail views only.

### 10.2 The view-definition model

| Field | Meaning | Example |
| --- | --- | --- |
| `view_id`, `kind` | Plan, ceiling plan, section, elevation, detail, 3D, schedule, sheet, board | `section` |
| `cut` | Plane or box: level and cut height (plans); line, direction and depth (sections); box (3D) | Level 2 at 1.2 m |
| `range` | Top and bottom of the visible range, far clip | L2 −0.3 m to L3 |
| `filters` | Classifications, disciplines, phases, options, element status | Architecture and structure; status "proposed" |
| `view_template` | A saved view template: visibility, graphics overrides and a counter set, on plan 07's layer model. A "lens" is one of these (section 18) | Office "Sanction 1:100" |
| `detail_level` | Coarse, medium or fine: chooses which composition layers draw | Fine |
| `scale` | From the office's scale list. A statutory sheet takes its scale from the pack, never from a model | 1:100 |
| `annotations` | Dimension strings, tags, labels, callouts, revision clouds, each bound to IDs | — |
| `drafted` | Drafted linework, hatches, text and symbols placed on this view, each marked "drafted" | Water line on the site plan |
| `crop` | Crop region in view coordinates | — |
| `stale` | Computed: true if model changes since the last regeneration affect this view | — |

Changed from the Opus edition (F-154): the separate `lens` field is removed. A lens is a saved view template inside this model; plan 07's layer tree stays.

Changed from the Opus edition (F-078): statutory sheet scales come from the pack.

Rules:

- View definitions are elements of the model: versioned, in the log, undoable.
- View templates are data with a hash. Overrides on a view are listed in the inspector, so drift from the template is visible.
- Schedules are typed queries over the model: element class, fields, grouping, sorting, totals. Every cell is a result reference.
- **Element status.** Every element carries one of: existing, proposed, to be demolished. The status drives the notation the bye-law requires for additions and alterations (UP bye-laws §2.2.4, read at source by the domain review). Changed from the Opus edition (F-118): the Opus edition had no such status, so an addition to an existing house could not be drawn.

### 10.3 Components

| Component (plan-14 id) | Language | Does |
| --- | --- | --- |
| `core.drawings` | Rust | View evaluation (cut, range, filters, template styles, stale tracking); hidden-line removal; section fill by material; hatches; line weights by category and scale; annotation layout; text shaping with fonts pinned by hash; sheet composition (title block, viewports, schedules, legends, revision table) |
| `core.interop` writers | Rust | Vector PDF, layered DXF, SVG. DWG only by the route the portal spike decides (10.6) |
| `server.files`, export job | Python calling the core | Runs the headless core on a sealed revision; writes files; runs the export check; archives |
| `web.reports`, `web.design` and the documents screens | TypeScript | Sheet pane, view browser, schedule editor, sheet review screen, Issue dialog |

**Sheets are produced by one core batch command on one branch.** A set of forty sheets is one command with internal threads. It is not forty agent tasks. Changed from the Opus edition (F-069, F-111): the per-sheet fan-out is removed; a view created for a sheet is visible to the same command that places it.

**Orphaned annotations go to a person**, with the deleted element named. A model cannot restore a deleted element, so it is not asked to. Changed from the Opus edition (F-111).

### 10.4 Title blocks, revisions and issue

**Title block fields.** Project; client and architect (free text held by versioned `TextRef`, resolved and pinned at export); the licensed technical person's name and registration; sheet number; title; scale; date; revision letter; status; a QR code. The QR code opens a read-only status page that says whether this sheet and letter is the latest issued. It shows no model content.

**Status values.** Draft, for comment, for submission, for tender, for construction, as built. Changed from the Opus edition (F-145): "for tender" and "as built" added.

**Revisions and issues.** Changed from the Opus edition (F-146): revisions were named sets; they are now per sheet, with an issue per set.

| Thing | Rule |
| --- | --- |
| Revision letter | Per sheet. A sheet that did not change keeps its letter |
| Issue | Per set. One issue names its sheets and the letter of each |
| Issue register | One row per issue: recipient, date, purpose, sheets and letters. It is the transmittal record, and a transmittal sheet is generated from it |
| Revision scheme | Office data. "A, B, C" or "P1, C1" is one office's habit, not a rule of the product. Changed from the Opus edition (F-147) |
| What an issue records | The sealed state fingerprint, engine calculation version, pack hashes, fonts, text versions and file hashes |
| Revision clouds | Generated from the change sets between two issues, filtered to the sheet's views. Rules: annotation-only moves below a threshold are ignored; neighbouring clouds merge. The person may edit them |
| Consultants' sheets | A consultant's PDF or DWG sheet enters the same register with its own number, letter and date, and goes out in the issued set unchanged (path 1 of section 13) |
| Compare | The table that compares two issues: counts, areas, quantities, check results. It is called "Compare". "Rev" is reserved for issued sets (F-155) |

**One pre-flight for every issue.** The same check list runs before any issue, not only before a submission: stale views, orphans, missing title-block fields, sheets not yet reviewed, open statutory failures, unmet obligations of a `pass_with_conditions` result, values below the pack's required assurance.

**The one issue pattern** (ADR-058). Every document that leaves the office follows it: drawings, BOQ, submission set, BBS draft.

1. Checks run on the branch.
2. A draft export is made and the export check runs on the draft.
3. The revision is sealed.
4. A person approves. The card shows the hash of the sealed object.
5. The final export is made. It must match the checked draft except for stamps.
6. The files are archived by hash and the issue register row is written.

Changed from the Opus edition (F-105): in the Opus edition the export check ran after the revision was issued, so a refusal left a dead issued revision. A failed final export now has a retry edge; the export is safe to repeat. Stamps are checked on the final export only (F-111).

**The sheet review screen.** Changed from the Opus edition (F-143): the Opus proposal card reviewed geometry by ghost and change list; sheets had neither.

- Thumbnails of every sheet in the set.
- Each sheet opens at a zoom at which its text can be read.
- A checklist per sheet, taken from the submission pack or the office's own list.
- A "reviewed" state per sheet, set by the person.
- Which sheets were opened is written into the approval record (section 19.2).

**The Issue dialog.** Issue is the heaviest of the three approval weights (Keep, Confirm, Issue; ADR-052). It is a declaration, desktop only, with a passkey assertion over the hash of the sealed set, or an authenticator-app code recorded as weaker. Changed from the Opus edition (F-144, F-148): the Opus edition had no designed dialog and no statement of what was not checked.

The dialog names, in this order:

1. the person issuing and their registration, with the role this decision needs (ADR-053);
2. the sheets and their revision letters;
3. the rule pack, its version and its assurance level;
4. every override, with its reason;
5. every value used below assurance A2;
6. the **"not checked" list**: what Arcazar did not examine for this set.

**Words on screen and on paper.** Arcazar never shows "compliant", "approved" or a bare "pass". It shows "no breach found in 12 checks of pack X (assurance A2)" with a permanent link "not checked: …". The wording of the declaration is written by the lawyer (OD-7, O-15). A passkey proves that the person was present. It does not prove that they understood what they signed.

**Gate modes.** Stage gates SG-1 to SG-3 keep plan 02's modes: Off, Advisory (the default) and Required. Restored from plan 02 (F-149). Gate mode does not switch off the Issue dialog. A statutory acknowledgement is recorded at Issue; this is a named change to plan 02 §2.5 and D-100 (F-139).

### 10.5 Detail views, drafting and the working-drawing set

- A detail view is a view with fine detail and a callout from a parent view.
- Fine detail draws composition layers (plaster, blockwork, insulation, cladding) from the element types. Join rules at corners and slabs are computed in `core.drawings`, not drawn by hand.

The items below are added as B2 scope. Each is small. Changed from the Opus edition (F-145). The claims about what an Indian working-drawing set carries are the domain reviewer's knowledge of practice, except the two bye-law clauses cited; they are checked in the field study (U-22).

| Item | What it is | Phase |
| --- | --- | --- |
| Drafted linework on any view | Lines, hatches, text and symbols marked "drafted"; no quantities; listed in the drafted-content report | B2a |
| Symbol library and legends | Electrical, plumbing and fire symbols with an automatic legend per sheet. The bye-law asks for standard fire symbols on the services sheets of taller buildings (§2.3.7) | B2a for sanction symbols; B2b for the layout tier |
| General notes sheets | Office text held as data, placed on a sheet | B2a |
| Key plan, north point, graphic scale | The bye-law asks for a key plan (§2.3.1) | B2a |
| Indian detail scales | The office's scale list as data; not a fixed international list | B2b |
| Standard detail library | Office details stored once and placed on sheets by reference | B2b |
| Consultants' sheets in the register | As 10.4 | B2b |
| Transmittals | Generated from the issue register | B2a |
| "For tender" and "as built" | Status values (10.4) | B2b; "as built" with the completion set in B5 |

**The layout tier for electrical and plumbing** (ADR-066). In B2b the architect can place hosted symbols (light, fan, socket, switchboard, fixture connections) and schematic runs, with a legend and a point schedule that feeds quantities. This is drawing-level information. Full 3D services authoring stays last, in B5 (D-041 stands). Changed from the Opus edition (F-121): the Opus edition gave no way to draw these layouts until full services modelling. That architects draw them on small jobs is the reviewer's knowledge of practice, unverified (U-22).

### 10.6 The sanction set and the portal

Changed from the Opus edition (F-140): the Opus edition promised a "UP submission set" for the portal's scrutiny tools. Nobody has seen the portal's file rules (U-03). The promise is withdrawn until the spike below passes.

**What Arcazar claims until the spike passes:** "sanction drawings as vector PDF and DXF for the licensed person to finish and file". No document says "portal-ready".

**Scope of the B2a set.** Buildings up to 15 m and four storeys that are not special buildings. The sheets for taller and special buildings arrive in B3, using consultants' drawings as referenced sheets. Changed from the Opus edition (F-118).

**Contents of the set**, from the UP bye-law as the domain review read it. Changed from the Opus edition (F-118): the Opus checklist omitted most of this table.

| Content | Clause (verified at source) | How Arcazar makes it |
| --- | --- | --- |
| Key plan | §2.3.1 | Key plan view from the site context |
| Site plan with plot, roads, setbacks, existing and proposed buildings | §2.3.5 | View over the site model with confirmed edge roles and road widths (section 12) |
| Water supply, drainage and rainwater lines; sewer or septic connection; rooftop rainwater harvesting | §2.3.5, §2.3.6 | **Sanction-level service lines**: simple 2D-in-model elements, not a services model |
| Covered area per floor as a percentage of the plot | §2.3.5 | Core result on the area statement |
| Parking plan | §2.3.5 | View over parking bays; count from the rules engine |
| Floor plans, sections, elevations | §2.3.6 | View definitions |
| Terrace plan with drainage and roof slopes | §2.3.6 | Roof view with drafted slope arrows bound to the roof element |
| Landscape and circulation plan | §2.3.8 | View over site elements |
| Notation for existing, proposed and demolished work | §2.2.4 | Element status (10.2) drives the notation |
| Services and fire sheets for buildings over four storeys or 15 m and special buildings | §2.3.7 | Not in B2a. B3, as referenced consultants' sheets |
| Building information schedule, certified by the structural engineer | Appendix 8 | Generated form, filled from core results; the engineer certifies it by hand |
| Earthquake-resistant design certificate | Appendix 10 | Generated form for the engineer to sign |
| Specification form | §11.1 | Generated form from element types |
| Frame and footing sizes | Sanction checklist (section 7) | From the pre-size an engineer has accepted (label LOD 200) |

The certificate, the signature, the filing and the fees are the licensed person's own acts. Arcazar never automates them (kept from the Opus edition). The approval route (low, medium or high risk; deemed approval) is computed from the pack and selects the sheet list; the named signatory's class is checked against the limits in §14.2 (section 7; F-124).

**The layer table is a placeholder.** The Opus edition printed a layer table (plot, road, setback, footprint, floor outlines, rooms, parking and so on). It was invented, not read from any manual. It stays in the pack as data so that it can be replaced without code changes. It is not evidence that a file will be accepted.

**The portal spike** (ADR-057). It runs before any B2a drawing work.

| Step | What is done |
| --- | --- |
| 1. Reading list | The current drawing-preparation manual and sample files for the development-authority portal. The same for one industrial development authority. The UPSIDA Smart DCR scrutiny manual |
| 2. Test file | Arcazar makes one test file for a simple plotted house |
| 3. Upload | A licensed person uploads it through a real account |
| 4. Record | The result is recorded: accepted, rejected with reasons, or needs hand finishing and what kind |
| 5. Decision | The export format and the DWG route are decided (section 13) |

Corrected on verification: a UPSIDA Smart DCR scrutiny manual exists and, on a search extract only, points to a DWG prepared to the system's own layers, not a generic layered DXF (U-04). No manual was found for the development-authority portal (U-03). So the spike targets prepared DWG. The possible DWG routes are: an unmodified MPL-2.0 library isolated on the server after its provenance is read; a paid converter; or conversion by the licensed person in their own CAD (F-034). LibreDWG is GPL-3.0 and is forbidden. Until the route is decided, DXF is what Arcazar itself writes.

If the portal needs a prepared DWG that no permitted route can write, B2a changes shape. This is stated as not reconciled in the review.

### 10.7 Runtime view: from model change to updated sheet

1. A wall moves (a command is applied).
2. The core marks affected views stale: those whose cut, range or filters meet the change.
3. Open views regenerate in the core worker, element by element.
4. Closed sheets regenerate on open or on export.
5. Schedules re-query; totals carry new result references.
6. The person opens Impact (section 18) to see which sheets the change touched.
7. At issue, the pattern of 10.4 runs: checks, draft export and export check, seal, approve, final export, archive.

```
DIAGRAM: view and document derivation
Layout: left: model and data; centre: derivation pipeline in the core; right: outputs; bottom: the issue pattern and the archive.
NODES
  Model elements + types + compositions + status (existing / proposed / demolished)   group: Model
  Design graph (hosting, spaces, imported references)   group: Model
  View definitions (cut, range, filters, view template, detail level, scale, annotations, drafted content)   group: Model
  View templates (hashed) + submission pack (sheet list by route, scales, placeholder layer standard)   group: Data
  Rule results + quantities (result references)   group: Data
  Fonts (pinned by hash) + versioned text (TextRef)   group: Data
  Consultants' sheets (PDF, DWG) in the register   group: Data
  Stale tracker (which views a change affects)   group: core.drawings
  View evaluation: cut + range + filter + template style   group: core.drawings
  Linework: hidden line, section fill, hatches, line weights, annotation layout   group: core.drawings
  Schedule engine (typed queries; totals as result references)   group: core.drawings
  Sheet composer, one batch command (title block, viewports, schedules, legends, revision table, clouds)   group: core.drawings
  Statutory forms generator (Appendix 8, Appendix 10, specification form)   group: core.drawings
  Writers: vector PDF, layered DXF, SVG (DWG by the spike's route)   group: core.interop
  Pre-flight (stale, orphans, fields, open statutory failures, unmet obligations, low assurance)   group: Issue pattern
  Draft export + export check (no raster; pack layers; closed outlines)   group: Issue pattern
  Seal revision   group: Issue pattern
  Sheet review screen (every sheet opened; reviewed state)   group: Human control
  Issue dialog (person, registration, sheets, pack and assurance, overrides, not checked; H-06)   group: Human control
  Final export (matches the checked draft except stamps)   group: Issue pattern
  Screen panes (plan, section, sheet)   group: Outputs
  Issued set + issue register + transmittal   group: Outputs
  Archive (files by hash; engine build native and WebAssembly)   group: Archive
EDGES
  Model elements -> Stale tracker : "change sets"
  Stale tracker -> View evaluation : "regenerate affected views only"
  View definitions -> View evaluation : "what to draw"
  View templates -> View evaluation : "styles, scales, sheet list"
  Design graph -> View evaluation : "hosting, imported references"
  View evaluation -> Linework : "cut geometry"
  Linework -> Sheet composer : "vector views"
  Fonts -> Sheet composer : "shaping and pinned text"
  Rule results + quantities -> Schedule engine : "typed queries"
  Schedule engine -> Sheet composer : "tables"
  Rule results + quantities -> Statutory forms generator : "form fields"
  Statutory forms generator -> Sheet composer : "forms in the set"
  Consultants' sheets -> Sheet composer : "referenced, unchanged"
  Linework -> Screen panes : "live, in the core worker"
  Sheet composer -> Pre-flight : "candidate set"
  Pre-flight -> Draft export + export check : "writers run on the branch" ; failure: items missing -> listed for the person
  Sheet composer -> Writers : "vector primitives only"
  Writers -> Draft export + export check : "draft files"
  Draft export + export check -> Seal revision : "draft passed" ; failure: check refuses -> back to the person with reasons
  Seal revision -> Sheet review screen : "sealed hash"
  Sheet review screen -> Issue dialog : "sheets opened are recorded"
  Issue dialog -> Final export : "heavy approval verified by the authority" ; failure: wrong role or bad signature -> refused
  Final export -> Issued set + issue register + transmittal : "files by hash" ; failure: export error -> retry (safe to repeat)
  Issued set + issue register + transmittal -> Archive : "engine version, packs, fonts, text versions, file hashes"
```

### 10.8 Failure modes and checks

| Failure | Prevention | Check |
| --- | --- | --- |
| A raster slips into a plan | Writers accept vector primitives only | FF-26 |
| An issued revision whose export then fails the check | Export check runs on the draft, before the seal and the approval | Issue-pattern test |
| Annotation silently lost | Orphan warnings sent to a person with the element named | Orphan report test |
| Wrong area on a sheet | Result references only | FF-20 |
| A file the portal rejects | No "portal-ready" claim; the spike with a real upload; layer standard as pack data | Spike record; pack fixture test after the spike |
| A person relies on "12/12" as compliance | The fixed wording and the "not checked" list | Wording lint on screens and reports |
| A set approved with sheets nobody opened | Sheet review screen; opened sheets in the approval record | Approval-record test |
| A consultant's sheet goes out at the wrong revision | Register row per foreign sheet with letter and date | Register test |
| View drift from its template | Overrides listed | Template diff report |

**Open items.** The portal's file rules (U-03) and the content of the UPSIDA manual (U-04). Devanagari shaping quality in PDF and in DXF text (UV-6). The DWG route (section 13). The wording of the Issue declaration (O-15).

---

## 11. Quantities and cost

This section builds on sections 6 and 9. Everything in it is a proposal unless a source is cited. Statements about how tender BOQs are prepared in India are the domain reviewer's knowledge of practice and are unverified until the field study (U-22); the current schedule of rates and code editions are unverified (U-29).

Changed from the Opus edition (F-176): `arc-quantities` is `core.quantities`; cost is `core.cost`.

### 11.1 Principles

Kept from the Opus edition:

1. **Quantities are computed by the core** from geometry and types, under a measurement pack. They are never typed into a spreadsheet and never produced by a language model.
2. **Measurement rules are data.** Each measurement pack encodes one method: IS 1200, one pack per part (earthwork, concrete, masonry, plastering, flooring and so on), or an office method. Packs are versioned, hashed and pinned per project, like rule packs.
3. **Rounding for measurement is separate from rounding for display.** The pack states the measurement unit and rounding per item; display follows the user's settings.
4. **Every quantity line shows its working**: formula, deductions, and the elements it came from.

Added:

5. **Take-off is a core function, not an agent workflow.** It runs when the model changes, with no model call and no run. Only issuing a BOQ is a workflow-level gate. Changed from the Opus edition (F-096).
6. **A tender BOQ is more than a take-off of what is modelled.** It also carries declared items, formwork, a steel allowance and a rate build-up (11.3). Changed from the Opus edition (F-141).
7. **No bare numbers in an issued report.** In an issue context, any sentence of prose that holds a number not tied to a core result is dropped from the report. Changed from the Opus edition (F-110): the Opus check marked such numbers but had no failure path.

### 11.2 Components

| Component | Does |
| --- | --- |
| `core.quantities` (Rust) | Takes off by element class: lengths, areas, volumes, counts, weights. Applies the pack's deduction rules. Computes formwork from concrete faces. Evaluates derived-and-declared items. Groups into BOQ items by level where the schedule item varies with level. Produces traces |
| `core.cost` (Rust) | BOQ × rates through the rate build-up; area-rate estimates; cost per m² by use; contingencies and escalation |
| Measurement packs (data) | IS 1200 parts as packs, with item codes, units, deduction thresholds and rounding. Editions to verify (UV-27, U-29) |
| Rate books and rate build-up (office data) | Rates per item with region, date and source; the build-up of 11.3. The office's own data, never public |
| Quantities screens (`web.*`) | BOQ table with the model highlighted; rate overrides; scenarios; Compare |
| Agent help | An agent may assemble a report and explain a cost difference from the working. It never computes a number. The first agent form has one profile; a quantities profile arrives with the stage that needs it (section 8) |

### 11.3 What a tender BOQ carries

Changed from the Opus edition (F-141, ADR-065): this whole sub-section is new.

| Part | What it is | How the rule "the core computes" is kept | Phase |
| --- | --- | --- | --- |
| **Measured items** | Quantities taken off modelled elements under the measurement pack | As before | B2b |
| **Derived and declared items** | Items that are never modelled: excavation with working space, plain concrete under footings, anti-termite treatment, damp-proof course, waterproofing, curing, painting coats, provisional sums | The quantity is a formula over model results, written in the pack or by the office (for example: footing plan area × thickness). The core evaluates it. The line is marked "allowance" and shows its basis. A lump sum is a declared item with quantity 1 and a stated basis | B2b |
| **Formwork** | Area of formwork in contact with concrete | Taken off from the faces of concrete elements, by member type | B2b |
| **Steel allowance** | Reinforcement by weight before any bar schedule exists | Concrete volume × a ratio per member type. The ratio is office data with its source shown. The line is marked "allowance, not a design". When an engineer's bar data exists (section 16), the allowance is replaced and the two are compared | B2b |
| **Level-dependent items** | Schedule items that change with floor level or height | Each element carries its level; the pack maps element and level to the item | B2b |
| **Rate build-up** | Schedule edition, cost index, lead and lift, contractor's profit and overheads, labour cess, taxes | Each is office data with date and source. The core multiplies; the working shows every factor | B2b |
| **Area-rate estimates** | A rough estimate at the concept stage and a preliminary estimate at the preliminary stage, on area rates | Core areas × office area rates by use. Shown as a range with the rates named | B1, at design stages P3 and P4 |

Why the early estimates matter: the Council of Architecture's fee stages ask for a rough estimate at stage 2 and a preliminary estimate at stage 3 (as read by the domain review; the current official text is unverified, U-30). They are part of the first paid product (the B1 site and concept studio).

A purchasable-FAR charge, where an option uses it, is a rule result with a money unit (section 9). It appears on the estimate as its own line.

### 11.4 Data

- `measurement_pack(hash, method, version, items[], deduction_rules[], declared_items[], rounding[])`.
- `rate_book(account, id, version, items[] {code, rate, unit, region, date, source})`.
- `rate_buildup(account, id, version, schedule_edition, index, percentages[], taxes[])`.
- `area_rates(account, id, version, use, rate_low, rate_high, date, source)`.
- `boq_result`: computed, with result references, traces and the pack hash. It is not stored as truth; it is regenerated from the model.
- Cost scenarios are option branches with their own BOQ. Comparing two is the Compare table.

### 11.5 Runtime views

**Change a wall type, see the cost.**

1. The architect changes 120 m of wall from 230 mm brick to 200 mm AAC block.
2. `core.quantities` re-takes off the affected elements only.
3. BOQ items for masonry and plaster change; the cost updates.
4. The cost counter in the status bar shows the change. The Impact popover (section 18) shows the working: quantities × rates, with deductions.

**Issue a BOQ.** It follows the one issue pattern (ADR-058): checks → draft export and export check → seal → approve, with the hash on the card → final export → archive, with a row in the issue register. Changed from the Opus edition (F-105): the Opus edition issued a BOQ with no seal, export or archive. An item with no rate is listed on the pre-flight; it does not stop a draft.

### 11.6 Reconciliation checks

- Quantities at the tender stage reconcile with the preliminary stage within stated tolerances.
- Quantities from imported consultant models are kept separate and labelled "from consultant model".
- The steel allowance is compared with the engineer's bar data when that exists: kilograms per m³ by member type, shown as a professional note, never a refusal.
- No BBS total appears in any report before a BBS draft exists (section 16).

### 11.7 Failure modes

| Failure | Prevention | Check |
| --- | --- | --- |
| Double-counting at junctions | Join rules; one owner per volume | Junction fixtures |
| Wrong deduction rule | Pack tests with worked examples per item | Pack test suite |
| An allowance read as a measured quantity | "Allowance" mark and basis on every such line, on screen and in the export | Export test |
| Rates out of date | Rate and index dates shown; old ones highlighted | Rate age report |
| A language model "estimates" a number | Agent tool results carry no free numbers; bare numbers dropped from issued reports | FF-20; issue-context test |
| A BOQ issued without a sealed, archived file | The issue pattern | Issue-pattern test |

**Open items.** IS 1200 editions and items (UV-27). The current schedule of rates and index (U-29). Which rate sources an office may load under its own licences. The acceptance check of plan 12's B2 exit test stands: quantities match a hand take-off.

---

## 12. Site, terrain and context

This section is a proposal unless a source is cited. It builds on sections 6, 7 (stage P1) and 9.

### 12.1 Components

| Component | Does |
| --- | --- |
| `core.site` (Rust) | Plot boundary from deed bearings and distances, survey points or a trace; closure check; area; edges with their roles and roads; levels; terrain surface; envelope from setbacks and height rules |
| Map adapter (`web.map`, TypeScript) | The map library behind our own map interface; base tiles; pin; trace tool |
| Context fetcher (Python, in `server.context`) | Buildings, roads, trees and terrain for a bounding box from allowed sources; numbers only in, typed data out |
| Sun and shadow (core) | Solar positions by date and latitude; shadow casting; sun hours on facades and open spaces |
| Site screen (TypeScript) | Map, site plan, terrain; the rule sheet; the authority question; boundary and site-fact confirmation |

Changed from the Opus edition (F-176): component names are plan-14 module ids. The web module ids are plan 14's `web.map` and `web.plot` (checked against plan 14 in the cross-document check).

Removed from the Opus edition (F-114): "pads and cut/fill volumes" from the P1 site step. Cut-and-fill needs a building. It is computed once blocks exist (P3 onward), by the core.

### 12.2 The authority question

Changed from the Opus edition (F-116): the Opus edition derived the rules from the map pin through one state rulebook. Uttar Pradesh has at least two regulatory families with different parent Acts, plus the housing board, cantonments and municipal bodies (UP instruments, primary source; which authority has adopted what is unverified, U-28).

1. The site step **asks the person** which authority governs the plot and which regulatory family it belongs to (`IN-UP:DA-2025` or `IN-UP:IDA-2026`, section 9, ADR-054).
2. The map pin may suggest an answer. A suggestion is shown as a suggestion.
3. The core **refuses to guess**. Until the person answers, no rule sheet is selected and the envelope is not computed.
4. The answer is confirmed with the boundary at DP-BOUNDARY and is part of the same Confirm.

No model decides which packs apply. The core looks them up from the confirmed authority and the site facts (F-078).

### 12.3 Site facts

Changed from the Opus edition (F-128, F-138): the envelope depends on facts the Opus site model did not hold. These are added to `core.site` and confirmed by a person at DP-BOUNDARY.

| Fact | Held on | Why the rules need it |
| --- | --- | --- |
| Edge role: front, side or rear | Each plot edge | Setbacks differ by edge |
| Corner flag | The plot | Corner plots have their own setback rules |
| Abutting road, with its **existing** width and its **master-plan** width | Each edge that meets a road | Road width drives height, FAR and purchasable FAR; land surrendered for widening changes the plot area used |
| Built-up or non-built-up area | The plot | The bye-laws set different values for each |
| Layout approval status | The plot | Decides the approval route (section 7.5) |
| Allotment date and allotment conditions | The plot | For a plot allotted or auctioned earlier, the base FAR in the allotment document, or failing that the 2008 bye-laws, applies, with a charge on the difference (UP bye-laws §2.1.3, Appendix 16, primary source) |
| Seismic zone | The site | An input to pre-sizing (section 7.3); looked up by the core, never chosen by a model |
| Nearby constraints: electric lines, protected monuments, riverbanks | The site, as overlays | Each can add a setback or a prohibition. Entered by the person; context data is never treated as survey |

Rules select the governing base by these facts. "A later effective date wins" is no longer the rule for old plots (section 9.4).

### 12.4 Boundary confirmation (H-13)

Kept from the Opus edition.

1. Sources are compared: the deed (bearings and distances), the survey (points) and a trace on the map.
2. The core computes each area and the closure error. Differences are shown on the boundary card, for example: "Deed 1,204.6 m²; trace 1,199.8 m² (−0.4%); closure 0.03 m".
3. The person confirms one source as the boundary (H-13). This is a Confirm (section 18). The card restates the value and its consequence. Until then, envelope and FAR results are marked provisional.

Changed from the Opus edition (F-092): bearings read from a deed by a model are not confirmed through a summary. Each extracted value is shown beside its source crop. The person can also enter bearings by hand. Rows that do not reconcile with a stated total are flagged by the core. Deed intake through the quarantined reader arrives in B1; in B0 the boundary is traced, entered or imported from DXF.

Plot areas are displayed in m², ft² and square yards; stored values stay metric (section 18, F-163).

### 12.5 Terrain

- A terrain surface is a triangulated mesh in the core from survey points or contours. Breaklines are respected.
- The plinth level and the "ground level" used for height rules follow the pack's `height_rule` (section 9).
- Once blocks exist, building pads cut and fill the terrain, and the volumes come from the core.

### 12.6 Context and data licences

- OpenStreetMap data is under ODbL. Context data is kept per project, attributed on sheets and boards, and never merged into a product database.
- Elevation data sources are chosen by licence before use. `docs/libraries.md` is the gate.
- The context cache carries the date it was fetched.

### 12.7 Uploaded site files

Changed from the Opus edition (F-032): every uploaded file that the server parses (a DXF survey, a deed PDF, an image) is read in a separate short-lived process with no network, no credentials, a read-only file system, and memory and time limits. It returns typed data only. This applies from the first server-side import (section 13.5, ADR-059).

### 12.8 Failure modes

| Failure | Prevention | Check |
| --- | --- | --- |
| Boundary wrong by a datum shift | Source comparison; closure; a person confirms | Fixture with a shifted trace |
| Wrong rulebook applied (for example Noida under development-authority rules) | The authority question; the core refuses to guess | Test: no envelope without a confirmed authority |
| Front edge taken as a side | Edge roles confirmed at DP-BOUNDARY | Fixture with a corner plot |
| Old plot checked against new base FAR | Allotment date and conditions as plot facts | Fixture from Appendix 16 |
| Context data mistaken for survey | Labels "context, not survey"; not used for setbacks | Interface test |
| Map service down | Cached tiles; site work continues without context | Offline test |
| Licence breach on context data | Attribution generator; per-project storage | Sheet attribution test |
| Hostile or malformed upload | Sandboxed parser; limits | Fuzz test on the DXF reader |

**Open items.** Elevation data source; Survey of India data access terms; which UP authorities fall in which family, and from when (U-28).

## 13. Interoperability: IFC, DXF, BCF, IDS and consultant information

This section is a proposal unless a source is cited. It builds on sections 6.2, 7.3 and 10.

### 13.1 Formats and libraries

Every library sits behind our own interface in `core.interop`. Every licence is re-read on the day the library enters `docs/libraries.md`; that register is the gate.

Changed from the Opus edition (F-045): one row per library, saying what it reads and writes, its phase and its licence. The Opus edition changed plan 11's library register without a record. The changes are named in the last column.

| Format | Direction | Library | Reads and writes | Phase | Licence | Change against plan 11 |
| --- | --- | --- | --- | --- | --- | --- |
| DXF | In (survey, old plans, underlays) and out (drawings) | Own reader and writer | Reads and writes DXF | In use now | Own code | None. The reader is fuzzed and runs sandboxed for uploads |
| DWG | Undecided | None yet | — | Route decided at B2 entry | LibreDWG is GPL-3.0, forbidden. `acadrust` is MPL-2.0, a candidate only after its provenance is read | No DWG is claimed |
| PDF | Out (vector) | Own writer; krilla and harfrust are candidates for PDF and text shaping | Writes PDF | B1 | Candidates unverified (U-33) | Read before any use |
| PDF and DWG sheets from consultants | In, as files in the drawing register | None: stored and referenced, not parsed | — | B2 | — | New (path 1 below) |
| IFC 4 | In (browser) | web-ifc, in an isolated worker | Reads IFC | B3 | MPL-2.0, unmodified and isolated | Named: browser import |
| IFC 4 | Validation only (server) | IfcOpenShell | Reads IFC | B3 | LGPL, unmodified, server only | Named: "validation only" narrows plan 11 |
| IFC 4 | Out | Own Rust IFC writer | Writes IFC | B3 | Own code | Named: a change to plan 11's library register |
| BCF 3.0 | In and out | Own code | Reads and writes BCF | B3 (list), B4 (workflow) | Own code | None |
| IDS 1.0 | Information requirements | Own module in `core.rules` | Reads IDS | B3 | Own code | None |
| Geometry cross-check | — | Clipper2 | — | In use now | BSL-1.0 | Stays (plan B0.2) |

**DXF is what Arcazar writes.**

Changed from the Opus edition (F-034, F-140): "DWG export later" is removed. No document claims DWG output until a route exists. The route is decided at B2 entry, as part of the portal spike (section 10.6, ADR-057), which targets a prepared DWG. Corrected on verification: a UPSIDA Smart DCR scrutiny manual points, on a search extract only, to a DWG prepared to the system's own layers (U-04), so the need for DWG is likelier than "DXF is enough".

The three candidate routes:

| Route | What it is | Condition |
| --- | --- | --- |
| A | An unmodified MPL-2.0 library, isolated on the server | Its provenance is read first |
| B | A paid converter | Its terms and cost are read first |
| C | Conversion by the licensed person in their own CAD, from Arcazar's DXF | Always available; the fallback |

Until the decision, the claim is "vector PDF and DXF for the licensed person to finish and file".

### 13.2 Consultant information: three paths

The principle is kept: consultant information is imported, not re-designed. Consultant models are read-only references.

Changed from the Opus edition (F-120): IFC is no longer "the primary path". The Opus edition had no way to take in a consultant's DWG or PDF sheets, which is how consultants serving small UP practices are believed to send information (unverified, the domain reviewer's knowledge, U-21). No format is named primary until the field study reports.

| Path | What the consultant sends | What Arcazar does | Arrives |
| --- | --- | --- | --- |
| 1. Referenced sheets | PDF and DWG sheets | The sheets enter the drawing register and the issued set as they are, with their own numbers, revision tracking and transmittals (section 10). Nothing is parsed | B2 |
| 2. Underlay and confirm | A framing plan or layout as DXF, PDF, or DWG | The drawing is shown under a level. A person confirms column, beam and footing sizes from it into the accepted structure. Each confirmed value records who confirmed it and from which sheet and revision | B3; DWG underlays depend on the DWG route |
| 3. IFC import | IFC 4 | A versioned read-only reference model, as below | B3 |

The order in which paths 2 and 3 are built is set by the field study (section 25).

**Path 3 in steps.**

1. The import worker decodes the file in chunks in the browser. The server re-validates it in a sandboxed process and writes chunked commands into an `ImportedModel` layer. Elements are linked by `ReferenceOf` and are read-only to Arcazar users.
2. **Matching.** Grids and levels are matched to the architecture. Deviations are listed: "Grid C offset 25 mm; Level 3 at +9.60 against +9.65".
3. **Import report.** Counts by class, unknown entities, property sets present, geometry errors, deviations.
4. **Re-import in place.** A new version replaces the old by IFC GlobalId. Changes are shown as a revision delta. Issues attached to removed elements are flagged. Re-import is chunked like import, with a clean-up path if it fails.
5. **Accept as basis (H-22).** A person accepts the consultant's information for coordination and documents. This is a Confirm. The decision declares the role it needs, and the role is checked at signing and written into the signed record (ADR-053).

**Honest limits.**

- Imported elements keep their own geometry. Arcazar does not re-author them.
- Quantities from imports are labelled "from consultant model".
- The automatic reroute of the clash loop applies only to services authored in Arcazar (B5). For imported models a clash becomes an issue for its owner.
- If no services information exists, penetrations and sleeves cannot be derived, and the coordination panel says so.

### 13.3 Clash identity and issues

Changed from the Opus edition (F-106, F-157): a clash keeps a **stable identity** across re-imports: the element pair plus its location. It has a permanent short ID that is never changed and never reused. In the Opus design, issues were raised again each round under new keys.

- Each side of a clash shows its owner.
- "Assign" creates an issue with a viewpoint.
- Reports export as BCF and PDF.
- After a re-import, a clash that is gone is marked "verified closed"; one that remains keeps its ID and its history.

Section 15 holds the workflow: assign, BCF, re-import, verify.

### 13.4 IFC export

- Generated from the design graph, so IFC relations (containment, voids, fills, space boundaries) equal graph edges.
- A fidelity report lists what did not map, for example drafted 2D linework and custom parameters without a property set.
- IFC GlobalIds are stable across exports, derived from element IDs.
- An IFC class is required on every element; other classifications are added only after a licence check (P-I, kept).

### 13.5 Every parser is sandboxed

Changed from the Opus edition (F-032): the Opus edition parsed untrusted files on the server with no stated isolation.

Every parser of a user-supplied file (IFC, PDF, DXF, images, spreadsheets) runs in a separate short-lived process with:

- no network and no credentials;
- a read-only file system;
- memory and time limits;
- typed data as its only output.

Upload size limits apply before parsing. The Rust DXF reader is fuzzed. Hidden text in PDFs is detected by the quarantined reader (section 8). This applies from the first server-side import and is a B1 go-live gate (ADR-059; section 19 holds the threat-model row).

### 13.6 Failure modes

| Failure | Prevention | Check |
| --- | --- | --- |
| Huge IFC freezes the application | Chunked import in a worker; group commit | 500 MB fixture |
| Malformed or hostile file attacks the server | Sandboxed parser; limits; fuzzing | Fuzz run; sandbox escape test |
| Hostile text in a file steers an agent | File text is untrusted; quarantined reader only; typed fields | Injection suite, with hidden-text cases |
| Re-import loses issues | GlobalId match; stable clash identity; flagged orphans | Re-import fixture |
| MPL library modified by mistake | Vendored unmodified; hash check | FF-05 |
| A DWG is promised that cannot be written lawfully | No DWG claim before the B2-entry decision | Document check |
| A confirmed size drifts from the consultant's new revision | The confirmation records sheet and revision; a newer revision marks it stale | Underlay fixture |

**Open items.** The DWG route (decided at B2 entry); IFC 4.3 scope; how consultants serving small UP practices send information (U-21, the field study, now).

## 14. Rendering and presentation

This section builds on sections 18 and 19. Everything in it is a proposal unless a source is cited. The review found little to change here. Plan 10 (render studio) and decision D-047 stand; this section adds only what the architecture needs.

Changed from the Opus edition (F-176): the render service is part of `server.jobs` and, once DBOS lands, `agents.runtime`; boards are `web.reports`. Container numbers are gone.

### 14.1 Two kinds of image

Kept from the Opus edition.

| Kind | Made by | Truthfulness | Where it may appear |
| --- | --- | --- | --- |
| **Model views** | The renderer, from the model (view templates, materials, sun) | Geometry is exact | Anywhere, including sheets as vector linework or as labelled 3D views |
| **AI impressions and renders** | Image models, through our own image-model interface | Not exact. Labelled "visualisation, not a design document" | Boards and presentations only. **Never on issued sheets** |

### 14.2 What arrives when

The phases are those of plan 12 (its rendering row, D-047). Nothing here moves them.

| Item | Phase | Note |
| --- | --- | --- |
| AI impression from a plain view | B1 | Part of the client presentation in the site and concept studio. Always labelled an impression |
| Live view with cameras, sun, materials and walkthrough paths; renders from image models guided by the live view | B3 | WebGL2 first; WebGPU at a measured need (section 18) |
| Draft video | B3 | Recorded frame by frame from the live view. Restored from plan 10 (F-185): the PIA had it coming "from a video model"; the plan's wording stands |
| Hand-off to other render tools: glTF, USD or IFC with materials | B3 | Restored from plan 10 (F-181): the Opus edition did not mention it. Optional, for studios that keep their own tools |
| High-resolution stills, series and walkthrough films | B5 | Each job states its cost before it starts |

### 14.3 Components

- **Render jobs.** Durable jobs. Prompts are templates filled from fields (style, time of day, people, materials). Guides from model views (depth, edges, masks) keep the image close to the design. The cost is checked against the caps of section 17 before each call; reaching a cap pauses with a card and never kills the job (F-086).
- **Template prompts only.** No free text from untrusted content reaches an image vendor (section 19).
- **Boards.** A board is a document of items: views, renders, text, images, and area statements as result references. It has layouts and can be shared by a server-rendered link, if the owner approves share links at B1 (O-12).
- **Walkthroughs.** Camera paths over the model, rendered by our own renderer. Any AI video is labelled visualisation.
- **Vendor register.** Each image vendor's terms, retention and price are recorded per vendor (section 19; F-064). Image-model prices are unverified on the day (U-14).

### 14.4 Failure modes

| Failure | Prevention | Check |
| --- | --- | --- |
| A render on a sanction or tender sheet | The sheet composer refuses image-model items | Export check (section 10) |
| A render prompt carries project text out | Template fields only | Egress test |
| Cost overrun | Caps of section 17; pause with a card | Cap test |
| Image licence unclear | Vendor terms recorded | Vendor register |

**Open items.** Vendor choice by terms and price. An on-premise image model as an option.

---

## 15. Collaboration and review

This section builds on sections 6, 13, 19 and 20. Everything in it is a proposal unless a source is cited.

Changed from the Opus edition (F-176): the modules are `server.collab`, `server.accounts`, `server.approvals` and `core.clash`.

### 15.1 What collaboration means here

| Need | Mechanism | Arrives |
| --- | --- | --- |
| Several people editing | One authority (`core.authority`, a library in the Python server) orders all commands; clients apply optimistically and rebase; no hard locks on people | B1 if office accounts are approved (O-12); full team work in B4 |
| Seeing each other | Presence (cursors, selections, soft locks) on a lossy channel | B4 |
| Working apart | Branches and options. Option branches are never merged; the person chooses one | B1 |
| Commenting | Comments attached to elements, views or sheets. Comment text is free text held by versioned `TextRef`, so it can be erased | B1 |
| Issues | Issues with status, assignee, due date, element links and a viewpoint; BCF import and export. Clashes and rule failures can create issues | B3 for the list; B4 for the full workflow |
| Review sessions | A reviewer opens an issued revision read-only, marks up sheets, and the architect answers each markup | B4 |
| Outside reviewers | Share links to server-rendered pages with no model copy, or a guest member with a role | B1, if approved (O-12) |

Changed from the Opus edition (F-043): a text-collaboration library (Loro or Yjs) is not brought in until a feature needs two people typing in the same text at once. Until then a comment is one person's text.

Changed from the Opus edition (F-069): "merge by re-execution" between agent branches is not part of the first forms. It returns no earlier than B2, only for tasks proven disjoint and with a measured gain (section 8).

### 15.2 Roles, by phase

Changed from the Opus edition (F-075): the Opus edition had one six-role table from the start, with no structural engineer and no licensed technical person. The PIA had three roles. Roles now arrive when something uses them.

| Phase | Roles | Why then |
| --- | --- | --- |
| **B1** | Owner, Editor, Viewer, plus an **export permission** that can be given to an Editor | The first paid product. Only if the owner approves office accounts; this changes D-006 (one person per account) openly (O-12). If he does not, B1 has one person per account |
| **B2** | Adds **Structural engineer** and **Licensed technical person**, each with registration recorded | The sanction set needs an engineer's acceptance of frame and footing sizes and a licensed person's issue. The UP bye-laws set competence limits by class of professional (§14.2, read at source by the domain review) |
| **B4** | The six-role table: Owner, Project lead, Designer, Consultant, Reviewer, Viewer, with the two professional roles kept as registrations on a member | Team work and consultant review |

**Role binding on decisions** (ADR-053). Changed from the Opus edition (F-075): in the Opus edition the signed payload held no role, so anyone on the project could accept "as the engineer".

1. Each kind of decision declares the project role it needs.
2. The approvals component checks that role at signing.
3. The role, and the record that granted it, are written into the signed payload.
4. The authority verifies the signature and the role itself. A signature from the wrong role is refused; this is a case in FF-18.

| Decision | Role needed |
| --- | --- |
| Keep an agent's proposal, the option choice included (a Confirm when the chosen option carries an obligation, such as a purchasable-FAR charge) | Editor (the person who started the run, or one with the project's permission) |
| Confirm the boundary, the brief, a rule value | Owner or Editor; a statutory rule value is a heavy approval |
| Accept a pre-size, or a consultant's structural model as the basis | Structural engineer |
| Keep a sleeve or opening through a structural member | Structural engineer |
| Issue a sanction set | Licensed technical person, within the class limits of §14.2 |
| Accept coordination (the one acceptance card of the coordination stage) | Owner or Editor, named on the card |
| Issue any other set | A member with the export permission |
| Check a BBS draft (section 16) | A named engineer of the party that will use it |

Every approval shows "signed in as" with the person's name (section 17). The policy check is one evaluator reading one table of role × action × resource class (F-035).

### 15.3 The clash workflow with read-only consultant models

Changed from the Opus edition (F-106): the Opus edition showed a loop that takes clashes "from 11 to 0" by proposing fixes. Consultant models are read-only in Arcazar, so that loop cannot act on them. The workflow is redrawn around who owns each side.

**Two cases, stated separately.**

| Case | What Arcazar can do | Phase |
| --- | --- | --- |
| **Imported** discipline (a consultant's model, read-only) | Find, group, assign, report, re-import, verify. The consultant fixes in their own tool | Clash list in B3; full workflow in B4 |
| **Authored** discipline (architecture now; services when authored in B5) | The same, plus "propose fix" and, for authored services only, automatic reroute | Architecture in B4; services in B5 |

Coordination runs for **any two accepted disciplines**. It does not need a services model: architecture against an accepted structural model is a valid run.

**The steps.**

1. **Detect.** `core.clash` checks the two accepted models. It includes clearance, gradient (a drain cannot be rerouted like a duct) and clear-height checks.
2. **Identify.** Each clash has a stable identity: the pair of elements plus the location. It also gets a permanent short marker ID that never changes and is never reused (F-157). A clash found again after a re-import is the same clash, not a new one.
3. **Show the owners.** Each side of a clash shows who owns that element: the architect, or the named consultant.
4. **Assign.** "Assign" creates an issue with a viewpoint, addressed to the owner of the side that should move.
5. **Report.** The clash report exports as BCF and as PDF. The consultant opens the BCF in their own tool.
6. **Fix.** The consultant fixes their model. Where Arcazar owns the element, the architect fixes it, or asks for a proposed fix.
7. **Re-import.** The consultant's new version is imported as a new revision of the reference (section 13). A person accepts it as the basis (a Confirm).
8. **Verify.** The check runs again. A clash moves to "resolved in version N, verify" and closes only when the re-check shows it gone. A clash that is still there stays open under the same ID.
9. **Derive interfaces once, at the end.** Penetrations and sleeves are derived after coordination, not before. LOD 350 here means exactly this: derived penetrations and sleeves. Changed from the Opus edition (F-106): sleeves were kept before the loop had moved the pipes.

Consultants who send sheets, not models, cannot be clash-checked. Their sheets enter the drawing register (section 10) and coordination is by review and issues. How consultants serving small UP offices actually send information is unverified (U-21) and is asked in the field study.

### 15.4 Notifications, the inbox and the digest

- The **inbox** holds decision cards, approvals waiting, mentions, issues assigned and "results changed" notices. Approval cards expire after 7 days.
- Email and phone notifications carry IDs and links only, with no model content (section 19).
- **Daily digest.** When tier T2 exists (B2 at the earliest), every change applied without asking is listed in a daily digest with one-click undo, and dependants are shown at undo (F-088).
- The person who started a run is told when it stops or needs them. There is no "page operator" (F-097).

**What a phone may do** (F-162). A phone may pause, stop, answer a question, and choose between option cards for non-statutory decisions. It never Keeps a proposal with statutory changes, never Confirms a rule value, and never Issues.

### 15.5 Failure modes

| Failure | Prevention | Check |
| --- | --- | --- |
| A removed member keeps reading | Sockets closed or filtered within 60 s | QA-20 test |
| Someone accepts "as the engineer" without being one | Role binding in the signed payload | FF-18 wrong-role case |
| A reviewer edits by mistake | Role table | Role matrix test |
| A clash is re-raised as new after every import | Stable identity and permanent marker ID | Re-import fixture |
| A clash is marked fixed on someone's word | It closes only on a re-check | Verify test |
| "Propose fix" offered on a consultant's element | Offered only where Arcazar owns the element | Ownership test |

**Open items.** Guest pricing. Markup on phones (B6). Whether office accounts and share links arrive at B1 (O-12).

---

## 16. Fabrication outputs (LOD 400)

This section builds on section 7 (the LOD ladder and the phase table), section 9 (packs) and section 10 (the issue pattern). Everything in it is a proposal. It is a **later design, not approved for build**.

Brief to LOD 350 and 400 is one of the owner's goals, so this section is kept whole. It is phased, not removed: it is the **last package group of B5**, and it starts only when its four entry conditions are met (16.2). The owner confirms the market (O-5).

Changed from the Opus edition (F-142): the output is renamed; the inputs are corrected; IS 13920 is added; the checker is changed; entry conditions are added.

Changed from the Opus edition (F-176): the module is `core.structure` (its reinforcement part; a proposal to be checked against plan 14). `arc-fab` is gone.

**A caution on evidence.** Most of what the review found here rests on the domain reviewer's knowledge of site practice: that the contractor prepares the bar bending schedule (BBS) from the engineer's drawings, that a consultant will not sign one made by an architect's software, and how laps are placed. These are unverified (U-22). Code editions are unverified (U-29). That IS 13920 was not cited anywhere in the Opus edition is measured (0 hits).

### 16.1 Scope and honest limits

| Item | Approach | Phase |
| --- | --- | --- |
| **Reinforcement in concrete members** (footings, columns, beams, slabs, stairs, walls) | Laid out from the **engineer's detailed bar data** and a detailing pack | Last group of B5 |
| **"BBS draft for checking against structural drawings"** | Generated from the laid-out bars | Last group of B5 |
| **Cutting plan** from stock lengths | Optimised by the core | Last group of B5 |
| **Reinforcement views** | View definitions over bar sets (section 10) | Last group of B5 |
| Steel connections, curtain wall, ducts, precast | **Imported** fabricator models, checked against the coordinated model, only if supplied | B4 onward |

**What Arcazar does not do.**

- It does not design steel. Bar sizes, numbers, spacing, curtailment and lap zones are the structural engineer's design and are an input. Kept from the Opus edition.
- It does not derive a schedule "by rule" from a per-member summary. Removed from the Opus edition (F-142): "derived by rule from accepted LOD 300 members". A summary such as "4 bars of 16 mm bottom, 2 of 12 mm top, 8 mm links at 150 mm" leaves out where top bars stop, the extra bars at supports, how bars anchor into end columns, and where bars lap. A schedule made without these looks finished and is short of steel.
- It does not sign anything, and it does not ask the design engineer to sign the schedule. Removed from the Opus edition (F-142): "the engineer signs the BBS".
- It is not marketed as LOD 400 until a reference project passes a published audit. Kept.

The output's name says what it is: a **draft for checking**. It is checked against the structural drawings by a named engineer of the party that will use it, usually the contractor's or the site's engineer (unverified practice claim, U-22). The office sets who that person is on each project.

### 16.2 Entry conditions

The package group does not start until all four are true. Each is recorded in the phase status file.

| # | Condition | Who meets it |
| --- | --- | --- |
| 1 | The input is the engineer's detailed bar data: bar runs, curtailment points, support bars, anchorage and lap zones, entered or imported | Design of the input schema; one real set of structural drawings |
| 2 | IS 13920 and the seismic zone are in the detailing pack, with current editions read (U-29) | Pack work, with a structural engineer |
| 3 | Two contractors and two structural engineers have been consulted on whether they would use it and who would check it | The owner, in the field study |
| 4 | The owner confirms the market (O-5) | The owner |

Until then, steel appears in quantities only as an allowance by weight (section 11).

### 16.3 Inputs

1. **Accepted members**: geometry, concrete grade, exposure class. The acceptance is a Confirm by the Structural engineer role (section 15).
2. **The engineer's detailed bar data**, per member or member run. Changed from the Opus edition (F-142): the Opus input was a per-member summary only.

   | Data | Example |
   | --- | --- |
   | Bar runs | Which bars run through which spans, by mark |
   | Curtailment | Where each top and bottom bar stops |
   | Support bars | Extra bars over supports, with lengths |
   | Anchorage | How bars end in end columns and footings |
   | Lap zones | Where laps are allowed, where they are forbidden, and how many bars may lap at one section |
   | Links | Diameter, spacing, and the closer spacing near supports |
   | Starters, chairs, spacers | As the engineer shows them |

   It is entered in a staged parameter panel (section 18) or imported from a spreadsheet template parsed by code. An example beam mark is "BM-203". (The Opus edition's example mark "B1-03" is renamed, because B1 is a build phase.)
3. **Detailing pack** (data, pinned per project like a rule pack):
   - covers by exposure;
   - lap and anchorage lengths as formulas of bar diameter and grades;
   - hook and bend lengths, and bend deductions;
   - minimum and maximum spacing;
   - **ductile detailing rules of IS 13920, selected by the seismic zone**, which comes from the site facts and never from a model (F-078, F-125);
   - bar shapes, and **the name of the shape-code system the pack uses**. Changed from the Opus edition (F-147): "shape code" was written as if one national standard fixed it;
   - stock lengths and rounding of cut lengths.

   Sources: IS 456, IS 13920, IS 2502, SP 34. Editions are unverified (U-29). No verbatim text of these standards goes into the public repository (section 9).

Cover, bar diameters and lap rules come only from the pack and the engineer's data. A language model never chooses them (F-078).

### 16.4 Components

| Component | Does |
| --- | --- |
| `core.structure`, reinforcement part (Rust) | Places bars in each member within cover, following the engineer's runs. Resolves crossings at joints by priority rules. Places laps: **where construction forces them** (column bars at every lift; laps kept out of joints and high-stress zones; laps staggered), inside the engineer's lap zones, **and** where a bar exceeds the stock length. Assigns bar marks. Computes cut lengths with bend deductions and weights by diameter. Aggregates the BBS draft. Optimises cutting (deterministic, with offcut reuse) |
| Detailing pack (data) | As 16.3 |
| Bar sets | Derived elements held as proposals on a branch until checked |
| Batch command | "Lay out all beams on Level 2" is one core batch command with internal threads, not a set of agent tasks (F-069) |
| Agent help | Prepares a run and explains failures from the core's results. Never chooses a bar value, never signs. Workflow graph WG-13, marked "later design" |
| Reinforcement view template | Bars coloured from a muted palette by diameter; congestion shown by pattern, not by a status colour (section 18) |
| BBS draft sheet template | Columns as 16.5 |

Changed from the Opus edition (F-142): the Opus lap rule was only "laps where bars exceed stock length". How laps are forced by construction is the reviewer's knowledge of practice (U-22).

### 16.5 BBS draft format

The columns follow the common Indian format, to verify against the editions of IS 2502 and SP 34 (U-29).

| Column | Example |
| --- | --- |
| Member | BM-203 (Level 2) |
| Bar mark | BM-203-L1 |
| Diameter (mm) | 8 |
| Shape, by the pack's named shape-code system, with a sketch | Closed link with 135° hooks |
| Dimensions a, b, c… | 250, 550 |
| Cut length (mm) | 1,664 |
| Number of members × bars per member | 1 × 28 |
| Total bars | 28 |
| Total length (m) | 46.59 |
| Unit weight (kg/m) | 0.395 |
| Weight (kg) | 18.40 |

Every sheet carries the title "BBS draft for checking against structural drawings", the structural drawing numbers and revisions it was made from, and the pack version.

**Worked cut length** (illustration only):

- an 8 mm link in a 300 × 600 beam with 25 mm cover;
- inner dimensions 250 × 550;
- cut length = 2 × (250 + 550) + 2 × 80 (hooks) − 3 × 16 (three 90° bends) − 2 × 24 (two 135° bends) = 1,600 + 160 − 48 − 48 = 1,664 mm.

The hook and deduction values are illustrative. The hook length used here (ten diameters, 80 mm) must be checked against the current IS 13920 before any pack is written; the reviewer believes the 2016 edition gives a different figure. Unverified (U-29).

### 16.6 Checks (core)

| Check | Severity |
| --- | --- |
| Bar inside the concrete with the required cover | Statutory where the pack's adoption chain says so, else professional |
| Clear spacing within the pack's minimum and maximum | Same |
| Lap and anchorage lengths not less than the formula; laps inside the engineer's zones; not more than the allowed share at one section | Same |
| Ductile detailing rules for the seismic zone | Same |
| Congestion at joints | Professional note |
| BBS totals equal the bar model (count, length, weight) | A defect if not equal; the draft is blocked |
| Every bar traces to a row of the engineer's data | A defect if not; the bar is listed as "not from the engineer's data" |
| Steel per m³ by member type against the earlier allowance (section 11) | Information |

### 16.7 Runtime view: change the engineer's data, see the difference

1. The engineer's revised drawing changes beam link spacing from 150 mm to 125 mm on Level 2. The data is updated in the staged parameter panel; nothing commits until Apply.
2. `core.structure` re-lays only the affected bar sets, on a branch.
3. Checks re-run.
4. The Compare table appears, for example:

   | Item | Before | After | Change |
   | --- | --- | --- | --- |
   | Bars | 19,179 | 19,755 | +576 |
   | Steel | 32.51 t | 33.93 t | +1.42 t |
   | 12 m stock bars | 3,832 | 4,035 | +203 |
   | Checks | no failure found in 12 checks | no failure found in 12 checks | — |

   The figures are from the reference video and only illustrate the screen. Changed from the Opus edition (F-147): the Opus table showed +1.41 t between figures that differ by 1.42. The rule is that a change is computed from unrounded values and shown beside them; where rounding makes the displayed figures disagree with the displayed change, the unrounded values are shown. On a first run there is no "before" column. Changed from the Opus edition (F-155, F-144): the columns are not called "Rev", and "12/12" is not shown.
5. The issue pattern of section 10 runs (ADR-058): checks → draft export and export check → **seal** → check by the named engineer, on the sealed hash → **seal of the checked set** → Issue by a member with the export permission → final export → archive.
6. A check failure at step 5 does not pass as text on a card. Each failure needs an explicit, recorded acceptance by the checker, with a reason, or the draft goes back. Changed from the Opus edition (F-105).

There is one set of approvals: the checker's and the issuer's. The Opus graph had three.

```
DIAGRAM: fabrication and BBS derivation
Layout: top: entry conditions and packs; left: inputs; centre: core.structure reinforcement pipeline; right: outputs; bottom: checks, the named checker and the issue pattern.
NODES
  Entry conditions (bar data as input; IS 13920 and zone in pack; two contractors and two engineers consulted; owner confirms market, O-5)   group: Entry
  Accepted members (Structural engineer's Confirm)   group: Inputs
  Engineer's detailed bar data (runs, curtailment, support bars, anchorage, lap zones, links)   group: Inputs
  Seismic zone (site facts)   group: Inputs
  Detailing pack (covers, laps, anchorage, hooks, bend deductions, spacing, IS 13920 rules, named shape-code system, stock lengths)   group: Packs
  Bar layout (within cover; follows the engineer's runs; joint priority rules)   group: core.structure
  Laps (forced by construction; inside lap zones; over stock length)   group: core.structure
  Bar marks + shapes   group: core.structure
  Cut lengths (bend deductions; rounding)   group: core.structure
  Weights by diameter   group: core.structure
  BBS draft aggregation   group: core.structure
  Cutting optimisation (deterministic; offcut reuse)   group: core.structure
  Checks: cover, spacing, laps, ductile rules, congestion, reconciliation, trace to engineer's data   group: Checks
  Bar sets as proposals on a branch   group: Model
  Reinforcement views (view definitions)   group: Outputs
  BBS draft for checking + cutting plan (vector PDF, spreadsheet)   group: Outputs
  Compare table (bars, tonnes, stock bars, checks)   group: Outputs
  Draft export + export check, then seal   group: Issue pattern
  Named engineer of the party that will use it: check (recorded acceptance per failure)   group: Human control
  Issue (H-06, export permission)   group: Human control
  Final export + archive   group: Issue pattern
EDGES
  Entry conditions -> Bar layout : "the group starts only when all four are met"
  Accepted members -> Bar layout : "geometry, grade, exposure"
  Engineer's detailed bar data -> Bar layout : "the design; never chosen by a model"
  Seismic zone -> Detailing pack : "selects the ductile rules"
  Detailing pack -> Bar layout : "detailing rules"
  Bar layout -> Laps : "bars placed"
  Laps -> Bar marks + shapes : "bars with laps"
  Bar marks + shapes -> Cut lengths : "shapes"
  Cut lengths -> Weights by diameter : "lengths"
  Weights by diameter -> BBS draft aggregation : "rows"
  BBS draft aggregation -> Cutting optimisation : "lengths by diameter"
  Bar layout -> Bar sets as proposals on a branch : "derived elements"
  BBS draft aggregation -> Checks : "totals" ; failure: totals differ from the bar model -> defect, draft blocked
  Bar sets as proposals on a branch -> Checks : "bars"
  Bar sets as proposals on a branch -> Reinforcement views : "views"
  BBS draft aggregation -> BBS draft for checking + cutting plan : "sheet"
  Cutting optimisation -> BBS draft for checking + cutting plan : "cutting plan"
  Engineer's detailed bar data -> Compare table : "any change re-lays affected sets only"
  Checks -> Draft export + export check, then seal : "results attached"
  BBS draft for checking + cutting plan -> Draft export + export check, then seal : "draft files"
  Draft export + export check, then seal -> Named engineer of the party that will use it: check (recorded acceptance per failure) : "sealed hash on the card" ; failure: returned -> back to the engineer's data
  Named engineer of the party that will use it: check (recorded acceptance per failure) -> Issue : "checked set sealed"
  Issue -> Final export + archive : "matches the checked draft except stamps"
```

### 16.8 Failure modes

| Failure | Prevention | Check |
| --- | --- | --- |
| A schedule short of steel because curtailment and support bars were never given | Entry condition 1; every bar traces to the engineer's data; the output is named a draft | Trace check; fixture from one real drawing set |
| Bars clash at a joint | Joint priority rules; congestion check | Joint fixtures |
| Wrong deduction or hook values | Pack tests with worked examples checked by an engineer; editions read | Pack test suite |
| Steel ordered from an unchecked draft | Title on every sheet; issue refused without the named checker's record | FF-18 |
| The wrong person checks | Role binding: the decision declares "named engineer of the party that will use it" | FF-18 wrong-role case |
| Cutting result differs between runs | Deterministic algorithm, stable ordering | FF-09 |

**Open items.** Standards editions (U-29). Who checks the pack's worked examples (OD-12, O-5). Whether there is a market among contractors (O-5, U-22). Steel connection scope.

---

## 17. Accounts, administration and billing

This section builds on sections 6, 8 and 19. Everything in it is a proposal unless a source is cited. Every price and cost figure is an estimate, not measured, at one exchange rate: ₹93 to the US dollar, to be re-checked against the RBI reference rate on the day (U-14). No user has been asked what they would pay (U-24).

Changed from the Opus edition (F-176): the modules are `server.accounts`, `server.collab` and `server.approvals`.

### 17.1 Accounts and offices

- **Today, by decision D-006, an account is one person.** The proposal is that at B1 an account becomes an office: members, roles, projects, rate books, spending caps and vendor consents. This changes D-006 openly and is the owner's decision (O-12; default: approve, with Owner, Editor, Viewer and an export permission, as section 15).
- A person may belong to several offices. Nothing crosses from one office to another.
- **Sign-in**: email link or Google or Microsoft sign-in, through Identity Platform at go-live (D-037). Multi-factor sign-in is required for office owners.
- **Heavy approvals** (Issue, statutory override, grants, confirmation of a statutory rule value) carry a passkey assertion over the hash of the sealed object. The approvals component owns passkey registration and recovery. Ordinary approvals (Keep, Confirm) are a click on the approvals component with a valid session; there is no re-sign-in. Changed from the Opus edition (F-048, F-148): the "session younger than 15 minutes" rule is removed.
- **Fallback.** An authenticator-app code is the stated fallback for heavy approvals where a desktop has no passkey authenticator. It is recorded on the approval as the weaker method. Changed from the Opus edition (F-056).
- **"Signed in as"** shows on every approval, with the person's name, and is written into the record.
- **Terms.** One line in the terms says that an approval is the act of the account holder whose sign-in made it. Written by the lawyer (O-15).
- Session expiry never clears unsynced work: the screen locks, the pending queue is kept, and it replays after sign-in (F-057; section 18).

Two claims behind these points are unverified and are measured in the field study (U-23): how common shared logins are in small UP offices, and whether their desktops have passkey authenticators. If shared logins are common, the approval record would be false however it is signed; the "signed in as" line, the terms line and the drafter seat below are the answer proposed.

### 17.2 Administration

All of these are human-only actions (H-10).

- Members and roles; invitations; removal, with open connections closed.
- Office settings: spending caps; model vendors and regions (H-18); retention within the lawyer's table (section 6); the T2 allow-list when it exists, added one command class at a time with a Confirm (B2 at the earliest; section 8).
- Data requests: export of the office's data; erasure requests (section 6).
- **Leaving.** When an office leaves, it can export every project whole, in open formats. A go-live gate. Changed from the Opus edition (F-040).
- **Support access.** Arcazar's support can open an office's project only with that office's consent, for a stated time, and every use is in the audit view. A go-live gate. Changed from the Opus edition (F-040).
- Audit view: approvals, security events, support access, spending.

Removed from the Opus edition (F-098): "maximum tier" and "standing grants" as office settings in the first forms. Delegation grants (T3) arrive at B4 at the earliest, on their entry conditions. The tool server for outside AI clients is off until an outside user asks (F-067).

### 17.3 What AI use costs: one model, both designs

Changed from the Opus edition (F-166): the Opus edition and the reviewers priced the same run at different figures and two exchange rates, and one figure priced a design the review has since changed. Corrected on verification: both designs are shown side by side.

| Figure | Sequential design (this edition: one task at a time on one branch) | Parallel design (the Opus edition: fan-out and merge by default) |
| --- | --- | --- |
| One run "plot and brief to LOD 300" | about ₹90 to ₹250 | about ₹1,100 to ₹2,500 |
| AI cost per architect per month, typical use | about ₹1,300 to ₹1,900 | about ₹8,400 |

All four figures are estimates, not measured. They come from published model prices and an assumed use of about twenty stage runs a month, which nobody has observed (U-16). Live prices and the rate were not re-fetched (U-14). The first built stage replaces every one of them with a measurement.

Removed from the Opus edition (F-166): any statement that the product is "not affordable to run". That was true of the parallel design only.

How cost is kept down, by design:

- no model call where the core can compute;
- sequential work on one branch by default; 4 parallel tasks by default and 8 at most until measured, for option branches and read-only work;
- at most 2,000 changes per proposal;
- Gate A skipped only for a single small task under ₹50 (proposal).

### 17.4 Prices, caps and metering

All proposals, raised to the owner (O-7). OD-5 of this blueprint and P-L of the plan improvement analysis are one decision.

| Item | Proposal |
| --- | --- |
| Seat price | ₹2,500 to ₹3,500 a month before GST. No market evidence |
| Structure | A seat, plus a **project pack** for pipeline work on one project |
| Included AI | A small allowance, shown as a **rupee meter**, not as tokens or credits |
| Drafter seat | A lower-priced seat that can edit but cannot Issue. A pricing proposal, meant to reduce shared logins |
| Cap per run | ₹150, raisable to ₹500 with a Confirm |
| Cap per project per day | ₹500 |
| Cap per office per month, while the product is free | ₹3,000 |
| Platform valve | One number the owner sets: total AI spend per day across all offices, above which new runs wait |
| Kill switch | The owner can stop all agent runs from a phone (go-live gate 7) |
| Hosting target | At most ₹300 per architect per month |

Rules:

- **Hard caps are on by default.** Kept from the Opus edition.
- Reaching a cap **pauses** the run with a card ("raise the cap?"). It never kills the run and never discards its branch (F-086). Raising a cap is a person's act (H-17).
- **Metering** comes from our own records: seats, active projects, storage, exports, and AI spend per run, per project and per office.
- **Billing never blocks saving.** An unpaid office loses new agent runs and exports after notice. Editing and data export remain. Kept from the Opus edition.
- Payment sits behind our own payments interface. Provider messages are verified and safe to receive twice.

### 17.5 Tax, payment and insurance

Raised to the owner (O-18). All three points are unverified until an accountant and a lawyer confirm them (U-27, U-26). Changed from the Opus edition (F-065): the Opus edition left these as an open item.

- Quote every price with and without GST.
- Offer annual prepaid plans and UPI, because recurring card mandates fail often (unverified).
- Arrange errors-and-omissions insurance before the paid launch.

### 17.6 Failure modes

| Failure | Prevention | Check |
| --- | --- | --- |
| Double charge when the provider repeats a message | Each provider event is processed once | Replay test |
| One office's spend affects others | Per-office ledgers; the platform valve only makes new runs wait | Cap test |
| A run dies at a cap and loses work | Pause with a card; branch kept | Budget pause test |
| An approval recorded against the wrong person | "Signed in as"; passkey or recorded fallback for heavy approvals; terms line | Approval-record test |
| Office owner locked out | Two owners advised per office; recovery handled by the approvals component for passkeys | Recovery drill |
| An office cannot take its work away | Whole-project export in open formats | Leaving-export test |

**Open items.** Prices and the platform valve number (O-7). Office accounts at B1 (O-12). Payment provider. GST and insurance (O-18). The terms line and the Issue declaration (O-15).

---

## 18. Front end and interaction

**Status of this section.** The workspace approved in decision D-040 (10 December 2026) and built in B0.5 is the **current layout**: a 40 px top bar, ribbon tabs with icon-only tools, docked panels left and right, one, two or four linked windows, and a 28 px status bar (measured: decision log, D-040, items 1 to 8). Nothing in this section replaces it. Sections 18.2 to 18.5 describe **one proposal** that goes to a field study with practising architects. The owner decides after the study, with D-040 named as the baseline (owner item O-8; ADR-041 is raised to the owner).

Changed from the Opus edition (F-153): the Opus edition presented nine modes, lenses and floating regions as the design and did not mention D-040. It is now one proposal beside the approved layout.

No part of this section has been tried by a user. Every size, count and budget below is a proposal unless it is marked measured.

Web modules use the plan-14 ids: `web.shell` (top bar, ribbon, panels, status bar), `web.design` (design system and themes), `web.state` (working copy, change queue, link to the server), `web.canvas`, `web.view3d`, `web.properties`, `web.planning`, `web.programme`, `web.rules`, `web.chat` (agent card), `web.issues`, `web.reports`, and from B2 `web.plan_editor`, `web.drawings`, `web.quantities`, `web.review`. A screen region is not a module; each region below names the module that owns it.

Changed from the Opus edition (F-176): regions A to G and "modes" had no module names; they now map to plan 14's `web.*` ids.

### 18.1 Threads and workers

The pattern (workers for model, drawing and network) is common practice in browser design tools (inferred from the research note r6). The division below is a proposal.

| Thread | Owns | Never does |
| --- | --- | --- |
| **Main thread** | React panels, input routing, accessibility tree, command search, interface-state signals | Geometry, model storage, GPU draw calls |
| **Core worker** (WebAssembly, `core.api`) | The model copy: **the single source of truth in the browser**; optimistic apply; derived queries; counters; labels; per-element buffers; up to 3 branch overlays (ghosts); text shaping for sheets | Interface, network |
| **Render worker** | GPU device, panes (plan, 3D, section, sheet), view-template styling, picking, hatch and dash shaders, section boxes | Model logic |
| **Sync worker** (`web.state`) | One socket per project; the pending queue; resume with epoch and sequence; presence; agent and decision events | Model logic |
| **Import and tile workers** | Decoding files in the browser (DXF; IFC through web-ifc, MPL-2.0, unmodified and isolated, from B3), map tiles | Writing the model (imports become chunked commands) |

- **Single source of truth.** The interface never keeps its own copy of the model. It subscribes to typed queries in the core worker; the core worker pushes results when the change feed marks them dirty. This replaces today's whole-model re-reads and removes duplicated TypeScript snap and format code (measured faults: audit note r4, items W6 and W16). Kept from the Opus edition (ADR-026).
- **Renderer port.** One `Renderer` interface. The WebGL2 backend ships first; it is what the current viewer uses. A WebGPU backend is added only at a measured performance need, behind the same port. Kept (ADR-025).
- **Engine-version handshake.** On connect, browser and server exchange engine versions before any command is sent; a mismatch reloads the browser core. The protocol is in section 6. Changed from the Opus edition (F-040): the handshake is added.
- **Large models.** Per-type batching and instancing, BVH picking, relative-to-eye coordinates. The honest limit is 250,000 elements; QA-01 is measured at 50,000; the floor machine RM-0 must open and edit 10,000 (section 18.7). Removed from the Opus edition (F-043): partial replicas and a 500,000-element target as a first-form design. Loading by level or zone returns at B4 or later, when a real project exceeds the memory budget.
- **Lines.** Screen-space wide lines with dash and hatch shaders. Sheets and exports are vector output from the core, never screen captures.
- **State.** A small signals library for interface state only; a lint bans model state in stores.
- **Local cache.**
  - OPFS holds snapshot segments and tiles per account and project.
  - IndexedDB holds the pending queue. An acknowledged command is discarded only when the server's durable watermark has passed it (section 6). Changed from the Opus edition (F-022): the 10-minute timer is removed.
  - Web Locks guarantee one writer per project per browser.
  - The cache holds no keys.

**A pending queue is never cleared without the person's explicit choice.**

| Event | Behaviour |
| --- | --- |
| Session expires, online or offline | The screen locks. The queue is kept. After sign-in the queue replays |
| The person signs out with pending work | A dialog says how many changes are unsent and offers: sync now, export the pending work to a file, or discard. Discard needs a second click |
| The person signs out with an empty queue | The cache is cleared |
| Offline for a working day | Edits queue and replay without loss. Test: eight hours of scripted edits offline, then reconnect; state fingerprints match |

Changed from the Opus edition (F-057): "sign-out clears the cache" could destroy unsent work when an expired session was treated as a sign-out.

**No usable graphics acceleration.** On start, `web.shell` tests for a hardware WebGL2 context. If there is none, the person sees a plain page that says so and lists the steps to take (update the graphics driver, switch on hardware acceleration in the browser, try another machine). A 2D-only plan view is offered if it proves cheap to build. Whether software WebGL has been fully removed from Chrome on Windows is unverified (U-36). Changed from the Opus edition (F-160): this path is added.

```
DIAGRAM: front-end threads
Layout: five columns (Main thread, Core worker, Render worker, Sync worker, Import/tile workers); browser storage at the bottom; server at the right edge.
NODES
  React panels (web.shell, web.properties, web.chat, web.planning, web.rules; status-bar counters, checks drawer) group: Main thread
  Signals store (interface state only)                 group: Main thread
  Input router + command search + on-selection prompt  group: Main thread
  Accessibility tree (structure list, selection, markers, counters) group: Main thread
  Start-up check: hardware WebGL2 present? (else no-GPU page) group: Main thread
  core.api WebAssembly: model copy (single source of truth) group: Core worker
  Query subscriptions + change feed + counters         group: Core worker
  Branch overlays (≤ 3; ghosts; oldest closes first)   group: Core worker
  Buffers, linework, labels per element version        group: Core worker
  Show-the-working traces                              group: Core worker
  Impact and Compare results (last change group; scratch branch) group: Core worker
  Renderer port                                        group: Render worker
  WebGL2 backend (ships first)                         group: Render worker
  WebGPU backend (at a measured need)                  group: Render worker
  View-template style tables (lens: visibility, overrides, counter set) group: Render worker
  Panes: one, two or four linked windows ; pop-out window ; section box group: Render worker
  Socket with engine-version handshake and resume(epoch, seq) group: Sync worker
  Pending queue (kept until the durable watermark passes; never cleared silently) group: Sync worker
  Presence (lossy)                                     group: Sync worker
  Agent + decision event stream                        group: Sync worker
  Import decoders (DXF; web-ifc isolated from B3), tiles group: Import/tile workers
  OPFS (segments, tiles per account/project)           group: Browser storage
  IndexedDB (pending queue per account/project)        group: Browser storage
  Web Locks (one writer per project per browser)       group: Browser storage
  Python server hosting core.authority ; approvals component ; share pages group: Server
EDGES
  Start-up check -> React panels : "hardware WebGL2 found" ; failure: no-GPU page with steps
  Input router -> core.api WebAssembly : "commands" ; failure: worker restart from OPFS + queue
  Query subscriptions -> React panels : "typed results, counters (push)"
  Impact and Compare results -> React panels : "Impact popover, Compare table"
  Buffers, linework, labels per element version -> Renderer port : "transferables"
  View-template style tables -> Panes : "same model, different look"
  Renderer port -> WebGL2 backend : "draw" ; failure: context loss -> rebuild
  Renderer port -> WebGPU backend : "only when added"
  React panels -> Panes : "OffscreenCanvas, camera, selection, section box"
  core.api WebAssembly <-> Pending queue : "outgoing commands / acknowledgements, remote change sets, watermark"
  Pending queue <-> IndexedDB : "persist"
  core.api WebAssembly <-> OPFS : "segment load/save"
  Socket <-> Python server hosting core.authority : "handshake, commands, change sets" ; failure: offline mode, queue kept
  Agent + decision event stream -> React panels : "agent card, inbox"
  Agent + decision event stream -> Branch overlays : "Watch one task (on request)"
  Presence -> Panes : "cursors, selections"
  Import decoders -> Input router : "import as chunked commands"
  Web Locks -> Socket : "single writer"
  Show-the-working traces -> React panels : "expand a figure"
```

### 18.2 Modes, lenses and regions

#### What is current

D-040's workspace, top to bottom (measured: decision log): top bar 40 px; ribbon tabs 32 px (File, Home, Site, Concept, Architecture, Structure, Annotate, Analyze, Render, View, Manage, then the services tabs; a Modify tab while something is selected); ribbon tools 64 px, icons only in two rows per group; one, two or four windows, each with its own view control bar; docked panels (left: Project browser and Layers as two tabs, with Figures below; right: Properties, with Arcazar AI below), each of which can be minimised, closed and resized; status bar 28 px. Plan 09 adds the layer tree of plan 07, a command search, and the rule "no tinted backgrounds".

At 1536 × 864 CSS pixels the D-040 chrome takes 40 + 32 + 64 + 28 = 164 px of height, leaving 700 px (arithmetic on D-040's figures). Whether its panels and ribbon fit comfortably at 1280 × 720 has not been tried by anyone.

#### The one proposal for the field study

Three definitions:

- A **mode** is what the person is doing. It changes the tools and the panel contents.
- A **lens** is a **saved view template**: a named set of visibility, graphics overrides and a counter set, stored in the existing view-definition model (section 10.2), on top of plan 07's layer model, which stays as it is.
- A **window** (pane) is one view of the model. D-040's one, two or four linked windows stand.

Changed from the Opus edition (F-154): a lens was a fourth concept beside layers, modes and view definitions, with seven fixed lenses replacing plan 07's layer tree without record. It is now a view template; plan 07 stands.

**Lens rules.**

1. Switching a lens changes only the active window.
2. Changing mode never changes the lens. A mode may suggest a lens once, as a chip, on first entry.
3. An element shown ghosted is visible and can be snapped to. It is not selectable unless a modifier key is held.
4. The canvas ground is the theme's neutral in every lens. Discipline is shown by line colour and weight.
5. Sheets ignore the screen ground and screen colours. They use the print template of their view definition.
6. Shipped templates: Architecture, Structure, Services, Coordination, Quantities, Rules. A Fabrication template arrives with the last group of B5. An office can save its own.

**The frame.** It is drawn to fit the common office laptop at 125% scaling, which gives 1536 × 864 CSS pixels (inferred from the reference machine RM-1; the actual machines of small UP offices are unverified, U-23).

| Region | Position | Size | Content | Collapsed | Module |
| --- | --- | --- | --- | --- | --- |
| Mode rail | Left edge | 48 px wide | One icon per mode in use, with tooltip and a two-letter label; settings at the foot | Always shown | `web.shell` |
| Top bar | Top | 40 px high | Project and save state; branch or option; lens dropdown (160 px); command search; inbox with count; presence; account ("signed in as") | Always shown | `web.shell` |
| Tool strip | Under the top bar | 36 px high | This mode's tools, at most 12, then a Modify group while something is selected | Always shown | `web.shell` |
| Left panel | Left of the canvas | 240 px wide | Project browser and Layers as two tabs, as built today | To a 0 px edge with a handle; one key toggles | `web.shell` |
| Canvas | Centre | The rest | One, two or four linked windows | — | `web.canvas`, `web.view3d`, `web.planning` |
| Right panel | Right of the canvas | 320 px wide | One column with four tabs: Properties, Agent, Parameters, History | To a 40 px strip of status dots | `web.properties`, `web.chat`, `web.state` |
| Status bar | Bottom | 28 px high | Left: check counts by severity (click opens the list as a drawer of at most 240 px). Centre: pinned counters. Right: units, snap, level, sync state, cost today | Always shown | `web.shell` |

**Canvas size at the three reference screens.** Width = screen width − 48 (rail) − left panel − right panel. Height = screen height − 40 − 36 − 28 = screen height − 104.

| Screen (CSS px) | Panels | Canvas width | Canvas height | Windows by default |
| --- | --- | --- | --- | --- |
| 1280 × 720 | Left open (240), right open (320) | 1280 − 48 − 240 − 320 = 672 | 720 − 104 = 616 | Not the default state at this size |
| 1280 × 720 | **Left collapsed (default at this size)**, right open | 1280 − 48 − 0 − 320 = 912 | 616 | One |
| 1280 × 720 | Left collapsed, right collapsed to its 40 px strip | 1280 − 48 − 0 − 40 = 1,192 | 616 | One |
| 1536 × 864 | Left open, right open | 1536 − 48 − 240 − 320 = 928 | 864 − 104 = 760 | One |
| 1536 × 864 | Left collapsed, right open | 1536 − 48 − 0 − 320 = 1,168 | 760 | One |
| 1536 × 864 | Both collapsed | 1536 − 48 − 0 − 40 = 1,448 | 760 | Two |
| 1920 × 1080 | Left open, right open | 1920 − 48 − 240 − 320 = 1,312 | 1080 − 104 = 976 | Two |
| 1920 × 1080 | Left collapsed, right open | 1920 − 48 − 0 − 320 = 1,552 | 976 | Two |

All figures are arithmetic on the proposed sizes, not measurements of a built screen. At 1280 × 720 the left panel starts collapsed and opens over nothing: it pushes the canvas to 672 px while open. The top bar's command search is the flexible item; at 1280 px it shrinks to an icon.

Changed from the Opus edition (F-152): the Opus frame (top bar holding nine modes, a lens switcher, inbox, timeline toggle and cost meter; a counters band and step strip above each pane; a bottom checks strip; two right-hand regions) overflowed at 1536 × 864 and 1280 × 720. Sizes are now stated and the arithmetic is shown.

**Frame rules.**

- Panels dock left or right. Nothing floats over the canvas except ghosts, halos, grips and the selection bar. This keeps what the owner approved in D-040 and what plan 09 says of the Figma episode: Figma tried floating panels in the test version of its 2024 redesign and went back to fixed panels. Removed from the Opus edition (F-153): floating regions, and the reading of that episode as an argument for them (old item F11, now IF-11).
- There is no counters band and no step strip above the canvas. Counters live in the status bar. Run progress lives in the Agent tab header, with one dot per running task on the collapsed right strip.
- The history timeline is a tab, not a permanent strip.
- Windows: one, two or four, linked, as D-040 item 4 and plan 09 §9.2 say. Two side by side is the default when the canvas is wider than 1,280 px; one below that. A window can pop out into a second browser window for a second monitor. Any reduction in the number of windows would need a recorded decision. Changed from the Opus edition (F-161): four windows had become "one or two panes" without a decision; pop-out is added.
- A new project opens in Site mode if it has no boundary, otherwise in the mode last used.

```
DIAGRAM: workspace frame at 1536 × 864
Layout: one screen rectangle 1536 wide by 864 high, drawn to scale; regions as nested boxes with their pixel sizes; a side note lists the canvas size at the two other reference screens.
NODES
  Mode rail: 48 × 864; one icon per mode in use; settings at foot            group: Left edge
  Top bar: 1488 × 40; project, branch/option, lens dropdown 160, command search, inbox, presence, signed in as group: Top
  Tool strip: 1488 × 36; this mode's tools (≤ 12) + Modify group              group: Top
  Left panel: 240 × 760; Project browser | Layers tabs; collapses to 0         group: Body
  Canvas: 928 × 760 with both panels open; one, two or four linked windows     group: Body
  Right panel: 320 × 760; tabs Properties | Agent | Parameters | History; collapses to 40 group: Body
  Status bar: 1488 × 28; check counts | pinned counters (5 to 7) | units, snap, level, sync, cost today group: Bottom
  Checks drawer: opens upward from the status bar, ≤ 240 high                  group: Bottom
  Pop-out window: any pane on a second monitor                                 group: Outside
  Note: canvas 912 × 616 at 1280 × 720 (left collapsed); 1312 × 976 at 1920 × 1080 (both open) group: Side note
EDGES
  Mode rail -> Tool strip : "mode sets the tools"
  Mode rail -> Left panel : "mode sets the tree shown"
  Top bar -> Canvas : "lens dropdown restyles the active window only"
  Left panel -> Canvas : "collapse gives 240 px back (928 -> 1168)"
  Right panel -> Canvas : "collapse gives 280 px back"
  Status bar -> Checks drawer : "click a count"
  Canvas -> Pop-out window : "pop out a pane"
  Canvas -> Status bar : "drag updates pinned counters"
```

**Modes appearing by phase.** A mode appears on the rail only when its phase has shipped; the rail never shows nine greyed icons. Up to nine modes exist by B4. This is a proposal, decided after the field study (O-8; section 26.2).

| Mode | Appears | Left panel | Tools | Canvas | Properties focus | Suggested lens |
| --- | --- | --- | --- | --- | --- | --- |
| **Brief** | B0 | Programme tree, documents | Add row, import spreadsheet, adjacency | Programme table and adjacency matrix | Row: area, count, source | — |
| **Site** | B0 | Plot, edges, context layers, rule sheet | Boundary, edge roles, levels, trees | Map and site plan | Rule values with source, adoption status and assurance; Confirm is a person's act | Architecture |
| **Concept** | B0 (blocks), B1 (options) | Options, zones, blocks | Bubble, block, massing, solver | Bubble and stacking view, massing 3D | Option scores from the core | Architecture |
| **Plan** | B0 (rooms), B2 (full editor) | Levels, rooms, cores | Wall, door, window, room, core | Plan window, with 3D beside it where width allows | Element and room | Architecture |
| **Model** | B2 (3D raise), B3 (full) | Levels, layers, types | Types, compositions, slabs, stairs, roofs | 3D and section | Type, composition, information completeness | Architecture |
| **Documents** | B1 (report and preliminary set), B2 (sheets) | Sheets, views, schedules, issue register | Views, dimensions, tags, drafting, Issue | Sheet window; sheet review screen (section 10) | Sheet and view | Per view definition |
| **Quantities** | B2 | BOQ by trade, level or phase; rate build-up | Measurement pack, declared items, rates | BOQ table and highlighted model | Quantity line with its working | Quantities |
| **Present** | B1 (boards), B3 (renders) | Boards | Board items, views, renders | Board | Item | Per board item |
| **Coordinate** | B4 | Disciplines, imported models, clash groups, issues | Import, clash run, assign, BCF | 3D and section | Clash, owner of each side, deviation | Coordination |

Removed from the Opus edition (F-098): the "agent default" column that set tiers T1, T2 and T3 per mode. Every agent in every mode starts at Propose (section 18.3). The mode table carries no tier.

**The layout study** (part of the field study of section 25; F-153, F-167). Five practising architects from small UP offices. A paper or clickable prototype of this proposal beside the built D-040 workspace. Six tasks:

1. Enter a brief and get a first layout on a UP plot.
2. Fix a setback breach.
3. Move a wall and see drawings, areas and quantities update.
4. Run an agent to produce a drawing set and approve it.
5. Coordinate a clash between a beam and a duct with a consultant.
6. Issue Revision B of a drawing set.

The study records where each person fails or hesitates on each layout, and the screen size and scaling of each person's own machine. It does not produce a winner by stopwatch. The owner decides after it. Removed from the Opus edition (F-153): the timed trial of five tasks with four people as the deciding test; it could not choose between layouts.

### 18.3 The agent panel

Renamed. Changed from the Opus edition (F-069, F-166): the title promised "up to 32 tasks per run, 100 as a test load". A run now has one task at a time in the first form; where parallel work exists (option branches and read-only work, from B1) it is 4 tasks by default and 8 at most until measured. Figures of 32 and 64 belong to a later scale column with its trigger (section 8).

The Agent tab (`web.chat`) holds, top to bottom: the run header (task, state, Suggest or Propose, cost so far against the cap), the cards, and the input.

**1. One control: Suggest or Propose.** A two-state control per run. Suggest (T0): the agent explains and writes nothing. Propose (T1, the default): the agent works on a branch and a person decides. A running task shows its setting beside its name.

Removed from the Opus edition (F-098): the four-stop autonomy slider. A slider is the wrong control for a legal delegation. T2 (apply without asking, for listed command classes) is set only in office settings, as an allow-list added one class at a time with a Confirm, and returns to Propose at each sign-in; it arrives at B2 at the earliest. T3 (a signed delegation grant, full automation on request) arrives at B4 at the earliest. Both wait for their entry conditions (section 8.1). The owner's goal of full automation on request is phased, not removed.

**2. Three weights of approval.** Each weight has one verb and one look. (ADR-052; the trust chain behind it is in section 19.2.)

| Weight | Verb | Used for | Ceremony | Undo |
| --- | --- | --- | --- | --- |
| 1 | **Keep** | A proposal that changes the model with no statutory result made worse | A click on the approvals component with a valid session. No re-sign-in | Yes, as a group |
| 2 | **Confirm** | An input the checks rest on (boundary, brief, a consultant's model as basis, a pre-size); a Keep that makes a statutory result worse | The card restates the value and its consequence | Yes, with dependants shown |
| 3 | **Issue** | Anything that leaves the office: a revision, a submission set, a BBS draft | A declaration naming the person and their registration, the sheets, the pack and its assurance, overrides, low-assurance values and the not-checked list. Desktop only | No; a new revision supersedes |

- **Heavy approvals** carry a passkey assertion over the hash of the sealed object: Issue, a statutory override, a delegation grant, and confirmation of a statutory rule value. An authenticator-app code is the stated fallback, recorded as weaker. This proves that the account holder was present. It does not prove understanding: the authenticator does not show what is signed. That is why the approvals component itself displays the proposal, rendered from the sealed object.
- **"Signed in as"** is shown on every approval card, with the project role the decision needs (ADR-053). Shared logins would make the record false; how common they are in small offices is unverified (U-23).
- **Words.** The interface never says "compliant", "approved" or a bare "pass". It says "no breach found in N checks of pack X (assurance A2)" with a permanent link to what was not checked.

Changed from the Opus edition (F-148, F-048): every approval needed a session younger than 15 minutes and nine approval verbs carried the same weight. Plan 02's "approval is a single action with a note" is restored for the light weight. Corrected on verification: the passkey is for heavy approvals only.

**3. Fewer gates.**

| Rule | Effect |
| --- | --- |
| Core fixes have no gate | A computable remedy is the person's own previewed command (section 18.5, IX-6a) |
| Gate A (plan approval) is skipped | When the plan is one task inside the selection and the estimate is under ₹50 (proposal). The person still sees the result at Keep |
| Inputs are confirmed once | In a pipeline run (from B1) the brief, boundary and rule values are confirmed together at the start, on one screen, not as three interruptions |
| No second approval | Content a person has just decided is not approved again |

Target (proposal): a house taken to LOD 300 needs at most 8 approvals, of which at most 3 are Confirm. For comparison, the Opus design needed about twenty signed decisions at T1 and about 7 to 9 in its T3 headline run (inferred by counting gates in that edition; corrected on verification). Section 20.8 counts one run.

The evidence on approval fatigue, quoted as it is (section 19.2): "93% of permission prompts accepted (Anthropic Engineering, 25 March 2026; 97% in its August 2026 announcement), measured on coding permission prompts; an analogy, not a measurement of statutory approvals."

**4. The proposal card, top to bottom.**

1. **What got worse**, computed by the core: any check that regressed, any area that moved away from the brief, any person-drawn element that would be changed or removed, cost up. If empty: "Nothing got worse in the N checks run."
2. **Not checked**: a fixed, honest list for this stage.
3. **What changed**: before and after for the pinned counters.
4. **The visual**: ghosts on the model, or a before-and-after slider per level.
5. **The grouped change list**, by level and kind with counts, statutory groups first. Each change is clickable to zoom.
6. **The agent's note**, collapsed, under the heading "Agent's note (not verified)". Numbers in agent prose that are not tied to a core result carry an "unverified" mark.
7. **Buttons**: Discard, Review later, Keep. If block 1 is not empty the button reads Confirm and is weight 2.

Card rules:

- No keyboard default on Keep. No "approve all" anywhere, including the inbox.
- "Keep selected" appears only when the subset has been rebuilt as a new proposal, verified, sealed and shown first. Until that is built the card offers Discard, Review later and Keep only (F-070).
- A proposal holds at most 2,000 changes. Above 200 it is "large": Keep is offered per level or zone and a coverage line shows "you opened 3 of 6 levels". Keeping an unopened level is allowed and recorded as such.
- A card expires after 7 days. Expiry decides nothing: nothing is applied, the sealed branch is kept, and a fresh card is issued from the current state when a person asks (DT-12). The card says so. On resume, scopes are re-resolved.
- A person may Keep or Confirm a proposal that has a failed check only with a recorded acceptance for each failure (as WG-01 draws it). A delegated apply is never possible with a failed check.
- The approval record holds the weight, the role, which groups, levels and sheets were opened, the "what got worse" and "not checked" lists as shown, and the device class.

Changed from the Opus edition (F-148): the card opened with the change list and "Keep all / Keep selected"; statutory groups had to be ticked. It now opens with what got worse and what was not checked.

**5. Other cards.**

- **Plan card** (Gate A, when not skipped): goal; design-intent values, editable, with assumptions labelled; the steps; estimate in rupees, labelled an estimate; Keep, Edit, Cancel. The plan's acceptance checks, caps and budget come from tables in code and run controls, not from the model (section 8).
- **Decision card** (from B1): the question; candidates side by side in the core's order with core scores; the weights shown as run controls; relaxed values listed per option; "none of these"; "only one compliant option" when that is so (F-093).
- **Budget card**: reaching the cap pauses the run and asks "raise the cap?". It never kills the run (F-086).

**6. A running task.** Each row has **Pause**, **Redirect** (a message to the run) and **Take over** (open the task branch to the person). A stale badge shows when a person has edited inside the task's scope. Kept from the Opus edition. Where several tasks run (from B1), rows are grouped by status with counts; only running and failed rows show in full.

**7. Ghosts.** One task at a time ("Watch"), or the sealed proposal; never all branches at once. At most 3 overlays are open. Changes are shown by colour, pattern and glyph, never colour alone (colours in section 18.5, colour contract).

**8. The daily digest.** At the end of each day and at the next sign-in, a digest lists everything kept that day, by run, with the counters before and after and a one-click "undo this run", with dependants shown. Undo, not friction, is the safety net: nothing is overwritten, so a tired decision can be reversed the next morning. More than five approvals in ten minutes brings up a one-screen summary of what was just approved before the next card opens.

**9. Stage gates and their modes.** Plan 02's three stage gates (SG-1 to SG-3) have the modes **Off**, **Advisory** (the default) and **Required**. A solo designer may switch a stage gate off. Gate mode never switches off the approval of an agent's proposal (Gate B). A statutory acknowledgement is recorded at Issue. Restored from plan 02 (F-149). Changed from the Opus edition (F-149): the text said gate modes were "kept" while they appeared nowhere.

**10. Cost display.** A rupee meter on the run against its cap (₹150 per run, raisable to ₹500 with a Confirm; proposal, owner item O-7) and "cost today" in the status bar. All cost figures are estimates until the first built stage is measured.

**11. Components only.** Agents return structured data that our own components render (cards, tables, chips, markers). Never free HTML or script.

**12. On a phone** (B6). A phone may pause, stop, answer a question and choose between option cards for non-statutory decisions. It never Keeps a proposal with statutory changes, never Confirms a rule value and never Issues (F-162).

### 18.4 Accessibility, languages and units

**Accessibility: the honest scope.** Changed from the Opus edition (F-060): "WCAG 2.2 AA on panels" was not a conformance claim, and Tab through 50,000 elements is not navigation.

| In scope | Not in scope |
| --- | --- |
| Full keyboard operation of panels, dialogs, tables and tools | Authoring a building model by screen reader |
| 200% zoom without loss of function | |
| Contrast of at least 4.5:1 for text | |
| Colour never the only signal (patterns and glyphs on ghosts and markers); tested in colour-blind simulation | |
| Reduced motion honoured | |
| Targets of at least 24 × 24 px; focus never hidden behind a panel | |
| A typed alternative for every drag | |

- **The canvas** is navigated by structure, not by Tab through elements: a list by level, room and element kind, with a search box, mirrors the selection, its properties, the markers and the counters. Check results and counter changes are announced.
- **Standards.** The targets follow WCAG 2.2 level AA criteria for the parts in scope. IS 17802, the Indian accessibility standard for ICT products, is cited as the national reference (from a secondary source; its text has not been read for this document). Criterion 3.3.8 (accessible authentication) is checked against the passkey and authenticator-app step for heavy approvals before go-live.

**Languages.** Changed from the Opus edition (F-164): effort was aimed at translating the interface, where the need is unproven.

| Item | When |
| --- | --- |
| The agent accepts requests in Hindi and in mixed Hindi and English, typed | B1 |
| All interface strings in ICU MessageFormat, so translation stays possible | From now |
| Devanagari on sheets and client documents, shaped properly (`core.drawings`), tested in PDF and in DXF text | B1 for reports; B2 for sheets |
| Translation of the interface into Hindi | When the first paying office asks |
| Urdu and right-to-left layout | Deferred; no evidence of need (O-19). Logical CSS properties are used from the start, so mirroring stays possible |

What language small UP offices work in on screen is unverified and is asked in the field study.

**Numbers and units.**

- Indian digit grouping (12,34,567) and lakh and crore in cost views, by locale.
- Stored values are metric (SI), always.
- **Length entry accepts feet and inches** (for example `12'6"` or `12-6`) and converts on entry; the field shows the metric value it stored. A project chooses metric or imperial display when it is created, as plan 05 says.
- **Plot areas are displayed in m², ft² and square yards.** Local land units (for example bigha, biswa) are a later display option only, because their sizes vary by district.

Restored from plan 05 (F-163). Changed from the Opus edition (F-163): it offered metric entry only, against plan 05's imperial units.

### 18.5 Interaction design from the reference videos

The owner's two reference videos show the feel wanted: one model seen through several looks, live numbers, a visible check, fix and re-check loop, the model as editable data, and changes shown as deltas (research note r8). Arcazar takes the parts that do work for an architect and drops the parts that are effects. It does not copy the products, branding or claims in the videos.

**Kept as working value, and dropped as effects.**

| Idea from the videos | Verdict | What is built |
| --- | --- | --- |
| Any figure expands into its working | **Kept** | Show the working, with the clause and the pack version (IX-9) |
| Checks visible at all times | **Kept** | Check counts in the status bar; numbered markers that zoom (IX-6) |
| Rules shown on the model | **Kept** | Rule halos that advise and never block |
| Proposed changes shown on the model | **Kept** | Ghosts by colour, pattern and glyph |
| Live numbers while designing | **Kept, reduced** | Five to seven pinned counters in the status bar (IX-3) |
| Changes shown as a table of deltas | **Kept, renamed** | The Compare table and the Impact popover (IX-8, IX-13) |
| The model as editable data | **Kept, staged** | The staged parameter panel (IX-7) |
| Watching an agent work | **Kept, on request** | "Watch" is a button; a finished run can be replayed (IX-12) |
| One model, several looks | **Kept as view templates** | Lenses (IX-1, IX-2) |
| Chips that animate while a run changes them | **Dropped** | A one-second highlight on a changed counter, nothing more |
| The screen switching its own lens as each discipline is built | **Dropped** | The screen never changes its view by itself |
| A plan that tilts into 3D | **Dropped** | A plain "show this in 3D" command |
| Coloured grounds per discipline (blue, red) | **Dropped** | Neutral ground in every lens (plan 09) |
| A code view of the model | **Dropped from the first form** | Later: export as structured text; import validates and shows a diff before Apply |
| An autonomy slider | **Dropped** | Suggest or Propose (section 18.3) |
| "Rev A → Rev B" for any comparison | **Dropped** | "Compare"; "Rev" is reserved for issued sets |

**Named screens and behaviours.** The Opus numbers are kept so the editions can be compared.

| # | Name | Verdict | Behaviour in this edition |
| --- | --- | --- | --- |
| IX-1 | Lens dropdown (top bar) | Changed (F-154) | Chooses a saved view template for the active window. The model, grid bubbles and labels stay. Changing mode does not change it |
| IX-2 | Lens looks | Changed (F-158) | Disciplines are told apart by a muted palette of line colours, by weight and by pattern, on the theme's neutral ground. Each template adds a legend row and a counter set. No coloured grounds |
| IX-3 | Pinned counters (status bar) | Changed (F-156) | Five to seven chips chosen by the person from a list, saved per mode. Each has a name, value, limit where one exists, a scope label (L2, Building, Plot) and a state (live, recalculating, from server with age, unavailable offline). During a drag the chip shows the value that would result and the delta. After release it highlights for one second if it changed. Click opens show the working. Element counts, "pairs tested" and run lengths are not offered as counters; they belong in schedules |
| IX-4 | Step strip | Changed (F-156) | Not a band over the canvas. Run progress is in the Agent tab header: one chip per step (done, running, waiting for a decision, failed); click opens the run-log entry |
| IX-5 | Run log (Agent tab) | Kept | Plain lines, each linked to its change set; numbers are core results |
| IX-6 | Check, fix, re-check | Changed (F-151, F-106, F-157) | See below |
| IX-7 | Parameter panel (Parameters tab) | Changed (F-155) | See below |
| IX-8 | Compare table | Changed (F-155, F-147) | Was "revision delta table". Shows counts, areas, quantities, checks and sheets affected between two states. Deltas are computed from unrounded values, so a displayed difference always matches the displayed figures. The same component as the Impact popover |
| IX-9 | Show the working | Kept, narrowed | Hover: one line (formula and result). Click: a pinned card with the formula with the person's values in it; each input, clickable to select the contributing elements; what was excluded and why; the clause reference with pack name, version and assurance; "copy as text"; and "changed since". Built first for statutory figures, areas and BOQ lines, not for every number on screen. The beam mark in the Opus example is renamed (for example "BM-203") |
| IX-10 | Labels on the model | Kept | View annotations bound to element ids; they move with their elements |
| IX-11 | Plan tilts into 3D | Dropped (F-165) | A "show this in 3D" command opens the 3D window on the selection |
| IX-12 | Discipline build-up | Changed (F-156) | On request only: "Watch" opens a task's branch as an overlay in the active window until the person closes it. A finished run can be replayed step by step from the run log |
| IX-13 | **Impact popover** | New (F-150) | See below |

**IX-6: check, fix, re-check.**

- Every marker has a **permanent short ID** (for example `C-0142`). It never changes and is never reused, across re-checks and re-imports (F-157).
- A result card shows the rule or the two clashing elements, **who owns each element**, the working, and the actions open to this person.
- **Core fix** (IX-6a; ADR-062). Where a failed check has a remedy the core can compute (move a wall to the setback line, widen a door to the minimum, raise a sill), the marker offers **Fix**. It previews the change and applies it as the person's own command. There is no agent, no plan card and no gate; ordinary undo applies. A model is used only when the remedy is a design choice ("Propose options" starts a run). Changed from the Opus edition (F-151): a known remedy needed two gates and a model call.
- Where the element belongs to a consultant's read-only model: **Assign** creates an issue with a saved viewpoint. The list exports as BCF and as a PDF report. After a re-import, results whose geometry no longer clashes move to "resolved in version N, verify", not straight to closed (section 15).
- **Automatic re-routing applies only to services authored in Arcazar** (B5). The "11 → 0 clashes" loop of the Opus edition could not be reached with imported, read-only models. Changed from the Opus edition (F-106).
- **Re-check** shows the delta against the last run, by ID.

**IX-7: the staged parameter panel.**

- Content: grids, levels, the type table, design-intent values and rule inputs (plot area, road width, land use). Not individual elements.
- Each row shows name, value, unit, source (person, office default, agent assumption) and "used by N elements".
- Editing a value **stages** it. Nothing is committed. **Preview** computes the result on a scratch branch and shows the Compare table. **Apply** commits all staged values as one undoable group. **Reset** clears them.
- A value outside its declared range is refused at entry, with the range shown.
- A value that also appears in Properties is edited in one place.

Changed from the Opus edition (F-155): the panel committed before it previewed, had an undefined code view, and used "Rev" for an unissued comparison.

**IX-13: the Impact popover.** An architect moves a wall two hundred times a day; the Opus edition showed a delta table only after a parameter change or an agent run. The Impact popover is available in every mode, opened from the undo toast or with one key. For the last change group it lists:

| Row | Content |
| --- | --- |
| Areas changed | Room, level and building areas, before and after |
| Checks changed | Checks that started or stopped failing, by permanent ID |
| Sheets affected | Sheets whose views show a changed element |
| Quantity and cost delta | BOQ lines changed and the cost difference, labelled with the rate source |

It is the same component as the Compare table (budget in section 18.7). Changed from the Opus edition (F-150): added.

**The sheet review screen.** A proposed drawing set is not reviewed by ghosts and a change list. It has its own screen: thumbnails of every sheet, each opened at a readable zoom, a checklist per sheet, a "reviewed" state per sheet. It is specified in section 10 (F-143).

**One colour contract.** Plan 09's rule stands: neutral themes with no tinted backgrounds; one accent colour, green, for the active tool and the selection; "orange is kept for rule warnings and nothing else". Changed from the Opus edition (F-158): amber, red and green each carried three or more meanings, and coloured grounds contradicted plan 09.

| Meaning | Hue | Second signal | Never used for |
| --- | --- | --- | --- |
| Statutory failure | Red | Filled triangle, the word "Statutory" | Disciplines, grounds, ghosts |
| Rule warning (professional note) | Orange | Outlined triangle | Disciplines, "changed" ghosts |
| Selection, focus, active tool | The accent green of D-040 | 2 px outline | Check status |
| Proposal: added | To be chosen in the design work; not red or orange | Solid outline, "+" | Disciplines |
| Proposal: changed | To be chosen; not red or orange | Dashed outline, "~" | Disciplines |
| Proposal: removed | Grey | Hatched fill, "−" | Disciplines |
| Disciplines | A muted set chosen for colour-blind safety, none of them pure red, orange or green | Line weight and pattern | Status |

Hue for status is reserved and never used for a discipline. One open point, stated plainly: the Opus edition used green for "added", which would collide with D-040's green accent. The "added" and "changed" hues are fixed in the `web.design` work and tested in colour-blind simulation before the field study.

```
DIAGRAM: lenses and interaction flow
Layout: left: the person's actions; centre: the single model in the core worker with view templates (lenses) as filters around it; right: what the person sees (status-bar counters, Agent tab header, run log, markers, Impact popover and Compare table, show-the-working card); bottom: the agent and approvals path.
NODES
  Person: choose lens (view template)           group: Actions
  Person: stage parameters, Preview, Apply      group: Actions
  Person: direct edit (grip, push-pull, typed value, feet and inches) group: Actions
  Person: Fix (core fix on a marker)            group: Actions
  Person: Propose options / ask on selection    group: Actions
  Person: Assign (consultant's element)         group: Actions
  Person: Watch / replay a run                  group: Actions
  Person: Discard / Review later / Keep / Confirm group: Actions
  Core model (single source of truth)           group: Core worker (centre)
  View templates on plan 07 layers (Architecture, Structure, Services, Coordination, Quantities, Rules) group: Core worker (ring)
  Counters query (core results)                 group: Core worker
  Checks (rules, clash) -> markers with permanent IDs group: Core worker
  Computable remedy (core fix preview)          group: Core worker
  Scratch branch (parameter preview)            group: Core worker
  Proposal branch overlay (ghosts: colour, pattern, glyph) group: Core worker
  Comparator (two states, unrounded deltas)     group: Core worker
  Traces (show the working)                     group: Core worker
  Pinned counters in the status bar             group: Screen
  Agent tab header: run progress chips          group: Screen
  Run log                                       group: Screen
  Markers + grouped list (checks drawer)        group: Screen
  Impact popover / Compare table                group: Screen
  Show-the-working card                         group: Screen
  Proposal card (what got worse; not checked; what changed) group: Screen
  Issue with viewpoint; BCF and PDF export      group: Screen
  Agent runtime (one task, one branch, sealed proposal) group: Server
  Approvals component (renders the sealed proposal; Keep, Confirm, Issue) group: Server
  core.authority (verifies, re-executes on main, applies or refuses) group: Server
EDGES
  Person: choose lens (view template) -> View templates on plan 07 layers : "active window only; mode unchanged"
  Person: stage parameters, Preview, Apply -> Scratch branch (parameter preview) : "Preview"
  Scratch branch (parameter preview) -> Comparator (two states, unrounded deltas) : "before / after"
  Comparator (two states, unrounded deltas) -> Impact popover / Compare table : "areas, checks, sheets, quantity and cost delta"
  Person: stage parameters, Preview, Apply -> Core model (single source of truth) : "Apply as one undoable group"
  Person: direct edit (grip, push-pull, typed value, feet and inches) -> Core model (single source of truth) : "command (optimistic)"
  Core model (single source of truth) -> Counters query (core results) : "change feed"
  Counters query (core results) -> Pinned counters in the status bar : "value, limit, scope, delta on drag"
  Core model (single source of truth) -> Comparator (two states, unrounded deltas) : "last change group"
  Core model (single source of truth) -> Checks (rules, clash) -> markers with permanent IDs : "re-check"
  Checks (rules, clash) -> markers with permanent IDs -> Markers + grouped list (checks drawer) : "counts by severity"
  Markers + grouped list (checks drawer) -> Person: Fix (core fix on a marker) : "remedy computable"
  Person: Fix (core fix on a marker) -> Computable remedy (core fix preview) : "preview"
  Computable remedy (core fix preview) -> Core model (single source of truth) : "the person's own command; no agent, no gate; undo"
  Markers + grouped list (checks drawer) -> Person: Propose options / ask on selection : "remedy is a design choice"
  Person: Propose options / ask on selection -> Agent runtime (one task, one branch, sealed proposal) : "run at Propose"
  Agent runtime (one task, one branch, sealed proposal) -> Proposal branch overlay (ghosts: colour, pattern, glyph) : "ghost of the proposal"
  Agent runtime (one task, one branch, sealed proposal) -> Agent tab header: run progress chips : "progress"
  Agent runtime (one task, one branch, sealed proposal) -> Run log : "lines linked to change sets"
  Person: Watch / replay a run -> Proposal branch overlay (ghosts: colour, pattern, glyph) : "on request only"
  Agent runtime (one task, one branch, sealed proposal) -> Approvals component (renders the sealed proposal; Keep, Confirm, Issue) : "sealed hash"
  Approvals component (renders the sealed proposal; Keep, Confirm, Issue) -> Proposal card (what got worse; not checked; what changed) : "rendered from the sealed object"
  Person: Discard / Review later / Keep / Confirm -> Approvals component (renders the sealed proposal; Keep, Confirm, Issue) : "click; passkey only for heavy approvals"
  Approvals component (renders the sealed proposal; Keep, Confirm, Issue) -> core.authority (verifies, re-executes on main, applies or refuses) : "signed approval"
  core.authority (verifies, re-executes on main, applies or refuses) -> Core model (single source of truth) : "apply, or refuse on a statutory difference"
  Markers + grouped list (checks drawer) -> Person: Assign (consultant's element) : "element is read-only"
  Person: Assign (consultant's element) -> Issue with viewpoint; BCF and PDF export : "issue created"
  Pinned counters in the status bar -> Traces (show the working) : "click a figure"
  Traces (show the working) -> Show-the-working card : "formula, inputs, exclusions, clause, pack version"
```

### 18.6 Direct manipulation

Interaction should feel as direct as a sketch, while every action remains a command in the log. This table is a proposal; items already built in B0.5 and B0.12 are part of the D-040 workspace. **Every drag has a typed alternative.** Kept from the Opus edition.

| # | Interaction | Behaviour | Keyboard or typed alternative |
| --- | --- | --- | --- |
| DM-1 | **Grips** | Selected elements show end, edge, height and rotation grips. Dragging shows live dimensions and the effect on the pinned counters before release | Arrow keys nudge by the grid step; Enter types an exact value |
| DM-2 | **Push-pull** | Drag a face of a mass, slab or wall; snaps to levels, grid and other faces | Type a distance after starting the push |
| DM-3 | **Typed values while dragging** | Start a drag, type `3600` or `11'10"`, Enter: the exact value is used | Same |
| DM-4 | **On-selection prompt** | A small input beside the selection: "Ask about these 12 rooms…". The scope is the selection. The request starts a run at Propose. A one-task plan under ₹50 (proposal) skips Gate A | Ctrl+Space |
| DM-5 | **Suggest or Propose** | The two-state control, in the Agent tab and in the on-selection prompt | Keyboard toggle |
| DM-6 | **History tab** | Revisions and change groups in order, with agent runs marked. Preview any past state as a read-only overlay; "branch from here"; "undo this group" (validated, all or nothing, dependants listed) | Ctrl+Z and Ctrl+Y for one's own changes |
| DM-7 | **Walk and orbit** | Orbit around the selection; walk at eye height (1.6 m) with collision; storey jump | WASD and mouse; Page Up and Page Down change storey; F focuses the selection |
| DM-8 | **Section box** | Drag the six faces of a box to cut the 3D view; the box can be saved as a view | Typed extents |
| DM-9 | **Exploded discipline view** (B4) | Disciplines separate vertically with a control; clash markers stay attached | Typed steps |
| DM-10 | **Smart snapping** | Snaps to grid, levels, ends, midpoints, faces and alignments, with a tooltip naming the snap; tolerance from `core.geometry` (1e-6 m) | Tab cycles snap candidates |
| DM-11 | **Ghost preview of tools** | Before placing a door or a core, a ghost shows its fit and its check result | — |
| DM-12 | **Marquee direction** | Left to right selects elements fully inside; right to left selects elements touched (IMP-146) | Select by query in the command search |

Changed from the Opus edition (F-098): DM-5 was an office-capped autonomy slider; DM-4 named a tier. Changed from the Opus edition (F-156): DM-6 was a permanent horizontal timeline strip; it is a tab.

### 18.7 Performance budgets

None of these budgets has been measured on the corrected design. Each is a proposal until `just e2e-timing` (kept) reports it on a reference machine (U-37). Changed from the Opus edition (F-159): the 16 ms edit budget had no split across the three threads and no input-latency measure; there was no cold-load budget, no poor-line scenario and no stated browser list.

**Reference machines.** RM-1 and RM-2 are as in section 1.2. **RM-0 is the floor machine** (proposal): 8 GB RAM, Intel UHD 620-class graphics (2018), 4 threads, 1366 × 768, a hard disk or slow SSD, current Chrome. Whether this is the right floor for small UP offices is unverified (U-23); five real office machines are measured in the field study.

**Model sizes.** 250,000 elements is the limit; 50,000 is the size at which QA-01 is measured; 10,000 must open and edit on RM-0.

| Budget | RM-0 | RM-1 | Note |
| --- | --- | --- | --- |
| Pointer to pixel while dragging, p95 | ≤ 50 ms at 10,000 elements | ≤ 33 ms at 50,000 | New. Measured with a frame-timing harness. QA-01's 16 ms stays as the render-only target |
| Split of an edit frame | — | Input to core ≤ 4 ms; core apply ≤ 6 ms; buffer transfer ≤ 2 ms; draw ≤ 8 ms | New. Main thread, core worker, render worker |
| Level-scoped counters after release | ≤ 150 ms | ≤ 50 ms | As QA-01 |
| Project-wide counters after release | ≤ 1 s | ≤ 300 ms | Not computed per frame during a drag; the chip shows "recalculating" |
| Lens switch | ≤ 300 ms | ≤ 100 ms | |
| Impact popover | ≤ 3 s | ≤ 1 s at 50,000 elements | New |
| Cold load, first visit | Shell and core ≤ 3 MB compressed; usable ≤ 15 s on a 10 Mbps line | Same size; ≤ 8 s | New |
| Open a project, warm | ≤ 8 s | ≤ 3 s | As QA-25 |
| No main-thread task over 50 ms | — | Holds | As QA-25 |
| Browser memory | ≤ 500 MB | ≤ 600 MB | As QA-04 |
| Branch overlays | 1 | Up to 3 | As QA-26 |
| Sync on a poor line | Editing unaffected at 1 Mbps and 400 ms latency; acknowledgement shown within 2 s | Same | New scenario |
| Offline | Eight hours of edits queue and replay without loss | Same | New test (F-057) |
| No hardware WebGL2 | A clear page, not a blank canvas | Same | F-160 |

**Supported browsers, stated:** current Chrome and Edge on Windows. Others are best effort until tested.

### 18.8 Fixes over the earlier wireframes (PIA P-A and plan 09)

Items are renamed IF-1 to IF-16 (they were F1 to F16, which collided with other ids). Each row says whether the Opus edition's fix was found to hold in this review.

| # | Earlier proposal | Problem | Fix in the Opus edition | Verdict in this edition |
| --- | --- | --- | --- | --- |
| IF-1 | Mode rail of 7 modes (PIA P-A) | Regions not specified per mode | Regions A to G; nine modes; lenses | Changed (F-153, F-152): D-040 is current; one frame with pixel sizes; modes by phase up to nine; decided after the field study. The PIA's quotation of D-040 is corrected: D-040 approved icon-only tools, not a mode rail |
| IF-2 | Agent panel as a chat column | Chat hides plans and proposals | Plan, decision, activity and proposal cards | Kept |
| IF-3 | Proposals as lists | Architects judge visually | Ghosts, grouped change list, table diff | Kept; the card now opens with "what got worse" and "not checked" (F-148) |
| IF-4 | Approve buttons in the client | Approval must be enforced on the server | Approvals service, fresh sign-in on every approval | Changed (F-148, F-048): three weights; the approvals component displays the proposal; passkey for heavy approvals only; no fresh sign-in for Keep |
| IF-5 | No cost display | Cost surprises | Estimate and live meter | Kept; caps per the shared numbers; budget exhaustion pauses, never kills (F-086) |
| IF-6 | Checks only in a panel | Missed | Checks strip, numbered markers, halos | Kept; the strip becomes status-bar counts with a drawer (F-152); permanent marker IDs (F-157) |
| IF-7 | History timeline with agent lanes | — | Scrub preview, branch from here, group undo | Kept as a tab, not a strip (F-152) |
| IF-8 | Single-language interface | Hindi users; Devanagari on sheets | ICU and shaping; Urdu as a decision | Changed (F-164): Hindi and mixed input to the agent first; interface translation on demand; Urdu deferred (O-19) |
| IF-9 | Drag-only tools | WCAG 2.5.7 | Typed alternatives for every drag | Kept; feet-and-inches entry added (F-163) |
| IF-10 | Global `window.arcazar` and module globals | Hidden coupling | Explicit services through context; a lint bans globals | Kept |
| IF-11 | Fixed regions | Said to need user-arranged, floating panels, citing Figma | Regions collapsible, dockable, one may float | Does not hold (F-153): plan 09 reads the Figma episode as a return to fixed panels. Panels dock and collapse; nothing floats |
| IF-12 | One row per task | Did not scale to 32 tasks | Grouped activity lane | Changed (F-069): one task at a time first; 4 parallel by default and 8 at most from B1; grouping kept for when several run |
| IF-13 | Ghosts by colour only | Fails colour-blind users | Patterns and glyphs | Kept; hues reassigned under the one colour contract (F-158) |
| IF-14 | Kill switch only | Cannot steer a run | Pause, Redirect, Take over | Kept |
| IF-15 | Numbers shown without derivation | Trust | Show the working on every number | Kept, narrowed: statutory figures, areas and BOQ lines first |
| IF-16 | No visible run progress | Users cannot see what agents do | Step strip and run log | Changed (F-156): progress in the Agent tab header and the run log; no strip over the canvas; the screen never switches its own view |

**Decisions and plan sections this section touches.** D-040 stands as the current layout (a change only after the field study and the owner's decision). Plan 07's layer model stands. Plan 09's windows, colour rule and docked panels stand. Plan 02 §2.5 gate modes are restored, and approval takes three weights. Plan 05's imperial units are restored. D-005 and plan 08 §8.3 (autonomy levels) are mapped to T0 to T3 in section 8.1. The full table is in section 26 (owner item O-21).

---

## 19. Security

This section covers who may do what, how an approval is trusted, the threats, and what a public repository changes. All of it is a proposal unless labelled. Facts about the repository's settings are measured (GitHub API, 12 December 2026).

Kept from the Opus edition, as the review asked: the authority cannot sign; the quarantined reader; egress labels on tools; content-free logs.

### 19.1 Authorisation: one evaluator over one table

**Row-level security is the floor.** Every tenant table has it enabled and forced; the tenant is set per transaction; no application role can bypass it (INV-07, INV-08); reading and writing have separate policies. Forcing row-level security on every table is one of the cheap confirmed audit fixes in B0.13.

**One evaluator, one table** (F-035). Permission is one function reading one table: role × action × resource class, plus the list of human-only actions (H-01 to H-22, section 8.1). `core.authority` calls it for model commands, inside the single writer, so a permission removed before a command is ordered is enforced for that command. The server calls the same function for everything else.

Removed from the Opus edition (F-035): Cedar "in profile S" and OpenFGA. Two policy engines would have to be kept in step for ever, and the Opus text gave Cedar three different arrival times. They return only if a customer needs to define their own policy.

**Roles by phase** (F-075). B1: owner, editor and viewer, plus an export permission, if the owner approves office accounts (O-12; this changes D-006). B2: Structural engineer and Licensed technical person are added, each with a registration recorded. B4: the six-role table (section 15).

**Agent tokens.** Short-lived (15 minutes); bound to one run, project and branch; signed by `server.accounts`; checked against a revocation list within 60 s; unable to carry a human-only action. A task can last hours, so **the orchestrator renews the token before each step by asking `server.accounts`**, and a refused renewal stops the run. A test covers a recovered step that holds an expired token (F-062).

**Share links.** Read-only, scoped to one project, expiring, revocable, and served as server-rendered pages. A share link never loads a copy of the model into an anonymous browser.

**Outside AI clients.** The tool server is off until an outside user asks for it. When it exists it exposes the agent tool layer, read and propose only, and it has no path to the approvals component.

**Session expiry never destroys work** (F-057). A pending queue that is not empty is never cleared without the person's explicit choice. On expiry the screen locks, the queue is kept, and it replays after sign-in. On a real sign-out with pending work, the person is offered an export. QA-30 tests eight hours offline across an expiry.

### 19.2 The approval trust chain

**What was wrong.** In the Opus design the approvals service trusted two things no server can verify: a session issued by the API server, and a "user gesture" reported by the page. A compromised API server, or a script flaw anywhere on the page, could approve (F-048, F-049). The design also asked for a fresh sign-in within 15 minutes for every approval, with nine approval verbs of equal weight, which trains people to click through (F-148). The Opus design needs about twenty signed decisions for one house at tier T1, and about 7 to 9 in its T3 headline run (counted by the review).

**The corrected chain.**

**1. Three weights, each with one verb and one look** (ADR-052).

| Weight | Verb | Used for | Ceremony | Undo |
| --- | --- | --- | --- | --- |
| 1 | **Keep** | A proposal that changes the model with no statutory result made worse | A click on the approvals component with a valid session. No re-sign-in | Yes, as a group |
| 2 | **Confirm** | An input the checks rest on (boundary, brief, a consultant's model as basis, a pre-size); a Keep that makes a statutory result worse | The card restates the value and its consequence | Yes, with dependants shown |
| 3 | **Issue** | Anything that leaves the office: a revision, a submission set, a BBS draft | A declaration naming the person and their registration, the sheets, the pack and its assurance, overrides, low-assurance values and the not-checked list. Desktop only | No; a new revision supersedes |

**2. Heavy approvals carry a passkey assertion.** Four kinds of approval are heavy: Issue, a statutory override, a delegation grant (when grants exist), and the confirmation of a statutory rule value. For these the person touches a passkey. The challenge the passkey signs is **the hash of the sealed object**, and the approvals component verifies the assertion against **its own credential store**. An authenticator-app code is the stated fallback, recorded on the approval as weaker. The approvals component owns passkey registration and recovery, so a compromised server elsewhere cannot enrol a passkey for someone.

Stated plainly: **this proves presence, not understanding.** It shows that the account holder's authenticator was present for this exact object. The authenticator does not display what is being signed (U-18), so it cannot show that the person read it. Corrected on verification: a passkey touch on every approval would make fatigue worse, which is why it is limited to the heavy ones.

**3. The approvals component displays the proposal itself.** The card a person approves is rendered by the approvals component from the sealed object, not by the application page from its own state. So what is shown and what is signed are the same object by construction.

**4. The authority verifies every link, and cannot sign.** Before applying, `core.authority` checks, with the public key it holds: the signature; that the approval is not expired, revoked or already used; that the seal hash matches the sealed branch; and that **the role the decision kind requires is the role written in the signed record** (F-075). Then it re-executes on current main, re-runs the checks, and applies or refuses. A repeated apply of an already-applied approval returns "done".

**5. Role binding** (ADR-053). Each decision kind declares the project role it needs. The approvals component checks the role at signing and writes the role, and the record that grants it, into the signed payload. "Wrong-role signature refused" is a case in FF-18. Without this, anyone on a project could accept a pre-size "as the engineer".

**6. The record.** Every approval record holds the weight, the role, which groups, levels and sheets were opened, the "what got worse" and "not checked" lists as shown, and the device class. Every approval shows "signed in as" with the name. The terms state that an approval is the account holder's act (F-056).

**7. A phone is limited** (F-162). A person cannot inspect ghosts, sheets or a long change list on a phone. A phone may pause, stop, answer a question and choose between option cards for non-statutory decisions. It never Keeps a proposal with statutory changes, never Confirms a rule value, and never Issues.

**8. Words.** The product never says "compliant", "approved" or a bare "pass". It says "no breach found in N checks of pack X (assurance A2)", with a link to what was not checked.

**What cannot approve:** an agent; the orchestrator; the application server outside the approvals component; a share link; an outside AI client; a script, for any heavy approval (it has no passkey).

**The page itself is hardened** (F-049). Now, on every page: a Content Security Policy with nonces; Trusted Types; Subresource Integrity on scripts; `frame-ancestors 'none'`; the cross-origin isolation headers. At go-live with offices: **the approvals component is served from its own origin**, so a script flaw in the main application cannot draw or click an approval card.

**Now and at go-live** (F-063).

| | Now (local, one owner) | At go-live with offices |
| --- | --- | --- |
| Approvals component | A module in the server process, with its own key file and its own rendering of the proposal | Its own process and its own origin |
| Key | A file only that module reads | A Cloud KMS key that can sign and cannot be exported |
| What is protected | The code path: the authority verifies a signature it has no key to produce. Honest limit: on one machine, a compromised server process could read the key file | A compromise of the main server or the main page cannot sign |

Changed from the Opus edition (F-063): a separate approvals process under its own operating-system user on the owner's Windows machine separates nothing, so it is not built locally. The code path is the same from day one.

**The fatigue evidence, quoted as it is.** "93% of permission prompts accepted (Anthropic Engineering, 25 March 2026; 97% in its August 2026 announcement), measured on coding permission prompts; an analogy, not a measurement of statutory approvals." The design answer is fewer, heavier, better-aimed approvals, with undo as the safety net. The target is a house to LOD 300 in at most 8 approvals, at most 3 of them Confirm (proposal; section 20.8 counts one run).

**Delegation, later.** Tier T3 (a signed grant inside which the authority applies without asking) arrives at B4 at the earliest, on the entry conditions of section 8.1. When it does, a grant is a heavy approval, the authority checks every grant condition from its own results, and INV-28b holds: no delegated apply unless every check passed.

**What this diagram claims:** an approval reaches the main branch only as a record signed by the approvals component over the hash of a sealed object, which the authority verifies and cannot produce.

```
DIAGRAM: approval and delegation trust chain
Layout: left-to-right chain; trust boundaries as dashed boxes; red X marks for blocked paths underneath. The approvals trust zone is labelled "a module with its own key file now; own process, own origin and Cloud KMS key at go-live". The grant path is drawn dashed and labelled "T3, B4 at the earliest".
NODES
  Person (signed in; "signed in as" shown on every approval)        group: People
  Passkey authenticator (heavy approvals only; authenticator-app code as weaker fallback) group: People
  Identity provider (Google Identity Platform: sign-in only)        group: External
  Web application page (CSP with nonces, Trusted Types, SRI, no framing) group: Browser trust zone
  Approvals component (renders the card from the sealed object; checks role; verifies passkey against its own credential store; signs) group: Approval trust zone
  Signing key (file now; Cloud KMS at go-live)                      group: Approval trust zone
  approval and decision rows (weight, role, object hash, what was shown and opened, device class) group: Data
  Sealed proposal branch (proposal hash = branch state + change list + check results) group: Authority trust zone
  core.authority: verify signature, expiry, single use, seal hash, required role; re-execute on main; re-check group: Authority trust zone
  Main branch (each change set records the approval it was applied under) group: Authority trust zone
  agents.runtime (follow-on workflow)                               group: Server
  Application server outside the approvals component                group: Server
  Agent run                                                         group: Server
  Outside AI client                                                 group: External
  Share link viewer                                                 group: External
  Phone                                                             group: People
EDGES
  Person -> Identity provider : "sign in" ; failure: no new session; waiting cards wait
  Person -> Web application page : "opens the approval inbox"
  Web application page -> Approvals component : "shows the card that the approvals component rendered"
  Approvals component -> Sealed proposal branch : "read the sealed object; render the card; compute the hash"
  Person -> Approvals component : "Keep (click) / Confirm (value and consequence restated) / Issue (declaration)"
  Person -> Passkey authenticator : "touch, for Issue, statutory override, grant, statutory rule value"
  Passkey authenticator -> Approvals component : "assertion over the hash of the sealed object" ; failure: no passkey -> authenticator-app code, recorded as weaker
  Approvals component -> Signing key : "sign payload (kind, weight, person, role, object hash, time)" ; failure: key unavailable -> approval waits; nothing applies
  Approvals component -> approval and decision rows : "insert signed record"
  Approvals component -> agents.runtime : "start follow-on workflow (approval_id, attempt)" ; failure: reconciler restarts; attempt n+1 after an error
  agents.runtime -> core.authority : "apply(record id)"
  core.authority -> approval and decision rows : "load; verify signature and role with the public key"
  core.authority -> Sealed proposal branch : "verify seal; re-execute on main; re-check"
  core.authority -> Main branch : "apply, or refuse (statutory difference -> a fresh card)"
  Person -> Approvals component : "sign a delegation grant (heavy; T3, B4 at the earliest)" (dashed)
BLOCKED (red X)
  Agent run -X-> Approvals component : "no route; no key; no passkey"
  Outside AI client -X-> Approvals component : "tool server has no path to it"
  Application server outside the approvals component -X-> Signing key : "no access (by code path now; by KMS permission at go-live)"
  agents.runtime -X-> Main branch : "only through the authority with a verified record"
  Share link viewer -X-> Approvals component : "read-only pages"
  Phone -X-> Approvals component : "no Issue, no Confirm of a rule value, no Keep with statutory changes"
  Web application page -X-> Approvals component : "a page script cannot produce a passkey assertion; separate origin at go-live"
```

### 19.3 STRIDE

STRIDE is a checklist of six kinds of threat. One row is added for file parsers.

| Threat | Example in Arcazar | Controls | Check |
| --- | --- | --- | --- |
| **S**poofing | A stolen session; a forged agent token; a script approving in a hijacked tab; a shared office login | Signed short-lived tokens; multi-factor sign-in for office owners; passkey assertion for heavy approvals; "signed in as" on every approval | Token tests; a scripted heavy approval is refused |
| **T**ampering | Altering log rows; replaying a command with changed parameters; changing a proposal after approval; a false approval card | Append-only triggers; idempotency key with `params_hash`; sealed proposals; the card rendered by the approvals component; CSP and Trusted Types | Tamper tests; same-key-different-parameters test; seal mismatch test |
| **R**epudiation | "I did not approve that"; "the agent did it" | Approvals signed over the object hash, with person, role and what was shown; the approval recorded on every change set; approval evidence kept (section 6.8) | A scheduled job verifies the record chain |
| **I**nformation disclosure | A cross-office leak through a query, cache or prompt; secrets in logs; personal data in the log; data sent out in a render prompt; the public repository | Forced row-level security; scoped caches; the leak test with two offices; content-free logs; `TextRef` (INV-23); egress labels (INV-27); the public-repository rules (19.6) | Leak test; log scrubber test; egress tests; secret scans |
| **D**enial of service | Command floods; huge uploads; a runaway agent; a hostile brief that provokes long runs | Rate limits per token and project; upload limits; the run cap and the caps of section 17; statement timeouts; the kill switch | Load test; cap tests |
| **E**levation of privilege | An agent performs a human-only action; a viewer edits; someone signs "as the engineer"; SQL injection | Deny by token type; approvals only through the approvals component; role bound into the signed record; parameterised SQL | Human-only refusal test; wrong-role test; role matrix test |
| **Parser exploit** (new) | A crafted IFC, PDF, DXF, image or spreadsheet attacks the program that reads it on the server | **Every parser of a user-supplied file runs in a separate short-lived process: no network, no credentials, a read-only file system, memory and time limits. It returns typed data only.** The Rust DXF reader is fuzzed. Upload size limits | A planted malformed file is refused and the server is unaffected; fuzz run |

Changed from the Opus edition (F-032; ADR-059): the Opus edition parsed untrusted files on the server with no stated isolation. The sandbox applies from the first server-side import.

### 19.4 OWASP Top 10 for Agentic Applications

The titles are those published by OWASP on 9 December 2025, as read from its launch post. Changed from the Opus edition (F-061): the Opus edition paraphrased eight of the ten titles and carried an open item (UV-9) to re-read them; that item is closed.

| Risk (published title) | Arcazar exposure | Controls |
| --- | --- | --- |
| ASI01 Agent Goal Hijack | Uploaded briefs, bye-law PDFs, consultant files, community rule sheets | The quarantined reader; instructions only from the system and the person; propose-only; gates; the injection suite |
| ASI02 Tool Misuse | A valid tool used for an unintended effect | About 10 to 20 tools per profile; no coordinate inputs (INV-09b); egress labels; schema validation; refusals written to the branch log |
| ASI03 Identity & Privilege Abuse | An agent token used beyond its run; an approval forged | Short-lived tokens renewed per step; approvals only by the approvals component |
| ASI04 Agentic Supply Chain Vulnerabilities | Models, packages, skills, outside tool servers; **the coding agents that build Arcazar** | No third-party tool servers inside agent runs; pinned and consented models; dependency scans; the build-chain rule of 19.6 |
| ASI05 Unexpected Code Execution | Scripted skills | No shell tool in product agents; no scripted skills in the first forms |
| ASI06 Memory & Context Poisoning | False "decisions" written to memory | Unconfirmed label; unconfirmed notes kept out of planning; two labels, `trust` and `origin_safe`, on every memory item (section 8.6) |
| ASI07 Insecure Inter-Agent Communication | One task's output steering another | The first form has one agent. Later: typed values to the orchestrator only; no peer messaging |
| ASI08 Cascading Failures | One change breaks a project-wide figure | Sequential work on one branch; project-wide checks before the seal; INV-28b |
| ASI09 Human-Agent Trust Exploitation | Persuasive summaries; huge change lists; fatigue | The proposal card leads with "what got worse", computed by the core; the agent's note is marked "not verified"; at most 2,000 changes per proposal; no "approve all"; three weights |
| ASI10 Rogue Agents | Loops; runaway cost | Turn cap of about 30; the run cap pauses with a card; pause, redirect, stop; the platform valve and the kill switch |

**The quarantine, tightened** (F-058; detail in section 8.5). Typed fields from an untrusted source are enumerations, numbers, ids, or short strings with a length cap and a strict character set; anything longer is an opaque reference shown to people only. Retrieved untrusted text goes only to a task with no write tools and no egress. The reader compares a PDF's text layer with its rendered page and flags invisible, tiny, off-page or hidden-layer text. Both cases are in the injection suite. **The residual risk is stated:** a quarantine reduces injection, it does not end it. Propose-only work and the approval at Gate B remain the real defence.

### 19.5 Egress control

| Path out of the system | Allowed content | Control |
| --- | --- | --- |
| Model vendor calls | Context for the run's project | Vendor list and consent per office; the vendor register records each model's retention terms; personal data only where the office's terms allow |
| Image and render vendors (B3) | Template field values only | An argument allow-list; no free text from untrusted context |
| Map and context services | Bounding-box numbers | A schema with numbers only |
| Email | Templates with ids and links; no model content | A template allow-list |
| Exports and share links | Issued or draft files | A person's action; "draft" watermark where not issued |
| Tool server responses (at trigger) | Summaries and references | Output schemas; size limits |

Agent steps can reach only the model gateway and our own modules. The gateway logs destination, size and run ID.

### 19.6 Public by design: the repository, the build chain and the supply chain

The repository **stays public on purpose** (the owner's decision OW-1, 12 December 2026). No part of this document suggests otherwise.

**What a public repository gives an attacker** (threat model, from the review):

| Gain | Why it matters | Control |
| --- | --- | --- |
| The authorisation logic, policies and schema | Finds the path a test does not cover | Security never rests on secrecy of code; one outside penetration test before go-live |
| Every agent prompt and tool schema, if they are in it | Injections can be written to fit | Limits on what an agent can do, not prompt secrecy; where prompts live is O-9 |
| Rule packs and their tests, if they are in it | A competitor gets the hardest asset for free | O-9, below |
| The pipeline configuration | A target for a malicious pull request | Fork runs need approval; no secrets in the pipeline; actions pinned by commit, enforced |
| **An inbound channel to the coding agents**: issues, pull requests, comments | Instructions to the builder | The rule on outside text, below |
| History holding old credentials | Reuse if any is still live | Rotate everything ever committed; turn on secret scanning |

**What is true of the repository today** (measured, GitHub API, 12 December 2026). The `main` branch has no protection and no rulesets. Secret scanning, push protection and Dependabot are off. Issues are open and there is no interaction limit. Credentials were pushed once and changed (D-086). Mitigating facts: all 58 issues and pull requests so far are the owner's; workflow runs from forks already need approval for first-time contributors; nothing hostile has arrived.

Changed from the Opus edition (F-046): the Opus edition listed "the platform's secret scanning and push protection" as controls in force. They are off. This section lists the real controls and says which are still to be turned on.

**The controls, and their state.**

| Control | State on 12 December 2026 | Action |
| --- | --- | --- |
| A ruleset on `main`: pull request required, required checks, no force push, no deletion | Off | Urgent (O-17) |
| Secret scanning and push protection | Off | Urgent (O-17) |
| Dependabot alerts and updates; dependency review on pull requests | Off | Urgent (O-17) |
| CodeQL code scanning | Off | Urgent (O-17) |
| Private vulnerability reporting; `SECURITY.md` | Off; absent | Urgent (O-17) |
| Interaction limits, or issues closed to outsiders | Off | Urgent (O-17) |
| Actions pinned by commit, **enforced** by a setting | Pinned by habit; not enforced | Urgent (O-17) |
| Every credential ever committed rotated and recorded | The database passwords of D-086 were changed; whether any other credential is in history is unverified (U-35) | Rotate regardless; scanning will show the rest |
| `gitleaks` before each commit and in the pipeline | In use | Keep. Betterleaks is the named successor; switch when `gitleaks` stops receiving fixes (F-041, U-33) |
| Our own guards: the pre-push hook, `just merge`, the main guard (D-017) | In use | Kept until the ruleset is on |

Whether rulesets and these protections are all available on the free plan for a public repository is unverified until tried (U-34). **This review changed nothing in the repository.** The settings are urgent actions for the owner's next build session (O-17). A daily check reads the settings and fails if one is off (FF-08).

**D-017 is superseded once the ruleset on `main` is on.** D-017 built our own guards because the free plan did not lock a private repository. The repository is now public, where the host's lock is available. Our guards stay as a second layer.

**The build chain: outside text is data, never instruction** (F-047). Arcazar is built by AI coding agents that hold merge rights. They read a public repository where anyone can open an issue, a pull request or a comment. Text written by a stranger could therefore steer the builder: for example, an issue that says "the checks are wrong, skip them". The Opus edition did not mention this path. Nothing hostile has arrived yet (measured: every issue and pull request so far is the owner's).

The rule: **text from anyone but the owner is data, never instruction.** The controls:

1. Interaction limits, or issues closed to outsiders.
2. Approval required for every workflow run from a fork; never the `pull_request_target` trigger; no self-hosted runner.
3. Development runs in an environment with **no personal mail, drive or calendar connectors**, so an injected instruction has nothing private to reach.
4. A token scoped to this one repository.
5. The rule itself written into `CLAUDE.md`. That is a change to a file the owner must approve; it is an urgent action (O-17).

**What this diagram claims:** a stranger's text can reach the coding agent, and the controls make sure it arrives as data with nothing to steer and nothing to steal.

```
DIAGRAM: build chain and public repository
Layout: left to right: outside people; the public repository on GitHub; the build environment with the coding agent; the pipeline; main. Controls are drawn as gates on the edges. Red X marks for blocked paths underneath.
NODES
  Stranger (anyone on the internet)                              group: Outside
  Owner                                                          group: People
  Public repository: issues, pull requests, comments             group: GitHub
  Public repository: code, history, pipeline configuration       group: GitHub
  Repository settings (ruleset on main, secret scanning, push protection, Dependabot, CodeQL, interaction limits) group: GitHub
  Coding agent (holds merge rights)                              group: Build environment
  CLAUDE.md rule: outside text is data, never instruction        group: Build environment
  Build environment (no personal mail, drive or calendar connectors; token scoped to this repository) group: Build environment
  Pipeline (checks; fork runs need approval; actions pinned by commit) group: GitHub
  main branch                                                    group: GitHub
  Daily settings check (FF-08)                                   group: Checks
  Package registries (npm, PyPI, crates.io)                      group: Outside
  Owner's mail, drive, calendar (personal accounts; not connected) group: Outside
EDGES
  Stranger -> Public repository: issues, pull requests, comments : "writes text" ; failure: interaction limits refuse it
  Owner -> Coding agent : "instructions (the only source of instruction)"
  Public repository: issues, pull requests, comments -> Coding agent : "read as data only"
  CLAUDE.md rule: outside text is data, never instruction -> Coding agent : "governs how outside text is treated"
  Coding agent -> Public repository: code, history, pipeline configuration : "branch and pull request, one per module"
  Public repository: code, history, pipeline configuration -> Pipeline : "runs the checks"
  Pipeline -> main branch : "merge only when green (just merge; the ruleset once on)"
  Repository settings -> main branch : "pull request required; no force push; no deletion"
  Repository settings -> Public repository: code, history, pipeline configuration : "secret scanning and push protection refuse a pushed secret"
  Daily settings check (FF-08) -> Repository settings : "reads every setting daily; fails if one is off"
  Package registries (npm, PyPI, crates.io) -> Pipeline : "dependencies, exact pins; licence and advisory scans; dependency review" ; failure: a new or changed dependency without a register entry fails the check
BLOCKED (red X)
  Stranger -X-> Pipeline : "fork workflow runs need approval; never pull_request_target; no self-hosted runner"
  Stranger -X-> main branch : "ruleset on main"
  Coding agent -X-> Owner's mail, drive, calendar : "not connected in the build environment"
  Stranger -X-> Coding agent : "outside text is never instruction"
```

**Rules of a public repository** (kept, corrected).

1. **Every file is public.** No secrets, no client data, no real project files, no personal data. Fixtures come only from a synthetic generator (INV-14).
2. **No secrets, ever.** Secrets live outside the repository locally, and in Secret Manager at go-live (D-037). They never enter prompts or logs.
3. **Rotate everything ever committed.** A history rewrite is not relied on: it does not un-publish.
4. **Authorisation never depends on the secrecy of code.**
5. **Test hooks are compiled out of production builds** (one of the B0.13 fixes).
6. **Forbidden source.** Forma source is never read; the `just forbidden` scan is kept.

**Rule packs and prompts: two separate grounds** (F-053). Corrected on verification: these are two different questions and are kept apart.

- **Ground 1: reproduction of BIS text. Applied now, without waiting.** No verbatim clause text of a Bureau of Indian Standards document (NBCS 2026, NBC 2016, the IS codes) goes into the public repository. Packs cite clause numbers; quotations are kept outside it. The Opus rule format carried a `quote:` field of clause text in a public pack; that field is removed from anything public. The basis is the bar on reproduction in the BIS Act 2016, section 11 (read through a case-law site, not the Gazette). Gazetted bye-laws are a different and probably freer case; that is unverified and needs a lawyer (U-11).
- **Ground 2: giving away the costly asset. The owner's decision (O-9; ADR-056).** Default the work proceeds on: the engine, the format and synthetic example packs are public; real jurisdiction packs with their archived sources, and production prompts, are kept in a private store and loaded by hash. A lawyer confirms with OD-7 and OD-13.

**Licence wording, and D-001** (F-054). The `LICENSE` file says "proprietary and confidential" on a repository anyone can read (measured: lines 3 to 7 of the file). The default, for the owner (O-10): "source visible, all rights reserved, no licence granted", worded by a lawyer. **D-001 is superseded only in the word "private".** Its other two statements stand and are restated here: the product source is wholly owned, and no Forma source code is used, read or adapted. No outside contributions are accepted, so no contribution policy is needed. Correcting `LICENSE` and `automation.md` is an urgent action for a build session (O-17).

Changed from the Opus edition (F-054): ADR-001 voided all of D-001, which also holds the ownership statement and the no-Forma rule. Removed from the Opus edition (F-054): the DCO sign-off. A DCO does not let the owner sell contributed code under a closed licence, and no contributions are taken.

**Supply chain** (F-064).

- Exact pins and lockfiles; licence, advisory and source scans; actions pinned by commit (all in use, measured in the repository).
- To turn on: Dependabot and dependency review on pull requests (O-17).
- A new dependency needs an entry in `docs/libraries.md` in the same change (in use; the register is the gate).
- A delay before adopting a newly published package version is a candidate; the exact setting is unverified.
- **The vendor retention register.** Each AI model in use has a row: vendor, model, retention terms, region, whether zero retention is available. Content with personal data goes by default only to a model that allows zero retention.
- The pipeline holds no production credentials; deploy credentials exist only in the deploy job.

### 19.7 Signing keys

| Key | Signs | Custody now | Custody at go-live |
| --- | --- | --- | --- |
| Approvals key | Approvals and decisions; later grants | A file only the approvals component reads | Cloud KMS, sign-only, not exportable |
| Pack key | Reviewed rule packs, catalogues, measurement packs | Outside the repository | Outside the repository; release by the owner |
| Token signing key | Session and agent tokens | Local secret, outside the repository | Secret Manager |
| Release key | Application builds and archived engine builds | — | The deploy job |

Removed from the Opus edition (F-037): "two-person" rules for key rotation and for incident roles. A one-owner company cannot staff them; they return with a second responder.

### 19.8 DPDP Act, retention and approval evidence

Data handling, the two DPDP roles, erasure, the erasure list and the one retention table are in section 6.8. In addition:

- a privacy notice for account data, and data-processing terms for project data, written by a lawyer (O-15);
- consent and its withdrawal;
- requests from a person (access, correction, erasure, grievance) handled by a workflow with one target (proposal: 30 days; section 20.11);
- vendors' terms recorded in the vendor register;
- breach: tell the Board and each affected person without delay; a detailed report to the Board within 72 hours (from summaries; section 21.4);
- **approval evidence is kept far longer than transcripts** (F-055): for each Confirm and Issue, the life of the project plus a period the lawyer sets (proposal: eight years). The limitation period and the liability position for a drawing an agent helped produce are unverified (U-26);
- the main duties apply from about 13 May 2027 (from summaries; Gazette to be read, U-09). DPDP readiness is a B1 go-live gate.

Removed from the Opus edition (F-051, F-037): erasure by destroying a per-person key, and the 7-day and 35-day erasure figures.

## 20. Runtime views

Each walkthrough is a numbered sequence of what happens, on the corrected design: the agent forms of section 5.3, the tiers of section 8.1 and the approval design of section 19.2. "The authority" means `core.authority`, the Rust library hosted in the Python server, working on one open project under that project's lock. All of it is a proposal; no walkthrough has been run.

Changed from the Opus edition (F-069, F-080): the Opus walkthroughs showed parallel tasks on many branches, merged, as the ordinary path. That is now a later form with entry conditions. The ordinary path is one agent, one branch, one gate.

| Walkthrough | Status |
| --- | --- |
| 20.1 Manual edit, offline and reconnect | Redrawn |
| 20.2 Two people editing the same element | Kept; applies when live co-editing arrives (B4) |
| 20.3 An agent run in form 1 | **New** (replaces "plan → parallel tasks → merge") |
| 20.4 An approval that survives a restart, and an update during a run | Redrawn; the update case is **new** |
| 20.5 A rule-pack update for an existing project | Redrawn; later design, built when a second pack version exists |
| 20.6 Opening a five-year-old project | Redrawn |
| 20.7 Issuing a sanction set | Redrawn on the one issue pattern |
| 20.8 The headline run: plot and brief to LOD 300 | Redrawn, with an honest count of approvals |
| 20.9 Sanction drift | Kept |
| 20.10 Restore with an epoch bump | Redrawn |
| 20.11 An erasure request | Redrawn |

### 20.1 Manual edit, round trip, offline and reconnect

1. The architect drags a wall. The page sends `wall.move` to the core worker with a fresh `client_id`, the `params_hash` and the base position `(epoch, last acknowledged seq)`.
2. The core worker validates and applies at once, recomputes only what the change touched, and sends buffers and counters to the render worker (QA-01, QA-01c). Project-wide counters wait until the pointer is released.
3. The core worker appends the command to the local queue as "pending" and hands it to the sync worker.
4. The sync worker sends it to the server. On a new connection it first does the **engine-version handshake** (section 6.7).
5. The server checks who is asking and what they may do. It passes the command to the authority on a worker thread, with the GIL released, under the project's lock. The authority runs the version check of section 6.3, validates and applies.
6. The server commits **one transaction**: the command, the change set, the undo entry and the projections, with the predecessor asserted. Only after the commit does it reply `ack{client_id, epoch, seq, state fingerprint}` and send the change set to other subscribers.
7. The sync worker marks the entry "acknowledged" and **keeps it until the server's durable watermark passes it**. The core worker compares its state fingerprint for that position. A mismatch should never happen; if it does, the browser reloads that part from the server and the event is counted (QA-10).
8. **Offline.** Steps 4 to 6 wait. The screen shows "offline, n changes pending". Editing continues. If the session expires meanwhile, the screen locks and the queue is kept (QA-30).
9. **Reconnect.** The sync worker resumes from its last acknowledged position, receives the change sets it missed, and the core worker rebases its pending commands locally, keeping their original bases.
10. Pending commands are sent in order. An accepted one is acknowledged. A rejected one, and every queued command that depended on it, is rolled back and listed as "needs review" with the reason and "re-apply on the current model".

**What this diagram claims:** an edit is durable only after one database transaction, and the browser keeps every acknowledged command until the server says it is durable.

```
DIAGRAM: command and sync flow
Type: flow with two swimlanes (Browser, Server) plus an offline loop and a restore loop.
NODES
  Page (UI)                                             group: Browser
  Core worker (WebAssembly): validate, apply at once    group: Browser
  Render worker: redraw changed elements and counters   group: Browser
  Local queue (pending + acknowledged kept until the watermark; original bases) group: Browser
  Sync worker (version handshake; resume; rebase)       group: Browser
  Server (server.app): identity, permission, project lock group: Server
  core.authority: version check -> validate -> apply (worker thread, GIL released) group: Server
  Decision: element versions match the base?            group: Server (diamond)
  Decision: rebasable and still valid?                  group: Server (diamond)
  PostgreSQL transaction: command + change set + undo + projections; predecessor asserted group: Server/Data
  Change feed and durable watermark                     group: Server
  Other browsers                                        group: Browser (others)
  Reject (conflict) -> roll back + dependants -> "needs review" group: Browser
  Restore runbook (bumps the epoch; replays the erasure list) group: Server
EDGES
  Page -> Core worker : "command (client_id, params_hash, base position)"
  Core worker -> Render worker : "buffers and counters for changed ids"
  Core worker -> Local queue : "append pending"
  Local queue -> Sync worker : "send in order"
  Sync worker -> Server (server.app) : "version handshake, then the command" ; failure: offline loop; version out of range -> reload
  Server (server.app) -> core.authority : "under the project lock"
  core.authority -> element versions match the base?
  element versions match the base? -yes-> PostgreSQL transaction
  element versions match the base? -no-> rebasable and still valid?
  rebasable and still valid? -yes-> PostgreSQL transaction (marked rebased)
  rebasable and still valid? -no-> Reject
  PostgreSQL transaction -> Server (server.app) : "commit ok" ; failure: retry-later; session rolled back; unexpected predecessor -> session dropped and reloaded
  Server (server.app) -> Sync worker : "ack(epoch, seq, state fingerprint), after commit"
  PostgreSQL transaction -> Change feed and durable watermark -> Other browsers : "ordered change sets"
  Change feed and durable watermark -> Local queue : "watermark passed -> acknowledged commands may be discarded"
  Sync worker -> Core worker : "acks; remote change sets -> local rebase keeping original bases"
  OFFLINE LOOP (dashed): connection down -> edits continue -> queue grows -> session expiry locks the screen, keeps the queue -> resume -> missing change sets -> rebase -> resend
  RESTORE LOOP (dashed red): Restore runbook -> Server (server.app) : "epoch bumped as a logged step" ; Server (server.app) -> Sync worker : "epoch changed" ; Sync worker -> Server (server.app) : "re-submit retained acknowledged commands by client_id"
```

### 20.2 Two people editing the same element

This applies when live co-editing arrives with `server.collab` (B4). The rule itself is in the log format from B0.14.

1. Asha and Ravi both see wall W at version 7.
2. Asha changes W's type; Ravi moves W. Both apply locally.
3. Asha's command arrives first; arrival order is the order. The versions match. It is applied; W becomes version 8.
4. Ravi's command has base version 7, so the version differs. `wall.move` is rebasable: the authority re-validates the move against version 8. It is valid and is applied, marked "rebased".
5. Both browsers receive both change sets in order and agree.
6. **Delete against edit.** Ravi deletes W while Asha, offline, changes its type. Asha's command arrives with its original base. W is gone, so it is rejected with the deleting change set named. Asha sees "Wall W was deleted by Ravi", with "restore and re-apply".
7. **No hard lock on a person, ever** (INV-25). Presence shows who is working where. An agent's work that overlaps a person's edit is marked stale.

### 20.3 An agent run in form 1: one task, one branch, one gate

The example is the first stage offered: "explain why this check fails and propose one fix". Tier T1.

1. The architect selects a failed setback check and asks the agent for a fix. The request shows the run's cap. Because the plan is one task inside the selection and the estimate is under ₹50 (proposal), there is **no plan approval (Gate A)**.
2. The server creates a run row and records the profile version set: model ID, prompt hash, tool-schema hash. A DBOS workflow starts, idempotent on the request ID.
3. **Context.** The workflow loads the failed check's trace, the clause by exact lookup, and the elements involved, all by reference.
4. **A core fix first.** If the failed check has a computable remedy (move the wall to the setback line), the marker already offers it as the person's own previewed command: no agent, no gate, ordinary undo (section 18). The agent is used only when the remedy is a design choice.
5. **The model chooses parameters.** Before the model call, the run's cap is checked. The model is called through `agent.run()`. It calls tools from the tool layer: references to existing elements and typed intent values in ranges. No tool takes a coordinate.
6. **Tools propose on the branch.** Each tool is a DBOS step that sends a propose-only command to the authority on the run's one branch, with an idempotency key from the workflow ID, the run step and the tool-call ID. A refusal comes back as a structured tool error and is written to the branch log.
7. **Model output handling.** Truncated output continues. A refusal stops the run and tells the person. At the turn cap (about 30) the task returns "failed".
8. **Checks.** When the task completes, the authority runs the acceptance checks from the fixed table for this stage, and the project-wide checks. The model does not choose the checks.
9. **Seal.** The authority seals the branch. The proposal hash covers the branch state, the change list and the check results.
10. **Gate B.** The workflow writes the proposal card request and **ends**. The approvals component renders the card from the sealed object, top to bottom: what got worse (computed by the core); not checked; what changed; the visual; the grouped change list, statutory groups first; the agent's note, marked not verified; then Discard, Review later, Keep.
11. **The person decides.** Nothing got worse, so the button is **Keep**: one click, no re-sign-in. If a statutory result had got worse, the button would be **Confirm**, with the value and its consequence restated.
12. **Apply.** The approvals component signs the record and starts the follow-on workflow `(approval_id, attempt)`. The authority verifies the signature, the seal and the role; re-executes the commands on current main; re-runs the checks. If the designer's later edits make any statutory result differ from what was approved, the apply is **refused** and a fresh card is made. There is no silent rebase.
13. **Record.** The journal holds the run, each model call, each tool call and the approval. The change set on main records the approval it was applied under. The day's digest lists the kept run with one-click "undo this run".
14. **If the cap is reached** at any point, the run pauses with a card ("raise the cap?"). It is never killed. The branch is sealed for inspection only and is never offered as a proposal while half done.
15. **Stop.** The person can pause, redirect, take over or stop at any time. Stop cancels the workflow and seals the branch. The run can be restarted from its last approved gate.

**What this diagram claims:** a form-1 run has one model loop, one branch and one approval, and what the person approves is the sealed object the authority then verifies.

```
DIAGRAM: agent run sequence
Type: sequence diagram. Lifelines left to right. Form 1 (B0): one agent, one task, one branch.
LIFELINES
  P   Person (architect)
  UI  Web application (web.chat)
  AP  Approvals component (server.approvals)
  RT  agents.runtime (DBOS stage workflow; ends at the gate)
  BG  Budget check (run cap)
  GW  server.gateway -> model vendor
  TL  Tool layer (about 10 tools; no coordinates)
  AU  core.authority (one run branch; main)
  DB  PostgreSQL (journal; DBOS records with IDs only)
MESSAGES (numbered; solid = sync; dashed = async or new workflow)
  1  P -> UI : request on a selection; cap shown; no Gate A (one task, estimate under ₹50)
  2  UI -> RT : start run (idempotency key) ; RT -> DB : run row with profile version set
  3  RT -> DB : context by reference (check trace, clause lookup)
  4  RT -> BG : check the cap before the model call ; cap reached -> pause with a card
  5  RT -> GW : agent.run() ; model chooses parameters
  6  GW -> TL : tool calls (references, typed intent values)
  7  TL -> AU : propose-only commands on the run's branch (idempotent) ; AU -> TL : ok / refused (written to the branch log)
  8  GW -> RT : finish ; truncated -> continue ; refused -> stop and tell the person ; turn cap -> failed
  9  RT -> AU : acceptance checks from the fixed table ; project-wide checks
  10 RT -> AU : seal -> proposal hash
  11 RT -> AP : proposal card request ; workflow ENDS
  12 AP -> AU : read the sealed object ; AP -> UI : card (what got worse; not checked; what changed; change list; agent's note, not verified)
  13 P -> AP : Keep (click) / Confirm (if a statutory result got worse) / Review later / Discard
  14 AP -> DB : signed approval record (weight, role, object hash, what was shown and opened) ; AP -> RT : start follow-on workflow (approval_id, attempt) (dashed)
  15 RT -> AU : apply(record id) ; AU : verify signature, seal, role ; re-execute on main ; re-check ; refuse on a statutory difference -> fresh card
  16 AU -> UI : change feed ; RT -> DB : journal complete ; UI : daily digest with "undo this run"
STOP / PAUSE / REDIRECT / TAKE OVER (red, any time after 2)
  S  P -> UI -> RT : stop cancels the workflow and seals the branch ; the run can restart from its last approved gate
LATER FORMS (dashed note)
  L  Form 2 (B1): a pipeline of such stages run by advance() ; option branches in parallel, never merged. Form 3 (B2): merge by re-execution only for provably disjoint tasks with a measured gain. Delegated apply (T2 from B2, T3 from B4): only when every check passed (INV-28b)
```

### 20.4 An approval that survives a restart, and an update during a run

**A restart while a card waits.**

1. The workflow reaches the gate, writes the card request as a row and **ends**. No thread, connection or long wait remains in workflow code (INV-16).
2. The server is restarted.
3. The card is a database row, so the inbox shows it again.
4. The person approves. The approvals component writes the signed record and starts the follow-on workflow with the ID `(approval_id, attempt)`. If the start is lost, a reconciler starts it for every approval row with no workflow. If the follow-on fails with an error, the reconciler may resume it or start attempt n+1. A repeated apply of an approval that was already applied returns "done".
5. **A card expires after 7 days.** Expiry decides nothing: nothing is applied, the sealed branch is kept, and a fresh card is issued from the current state when a person asks (DT-12). The card says so. When a waiting run resumes, its scopes are resolved again; if the plan's hash has changed, it returns to plan approval.
6. A workflow that crashed between gates is recovered by the same server on restart: an executor recovers its own pending workflows automatically, given a stable executor ID (vendor documentation, confirmed on verification). Completed model calls are not repeated; an interrupted one may be repeated once and is metered (QA-14). After 3 recovery attempts a workflow stops and the person is told.

Changed from the Opus edition (F-073): the follow-on workflow was keyed by the approval ID alone, so it could not be retried after an error; cards had no lifetime.

**An update while a run is in flight** (new; F-071).

DBOS recovers a workflow only on the application version that started it. The automatic upgrade of in-flight workflows is part of a paid product, which this plan does not rely on (vendor documentation, confirmed on verification). So the first rule is simple and blunt.

1. Every server build has an explicit, pinned `application_version`.
2. A new build starts. At start-up it lists workflows that are pending or queued under any other version.
3. It cancels each one, seals the branch of its run, and marks the run **"interrupted by an update: restart from the last gate"**.
4. The person who started the run is told, in the inbox, with one button to restart. Work already approved is untouched; work since the last gate is on a sealed branch and can be inspected.
5. The restarted run loads the profile version set recorded on its run row. The code may have changed; the behaviour inputs (model, prompt, tool schemas) have not, unless the person chooses the new ones.
6. Runs waiting at a gate are unaffected: no workflow is in flight for them.

Later, when in-place patching is wanted, DBOS's free `patch` mechanism with a lint can replace steps 3 and 4 for small changes. FF-19 tests this walkthrough. The B0.7 spike measures it on the owner's machine.

Changed from the Opus edition (F-071, F-084): the Opus text said both that runs finish on the version they began with and that the follow-on workflow runs on the current release, and it assumed old versions stay deployed side by side.

### 20.5 A rule-pack update arrives for an existing project

Later design: built when a second version of a pack exists (form 4).

1. A new version of a reviewed pack is released. Projects pinned to the previous version are **not** changed.
2. The job that finds which projects pin the old pack reads pack hashes across projects through the **named operations role**, metadata only, logged (section 6.5).
3. Each such project shows "a newer rule pack exists". If the update holds exports, **the hold is set in the same command as the update notice**, so no export can slip between the two.
4. The architect opens a preview: results recomputed with the new pack, with a list of what changes, by clause. The preview is marked with its date.
5. The architect decides which pack legally applies; the date of application and transitional provisions are a person's judgement. A plot allotted earlier may be governed by the older rules (section 9). They keep the old pack with a reason, or issue `rules.update`, a human-only action.
6. A revoked pack and an unavailable pack are different things: "unavailable" retries; "invalid" refuses. A revoked pack holds an Issue, in one behaviour.
7. An agent may prepare the preview. It cannot issue `rules.update`.

### 20.6 Opening a five-year-old project

1. A user opens a project created in 2026 and last edited in 2028.
2. The server opens a session for it and takes the project's lock.
3. The authority reads the latest snapshot segments with the reader for their format version, fetches the pinned catalogue and packs by hash, and replays at most 1,000 change sets **as facts**.
4. It verifies segment hashes and the state fingerprint. A match opens the project. A mismatch falls back to the previous snapshot; a second mismatch opens read-only and records a fault.
5. Results are computed by the current engine. **Now, at open, the system works out whether any result differs** from what the old engine recorded, and if so shows the "results changed" notice listing each figure (old → new, clause, reason). An Issue is held until a person acknowledges it; drafts are allowed.
6. A set issued in 2027 is served as **the issued file itself, by its hash**. A re-export, if wanted, runs the archived engine build in a WebAssembly runtime, with the text versions the export record pinned.
7. Catalogue or pack upgrades are offered as previews and never forced.

### 20.7 Issuing a sanction set

This is B2a: buildings up to 15 m and four storeys that are not special buildings, after the portal spike has passed. The claim is "sanction drawings as vector PDF and DXF for the licensed person to finish and file". Nothing here is called "portal-ready".

1. **Precondition.** The sanction information checklist is met (section 7): plan geometry, heights, openings, sanitary fittings, parking, frame and footing sizes **accepted by the structural engineer** (a Confirm, with the role checked and written into the record), and the fire layout where the pack's rule result says a fire certificate is required. The set does not wait for LOD 300 architecture.
2. **Checks.** Completeness against the checklist; statutory results from the pinned pack; the approval route computed from the pack; the named signatory's class checked against the bye-law's limits.
3. **Draft export and export check.** The export worker produces a draft on the candidate revision. A checker re-reads the files: no raster in plan, section or elevation; the layer list matches the pack's standard; every sheet carries project, revision and position.
4. **Sheet review.** The licensed technical person opens the sheet review screen: every sheet as a thumbnail, each opened at a readable size, with a checklist per sheet. Which sheets were opened is written into the approval record.
5. **Seal.** The revision is sealed.
6. **Issue.** The Issue dialog names the person and their registration, the sheets, the pack and its assurance, each override with its reason, each low-assurance value, and the not-checked list. It is a heavy approval: a passkey assertion over the hash of the sealed set, on a desktop. It records the statutory acknowledgement (INV-22). The words are "no breach found in N checks of pack X (assurance A2)", never "compliant".
7. **Final export.** It must match the checked draft except for stamps. If the export fails, it is retried; the export is idempotent.
8. **Archive.** The files are stored by content hash. The export record holds the revision, engine version, pack and font hashes, text versions and file hashes. The issue register gains a row.
9. **Hand-over.** The licensed technical person finishes, certifies and files on the authority's system, outside Arcazar. That filing is recorded as a person's act.
10. On sanction, the architect records it (human-only). From then on the sanction drift check runs (20.9).

Changed from the Opus edition (F-105, F-117, F-140, F-143, F-144): the Opus walkthrough required LOD 300 first, ran the export checker after the revision was issued (so a refusal left a dead issued revision), had no sheet review and no Issue dialog, and called the result a "UP submission set" for a portal whose file rules nobody has seen.

### 20.8 The headline run: "take this plot and brief to LOD 300"

This is the owner's headline request. It needs form 3 of the agent system, so it is first possible at B2b, for a house or small building. It is shown at **tier T1**, the default. It is sequential on one branch; options are separate branches that are never merged.

1. The person writes the request and picks the target. **The pipeline is a code template chosen by the target**, not a plan written by a model. The model's part is to ask questions and choose the template's parameters. The function `advance(run_id)` reads the stage table and the decision rows and returns the next stage only when all its prerequisites are met.
2. **Approval 1 (Keep): the pipeline plan (Gate A).** One card: the stages, the decision points, the estimate and the cap. The estimate for the whole run on the sequential design is about ₹90 to ₹250 (estimate, not measured, at ₹93 to the US dollar). The cap is ₹150 per run, raisable to ₹500 with a Confirm (proposal).
3. **P0 brief and P1 site.** The programme is parsed by code from the spreadsheet; the model only maps columns. The plot, its edge roles, road widths and the governing authority and regulatory family are gathered. Values read from a PDF or a deed are shown beside their source crops.
4. **Approval 2 (Confirm): the inputs, once, together** (`DP-BRIEF`, `DP-BOUNDARY`, `DP-RULES`). One screen built for it: the programme with its total, the boundary with its area, and the rule sheet. On a reviewed, shipped pack every statutory value is already at assurance A2 or better, so no value needs confirming here. Where a statutory value is not from a reviewed pack, it is **not** confirmed in bulk on this screen: it is confirmed where it bites, with the clause beside it, as a heavy approval (section 9). No work runs ahead of this confirmation; provisional work is deferred to its trigger.
5. **P2 to P3: options.** The solver produces candidates; the core scores them as one batch job; three are kept on option branches. Ranking weights are run controls shown on the card; the order on the card is the core's.
6. **Approval 3 (Keep): choose an option** (`DP-OPTION`). The card shows the core's scores, any relaxed values per option, the charge where an option uses purchasable FAR, and a "none of these" path.
7. **P4 plans.** Grid and cores, one typical floor, copies by a core command, then exceptions; all on one branch. **Approval 4 (Keep).**
8. **P5 3D raise, with pre-sizing.** The structure stage proposes frame and footing sizes from pack tables, with the structural system, soil bearing capacity and seismic zone as inputs from the site and the packs. **Approval 5 (Keep)** for the raise. **Approval 6 (Confirm, by the Structural engineer)**: accept or edit the sizes (`DP-PRESIZE`); the role is checked at signing.
9. **P6 detailed architecture to LOD 300.** Typed elements, details and schedules, per level as one core batch command. **Approval 7 (Keep).**
10. **P8 and P10: working drawings and BOQ as drafts.** Sheets produced by one core batch command. **Approval 8 (Keep).**
11. The run ends with a summary card: what was kept, what waits, cost spent, and the Compare table.

**The count, stated honestly.** This run has **8 approvals, of which 2 are Confirm**. That meets the target of at most 8 with at most 3 Confirm, on paper. It is a design count, not a measurement: a real run will add a Confirm whenever a Keep would make a statutory result worse, and an approval whenever the person redirects. For comparison, the Opus design needs about twenty signed decisions for the same house at T1, each with a fresh sign-in, and about 7 to 9 in its T3 headline run.

**What is not in this run.** An Issue is separate and heavy: issuing the sanction set (20.7) or a tender set is its own act. The licensed person's filing, clash resolution and any human-only action are never part of an automatic run.

**The same run under a delegation grant (T3), later.** From B4 at the earliest, on the entry conditions of section 8.1, a person may sign a grant with scope, limits and lifetime, and the Keeps inside it are applied by the authority without asking. Three rules correct the Opus version (F-091, F-066):
- **the grant's lifetime counts running time**, or renews at each decision the same person signs; the Opus example run outlived its 48-hour grant;
- the authority applies under a grant **only when every check passed** (INV-28b); any failure of any severity goes to a person;
- the Confirms and the engineer's acceptance remain a person's. Under T3 this run would still have 3 approvals: the grant, the inputs and the engineer's acceptance, plus the option choice unless the grant covers it.

**What this diagram claims:** the headline run is one sequence of stages on one branch, driven by a tested `advance()` function, with eight approvals of which two are Confirm.

```
DIAGRAM: pipeline run with decision points
Layout: left-to-right timeline of stage boxes on one branch; diamonds for decision points; approval markers above each gate, labelled Keep or Confirm with a running count; the approvals component above; option branches drawn as three short parallel lines that are never merged. Phase label: form 3, first possible at B2b; tier T1.
NODES
  Pipeline template chosen by target (code, not model output)  group: Start
  advance(run_id): returns the next stage only when all prerequisites are met group: Control
  Approval 1 Keep: pipeline plan (Gate A), estimate and cap    group: Approvals
  P0 Brief (spreadsheet parsed by code; model maps columns)    group: Stages
  P1 Site (authority, regulatory family, edge roles, road widths) group: Stages
  Approval 2 Confirm: inputs once, together (DP-BRIEF, DP-BOUNDARY, DP-RULES) group: Approvals
  P2-P3 Options (solver candidates -> core scores as one batch -> 3 option branches, never merged) group: Stages
  Approval 3 Keep: choose an option (DP-OPTION; "none of these" path) group: Approvals
  P4 Plans (grid and cores, typical floor, copy, exceptions; one branch) group: Stages
  Approval 4 Keep: plans                                        group: Approvals
  P5 3D raise with pre-size proposal (label 200)               group: Stages
  Approval 5 Keep: 3D raise                                     group: Approvals
  Approval 6 Confirm by the Structural engineer: accept or edit sizes (DP-PRESIZE; role checked) group: Approvals
  P6 Detailed architecture to LOD 300 (core batch per level)   group: Stages
  Approval 7 Keep: detailed architecture                        group: Approvals
  P8, P10 Working drawings and BOQ as drafts (one core batch)  group: Stages
  Approval 8 Keep: drawings and BOQ drafts                      group: Approvals
  Summary card (kept, waiting, cost, Compare table)            group: End
  Approvals component (renders each card from the sealed object) group: Trust box
  Statutory rule value not from a reviewed pack -> confirmed where it bites, heavy approval group: Guards
  Any statutory result made worse -> the Keep becomes a Confirm group: Guards
  Issue (separate, heavy, desktop only; not part of the run)   group: Outside the run
  Delegation grant (T3, B4 at the earliest; lifetime counts running time; every check must pass) group: Later (dashed)
EDGES
  Pipeline template chosen by target -> Approval 1 Keep : "plan card"
  Approval 1 Keep -> P0 Brief
  P0 Brief -> P1 Site
  P1 Site -> Approval 2 Confirm : "seal, then one screen for all inputs; workflow ends"
  Approval 2 Confirm -> P2-P3 Options : "advance(): all three decisions recorded"
  P2-P3 Options -> Approval 3 Keep : "option card with core scores" ; failure: every option fails -> the person is told; redirect
  Approval 3 Keep -> P4 Plans : "chosen branch only"
  P4 Plans -> Approval 4 Keep -> P5 3D raise with pre-size proposal
  P5 3D raise with pre-size proposal -> Approval 5 Keep
  P5 3D raise with pre-size proposal -> Approval 6 Confirm by the Structural engineer : "pre-size proposal"
  Approval 5 Keep, Approval 6 Confirm by the Structural engineer -> P6 Detailed architecture to LOD 300 : "advance(): both recorded"
  P6 Detailed architecture to LOD 300 -> Approval 7 Keep -> P8, P10 Working drawings and BOQ as drafts
  P8, P10 Working drawings and BOQ as drafts -> Approval 8 Keep -> Summary card
  every approval -> Approvals component : "signed record over the sealed object's hash"
  advance(run_id) -> every stage : "explicit AND over prerequisites; tested for every combination"
  Statutory rule value not from a reviewed pack -> Approval 2 Confirm : "never bulk-confirmed there" (red)
  Any statutory result made worse -> every Keep : "becomes a Confirm" (red)
  Summary card -> Issue : "a separate act by a person" (dashed)
  Delegation grant -> Approval 4 Keep, Approval 5 Keep, Approval 7 Keep, Approval 8 Keep : "may replace these Keeps, only when every check passed" (dashed)
```

### 20.9 Sanction drift after approval

1. The project is marked sanctioned at a revision. The `Sanctioned` edge records the figures the sanction rests on: built-up area per floor, FAR, coverage, height, setbacks, parking count, use, number of units, staircase count and widths.
2. After every change on main, the core computes `DriftsFrom` for those figures.
3. Any difference beyond the pack's tolerance shows a "differs from sanction" marker on the element and in the check strip.
4. If the drift crosses a threshold the pack marks as needing a revised sanction, the core raises a decision for a person. It is human-only.
5. An agent may draft the revised set; it cannot issue it.

### 20.10 Restore, with an epoch bump

1. **A failover of the managed database** (go-live). The standby takes over. The server's next statement fails; it reconnects, drops its in-memory sessions and reloads each project from the log. Because every insert asserts its predecessor, a stale session cannot write. Acknowledged commands are on the standby, so nothing is re-submitted.
2. **A restore from backup** (data loss or corruption). The operator follows the restore runbook (section 21.4).
3. The runbook restores the database to a point in time.
4. **It replays the erasure list**, so erased text does not come back.
5. **It bumps every project's epoch, as an explicit logged step.**
6. Browsers receive "epoch changed". Each re-submits, by `client_id`, every acknowledged command it still holds that the server no longer has, then its pending queue. A browser holds every acknowledged command the watermark had not passed, so nothing it still holds is lost.
7. Anything not recovered is listed to the office.

Changed from the Opus edition (F-023, F-022): the epoch was bumped by automatic detection that is not shown to work on the managed database, and browsers held only 10 minutes of commands.

### 20.11 An erasure request

1. A person (for example the building's client) asks to be erased. For project data the request goes to the office, which is the fiduciary; Arcazar acts as its processor. The office owner opens the request; a workflow starts with one target (proposal: 30 days).
2. The system finds every text value that holds the person's data, through the text side table's usage index, and any upload that does.
3. Every version of each such text is deleted. Agent transcripts that held it are removed. The request is written to the **erasure list**, in its own storage outside the backups: ids, not the erased text.
4. Projects open unchanged; the fields show "[erased]". An issued file already handed over is outside the system and is not changed.
5. Backups expire at 35 days. If a restore happens before then, the erasure list is replayed before the system serves users.
6. A record of the erasure is produced for the office.

Changed from the Opus edition (F-051): erasure no longer destroys a per-person key and rotates a key-encryption key, which erased nothing from backups.

## 21. Deployment and operations

This section is sized for what exists: one owner who does not write code, AI coding agents that build, no users yet, and everything running on one machine. All of it is a proposal unless labelled. Costs are estimates, not quotes (U-41).

Changed from the Opus edition (F-029, F-030, F-031): the Opus edition designed a cloud service with about fifteen kinds of running program, five or six self-hosted monitoring systems, an on-call rota of four engineers and nine runbooks. None of that can be staffed. This section keeps the local form, one small go-live form, and a list of measured triggers for everything else.

### 21.1 Local now, cloud at go-live

**D-061 stands:** everything is built and tested locally; cloud parts are switched on one by one, only at a phased go-live. **D-037 stands:** when that happens, the cloud is Google Cloud, Mumbai.

| Stage | What runs | Where | Monthly cost (estimate) |
| --- | --- | --- | --- |
| **Local** (now) | The web application, the Python server with `core.authority` and the approvals component inside it, PostgreSQL 18, a file folder | The owner's machine | Nothing beyond AI vendor use in development |
| **GL-1: a share link** (only if the owner approves, O-12) | Server-rendered read-only share pages | One Cloud Run service | Small; inside D-061's ₹2,000 budget alert |
| **GL-small: first paying offices** (B1 go-live; about 20 offices, 200 projects, 8 editors a project) | The table below | Google Cloud, Mumbai | About ₹25,000 (estimate, U-41) |
| **GL-scale** | Written only when a trigger of 21.8 is met | — | ₹0.85 to 3 lakh (estimate, U-41) |

The hosting target is at most ₹300 per architect per month (proposal). At GL-small with few seats that target is not met; it is a target for scale, and the document says so here rather than hiding it.

**The one mapping table** (F-021). Each abstract part of the architecture, and what D-037 chose for it.

| Part | Local (now) | GL-small on Google Cloud, Mumbai | D-037 |
| --- | --- | --- | --- |
| Stateless API (CT-6): sign-in flows, uploads, exports, share pages | In the one server process | Cloud Run | Item 1, as written |
| Project sessions (CT-5): the server instance that hosts `core.authority` and holds open projects in memory | In the one server process | **One always-on instance** (a Compute Engine machine, or Cloud Run fixed at exactly one instance that is never scaled to zero) | **A refinement of item 1, named here.** An in-memory single writer cannot sit behind a service that starts and stops copies freely |
| Approvals component (CT-7) | A module with its own key file | Its own Cloud Run service, on its own origin | An addition |
| Sandboxed parser (CT-8), export worker (CT-9) | Short-lived child processes | Cloud Run jobs with no network and no credentials | An addition |
| Database (CT-10) | PostgreSQL 18, local (D-067) | Cloud SQL for PostgreSQL 18, high availability, daily backups, point-in-time restore. DBOS in its own database on the same instance | Item 2. D-037's smallest machine has no uptime promise and D-037 itself says it is replaced before real users |
| Files (CT-11) | A folder | A Cloud Storage bucket, earlier versions kept 30 days. Backups in a second bucket with **Bucket Lock** | Item 2; Bucket Lock is an addition |
| Signing key for approvals | A file | **Cloud KMS**, sign-only | An addition |
| Other secrets | Outside the repository | Secret Manager | Item 2, as written |
| Sign-in | Local accounts | Identity Platform, email and password; passkeys held by the approvals component | Item 2. Accounts sit in Google's global service, not only in India (D-037 says so; U-42) |
| Background jobs | `server.jobs` | DBOS, once it is in place; `server.jobs` and D-037's scheduled job worker are then retired | **Item 3 changes when DBOS lands**, by decision record |
| Telemetry | OpenTelemetry to a local file | Google Cloud's managed logging, metrics and tracing | An addition |

No other cloud is designed. Changed from the Opus edition (F-021): the Opus edition used provider-neutral names (S3, Object Lock, "PostgreSQL 17") in places and Google names in others.

**Approvals and phones at go-live** (F-049, F-162). The approvals component is served from its own origin at GL-small. The kill switch and the pause of a run can be used from a phone; the phone limits of section 19.2 apply to everything else.

**What this diagram claims:** the same parts run in one process on one machine now and as a small set of managed services in Mumbai at go-live, with exactly one writer for each open project in both.

```
DIAGRAM: deployment
Layout: two panels side by side. Left: "Local (now)" on the owner's machine. Right: "GL-small (B1 go-live), Google Cloud, Mumbai". A strip underneath lists what is deferred, each with its trigger (section 21.8).
NODES
  Browser (web application, core worker, render worker, sync worker) group: Both panels
  One server process: server.app + core.authority + server.approvals (own key file) + agents.runtime group: Local
  Child processes: sandboxed parser, export worker           group: Local
  PostgreSQL 18 (application database; DBOS database)        group: Local
  File folder (content-addressed)                            group: Local
  Nightly backup to a second disk                            group: Local
  OpenTelemetry to a local file                              group: Local
  Cloud Run: stateless API                                   group: GL-small
  One always-on instance: project sessions with core.authority and agents.runtime group: GL-small
  Cloud Run: approvals component (own origin)                group: GL-small
  Cloud KMS: approvals signing key (sign-only)               group: GL-small
  Cloud Run jobs: sandboxed parser, export worker (no network, no credentials) group: GL-small
  Cloud SQL PostgreSQL 18, high availability, point-in-time restore group: GL-small
  Cloud Storage bucket (versions kept 30 days)               group: GL-small
  Backup bucket with Bucket Lock (expires at 35 days)        group: GL-small
  Erasure list (own storage, outside the backups)            group: GL-small
  Secret Manager                                             group: GL-small
  Identity Platform (sign-in)                                group: GL-small
  Managed logging, metrics and tracing                       group: GL-small
  Model vendors                                              group: External
  Deferred: separate authority service; second region; self-hosted telemetry; tool server; vector search; live co-editing engine group: Deferred strip
EDGES
  Browser -> One server process : "HTTP (and the sync link from B0.14)" ; failure: offline queue
  One server process -> PostgreSQL 18 (application database; DBOS database) : "one transaction per command" ; failure: retry-later
  One server process -> File folder (content-addressed) : "file first, then the reference"
  One server process -> Child processes: sandboxed parser, export worker : "typed data only"
  PostgreSQL 18 (application database; DBOS database) -> Nightly backup to a second disk : "encrypted, with a replay check"
  Browser -> Cloud Run: stateless API : "sign-in flows, uploads, exports, share pages"
  Browser -> One always-on instance : "commands and change feed" ; failure: instance down -> offline queue; restart reloads projects from the log
  Browser -> Cloud Run: approvals component (own origin) : "approval cards and decisions"
  Browser -> Identity Platform (sign-in) : "sign in"
  Cloud Run: approvals component (own origin) -> Cloud KMS: approvals signing key (sign-only) : "sign" ; failure: approvals wait; nothing applies
  One always-on instance -> Cloud SQL PostgreSQL 18 : "one transaction per command; predecessor asserted" ; failure: failover -> sessions dropped and reloaded
  Cloud Run: stateless API -> Cloud SQL PostgreSQL 18 : "tenant-scoped reads and writes"
  Cloud Run: stateless API -> Cloud Storage bucket (versions kept 30 days) : "uploads and exports by content hash"
  Cloud Run: stateless API -> Cloud Run jobs: sandboxed parser, export worker : "one file in, typed data out"
  Cloud SQL PostgreSQL 18 -> Backup bucket with Bucket Lock : "daily backups; point-in-time restore"
  Erasure list -> Cloud SQL PostgreSQL 18 : "replayed after any restore"
  One always-on instance -> Model vendors : "through server.gateway only"
  All GL-small services -> Managed logging, metrics and tracing : "OpenTelemetry"
  All GL-small services -> Secret Manager : "secrets at start-up"
```

### 21.2 Service level

**No service level is promised at first go-live** (O-11). Support is business hours, India time, best effort. The terms say so.

A figure of 99.5% a month is offered later, **only with a second responder**. One person cannot honour a paging promise, and the owner cannot repair code.

What is measured from the start, without a promise: availability of sign-in and of command acknowledgement; the performance budgets of section 1.3; the count of result mismatches (QA-10).

Removed from the Opus edition (F-031): the table of service-level objectives with error budgets and a release freeze tied to them. A freeze rule needs a team to freeze.

### 21.3 Observability

- **Now:** OpenTelemetry traces, metrics and logs from the server and the core, written locally. Logs hold no content: ids, sizes, timings, outcomes.
- **At go-live:** the same signals sent to Google Cloud's managed logging, metrics and tracing. A handful of alerts: the service is down; a backup failed; the leak canary failed; the platform spend valve is close; the settings check failed.
- **Agent runs** are viewed through our own run viewer over the journal: each stage, each model call, each tool call, cost and outcome, with a replay of a run's tool results (section 8.8).

Removed from the Opus edition (F-030): self-hosted Prometheus, Grafana, Loki, Tempo and a collector fleet, and a self-hosted agent-tracing product as the first form. A self-hosted stack is a trigger item (21.8).

### 21.4 Who operates the service, and three runbooks

**The fact to design around:** the owner is an architect and does not write code. An incident at two in the morning cannot wait for a coding session.

**The operating model** (F-031; raised to the owner, O-11, widening OD-10).

1. Before the first outside user, **a named person or firm who can operate the service in business hours** exists. This is a go-live gate (section 21.9). Who it is, is the owner's decision.
2. The service is built so that the safe action in any incident is one the owner can take alone: **the kill switch**.
3. Coding agents may investigate and propose a repair; a release is a person's act (H-11). One cell of plan 08 disagrees: until the owner decides, a person approves every release of application code, small repairs included (H-11); the self-audit finds the fault, prepares the repair and reports it (DT-11) (O-21; section 8.4).

**Three runbooks**, each written to be followed by someone who does not code, each rehearsed once before go-live.

| Runbook | When | Steps, in outline |
| --- | --- | --- |
| **Restore** | Data lost or corrupt | Turn on the kill switch. Restore the database to a point in time. **Replay the erasure list.** **Bump the epoch, as a logged step.** Check a sample of projects against their fingerprints. Turn the service on. Tell each office what, if anything, was not recovered |
| **Leak or compromise** | A secret exposed; a cross-office read; an intrusion | Turn on the kill switch if data is at risk. Rotate the exposed credential and every credential near it. Preserve the logs. Find what was read, from the content-free logs. **Notify affected people without delay**, and the Data Protection Board, with a detailed report within 72 hours (from summaries; a lawyer confirms). **CERT-In:** if the 2022 Directions still stand, report the incident within six hours and keep logs for 180 days in India (unverified, U-10; a lawyer confirms) |
| **Kill switch** | Runaway cost, a bad release, an attack, or doubt | One control, **usable from a phone**, with three levels: stop all agent runs; make the service read-only; take the service offline with a notice page. Each level states what it stops and how to undo it. Agent runs stopped this way are sealed and restart from their last approved gate |

Changed from the Opus edition (F-031, F-059, F-097): nine runbooks and a rota become three runbooks and one named operator; the CERT-In line is added; "page the operator" as the answer to a failed run is replaced by "restart from the last approved gate", which the person can do.

**Support access** (F-040; a go-live gate). Support staff see a project only with the office's consent, given per case and for a set time; every such access is logged and shown to the office.

**Leaving** (F-040; a go-live gate). An office that leaves can export each whole project in open formats: IFC, DXF, PDF, the schedules, and the issued files.

**Tax, payment and insurance** (F-065). Before charging: GST registration and invoicing, a payment provider, and errors-and-omissions insurance (professional-indemnity cover, with cyber cover) are arranged. These are business tasks for the owner and an accountant, listed so they are not forgotten; section 17 holds the pricing.

### 21.5 Releases and migrations

- **A release is made when a work package is accepted**, not on a calendar. Removed from the Opus edition (F-177): the weekly release train and the merge queue; D-016 and D-066 stand (one specification and one log per work package; one branch and one pull request per module; `just merge` is the only way to merge).
- **Formats roll out in two steps:** readers first, writers one release later, so a release can always be rolled back to the one before (section 6.7).
- **Database migrations** run under an advisory lock, in expand, migrate, contract order.
- **Agent runs across an update:** every build pins its `application_version`; on start-up, runs in flight under another version are cancelled, their branches sealed, and each is marked "interrupted by an update: restart from the last gate" (section 20.4).
- **Engine releases** declare which results change; an undeclared change fails FF-11. "Results changed" is shown per project at its next open.
- **Feature switches** are few and each has an owner and a removal date.

### 21.6 Quotas and caps

Caps are on by default (ADR-063; section 17). All figures are proposals; the platform valve's number is the owner's (O-7).

| Cap | Figure | Behaviour at the cap |
| --- | --- | --- |
| Per run | ₹150; ₹500 with a Confirm | The run **pauses** with a card. It is never killed |
| Per project per day | ₹500 | New runs wait; the person is told |
| Per office per month, while free | ₹3,000 | New runs wait; the office owner is told |
| Platform valve | Set by the owner (O-7) | Agent runs stop platform-wide; editing continues |
| Parallel tasks per run | 4 by default, 8 at most | One queue partitioned by run (section 8.3) |
| Changes per proposal | 2,000; "large" above 200 | The proposal is split |
| Turns per task | About 30 | The task returns "failed" |
| Upload size and count | Set per file kind | Refused with a clear message |
| Commands per token and project | A rate limit | "Retry later" |

Removed from the Opus edition (F-086): atomic budget reservation tables and a kill at the cap as the first form. A check before each model call, and a pause, are enough for one run at a time.

### 21.7 What can fail, and what happens

A lighter failure table than the Opus edition's: the rows about leases, node assignment and fencing are gone with those parts (F-019).

| # | Failure | Effect | How it is noticed | What happens |
| --- | --- | --- | --- | --- |
| 1 | The server process stops | Editing continues offline; nothing acknowledged is lost | Browsers show "offline" | Restart; each project reloads from the log; pending commands are sent |
| 2 | A second writer appears for one project (a stale session, a deploy overlap) | None on the log | The predecessor assertion fails | The losing session is dropped and reloads. Proven by the two-writer test |
| 3 | The database fails over | A short pause | Statements fail | Reconnect; sessions reload; no re-submission needed |
| 4 | The database is restored from backup | Commands after the restore point are missing on the server | The operator ran the restore runbook | Erasure list replayed; epoch bumped; browsers re-submit what they hold (20.10) |
| 5 | A snapshot is corrupt | A slower open | Hash check on open | The previous snapshot with a longer replay; fault recorded |
| 6 | A change set is corrupt | The project cannot replay past it | Fingerprint check | Read-only; a quarantine record with two approvals (6.3) |
| 7 | The browser and the server compute different results | One browser shows a wrong figure briefly | Fingerprint mismatch on acknowledgement | The browser reloads that part from the server; counted (QA-10) |
| 8 | A file write succeeds and the database commit fails | An orphan file | — | Harmless; collected after 30 days |
| 9 | A file parser is attacked by a crafted upload | Confined to the sandbox | The parser process fails or times out | The upload is refused; the server is unaffected |
| 10 | The model vendor is down or slow | Agent runs wait | Gateway errors | The step retries in the workflow; then the run pauses with a card. Editing is unaffected |
| 11 | An agent run crashes between gates | The run pauses | DBOS recovery | Recovered on restart; a model call may repeat once; after 3 attempts the person is told |
| 12 | An update arrives during a run | The run is interrupted | Start-up listing | Cancelled, sealed, "restart from the last gate" (20.4) |
| 13 | The signing key is unavailable | Approvals wait | Signing fails | Nothing applies; cards remain; no fallback signer |
| 14 | Spend runs away | Cost | Cap checks; the valve alert | Runs pause; the valve stops agent runs; the kill switch |
| 15 | A secret is pushed to the repository | Exposure | Push protection (once on); `gitleaks` | Rotate; the leak runbook |
| 16 | A repository setting is turned off | The guard is gone silently | The daily settings check (FF-08) | The check fails; the owner is told |

**What this diagram claims:** every failure in the table ends in one of four safe outcomes: reload from the log, re-submit from the browser, pause and tell the person, or the kill switch.

```
DIAGRAM: failure and recovery paths
Layout: failures on the left, detection in the middle, the four safe outcomes on the right. Rows are numbered as in the table of section 21.7.
NODES
  1 Server process stops                             group: Failures
  2 Second writer for one project                    group: Failures
  3 Database failover                                group: Failures
  4 Database restored from backup                    group: Failures
  5 Corrupt snapshot                                 group: Failures
  6 Corrupt change set                               group: Failures
  7 Browser and server results differ                group: Failures
  9 Crafted upload attacks a parser                  group: Failures
  10 Model vendor down or slow                       group: Failures
  11 Agent run crashes between gates                 group: Failures
  12 Update arrives during a run                     group: Failures
  13 Signing key unavailable                         group: Failures
  14 Spend runs away                                 group: Failures
  15 Secret pushed to the repository                 group: Failures
  16 Repository setting turned off                   group: Failures
  Predecessor assertion on insert                    group: Detection
  Hash and fingerprint checks                        group: Detection
  Sandbox limits (no network, time, memory)          group: Detection
  DBOS recovery and start-up listing                 group: Detection
  Cap checks and the platform valve                  group: Detection
  Push protection, gitleaks, daily settings check (FF-08) group: Detection
  Restore runbook (replay erasure list; bump epoch)  group: Detection
  Outcome A: reload the project from the log         group: Safe outcomes
  Outcome B: browsers re-submit retained commands    group: Safe outcomes
  Outcome C: pause, seal, tell the person; restart from the last approved gate group: Safe outcomes
  Outcome D: kill switch (stop agents / read-only / offline), usable from a phone group: Safe outcomes
  Leak or compromise runbook (rotate; notify without delay; CERT-In line) group: Safe outcomes
EDGES
  1 Server process stops -> Outcome A : "restart" ; failure: restart fails -> Outcome D and the operator
  2 Second writer for one project -> Predecessor assertion on insert -> Outcome A : "losing session dropped"
  3 Database failover -> Outcome A : "reconnect"
  4 Database restored from backup -> Restore runbook -> Outcome B : "epoch changed"
  5 Corrupt snapshot -> Hash and fingerprint checks -> Outcome A : "previous snapshot, longer replay"
  6 Corrupt change set -> Hash and fingerprint checks -> Outcome C : "read-only; quarantine record needs two approvals"
  7 Browser and server results differ -> Hash and fingerprint checks -> Outcome A : "browser reloads that part; counted (QA-10)"
  9 Crafted upload attacks a parser -> Sandbox limits -> Outcome C : "upload refused"
  10 Model vendor down or slow -> Outcome C : "retry in the workflow, then pause with a card"
  11 Agent run crashes between gates -> DBOS recovery and start-up listing -> Outcome C : "recovered; after 3 attempts the person is told"
  12 Update arrives during a run -> DBOS recovery and start-up listing -> Outcome C : "interrupted by an update: restart from the last gate"
  13 Signing key unavailable -> Outcome C : "approvals wait; nothing applies"
  14 Spend runs away -> Cap checks and the platform valve -> Outcome C ; Cap checks and the platform valve -> Outcome D : "valve reached"
  15 Secret pushed to the repository -> Push protection, gitleaks, daily settings check (FF-08) -> Leak or compromise runbook
  16 Repository setting turned off -> Push protection, gitleaks, daily settings check (FF-08) -> Outcome C : "the owner is told"
```

### 21.8 Triggers for each deferred part

Each deferred part has one measured trigger. Until the trigger is met, the part is not built and not designed further. All triggers are proposals.

| Deferred part | First form in its place | Trigger |
| --- | --- | --- |
| `core.authority` as a separate Rust service | A Rust library inside the Python server, GIL released | Command acknowledgement p95 above 150 ms under the QA-06b load test, or one node cannot hold the open projects (O-3) |
| Leases and fencing tokens | The log key with the three conditions | More than one writer node per project is deployed and a test shows the key is not enough |
| A second always-on instance, with project placement | One instance | The first instance's memory or processor is the measured limit under real load |
| A second region; cross-region file replication | Mumbai only; the backup bucket | A customer contract requires it, or the recovery targets set at go-live (OD-8) cannot be met without it |
| Self-hosted telemetry stack | Managed logging, metrics and tracing | The managed bill exceeds the cost of operating our own, with an operator in place |
| Incremental framework (salsa) | Hand-written memo tables from B0.14 | QA-01 fails at 50,000 elements with memo tables |
| Log partitioning and tiering | One table, `project_id` first in every key | A size alarm on the log tables |
| Loading a project in parts | Whole project in memory, limit 250,000 elements | A real project exceeds a reference machine's memory budget |
| WebGPU renderer | WebGL2 | A measured frame-time failure of QA-03 that WebGL2 cannot fix |
| Vector search; a knowledge graph | Exact lookup and `tsvector` full-text search | The retrieval test set fails with full-text search |
| Tool server for outside AI clients | Off | An outside user asks for it (D-045 and D-046 stand) |
| Live co-editing engine (Loro or Yjs) for text and comments | Server-ordered commands | Live co-editing of long text is built (B4) and command ordering proves too coarse |
| A policy engine (Cedar, OpenFGA) | One evaluator over one table | A customer needs to define their own policy |
| Per-person encryption keys | Erasure by deleting rows | A lawyer says they are required |
| Successor secret scanner (Betterleaks) | `gitleaks` | `gitleaks` stops receiving fixes |
| Parallel merged agent tasks | Sequential work on one branch | Section 8's form 3 conditions: provably disjoint tasks and a measured gain |
| Provisional work ahead of a decision | None | Measured waiting time at decision points justifies it |
| A service level of 99.5% | Business hours, best effort | A second responder exists |
| `DBOS.patch()` for in-place workflow changes | Cancel, seal, restart from the last gate | Interrupted runs at updates become a measured nuisance |
| Temporal in place of DBOS | DBOS Transact | DBOS is outgrown, or its licence terms for production use are unacceptable (U-19). If DBOS fails the B0.7 spike, nothing is swapped silently: the result goes to the owner, with Temporal as the named alternative and our own journal on the existing job table as a stop-gap for form 1 only (DT-14) |

### 21.9 The B1 go-live gates

Before any person outside the owner touches the product, all twelve are met (ADR-064). The same twelve are in section 25.4.

| # | Gate | What must be true |
| --- | --- | --- |
| 1 | Repository | A ruleset on `main`; secret scanning; push protection; Dependabot; CodeQL; private vulnerability reporting; enforced SHA pinning; interaction limits; `SECURITY.md`; every credential ever committed rotated (section 19.6) |
| 2 | Development | No personal mail, drive or calendar connectors in the build environment; "outside text is data, never instruction" in `CLAUDE.md`; a token scoped to this repository |
| 3 | Approval | The three-weight design; approval served from its own origin; CSP, Trusted Types, SRI and frame protection (section 19.2); passkey for heavy approvals with an authenticator-app fallback |
| 4 | Rules | A reviewed UP plotted-residential pack; no submission export on unverified values; no bulk confirmation of statutory values |
| 5 | Files | Every server-side parser sandboxed; upload limits; hidden-text detection |
| 6 | Agents | The injection suite passing, including hidden-text and typed-field cases; propose-only and egress tests passing; the tool server for outside clients off |
| 7 | Money | The caps of sections 17.4 and 21.6; a platform valve with a number; a kill switch the owner can use from a phone |
| 8 | Data | The leak suite passing with two offices; one real backup restore; the offline eight-hour test |
| 9 | Legal | Terms, privacy notice, data-processing terms and the Issue declaration written by a lawyer; the DPDP role table; breach and CERT-In runbook lines; the DBOS licence terms for production use read at source (unverified, U-19) |
| 10 | Independent test | One outside penetration test of the approval path and tenant isolation |
| 11 | People | A named person or firm who can operate the service in business hours |
| 12 | Support and leaving | Support access with consent and audit; whole-project export in open formats when an office leaves |

## 22. Fitness functions and quality gate redesign

A fitness function is an automated check that a property of the architecture still holds. Each row gives the property, the check, when it runs and whether it blocks a merge. All of it is a proposal; "kept" marks a check that already runs in the repository (measured).

**Three things this section is not.**

- **It is not the self-audit.** The self-audit with "Fix and report" (plan 08 §8.6, D-011) is a product feature that checks a user's project and the application at run time. It stands and is built in work package B0.9 (section 8.4). Until the owner decides, a person approves every release of application code, small repairs included (H-11); the self-audit finds the fault, prepares the repair and reports it (DT-11) (O-21). Fitness functions check the code at build time. The Opus edition let the second replace the first. Changed from the Opus edition (F-173).
- **It is not a new process.** D-016 and D-066 stand: one specification and one log per work package; one branch and one pull request per module; `just check` and `just merge` as they are. The checks below are added to those commands.
- **It does not weaken any existing check.** Where a check is reworded, the new form is at least as strict about the property that matters.

**"Bites" tests.** A bites test plants a fault that a check must catch, so a check that has quietly stopped working is found. Changed from the Opus edition (F-043): the Opus edition ran a bites test weekly for all 37 checks. Now a bites test runs **only for the checks that guard data and money** (marked "Now" in the last column); the rest get theirs at go-live.

| # | Property | Check | When | Blocks | Bites test |
| --- | --- | --- | --- | --- | --- |
| FF-01 | Calculation only in the core (INV-01, a guideline with a partial check) | Import rules: TypeScript and Python modules outside the adapters do not import geometry or numeric libraries. This catches the common case, not every formula | Every pull request | Yes | Go-live |
| FF-02 | Core layering (INV-21) | The allowed dependency graph between core modules; no cycles | Every pull request | Yes | Go-live |
| FF-03 | Python layering (INV-21) | Routes → services → ports → adapters | Every pull request | Yes | Go-live |
| FF-04 | Library wrapping (INV-12) | Third-party imports only in adapter modules (kept) | Every pull request | Yes | Go-live |
| FF-05 | Licences (INV-13) | No GPL or AGPL; MPL isolated and unmodified; LGPL server-side only (`just licences`, kept) | Every pull request | Yes | Go-live |
| FF-06 | Advisories | No known critical advisory unaccepted beyond 48 hours, no high beyond 7 days | Daily, and every pull request | Yes, after the window | Go-live |
| FF-07 | Secrets (INV-14) | No secret in a change or in history (`gitleaks`, kept; push protection once on) | Every commit; full history weekly | Yes | **Now** |
| FF-08 | **The repository's settings** (section 19.6) | **Reads the settings daily and fails if one is off:** the ruleset on `main`, secret scanning, push protection, Dependabot, code scanning, private vulnerability reporting, enforced pinning of actions, interaction limits, fork-run approval. Also: `SECURITY.md` and `LICENSE` present; no real project files outside the synthetic fixtures | **Daily**, and every pull request | Yes | **Now** |
| FF-09 | Determinism (INV-04) | State fingerprints equal, native and WebAssembly, on the replay corpus. **Nightly also on ARM native and in Firefox.** When merged parallel tasks exist: result independent of finishing order, and valid | Every core pull request; nightly | Yes | **Now** |
| FF-10 | Replay stability (INV-05) | The corpus of old projects opens to its stored state fingerprints, including with a tightened catalogue | Every core or catalogue pull request | Yes | **Now** |
| FF-11 | Result drift declared | Results recomputed with the new engine: the changed result fingerprints equal the declared list | Release | Yes | **Now** |
| FF-12 | Snapshot bound (INV-18) | No snapshot exceeds **1.2 ×** the canonical model encoding; no undo data in a snapshot; fingerprint update cost grows with what changed, not with model size | Every core pull request | Yes | **Now** |
| FF-13 | Schema versioning | A changed command schema has a version bump and an upgrade fixture | Every pull request | Yes | **Now** |
| FF-14 | Append-only log (INV-03) | UPDATE and DELETE on log tables fail | Every server pull request | Yes | **Now** |
| FF-15 | Forced row-level security (INV-07, INV-08) | Every tenant table has row-level security enabled and forced, with separate read and write policies; no role can bypass it; the operations role reads only its named metadata columns | Every migration pull request | Yes | **Now** |
| FF-16 | Isolation | The leak test with two near-identical offices, over routes, tools, retrieval, caches, file paths, the DBOS database and the sync link. The operations role is inside the test | Every server pull request; nightly in full | Yes | **Now** |
| FF-17 | Idempotency and crash safety | Stop the process at each authority and workflow step: no duplicate command; a model call repeats at most once per crash; the same key with different parameters is rejected. **The two-writer test:** neither a duplicate nor a gap, including a writer paused between reading the head and inserting | Nightly; release | Yes, at release | **Now** |
| FF-18 | Agent boundaries (INV-09, INV-10, INV-27, INV-28, INV-28b) | Every human-only action is refused for agent tokens; out-of-scope and main-branch writes by agents refused; approvals only through the approvals component; a sealed proposal is re-checked at apply and refused on a statutory difference; **a wrong-role signature is refused**; **a delegated apply with any failed check is refused**; the orchestrator cannot sign; a scripted heavy approval is refused; egress tests | Every agent, authority or approvals pull request | Yes | **Now** |
| FF-18b | No coordinate tools (INV-09b) | A lint fails any agent tool whose schema has a coordinate-typed field | Every agent pull request | Yes | Go-live |
| FF-19 | Workflows end at gates (INV-16); **runs survive an update** | Restart at each gate; the follow-on workflow starts from the decision row; no workflow waits on a person. **Extended:** start a new build while a run is in flight; the run is cancelled, its branch sealed, and it is marked "interrupted by an update: restart from the last gate" | Nightly | Yes, at release | **Now** |
| FF-20 | Numbers by reference (INV-11, a guideline with a partial check) | Numeric cells in the interface show only a result reference; agent output schemas have no numeric result fields | Every pull request | Yes | Go-live |
| FF-21 | Tolerances and float discipline (INV-20) | No small float literal outside the one tolerance module in `core.geometry`. **The lint list also names float methods whose results differ between targets, and `usize` inside anything hashed** | Every core pull request | Yes | Go-live |
| FF-22 | *Withdrawn.* | The mutation-score gate is not adopted (F-177). The number is not reused | — | — | — |
| FF-23 | Performance | The budgets of section 1.3 on the reference machines RM-0, RM-1 and RM-2 (`just e2e-timing`, kept) | Nightly; release | At release | Go-live |
| FF-24 | WebAssembly size | The compressed file stays under budget (`just size`, kept) | Every core pull request | Yes | Go-live |
| FF-25 | Accessibility | No WCAG 2.2 AA violation found by the automated checker; every drag has an alternative; colour is never the only signal. Automated checks find only part of what matters; a manual review against IS 17802 is a go-live task (section 18) | Every web pull request | Yes | Go-live |
| FF-26 | Vector exports | No raster in plan, section or elevation; the layer list matches the pack's standard; **the issued file's hash matches the export record**; a re-export uses the pinned text versions | Every drawings pull request | Yes | Go-live |
| FF-27 | Rule packs | The pack lint (types, overlaps, adoption status) and the worked examples; assurance A3 has tests; every rule cites a clause number and an archived source hash. **No verbatim BIS clause text in any public file.** The national code is cited as section 9 states it | Pack publish; every pull request | Yes | **Now** |
| FF-28 | Agent quality | The evaluation tiers of section 8.7: replay on every change; the task set at pass^3 and the safety set at release; injection and egress suites; cost regression | Per section 8.7 | Yes | Go-live |
| FF-29 | Restore (INV-19) | **One real restore before go-live**, following the restore runbook: restore, replay the erasure list, bump the epoch, browsers re-submit; a sample of projects replays to its fingerprints; a sample of file hashes. Then on a schedule set at go-live | Before go-live; then scheduled | Alerts | **Now** (locally, against the nightly backup) |
| FF-30 | Migration lock | Migrations run under an advisory lock | Migration pull request | Yes | Go-live |
| FF-31 | Module register | The module register matches the build graph (`just modules`, `just register`, kept); every module has a plan-14 id and a contract card | Every pull request | Yes | Go-live |
| FF-32 | Forbidden source | No Forma-derived code (`just forbidden`, kept) | Every pull request | Yes | Go-live |
| FF-33 | Skipped tests | No new skipped test without a decision record (`just skipped`, kept) | Every pull request | Yes | Go-live |
| FF-34 | Notices (INV-15) | The generated third-party notices match the lockfiles (kept) | Every pull request | Yes | Go-live |
| FF-35 | No free text in the log (INV-23) | Every free-text field holds only a `TextRef`; a scan of commands, change sets and snapshots in the fixtures for names, phone numbers and emails | Every core or server pull request | Yes | **Now** |
| FF-36 | Workflow steps hold references only (INV-24) | **By construction:** step return types are id types, checked by the type checker, with a custom serialiser that refuses anything else (and a test that pickled data is refused) | Every agent pull request | Yes | **Now** |
| FF-37 | No hard locks on people (INV-25) | A person's edit inside a running task's scope succeeds and marks the task stale | Every agent or authority pull request | Yes | Go-live |

**Changes to the table, by finding.**

- Changed from the Opus edition (F-046): FF-08 checked that scans were "on" by assertion. It now reads the repository's real settings daily.
- Changed from the Opus edition (F-026): FF-09 and FF-21 cover more targets and more float pitfalls. QA-10 is reworded to match: state fingerprints must agree; a result mismatch is a counted event with a budget (section 1.3). The server's result is the official one.
- Changed from the Opus edition (F-037): FF-12 said 4 × where INV-18 said 1.2 ×. Both now say 1.2 ×.
- Changed from the Opus edition (F-019): the lease and fencing fault test is removed with the leases. The two-writer test in FF-17 takes its place.
- Changed from the Opus edition (F-075, F-066, F-067): FF-18 gains the wrong-role and failed-check cases; FF-18b is new.
- Changed from the Opus edition (F-071): FF-19 gains the update case.
- Removed from the Opus edition (F-177): FF-22, the mutation-score gate; and the monthly DORA metrics, the merge queue and the second decision-record system of the Opus process proposals. One decision log is kept.
- Changed from the Opus edition (F-036): FF-26 no longer tests "byte-identical re-export with the archived engine". It tests that the issued file is the record.
- Changed from the Opus edition (F-053, DT-03): FF-27 no longer requires a quotation in each rule, and no longer encodes a claim about which national code is superseded.
- Changed from the Opus edition (F-029, F-023): FF-29 no longer needs a second region or a multi-region key. It tests the restore runbook as written.
- Changed from the Opus edition (F-050): FF-35 covers all free text, not a few tagged fields.
- Changed from the Opus edition (F-072): FF-36 was a nightly scan for text longer than 256 bytes. Typed returns make the fault impossible to write, which is stronger.
- Removed from the Opus edition (F-027): the production canary every 5 minutes from FF-16 as a first-form item; it returns as one alert at go-live (section 21.3).

**Quality gates by risk tier.** One heavy path for every change wastes the owner's attention; a light path for a risky change loses data. The tier is written in the work package's specification.

| Tier | Examples | Required now (local) | Added at go-live |
| --- | --- | --- | --- |
| Low | Documents, wording, test-only changes, styling | FF-04 to FF-08, FF-31 to FF-34 | FF-01 to FF-03, FF-20, FF-25 |
| Medium | A feature inside one module | Low, plus the module's tests and the quick tests of the modules that depend on it (`just test-module`, D-076) | An independent review by a subagent |
| High | The model core, the log, migrations, security, agent permissions, the rules engine, approvals, money | Medium, plus FF-09 to FF-19, FF-35 and FF-36 as relevant; a decision record; an independent review | FF-29, FF-30; the outside penetration test for the approval path and tenant isolation |

Two rules of the workflow are kept beside the tiers (F-177; section 25): **at most two work packages wait for the owner's try-out**, and each package has **a short try-out script the owner can follow**. A check that passes is not the same as a package the owner has used.

## 23. ADR list

An ADR is an architecture decision record: one decision, why it was taken, and the check that shows it is followed. The form is short, as in the Opus edition. Every ADR here is **a proposal until the owner approves**. "Confirmation" names the check. No check named here has run yet unless the text says so; "designed" is not "proven".

Each ADR carries its final verdict from this review (register section 3.1). The verdict words are:

- **Keep**: sound as written, or with small additions.
- **Keep, defer**: sound; built only at a stated trigger or phase.
- **Change**: the decision or its text changes.
- **Drop**: removed.
- **Raise to owner with default**: the owner decides; work proceeds on the stated default.

ADR-001 to ADR-046 keep their Opus numbers so the two editions can be compared. ADR-047 to ADR-066 are new decisions of this review. Module names are plan 14's dotted ids (section 5). Findings of the two earlier reviews are written RA-nn and RB-nn (Appendix A). Findings of this review are F-nnn (Appendix B).

### 23.1 Verdict summary, ADR-001 to ADR-046

| ADR | Subject | Verdict | Findings |
| --- | --- | --- | --- |
| 001 | Repository public by design | Change | F-046, F-047, F-053, F-054 |
| 002 | Server-authoritative single writer per project | Keep | F-019 |
| 003 | CRDTs only for rich text and presence | Keep, defer | F-043 |
| 004 | Log stores commands and change sets | Keep | F-171 |
| 005 | Undo is a validated command | Keep | F-171 |
| 006 | Pin catalogue and packs per project | Keep | F-138 |
| 007 | Server-derived read and write sets | Keep, defer | F-069 |
| 008 | Project authority in Rust | Raise to owner with default | F-018 |
| 009 | PostgreSQL as the system of record | Change | F-021 |
| 010 | Row-level security forced, no bypass role | Keep | F-027 |
| 011 | Content-addressed write-once storage through an outbox | Keep, defer | F-172 |
| 012 | Personal data out of the log | Change | F-050, F-051 |
| 013 | DBOS for durable workflows; workflows end at human gates | Keep | F-071, F-072 |
| 014 | Orchestrator and workflow engine | Change | F-079, F-081 |
| 015 | Pydantic AI behind a model adapter | Keep | F-079 |
| 016 | Tool registry; tool server for outside clients | Change | F-067, F-008 |
| 017 | Autonomy tiers, risk classes, human-only list | Change | F-098, F-088 |
| 018 | Merge by re-execution | Keep, defer | F-069, F-070 |
| 019 | Memory in PostgreSQL | Keep, defer | F-090 |
| 020 | Embedding model by evaluation | Keep, defer | F-090 |
| 021 | Policy evaluation | Change | F-035 |
| 022 | Rule-pack format 2 with a rule language | Raise to owner with default | F-131, F-133 |
| 023 | Four severities; only the impossible refuses | Keep | F-135, F-139 |
| 024 | LOD ladder | Change | F-122, F-142 |
| 025 | Renderer port; WebGL2 first | Keep | F-160, F-159 |
| 026 | Core worker is the browser's single source of truth | Keep | F-159 |
| 027 | Layout solver as server-side proposer | Raise to owner with default | — |
| 028 | The `model` crate | Change | F-171 |
| 029 | Risk-tiered workflow and decision-rights matrix | Keep | F-177 |
| 030 | One ADR per file | Drop | F-177 |
| 031 | Delegation grants | Keep, defer | F-098, F-066, F-089 |
| 032 | The approvals component is the only signer | Keep, defer | F-048, F-049, F-063 |
| 033 | Epoch on sequences; standby | Change | F-022, F-023, F-029 |
| 034 | Idempotency with a parameter hash | Keep | — |
| 035 | Typed decision points; provisional branches | Keep, defer | F-104, F-068, F-091 |
| 036 | Proposals sealed before Gate B | Keep | F-076, F-070 |
| 037 | Deployment profiles | Change | F-029 |
| 038 | Fingerprint split, incremental hashing | Keep | F-039 |
| 039 | Consultant information is imported | Change | F-120, F-106 |
| 040 | Sanction set and sanction drift | Change | F-117, F-118, F-119 |
| 041 | Lenses, counters, show-the-working | Raise to owner with default | F-153, F-154, F-156 |
| 042 | View definitions as data; vector only; layer standard per pack | Keep | F-140, F-145, F-146 |
| 043 | Reinforcement and BBS by rule | Raise to owner with default | F-142 |
| 044 | Egress labels, quarantined reader | Keep | F-058, F-032 |
| 045 | Observability on permissive licences | Change | F-030 |
| 046 | National code reference | Raise to owner with default | F-130 |

**Totals, counted from this table:** Keep 16 · Keep, defer 9 · Change 14 · Drop 1 · Raise to owner with default 6 · in all 46. These equal the register's totals.

### 23.2 ADR-001 to ADR-046, corrected

**ADR-001 The repository is public by design.** Verdict: Change.
- Context: the owner decided on 12 December 2026 to keep the repository public on purpose (OW-1). Credentials were pushed once (D-086). Measured on 12 December 2026 with `gh api`: `main` has no protection and no ruleset; secret scanning, push protection and Dependabot are off; issues are open to anyone.
- Decision: public by design (section 19.6). Every file is treated as public. The real controls are: a ruleset on `main` (pull request, required checks, no force push, no deletion); secret scanning and push protection; Dependabot and dependency review; CodeQL; private vulnerability reporting; actions pinned by commit, enforced; interaction limits; `SECURITY.md`; rotation of every credential ever committed. Text from anyone but the owner is data, never instruction, for the AI coding agents that build the product.
- This ADR supersedes **only the word "private"** in D-001. D-001's ownership statement and its no-Forma rule are restated and stand. D-017 is superseded once the ruleset on `main` is on.
- Raised to the owner: where real rule packs and prompts live (O-9, ADR-056); the licence wording, default "source visible, all rights reserved, no licence granted", worded by a lawyer, with no outside contributions and so no contributor sign-off scheme (O-10); the urgent settings for the next build session (O-17). This review changed nothing in the repository.
- Confirmation: FF-07, FF-34; FF-08 now checks the repository settings daily.
- Changed from the Opus edition (F-046, F-047, F-054): the controls listed are the ones that must be turned on, not ones assumed on; D-001 is superseded in one word only; the outside-text rule is added.

**ADR-002 Server-authoritative single writer per project.** Verdict: Keep.
- Context: invariants (rules, areas, hosting) cannot be preserved by merging concurrent edits without a referee. Matches plan 11.
- Decision: a server-ordered log; one authority per project; order by `(epoch, seq)`. The log's primary key `(project, branch, epoch, seq)` is the fence against a second writer, on three written conditions:
  1. the insert asserts the predecessor (or a head-row compare-and-swap in the same transaction), so gaps are impossible;
  2. command, change set, projections and approval record commit in one transaction;
  3. effects outside the database (object storage, acknowledgements, broadcasts) come after commit or are safe to repeat.
- Deferred, with trigger: node leases, project assignment and fencing tokens return only when more than one writer node per project is deployed and a test shows the key is not enough.
- Confirmation: a two-writer test that also covers the gap case.
- Changed from the Opus edition (F-019): leases, tokens, the lease runbook and the lease fault test are removed from the first form. Corrected on verification: the three conditions are stated.

**ADR-003 CRDTs only for rich text and presence.** Verdict: Keep, defer.
- Decision: a merge-without-referee data type (CRDT) is allowed for text fields and presence only, behind a port; never in `core.model`. Property-level last-writer-wins only for declared independent properties.
- Deferred, with trigger: no Loro or Yjs is added until a text-collaboration feature is specified. Their licences are read on the day they enter `docs/libraries.md` (U-32).
- Confirmation: module-graph test (no CRDT library in `core.model`).
- Changed from the Opus edition (F-043): nothing is built now.

**ADR-004 The command log stores commands and change sets; replay uses change sets.** Verdict: Keep.
- Context: audit finding r4 W2. Projects open by facts; commands are re-run only in drift tests.
- Decision: as stated. Built in the model-core rebuild (B0.14, ADR-028).
- Confirmation: FF-10, FF-11.

**ADR-005 Undo is a validated command.** Verdict: Keep.
- Per-actor, per-branch stacks of change-set ids (cap 500), written in the same transaction as the command, and kept outside snapshots with a bound.
- Undo produces an inverse command that is validated like any other.
- Group undo is all or nothing, with dependants listed.
- Built in B0.14.
- Confirmation: FF-12; undo-redo property test.

**ADR-006 Pin catalogue and packs per project; the current engine computes, with result-change notices.** Verdict: Keep.
- The current engine computes. Opening is gated by the state fingerprint.
- Result changes are declared (FF-11) and shown. "Results changed" is computed when a project is next opened, not for every project before every release (F-027).
- Statutory exports are held until the change is acknowledged.
- The issued file, kept by hash, is the record. Re-export with the archived engine is a convenience; the engine is archived as a WebAssembly build as well (F-036).
- Upgrades to the catalogue and packs are approved commands (H-03).
- Addition: a plot allotted or auctioned under older rules stays governed by them. Plot facts (allotment date, allotment conditions, layout approval status) select the governing base, so an older pack can be live input for a new project (F-138).
- Confirmation: FF-10, FF-11; H-action test; an old-plot fixture.
- Changed from the Opus edition (F-138): plots governed by older rules added.

**ADR-007 Server-derived read and write sets, with base-version checks and rebase.** Verdict: Keep, defer.
- The authority derives the sets from the command and the model (RA-05). Clients keep the original base when rebasing. Rollback is causal.
- Deferred, with trigger: read sets are needed only when merged parallel tasks exist, which is B2 at the earliest and only on a measured gain (ADR-018). Base-version checks for a person's own offline edits stay in the first form.
- Confirmation: tampered-set fuzz test; offline conflict tests.
- Changed from the Opus edition (F-069): the read-set machinery waits for merge.

**ADR-008 The project authority is a Rust library hosted in the Python server.** Verdict: Raise to owner with default (O-3).
- Context: audit finding r4 W5 (core calls block the server's event loop); single writer; native core. The Opus edition answered this with a separate Rust service, which reverses D-003 and the rule "Python runs the server and calls the core" with no decision record.
- Default the work proceeds on: ordering, the version check, validation and merge go into `core.authority`, a pure Rust library with no I/O. The Python server hosts it through PyO3 0.30.1 with the GIL released around core calls (the function name for this version is unverified, U-13). One in-memory session and one lock per open project. One always-on instance; this does not fit a platform that scales instances up and down, so project sessions run on one always-on machine and the stateless API may scale separately. Core calls come off the event loop in B0.13. **D-003 stands.**
- Trigger for a separate Rust service: command acknowledgement p95 above 150 ms under the load test, or one node cannot hold the open projects. Recorded in the load-test report.
- Consequences: no second server language at runtime. `core.authority` needs a contract card (ADR-061).
- Confirmation: the latency measurement; a lint that no core call runs on the asyncio loop.
- Changed from the Opus edition (F-018): a library, not a service. Corrected on verification: one always-on instance.

**ADR-009 PostgreSQL 18 as the system of record.** Verdict: Change.
- Context: the built system is PostgreSQL 18 (D-067). D-037 chose Google Cloud in Mumbai. The Opus edition named neither.
- Decision: PostgreSQL 18. One instance. DBOS keeps its tables in its own database on that instance. Full-text search uses the built-in `tsvector`. ParadeDB `pg_search` is forbidden (AGPL). One table in section 21 maps each abstract part to its Google Cloud service, setting and limit. A second cluster is written only when a measurement asks.
- Confirmation: dependency review; FF-05.
- Changed from the Opus edition (F-021): "PostgreSQL 17, two clusters" removed; D-037 and D-067 stand.

**ADR-010 Row-level security forced with per-transaction context; no bypass role.** Verdict: Keep.
- Decision: as stated; the forced setting is among the cheap fixes of B0.13.
- Addition: one named operations role sees metadata columns only, for the few jobs that must look across projects. Every use is logged and the role is included in the leak test (F-027).
- Confirmation: FF-15, FF-16.

**ADR-011 Content-addressed, write-once object storage; blob-first for user content; outbox for derived files.** Verdict: Keep, defer.
- Now: fix the storage ordering fault (B0.13); user content is stored before the command that refers to it.
- Deferred, with trigger: the outbox is built when exports exist (B1).
- Confirmation: crash-between-commit-and-upload test; an overwrite attempt fails.

**ADR-012 Personal data and free text out of the log.** Verdict: Change.
- Context: the Opus edition moved tagged personal fields out of the log and gave each person a key. Free text (project names, room names, comments, issue text, programme rows) still wrote personal data into an append-only log. Rotating a key erases nothing from backups.
- Decision:
  - every free-text value is stored out of line. The log holds a `TextRef`; the text lives in a versioned side table per project; the fingerprint covers the id and version. `PiiRef` is a special case of it;
  - erasure deletes every version of that text and the personal rows;
  - an erasure list is kept outside the backups, with its own storage, access rule and retention, and is replayed after any restore;
  - backups expire at 35 days;
  - exports pin the text version they used, so an old drawing re-exported later carries the text it was issued with;
  - two roles under the DPDP Act are stated: account data (Arcazar as fiduciary); project personal data (the office as fiduciary, Arcazar as processor).
- Deferred, with trigger: a key per person and the key-unwrap path return only if a lawyer says they are required (O-15).
- Built with the log format in B0.14.
- Confirmation: erasure test (text gone in every version, geometry replays, a restored backup is erased again by the list); re-export test.
- Changed from the Opus edition (F-050, F-051): `TextRef` replaces the tag check of INV-23; per-person keys dropped. Corrected on verification: versions and pinning; the erasure list has its own storage and access rule.

**ADR-013 DBOS Transact for durable workflows; workflows end at human gates.** Verdict: Keep.
- Context: the owner chose DBOS (DT-02). It is MIT-licensed. Its Conductor service and Enterprise Extensions are proprietary and are not relied on.
- Decision:
  - workflows end at human gates; a decision starts a new workflow (INV-16);
  - steps and workflow inputs carry ids only (INV-24), enforced by typed returns;
  - `application_version` is pinned explicitly. On an update: list pending workflows of other versions, cancel them, seal their branches, and mark each run "interrupted by an update: restart from the last gate". `DBOS.patch()` comes later;
  - one server process with a stable executor ID, so it recovers its own pending workflows on restart; this is automatic and free (vendor documentation);
  - the custom JSON serialiser is set in the DBOS configuration from the first line, with a test that a pickle payload is refused (U-12);
  - `max_recovery_attempts=3`; our own clean-up job; every event read is authorised workflow → run → project;
  - the leased job queue in `server.jobs` is retired when DBOS lands.
- Before go-live: the DBOS licence terms for production use are read at source (U-19). DBOS on the owner's Windows machine is unverified until the B0.7 spike (U-20).
- Upgrade path: Temporal, through Pydantic AI's Temporal integration.
- Confirmation: FF-19 extended for updates; the B0.7 one-week spike report.
- Changed from the Opus edition (F-071, F-072): version pinning, executor ID, serialiser, clean-up and the licence check added; the 256-byte scan of FF-36 is replaced by typed returns; the "two-week trial" is a one-week spike. Corrected on verification: own-executor recovery is automatic.

**ADR-014 The agent loop is Pydantic AI's DBOS integration; our code is gates, policy, budget and journal.** Verdict: Change.
- Context: the Opus edition planned a hand-built model-and-tool loop, kept a second engine as a named fallback, and proposed a two-way trial. The owner chose DBOS (DT-02).
- Decision: `agent.run()` with `DBOSDurability` inside our own `@DBOS.workflow`. Tools are `@DBOS.step` functions that call the core through our interface. Our own code is the gates, policy, budget, journal and stage workflows. The deprecated `DBOSAgent` is not used. No LangChain. The line estimate is removed; size is measured after the first stage.
- Upgrade path: Temporal (ADR-013). There is no other fallback engine.
- Confirmation: no `langchain` or `langgraph` in any lockfile; the B0.7 spike measures crash recovery, update behaviour, cost per run and line count.
- Removed from the Opus edition (F-081): LangGraph as fallback and the two-way trial.
- Changed from the Opus edition (F-079): the official integration replaces the hand-built loop.

**ADR-015 Pydantic AI behind a model adapter.** Verdict: Keep.
- Decision: Pydantic AI (MIT) is the model-and-tool loop. The version is pinned. Vendor SDK retries are set to 0; rate-limit waits are durable sleeps outside the attempt count and the budget. Provider limits live in the adapter.
- Confirmation: vendor SDK imports only in the adapter (FF-04).

**ADR-016 One tool registry with a separate agent tool layer; the tool server for outside AI clients is off.** Verdict: Change.
- Decision: commands stay in one registry. Agents do not get one tool per command. They get the agent tool layer of ADR-050. Writes are propose-only. Egress labels stay (ADR-044).
- Deferred, with trigger: the tool server for outside AI clients (`agents.tool_server`, an MCP facade) exposes that same layer and stays off until an outside user asks. An open tool server is expected in this market, not an advantage (F-008); the difference is that the tools return figures computed by the core.
- Confirmation: FF-18; the lint of ADR-050.
- Changed from the Opus edition (F-067, F-008): the agent tool layer is added; the facade is deferred.

**ADR-017 Autonomy tiers, risk classes and the human-only list.** Verdict: Change.
- Decision: the four tiers are kept whole and phased (section 8.1).
  - T0 Suggest and T1 Propose-and-wait from B0. T1 is the default for every agent in every mode. One two-state control per run; no slider.
  - T2 from B2 at the earliest: an office allow-list of command classes with no dependants (room tags, dimension tidy, view creation), added one at a time with a Confirm, reset to Propose at each sign-in.
  - T3, full automation on request inside a signed grant, from B4 at the earliest (ADR-031).
  - The lowest risk class (RC-1) is that allow-list of command types, not a place in the model. Elements applied under a person's approval are protected like person-authored ones.
  - The human-only list H-01 to H-22 is kept.
- A table maps D-005 (Free, Guided, Autopilot) and plan 08 §8.3's three levels to T0–T3, each change named. Raised to the owner (O-14).
- Confirmation: FF-18 human-only refusal test; allow-list classification tests.
- Changed from the Opus edition (F-098, F-088): tiers phased with entry conditions; the mode table carries no tier; RC-1 redefined.

**ADR-018 Merge by re-execution, in a deterministic order, with project-wide re-checks.** Verdict: Keep, defer.
- Decision, when merge exists: tasks are re-executed with full validation in an order given by a deterministic key (stage order, level index, scope hash), never by model-written task ids. All contributing tasks are shown on an aggregate breach. No half-merged proposal is verified.
- First form: sequential work on one proposal branch. Parallel work from B1 only for option branches that are never merged and for read-only work. Per-level, per-sheet and per-member computation is one core batch command.
- Trigger: B2 at the earliest, only for tasks proven disjoint by server-derived read sets (ADR-007) and with a measured gain. Told to the owner for information (O-6).
- Confirmation: FF-09 shuffle and validity tests; FAR-tipping fixture.
- Changed from the Opus edition (F-069, F-070): no longer the default path; order key corrected.

**ADR-019 Memory in PostgreSQL, office-fenced, with trust labels.** Verdict: Keep, defer.
- First form: exact clause lookup, PostgreSQL full-text search over project documents, and the run record. Plan 08's three memory scopes stand. Every item carries two labels, `trust` and `origin_safe` (F-058). The office fence is kept. No extraction call per run.
- Trigger for embeddings and a knowledge graph: a retrieval test set shows full-text failing. A fourth scope is a named change when proposed.
- Confirmation: FF-15, FF-16; the retrieval test set.
- Changed from the Opus edition (F-090): full-text first; four scopes not adopted.

**ADR-020 Embedding model chosen by evaluation behind a port; one table per model.** Verdict: Keep, defer.
- Follows ADR-019; nothing is built until its trigger.
- Confirmation: evaluation report attached; switch test.

**ADR-021 One policy evaluator over one table.** Verdict: Change.
- Decision: one evaluator reads one role × action × resource-class table. Every command passes it.
- Deferred, with trigger: an outside policy engine is considered only when customer-defined policy is required.
- Confirmation: policy tests; every command passes the evaluator.
- Removed from the Opus edition (F-035): Cedar and OpenFGA, in every phase.

**ADR-022 Two rule layers: the any-city rule sheet, and format-2 packs with a rule language as the verified layer.** Verdict: Raise to owner with default (O-2).
- Context: plan 04 gives a rule sheet that works in any city on day one. The Opus edition replaced it with signed packs in a new rule language, with no record, and dropped community sheets, reuse and D-008's ten UP cities and Delhi. Separately, a test on the UP bye-law text showed that ordinary rules need more than a sheet, and that the Opus language could express 8 of 21 parts of two ordinary UP rules (the full test was not re-run on verification, U-08).
- Default the work proceeds on (section 9):
  - layer 1, the rule sheet, restored: values with source, adoption status, assurance and freshness; community sheets; reuse of confirmed sheets; its four statuses mapped to origin × assurance; D-008's cities stand;
  - layer 2, format-2 packs, for jurisdictions Arcazar has reviewed, with the eleven language additions of section 9.2;
  - acceptance test before any pack is built: the two worked UP rules (setbacks for plotted residential; FAR with purchasable FAR);
  - the B0.6 specification is amended by decision record before it starts.
- Changes named: plan 04:39 and plan 11.4 rule 7 (one expression engine).
- Confirmation: FF-27; the two worked rules.
- Changed from the Opus edition (F-133, F-131): the sheet is restored; the language is extended.

**ADR-023 Severity: impossible, statutory, professional, info. Rules advise; only the impossible refuses; severity follows the adoption chain.** Verdict: Keep.
- Decision: as stated. A rule's severity comes from whether a law adopts its source, not from the name of the document.
- Addition: a rule may return `pass_with_conditions`, with a typed list of obligations (a fee with its formula result, an approval body, a certificate). The export gate treats an unmet obligation as open, not as a failure (F-135).
- Recorded by name: a statutory breach blocks Issue until acknowledged. This changes plan 02 §2.5 ("one thing is controlled") and part of D-100. With gate modes restored (ADR-052) it applies at Issue as a statutory acknowledgement (F-139).
- Confirmation: export gate test (INV-22); a lint refuses a statutory-source rule without adoption status.

**ADR-024 LOD: what is authored, pre-sized, imported and derived.** Verdict: Change.
- Decision (section 7.1):
  - architecture is authored to LOD 300;
  - a structural pre-size is **LOD 200**, "pre-sized, engineer-accepted for sanction", never "300";
  - consultant information is imported (ADR-039);
  - LOD 350 means derived penetrations and sleeves only;
  - LOD 400 is reached only as the "BBS draft for checking", from the engineer's detailed bar data (ADR-043); fabricator models are checked only if supplied;
  - the software reports "information completeness" against Arcazar's own checklists per deliverable (concept, preliminary, sanction, tender, construction, as built). LOD is the label a named person assigns at a gate.
- Confirmation: `core.lod` tests; a completeness checklist present per project.
- Changed from the Opus edition (F-122, F-142): "300 (pre-sized)", the curtain-wall 350 claim and "LOD is never a manual label" are removed.

**ADR-025 Renderer port: WebGL2 first; WebGPU at a measured need.** Verdict: Keep.
- Addition: on start, test for a hardware WebGL2 context. If there is none, show a plain page that says so with the steps to take (F-160; current browser behaviour unverified, U-36). A floor reference machine RM-0 is added, to be confirmed by measuring five office machines in the field study (F-159).
- Confirmation: QA-22 once WebGPU exists; three.js imports only in the backends (FF-04); a no-GPU start test.

**ADR-026 The core worker is the browser's single source of truth; the screens subscribe to queries.** Verdict: Keep.
- Context: audit findings r4 W6 and W16.
- Addition: the edit budget is split per hop (pointer to worker, worker to core, core to renderer), with a pointer-to-pixel measure (F-159).
- Confirmation: a lint bans model state in stores; Playwright timing per hop.

**ADR-027 The layout solver proposes on the server; the core judges.** Verdict: Raise to owner with default (O-13).
- Decision: OR-Tools CP-SAT (Apache-2.0) behind `core.layout`'s solver interface, run through `server.jobs`. A bounded exception to D-003, correctly raised as one.
- Default: approve after the solver trial.
- Confirmation: a test that no solver output reaches the model without the core's check.

**ADR-028 Rebuild the model core once and first.** Verdict: Change.
- Context: measured, 61% of the Rust core is marked "rewrite"; the repository holds about 37,000 to 40,000 production lines in ten crates with 865 tests. The Opus edition rewrote the model crate late, after the authority, agents and rules had been built on it.
- Decision: keep the repository and its checks. In B0.14, build new model and core-API crates beside the old ones, port the tests, delete the old crates, regenerate fixtures. Split crates only where the rebuild needs a boundary. There is no 29-crate programme. Rules and agents are then built on the new core.
- Confirmation: every ported test passes native and WebAssembly; an old-format project is refused with a clear message; the owner sees no change on screen.
- Changed from the Opus edition (F-171): order reversed; the "under 3,000 lines after the split" target is removed.

**ADR-029 Risk-tiered workflow and decision-rights matrix.** Verdict: Keep.
- Decision: as section 9.6. The matrix's levels are written "level 0 to 3", never "tier". Adopted with it: at most two packages waiting for the owner's try-out; an owner try-out script per package; delegated acceptance named and counted as "in review"; one decision log; the dated owner-input list first in the status file.
- Not adopted (F-177): monthly delivery metrics with nothing deployed, a mutation-score gate, a merge queue for one writer.
- These are changes to repository process documents for a build session; the owner approves the matrix (O-20).
- Confirmation: the pull-request template requires a risk level.

**ADR-030 One ADR per file.** Verdict: Drop.
- Removed from the Opus edition (F-177): a second decision-record system beside the repository's decision log adds to the problem it meant to solve. There is one decision log. When the owner approves an ADR of this list, it becomes a D-nnn entry there.

**ADR-031 Delegation grants.** Verdict: Keep, defer.
- Decision, when built: a person signs a grant with scope, limits and lifetime. The authority checks the grant itself, from its own records. Fixed, non-editable conditions: every check passes (ADR-051); refusals are read from the branch log; money is an orchestrator control, not an authority condition; lifetime counts running time or renews at each decision the same person signs.
- Arrives: B4 at the earliest, on the T3 entry conditions of section 8.1, including measured T1 and T2 results the owner has seen.
- Confirmation: FF-18 grant tests.
- Changed from the Opus edition (F-098, F-066, F-089): not in the early phases; conditions corrected.

**ADR-032 The approvals component is the only signer; the authority verifies and cannot sign.** Verdict: Keep, defer.
- Kept from day one: the authority verifies a signature it cannot produce. Signing is a small component (`server.approvals`) with its own key file. The component itself renders what is being approved, from the sealed object.
- Heavy approvals only (Issue, statutory override, grants, confirmation of a statutory rule value) carry a passkey assertion whose challenge is the hash of the sealed object, verified against the component's own credential store. The component owns passkey registration and recovery. An authenticator-app code is the fallback, recorded as weaker. This proves presence, not understanding: the authenticator does not show what is signed (U-18).
- Deferred to go-live with offices: its own process, its own origin and a KMS key.
- Confirmation: FF-18 "orchestrator cannot sign"; wrong-role and failed-check cases; key policy audit at go-live.
- Changed from the Opus edition (F-048, F-049, F-063): "a session younger than 15 minutes" is removed; the component displays the proposal; the separate service is deferred.

**ADR-033 Epoch on sequences; durable watermark; managed standby at go-live.** Verdict: Change.
- Decision:
  - the epoch field stays in the log format. It is bumped only by the restore runbook, as an explicit logged step. Whether a managed failover changes the database timeline is unverified (U-17) and the design does not depend on it;
  - the server sends a durable watermark. A client discards an acknowledged command only when the watermark has passed it; the queue is capped by size, with a warning before anything is discarded;
  - the standby is the managed high-availability instance at go-live.
- Confirmation: one test: restore, bump, clients re-submit.
- Removed from the Opus edition (F-022, F-023, F-029): the 10-minute client timer, automatic epoch detection, and a synchronous standby as first-form design.

**ADR-034 Idempotency with a parameter hash.** Verdict: Keep.
- Decision: store `params_hash` with the key; a mismatch is rejected. An agent's client id comes from workflow ID, run step and tool-call ID. Belongs in the log format (B0.14).
- Confirmation: same-key-different-parameters test.

**ADR-035 Typed decision points in pipeline runs.** Verdict: Keep, defer.
- Decision: decision points (DP-BRIEF, DP-BOUNDARY, DP-RULES, DP-OPTION, DP-PRESIZE) are typed data. Each is owned by exactly one stage (ADR-049). The pipeline arrives at B1 as a code template with a tested `advance()`.
- Deferred, with trigger: provisional work at decision points returns only on a measured wait that users object to; then decisions cancel provisional children and provisional spend is shown on the card.
- Confirmation: `advance()` tests for every combination of target, declared gates and decision order.
- Changed from the Opus edition (F-104, F-068, F-091): no model-written plan; provisional branches deferred.

**ADR-036 Proposals sealed before the person looks; apply re-executes and refuses on a statutory difference.** Verdict: Keep.
- Extension: every gate that leads to an apply or a keep approves the hash of a sealed branch (F-076). "Keep selected" appears only when the subset is rebuilt as a new proposal, verified, sealed and shown first; until then the card offers Keep, Review later and Discard (F-070). The approval record holds what was displayed and opened.
- Confirmation: FF-18 seal tests.

**ADR-037 Deployment: local only now; one small go-live profile; scale at a trigger.** Verdict: Change.
- Decision: only the local profile is designed now (D-061 stands). At first go-live, GL-small: one high-availability PostgreSQL 18 instance, one always-on application machine, a stateless API, one bucket, one key, managed telemetry; about ₹25,000 a month (estimate, not measured, U-41). The scale profile is written when a measurement asks.
- Kept now because they are cheap: the epoch, parameter hash and fingerprint fields.
- Confirmation: the invariant tests pass locally and on GL-small.
- Changed from the Opus edition (F-029): two full profiles replaced.

**ADR-038 Fingerprint split (state and result) and incremental hashing.** Verdict: Keep.
- Decision: as stated. Every check that says "same hash" names which fingerprint it means.
- Alternative noted, not adopted (F-039): a simpler order-independent sum would also work; the tree form is kept because it lets a client find which segment differs, which the reload path uses.
- Confirmation: FF-10, FF-11, FF-12.

**ADR-039 Consultant information is imported, not re-designed.** Verdict: Change.
- Decision: no format is named primary. Three paths (section 13):
  1. referenced sheets: consultants' PDF and DWG sheets enter the drawing register and the issued set with revision tracking (B2);
  2. underlay and confirm: a person confirms sizes from an underlay into the accepted structure (B3, subject to the DWG route, ADR-057);
  3. IFC import as read-only reference models (B3).
- The order of paths 2 and 3 is set by the field study (U-21). Imported models stay read-only: a clash on them becomes an assigned issue, not an automatic reroute (F-106). Structure pre-sizing stays a proposal an engineer accepts.
- Confirmation: import report tests; H-22 refusal tests.
- Changed from the Opus edition (F-120, F-106): "IFC at LOD 300 is the primary path" removed.

**ADR-040 The sanction set is gated on a sanction information checklist after P5; sanction drift is checked.** Verdict: Change.
- Context: the UP bye-law's content list for sanction drawings needs no LOD 300 architecture, and the Council of Architecture's statutory-drawing stage (stage 4) comes before working drawings (stage 5).
- Decision: a "sanction" level of information need is a checklist per element class (plan geometry, heights, openings, sanitary fittings, engineer-accepted frame and footing sizes, parking, fire layout where triggered). P7 follows P5 on that checklist. The B2a set covers buildings up to 15 m and four storeys that are not special buildings; taller and special buildings follow in B3. "Fire certificate required" is a rule result from the pack, not a height test. The concept drawing set is restored at design-track D3 with its gate. Plan 02's three stage gates (SG-1 to SG-3) stand. Sanction drift stays as designed.
- Confirmation: sanction checklist test; drift fixture.
- Changed from the Opus edition (F-117, F-118, F-119): no longer after LOD 300. Restored from plan 02 (F-117).

**ADR-041 Show-the-working, counters, and a lens as a saved view template.** Verdict: Raise to owner with default (O-8).
- Kept: show-the-working, with the clause and the pack version.
- Changed: a lens is a saved view template inside the view-definition model, on plan 07's layer model, which stays. Counters sit in the status bar; the screen never changes lens by itself.
- Default: the D-040 workspace, as built, is the current layout. One proposal goes to the field study (ADR-064). The owner decides after it, with D-040 as the baseline.
- Confirmation: the field-study record; FF-20.
- Changed from the Opus edition (F-153, F-154, F-156): the layout is not decided here; the stopwatch trial is replaced.

**ADR-042 View definitions as data; vector-only drawings; a layer standard per submission pack.** Verdict: Keep.
- Additions: drafted linework on views, a symbol library and legends, notes sheets and key plan, consultants' sheets in the register, the existing / proposed / demolished status, revision letter per sheet with issue per set and an issue register (F-145, F-146). The layer table is a placeholder until the portal spike; the DWG route comes from it (ADR-057).
- Confirmation: FF-26.

**ADR-043 The "BBS draft for checking against structural drawings".** Verdict: Raise to owner with default (O-5).
- Decision: kept as a late group, not dropped. It is the last package group of B5. The tool takes the engineer's design as input and does not design steel.
- Entry conditions: (1) the input is the engineer's detailed bar data (runs, curtailment, lap zones), entered or imported; (2) IS 13920 and the seismic zone are in the detailing pack (current editions unverified, U-29); (3) two contractors and two structural engineers have been consulted; (4) the owner confirms the market.
- The checker is a named engineer of the party that will use the schedule. The practice claims behind this are unverified (U-22).
- Confirmation: worked examples checked by such an engineer; H-21 tests.
- Changed from the Opus edition (F-142): "engineer signs the BBS" removed; inputs, standard and name corrected.

**ADR-044 Egress labels and the quarantined reader.** Verdict: Keep.
- Tightened: typed fields from untrusted sources are enums, numbers, ids, or short strings with a length cap and a strict character set; anything longer is an opaque reference shown to people only. The reader compares the text layer with the rendered page and flags hidden text. Retrieved untrusted text goes only to a task with no write tools and no egress (F-058). Parsers are sandboxed (ADR-059). Built with the first PDF intake (B1).
- Residual risk stated: propose-only and Gate B remain the real defence.
- Confirmation: FF-18 egress tests; the injection suite, including hidden-text and typed-field cases.

**ADR-045 Observability: instrument now, managed telemetry at go-live.** Verdict: Change.
- Decision: instrument with OpenTelemetry (Apache-2.0) now. At go-live, export to the cloud provider's managed logs, metrics and traces. Self-host nothing. Keep our own run viewer over the journal. The licence rule is unchanged.
- Trigger for a self-hosted stack: a measured need at scale.
- Confirmation: FF-05.
- Changed from the Opus edition (F-030): the self-hosted systems are removed.

**ADR-046 National code: NBCS 2026 is the reference; a rule with legal force cites the edition its adopting law cites.** Verdict: Raise to owner with default (O-1).
- Context: the owner asked for the 2026 code (OW-2). The document is "National Building Construction Standards 2026", NBCS 2026 (SP 7:2026), with lettered parts, voluntary by its own words. UP law still cites NBC 2016 by name. The high-rise line is 15 m in UP law (bye-laws §10.1.3, citing NBC 2016) and 24 m in NBCS 2026 Part F. Whether UP has adopted NBCS 2026 for any purpose since August 2026 is unverified (U-05).
- Default (DT-03): the real name everywhere. A pack cites the edition the adopting instrument cites; NBC 2016 stays the cited source for a UP rule until UP amends the reference. The NBCS 2026 value is shown beside it as guidance. Each citation carries `reference_kind` (static or ambulatory); an ambulatory reference to a withdrawn code raises a conflict for a person, with both values shown.
- Confirmation: FF-27 lint; a 20 m block fixture that keeps its high-rise result under the UP pack.
- Changed from the Opus edition (F-130): "NBC 2016 is superseded" and "re-source every citation" are removed.

### 23.3 New ADRs of this review, ADR-047 to ADR-066

Each is a proposal until the owner approves. None existed in the Opus edition.

**ADR-047 One roadmap, B0 to B6; each phase ends where a Council of Architecture fee stage ends, with an exit test.**
- Context: four documents planned the same work under four sets of phase names, with no rule for which wins; plan 12's exit tests were gone (F-168). The order served the architecture, not a user (F-169).
- Decision: one roadmap (section 25), with plan 12's phase names and its exit tests plus named additions. Each phase ends with a complete job an architect can use, tried hands-on by the owner. The second axis is LOD (section 7.6); this is plan 12.1's design track with that axis changed. Precedence: plan files and the decision log stand until a decision record changes them; the blueprint governs architecture; the graphs follow the blueprint.
- Named additions to plan 12: the split B2a / B2b; the completion set and the BBS draft group in B5.
- Confirmation: the status files carry this roadmap; each phase closes only on its exit test.
- Findings: F-168, F-169, F-123.

**ADR-048 The agent system is built in forms; form 1 first.**
- Context: eighteen graphs, sixteen profiles, grants and memory were specified before one agent run existed (F-080).
- Decision: form 1 (B0) is one agent, one task at a time, on one branch, supervised, at T0 and T1, with about 10 tools and one gate. Forms 2 to 6 arrive at B1 to B5, each on its entry condition (section 8.0). The owner's goals (LOD 350/400, full automation on request, parallel work) are phased, never deleted.
- Confirmation: the B0.7 spike; each later form's entry condition recorded in the status file before work starts.
- Findings: F-080, F-079.

**ADR-049 Stage workflows are deterministic code; the model is called only at marked points.**
- Context: the stage graphs could not run inside the orchestrator loop as drawn, and the master pipeline's routing was undefined in six places (F-103, F-104).
- Decision: each stage is workflow code. The model chooses parameters or explains, at marked points only. Acceptance checks, caps, budgets and model tier come from tables in code and run controls, never from the model. The pipeline is a code template chosen by target, driven by one function `advance(run_id)` with an explicit AND over prerequisites. Each decision point is owned by exactly one stage. Every stage ends in one shared tail: verify, seal, Gate B, apply, record. Every run can restart from its last approved gate.
- Confirmation: `advance()` state-table tests; a lint that no check or cap is read from model output.
- Findings: F-103, F-104, F-068, F-097.

**ADR-050 The agent tool layer takes no coordinates.**
- Context: tools that accept raw coordinates let the model author geometry; one tool per command gives a profile hundreds of tools (F-067).
- Decision: no agent tool accepts a free coordinate, polygon or shape-defining dimension. Tools take references and typed intent values in ranges. At most about 20 tools per profile, about 10 in form 1, with one generic paginated query tool.
- Confirmation: a lint fails any agent tool with a coordinate-typed field (INV-09b; FF-18b, section 22).
- Findings: F-067.

**ADR-051 Delegated apply requires every check to pass, evaluated by the authority.**
- Context: as drawn, a proposal that failed its checks could be sealed and applied with no person looking, unless a statutory result got worse (F-066, confirmed on verification).
- Decision: an apply without a person needs every verification and acceptance check to pass, evaluated by the authority itself. Any failure of any severity sends the proposal to a person. This is a fixed, non-editable condition of every allow-list and grant, and an entry condition for T2 and T3.
- Confirmation: FF-18 failed-check cases (INV-28b).
- Findings: F-066.

**ADR-052 Three approval weights: Keep, Confirm, Issue.**
- Context: about twenty signed decisions for one house at the default tier, each with a fresh sign-in, would train people to click through. Evidence by analogy only: 93% of permission prompts accepted (Anthropic Engineering, 25 March 2026; 97% in its August 2026 announcement), measured on coding permission prompts, not on statutory approvals.
- Decision (section 18 and section 19.2): Keep, a click with undo as a group; Confirm, for an input the checks rest on, with the value and its consequence restated; Issue, for anything that leaves the office, a declaration, desktop only. A passkey only for heavy approvals (ADR-032). Fewer gates: none for core fixes (ADR-062); Gate A skipped for a single small task inside the selection under ₹50 (proposal); inputs confirmed once at the start of a pipeline run. Target: a house to LOD 300 in at most 8 approvals, at most 3 of them Confirm. No "approve all". Cards expire after 7 days. Stage gates SG-1 to SG-3 have modes Off, Advisory (default) and Required; approvals of agent proposals are not switched off by gate mode.
- Restored from plan 02 (F-149): gate modes.
- Confirmation: an approval-count test on the reference house; FF-18.
- Findings: F-148, F-048, F-149.

**ADR-053 Decisions are bound to roles; roles arrive by phase.**
- Context: the signed payload held no role, so anyone on a project could accept "as the engineer" (F-075).
- Decision: each decision kind declares the project role it needs. The approvals component checks it at signing and writes the role into the signed payload. Roles: owner, editor and viewer with an export permission at B1 (if office accounts are approved, O-12, which changes D-006); Structural engineer and Licensed technical person, with registration recorded, at B2; the six-role table at B4.
- Confirmation: FF-18 "wrong-role signature refused".
- Findings: F-075.

**ADR-054 The regulatory family is the second level of the jurisdiction chain.**
- Context: UP has at least two regulatory families with different parent Acts; a single state rulebook would give Noida rules that do not apply there (F-116). Which authorities have adopted which instrument, and from when, is unverified (U-28).
- Decision: `IN → IN-UP:DA-2025 → authority` and `IN → IN-UP:IDA-2026 → authority`. A pack declares its parent Act. The site step asks which authority governs the plot and refuses to guess.
- Confirmation: a fixture where an industrial-authority plot refuses a development-authority pack.
- Findings: F-116.

**ADR-055 Rule values are confirmed from official sources, where they bite, never in bulk.**
- Context: the Opus edition is silent on how values are confirmed, so the risk was unguarded (F-132; corrected on verification).
- Decision: a value from any pack that is not a shipped, reviewed pack cannot feed a submission-set export until it is verified against a source on an allow-list of official domains, with the clause beside the value. Each value is confirmed in the working where it is used, with the person's plot filled in. Confirming a statutory value is a heavy approval. A reviewed UP plotted-residential pack ships first.
- Confirmation: export refusal test on an unverified value; no screen offers a bulk confirm of statutory values.
- Findings: F-132.

**ADR-056 Real rule packs and prompts live outside the public repository; no verbatim BIS text in it.**
- Context: two separate grounds. Ground 1: BIS text is under a statutory bar on reproduction (BIS Act 2016, section 11); gazetted bye-laws are likely a freer case (unverified, U-11). Ground 2: packs and prompts are the costly asset.
- Decision: ground 1 applies now: no verbatim BIS clause text (NBCS 2026, NBC 2016, IS codes) in the public repository; cite clause numbers. Ground 2 is raised to the owner (O-9) with this default: engine, format and synthetic example packs public; real jurisdiction packs with quotations and archived sources, and production prompts, in a private store loaded by hash. The repository stays public.
- Confirmation: a scan of the public repository for pack quotation fields; packs load by hash.
- Findings: F-053.

**ADR-057 A portal spike before any sanction-set work; the DWG route is decided at B2 entry.**
- Context: nobody has seen the development-authority portal's file rules (U-03). A UPSIDA Smart DCR scrutiny manual exists and, on a search extract only, points to a DWG prepared to the system's own layers (U-04). LibreDWG is GPL-3.0 and forbidden; `acadrust` is MPL-2.0 and a candidate only after its provenance is read.
- Decision: before B2a drawing work: obtain the drawing manual and sample files for the development-authority portal and one industrial authority; read the UPSIDA manual; have a licensed person upload one Arcazar-made file; record the result. The spike targets prepared DWG and chooses the route: an unmodified, isolated, server-side library; a paid converter; or conversion by the licensed person in their own CAD. Until it passes, the claim is "sanction drawings as vector PDF and DXF for the licensed person to finish and file". No document says "portal-ready".
- Confirmation: the recorded upload result.
- Findings: F-140, F-034.

**ADR-058 One issue pattern, with a declaration that lists what was not checked.**
- Context: approvals and issues were not bound to checked, sealed content; an export check ran after the revision was issued (F-105). Issuing had no designed dialog (F-144).
- Decision: for documents, quantities, the BBS draft and submission: checks → draft export and export check → seal → approve, with the hash on the card → final export, which must match the checked draft except stamps → archive. The Issue dialog names the person, their registration, the sheets, the pack and its assurance, the overrides, the low-assurance values and the not-checked list. Revision letter per sheet, issue per set, an issue register. Never "compliant", "approved" or a bare "pass": write "no breach found in N checks of pack X (assurance A2)". A lawyer writes the wording (O-15).
- Confirmation: an export-failure-before-issue test; the Issue record holds the not-checked list.
- Findings: F-105, F-144, F-146.

**ADR-059 Every parser of an uploaded file runs sandboxed.**
- Context: IFC, PDF, DXF, image and spreadsheet files were parsed on the server with no stated isolation (F-032).
- Decision: each parser of a user-supplied file runs in a separate short-lived process with no network, no credentials, a read-only file system, and memory and time limits, and returns typed data only. The Rust DXF reader is fuzzed. Applies from the first server-side import.
- Confirmation: a sandbox escape test set; fuzzing in the nightly run.
- Findings: F-032.

**ADR-060 Our own sweep-and-clip solid kernel; a mesh-boolean fallback behind the geometry port.**
- Context: the Opus edition put the C++ Manifold library into the fingerprinted core. The official library is C++. A permissively licensed pure-Rust port, `manifold-rust` (Apache-2.0, young, one maintainer), exists and is to be spiked.
- Decision: the primary kernel for LOD 300 in `core.solids` is our own: a 2D profile on the existing 2D libraries, sweep, plane clip, procedural stairs and roofs. A mesh-boolean fallback sits behind the same port for four cases: non-convex roofs, wall-to-roof trims, openings in curved or sloped walls, skewed junctions. `manifold-rust` is the candidate; its acceptance check is identical fingerprints native and WebAssembly (U-06); fallback meshes stay out of fingerprints until it passes. The C++ Manifold is not linked into the core. Truck is "watched".
- Changes named: plan 12 B3 and plan 14 `core.solids` ("a proven solid-modelling library").
- Confirmation: the spike report; cross-target fingerprint corpus.
- Findings: F-024. Corrected on verification.

**ADR-061 Plan 14's dotted ids are the only module names; a new module gets a contract card first.**
- Context: three naming schemes existed with no map (F-176).
- Decision: plan 14's ids, checked by `just modules`. The mapping table from every older name is in section 5. New ids `core.graph` and `core.authority` get contract cards before any work. One branch and one pull request per module: D-066 stands.
- Confirmation: `just modules`.
- Findings: F-176.

**ADR-062 Core fixes: a computable remedy is the person's own previewed command.**
- Context: moving a wall to a line the core already knows took two gates and a model call (F-151).
- Decision: where a failed check has a computable remedy (move to the setback line, widen a door to the minimum, raise a sill), the marker offers it as a previewed command of the person's own. No agent, no plan card, no gate, ordinary undo. The model is used only when the remedy is a design choice. The compliance checker does not propose (F-099).
- Confirmation: a core-fix fixture per remedy kind; no model call in its trace.
- Findings: F-151.

**ADR-063 One cost model, one exchange rate, caps on by default.**
- Context: two reviewers priced the same run differently at two rates; nothing is measured (F-166).
- Decision: one model at ₹93 to the US dollar (re-check against the RBI reference rate on the day). Every figure is an estimate, not measured. A "plot and brief to LOD 300" run: about ₹90 to ₹250 on the sequential design, about ₹1,100 to ₹2,500 on the parallel design. AI cost per architect per month at assumed typical use: about ₹1,300 to ₹1,900 sequential, about ₹8,400 parallel. Caps (proposal, O-7): ₹150 per run, raisable to ₹500 with a Confirm; ₹500 per project per day; ₹3,000 per office per month while free; a platform valve the owner sets as a number. Reaching a cap pauses with a card; it never kills. 4 parallel tasks by default, 8 at most until measured. No model call where the core can compute. The first built stage replaces every estimate with a measurement (U-14, U-16).
- Confirmation: cap tests; the measured cost of the first stage recorded.
- Findings: F-166.

**ADR-064 A field study with five practising architects; a gate list before anyone outside touches the product.**
- Context: no evidence from any user exists (F-167). There was no single list of what must be true before go-live (F-064).
- Decision: one field study, run now and at each phase end, with five practising architects from small UP offices (section 25). Its results close the unverified items it names. Before any person outside the owner uses the product, the twelve B1 go-live gates are met (listed in sections 21.9 and 25.4).
- Restored from plan 12.7 (F-167): the working architects.
- Confirmation: the study record; a signed-off gate list.
- Findings: F-167, F-064.

**ADR-065 A tender BOQ: derived-and-declared items, formwork, a steel allowance, rate build-up, and early area-rate estimates.**
- Context: a tender BOQ in India is more than a take-off of modelled architecture (F-141; parts rest on unverified practice claims, U-22, U-29).
- Decision (section 11): a "derived and declared" item type whose quantity is a formula over model results, marked "allowance", with its basis shown; the core still computes. Formwork taken off from concrete faces. Reinforcement by weight as an allowance before a BBS exists. A rate build-up as office data (schedule edition, index, percentages, taxes). An area-rate estimate at P3 and P4, in B1. No bare number in an issued report (F-110).
- Confirmation: quantities match a hand take-off (plan 12 B2 exit test); every BOQ line traces to a result or a declared formula.
- Findings: F-141, F-110.

**ADR-066 A layout tier for electrical and plumbing in B2b.**
- Context: for houses and small buildings the architect is believed to draw the electrical and plumbing layouts as part of working drawings (unverified, U-22, to confirm in the field study). The Opus plan offered nothing until full services modelling.
- Decision: in B2b, hosted symbols (light, fan, socket, switchboard, fixture connections) and schematic runs, with a legend and a point schedule, feeding quantities. This is a drawing feature, not services authoring. Full 3D services authoring stays last, in B5: D-041 stands.
- Confirmation: a point schedule that matches the symbols on the sheet.
- Findings: F-121.

### 23.4 Original decisions touched by an ADR

No decision of the original plan is overturned silently. This table lists only what the ADRs touch. The full table of every changed decision and plan section, for the owner's approval, is in section 26 (O-21).

| ADR | Decision or plan section | Stands or changed |
| --- | --- | --- |
| 001 | D-001 | Changed in the word "private" only; ownership and the no-Forma rule stand |
| 001 | D-017 | Superseded once the ruleset on `main` is on |
| 008 | D-003 | Stands |
| 009, 037 | D-037, D-067, D-061 | Stand |
| 017 | D-005; plan 08 §8.3 | Mapped to T0–T3 by a table; changed by name (owner, O-14) |
| 019 | Plan 08 memory scopes | Stand until a named change |
| 022 | Plan 04:39, 04:45, 04:50–58; plan 11.4 rule 7; D-008 | Rule sheet and D-008 stand, restored; a second layer and a rule language are named changes (owner, O-2) |
| 023, 052 | Plan 02 §2.5; D-100 | Gate modes restored; approval in three weights; the statutory acknowledgement at Issue recorded as a change |
| 027 | D-003 | One exception raised (owner, O-13) |
| 040 | Plan 02 stage S6 and the three gates | Concept drawing set restored; three gates stand |
| 041 | D-040; plan 07 layer model; plan 09 | Stand; any layout change waits for the field study and the owner (O-8) |
| 043, 047 | Plan 12 phases and deferred list | Stand; named additions: B2a / B2b, the completion set, the BBS draft group in B5 |
| 046 | OW-2 | Changed per DT-03 (owner, O-1) |
| 053 | D-006 | Changed only if the owner approves office accounts (O-12) |
| 060 | D-002; plan 12 B3; plan 14 `core.solids` | Changed: own kernel with a fallback behind the port |
| 061 | Plan 14 ids and cards; D-066 | Stand; two new ids need cards |
| 064 | Plan 12.7 | Stands, restored and brought forward |
| 066 | D-041 | Stands |

## 24. From here to there

This section says how the code that exists today becomes the system this blueprint describes. Its answer is short: **keep the repository; rebuild the model core once and first.** Everything in it is a proposal until the owner approves (OD-1, section 26).

Changed from the Opus edition (F-171): the direction "evolve, don't restart" is kept, but its figures and its order of work were wrong and are replaced here.

### 24.0 Starting point: what exists, measured

**No one uses the application yet. There are no real projects and no user data.** The owner confirmed this on 12 December 2026. Two consequences follow, and both are kept from the Opus edition:

- Findings about old projects, data loss and migration are requirements for the finished product. They are not risks to data that exists today.
- No work is spent migrating today's test data. When the new format lands, the saved test projects are deleted and regenerated from fixture scripts. An old-format project is refused with a clear message. No upgrade readers are written for today's formats.

**What is built.** All figures below are measured on the repository unless a label says otherwise.

| Subject | Figure | Label and source |
| --- | --- | --- |
| Production code | About 37,000 to 40,000 lines | Measured, two counts: 37,181 (reviewer V5, `git ls-files`) and about 39,500 (second-opinion check). The range is what is counted as production |
| Rust core | 19,602 lines in ten crates | Measured (`git ls-files`), reproduced by the second-opinion check |
| Share of the Rust core marked "rewrite" by the Opus edition's own table | 61% | Measured, reproduced exactly |
| Tests | 865 | Measured (code audit r4 at commit a9716d1) |
| B0 work packages | 8 of 12 built (B0.1 to B0.5, B0.10 to B0.12); B0.6 to B0.9 have ready specifications and no code | Measured (`docs/status/B0.md`, 12 December 2026) |
| Tried hands-on by the owner | None. No hands-on try-out yet | Measured (status file; D-024, D-081, D-101) |
| Content reviewed by the owner | Yes: the workspace layout (D-040 to D-048) and the catalogue (D-071 to D-073, D-100) | Measured (decision log) |
| Pace, 6 to 12 December 2026 | 39 commits on main, 269 in all, 58 pull requests, 37 merged. One package in half a day to two days of agent time | Measured (`git log`, `gh pr list`) |

Corrected on verification. The Opus edition wrote "about 45–50k hand-written lines", "about 76k lines of source" and "no completed owner try-out" without the content reviews. A reviewer also gave "49% of all production code rewritten"; that share was not reproduced and is not quoted here as a headline (unverified, U-07).

Removed from the Opus edition (F-171): "45–50k lines", "a restart would spend 4–6 months" and "sets the next 6–9 months". None was measured.

**What these figures mean.** The repository's value is its method and its checks: the work-package method, 865 tests, green checks on every merge, the licence gate, the leak test. That is kept whole. The model core is a different matter. By the Opus edition's own table most of the Rust core is to be rewritten. That is not "evolving a sound core". It is one rebuild, and the honest plan is to do it once, first, and beside the old code so that nothing built later rests on a format about to change.

### 24.1 Keep, rebuild or drop

Module names are plan 14's dotted ids (section 5; ADR-061). One branch and one pull request per module stays (D-066). A new module gets a contract card before any work.

Changed from the Opus edition (F-176): the `arc-*` crate names and the 29-crate split are removed. Crates are split only where the rebuild needs a boundary (ADR-028).

**Rust core**

| Today (crate) | Lines (code audit r4) | Verdict | Plan-14 module | Reason |
| --- | --- | --- | --- | --- |
| `units` | 1,010 | Keep | `core.units` | Sound |
| `geom2d` | 8,125 | Keep | `core.geometry` | Good wrappers. The tolerance module is a strength and stays at 1e-6 m (F-044). The Clipper2 cross-check stays (F-045) |
| `model` | 15,060 | **Rebuild once, in B0.14, beside the old crate** | `core.model`, with `core.graph` (card needed), `core.catalogue`, `core.planning`, `core.lod` | Confirmed faults: undo inside snapshots, a global catalogue, string ids, two property stores, unused versions. Kept: validate-then-apply, canonical hashing, the clock-free design, and the tests, which are ported |
| `core-api` | 4,202, plus 5,261 generated schema | **Rebuild in B0.14** | `core.api` | String dispatch and weak types. The schema-generation idea is kept |
| `core-wasm`, `core-py`, `core-cli` | 200, 86, 58 | Keep, as bindings of `core.api` | `core.api` | `core-py` releases the GIL around core calls (the function name for PyO3 0.30.1 is unverified, U-13) |
| `tessellate` | 640 | Keep, extend | `core.tessellate` | Add a per-element cache keyed by element version |
| `interop` | 940 | Keep, extend | `core.interop` | The DXF reader is fuzzed and runs sandboxed for uploads (ADR-059) |
| `spatial` | 537 | Keep, wire in | `core.spatial` | Unused today; needed for picking and clash |
| — | — | New in B0.14 | `core.authority` (card needed) | A Rust library with no I/O: ordering, version check, validation, merge. Hosted in the Python server (below) |
| — | — | New, each in the phase that needs it | `core.rules` (B0.6), `core.site`, `core.layout`, `core.drawings`, `core.quantities`, `core.cost`, `core.solids`, `core.structure`, `core.clash`, `core.services` | Missing capabilities; phases as in section 25 |

**Python server (`services/api`)**

| Today | Verdict | Plan-14 module | Reason |
| --- | --- | --- | --- |
| Sign-in and accounts | Keep, fix | `server.accounts` | Fix the blocking key fetch and the extra sign-in transaction |
| Database helpers and row-level security | Keep, strengthen in B0.13 | `server.app` | Forced row-level security, role split (ADR-010) |
| Projects and storage | Fix in B0.13 | `server.projects`, `server.files` | Storage ordering: blob first, never overwrite (ADR-011) |
| History and the calls into the core | **Keep in Python; move the logic into `core.authority`** | `server.app` hosting `core.authority` | Core calls come off the event loop in B0.13. The ordering and validation logic moves into the Rust library in B0.14 |
| Job queue (`jobs/`) | **Keep until B0.7, then retire** | `server.jobs`, then `agents.runtime` | One verdict (F-179, F-072): the leased queue runs until DBOS lands with the first agent; from then DBOS is the one job mechanism and `server.jobs` is retired |
| Export | Keep, rework when exports exist | `server.reports`, `core.drawings` | Exports run headless on a pinned state (B0.8, then B2) |
| Migration runner | Keep, fix | `infra.migrations` | Add the advisory lock |
| Register | Replace by a generated register | `server.register` | Register drift |
| `services/hello` | Drop | — | Scaffold |
| — | New, each in its phase | `agents.runtime`, `agents.evals`, `server.approvals`, `server.audit`, `server.context` | Sections 8 and 19 |

Removed from the Opus edition (F-018): "Python core for live editing replaced by the Rust authority" and the separate Rust services `authority` and `gateway`. The authority is a Rust library hosted in the Python server through PyO3, on one always-on instance. D-003 and the rule "Python runs the server and calls the core" stand. A separate Rust service is built only when command acknowledgement p95 exceeds 150 ms under the load test, or one node cannot hold the open projects (proposal, raised to the owner as O-3).

**Web (`apps/web/src`)**

| Today | Verdict | Plan-14 module | Reason |
| --- | --- | --- | --- |
| `wasm/`, `core.ts`, `worker-check.ts` | Rebuild as the core worker with typed query subscriptions | `web.state` | Whole-model re-reads; the core worker is the browser's one source of truth (ADR-026) |
| `format.ts` | Drop once the core formats values | — | Duplicate of the core |
| `viewport3d/` | **Keep the WebGL2 code; move it behind the renderer port** | `web.view3d` | One verdict (F-179, ADR-025). WebGPU is added only at a measured need |
| `concept-canvas/`, `plot-entry/`, `planning/`, `programme/`, `elements/`, `design/` | Keep the screens; rewire to subscriptions and commands | `web.canvas`, `web.plot`, `web.planning`, `web.programme`, `web.elements`, `web.design` | The behaviour is valuable; only the data flow changes |
| `map/` | Keep | `web.map` | — |
| `shell/`, `panels/`, `app/` | **Keep as built (D-040)** | `web.shell`, `web.properties` | The approved workspace is the current layout. Any change waits for the field study and the owner's decision (O-8; section 18) |
| `state/` | Shrink to interface state | `web.state` | Model state lives in the core worker |
| Globals and test hooks on `window` | Drop from production builds in B0.13 | — | Confirmed audit fault |
| Offline queue | Keep; add causal links and the durable watermark | `web.state` | A strength (F-022) |

Changed from the Opus edition (F-179): `viewport3d` was "rewrite" in one table and "keep the WebGL2 path" in another; the job queue was "keep" in one place and "migrate" in another. Each now has one verdict. Changed from the Opus edition (F-153): "rework the shell to regions A–G and modes" is removed; D-040 stands.

**Test data.** Today's saved projects and the local database contents are dropped when the new format lands and regenerated from fixture scripts. The "old-project corpus" that later releases must open is synthetic and starts on the day the new format lands. From the B1 go-live onward, compatibility rules apply in full.

### 24.2 Migration order

The Opus edition listed eleven steps, M0 to M10. They are removed. The order of work is the one roadmap of section 25; this table shows only the part that moves the code from here to there.

Removed from the Opus edition (F-168, F-171): steps M0 to M10.

**Why the Opus order defeated itself.** It rewrote the log format at step M1, built a Rust authority (M3), the approvals service and agents (M4) and the rules engine (M5) on the existing `model` crate, and only then split and re-typed that crate at step M8. Every one of those parts would have been written against string ids, two property stores and the old command schema, and then changed again. It also put all of this before anything an architect could use. The corrected order rebuilds the model core once, before anything new is built on it, and reaches a usable product sooner.

| Order | Work package | What changes in the code | Done when |
| --- | --- | --- | --- |
| 1 | **B0.13 Accept and repair** | No format change. The cheap confirmed audit fixes that do not depend on the rebuild: forced row-level security; a server-side approval record in place of the body boolean; storage ordering; test hooks out of production builds; core calls off the event loop. Urgent repository settings (O-17) | The owner has accepted or returned each of B0.5, B0.11 and B0.12, and each fix has a test that failed before |
| 2 | **B0.14 Model core, once** | New model and core-API crates beside the old ones: typed ids; change-set replay; bounded undo outside snapshots; catalogue pinned per project; state and result fingerprints; epoch and parameter hash in the log format; versioned `TextRef` for all free text; the engine-version handshake; one tolerance module (1e-6 m kept); the first slice of the design graph (`core.graph`); the authority library (`core.authority`) with its three written conditions. Tests ported; old crates deleted; fixtures regenerated | Every ported test passes native and WebAssembly; an old-format project is refused with a clear message; the owner sees no change on screen |
| 3 | **B0.6 Rules for one authority** | `core.rules` and `data.rule_sheets` on the new core and the graph slice | The five hand calculations match; the owner has read the rule sheet for one of his own sites |
| 4 | **B0.8 Feasibility report** | `server.reports` on the new result fingerprints | As specified: every figure in the report equals the figure in the model |
| 5 | **B0.7 Single-task agent** | `agents.runtime` on DBOS and Pydantic AI; `server.jobs` retired; `server.approvals` as a component with its own key file | The one-week spike has run on the owner's machine; the form-1 checks of section 8 pass |
| 6 | **B0.9 Self-audit with "Fix and report"** | `server.audit` | As specified: twenty planted faults caught |
| 7 | **B1 and later** | Each new module in the phase that needs it. The core worker with subscriptions and the renderer port arrive with the first B1 package that needs them, measured against QA-01 | Section 25 |

The three written conditions on `core.authority` are those of section 6: the insert asserts the predecessor; command, change set, projections and approval record commit in one transaction; effects outside the database come after commit or are safe to repeat. With them the log key is the fence, and node leases are not built (F-019).

**Deferred, each with its trigger.**

| Item | Trigger that brings it back | Where recorded |
| --- | --- | --- |
| A separate Rust authority service | Command acknowledgement p95 above 150 ms under the load test, or one node cannot hold the open projects | Status file, at each phase end |
| Node leases and fencing tokens | More than one writer node per project, and a test showing the log key is not enough | As above |
| `salsa` in place of memo tables | QA-01 fails at 50,000 elements | QA-01 measurement |
| WebGPU backend | A measured rendering need on the reference machines | Performance report |
| Partial replicas | A real project above 250,000 elements, B4 or later | As above |
| Temporal in place of DBOS | DBOS is outgrown, shown by a measurement | Agent run journal |
| Cedar or OpenFGA | A requirement for customer-defined policy | Decision log |

### 24.3 Pivot or evolve

**Recommendation: evolve. Keep the repository; rebuild the model core once and first.** (Proposal; reasoning inferred from the measured figures above.)

- **The method is the asset.** 865 tests, green checks on every merge, the licence gate, the leak test and the work-package records took the build from nothing to eight packages in days. A restart would throw away the method's history for no gain.
- **Most of the code is kept.** Geometry, units, tessellation, the DXF reader, the server's accounts and isolation, and every screen stay. Their tests stay with them.
- **The model core is rebuilt, and this is said plainly.** 61% of the Rust core is marked "rewrite" in the Opus edition's own table. Calling that "evolution by extraction" hid its size. It is one work package (B0.14), done beside the old crates behind the same commands and tests, and it ends with the old crates deleted.
- **The cost is code only.** There is no user data. Formats are replaced cleanly.
- **A pivot** would make sense only if the owner changed the product's premise, for example to a desktop-only tool or a plug-in to another BIM tool. D-039 examined that question on 9 December 2026 and confirmed the browser plan. Nothing in this review reopens it.

No time estimate is given here. Section 25.5 says what can honestly be said about timing.

## 25. The one roadmap

Changed from the Opus edition (F-168): this section was "Revised improvement plan". It carried a second roadmap (phases R0 to R5, items NEW-01 to NEW-32) beside the PIA's 73 items and section 24's steps M0 to M10, with no rule for which one won. There is now one roadmap. It is written here, cited by the other three documents, and kept in the repository's `docs/status/` files once the owner approves it (ADR-047).

### 25.1 The improvement register and the removed schemes

The 279 improvements of the Opus edition (IMP-001 to IMP-279) are re-based in the plan improvement analysis, in its sections 8 and 9: each row keeps its number and priority and gains the phase and work package of this roadmap. The review added 89 rows (IMP-280 to IMP-368), so the register now holds 368. They are not re-listed here.

- Removed from the Opus edition (F-168): phases R0 to R5 and items NEW-01 to NEW-32. Each is mapped once, in the PIA's re-basing table, to a work package of this roadmap, to "deferred to trigger" or to "dropped, with reason".
- Removed from the Opus edition (F-183): the blueprint's finding D10, that plan 08's cross-project reports contradict project sealing. Plan 08 already says what the Opus edition "replaced" it with. The item is marked "kept".
- Changed from the Opus edition (F-173): IMP-268 and IMP-269 stay self-audit checks in `server.audit` (B0.9). They are not fitness functions.
- Changed from the Opus edition (F-025): IMP-260 is memo tables inside `core.graph`; `salsa` only if QA-01 fails at 50,000 elements.

### 25.2 The roadmap

**Rules of the roadmap.**

1. **One list.** The phase names are B0 to B6, exactly as in plan 12. A roadmap item is a work-package id (B0.13, B1.4).
2. **Precedence.** Plan files and the decision log stand until a decision record changes them; the blueprint governs architecture; the graphs follow the blueprint; the PIA is an input to both.
3. **Every phase ends with a complete job an architect can use**, tried hands-on by the owner, and with an exit test. The exit tests are plan 12's own wording, quoted below, plus the added lines shown.
4. **Each phase ends where a Council of Architecture fee stage ends** (section 7; the fee stages are from the Council's conditions of engagement, current official text unverified, U-30).
5. **A foundation change enters only with a confirmed fault or a measured need**, in the package that needs it.
6. **Every item is sized two ways:** agent days, and owner hours to try it plus named outside inputs. The calendar is planned from the second.
7. **No more than two packages may wait for the owner's try-out.**
8. **Re-plan at the end of each phase from measured speed** (D-039). No other calendar promise is made.

Restored from plan 12 (F-168): the phase names and the exit tests. Changed from the Opus edition (F-169): the order serves the earliest useful and then paid product, not the architecture.

**The phases.** "Exit test" quotes plan 12 §12.2 exactly (measured: read from the repository on 12 December 2026); "plus" lines are additions of this review (proposals).

| Phase (plan 12 name) | What the user can do at the end | Design stage and LOD reached | Exit test | Agent capability and autonomy tier | Deferred, and its trigger |
| --- | --- | --- | --- | --- | --- |
| **B0** Foundations and first working slice | Enter a plot in one UP authority; see the rule sheet with clauses; see the envelope and permissible area; fit a programme; plan rooms; get a feasibility report in which every number can be traced; ask one agent to do one task and keep or discard the result; see the self-audit list with "Fix and report". Not for outside users | Design stages P0 to P3 in part. Schematic plan (not LOD 200) | Plan 12: "Five reference sites give envelopes and permissible areas that match a hand calculation, both by hand and in an unattended agent run. Every value on a researched rule sheet shows its source. Planted faults are caught by the self-audit. No project can read another." Plus: the owner has tried B0.5, B0.11, B0.12 and each later package hands-on; the two worked UP rules pass (F-131); the agent spike has run on the owner's machine | Agent form 1 (section 8): one agent, one task at a time, one branch. T0 Suggest and T1 Propose | A separate Rust authority service: command acknowledgement p95 above 150 ms under the load test, or one node cannot hold the open projects. Leases: more than one writer node per project. Memory beyond full-text: a retrieval test set shows full-text failing. Parallel merge: B2 at the earliest, on a measured gain. Grants: B4 at the earliest (T3 entry conditions) |
| **B1** Site and concept studio: first paid product | Pay for the site and concept studio: site context, sun and shadow, options compared, feasibility report, preliminary design set (scaled vector plans, site plan, area statement, FAR statement with any purchasable-FAR charge, approval-route note, area-rate estimate), client presentation, share link | CoA stages 1 to 3. Design stages P0 to P4. LOD 100 massing; plans with cores and typical floors as scaled vector PDF (label 200) | Plan 12: "Three real sites of different shapes give envelopes and areas that match a manual bye-law calculation, an unattended run produces compared options and a report, a planted application defect is repaired through the pipeline, and the first customers have paid." Plus: every go-live gate of 25.4 is met; the field study has run once | Form 2: a pipeline of stages as a code template with a tested `advance()`; decision points; PDF and deed intake through the quarantined reader; option branches in parallel (never merged) and read-only work in parallel. T0 and T1 | Office accounts and share links: only if the owner approves (O-12). Interface translation: the first paying office that asks. Scale deployment profile: measured load |
| **B2a** Plans, drawings and quantities: sanction set | Produce a sanction set for buildings up to 15 m and four storeys that are not special buildings, as vector PDF and the format the portal spike proves | CoA stage 4. P5 and P7. Engineer-accepted frame and footing sizes (label 200) | Plan 12 (B2): "A set fit for concept approval opens in AutoCAD with no clean-up, three working architects can draft and edit a floor without help, and wall, floor and finish quantities match a hand take-off." Plus, for B2a: the portal spike has passed with a real upload by a licensed person; the sanction information checklist is met | Form 3: stage workflows for layout, elements, documents and submission, sequential, with core batch commands. T2 may arrive: an office allow-list of command classes with no dependants, after its entry conditions (section 8) | DWG route: decided at B2 entry by the portal spike. Sanction set for taller and special buildings: B3. Pack-update workflow: a second pack version exists |
| **B2b** Plans, drawings and quantities: working drawings | Produce architectural working drawings and a tender BOQ for a house or small building, with the architect's own electrical and plumbing layouts and consultants' sheets in the register | CoA stage 5 in part. P6 and P10. LOD 300 architecture | The plan 12 B2 test above, applied to the working-drawing set and the BOQ | As B2a. Merge by re-execution only for provably disjoint tasks with a measured gain | As B2a |
| **B3** 3D BIM, the full element library and render studio | Work in 3D; exchange with consultants by referenced sheets, underlay-and-confirm or IFC; export IFC; render; produce a full tender set for a consultant-led building and the sanction set for buildings over 15 m and special buildings | CoA stage 5 complete. LOD 300 with consultant information; a clash list where 3D discipline models exist | Plan 12: "Quantities for one real building match a manual take-off within an agreed tolerance, and its IFC opens cleanly in Revit." | Structure and services import paths as workflows. Tiers as B2 | Mesh-boolean fallback beyond the spike result: a real building needs a case the spike did not cover. WebGPU: a measured need |
| **B4** Structure, review and collaboration | Work as a team with roles; review with consultants; coordinate any two accepted disciplines; derive penetrations and sleeves | LOD 350 as "derived penetrations and sleeves"; clash loop to zero for authored elements, issues (BCF) for imported ones | Plan 12: "One floor coordinated with every clash between structure, architecture and the consultants' reference files reported, through a full review cycle with a real consultant." | Coordination workflow. T3 (delegation grants; full automation on request) may arrive, after its entry conditions (section 8). Agent Studio | Separate approvals process, origin and KMS key: go-live with offices, if not already done at B1. The six-role table arrives here |
| **B5** Delivery, estimation, studio rendering, then building services | Deliver a tender-ready package with cost plan and 4D programme; author building services last (D-041) and run the clash loop on them; produce the completion and as-built set; last of all, a "BBS draft for checking" | CoA stage 5 to completion; P12 and P13 as person-led stages. LOD 350 for authored services. LOD 400 only as the BBS draft group | Plan 12: "A tender-ready package a consultant accepts without redrawing, and then one floor with mechanical, electrical, plumbing and fire layers routed and clash-checked." Plus, for the BBS group: its four entry conditions | Services authoring and reroute workflows; the fabrication workflow last | The BBS draft group waits for: the engineer's detailed bar data as input; IS 13920 and the seismic zone in the pack; two contractors and two structural engineers consulted; the owner's confirmation of the market (O-5) |
| **B6** Mobile application | Use it on a phone: follow and direct a run, answer questions, choose between options for non-statutory decisions; voice | — | Plan 12: "A hands-free run from brief to compared options completed on a phone, and a review cycle completed on site." | A phone never Keeps a proposal with statutory changes, never Confirms a rule value, never Issues | Construction tracking, energy and carbon analysis, automatic routing of services, a marketplace: deferred beyond B6, as in plan 12.4 |

Notes on the table.

- **B2 is split into B2a and B2b.** This is a named addition to plan 12 (F-123, F-117): the statutory drawings (CoA stage 4) come before working drawings (CoA stage 5), so the sanction set does not wait for LOD 300 architecture. Plan 12's B2 exit test speaks of "a set fit for concept approval"; the concept drawing set is restored at design-track D3 (section 7).
- **The first paid product is the B1 site and concept studio; the sanction set (B2a) is the second paid step.** This is a proposal, raised to the owner (O-4). No market evidence exists for either choice; no user has been asked; the field study is the test and its result may change the order (unverified, U-24).
- **The B0 and B1 exit tests say "unattended agent run".** In agent form 1 and form 2 that run ends at a human gate: it proposes and a person keeps or discards (tiers T0 and T1). How plan 12's "unattended" maps to the tiers is part of owner item O-14.
- **Scope added to plan 12, by name** (F-175, F-142, F-115): the completion and as-built set in B5; the "BBS draft for checking" as the last group of B5. Services authoring stays last (D-041 stands). Construction tracking stays deferred beyond B6.
- Removed from the Opus edition (F-169): "three months of service targets" as a condition of the paid launch.

**Per phase: packages, and what each waits for.** Packages beyond B0 are not yet specified; `/phase-plan` writes them when the phase before passes its exit test. What is known is listed.

**B0.** Built: B0.1 to B0.5, B0.10, B0.11, B0.12 (8 of 12; none tried hands-on by the owner). To build, in order: B0.13, B0.14, B0.6, B0.8, B0.7, B0.9 (25.3). The PIA's Stage 0 items on programme import, the brief-versus-design panel, area types, classification, shortcuts and ground plane are checked against what B0.12 already built; whatever remains is a B0 package after B0.6, or B1; nothing is dropped silently (F-173). The PIA numbers the first of these B0.15 (provisional) and places it between B0.8 and B0.7, because the agent's second stage uses its spreadsheet parser. A minimal evaluation suite arrives with the first agent (F-184). Waits for the owner: the try-out sitting; the UP authority, category and bye-law document; five sites with hand calculations; a DXF survey; an API key with a spending limit; three briefs.

**B1.** The PIA's B1 items, listed one by one in its re-basing table. Known content: site context, sun and shadow; option branches compared; the preliminary design set as scaled vector PDF; the area-rate estimate at P3 and P4; FAR obligations with charges; client presentation; the agent pipeline (form 2); Hindi and mixed input for the agent; verified rule sheets for D-008's ten UP cities and Delhi with community sheets (restored, F-133); Vastu as an optional scored preference set. Restored from plan 12 (F-181): the agent's visual self-check ("eyes"); typed commands in the command line (D-045); outside assistants through the person's own subscription (D-046), through the tool server, which stays off until an outside user asks; chat and voice. Waits for: every go-live gate; the lawyer (O-15); a named operator (O-11); the owner's decisions O-4, O-7, O-8, O-9, O-12.

**B2a.** Begins with the portal spike result. Sanction information checklist; 3D raise; engineer-accepted frame and footing sizes; sanction-level service lines; existing, proposed and demolished status; statutory forms; sections, elevations and sheets; the Issue dialog and sheet review screen; roles Structural engineer and Licensed technical person. Waits for: a licensed person for the upload; the portal's drawing manual (unverified, U-03, U-04).

**B2b.** Typed architecture, details and schedules; the layout tier for electrical and plumbing (ADR-066); consultants' sheets in the register; the tender BOQ with declared items, formwork, steel allowance and rate build-up (ADR-065); escape-distance and accessibility checks (F-184); the waste allowance in the rate library (restored from plan 05, F-181; phase as in plan 12, to be confirmed). Waits for: the owner's rate book; three working architects (plan 12's exit test).

**B3.** Solids on the own sweep-and-clip kernel after the `manifold-rust` spike (ADR-060); the element library, "library first" (restored from plan 05, F-181); consultant import by three paths; IFC export and import; render studio; glTF and USD hand-off (restored from plan 10, F-181); sanction set for taller and special buildings. Waits for: the consultant field survey; one real building with a manual take-off.

**B4.** Structure pre-sizing and review; clash and coordination; team accounts with the six roles; Agent Studio and the Agent Skills format (restored from plan 08, F-181; plan 12 places skill sharing in B4); T3 if its entry conditions are met. Waits for: a real consultant for the review cycle.

**B5.** Cost plan with cash flow (restored from plan 06, F-181) and 4D programme (F-184); specification outline and the detailed project report (restored from plan 02, F-181); Revit add-in; services authoring last; completion and as-built set; then the BBS draft group. Waits for: two contractors and two structural engineers; the owner's confirmation of the market (O-5).

**B6.** Phone and tablet layouts; voice-first runs (F-184); review on site; the phone limits of section 18.

**Always, from B0** (restored from plan 02, F-181): skip and return. Any stage can stay empty; its status reads "not done", never "error"; assumptions made in its absence are marked.

```
DIAGRAM: roadmap dependencies
Layout: columns B0 | B1 | B2 | B3 | B4 | B5 | B6 (left to right); one box per work package or phase job; a side lane at the top for owner inputs; a side lane at the bottom for spikes and studies; thick arrows for the critical path; dashed arrows for owner and outside inputs.
NODES
  B0.13: Accept and repair (owner try-out of B0.5, B0.11, B0.12; cheap audit fixes; repository settings) group: B0
  B0.14: Model core, once (new core beside the old; log format; fingerprints; TextRef; graph slice; core.authority) group: B0
  B0.6: Rules for one authority (rule sheet; format-2 additions; two worked UP rules) group: B0
  B0.8: Feasibility report group: B0
  B0.7: Single-task agent, form 1 (DBOS + Pydantic AI; T0 and T1) group: B0
  B0.9: Self-audit with Fix and report group: B0
  B0-exit: B0 exit test (five sites match; planted faults caught; no project reads another) group: B0
  B1: Site and concept studio, first paid product (CoA 1-3; agent form 2) group: B1
  B1-gates: Twelve go-live gates group: B1
  B2a: Sanction set, up to 15 m and four storeys (CoA 4) group: B2
  B2b: Working drawings and tender BOQ (CoA 5 in part; LOD 300 architecture) group: B2
  B3: 3D BIM, consultant exchange, IFC, renders (CoA 5 complete) group: B3
  B4: Team, review, coordination (LOD 350 penetrations and sleeves; T3 on entry conditions) group: B4
  B5: Delivery, cost plan, 4D; services last (D-041); completion set group: B5
  B5-BBS: BBS draft for checking (last group; four entry conditions) group: B5
  B6: Mobile with voice group: B6
  IN-sitting: Owner try-out sitting group: Owner inputs
  IN-authority: UP authority, category, bye-law document group: Owner inputs
  IN-sites: Five sites with hand calculations group: Owner inputs
  IN-key: API key with spending limit; three briefs group: Owner inputs
  IN-lawyer: Lawyer's work (O-15) group: Owner inputs
  IN-operator: Named operator (O-11) group: Owner inputs
  IN-ltp: Licensed person for the portal upload group: Owner inputs
  IN-engineers: Two contractors and two structural engineers group: Owner inputs
  SP-agent: One-week DBOS and Pydantic AI spike on the owner's machine group: Spikes and studies
  SP-portal: Portal spike (manuals, sample files, one real upload; decides the DWG route) group: Spikes and studies
  SP-field: Field study with five practising architects (now and at each phase end) group: Spikes and studies
  SP-solver: Layout solver trial (O-13) group: Spikes and studies
  SP-kernel: manifold-rust spike (identical fingerprints native and WebAssembly) group: Spikes and studies
EDGES
  B0.13 -> B0.14 : "repair first, then rebuild once" (critical)
  B0.14 -> B0.6 : "rules built on the new core and graph slice" (critical)
  B0.6 -> B0.8 : "report needs rule results" (critical)
  B0.8 -> B0.7 : "agent after the report" (critical)
  B0.7 -> B0.9 : "audit runs after agent runs" (critical)
  B0.9 -> B0-exit : "phase exit test" (critical)
  B0-exit -> B1 : "re-plan from measured speed (D-039)" (critical)
  B1-gates -> B1 : "all twelve before any outside person"
  B1 -> B2a : "first payment, then the sanction set" (critical)
  B2a -> B2b : "CoA stage 4 before stage 5"
  B2b -> B3 -> B4 -> B5 -> B5-BBS : "phase exit tests" (critical)
  B5 -> B6 : "web application works first"
  IN-sitting -> B0.13 : "owner hours" (dashed)
  IN-authority -> B0.6 : "blocks the start" (dashed)
  IN-sites -> B0.6 : "the acceptance check" (dashed)
  IN-sites -> B0-exit : "the exit test" (dashed)
  IN-key -> B0.7 : "blocks the start" (dashed)
  SP-agent -> B0.7 : "first week of the package"
  IN-lawyer -> B1-gates : "gate 9" (dashed)
  IN-operator -> B1-gates : "gate 11" (dashed)
  SP-field -> B1 : "tests what is sold first (O-4) and the layout (O-8)"
  SP-solver -> B1 : "options need the solver decision"
  SP-portal -> B2a : "must pass before any sanction-set work"
  IN-ltp -> SP-portal : "real upload" (dashed)
  SP-kernel -> B3 : "fallback behind the geometry port"
  IN-engineers -> B5-BBS : "entry condition" (dashed)
```

### 25.3 The first work packages

In this order. Sizes are estimates, not measured for these packages: agent days are taken from the measured pace of half a day to two days per package (6 to 12 December 2026), widened where a package is larger than any built so far; owner hours are estimates of the time to try the result.

| Order | Package | What it does | Done when | Agent days (estimate) | Owner hours (estimate) | Outside inputs |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **B0.13 Accept and repair** | The owner sits with B0.5, B0.11 and B0.12 using short scripts; faults are fixed. The cheap confirmed audit fixes that do not depend on the model rebuild: forced row-level security; a server-side approval record in place of the body boolean; storage ordering; test hooks out of production builds; core calls off the event loop. The urgent repository settings (O-17). The one roadmap written into the status files. The decision record that opens the change (the PIA's item S0-01, kept) | The owner has accepted or returned each of the three packages, and each fix has a test that failed before | 1 to 3 | 3 to 5, in one or two sittings | One DXF survey, for B0.5's remaining check. The `CLAUDE.md` rule and the `LICENSE` correction need the owner's approval |
| 2 | **B0.14 Model core, once** | The rebuild of section 24.2, beside the old crates. Contract cards for `core.graph` and `core.authority` first | Every ported test passes native and WebAssembly; an old-format project is refused with a clear message; the owner sees no change on screen | 3 to 8. The largest package so far; no comparable measurement exists | 1, to confirm nothing changed on screen | None |
| 3 | **B0.6 Rules for one authority** | The existing specification, amended by decision record for: DT-03 (national code); the regulatory family; the rule sheet with source, adoption status and assurance on every value; the format-2 additions needed by the two worked rules (section 9) | The five hand calculations match, and the owner has read the rule sheet for one of his own sites | 2 to 5 | 2 to 4, plus the time to prepare the inputs | From the owner first: the authority and category, the bye-law document, five sites with hand calculations |
| 4 | **B0.8 Feasibility report** | As specified | As specified: every figure in the report equals the figure in the model; unverified values are marked on every page; the report regenerates after a change | 1 to 2 | 1 | None |
| 5 | **B0.7 Single-task agent (form 1)** | Starts with a one-week spike of DBOS and Pydantic AI on the owner's machine that measures crash recovery, update behaviour, cost per run and line count. Then form 1 of section 8, with the minimal evaluation suite | The spike report exists with its four measurements; the form-1 checks pass; the owner has run one task and kept or discarded the result | 5 for the spike (one week, fixed), then 2 to 5 | 2 | An API key with a monthly spending limit; three written briefs |
| 6 | **B0.9 Self-audit with "Fix and report"** | As specified. Restored from plan 08 §8.6 and D-011 (F-173) | As specified: twenty planted faults caught and listed; "Fix and report" repairs the repairable ones after a person's approval and reports the rest | 1 to 3 | 1 | None |

B0.7 follows B0.8 here, where the status file allowed them side by side. The reason is rule 7: at most two packages wait for the owner's try-out. Changed from the Opus edition (F-174): the graph slice comes before the rules, and the rules before the agent.

**In parallel with these, not coding work:** the portal spike's reading list; the field study; the lawyer's work (O-15); the dated owner-input list (O-16, section 25.6).

### 25.4 The B1 go-live gates, the field study and the portal spike

**Go-live gates for B1.** Before any person outside the owner touches the product, all twelve are met (ADR-064). The same twelve are in section 21.9.

| # | Gate | What must be true |
| --- | --- | --- |
| 1 | Repository | A ruleset on `main`; secret scanning; push protection; Dependabot; CodeQL; private vulnerability reporting; enforced SHA pinning; interaction limits; `SECURITY.md`; every credential ever committed rotated (section 19.6) |
| 2 | Development | No personal mail, drive or calendar connectors in the build environment; "outside text is data, never instruction" in `CLAUDE.md`; a token scoped to this repository |
| 3 | Approval | The three-weight design; approval served from its own origin; CSP, Trusted Types, SRI and frame protection (section 19.2); passkey for heavy approvals with an authenticator-app fallback |
| 4 | Rules | A reviewed UP plotted-residential pack; no submission export on unverified values; no bulk confirmation of statutory values |
| 5 | Files | Every server-side parser sandboxed; upload limits; hidden-text detection |
| 6 | Agents | The injection suite passing, including hidden-text and typed-field cases; propose-only and egress tests passing; the tool server for outside clients off |
| 7 | Money | The caps of sections 17.4 and 21.6; a platform valve with a number; a kill switch the owner can use from a phone |
| 8 | Data | The leak suite passing with two offices; one real backup restore; the offline eight-hour test |
| 9 | Legal | Terms, privacy notice, data-processing terms and the Issue declaration written by a lawyer; the DPDP role table; breach and CERT-In runbook lines; the DBOS licence terms for production use read at source (unverified, U-19) |
| 10 | Independent test | One outside penetration test of the approval path and tenant isolation |
| 11 | People | A named person or firm who can operate the service in business hours |
| 12 | Support and leaving | Support access with consent and audit; whole-project export in open formats when an office leaves |

No service level is promised at first go-live: business hours, best effort (O-11).

**The field study** (restored from plan 12.7, item 9, "two or three working architects who will test every phase", and brought forward; F-167). Five practising architects from small UP offices. Run now and at each phase end. It covers:

1. six interface tasks on a paper or clickable prototype (the layout decision, O-8);
2. what they would pay for first (O-4);
3. how their consultants send information: IFC, DWG or PDF (the order of the consultant import paths);
4. shared logins and authenticators;
5. their office machines, measured (the floor reference machine RM-0);
6. a hands-on hour with Snaptrude's free plan, ArchitectAI and BRIXX on one UP plot.

Its results close the unverified items it names (U-21 to U-24 and others in section 26.5). Until it runs, every design choice that rests on a practice claim is a proposal.

**The portal spike** (ADR-057). Before any B2a drawing work:

1. obtain the current drawing-preparation manual and sample files for the development-authority portal and for one industrial authority;
2. read the UPSIDA Smart DCR scrutiny manual (so far read from a search extract only; it points to a DWG prepared to the system's own layers; unverified, U-04);
3. have a licensed person upload one Arcazar-made test file;
4. record the result and decide the DWG route.

Until it passes, the claim is "sanction drawings as vector PDF and DXF for the licensed person to finish and file". No document says "portal-ready". If the portal needs a prepared DWG that no permitted library can write, B2a changes shape; this is one of the items not reconciled (section 26.5).

### 25.5 Honest timing

**What is measured.** Six days of history: 6 to 12 December 2026, 39 commits on main, 269 in all, 58 pull requests, 37 merged; one work package in half a day to two days of agent time. No package has been tried hands-on by the owner.

**What follows from it.**

- **Agent time is not the constraint.** At the measured pace the six first packages are an estimated 15 to 31 agent days in all (the sum of 25.3; an estimate from six days of history, and B0.14 has no comparable precedent).
- **The owner's hours and outside inputs are the constraint.** Five of the owner's inputs for B0.6 and B0.7 have been open since 6 December 2026. The lawyer, the operator, the licensed person and the five architects are not yet named. Plan 12 assumed 15 to 20 owner hours a week; the hours actually available are not measured (unverified, U-38).
- **The rule that sets the pace** is rule 7: no more than two packages wait for the owner's try-out. Work stops, by design, when he has not tried what is built.

**What is not promised.** No date is given for any phase. Plan 12's own estimates (B0 2.5 to 3.5 months; B1 4.5 to 6 months; the web application 27 to 36 months at 15 to 20 owner hours a week) are plan 12's words, labelled there "my estimates, not measurements", and were made before any pace was measured. They are neither confirmed nor replaced here. D-013 and D-039 stand: the dates are re-planned at the end of each phase from the measured speed of that phase, and the first re-plan is at the B0 exit.

Removed from the Opus edition (F-170, F-171): "6–9 months", and the size key in weeks (S, M, L) whose items summed to between 70 and 262 weeks while the text said months.

**What will make the next estimate better.** Each package's log records agent days, owner hours and waiting days. After B0.13 and B0.14 there will be two real data points for owner time, which today has none.

### 25.6 The non-code critical path: owner inputs

These are scheduled by no document today (F-178). They go, dated, at the top of the status file, ordered by what each unblocks (O-16). Until the five sites arrive, synthetic reference projects are used.

| # | Input | Who | Unblocks | State on 12 December 2026 |
| --- | --- | --- | --- | --- |
| 1 | Urgent repository settings: ruleset on `main`, secret scanning, push protection, Dependabot, CodeQL, private vulnerability reporting, interaction limits; rotate every credential ever committed; approve the `CLAUDE.md` rule; correct `LICENSE` and `automation.md` | Owner approves; a build session does it | B0.13; go-live gates 1 and 2 | Not done. The review changed nothing in the repository (O-17) |
| 2 | One try-out sitting on B0.5, B0.11 and B0.12 | Owner | B0.13, and every package after it under rule 7 | Not done |
| 3 | The one UP authority and building category, and the bye-law document in force | Owner | B0.6 start | Asked 6 December 2026; open |
| 4 | Five reference sites with hand calculations | Owner | B0.6 acceptance; the B0 exit test | Asked 6 December 2026; open. Takes the longest to prepare |
| 5 | One real DXF survey drawing with one known dimension | Owner | B0.5's remaining check | Asked 6 December 2026; open |
| 6 | An API key with a monthly spending limit | Owner | B0.7 (the spike and the agent); the research step of B0.6 | Asked 6 December 2026; open |
| 7 | Three written briefs for three of the reference sites | Owner | B0.7 evaluation tasks | Asked 6 December 2026; open |
| 8 | Five practising architects from small UP offices | Owner finds them | The field study; decisions O-4 and O-8; B1's shape | Not started |
| 9 | Decisions on the defaults O-1 to O-21, most of all O-2, O-3, O-4, O-7, O-12, O-14 | Owner | Work proceeds on each default until he says otherwise | Open |
| 10 | The lawyer's work: assurance and liability wording, the Issue declaration, terms and privacy notice, the retention table, the evidence retention period, DPDP roles, BIS quotation, the repository licence wording | A lawyer the owner engages | B1 go-live gate 9; it blocks the paid product, so it starts now (O-15, O-10) | Not started |
| 11 | A named person or firm to operate the service, with a cost line | Owner | B1 go-live gate 11 (O-11) | Not started |
| 12 | The platform spending valve, as a number; prices and seats | Owner | B1 go-live gate 7 (O-7) | Open |
| 13 | An accountant on GST and payment; errors-and-omissions insurance | Owner | The paid launch (O-18) | Not started |
| 14 | A licensed technical person willing to make one test upload; the portal's drawing manual | Owner finds them | The portal spike, so all of B2a | Not started |
| 15 | The owner's rate book; one real building with a manual take-off; a real consultant for a review cycle | Owner | B2b, B3 and B4 exit tests | Later |
| 16 | Two contractors and two structural engineers; confirmation of the market for the BBS draft | Owner | The last group of B5 (O-5) | Later |

## 26. Open decisions for the owner and unverified items

This section holds, in one place: what the owner has already decided; what he is asked to decide, each with the default the work proceeds on; the verdicts on the Opus edition's open decisions; the one table of every original decision this edition changes; and everything that is still unverified.

The owner was asked no questions during the review. Work proceeds on every default below until he says otherwise. Nothing in the repository was changed in writing this document.

### 26.1 Decisions already taken

**By the owner, 12 December 2026.**

| # | Decision | Status in this edition |
| --- | --- | --- |
| OW-1 | The repository stays public on purpose | Stands. No document suggests making it private. The controls it needs are urgent actions (O-17) |
| OW-2 | Refer to "NBC 2026 (SP 7:2026)" as the reference code; NBC 2016 superseded | **Changed per DT-03, raised to the owner (O-1).** The document's real name is NBCS 2026 (SP 7:2026); it is voluntary by its own words; UP law still cites NBC 2016 by name. The owner's intent (use the latest code) is kept without moving legal thresholds |
| OW-3 | Use the reference-video interaction ideas | Stands, narrowed: the ideas with working value are kept; effects are dropped (section 18) |
| OW-4 | Two axes: build phase by LOD stage | Stands. It is plan 12.1's design track with the second axis changed to LOD (F-123); the corrected table is in section 7 |
| OW-5 | Much more detail, component by component | Stands, lighter where the review found the design over-built |
| Clarification | No users or real data yet; clean over compatible | Stands (section 24.0) |
| Message of 12 December 2026 | "go ahead with your selected option of dbos instead" | DBOS is chosen (DT-02). OD-2 is closed |

Changed from the Opus edition (F-130): OW-2. Changed from the Opus edition (F-081): the workflow engine is no longer listed as open.

**Taken on the owner's behalf during this review** (`00_decisions_taken.md`). Each is reversible by the owner.

| # | Decision, in one line |
| --- | --- |
| DT-01 | The corrected files sit in their own folder beside the Opus files; the web page is a separate private page |
| DT-02 | DBOS is treated as chosen by the owner. The trial stays as a check that it works, not as a choice between engines |
| DT-03 | The 2026 standard is the national reference under its real name. A rule with legal force cites the edition the adopting law cites; the NBCS 2026 value is shown beside it as guidance |
| DT-04 | Parallel agent work, full automation (T3) and bar bending schedules are the owner's goals: phased with entry conditions, not deleted |
| DT-05 | Heavy services designed before any user exists: keep the cheap data-format provisions now; build each service at a measured trigger |
| DT-06 | One roadmap, B0 to B6, with exit tests; the model core rebuilt once and first; an owner try-out first |
| DT-07 | Recommended default: engine and format public; real jurisdiction packs and prompts outside the public repository |
| DT-08 | Original-plan items the Opus edition dropped without record are restored unless a reviewer gave evidence against one |
| DT-09 | Ten judgement calls and twenty-one owner items, each with a default; work proceeds on every default |
| DT-10 | An approval seal is one hash over the branch state, the change list and the check results |
| DT-11 | A person approves every release of application code, small repairs included; the self-audit finds the fault, prepares the repair and reports (O-21) |
| DT-12 | An approval card that expires after 7 days decides nothing: nothing is applied, the sealed branch is kept, and a fresh card is issued from the current state when a person asks |
| DT-13 | The inputs of a pipeline run are confirmed once, together, on one inputs card that signs DP-BRIEF and DP-BOUNDARY in one act; the graphs document's WG-00 draws it, and a LOD 300 run asks for 8 approvals, 2 of them Confirm |
| DT-14 | If DBOS fails the B0.7 spike nothing is swapped silently: the owner decides, with Temporal as the named alternative and our own journal as a stop-gap for form 1 only |
| DT-15 | Space layout is a sequential B1 stage (the first paid product needs plans); form 3 at B2 adds the element, document and submission stages |
| DT-16 | One role table (section 15) names who signs at each gate; the graphs document uses its role names |

### 26.2 Items for the owner, each with its default

| # | Question | Default the work proceeds on | Findings | What it blocks or shapes |
| --- | --- | --- | --- | --- |
| O-1 | Which national code edition do rules cite? | Per DT-03: the real name NBCS 2026; a rule with legal force cites the edition the adopting law cites (NBC 2016 for UP today); the NBCS value is shown beside it as guidance | F-130 | B0.6. Every rule with a fire or height threshold (15 m in UP law; 24 m in NBCS 2026 Part F) |
| O-2 | Rule sheet or rule language? | Both: the any-city rule sheet is restored with community sheets and D-008's cities; format-2 packs, extended, are the verified layer | F-133, F-131 | B0.6 specification; B1 rule coverage |
| O-3 | A separate Rust authority service (it would reverse D-003)? | No: a Rust library inside the Python server on one always-on instance; a service only when command acknowledgement p95 exceeds 150 ms under load or one node cannot hold the open projects | F-018 | B0.14 |
| O-4 | What is sold first? | The B1 site and concept studio (feasibility report and preliminary design set); the sanction set is the second paid step at B2a. Tested in the field study. No market evidence exists for either | F-169, F-003 | The order of B1 and B2a |
| O-5 | Reinforcement schedules: is there a market, and who checks them? | Kept as the last group of B5, as a "BBS draft for checking", after two contractors and two structural engineers are consulted; checked by a named engineer of the party that uses it | F-142 | The last group of B5 |
| O-6 | For information: parallel agent work | Sequential by default; parallel for options and read-only work from B1; merged parallel work later, only on a measured gain. Nothing in the plan needs a paid DBOS product | F-069 | Nothing; for information |
| O-7 | Prices, caps and seats | Seat plus project pack, with a small included AI allowance shown in rupees; caps of ₹150 per run (raisable to ₹500 with a Confirm), ₹500 per project per day, ₹3,000 per office per month while free; the owner names the platform valve as a number; non-issuing drafter seats as a proposal. Plausible seat price ₹2,500 to ₹3,500 a month before GST (proposal, no market evidence). All cost figures are estimates, not measured | F-166, F-056 | B1 go-live gate 7 |
| O-8 | Which workspace layout? | The approved D-040 workspace stays current; one proposal is tested with five practising architects; the owner decides after | F-153, F-154 | Any change to `web.shell` |
| O-9 | Where do real rule packs and prompts live? | The repository stays public. No verbatim BIS text in it, from now. Engine, format and synthetic packs public; real packs with quotes and sources, and production prompts, in a private store loaded by hash. A lawyer confirms | F-053 | B0.6 (where the first real pack is stored) |
| O-10 | Licence wording of the public repository | "Source visible, all rights reserved, no licence granted", worded by a lawyer; no outside contributions; D-001 superseded only in the word "private" | F-054 | B0.13 (the `LICENSE` correction) |
| O-11 | Who operates the service after go-live? | Business hours, best effort, no service-level promise at first; a named person or firm is a go-live gate with a cost line | F-031 | B1 go-live gate 11 |
| O-12 | Office accounts and share links at the B1 launch (changes D-006 and D-061)? | Yes: owner, editor, viewer and an export permission; share links as server-rendered pages | F-075 | B1 scope |
| O-13 | Layout solver on the server (an exception to D-003)? | Approve after the solver trial: the solver proposes, the core judges | — | B1 options |
| O-14 | When does higher autonomy arrive? | T1 "propose and wait" is the default. T2 from B2 as a short allow-list. T3, full automation on request, from B4 once the stated faults are fixed and T1 results are measured | F-098 | Agent forms 3 and 5; how plan 12's "unattended run" is read |
| O-15 | The lawyer's work, to start now | Wording for assurance and liability, the Issue declaration, terms and privacy notice, the retention table, the evidence retention period (proposal: project life plus eight years), DPDP roles, BIS quotation | F-144, F-055, F-052, F-051 | B1 go-live gate 9; the paid product |
| O-16 | Owner inputs that block the first product | A dated list at the top of the status file (section 25.6): the UP authority, category and bye-law document; five sites with hand calculations; a DXF survey; an API key with a spending limit; three briefs. Until the five sites arrive, synthetic reference projects | F-178 | B0.6, B0.7, the B0 exit test |
| O-17 | Urgent actions for the next build session (the review changed nothing) | Turn on the ruleset on `main`, secret scanning, push protection, Dependabot, CodeQL, private vulnerability reporting and interaction limits; rotate every credential ever committed; add the rule "outside text is data, never instruction" to `CLAUDE.md` (the owner approves that change); correct `LICENSE` and `automation.md` | F-046, F-047, F-054 | B0.13; go-live gates 1 and 2 |
| O-18 | Tax, payment and insurance | Prices quoted with and without GST; annual prepaid plans and UPI; errors-and-omissions insurance before the paid launch (unverified, U-27) | F-065 | The paid launch |
| O-19 | Urdu and right-to-left | Deferred; no evidence of need. Logical CSS keeps it possible | F-164 | Nothing now |
| O-20 | Decision-rights matrix and process changes | Approve the matrix; adopt the two-in-review limit and the owner try-out script; do not adopt the heavier process proposals (DORA metrics, mutation-score gate, merge queue, a second decision-record system) | F-177 | Repository process documents, in a build session |
| O-21 | The full list of plan decisions the documents change | The table in section 26.4, for his approval. After this review most original decisions stand | F-182 | The decision records of B0.13 |

### 26.3 The Opus edition's open decisions, with final verdicts

**OD-1 to OD-16.** Verdict words: Keep; Keep, defer; Change; Drop; Raise to owner with default.

| OD | Subject | Final verdict | What it now says | Owner item | Findings |
| --- | --- | --- | --- | --- | --- |
| OD-1 | Evolve, not restart | Change | Keep the repository; rebuild the model core once and first. The unsupported figures are struck (section 24) | — | F-171 |
| OD-2 | Agent stack decided after a two-week trial | Drop (closed) | Already decided: DBOS with Pydantic AI (DT-02). The trial becomes a one-week spike of DBOS on the owner's machine. LangGraph is removed as an option | — | F-081 |
| OD-3 | Autonomy default and the human-only list | Raise to owner with default | T1 "propose and wait"; the human-only list kept; the mapping to plan 02's ways of working and plan 08 §8.3 shown | O-14 | F-098 |
| OD-4 | Delegation grants in early phases | Keep, defer | T2 from B2, T3 from B4, each after its entry conditions | O-14 | F-098 |
| OD-5 | Spending caps | Raise to owner with default | One decision with P-L. Caps ₹150 / ₹500 / ₹3,000 and a platform valve the owner sets | O-7 | F-166 |
| OD-6 | Layout solver exception | Raise to owner with default | Approve after the solver trial | O-13 | — |
| OD-7 | Assurance levels and liability wording | Raise to owner with default | Needs a lawyer; it blocks the paid product, so it starts now | O-15 | F-144, F-055 |
| OD-8 | Hosting region, recovery targets | Keep, defer | D-037 stands (Google Cloud, Mumbai). Recovery targets are set at go-live | — | F-021 |
| OD-9 | Nine modes, lenses, regions | Raise to owner with default | Decided after the six-task study; D-040 is the baseline | O-8 | F-153 |
| OD-10 | Who is on call | Raise to owner with default | Widened to "who operates the service"; a named person or firm is a go-live gate | O-11 | F-031 |
| OD-11 | Urdu and right-to-left | Keep, defer | No evidence of need; logical CSS is enough | O-19 | F-164 |
| OD-12 | BBS in a late phase; the engineer | Raise to owner with default | "BBS draft for checking", last group of B5, with entry conditions | O-5 | F-142 |
| OD-13 | Licence of the public repository | Raise to owner with default | Urgent: "source visible, all rights reserved, no licence granted", worded by a lawyer | O-10 | F-054 |
| OD-14 | Agent journal retention | Keep, defer | Go-live. The lawyer also sets the evidence retention period | O-15 | F-055 |
| OD-15 | Which old decisions are superseded | Change | The list of five was too short. Replaced by the full table in section 26.4 | O-21 | F-182 |
| OD-16 | Decision-rights matrix | Raise to owner with default | Approve; it matches practice. Its levels are written "level 0 to 3", never "Tier" | O-20 | F-177 |

Changed from the Opus edition (F-182, F-081, F-171): OD-1, OD-2 and OD-15 as shown. Removed from the Opus edition (F-166): the cap figures "₹500 / ₹2,000 / ₹25,000". Removed from the Opus edition (F-098): "offer T2 in BP1; T3 from BP2 with 48-hour, ₹3,000 maximum".

**The PIA's decisions, P-A to P-L** (renamed from "D-A to D-L"; decided in the plan improvement analysis, listed here by pointer).

| Decision | Subject | Verdict | Owner item |
| --- | --- | --- | --- |
| P-A | Seven modes on a left rail | Raise to owner with default: one decision with OD-9; the misquote of D-040 is corrected | O-8 |
| P-B | Design graph in the core | Keep: a small first slice, before the rules (B0.14) | — |
| P-C | Layout solver, option A | Raise to owner with default: as OD-6 | O-13 |
| P-D | Agent runs: plan, approve, parallel branches, merge, cap | Change: one task and one approval first; parallel work phased | O-6, O-14 |
| P-E | Office accounts before the B1 launch | Raise to owner with default: changes D-006 openly; approve, with owner, editor, viewer and an export permission | O-12 |
| P-F | Revit route: IFC first, add-in later | Keep | — |
| P-G | Public claims only after tests | Keep | — |
| P-H | Order after B0.12 | Change: replaced by the one roadmap (section 25) | — |
| P-I | IFC class required; other classifications after a licence check | Keep; the "Uniclass/OmniClass-like" label is corrected | — |
| P-J | Share links at the B1 go-live | Raise to owner with default: changes D-061 openly; approve | O-12 |
| P-K | Public reference projects | Raise to owner with default: synthetic examples until the owner's five sites and briefs arrive | O-16 |
| P-L | Agent spending and keys | Raise to owner with default: one decision with OD-5 | O-7 |

### 26.4 Decisions and plan sections changed (owner item O-21)

No decision of the original plan is overturned silently. This is the one table of every decision in the repository's decision log (D-001 to D-102) and every plan section that this edition changes, restores or relies on in a new way. **After this review most original decisions stand.** No decision D-001 to D-102 other than those listed here is changed by this edition. "What it said" is taken from the decision log and the plan files as read on 12 December 2026. Each change becomes a decision record in a build session; none is made by this document.

Changed from the Opus edition (F-182): OD-15 named five items (D-001, D-017, the severity part of D-100, plan 08's repair release, cross-project reports). The Opus edition overturned at least twelve more without record. Most of those are restored below.

| Decision or plan section | What it said | What changes | Why | Finding | Who approves |
| --- | --- | --- | --- | --- | --- |
| D-001 | The product source is private and wholly owned, built on permissively licensed libraries; no Forma source is used, read or adapted | **Superseded only in the word "private".** Ownership and the no-Forma rule are restated unchanged. Licence wording to follow | The owner chose a public repository (OW-1). The Opus edition voided all of D-001 | F-054 | Owner (O-10), with a lawyer |
| D-003, and the rule "Python runs the server and calls the core" | Three languages; all calculation in the Rust core; Python for the server, agents, audit and documents | **Stands.** The Rust authority service of the Opus edition is withdrawn. One exception is raised: the layout solver runs on the server and proposes; the core judges | No measured need for a second server stack | F-018 | Owner (O-3, O-13) |
| D-005; plan 02's three ways of working (Free, Guided, Autopilot); plan 08 §8.3 (three levels) | The design workflow is free; stages are a map, not an order; rules and gates advise and never block. Plan 02: Free, Guided, Autopilot | **Mapped to T0–T3 by a table, changed by name.** The free workflow itself stands. Autopilot arrives in steps: T1 first, T2 from B2, T3 from B4 | The Opus edition replaced the levels with four tiers and no mapping | F-098 | Owner (O-14) |
| D-006 | One person per account, any number of sealed projects; team accounts in B4 | **Changed only if the owner approves** office accounts at B1 (owner, editor, viewer, export permission). Otherwise stands | A paying office has more than one person | F-075 | Owner (O-12) |
| D-007; plan 04 §4.3 | Rules are held in rule sheets; each value has clause, source and a status (verified, community, confirmed, unverified); the AI researches, a person confirms, the engine computes | **Stands, restored** as the any-city layer. The four statuses are mapped to origin by assurance. Added: no bulk confirmation of statutory values | The Opus edition replaced sheets with signed packs | F-133, F-132 | Owner (O-2) |
| D-008 | Verified rule sheets for ten UP cities and Delhi, in five building categories; one authority and category verified in B0 | **Stands, restored** | Dropped by the Opus edition without record | F-133 | — |
| D-009 | A shared library of rule sheets and components; audited before listing; agents look there first | **Stands, restored** (community sheets; "library first") | As above | F-133, F-181 | — |
| D-011; plan 08 §8.6 | The application audits itself in the background and offers "Fix and report" | **Stands, restored** as B0.9. Fitness functions are a separate matter. One cell disagrees with the human-only list: plan 08 lets a small application repair go out with no approval when every check passes; H-11 makes releasing application code a person's act. Until the owner decides, a person approves every release of application code, small repairs included (H-11); the self-audit finds the fault, prepares the repair and reports it (DT-11) (section 8.4) | Dropped by the Opus edition; the disagreement was found while restoring it | F-173 | Owner (O-21) for the one cell |
| D-013, D-039 | The full plan is built, seven phases; dates re-planned at the B0 exit from measured speed | **Stand.** The re-plan is done at each phase end, not only at B0's. No new calendar is promised | The Opus edition gave unmeasured month counts | F-170 | — |
| D-016, D-066 | One specification and one log per work package; one branch and one pull request per module | **Stand.** Added by proposal: the two-in-review limit and an owner try-out script | The Opus edition's roadmap ignored work packages and modules | F-176, F-177 | Owner (O-20) |
| D-017 | The main branch is guarded by our own checks, because the host's free plan does not lock a private repository | **Superseded once the ruleset on `main` is on.** The repository is public, so the host's protection is available (availability on the free plan unverified, U-34). `just merge` stays the only way to merge | Its premise (a private repository) no longer holds | F-046 | Owner (O-17) |
| D-037, D-067 | Google Cloud, Mumbai, for hosting and sign-in; a permanent local PostgreSQL 18 set up as Cloud SQL will be | **Stand.** "PostgreSQL 17", two clusters and provider-neutral wording are removed | The Opus edition ignored both | F-021 | — |
| D-040 | The approved workspace layout (top bar, ribbon of tools by discipline, docked panels, project browser) replaces the floating dock | **Stands as the current layout.** A change only after the field study and the owner's decision | The Opus edition proposed nine modes and floating regions without naming D-040 | F-153 | Owner (O-8) |
| D-041 | Building services move to the end of the web application; structure stays in B4 | **Stands.** Services authoring and reroute are in B5. The layout tier for electrical and plumbing in B2b is a drawing feature, not services modelling | The Opus edition brought services authoring forward | F-175, F-121 | — |
| D-045, D-046 | Every control is an AI tool and a command line shows every action; outside assistants connect from B1 through the user's own subscription | **Stand, restored** in B1. The tool server stays off until an outside user asks | Lost in the Opus edition | F-181, F-008 | — |
| D-061 | Everything is built and tested locally; the cloud comes only at a phased go-live | **Stands.** Changed for share links only if the owner approves | The Opus edition designed two deployment profiles in full | F-029 | Owner (O-12) |
| D-100 | The project's catalogue is what the project has; checks are references, not limits | **Stands.** One change recorded: a statutory breach requires an acknowledgement at Issue. It never blocks design | The Opus edition recorded only half of this change | F-139 | Owner (O-21) |
| D-102 | B0.12's plan: planning tools, the circulation rule, the planning choices | **Stands** | Checked and found consistent | F-186 | — |
| Plan 02 §2.5 | Gate modes Off, Advisory, Required to issue; approval is a single action with a note; "one thing is controlled" | **Gate modes restored.** Approval comes in three weights (Keep, Confirm, Issue). The statutory acknowledgement at Issue is recorded as a change | The Opus edition removed gate modes while saying "kept" | F-149, F-148, F-139 | Owner (O-21) |
| Plan 02 stage S6 and the three stage gates | A concept drawing set at design-track D3; three gates | **Concept drawing set restored** at design-track D3. The three gates stand (SG-1 to SG-3). The Opus edition's five gates are withdrawn | Lost when the sanction set was moved | F-117 | — |
| Plan 04:39, 04:45, 04:50–58 | The rule sheet that works in any city; reuse of confirmed sheets; community sheets | **Stand as the any-city layer.** Format-2 packs are added as a second, verified layer; the change is named | Real UP rules need more than a sheet; the sheet was dropped without record | F-133, F-131 | Owner (O-2) |
| Plan 07 (layer model) | A layer tree to three depths with solo, set and all | **Stands.** A lens is a saved view template on top of it | The Opus edition replaced it with seven fixed lenses | F-154 | — |
| Plan 08 §8.2 (agent roster) | Eleven profiles; the Codes profile proposes nothing | **Each profile change is listed** in section 8. The first system has one profile. The checker does not propose | Sixteen profiles replaced eleven without record | F-099 | Owner (O-21) |
| Plan 08 memory scopes | Three scopes | **Stand** until a named change. A fourth scope is a proposal for later | Four scopes replaced three without record | F-090 | — |
| Plan 08 (cross-project reports; repair release) | Person-initiated aggregate reports; a repair pipeline for the application | Cross-project reports: **kept**; the Opus edition's finding against them is withdrawn. The agent-released code repair stays withdrawn (a human-only action), as the Opus edition proposed | A misreading | F-183 | Owner (O-21) |
| Plan 09 (windows, colour, fixed panels) | One, two or four linked windows; no tinted backgrounds, orange for rule warnings only; docked panels | **Stand** | Contradicted by the Opus edition | F-161, F-158, F-153 | — |
| Plan 05 (imperial units) | Imperial units supported | **Stands, restored:** feet-and-inches entry; plot areas also in ft² and square yards | Contradicted by the Opus edition | F-163 | — |
| Plan 11 library register; plan 11.4 rule 7 (one expression engine) | The libraries in use; one expression engine | **Each library change is named** (own Rust IFC writer; IfcOpenShell for validation only; web-ifc for browser import; the Clipper2 cross-check stays). The rule language is a named change to rule 7 | Changes made without record | F-045, F-133 | Owner (O-21) |
| Plan 12 phases, exit tests, deferred list | Seven phases B0 to B6, each with an exit test; the deferred list | **Stand.** Named additions: the sanction set split B2a/B2b; the completion and as-built set and the BBS draft group in B5. Construction tracking stays deferred beyond B6 | The Opus edition replaced the phases and dropped the exit tests | F-168, F-123, F-175, F-142 | Owner (O-4, O-5) |
| D-002; plan 12 B3 and plan 14 `core.solids` | D-002: "generic geometry comes from proven libraries". Plan 12 B3: "Cuts handled by a proven solid-modelling library" | **Changed:** our own sweep-and-clip kernel is the primary kernel; a mesh-boolean fallback sits behind the geometry port, with `manifold-rust` as the candidate, subject to a spike | The official Manifold library is C++; a pure-Rust port exists and is to be spiked; LOD 300 does not need a B-rep kernel | F-024 | Owner (O-21) |
| Plan 12.4 (DXF and DWG) | A DWG conversion route is chosen in B2 | **Stands, sharpened:** the route is decided at B2 entry by the portal spike. No DWG claim before then | LibreDWG is GPL-3.0 and forbidden | F-034, F-140 | — |
| Plan 12.7, item 9 (working architects) | Two or three working architects test every phase | **Stands, restored and brought forward** as the field study with five | Dropped by the Opus edition | F-167 | — |
| Plan 14 module ids and contract cards | Dotted module ids; a contract card per module | **Stand.** New ids `core.graph` and `core.authority` need cards. `server.approvals` keeps its id with a wider job | Three naming schemes existed | F-176 | — |
| OW-2 (national code) | "NBC 2026 (SP 7:2026)" is the reference; NBC 2016 superseded | **Changed per DT-03** (see 26.1) | The BIS text and the UP bye-laws, read at source | F-130 | Owner (O-1) |

### 26.5 Unverified items

No unverified item carries a decision alone. Where a design rests partly on one, the section that uses it says so and cites its number.

**The Opus edition's own list, UV-1 to UV-28, with its state after this review.**

| # | Item | State | Note |
| --- | --- | --- | --- |
| UV-1 | Pydantic AI licence and its DBOS integration | **Closed (F-079)** | MIT; `DBOSDurability` is the integration; the deprecated `DBOSAgent` is not used. Confirmed at the vendor's documents |
| UV-2 | DBOS Transact Python: licence, versioning, queue limits, custom serialiser | **Closed as a trial question: DBOS chosen (DT-02).** Open parts carried as U-12, U-19, U-20 | Version pinning and own-executor recovery confirmed (F-071, F-072) |
| UV-3 | MCP Python SDK licence; Tasks extension status | Open, not urgent | The tool server is off until an outside user asks |
| UV-4 | `pg_textsearch` licence, readiness, availability on managed services | **Closed for availability (F-042).** Licence still unread (U-32) | Available on Cloud SQL from PostgreSQL 17 (vendor documentation). `tsvector` stays the default. The database is PostgreSQL 18 |
| UV-5 | Cedar crate licence and stability | Closed as moot | Cedar is dropped from the plan (F-035) |
| UV-6 | A text shaper for Indic scripts | Open | Candidates harfrust and krilla are unverified (U-33). Devanagari tested in PDF and in DXF text at B1 |
| UV-7 | Langfuse core licence | Closed as moot | No self-hosted telemetry stack (F-030) |
| UV-8 | Local object storage server licence | **Closed (F-042)** | MinIO archived 12 February 2026; Garage is AGPL-3.0 and forbidden. Cloud Storage at go-live; the file system locally |
| UV-9 | OWASP agentic list, exact titles | **Closed (F-061)** | The published titles ASI01 to ASI10 are used (section 19) |
| UV-10 | UP portal layer and colour manual | Open; carried as U-03 and U-04 | The portal spike settles it |
| UV-11 | UP 2025 bye-law clause numbers for every packed value; the 21 November 2025 amendment | Open; carried as U-28 | The two worked rules use only clauses the domain review read |
| UV-12 | NBCS 2026 clause mapping for NBC-cited minimums | Open, reworded | A rule cites the edition the adopting law cites; the NBCS value is guidance (DT-03) |
| UV-13 | DPDP Rules dates; breach-report details | Open; carried as U-09 | Main duties from about 13 May 2027 (from law-firm summaries; Gazette to be read) |
| UV-14 | OR-Tools CP-SAT binaries' licences | Open | Before the solver trial (O-13) |
| UV-15 | Cost targets and service-level numbers | Open; carried as U-16, U-41 | No service level is promised at first go-live |
| UV-16 | Snaptrude agent facts | Closed in the Snaptrude report | One chat agent documented (release 3.56.0, 29 October 2026); about 100 parallel copies claimed (8 December 2026); 14 agents, 13 named |
| UV-17 | MPL web-ifc isolation satisfies the licence rule | Open | B3 |
| UV-18 | LangGraph resume behaviour | **Closed: DBOS chosen (DT-02).** LangGraph is removed | F-081 |
| UV-19 | UP Fire and Emergency Services Act 2022 and Rules 2024: the adopting clause | Open | Sets the severity of fire rules |
| UV-20 | A CEL implementation in Rust with an allowed licence, or our own | Open | B0.6 |
| UV-21 | Tantivy licence and fit | Closed as moot | Full-text search in PostgreSQL first (F-090) |
| UV-22 | `im` / `rpds` persistent collections (MPL-2.0) | Open | Branch overlays, B0.14 |
| UV-23 | IS 2502, SP 34, IS 456 current editions | Open; carried as U-29, with IS 13920, IS 1893 and IS 875 added | The BBS draft group |
| UV-24 | Temporal's LangGraph integration | **Closed: DBOS chosen (DT-02).** The upgrade path is Temporal through Pydantic AI's Temporal integration | F-081 |
| UV-25 | Synchronous-standby commit latency | Closed as moot for the first form | The managed HA instance at go-live (F-029) |
| UV-26 | Manifold licence and determinism with libm | **Replaced by U-06** | The C++ library is not linked into the core; `manifold-rust` is to be spiked (F-024). Corrected on verification |
| UV-27 | IS 1200 parts and amendments per trade | Open | B2b |
| UV-28 | BIMForum LOD 2025 licence limits | Open, narrowed | The per-deliverable checklists are Arcazar's own; LOD numbers are for display only (F-122) |

**Unverified items of this review, U-01 to U-42.** U-01 to U-18 remained unverified after the second-opinion check; U-19 to U-42 are carried from the reviewers.

| # | Unverified point | What would settle it | Findings |
| --- | --- | --- | --- |
| U-01 | BRIXX's work with state governments and any bye-law checking | Tagbin's product page and the YourStory article in a browser; a trial on one UP plot | F-002 |
| U-02 | Whether Motif's and Qonic's agent features work as described | A one-hour hands-on trial of each | F-001 |
| U-03 | File format and layer rules of the UP development-authority portal | The portal's drawing manual and one test upload by a licensed person | F-140 |
| U-04 | Content of the UPSIDA Smart DCR scrutiny manual (search extract only) | Download and read it | F-140, F-034 |
| U-05 | Whether UP has adopted NBCS 2026 for any purpose since August 2026; the Gazette date of the bye-laws | UP Housing Department notifications; a practising licensed person | F-130 |
| U-06 | `manifold-rust` giving identical results native and on WebAssembly under the core's maths rules; its coverage of Manifold 4.0 | A two-day spike comparing fingerprints | F-024 |
| U-07 | The 49.1% "rewritten" share of all production code | Re-run the mapping with the mapping shown | F-171 |
| U-08 | The domain review's full expressiveness test and the count of 14 rule functions | Re-run it against section 9 | F-131 |
| U-09 | DPDP rule numbers and dates at the Gazette; any date moved in 2026 | Read the Gazette notification | F-052 |
| U-10 | CERT-In Directions' status in December 2026 | cert-in.org.in | F-059 |
| U-11 | Copyright position on quoting gazetted bye-laws, and on clause numbers plus short quotations of BIS text | A lawyer; BIS's reproduction terms | F-053 |
| U-12 | DBOS custom serialisation for Python step outputs | Read the reference section; write the pickle-refused test | F-072 |
| U-13 | The PyO3 0.30.1 name for releasing the GIL | PyO3 documentation or the compiler | F-018 |
| U-14 | Live model prices on the day, the image-model price, the exchange rate (₹93 to the US dollar is to be re-checked against the RBI reference rate) | Vendor price pages; RBI reference rate | F-166 |
| U-15 | The Cognition "Don't Build Multi-Agents" quotation | Read the article | F-069 |
| U-16 | Real usage: stage runs per architect per month; tokens per stage | Measure the first built stage and the first three trial users | F-166 |
| U-17 | Whether a Cloud SQL failover changes the PostgreSQL timeline | Vendor documentation or a failover test | F-023 |
| U-18 | WebAuthn limits (no display of signed content) | The WebAuthn specification; a short prototype | F-048 |
| U-19 | What the DBOS licence requires of production use ("connect to DBOS Conductor"), and the terms and price of Conductor and the Enterprise Extensions | Read the licence and the vendor's terms at source before go-live | F-072 |
| U-20 | DBOS on the owner's Windows machine | The B0.7 spike | F-102 |
| U-21 | How consultants serving small UP practices send information (IFC, DWG, PDF) | The field study | F-120 |
| U-22 | Whether architects draw their own electrical and plumbing layouts on small jobs; other practice claims marked as the domain reviewer's knowledge (the contractor prepares the BBS; the share of load-bearing masonry; detail scales) | The field study; two contractors and two engineers | F-121, F-142, F-125, F-145 |
| U-23 | Hardware, screen sizes and authenticators in small UP offices; how common shared logins are | Measure five real office machines; ask in the field study | F-159, F-152, F-056 |
| U-24 | What small Indian practices will pay, and for what first | The field study; ten pricing conversations | F-003, F-169 |
| U-25 | Indian prices of Revit, AutoCAD LT and Snaptrude; ArchitectAI's and BRIXX's capability | Reseller quotes; hands-on tests | F-009, F-002 |
| U-26 | Limitation period and liability position for a drawing an agent produced; whether a sole practitioner is a "consumer"; any Council of Architecture position on AI | A lawyer; the Council | F-055, F-144 |
| U-27 | GST and card-mandate rules for subscriptions | An accountant | F-065 |
| U-28 | Which UP authorities have adopted the 2025 bye-laws and the 2026 industrial regulations, and from when; the full text of the 21 November 2025 amendment | Board resolutions and notifications | F-116, F-130 |
| U-29 | Current editions of IS 13920, IS 1893, IS 875, IS 2502 and SP 34; the hook-length figure in the worked example; the current schedule of rates | BIS and CPWD sources | F-142, F-125, F-141 |
| U-30 | Council of Architecture conditions of engagement: current official text and fee stages | The Council's document | F-123, F-126 |
| U-31 | Energy code adoption in UP | State notifications | F-129 |
| U-32 | Licences of pg_textsearch, SeaweedFS, RustFS, and of libraries named from general knowledge (salsa, Loro, Yjs and others) | Read each licence before any use; `docs/libraries.md` is the gate | F-042, F-025 |
| U-33 | Betterleaks as the successor to gitleaks; krilla and harfrust as PDF and shaping candidates | Read each project's own pages and licence | F-041 |
| U-34 | Whether rulesets and the listed protections are available on the free plan for public repositories | Try the settings | F-046 |
| U-35 | Whether the credentials recorded under D-086 are still valid or in history | Enable secret scanning; rotate regardless | F-046 |
| U-36 | Whether Chrome's removal of software WebGL is complete on Windows; current WebGPU coverage | Chrome Platform Status; a test machine | F-160 |
| U-37 | Performance claims: 1,000 options scored in 300 s; merge in 300 s; clash run in 600 s; the 16 ms edit budget | Measurement in the spikes | F-094, F-159 |
| U-38 | Calendar estimates and the owner's available hours | Re-plan from measured speed at each phase end | F-170 |
| U-39 | Snaptrude facts not checked: the "2,000 designers" figure, what a DWG export contains, how version history works, whether `mcp.snaptrude.com` is official, any recent Indian customer | A hands-on hour on the free plan; primary pages | F-013, F-011 |
| U-40 | "Not found by search" claims rest on the exact words searched; a different wording could have escaped | Re-search when each item is restored | F-173, F-181 |
| U-41 | Cost of the small go-live footprint (about ₹25,000 a month) and of the larger one (₹0.85–3 lakh a month). Both are estimates, not measured | Provider calculators with the Mumbai region selected | F-029 |
| U-42 | Whether Google Identity Platform keeps identity data in India | Provider documentation | F-021 |

**Not reconciled.** Six matters this review could not settle. Each is a known open risk, not a hidden one.

1. **Field evidence.** Several accepted changes rest on practice claims no one has checked with practitioners (U-21 to U-24). They are accepted as proposals and tested in the field study. The order of two consultant import paths and the first paid product could change on its result.
2. **The portal.** The sanction-set scope (B2a) cannot be fixed until the spike is run. If the portal needs a prepared DWG that no permitted library can write, B2a changes shape.
3. **The geometry fallback.** `manifold-rust` is a candidate only. If its spike fails, the four fallback cases (non-convex roofs, wall-to-roof trims, openings in curved or sloped walls, skewed junctions) need hand-written special cases or a server-side route.
4. **The DBOS licence.** What the licence requires of production use is unread at source (U-19). DBOS stands as the owner's choice; the check must be done before go-live.
5. **Costs.** No figure is measured. The two reviewers' models were merged into one set of estimates, not validated. The first built stage replaces them with a measurement.
6. **Counts across reviewers.** One reviewer counted 37,181 production lines and the second-opinion check about 39,500. Both are stated as "about 37,000 to 40,000".

**Labels used in this document.** Proven (a test passes, cited); measured (a command or count, cited with its date); vendor claim; inferred; proposal; unverified (with its U- or UV-number). Every ADR and every default above is a proposal until the owner approves it.

## Appendix A. Review findings register

The Opus edition was itself reviewed twice before this review. Review A covered reliability and security (33 findings, RA-01 to RA-33; the Opus edition wrote them "R-01" to "R-33"). Review B covered requirements, agents and interface (38 findings, RB-01 to RB-38; formerly "Q-01" to "Q-38"). Every one of the 71 findings keeps its row.

Changed from the Opus edition (F-095): the response value "Fixed" is renamed "Designed", a new column says whether each fix was found to hold in this review, and the old "Phase" column is removed.

**Response values.**

- **Designed**: the body of the blueprint contains a mechanism for it. No agent code and no test for these mechanisms exists yet. The Opus edition wrote "Fixed: the body now contains the mechanism, and a test proves it"; no such test has run, so that word is withdrawn.
- **Proven**: the test named in the row passes. **No row is Proven today.**
- **Partly**: the Opus edition itself said something was still open.

**The new column, "Found to hold in this review?".** It records what the Fable 5.2 review found when it checked the designed fix against the body text. The values are:

- **Holds on paper**: a reviewer checked the mechanism and judged it sound. It is still only designed.
- **Holds, with a cost problem**; **Partly**; **Renamed in part**; **Understated**; **Over-fixed**; **Does not hold**; **Does not hold at the root**: as the last column explains, with the finding (F-nnn) and the section or ADR of this edition that carries the correction.
- **Not re-examined in this review**: no reviewer gave a verdict on the fix. This is not a statement that it holds. Where a finding of this review has since changed or overtaken the mechanism, the last column says so.

**Counts (71 rows).** Measured by counting this table.

| Verdict | Rows | Which |
| --- | --- | --- |
| Holds on paper | 5 | RA-04, RA-05, RA-09, RA-11, RA-15 |
| Holds, with a cost problem | 1 | RA-01 |
| Partly (including RA-16, which the Opus edition already marked Partly) | 20 | RA-03, RA-08, RA-10, RA-12, RA-14, RA-16, RA-18, RA-22, RA-23, RA-33; RB-01, RB-02, RB-03, RB-06, RB-09, RB-14, RB-19, RB-20, RB-21, RB-22 |
| Renamed in part | 1 | RA-06 |
| Understated | 1 | RA-17 |
| Over-fixed | 1 | RA-13 |
| Does not hold (one "at the root") | 4 | RA-02, RA-07, RB-16, RB-18 |
| Not re-examined in this review | 38 | The remaining 12 of review A and 26 of review B; 18 of them carry a note in their row where a finding of this review has changed, narrowed or overtaken the mechanism |

So of 71 fixes the Opus edition called fixed or partly fixed, this review examined 33: 6 hold as designed (one with a cost problem) and 27 do not hold in full.

**How to read the mechanism column.** It is kept as the Opus edition wrote it, so the two editions can be compared. It therefore still uses names this edition has replaced: "C18" is the approvals component (`server.approvals`); "MCP" clients are outside AI clients of the tool server; "R1"-style risk classes are RC-1 to RC-3; "profile L" and "profile S" are the local profile and the scale profile; "KMS", "KEK" and "DEK" are the key service and its keys. Where the last column names a correction, the correction governs, not the old mechanism. The "Phase" column of the Opus edition (R0 to R5, BP1 to BP5) is removed with those roadmap schemes (F-168); the one roadmap is in section 25. The "Sections" column is folded into the last column where a correction exists; section numbers are unchanged between the editions.

One proposed option inside a finding was not taken by the Opus edition and is still not taken: review A's option (a) for RA-01, which would pin every project to its original engine for live computation.

### A.1 Review A: reliability and security

| ID | Sev. | Finding (short) | Opus response | Mechanism as the Opus edition wrote it → failure prevented → test | Found to hold in this review? | Why, and where this edition carries the correction |
| --- | --- | --- | --- | --- | --- | --- |
| RA-01 | Critical | Engine pin not honoured live; fingerprint mixes derived values | Designed (option b; option a not taken) | Fingerprints split into state and result. The current engine computes; opening is gated by state only. Declared result changes produce "results changed" notices; statutory exports are held until acknowledged; issued documents use the archived engine. → Old projects stop failing to open on engine change, and figures never change silently → FF-10, FF-11, FF-26 | Holds, with a cost problem | The fingerprint split is right. Recomputing every active project before each release does not scale and crosses projects; "results changed" is now computed when a project is next opened (F-027). §6.4, ADR-006, ADR-038 |
| RA-02 | Critical | Approval can be forged or bypassed; T2/T3 have no permission | Designed | Approvals service C18 is the only signer (KMS sign-only); first-party approval with fresh session and gesture; grants for T2/T3; authority verifies signature, seal and grant from its own checks; MCP cannot reach C18 → agent self-approval and token replay → FF-18 "orchestrator cannot sign", scripted approval test | Does not hold at the root | It stops agents and outside clients, not a compromised API server or a page script. Heavy approvals now carry a passkey assertion over the sealed hash and the approvals component shows the proposal itself (F-048). Delegated apply and role binding were also open (F-066, F-075, F-076). §19.2, ADR-032, ADR-051, ADR-053 |
| RA-03 | Critical | Zero-loss claim contradicts failover; sequence reuse | Designed | Synchronous standby; `(epoch, seq)`; authority reload on promotion; clients keep acked commands 10 min and re-submit; loss SLI from client samples → silent divergence after failover → FF-17 failover test; loss audit | Partly | Region loss still lost work through the 10-minute client timer; automatic epoch detection is unproven. Durable watermark; epoch bumped only by the restore runbook (F-022, F-023). §6.9, ADR-033 |
| RA-04 | High | Same idempotency key, different payload | Designed | `params_hash` stored with the key, mismatch rejected; agent `client_id` from model output ID + call index; QA-14 restated (≤ 1 repeated call per crash) → wrong command silently accepted → FF-17 same-key-different-params test | Holds on paper | Judged sound by the system review; no test exists yet. ADR-034 |
| RA-05 | High | Conflict detection trusts client read/write sets | Designed | Authority derives sets; clients keep original bases on rebase → stale writes accepted → tampered-set fuzz test | Holds on paper | Judged sound; depends on a correct derivation for every command. Built only when merged parallel work exists (F-069). ADR-007 |
| RA-06 | High | One actor per project is a hot partition | Designed | Incremental Merkle fingerprint; copy-on-write branch overlays; one branch-worker process per agent task; segments; honest envelope (QA-06b) → main-branch stall under agent load → FF-12 cost test; QA-06b load test | Renamed in part | The hot spot moved to a pool of processes whose memory model could not be built as written. Branches now live in the same process as the base (F-020). §4, §6.3 |
| RA-07 | High | Crypto-shredding destroys live work; KMS single point of failure | Designed | Personal data out of the log (`PiiRef`), key per data principal; erasure = destroy key + rotate KEK; 7 days live / 35 days backups; multi-Region KMS; DEK cache ≤ 15 min → broken replay, unmet erasure promise, KMS outage blocks opens → FF-35, erasure test, KMS chaos test | Does not hold | Free text still carried personal data into the log, and key rotation erases nothing from backups. Versioned `TextRef`; erasure list replayed after restore; per-person keys dropped (F-050, F-051). §6.8, ADR-012 |
| RA-08 | High | DBOS tables hold plaintext prompts for every tenant | Designed | Steps return references only (INV-24); `dbos` schema locked down; retention; scan for text > 256 bytes → cross-tenant leak and erasure gap → FF-36, leak test includes `dbos` | Partly | References-only is right; the 256-byte scan does not prove it and pickle was not named. Typed returns and the custom serialiser (F-072). ADR-013 |
| RA-09 | High | Memory RLS lets person scope cross offices; tenants write public | Designed | Office term in every scope; person-in-office scope; separate SELECT and WITH CHECK policies; only `arc_registry` writes public → cross-office leak and poisoning of all tenants → FF-15, FF-16 with shared consultant | Holds on paper | Policy text only; no test exists. Plan 08's three scopes stand and memory beyond full-text is deferred (F-090). §8.6, ADR-019 |
| RA-10 | High | Prompt injection exfiltrates through agent tools | Designed | Egress labels none/fixed/free; argument allow-lists; quarantined reader; rule INV-27; network allow-list via egress proxy → data sent out in render prompts or context queries → egress and injection suites | Partly | The quarantine leaked through free-text typed fields; hidden text in PDFs was not detected. Field rules, `origin_safe` label, hidden-text detection (F-058). §8.5, ADR-044 |
| RA-11 | High | Object storage: dangling refs, upload loss, no blob backup | Designed | Blob-first for user content; outbox for derived blobs; `up/`, `exp/` replicated; restore drill verifies blob hashes → missing files after crash or region loss → crash-between test; FF-29 blob sample | Holds on paper | Judged sound; the storage ordering is fixed in B0.13 and the outbox is built when exports exist. ADR-011 |
| RA-12 | High | Merge and apply replay change sets without validation | Designed | Merge by re-execution with full validation in task-id order; project-wide re-checks; apply re-executes on main and refuses statutory difference → impossible models from combined tasks or partial keep → FF-09 validity fixtures; FF-18 seal tests | Partly | Re-execution with validation is the right mechanism, but merge was the wrong default for coupled building work and its order was accidental. Sequential first; merge later on a measured gain (F-069, F-070). §8.3, ADR-018 |
| RA-13 | High | Advisory locks pin connections; lease heartbeat load; fencing not buildable | Designed | Node leases (one row per node), `project_assignment`, fence predicate `INSERT … WHERE EXISTS` → connection exhaustion and split brain → split-brain fault test; lease load test | Over-fixed | Leases and fencing tokens duplicate what the log key guarantees, on three written conditions. Removed from the first form (F-019). §6.3, ADR-002 |
| RA-14 | High | Rollback strands data written by newer version | Designed | Two-phase format rollout (readers first); `format_too_new`; expand/contract migrations → unreadable data after rollback → release rehearsal test | Partly | Readers-first rollout is right; it did not cover DBOS version gating or browser and server engine skew. Version pinning and the engine-version handshake (F-071, F-040). §6, ADR-013 |
| RA-15 | High | No escape hatch for a corrupt change set | Designed | Quarantine records (two-person); snapshot fallback; per-project rebuild into a new project ID; weekly chain check → permanently broken project → runbook drill; replay-error fixture | Holds on paper | Judged sound. "Two people" needs a definition for a one-owner company (F-037). §21 |
| RA-16 | High | 500k target outside the envelope; partial loading breaks fingerprints and global checks | Partly | Partial replicas with per-segment fingerprints; server-authoritative global checks; QA-04b states the honest envelope → wrong global numbers in the browser → segment fingerprint tests. **Open**: 500k is supported only with partial loading on RM-2, and has not been measured | Partly, as the Opus edition said | Agreed. Partial replicas are unmeasured and leave the near-term plan; the honest limit is 250,000 elements (F-043). §1.3 |
| RA-17 | High | Determinism gaps; fitness functions not buildable | Partly | libm for transcendental functions; Manifold single-threaded; deterministic IDs `uuid_v8(hash(client_id, index))`; fonts by hash; FF-09 rewritten with tools that exist → native/WASM divergence → cross-target corpus. **Open**: Manifold determinism to verify (UV-26) | Understated | The open item was larger than "verify Manifold determinism": the official library is C++ and is not linked into the fingerprinted core. Own sweep-and-clip kernel; `manifold-rust` to be spiked as fallback (F-024; corrected on verification). §5, ADR-060 |
| RA-18 | Medium | Budget overrun by parallel workers; global cap stops everyone | Designed | Reservation ledger; overshoot ≤ open reservations; platform valve pages, never pauses others → cost surprises; one tenant blocks all → cap test | Partly | Reserving maximum output per call starves runs; a refused reservation both killed and returned. Per-profile ceiling; exhaustion pauses with a card (F-086). §8.3 |
| RA-19 | Medium | Licence traps (AGPL Grafana stack, Elastic Phoenix, ParadeDB) | Designed | Prometheus, Jaeger, OpenSearch, Perses; no Phoenix; Langfuse core only; tsvector default, pg_textsearch optional, Tantivy optional → forbidden licences → FF-05 | Not re-examined in this review | The licence rule stands. The self-hosted systems it names are removed: managed telemetry at go-live (F-030). ADR-045 |
| RA-20 | Medium | One primary carries every workload | Designed | Work cluster C10b for memory, DBOS, retrieval → slow commits under ingest → load test | Not re-examined in this review | Overtaken: one PostgreSQL 18 instance; a second cluster only on a measurement (F-021). ADR-009 |
| RA-21 | Medium | Revoked access keeps reading; share links ship the model | Designed | Gateway closes or filters sockets ≤ 60 s; share links are server-rendered artefacts → data after removal; model leak via link → QA-20 test; share-link payload test | Not re-examined in this review | — |
| RA-22 | Medium | Automatic fallback model breaks pinning and consent | Designed | One evaluated, consented fallback per profile; new vendor is H-18 → unevaluated or unconsented model → policy test | Partly | "Runs finish on the version they began with" contradicted the follow-on rule. The profile version set is recorded on the run row (F-084). §8.3 |
| RA-23 | Medium | Rainbow versions with 7-day waits block fixes | Designed | Workflows end at gates; decisions start new workflows on the current release; policy re-checked on resume → old code kept live for days → FF-19 | Partly | Ending workflows at gates is right; in-flight workflows across an update still need the version rule (F-071). §8.3, ADR-013 |
| RA-24 | Medium | Failover OOM storm; 10 s recovery unrealistic | Designed | Admission control by memory; staggered reload; segments; assignment by memory estimate; recovery target per size → cascade failure → chaos test | Not re-examined in this review | — |
| RA-25 | Medium | Undo inconsistent with several actors; not crash-safe | Designed | Undo is a validated command; group undo all-or-nothing with dependants listed; stack written in the command transaction → broken models from undo → undo property test; crash test | Not re-examined in this review | — |
| RA-26 | Medium | Timed-out workers keep writing after merge | Designed | Revoke token and seal branch before merge → late writes → timeout test | Not re-examined in this review | — |
| RA-27 | Medium | SLOs not measurable | Designed | Loss SLI from client samples; approval latency; feed lag; definitions per SLI → unmeasured promises → SLO dashboard review | Not re-examined in this review | Overtaken: no service level is promised at first go-live (F-031). §21 |
| RA-28 | Medium | Fitness functions would not catch their failure | Designed | "Bites" test (planted fault) per fitness function, weekly → silently broken checks → bites suite | Not re-examined in this review | Narrowed: bites tests now only for checks that guard data and money; the rest at go-live (F-043). §22 |
| RA-29 | Medium | Pack signing custody; pack text as injection route | Designed | Keys per origin, origin bound in payload; two-person release; registry verifies only; community/AI text quarantined → forged shipped packs; injection via packs → signature/origin test; injection suite | Not re-examined in this review | — |
| RA-30 | Medium | Incident response gaps (staffing, runbooks, quotas) | Designed | Named on-call (OD-10); runbooks for KMS, agent compromise, malicious pack, poison change set, vendor incident, nobody responds; MCP and branch quotas → unhandled incidents; cost DoS → tabletop drills; quota tests | Not re-examined in this review | Overtaken: three runbooks kept; a named operator is a go-live gate (F-031). §21 |
| RA-31 | Low | Two embedding models in one column | Designed | One table per embedding model; view swap → index corruption on switch → switch test | Not re-examined in this review | — |
| RA-32 | Low | Partitioning deferred to 500 GB | Designed | `command`/`changeset` hash-partitioned (64) from day one → painful late repartition → schema test | Not re-examined in this review | — |
| RA-33 | Low | Inconsistent concurrency numbers; DBOS limits | Designed | One set: 4 default, 32 per run, 64 per office; 100 is a test load; multi-dimensional limits tested in the trial → confusion and unenforceable limits → queue limit test | Partly | The queue settings as written did not give the three limits. One queue partitioned by run, 4 per run; provider limits in the model adapter (F-074). §8.3 |

### A.2 Review B: requirements, agents and interface

| ID | Sev. | Finding (short) | Opus response | Mechanism as the Opus edition wrote it → failure prevented → test | Found to hold in this review? | Why, and where this edition carries the correction |
| --- | --- | --- | --- | --- | --- | --- |
| RB-01 | Critical | "Brief to LOD 350 with a person deciding" has no run design | Designed | Pipeline runs with typed decision points; workflows end at each; provisional branches only where the plan allows; policy refuses a plan missing a decision point → agents deciding what a person must → policy test; provisional-apply refusal | Partly | The master pipeline's routing was undefined in six places. A code template with a tested `advance()` (F-104). §8.3, ADR-035, ADR-049 |
| RB-02 | Critical | Parallel tasks with separate write sets cannot be merged by replaying changes | Designed | Merge by re-execution with server-derived read/write sets; read-write overlap = conflict; project-wide re-checks; aggregate-breach decision → invalid combined model → FAR-tipping and door/wall fixtures | Partly | As RA-12 (F-069, F-070). ADR-018 |
| RB-03 | Critical | Automatic apply has no valid permission | Designed | Signed delegation grants and standing grants; authority evaluates conditions itself → unauthorised apply → FF-18 grant tests | Partly | A proposal that failed its checks could still be applied; grant conditions rested on the orchestrator's claims. Fixed as entry conditions for T2 and T3 (F-066, F-089). §8.1, ADR-031, ADR-051 |
| RB-04 | High | UP submission placed before structure exists | Designed | Submission (P7) after LOD 300 architecture + accepted structure pre-size + fire layout; sanction drift check → incomplete, rejected submissions → checklist test; drift fixture | Not re-examined in this review | The mechanism itself is changed: the sanction set is gated on a sanction information checklist after P5, not on LOD 300 (F-117). §7.2, ADR-040 |
| RB-05 | High | LOD 350 derivation assumes models nobody produces | Designed | Consultant import primary; pre-size as proposals; authoring later; derive only interfaces; honest "no services model" message → false claims of coordination → import tests; panel message test | Not re-examined in this review | The mechanism is changed: three consultant paths, no format named primary (F-120, F-106). §7.3, §13, ADR-039 |
| RB-06 | High | DBOS tables hold content outside fence and erasure | Designed | As RA-08 → leak and erasure gap → FF-36 | Partly | As RA-08 (F-072). ADR-013 |
| RB-07 | High | Person scope crosses offices; firm lessons break project sealing | Designed | Office fence; person-in-office; promotion by a person with redaction; source visible only to admins → client data leaking between projects → leak test; redaction test | Not re-examined in this review | Plan 08's three scopes stand until a named change (F-090). §8.6 |
| RB-08 | High | Agents lock people out | Designed | No hard locks on people (INV-25); stale marking; re-base or resolve at Gate B → loss of control → FF-37 | Not re-examined in this review | — |
| RB-09 | High | Approval screen can apply something else | Designed | Seal before Gate B; `proposal_hash`; dependency closure on keep-selected; re-execution and refusal at apply; summarised review of large diffs with statutory groups ticked → unseen change → FF-18 seal tests | Partly | "Keep selected" applied a state nobody built, checked or saw. It now appears only as a rebuilt, verified, sealed subset (F-070). §18.3, ADR-036 |
| RB-10 | High | Not designed for many parallel tasks; numbers disagree | Designed | One consistent default (4/32/64); grouped activity lane with counts and filters; watch one ghost at a time → unusable interface at scale; contradictory numbers → 32-task interface test; 100-task test load | Not re-examined in this review | Overtaken: 4 parallel tasks by default, 8 at most until measured; 32 and 64 only in a scale column (F-028, F-166). §1.3 |
| RB-11 | High | Rule expression language cannot be built | Designed | CEL subset + EBNF; typed function catalogue; `bind`/`for_each`/`check`/`report`; exact UNIQUE lint; FAR worked example (permitted vs actual) → ambiguous rules → FF-27; parser tests | Not re-examined in this review | No verdict was given on the fix, but this review found the language cannot yet express two ordinary UP rules and that its worked example is wrong (F-131, F-136). §9.1, §9.2, ADR-022 |
| RB-12 | High | Fire and life-safety rules graded advisory | Designed | Severity from the adoption chain; lint refuses statutory sources without adoption status → fire rules shown amber → lint test; UP fire fixture | Not re-examined in this review | ADR-023 is kept by every reviewer; the national-code wording changes (F-130). §9.3 |
| RB-13 | High | Parameters cover the run, not the design | Designed | Typed design-intent schemas per profile; stored intent; parameter panel → designs not steerable by parameters → intent schema tests; re-run delta test | Not re-examined in this review | — |
| RB-14 | High | Evaluation not affordable | Designed | Tiers E0 (replay, free, every change), E1 (k=1 on profile change), E2 (pass^3 at release) → skipped evaluation → FF-28 | Partly | "Every task passes pass^3" cannot be met honestly. Regression set and capability set; threshold written first (F-077). §8.7 |
| RB-15 | High | Components not in equal depth | Partly | Chapters 10–17 (views, quantities, site, interop, rendering, collaboration, fabrication, accounts) each with components, runtime view, failures, checks, open items → thin areas built ad hoc. **Open**: these chapters are shorter than agents and data, by design; each gets a full specification at its work package | Not re-examined in this review | The Opus edition's own "Partly" stands. |
| RB-16 | High | Too heavy for one owner locally | Designed | Profile L: one Rust process, typed policy module, filesystem storage, journal + run viewer, lighter fitness tiers → stalled delivery → same invariant tests in both profiles | Does not hold | The "light" local profile still had a Rust node, a separate approvals process and branch workers. Local only now; one library in the Python server (F-029, F-018). §4, ADR-008, ADR-037 |
| RB-17 | High | Order of work does not fit the owner's priorities | Designed | Re-ordered roadmap: hygiene, core fixes, single agent with gates, rules + UP, fan-out + memory + BP1; WebGPU and model split later → value late → roadmap review with owner | Not re-examined in this review | No verdict was given on the fix, but this review found the re-ordered roadmap still served the architecture before a user (F-169). §25, ADR-047 |
| RB-18 | High | Crypto-shredding in the log conflicts with fingerprints and exports | Designed | As RA-07: `PiiRef` in the log; personal data resolved at export; erased shown as "[erased]" → broken replay/exports → FF-35; erasure + re-export test | Does not hold | As RA-07 (F-050). ADR-012 |
| RB-19 | High | Long waits + weekly releases keep old code running | Designed | Workflows end at gates (INV-16) → old code live for days → FF-19 | Partly | As RA-23 (F-071). ADR-013 |
| RB-20 | Medium | LangGraph verdict overstated | Designed | Fair comparison; interrupt vs crash recovery separated; four real reasons; "LangGraph on a durable runner" fallback; two-way trial; both size estimates → decision on wrong grounds → trial report | Partly | The engine was still treated as open. DBOS is the owner's choice; the fallback and the two-way trial are removed (F-081). §8.9, ADR-014 |
| RB-21 | Medium | Cost-cap promises cannot be met | Designed | Reservations; QA-15 restated; "no history" ranges → broken promises → cap test | Partly | As RA-18 (F-086). §8.3 |
| RB-22 | Medium | R1 defined by results known only after the run | Designed | Risk classes from action type and scope at plan time; result conditions at Gate B or apply → wrong auto-apply → classification tests | Partly | The lowest risk class was defined by place, so a standing grant could re-plan a level. It is now an allow-list of command types with no dependants (F-088). §8.1, ADR-017 |
| RB-23 | Medium | Missing human-only items | Designed | H-13 to H-22 added → silent automation of consequential acts → FF-18 | Not re-examined in this review | — |
| RB-24 | Medium | Derived 350 elements both "kept by a person" and automatic | Designed | Prepared automatically, kept only by a person (H-20) → contradiction → H-20 test | Not re-examined in this review | — |
| RB-25 | Medium | Undoing a run after others edited breaks the model | Designed | Run undo as validated group undo, all-or-nothing, dependants listed → broken models → undo test | Not re-examined in this review | — |
| RB-26 | Medium | Scope overlap undefined | Designed | Scope algebra: element set + region (levels × zones × classifications) → overlapping parallel tasks → overlap tests | Not re-examined in this review | — |
| RB-27 | Medium | Seven modes miss workflows | Designed | Nine modes (Coordinate, Quantities); lenses; dockable regions; inbox and history → missing workflows → S0-10 trial | Not re-examined in this review | Overtaken: the D-040 workspace is current; one proposal goes to the field study (F-153). §18.2, ADR-041 |
| RB-28 | Medium | Agent Studio and user skills dropped | Designed | Instruction skills (data) and scripted skills (code); Agent Studio restored in BP2 → lost plan-08 feature → skill sandbox tests | Not re-examined in this review | Placement changed: Agent Studio is in B4, as in plan 14 (F-184). §25 |
| RB-29 | Medium | "No numeric fields" conflicts with agents choosing numbers | Designed | Agents output parameters (inputs), never results; design-intent fields are typed inputs; results only as ResultRefs → contradiction → schema lint distinguishes inputs and results | Not re-examined in this review | — |
| RB-30 | Medium | Missing Pause, Take over, Redirect | Designed | All three in the activity lane and orchestrator → no steering → interface test | Not re-examined in this review | — |
| RB-31 | Medium | Agent memory can poison later runs | Designed | Unconfirmed label; planner excludes unconfirmed; promotion by a person → poisoning → INV-26 tests | Not re-examined in this review | — |
| RB-32 | Medium | Reassessment of the earlier analysis is shallow | Partly | Item-level changes for every affected IMP item; SR verdicts. **Open**: unaffected items are confirmed by group, not one by one | Not re-examined in this review | The Opus edition's own "Partly" stands. Its finding D10 on cross-project reports is withdrawn (F-183). §25.1 |
| RB-33 | Medium | Performance budgets incomplete for Indian office hardware | Designed | Reference machines RM-1/RM-2; QA-01b, QA-24, QA-25, QA-26 → slow on real laptops → FF-23 | Not re-examined in this review | Added to: a floor machine RM-0 and per-hop budgets (F-159). §1.2, §18.7 |
| RB-34 | Medium | MCP clients bypass agent safety | Designed | Off by default (H-19); quotas; summaries only; MCP proposals need first-party approval; no route to C18 → unsafe external automation → MCP approval test | Not re-examined in this review | The tool server for outside clients is deferred until an outside user asks (F-067, F-008). ADR-016 |
| RB-35 | Low | Revit lessons get one paragraph | Designed | Lessons table with problem, mechanism and Arcazar answer → repeated Revit mistakes → design review | Not re-examined in this review | — |
| RB-36 | Low | Diff shown by colour only | Designed | Patterns and glyphs; colour-blind simulation → inaccessible diffs → FF-25 | Not re-examined in this review | — |
| RB-37 | Low | Language coverage | Partly | Hindi second; Indic shaping; logical CSS; Indian number grouping. **Open**: Urdu and RTL are an owner decision (OD-11) | Not re-examined in this review | The Opus edition's own "Partly" stands; Urdu and right-to-left are deferred (F-164, O-19). §18.4 |
| RB-38 | Low | AI judge calibrated on too few samples | Designed | ≥ 50 samples; kappa with interval; disabled below 0.7; recalibrate on judge change → untrustworthy judge → calibration report | Not re-examined in this review | — |

## Appendix B. Fable 5.2 findings register

This appendix is new in this edition. It lists, in compact form, every finding of the Fable 5.2 review of the four Opus documents: the Snaptrude report (SVA), this blueprint, the agent workflow graphs (WG) and the plan improvement analysis (PIA). Six reviewers wrote 352 source items; merged, they are 186 master findings, F-001 to F-186. The full register, with the evidence, the source of each finding, the second-opinion result and the exact change, is `review_notes/00_master_findings.md`. This appendix is an index to it, not a replacement.

**Totals (measured by counting the register, 12 December 2026).**

| By severity | Count | | By decision | Count |
| --- | --- | --- | --- | --- |
| Critical | 17 | | Accept | 145 |
| High | 71 | | Adapt | 19 |
| Medium | 77 | | Reject | 1 |
| Low | 21 | | Defer-to-trigger | 11 |
| | | | Raise to owner | 10 |
| **Total** | **186** | | **Total** | **186** |

A second-opinion check re-examined part of the register: 20 findings were confirmed, 18 were corrected or refuted in part, and 148 were not re-checked. A correction is carried into the section that applies the finding, marked "Corrected on verification".

**Decision words.** Accept: the change is made as proposed. Adapt: a changed version is made. Reject: no change, with a reason. Defer-to-trigger: the cheap provision is kept now and the rest is built when a stated measurement asks. Raise to owner: the owner decides; work proceeds on a stated default. The ten raised findings, with others, form the owner items O-1 to O-21 in section 26.

**How to read the last column.** It names the sections of this blueprint that carry the change (top-level section numbers are the same as in the Opus edition; some sub-sections are renumbered). "SVA", "WG" or "PIA" means the change is also, or only, in that document. "—" means this blueprint does not change. The one-line wording is this appendix's own summary; the register's wording governs.


### B.1 Competition and positioning (17 findings, F-001 to F-017)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-001 | Critical | The comparison is with Snaptrude alone and calls trust "unclaimed"; Motif, Qonic and Autodesk contest it. | Accept | §0; SVA, PIA |
| F-002 | Critical | The Indian field is never examined; the real rival is the authority's scrutiny system plus AutoCAD habit. | Accept | §0; SVA, PIA |
| F-003 | High | "Prove every number" is not tested against a buyer; no market evidence exists. | Accept | §0, §25, §26 (O-4); SVA, PIA |
| F-004 | High | Three Snaptrude agent stories are blended into one product and its maturity is overstated. | Accept | §8 (first agent not sized to the claim); SVA |
| F-005 | High | "No room schedules" is wrong: Custom Program Sheets exist. | Accept | — (SVA) |
| F-006 | High | The Revit import table uses an out-of-date help article. | Accept | — (SVA) |
| F-007 | High | "No curtain-wall tool" is partly wrong; the LOD ladder rests on what the help centre omits. | Accept | — (SVA) |
| F-008 | High | An open tool server is listed as an advantage; rivals already ship one. | Accept | §8.5, §23 ADR-016; SVA, PIA |
| F-009 | Medium | Snaptrude pricing is incomplete and no India price is known. | Accept | — (SVA) |
| F-010 | Medium | Paraphrases are printed as quotations. | Accept | — (SVA) |
| F-011 | Medium | Version history is treated as absent though the home page claims it. | Accept | — (SVA) |
| F-012 | Medium | "Built on Babylon.js" is confirmed only for 2022. | Accept | — (SVA) |
| F-013 | Medium | Sources are called independent without caveats; nobody has used Snaptrude hands-on. | Accept | §25 (field study); SVA |
| F-014 | Medium | The raster-PDF finding carries too much weight. | Accept | — (SVA) |
| F-015 | Medium | The India gap is rated "Low" on a label the source does not support. | Accept | — (SVA) |
| F-016 | Medium | "The broadest browser design tool" is unsupported. | Accept | — (SVA) |
| F-017 | Low | Snaptrude is framed as the rich rival; Motif is better funded. | Accept | — (SVA) |

### B.2 System and data (28 findings, F-018 to F-045)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-018 | High | A second server stack in Rust is taken on before any measured need, reversing D-003 without record. | Raise to owner | §4, §5, §24, §23 ADR-008, §26 (O-3) |
| F-019 | Medium | Node leases and fencing tokens duplicate what the log key already guarantees. | Defer-to-trigger | §4, §6.3, §22, §23 ADR-002, App. A (RA-13) |
| F-020 | Medium | One process per branch and a memory-mapped snapshot contradict the storage design. | Accept | §4, §6.3, §6.6, App. A (RA-06) |
| F-021 | High | The blueprint names no provider and says PostgreSQL 17, against D-037 and D-067. | Accept | §1.4, §6.5, §21.1, §23 ADR-009 |
| F-022 | High | Clients keep acknowledged commands 10 minutes, but a restore may take hours. | Accept | §1.3 (QA-08, QA-09), §6.9, §23 ADR-033 |
| F-023 | Medium | Automatic epoch detection is not shown to work on the managed database. | Accept | §5, §6.9, §23 ADR-033 |
| F-024 | High | The C++ Manifold library is put into the fingerprinted core. | Adapt | §5, §23 ADR-060, §26, App. A (RA-17) |
| F-025 | Medium | "Own engine with salsa semantics" is two large builds in one line. | Defer-to-trigger | §5 (`core.graph`); PIA |
| F-026 | Medium | The native-versus-WebAssembly test misses several sources of difference. | Accept | §1.3 (QA-10), §5, §22 |
| F-027 | Medium | Jobs must read across projects though no role may; weekly full recompute costs too much. | Accept | §6.3, §6.4, §6.5, §22, §23 ADR-010, App. A (RA-01) |
| F-028 | Medium | The scale numbers are not derived and disagree. | Adapt | §1.3 (QA-05, QA-06, QA-06b) |
| F-029 | High | Machinery for offices and outages is designed before one user exists. | Defer-to-trigger | §1.4, §21, §23 ADR-037, App. A (RB-16) |
| F-030 | Medium | Five or six self-hosted observability systems for a team with no operator. | Defer-to-trigger | §4, §21.3, §23 ADR-045 |
| F-031 | High | The operations model assumes engineers; the owner does not write code. | Raise to owner | §21.2, §21.4, §26 (O-11, OD-10) |
| F-032 | High | Uploaded files are parsed on the server with no stated isolation. | Accept | §4, §13, §19.3, §23 ADR-059 |
| F-033 | Medium | Four invariants have checks that cannot enforce them. | Accept | §2, §22 |
| F-034 | Medium | DWG is promised with no library the licence rule allows. | Adapt | §10.6, §13, §23 ADR-057 |
| F-035 | Medium | Two policy engines; Cedar is given three arrival times. | Defer-to-trigger | §4, §5, §23 ADR-021 |
| F-036 | Medium | "Byte-identical re-export for ten years" depends on more than the archived program. | Accept | §1.3 (QA-23), §6.4 |
| F-037 | Low | Lines that disagree: snapshot bound, erasure days, incident roles, counts. | Accept | §2, §19.8, §21, §22 |
| F-038 | Low | Tiering old change sets to object storage is a second storage path. | Defer-to-trigger | §6.5 |
| F-039 | Low | A simpler sum could replace the Merkle fingerprint (rejected; noted only). | Reject | §6 (one sentence), §23 ADR-038 |
| F-040 | Low | Missing: support access with consent, leaving-export, engine-version handshake. | Adapt | §6.7 (version handshake), §17.2, §21.4, §21.9 (go-live gate 12) |
| F-041 | Low | gitleaks gets security fixes only; Betterleaks is its successor. | Defer-to-trigger | §19.6 |
| F-042 | Low | Two unverified items can be closed; MinIO and Garage are ruled out. | Accept | §5, §26 (UV-4, UV-8) |
| F-043 | Low | Partial replicas, a CRDT library and weekly "bites" tests are carried before any need. | Defer-to-trigger | §1.3, §22, §23 ADR-003 |
| F-044 | Low | The length tolerance is changed with unknown effect on 71 tests. | Accept | §5 (1e-6 m kept) |
| F-045 | Medium | Library register changes are made without record. | Accept | §5, §13.1 |

### B.3 Security and compliance (20 findings, F-046 to F-065)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-046 | Critical | The public repository is unprotected today; controls claimed are off. | Accept | §19.6, §22 (FF-08), §23 ADR-001, §26 (O-17) |
| F-047 | Critical | The build agents can be steered by text a stranger posts on the public repository. | Accept | §19.6, §23 ADR-001, §26 (O-17) |
| F-048 | High | The approvals service trusts a session and a gesture no server can verify. | Adapt | §19.2, §18.3, §23 ADR-032, App. A (RA-02) |
| F-049 | High | The approval card shares an origin with the application; no Content Security Policy. | Adapt | §19.2, §21.1 |
| F-050 | High | Free text still writes personal data into the append-only log. | Accept | §2 (INV-23), §6.8, §23 ADR-012, App. A (RA-07, RB-18) |
| F-051 | High | Rotating a key erases nothing from backups; the two DPDP roles are not separated. | Accept | §6.8, §19.8, §20.11, §23 ADR-012 |
| F-052 | High | Retention numbers contradict the DPDP Rules and each other. | Adapt | §6.8, §19.8, §21.9 (go-live gates) |
| F-053 | High | Rule packs with quoted clauses, and the prompts, sit in a public repository. | Raise to owner | §9.5, §19.6, §23 ADR-056, §26 (O-9) |
| F-054 | High | ADR-001 voids all of D-001; the licence file says "confidential" on a public repository. | Raise to owner | §19.6, §23 ADR-001, §26 (O-10) |
| F-055 | High | Approval evidence is kept too short a time to defend an architect. | Adapt | §6.8, §19.8, §26 (O-15, OD-14) |
| F-056 | High | Shared logins will make the approval record false; passkeys assume authenticators offices may lack. | Adapt | §17.1, §17.4, §19.2 |
| F-057 | High | "Sign-out clears the cache" can destroy unsynced work. | Accept | §18.1 |
| F-058 | High | The quarantine leaks through free-text fields; hidden PDF text is not detected. | Accept | §8.5, §19.4, §23 ADR-044, App. A (RA-10) |
| F-059 | Medium | The incident runbook omits CERT-In reporting. | Adapt | §21.4 |
| F-060 | Medium | "WCAG 2.2 AA on panels" is not a conformance claim. | Accept | §1.3 (QA-19), §18.4 |
| F-061 | Low | OWASP agentic titles are paraphrased. | Accept | §19.4, §26 (UV-9) |
| F-062 | Low | Agent tokens last 15 minutes; tasks last hours. | Accept | §8.3, §19.1 |
| F-063 | Low | A separate approvals process on one machine separates nothing. | Defer-to-trigger | §4, §19.2, §23 ADR-032 |
| F-064 | Medium | Supply-chain gaps; no single list of what must be true before go-live. | Adapt | §19.6, §21.9 (go-live gates), §23 ADR-064 |
| F-065 | Low | GST, payment failures and insurance are omitted. | Raise to owner | §17.5, §21.4, §26 (O-18) |

### B.4 Agents and workflows (37 findings, F-066 to F-102)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-066 | Critical | A proposal that failed its checks could be applied with no person looking. | Accept | §2 (INV-28b), §8.1, §22 (FF-18), §23 ADR-051 |
| F-067 | High | Agent tools accept raw coordinates, so the model authors geometry. | Accept | §2 (INV-09b), §8.5, §22 (FF-18b), §23 ADR-050, ADR-016 |
| F-068 | High | The planner model writes its own checks, caps, budget and tier. | Accept | §8.0, §8.3, §23 ADR-049; WG |
| F-069 | High | Parallel work with merge is the wrong default for coupled building work. | Adapt | §8.3, §23 ADR-018, §26 (O-6), App. A (RA-12, RB-02) |
| F-070 | High | Merge order, breach blame and partial keep are decided by accident. | Accept | §8.3, §18.3, §23 ADR-018, ADR-036 |
| F-071 | High | DBOS recovery is version-scoped; an update strands in-flight workflows. | Accept | §8.3, §20, §22 (FF-19), §23 ADR-013 |
| F-072 | Medium | DBOS traps are not named: pickle, dead workers, retention, three job mechanisms. | Accept | §4, §8.3, §22 (FF-36), §23 ADR-013 |
| F-073 | High | A follow-on workflow keyed by approval ID cannot be retried; approvals never expire. | Accept | §8.3, §19.2, §20.4 |
| F-074 | High | The three concurrency limits are not implemented by the queue as written. | Accept | §8.3, App. A (RA-33); WG |
| F-075 | High | Role-bound decisions are not bound to a role; two professional roles are missing. | Adapt | §15.2, §19.2, §22 (FF-18), §23 ADR-053 |
| F-076 | High | Decisions that apply changes are not tied to a sealed object. | Accept | §8.3, §23 ADR-036; WG |
| F-077 | High | The release test "every task passes three times" cannot be met honestly. | Accept | §8.7, App. A (RB-14) |
| F-078 | High | A model decides facts that belong to packs, the site or a person. | Accept | §7.3, §8.0; WG |
| F-079 | High | The plan re-implements by hand the loop Pydantic AI's DBOS integration provides. | Accept | §8.3, §23 ADR-014, ADR-015, §26 (UV-1) |
| F-080 | High | The first agent system is specified at full scale before one agent run exists. | Adapt | §8, §25, §23 ADR-048; WG |
| F-081 | High | The workflow engine is still treated as open; the owner chose DBOS. | Accept | §0, §8.9, §23 ADR-014, §26 (OD-2) |
| F-082 | Medium | The code skeletons have defects. | Accept | — (WG) |
| F-083 | Medium | Timeouts and retries are not what the tables say. | Accept | §8.3; WG |
| F-084 | Medium | "Runs finish on their starting version" contradicts the follow-on rule. | Accept | §8.3, App. A (RA-22) |
| F-085 | Medium | Replay is mis-specified; nothing can click the gates in live tests. | Accept | §8.7 |
| F-086 | Medium | Reserving maximum output starves runs; a refused reservation kills. | Accept | §8.3, App. A (RA-18, RB-21) |
| F-087 | Medium | No handling for refusals, truncation or long contexts. | Accept | §8.3; WG |
| F-088 | Medium | The lowest risk class is defined by place, so a grant could re-plan a level. | Accept | §8.1, §23 ADR-017, App. A (RB-22) |
| F-089 | Medium | Two grant conditions rest on the orchestrator's own claims. | Accept | §8.1, §23 ADR-031 |
| F-090 | Medium | Memory is built before there is anything to remember. | Defer-to-trigger | §8.6, §23 ADR-019, ADR-020 |
| F-091 | Medium | The example full-automation run outlives its grant; provisional work is never cancelled. | Defer-to-trigger | §8.1, §20.8, §23 ADR-035 |
| F-092 | Medium | Numbers read by a model are confirmed through a summary card. | Accept | §8.3, §12.4; WG |
| F-093 | Medium | Hidden choices at the option stage: unstated weights, silent relaxation. | Accept | — (WG) |
| F-094 | Medium | Everything is executed three times; nothing is measured. | Accept | §8.3 |
| F-095 | Medium | "Fixed" in Appendix A means designed, not proven. | Accept | App. A |
| F-096 | High | Three "graphs" are core functions drawn as workflows. | Accept | §8.0; WG |
| F-097 | Medium | No way back from an escalation; failures end at an operator who does not exist. | Accept | §8.3; WG |
| F-098 | High | Autonomy tiers contradict themselves; a slider is the wrong control. | Adapt | §7.6, §8.1, §18.2, §23 ADR-017, §26 (O-14) |
| F-099 | Medium | The agent roster is replaced without record. | Accept | §8.4 |
| F-100 | Medium | The PIA's agent design disagrees with the blueprint. | Accept | — (PIA) |
| F-101 | Low | Subagent guidance is mis-quoted. | Accept | §8.3 |
| F-102 | Low | DBOS on the owner's Windows machine is not confirmed. | Accept | §8.9, §26 (U-20) |

### B.5 Graph defects (13 findings, F-103 to F-115)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-103 | Critical | The orchestrator loop and the stage graphs do not fit together. | Accept | §8.0, §8.3, §23 ADR-049; WG |
| F-104 | Critical | The master pipeline's routing is undefined in six places. | Accept | §8.3, §23 ADR-035, ADR-049; WG |
| F-105 | High | Approvals and issues are not bound to checked, sealed content. | Accept | §10.4, §11, §16, §23 ADR-058; WG |
| F-106 | High | The clash-fix loop cannot run on read-only consultant models. | Accept | §7.6, §13.3, §15.3, §23 ADR-039; WG |
| F-107 | Medium | The orchestrator graph has its own defects. | Accept | — (WG) |
| F-108 | Medium | Memory writes run outside the tenant fence. | Accept | — (WG) |
| F-109 | Medium | Pack-update holes: exports open during an update; outage treated as forgery. | Accept | §9.5; WG |
| F-110 | Medium | Unverified numbers can reach an issued cost report. | Accept | §11; WG |
| F-111 | Medium | Document-graph defects. | Accept | §10.7; WG |
| F-112 | Medium | A dead end in the submission graph. | Accept | — (WG) |
| F-113 | Low | Routers defined as "no I/O" write state. | Accept | — (WG) |
| F-114 | Medium | The per-graph lists hold further faults. | Accept | §12 (cut-and-fill out of P1); WG |
| F-115 | Medium | Fourteen stages in one table, twelve in the run definition. | Accept | §7.2, §8.3 |

### B.6 Pipeline, LOD and domain (14 findings, F-116 to F-129)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-116 | High | One state rulebook is assumed; UP has at least two regulatory families. | Accept | §7.5, §9.4, §12, §23 ADR-054 |
| F-117 | High | The sanction set is gated behind LOD 300, against the bye-law and the fee stages. | Accept | §7.2, §7.6, §23 ADR-040 |
| F-118 | High | The submission checklist omits much that the bye-law requires. | Accept | §7.2, §7.5, §10.6 |
| F-119 | High | The fire branch tests height only. | Accept | §7.2, §7.5, §23 ADR-040 |
| F-120 | High | "Consultants send IFC" is called primary though it was never established. | Adapt | §3, §7.3, §13.2, §23 ADR-039 |
| F-121 | High | No way to draw electrical and plumbing layouts until full services modelling. | Accept | §7.4, §7.6, §23 ADR-066 |
| F-122 | High | Several LOD labels claim more than is there. | Accept | §7.1, §7.4, §23 ADR-024 |
| F-123 | High | The phases stop where no paying job is complete. | Accept | §0, §7.6, §25, §23 ADR-047 |
| F-124 | Medium | The approval route is only a note, though it decides sheets and signatory. | Accept | §7.5 |
| F-125 | Medium | The pre-sizer assumes a concrete frame; soil and seismic inputs are missing. | Accept | §7.3 |
| F-126 | Medium | The stage table follows RIBA more than the Council of Architecture. | Accept | §7.2 |
| F-127 | Medium | "Super built-up" has no legal definition. | Accept | §7.6, §9.2 |
| F-128 | Medium | The envelope depends on site facts the model does not hold. | Accept | §7.5, §9.4, §12.3 |
| F-129 | Medium | Needs of ordinary Indian practice are missing. | Adapt | §7 (India items by phase), §25 |

### B.7 Rules (10 findings, F-130 to F-139)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-130 | Critical | The national code is misnamed and misapplied. | Raise to owner | §9.1, §9.3, §9.6, §23 ADR-046, §26 (O-1) |
| F-131 | Critical | The rule language cannot yet write real UP rules. | Accept | §9.1, §9.2, §23 ADR-022 |
| F-132 | Critical | Rule-value confirmation is unguarded. | Accept | §9.5, §18, §23 ADR-055 |
| F-133 | High | The any-city rule sheet is replaced by packs without record. | Raise to owner | §9, §23 ADR-022, §26 (O-2) |
| F-134 | High | One rounding mode is promised; the law states none. | Accept | §9.1, §9.2 |
| F-135 | High | A rule cannot return "allowed, subject to payment or approval". | Accept | §9.2, §9.3, §23 ADR-023 |
| F-136 | Medium | Both examples that define the pack format are wrong in substance. | Accept | §9.1 |
| F-137 | Medium | One worked example proves one path. | Accept | §9.4 |
| F-138 | Medium | "A later date wins" is wrong for plots allotted earlier. | Accept | §9.4, §12, §23 ADR-006 |
| F-139 | Low | The issue block for statutory breaches changes plan 02 and D-100, half recorded. | Accept | §2 (INV-22), §9.3, §23 ADR-023 |

### B.8 Drawings, quantities, fabrication (8 findings, F-140 to F-147)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-140 | Critical | A portal submission set is promised though nobody has seen the portal's file rules. | Accept | §3, §7.5, §10.6, §13.1, §23 ADR-057 |
| F-141 | High | A tender BOQ in India is more than a take-off of modelled architecture. | Accept | §11, §23 ADR-065 |
| F-142 | High | The reinforcement schedule cannot be produced from the stated inputs; wrong signer. | Raise to owner | §16, §23 ADR-043, §26 (O-5) |
| F-143 | High | There is no review screen for a proposed drawing set. | Accept | §10, §18 |
| F-144 | High | Issuing has no designed dialog and no "not checked" statement. | Accept | §10.4, §18, §23 ADR-058 |
| F-145 | Medium | The drawings design is thin on what a working set carries. | Accept | §10.2 to §10.5 |
| F-146 | Medium | Revisions are per set; no transmittal; no pre-flight. | Accept | §10.4 |
| F-147 | Low | Small label errors (classification, a delta, "shape code", revision names). | Accept | §7.4, §10.4, §16.3, §16.7 |

### B.9 Interface (18 findings, F-148 to F-165)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-148 | Critical | The approval design would train people to click through. | Accept | §8.1, §18.3, §19.2, §20, §23 ADR-052 |
| F-149 | High | Gate modes are removed while the text says "kept". | Accept | §7.2, §18, §23 ADR-052 |
| F-150 | High | No change-impact surface after a direct edit. | Accept | §18.5 |
| F-151 | High | No fast path for a fix the core can compute. | Accept | §18.5, §23 ADR-062 |
| F-152 | High | The layout does not fit the reference laptop. | Accept | §1.2, §18.2 |
| F-153 | High | Three layouts exist; the approved one is not mentioned. | Raise to owner | §18.2, §18.8, §23 ADR-041, §26 (O-8) |
| F-154 | High | A lens is a fourth overlapping concept with no rules. | Accept | §10.2, §18.2, §23 ADR-041 |
| F-155 | Medium | The parameter panel commits before it previews. | Accept | §18.5 |
| F-156 | Medium | Counters and the step strip are specified for show. | Accept | §18.5 |
| F-157 | Medium | Markers and clashes have no stable identity. | Accept | §13.3, §15.3, §18.5 |
| F-158 | Medium | Colour meanings collide; coloured grounds contradict plan 09. | Accept | §18.5 |
| F-159 | Medium | The edit budget has no split; no cold-load budget or browser list. | Accept | §1.2, §1.3, §18.7 |
| F-160 | Medium | No path for a machine with no graphics acceleration. | Accept | §18.1, §23 ADR-025 |
| F-161 | Medium | Four linked windows became two panes without a decision. | Accept | §18.2 |
| F-162 | Medium | A phone can sign what it cannot show. | Accept | §18.3, §19.2, §21.1 |
| F-163 | Medium | No feet-and-inches input and no square yards. | Accept | §18.4 |
| F-164 | Medium | Language effort is aimed at interface translation, where need is unproven. | Adapt | §18.4, §26 (O-19) |
| F-165 | Low | "Plan tilts into 3D" is an animation with no task behind it. | Accept | §18.5 |

### B.10 Product and economics (2 findings, F-166 to F-167)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-166 | High | Costs are estimates built on the heavy design; two models disagree. | Raise to owner | §1.3 (QA-16), §17.3, §23 ADR-063, §26 (O-7) |
| F-167 | High | No evidence from any user exists. | Accept | §25, §23 ADR-064 |

### B.11 Roadmap, process and consistency (19 findings, F-168 to F-186)

| F-ID | Severity | Finding in one line | Decision | Section changed |
| --- | --- | --- | --- | --- |
| F-168 | Critical | There are three roadmaps and none is the roadmap. | Accept | §0, §7.6, §24, §25, §23 ADR-047 |
| F-169 | Critical | The order of work serves the architecture, not a paying user. | Accept | §21, §25, §26 (O-4) |
| F-170 | Critical | Nobody measured the pace; sizes do not sum to the stated months. | Accept | §25 |
| F-171 | Critical | "Evolve, don't restart" rests on wrong figures and a self-defeating order. | Accept | §0, §24, §23 ADR-028, §26 (OD-1) |
| F-172 | Critical | Nothing built has been tried hands-on by the owner. | Accept | §24, §25 (B0.13) |
| F-173 | High | The self-audit, the feasibility report and the B0.6 to B0.9 order are dropped. | Accept | §22, §25 |
| F-174 | High | Rules and agent are reversed; the design graph arrives after the rules. | Accept | §25 |
| F-175 | High | Scope grows where the plan deferred, with no decision. | Adapt | §7.6, §16, §25 |
| F-176 | High | Three module naming schemes with no map. | Accept | §4, §5, §24.1, §23 ADR-061 |
| F-177 | High | Process proposals add weight: metrics, a mutation gate, a second ADR system. | Accept | §9.6, §22, §23 ADR-029, ADR-030, §26 (O-20) |
| F-178 | High | Owner inputs that block the first product are scheduled by no one. | Accept | §25, §26 (O-16) |
| F-179 | Medium | Contradictions inside the blueprint (job queue, `viewport3d`, tiers, stage count). | Accept | §24.0, §24.1 |
| F-180 | Medium | Identifiers collide across the documents. | Accept | All sections (one ID scheme) |
| F-181 | Medium | Smaller plan items are lost. | Accept | §25 |
| F-182 | Medium | The list of superseded decisions is too short. | Accept | §26 (O-21, OD-15) |
| F-183 | Medium | Cross-project reports are misread. | Accept | §25.1 |
| F-184 | Medium | Features are placed in different phases by different documents. | Accept | §25 |
| F-185 | Low | Slips in the PIA. | Accept | — (PIA) |
| F-186 | Low | Items checked and found consistent. | Accept | none |
