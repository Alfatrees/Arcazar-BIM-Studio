---
id: PLAN-12
title: "Build plan"
type: plan
section: 12
status: approved
owner: Prakash
updated: 2026-12-25
summary: "The one roadmap: phases B0 to B6 by design stage and level of development, exit tests, every work package, starting scope, method, risks, decisions that are the owner's, deferred items, numbers, timing, owner inputs, go-live gates and the first work packages in detail"
read_when: "Planning a phase, choosing the next package, or checking what a phase must deliver"
source: "Arcazar BIM Studio - Core Development Plan.html, section 12; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179)"
editable_by_agent: with a decision record (D-179)
---
# 12 Build plan

This is the one roadmap. The web application is built in six phases, B0 to B5; mobile is the seventh, B6. Every phase ends in a complete job an architect can use, tried hands-on by the owner, and an exit test. The first paid product arrives with B1. There is no other list of work: the status files in `docs/status/` follow this one, and the phase briefs in `docs/phases/` repeat it phase by phase.

Decisions that shaped this version: D-103 (the plan adopted), D-104 (the order of B0), D-105 (isolation forced on every table), D-106 (what counts as an instruction), D-107 (acceptance and the try-out), D-108 (Delhi and outside assistants in B1), D-109 (our own geometry kernel, after a trial), D-110 (office accounts, share links and working together at the very end), D-111 (licence and public repository), D-112 (corrections against the code), D-113 (repository protections on). Amended on 23 December 2026 (D-179) for what was decided since: D-131 and D-150 (a lighter method, and the order after B0), D-145, D-148 and D-153 (checks that wait hold back no package), D-156 (governing bye-laws), D-166 (the agent team on our own queue), D-172 (repairs before new parts).

## 12.1 Design track and build track: phase by design stage and level of development

These are different things with different clocks. A design stage is something an architect goes through on every project, in days or weeks. A build phase is something we go through once, in months, to make that capability exist.

- **Design stages** (used on every project): P0 to P13. A pipeline run covers P0 to P11. P7 (statutory submission) follows P5, gated on the sanction information checklist. P12 and P13 are person-led stages with documents. Plan 02's three stage gates stand (SG-1 to SG-3), with gate modes Off, Advisory and Required.
- **Build phases B0 to B6** (done once): the order in which we develop the application: foundations first, then one group of design stages at a time on the web, then mobile.

Each build phase ends where a Council of Architecture (CoA) fee stage ends. LOD (level of development) is a label a named person assigns at a gate. The software reports "information completeness" against Arcazar's own checklists for each deliverable (concept, preliminary, sanction, tender, construction, as built). A pre-size is LOD 200. LOD 350 means derived penetrations and sleeves only. (The CoA stages are from the Council's conditions of engagement; the current official text is *unverified*, U-30.)

### How the tracks meet

Read across a row to see what a build phase delivers, and at which level of development.

| Build phase | Complete job at the end | LOD 100 | LOD 200 | LOD 300 | LOD 350 | LOD 400 |
| --- | --- | --- | --- | --- | --- | --- |
| **B0** | None for a paying user. Internal proof, tried by the owner. | Plot, envelope, elements; the governing bye-laws of Uttar Pradesh | Schematic room plans (not LOD 200) | — | — | — |
| **B1** (CoA 1–3) | Feasibility report and preliminary design set | Massing options, sun and shadow, area-rate estimate, FAR obligations | Plans with cores and typical floors as scaled vector PDF; no "super built-up" | — | — | — |
| **B2a** (CoA 4) | Sanction set, up to 15 m and four storeys, not special buildings, after the portal spike | As B1 | 3D raise; engineer-accepted frame and footing sizes (label 200); sanction service lines; existing / proposed / demolished status; statutory forms; sections, elevations, sheets | — | — | — |
| **B2b** (CoA 5, part) | Architectural working drawings and tender BOQ for a small building | As B2a | As B2a | Typed architecture, details, schedules; layout-tier electrical and plumbing; BOQ with declared items, formwork, steel allowance, rate build-up | — | — |
| **B3** (CoA 5, complete) | Full tender set for a consultant-led building; sanction set for taller and special buildings | As B2 | As B2 | Consultant information by referenced sheets, underlay-and-confirm or IFC; IFC export; renders | Clash list where 3D discipline models exist | — |
| **B4** | A coordinated model, by one person with consultants' files | As B3 | As B3 | Structure pre-sizing and review; any two accepted disciplines coordinated | Derived penetrations and sleeves; clash loop to zero for authored elements; BCF issues for imported ones | Fabricator models checked, only if supplied |
| **B5** | Tender-ready delivery; services authored last; completion set; the BBS draft; then office accounts, share links and comments by others | As B4 | As B4 | Services authoring (D-041) | Clash loop for authored services | Rebar from the engineer's detailed data; "BBS draft for checking"; cutting plan (on its entry conditions) |
| **B6** | The same work, followed and directed from a phone | — | — | — | — | — |

*Rows are the build track. Earlier stages keep improving in later build phases as libraries, rule packs and agents grow.*

The high-rise line is shown both ways wherever it matters: 15 m in UP law (bye-laws §10.1.3, citing NBC 2016); 24 m in NBCS 2026 Part F, which is voluntary (D-103, FO-1).

## 12.2 Build phases

Seven phases. B0 to B5 build the web application. B6 takes it to mobile once the web application works. B0 ends in a working slice tried by the owner; B1 is the first paid product, a site and concept studio. B2 is split into B2a (the sanction set) and B2b (working drawings and the tender BOQ).

### Rules of the roadmap

1. **One list.** The phase names are B0 to B6. A roadmap item is a work-package id (B0.13, B1.4). The list is kept here, in the phase briefs `docs/phases/B0.md` to `B6.md`, and in one status file per phase in `docs/status/`.
2. **Precedence.** Plan files and the decision log stand until a decision record changes them. The architecture (`docs/core-build-plan/15-architecture.md`) governs how things are built; the agent workflow graphs (`docs/core-build-plan/16-agent-workflow-graphs.md`) follow it; the improvement register (`docs/core-build-plan/17-improvement-register.md`) is an input to both and names the package that holds each improvement.
3. **Each phase ends with a complete job an architect can use**, tried hands-on by the owner, and with an exit test. The exit tests are the original wording of this plan, with the added lines shown.
4. **Each phase ends where a Council of Architecture fee stage ends** (§ 12.1).
5. **A foundation change enters only with a confirmed fault or a measured need**, in the package that needs it.
6. **Every item is sized two ways:** agent days, and owner hours to try it plus named outside inputs. The calendar is planned from the second.
7. **Fixes to anything already built come before new parts** (D-104).
8. **Every package that changes a screen carries a short try-out script**: five to ten steps, about ten minutes, written with its specification (D-107). Built and checked work waiting only for that try-out is "in review", not "done". The try-out may be run by Claude in a browser session of five to ten minutes, as a person would: only on-screen controls, every feature the package touches, and the layout, with each step's result, the numbers checked by hand calculation and screenshots of any fault in the package log. A package leaves "in review" when that try-out has passed: every step can be done, and no critical or high fault is open in its own scope. The owner may try any package at any time; what he finds is logged as a fault (D-121 item 1). There is no cap on the number of packages waiting for a try-out (O-13 answered, D-121 item 2). A package may start when every package it depends on is done, or in review and waiting only for the try-out, a go-live check, a key check or an owner check (D-107, D-114, D-145, D-148, D-153). Owner checks still hold back the phase gate (rule 14); go-live and key checks do not.
9. **Re-plan at the end of each phase from measured speed** (D-039). No other calendar promise is made.
10. **Work-package numbers.** B0.1 to B0.12 exist. B0.13 to B0.17 are fixed by D-104, B0.18 by D-120, B0.19 by D-152, B0.20 by D-156, B0.21 by D-156 and D-165, B0.22 and B0.23 by D-172, B0.24 to B0.26 by D-191, B0.27 by D-197, and B0.28 and B0.29 by D-198. A number is a name, not a place in the order: § 12.3 gives the order. Packages in B1 to B6 are a provisional list, given so that every improvement and every old roadmap item has a destination. `/phase-plan` writes each phase's specifications when the phase before passes its phase gate (rule 14), and may renumber, merge or split them then; none is dropped without the owner's decision. Each package has its own specification, built module by module, one pull request per module (D-066).
11. **Non-code tracks** run beside the packages and are not packages: the field study, the portal spike, the lawyer's work, and the dated owner-input list (§ 12.12).
12. **One person per account until B5.10** (D-006, D-110). Everything for several people in one office (office accounts, share links, comments and review by others, live co-editing) is the last group of B5, after the complete pipeline has worked with one account, tested hands-on on this computer over an extended period. The data already carries the account and the project on every record, so adding offices later needs no rebuild.
13. **Skip and return holds always, from B0.** Any stage can stay empty; its status reads "not done", never "error"; assumptions made in its absence are marked.
14. **Phase gate (D-118).** A phase ends, and the next begins, only when every package of the phase is done, or is in review waiting only for go-live checks or key checks (D-145, D-148; owner checks do hold the gate, D-153), its exit test has passed, and the owner has used the phase's capabilities on real work in at least three sittings on three different days (for phase B0 they may follow each other on one day, D-202), with no serious fault left open. Faults found in a sitting are fixed in the same or the next session, inside their module, with a test (D-107). Packages inside a phase still end with their own try-out (rule 8).
15. **Order after B0 (D-150).** The packages of B1 and B2 are built in the stages below, not strictly phase by phase. No package, exit test or gate is dropped. A package of B2 that stands in stage 2 may start before the B1 exit; the exit tests of B1 and B2 are still run in full.
16. **Agent parity (D-150).** From B0.7 on, every new capability ships together as its command, its agent tool and a short skill.

| Stage | Packages | What exists at its end |
| --- | --- | --- |
| 1. Finish B0 | B0.23, B0.15, B0.9, B0.16 and B0.17 (built), then B0.24, B0.25 and B0.26 (D-191), B0.27 (D-197), and B0.28 and B0.29 (D-198) | The working slice of § 12.3 on a new screen, tried by real agents, and its exit test |
| 2. Plan to model | B1.4, B1.5, B1.8 (levels), B2.2, B2.3, B2.9 (wall types, columns at grid crossings), B2.13, the B2.6 prototype, B1.14 (chat panel and typed commands) | Plans with walls, openings and slabs on several levels; the exact 3D raised from them; one plan sheet and one section sheet, to scale; every figure traced |
| 3. First paid product | B1.1, B1.3, B1.6, B1.7, B1.9, B1.10, B1.11, B1.13, B1.19 (a short guided start), B1.20, B1.21 | The paid site and concept studio, on real plans and 3D; go-live |
| 3b. Right after go-live | B1.2, B1.12, the rest of B1.14 (voice included), B1.17, B1.18, the rest of B1.19 | Sun and shadow, document intake, voice, boards, offline work, onboarding |
| 4 to 9 | The rest of B2a, then B2b, B3, B4, B5, B6 | As planned |

**Order inside stage 2** (B0.17, D-190; changed by the owner, D-191: levels first, the chat panel after the walls). Each stands after what it needs:

| Place | Package | Comes after | What it waits for |
| --- | --- | --- | --- |
| 1 | B1.8, the levels | B0 exit | Only the phase gate of B0 (rule 14), as every package here |
| 2 | B1.4 Figure stamps | B0.14 (done) | May run beside B1.8 |
| 3 | B1.5 Stale marking | B1.4 | — |
| 4 | B2.2 Plan editor | B1.5, B1.8 levels | Reads `docs/records/B0/B0.16-report.md` § 3 first |
| 5 | B2.3 Walls, slabs, openings, and the 3D raise | B2.2 | — |
| 6 | B2.6, the prototype: one plan sheet, one section sheet | B2.3 | A library for projecting edges is tried first; its licence is read then |
| 7 | B2.9, wall types and columns at grid crossings | B2.3 | — |
| 8 | B2.13 Assisted tracing | B2.3 | The underlays of B1.8: that part is built with this package, since stage 2 lists only the levels of B1.8 |
| 9 | B1.14, what remains of the chat panel, and typed commands | B0.7 (built), B0.24 | The chat's place and form come with B0.24 |

**Nothing half built (D-191).** A capability is finished only when its command, its place on the screen with all its parameters, its agent tool and its skill are connected and tested together.

Stage 2 has precision gates, each with values from hand calculations: plan against 3D; section against plan; one area read three ways (plan, 3D, schedule); a sheet's printed dimensions against the model; browser against server; storeys stacked on hand-calculated G+3 and G+7 buildings (D-150).

**To settle when the specifications of stage 3 are written (D-179):** gate 8 of § 12.13 asks for the offline eight-hour test, and gate 5 for the sandboxed parsers and hidden-text detection. Their packages, B1.18 and B1.12, stand in stage 3b, after go-live. No gate is lowered: either those parts come forward, or the owner decides otherwise. Three dependencies have the same conflict. B1.13 depends on B1.12, and B1.20 and B1.21 on "all above", while B1.2, B1.12, B1.17, B1.18 and the rest of B1.14 and B1.19 stand in stage 3b. Proposal, to be decided then: B1.13 starts on typed briefs and spreadsheets (B0.15), without document intake; B1.20 depends on the packages of stages 2 and 3 and on whatever gates 5 and 8 need; the B1 exit test is run in full, after stage 3b.

### The phases and their exit tests

"Exit test" quotes this plan's original wording; "Plus" lines are added by the adopted roadmap (D-103), D-110 and D-112.

| Phase | What the architect can do at the end | Design stage and LOD | Plan 12's estimate | Exit test |
| --- | --- | --- | --- | --- |
| **B0 Foundations and first working slice** | Enter a plot in Uttar Pradesh; see whether the use is permitted, and the rules with their clauses; see the envelope and permissible area; fit a programme; plan rooms; get a feasibility report in which every number can be traced; ask the agent team for work and keep or discard the result (D-166); see the self-audit list with "Fix and report". Not for outside users. | Design stages P0 to P3 in part. Schematic plan (not LOD 200). | 2.5 to 3.5 months | "Five reference sites give envelopes and permissible areas that match a hand calculation, both by hand and in an unattended agent run. Every value on a researched rule sheet shows its source. Planted faults are caught by the self-audit. No project can read another." Plus: the test runs on this computer, not a deployed copy (D-061, D-112); the owner has tried B0.5, B0.11, B0.12 and each later package hands-on; the two worked UP rules pass; the agent spike has run on the owner's machine (done 22 December 2026, D-166); every table holding account or project data has forced row-level security (D-105). |
| **B1 Site and concept studio: first paid product** | Pay for the site and concept studio: site context, sun and shadow, options compared, feasibility report, preliminary design set (scaled vector plans, site plan, area statement, FAR statement with any purchasable-FAR charge, approval-route note, area-rate estimate), client presentation as boards and PDF. One person per account; offline work. | CoA stages 1 to 3. Design stages P0 to P4. LOD 100 massing; plans with cores and typical floors as scaled vector PDF (label 200). | 4.5 to 6 months | "Three real sites of different shapes give envelopes and areas that match a manual bye-law calculation, an unattended run produces compared options and a report, a planted application defect is repaired through the pipeline, and the first customers have paid." Plus: every go-live gate of § 12.13 is met; the field study has run once. |
| **B2a Plans, drawings and quantities: sanction set** | Produce a sanction set for buildings up to 15 m and four storeys that are not special buildings, as vector PDF and the format the portal spike proves. | CoA stage 4. P5 and P7. Engineer-accepted frame and footing sizes (label 200). | 5 to 7 months for B2 | "A set fit for concept approval opens in AutoCAD with no clean-up, three working architects can draft and edit a floor without help, and wall, floor and finish quantities match a hand take-off." Plus, for B2a: the portal spike has passed with a real upload by a licensed person; the sanction information checklist is met. |
| **B2b Plans, drawings and quantities: working drawings** | Produce architectural working drawings and a tender BOQ for a house or small building, with the architect's own electrical and plumbing layouts and consultants' sheets in the register. | CoA stage 5 in part. P6 and P10. LOD 300 architecture. | (within B2) | The B2 test above, applied to the working-drawing set and the BOQ. |
| **B3 3D BIM, the full element library and render studio** | Work in 3D; exchange with consultants by referenced sheets, underlay-and-confirm or IFC; export IFC; render; produce a full tender set for a consultant-led building and the sanction set for buildings over 15 m and special buildings. | CoA stage 5 complete. LOD 300 with consultant information; a clash list where 3D discipline models exist. | 6.5 to 7.5 months | "Quantities for one real building match a manual take-off within an agreed tolerance, and its IFC opens cleanly in Revit." |
| **B4 Structure, review and coordination** | Model the structure and review it with the engineer; review with consultants through exchanged files; coordinate any two accepted disciplines; derive penetrations and sleeves. Still one person per account (D-110). Services consultants' files come in as references (D-041). | LOD 350 as "derived penetrations and sleeves"; clash loop to zero for authored elements, issues (BCF) for imported ones. | 4 to 5.5 months | "One floor coordinated with every clash between structure, architecture and the consultants' reference files reported, through a full review cycle with a real consultant." The consultant takes part through exchanged files (BCF, IFC, PDF). |
| **B5 Delivery, estimation, studio rendering, building services, then working together** | Deliver a tender-ready package with cost plan and 4D programme; author building services last of the design work (D-041) and run the clash loop on them; produce the completion and as-built set; a "BBS draft for checking"; then, as the last group of the web application, office accounts and roles, share links, and comments and review by others (D-110). | CoA stage 5 to completion; P12 and P13 as person-led stages. LOD 350 for authored services. LOD 400 only as the BBS draft group. | 4.5 to 6.5 months, then continuing | "A tender-ready package a consultant accepts without redrawing, and then one floor with mechanical, electrical, plumbing and fire layers routed and clash-checked." Plus, for the BBS group: its four entry conditions. Plus, for the last group: the leak suite passes with two offices and with roles, after passing with two separate accounts in every phase before. |
| **B6 Mobile application** | Use it on a phone: follow and direct a run, answer questions, choose between options for non-statutory decisions; voice; review on site. | — | 2 to 3 months, after the web application works | "A hands-free run from brief to compared options completed on a phone, and a review cycle completed on site." |

Notes on the table.

- **B2 is split into B2a and B2b.** The statutory drawings (CoA stage 4) come before working drawings (CoA stage 5), so the sanction set does not wait for LOD 300 architecture. The B2 exit test speaks of "a set fit for concept approval"; the concept drawing set is restored at design-track D3 (B1.10).
- **The first paid product is the B1 site and concept studio; the sanction set (B2a) is the second paid step.** This is the default of FO-4. No market evidence exists for either choice; no user has been asked; the field study is the test and its result may change the order (*unverified*, U-24).
- **The B0 and B1 exit tests say "unattended agent run".** In the agent team of B0 and in agent form 2 that run ends at a human gate: it proposes and a person keeps or discards (tiers T0 and T1). How "unattended" maps to the tiers is FO-14.
- **Scope added by name:** the completion and as-built set in B5; the "BBS draft for checking" in B5; office accounts, share links and comments by others as the last group of B5 (D-110). Services authoring stays last of the design work (D-041). Construction tracking stays deferred beyond B6.
- **Until the portal spike passes**, the claim for B2a is "sanction drawings as vector PDF and DXF for the licensed person to finish and file". No document says "portal-ready".
- B4 was named "Structure, review and collaboration" (D-041). Working together moved to the end of B5 (D-110), so the phase is now named for what it builds.

### Agent capability and autonomy by phase

| Phase | Agent capability | Autonomy tiers |
| --- | --- | --- |
| B0 | A supervised team: a supervisor, workers side by side, each on an option of its own, and checkers in code; one proposal, one approval (D-166). The person's own assistant connects by the same tools (D-148, D-170) | T0 Suggest and T1 Propose |
| B1 | Agent form 2, on the team of B0: a pipeline of stages as a code template with a tested `advance()`; decision points; PDF and deed intake through the quarantined reader; option branches in parallel (never merged) and read-only work in parallel | T0 and T1 |
| B2 | Agent form 3: stage workflows for layout, elements, documents and submission, sequential, with core batch commands. Merge by re-execution only for provably disjoint tasks with a measured gain | T2 may arrive: an allow-list of command classes with no dependants, after its entry conditions |
| B3 | Structure and services import paths as workflows | As B2 |
| B4 | The coordination workflow; Agent Studio | T3 (delegation grants; full automation on request) may arrive, after its entry conditions |
| B5 | Services authoring and reroute workflows; the fabrication workflow last | As B4 |
| B6 | A phone never Keeps a proposal with statutory changes, never Confirms a rule value, never Issues | As B5 |

### Roadmap dependencies

```
DIAGRAM: roadmap dependencies
Layout: columns B0 | B1 | B2 | B3 | B4 | B5 | B6 (left to right); one box per work package or phase job; a side lane at the top for owner inputs; a side lane at the bottom for spikes and studies; thick arrows for the critical path; dashed arrows for owner and outside inputs.
NODES
  B0.13: Isolation and project data (forced row-level security first; the project number; the server and core fixes) group: B0
  B0.18: Try-out repairs and the owner's sitting (D-119 repairs; D-121 layout; Claude's try-out of B0.5, B0.11, B0.12) group: B0
  B0.14: Model core, once (new core beside the old; log format; fingerprints; TextRef; graph slice; core.authority) group: B0
  B0.6: Rules for one authority (rule sheet; format-2 additions; two worked UP rules) group: B0
  B0.8: Feasibility report group: B0
  B0.19: Unfinished work and the tool queue (D-152) group: B0
  B0.20: Governing bye-laws, chosen from the site (D-156) group: B0
  B0.21: Annotations on the plan (D-165) group: B0
  B0.7: The agent team, on our own queue (D-166; T0 and T1) group: B0
  B0.22: Bye-law accuracy, small plots (D-172) group: B0
  B0.23: Screen foundation (D-172) group: B0
  B0.15: Programme import and the typed brief group: B0
  B0.9: Self-audit with Fix and report; the ready-to-submit agent group: B0
  B0.16: Solver trial, licence batch and a short wall trial group: B0
  B0-solid: B0.24 to B0.26, the new screen, real agents, faults and rules (D-191) group: B0
  B0-exit: the B0 exit test on this computer (five sites match; planted faults caught; no project reads another) group: B0
  P2M: Plan to model, stage 2 (B1.4, B1.5, B1.8 levels, B2.2, B2.3, B2.9 part, B2.13, B2.6 prototype, B1.14 chat) group: B1 and B2
  B1: Site and concept studio, first paid product (CoA 1-3; agent form 2; one person per account) group: B1
  B1-gates: Twelve go-live gates group: B1
  B2a: Sanction set, up to 15 m and four storeys (CoA 4) group: B2
  B2b: Working drawings and tender BOQ (CoA 5 in part; LOD 300 architecture) group: B2
  B3: 3D BIM, consultant exchange, IFC, renders (CoA 5 complete) group: B3
  B4: Structure, review, coordination (LOD 350 penetrations and sleeves; T3 on entry conditions) group: B4
  B5: Delivery, cost plan, 4D; services last (D-041); completion set group: B5
  B5-BBS: BBS draft for checking (four entry conditions) group: B5
  B5-together: Office accounts and roles, share links, comments by others (B5.10 to B5.12, last; D-110) group: B5
  B6: Mobile with voice group: B6
  IN-sitting: Owner may also try (D-121) group: Owner inputs
  IN-authority: UP authority, category, bye-law document group: Owner inputs
  IN-sites: Five sites with hand calculations group: Owner inputs
  IN-key: API key with spending limit; three briefs group: Owner inputs
  IN-lawyer: Lawyer's work (FO-15) group: Owner inputs
  IN-operator: Named operator (FO-11) group: Owner inputs
  IN-ltp: Licensed person for the portal upload group: Owner inputs
  IN-engineers: Two contractors and two structural engineers group: Owner inputs
  SP-agent: Trial of DBOS and Pydantic AI on the owner's machine group: Spikes and studies
  SP-portal: Portal spike (manuals, sample files, one real upload; decides the DWG route) group: Spikes and studies
  SP-field: Field study with five practising architects (now and at each phase end) group: Spikes and studies
  SP-solver: Layout solver trial (FO-13) group: Spikes and studies
  SP-kernel: manifold-rust trial (identical fingerprints native and WebAssembly; D-109) group: Spikes and studies
EDGES
  B0.13 -> B0.18 : "isolation first, then the try-out repairs" (critical)
  B0.18 -> B0.14 : "repair first, then rebuild once" (critical)
  B0.14 -> B0.6 : "rules built on the new core and graph slice" (critical)
  B0.6 -> B0.8 : "report needs rule results" (critical)
  B0.18 -> B0.19 : "the tools as repaired"
  B0.8 -> B0.20 : "one bye-law database for the rules and the report" (critical)
  B0.20 -> B0.21 : "figures of the governing bye-law in the labels"
  B0.20 -> B0.7 : "agents work under the governing bye-law" (critical)
  B0.20 -> B0.22 : "repairs before new parts" (critical)
  B0.22 -> B0.7 : "the agents' repairs rest on right figures" (critical)
  B0.7 -> B0.23 : "the panel and the options to compare" (critical)
  B0.22 -> B0.23 : "the Rules panel shows permitted or not first"
  B0.23 -> B0.15 : "new screens on the standard parts and the one layout" (critical)
  B0.7 -> B0.15 : "a typed brief becomes a programme"
  B0.15 -> B0.9 : "audit after agent runs, on the finished screens" (critical)
  B0.9 -> B0-solid : "made solid before B1 (D-191)" (critical)
  B0-solid -> B0-exit : "phase exit test" (critical)
  B0.14 -> B0.16 : "trial on the new core"
  B0.16 -> B0-exit : "solver report read; FO-13 decided"
  B0-exit -> P2M : "re-plan from measured speed (D-039)" (critical)
  P2M -> B1 : "then the first paid product (D-150)" (critical)
  B1-gates -> B1 : "all twelve before any outside person"
  B1 -> B2a : "first payment, then the sanction set" (critical)
  B2a -> B2b : "CoA stage 4 before stage 5"
  B2b -> B3 -> B4 -> B5 -> B5-BBS -> B5-together : "phase exit tests" (critical)
  B5-together -> B6 : "web application works first"
  IN-sitting -> B0.18 : "optional, D-121" (dashed)
  IN-authority -> B0.6 : "answered: Uttar Pradesh, byelaws 2025 (D-147)" (dashed)
  IN-sites -> B0.6 : "the acceptance check" (dashed)
  IN-sites -> B0-exit : "the exit test" (dashed)
  IN-key -> B0.7 : "key checks V9 and V11; blocks nothing (D-148)" (dashed)
  SP-agent -> B0.7 : "done 22 December 2026; our own queue chosen (D-166)"
  IN-lawyer -> B1-gates : "gate 9" (dashed)
  IN-operator -> B1-gates : "gate 11" (dashed)
  SP-field -> B1 : "tests what is sold first (FO-4) and the layout (FO-8)"
  SP-solver -> B1 : "options need the solver decision"
  SP-portal -> B2a : "must pass before any sanction-set work"
  IN-ltp -> SP-portal : "real upload" (dashed)
  SP-kernel -> B3 : "fallback behind the geometry port"
  IN-engineers -> B5-BBS : "entry condition" (dashed)
```

### What each phase builds, in full

Every package appears once. Sizes are *estimates, not measurements*, from six days of history (U-38). "Agent days" is building time by AI builders; "Owner" is the hands-on try-out time, plus the outside inputs the package waits for. Sizes for B2 to B6 are not estimated here: they are set in the re-plan at the end of the phase before, from measured speed (D-039).

#### B0 Foundations and first working slice

Built (B0.1 to B0.8, B0.10 to B0.14, B0.15, B0.18 to B0.23, B0.9, B0.16, B0.17) and to build (B0.24, and B0.26 to B0.29): see § 12.3. Deferred, with triggers (§ 12.8): a separate Rust authority service; leases; memory beyond full-text search; merged parallel work (B2 at the earliest); delegation grants (B4 at the earliest).

#### B1 Site and concept studio: first paid product

Deferred, with trigger: interface translation (the first paying office that asks); the scale deployment profile (measured load). Office accounts and share links are not in B1 (D-110).

| Package | What | Modules | Depends on | Agent days (estimate) | Owner try-out and outside inputs |
| --- | --- | --- | --- | --- | --- |
| **B1.1** Site facts and context | "Bring in context" as one action; datum; site facts on edges and plots; merge plots; KML, GeoJSON and CSV boundaries; the authority question | `server.context`, `core.site`, `web.map`, `web.plot` | B0 exit | 3 to 5 | 1 to 2 hours on a real site |
| **B1.2** Sun and shadow | Sun hours, shadow study, solar path; saved analysis views; indicative wind and noise overlays, labelled as such | `core.site`, `web.map` | B1.1 | 2 to 4 | 1 hour |
| **B1.3** Rule sheets for ten UP cities and Delhi | More of the governing bye-law database of B0.20 (D-156): the cities whose rules differ, the industrial authorities with regulations of their own (Noida, Greater Noida, Yamuna Expressway and others, D-162) and Delhi; the any-city sheet with community sheets and reuse; a reviewed UP plotted-residential pack; value confirmation where it bites; the A3 lint | `core.rules`, `data.rule_sheets`, `server.research`, `web.rules` | B0.6. Inputs: the ten cities and their authorities (O-2); official sources | 5 to 10 | 3 to 5 hours: the owner confirms values for sites he knows. This is content work and is the slowest part of B1 |
| **B1.4** Figure stamps and memo tables | `DerivedFrom` stamps on every figure; stated rounding and units; memo tables measured at 50,000 elements; rule results and rule values as edges of the graph (IMP-092, D-179) | `core.graph`, `core.model`, `server.reports` | B0.14 | 3 to 5 | Half an hour: "show the working" on three figures |
| **B1.5** Stale marking and the generator register | Declared reads and writes; loop check; stale list; regeneration waits for a person; pinned edits untouched | `core.graph` | B1.4 | 2 to 4 | 1 hour |
| **B1.6** Layout solver and core placement | Our own packer in the core (D-189), which fills the floor and lines walls up; repeated floors such as a hotel from templates; pack in envelope; stacking and blocking; pinned rooms fixed; the core's layout judge; cores before floor plans; Vastu as an optional scored preference set | `core.layout`, `core.planning`, `server.jobs` | B0.16, B1.5 | 5 to 10 | 2 to 3 hours on the owner's briefs |
| **B1.7** Options | Fan-out by the core and solver; option cards with core scores; what differs; promote; archive with reasons; shared or own programme | `core.layout`, `web.canvas`, `core.api` | B1.6 | 3 to 5 | 1 to 2 hours |
| **B1.8** Concept canvas and underlays | Split a mass into levels; live FAR; height lock; reference lines; detach a floor; PDF and image underlays with two-point calibration | `web.canvas`, `web.plot`, `core.layout` | B0 exit | 3 to 5 | 1 to 2 hours |
| **B1.9** Area statement, estimate and pro forma | Carpet and built-up with RERA companion areas and per-floor coverage; area-rate estimate; developer pro forma | `core.planning`, `core.cost`, `data.rates`, `server.reports` | B0.15, B1.7. Input: RERA definition verified | 2 to 4 | 1 to 2 hours against a hand calculation |
| **B1.10** Preliminary design set | Scaled vector plans with cores and typical floors; site plan; FAR statement with any purchasable-FAR charge; approval-route note; the concept drawing set at design-track D3; the CoA stage and client approval record | `core.drawings`, `server.reports`, `web.reports` | B1.3, B1.9 | 4 to 8 | 2 to 3 hours: would the owner hand this set to a client? |
| **B1.11** Approvals in three weights | Keep, Confirm, Issue (ADR-052); the proposal card; the approvals component draws the proposal from the sealed object; a signing component with its own key file, whose signature the authority verifies and cannot produce, and the control "Suggest or Propose" for each run (both moved from B0.7, D-179); CSP, Trusted Types, SRI, frame protection; stage gates with modes Off, Advisory, Required | `server.approvals`, `web.chat`, `web.shell` | B0.7 | 3 to 6 | 1 to 2 hours |
| **B1.12** Document intake | PDF, Word and deed intake through the quarantined reader in a sandboxed parser; values beside source crops; hidden-text detection; zero invented rows | `server.files`, `agents.runtime`, `agents.profiles` | B0.7, B0.15 | 3 to 6 | 1 to 2 hours on the three briefs |
| **B1.13** Agent form 2: the pipeline | The stage template and `advance()`; decision points; option branches in parallel; cost estimate on the plan card; the questions card and the life of a card; the caps, with pausing and raising; Pause, Redirect and Take over; recipes; hand back; Hindi and mixed input; clause lookup and full-text search as the agents' memory (moved from B0.7, D-179); the agent's visual self-check ("eyes"); the adapters for OpenAI, Google and OpenRouter (D-198) | `agents.runtime`, `agents.profiles`, `agents.evals`, `server.gateway`, `web.chat` | B1.11, B1.12, B1.7 | 6 to 12 | 3 to 4 hours: one full run from brief and plot to compared options |
| **B1.14** Interface additions | Impact popover; core fixes (ADR-062); command search and typed commands in the command line (D-045); sign-in for outside assistants of outside users (the tool server itself was built in B0.7, D-170; it stays off for outside users until one asks); chat and voice; history tab with restore; feet-and-inches entry in every field (typed plots have it since B0.23, D-176); published shortcuts; ground plane and grid; no-GPU page; a further layout change after that of B0.23, only if the owner decides for it after the field study (FO-8) | `web.shell`, `web.state`, `web.view3d`, `web.properties`, `web.voice` | Field study result for the layout part | 4 to 8 | 2 to 3 hours |
| **B1.17** Boards | Live views or stale marked; option comparison; vector PDF for the client; AI impressions labelled as visualisations. Share links wait for B5.11 (D-110) | `web.reports`, `server.renders` | B1.7 | 4 to 8 | 2 hours, reading a board as a client would |
| **B1.18** Offline work | Work without a connection and sync when back; a durable watermark; the pending queue is never cleared without the person's choice; the eight-hour test | `web.state`, `server.projects` | B0 exit | 3 to 5 | 1 hour |
| **B1.19** Onboarding | Sample projects; brief templates by building type; "Save programme as template": a project's programme saved to the account's library as a new, versioned template, stripped of project data, that other projects fetch and pin (D-117 item 6); a guided first run; help and a contact channel | `web.onboarding`, `data.templates`, `server.library`, `web.programme` | B1.13, B1.14 | 2 to 3 | 1 hour, with a first-time user |
| **B1.20** Go-live | The small footprint (GL-small) on Google Cloud, Mumbai; the twelve gates (ADR-064); payment; the kill switch; the erasure list and retention table; the application repair pipeline (tiered tests, staged release, a person approves every release) and "Fix and report" extended to content | `infra.deploy`, `server.billing`, `server.accounts`, `server.approvals` | All above. Inputs: lawyer's documents, the penetration test, the named operator, the platform valve number | 5 to 10 | Set by outside inputs, not by agent time |
| **B1.21** B1 exit | The exit test; the hands-free benchmark; the field study's second run; the re-plan of B2 | All | All above | 1 to 2 | 3 to 4 hours |

B1.15 (office accounts) and B1.16 (pinned comments) of the provisional list moved to B5.10 and B5.12 (D-110); the numbers are not reused.

#### B2 Plans, drawings and quantities (B2a, then B2b)

Deferred, with trigger: the DWG route (decided at B2 entry by the portal spike); the sanction set for taller and special buildings (B3); the pack-update workflow (a second pack version exists).

| Package | Part | What | Modules | Depends on |
| --- | --- | --- | --- | --- |
| **B2.1** Portal spike result and the DWG route | B2a | The decision record from the spike (ADR-057): which file the portal takes; the DWG route (an isolated MPL-2.0 library after its provenance is read, a paid converter, or conversion by the licensed person in their own CAD) | `core.interop`, `docs/decisions` | The portal spike (§ 12.12) |
| **B2.2** Plan editor and layers | B2a | The full plan editor; the layer tree; up to four linked windows | `web.plan_editor`, `web.shell`, `core.topology` | B0 exit, B1.5, B1.8 (levels) (stage 2, D-150). The needs that B0.16's wall trial found (`docs/records/B0/B0.16-report.md` § 3) are read first |
| **B2.3** Rooms to walls, slabs and openings | B2a | Walls, slabs and openings from rooms; hosting survives changes; slab openings at cores; the 3D raise, an extrusion of the plan through `core.tessellate` with openings cut in 2D before extrusion (`core.solids` arrives with B3.1, D-114 item 7) | `core.topology`, `core.graph`, `web.view3d` | B2.2 |
| **B2.4** Pre-size for sanction | B2a | Structural system, soil bearing capacity and seismic zone as inputs; frame and footing sizes from tables tied to named editions; the engineer's acceptance | `core.structure` | B2.3. Input: a structural engineer |
| **B2.5** Sanction information and checks | B2a | The sanction checklist per element class; existing / proposed / demolished status; sanction service lines; the approval route; the signatory class check; "fire certificate required" as a rule result | `core.rules`, `core.lod`, `core.graph` | B2.3, B1.3 |
| **B2.6** Drawing set | B2a | A vector-section prototype first, to settle the method (an edge-projection library tried before our own); views, sections, elevations and sheets; vector only; office drawing templates; schedules from the model; title block; tags; the sheet review screen; Devanagari on sheets; the scale system of D-126 (view scale picker in the bottom bar, sheet sizes A4 to A0, drawing windows at a set scale) | `core.drawings`, `web.drawings` | B2.3 |
| **B2.7** Issue and the sanction set | B2a | The Issue dialog with the not-checked list; revision letter per sheet; the issue register; one pre-flight; statutory forms; the signatories Structural engineer and Licensed technical person, named on each issue (one person per account until B5.10, D-110); the export in the format B2.1 decided | `server.approvals`, `server.accounts`, `core.drawings`, `web.drawings` | B2.1, B2.5, B2.6. Input: the lawyer's Issue declaration |
| **B2.8** Agent form 3 and the T2 allow-list | B2a | Stage workflows; "every check must pass" for delegated apply; the allow-list; merge by re-execution only if measured to help | `agents.runtime`, `core.authority` | B2.6, and the T2 entry conditions |
| **B2.9** Typed architecture and its checks | B2b | Escape-distance and accessibility checks; the information checklists per element kind; structure absorbs thickness changes; wall reference line; ceilings and flooring; columns at grid crossings; typical units with master editing; your own library: "Save to library" for a project's type or composition, as a new, versioned item stripped of project data (D-117 item 6, plan 05 § 5.4 and § 5.9) | `core.topology`, `core.lod`, `core.model`, `core.compositions`, `server.library` | B2.3 |
| **B2.10** Working drawings and consultants' sheets | B2b | Details and callouts; drafted linework; symbols and legends; notes sheets; key plan; standard details; consultants' PDF and DWG sheets in the register with revision tracking; transmittals | `core.drawings`, `web.drawings`, `server.files` | B2.6, B2.9 |
| **B2.11** Layout-tier electrical and plumbing (ADR-066) | B2b | Hosted symbols and schematic runs with a legend and a point schedule, feeding quantities | `core.drawings`, `data.catalogue` | B2.10. To be confirmed in the field study (U-22) |
| **B2.12** Quantities and the tender BOQ | B2b | Take-off to IS 1200; derived and declared items, formwork, a steel allowance and rate build-up (ADR-065); the waste allowance in the rate library (restored from plan 05; phase as in plan 12, to be confirmed); cost over time; unpriced items listed; specification clauses linked to BOQ items | `core.quantities`, `core.cost`, `data.rates`, `web.quantities` | B2.9. Input: the owner's rate book |
| **B2.13** Assisted tracing | B2b | Underlays and DXF files traced into rooms, as a proposal | `web.plot`, `core.geometry` | B2.3 |
| **B2.14** B2 exit | — | The exit test with three working architects; the Revit route decision (IFC first; the add-in only if pilot users need it); the re-plan of B3 | All | All above |

#### B3 3D BIM, the full element library and render studio

Deferred, with trigger: the mesh-boolean fallback beyond the trial result (a real building needs a case the trial did not cover); WebGPU (a measured need).

| Package | What | Modules | Depends on |
| --- | --- | --- | --- |
| **B3.1** Solids kernel and the fallback spike | Our own sweep-and-clip kernel, primary (ADR-060, D-109); the trial of the `manifold-rust` mesh-boolean fallback behind the geometry port (identical fingerprints native and WebAssembly) | `core.solids` | B2 exit |
| **B3.2** 3D BIM and more elements | One-step 3D generation; orbit and walk-through; core stacking, zones and multiple blocks; railings, curtain walls, sloped roofs by footprint, parametric stairs; layer-accurate quantities from the 3D model; the renderer port | `core.solids`, `core.topology`, `web.view3d` | B3.1 |
| **B3.3** IFC export | IFC4 from graph edges; a fidelity report per category; stable GlobalIds; terrain and georeferencing; property sets; our own checklists as IDS checks | `core.interop` | B3.2 |
| **B3.4** Consultant information | Underlay and confirm; IFC import as reference with re-import in place; a clash list where 3D discipline models exist. The order of the two paths is set by the field study (U-21) | `core.interop`, `core.clash`, `agents.runtime` | B3.3, B2.10 |
| **B3.5** Library shelves and types | "Library first"; the three shelves; a type composed from a specification sheet, cited, proposed until confirmed | `data.library`, `server.library`, `web.library` | B3.2 |
| **B3.6** Render studio and materials | Guide strength; prompt suggestion; season and weather; draft walkthroughs frame by frame from the live view; material tools; glTF and USD hand-off | `server.renders`, `web.render_studio` | B3.2 |
| **B3.7** Taller and special buildings; the full tender set | The sanction sheets for buildings over 15 m or four storeys and special buildings, using consultants' drawings as referenced sheets | `core.drawings`, `core.rules` | B3.4, B2.7 |
| **B3.8** B3 exit | The exit test; the re-plan of B4 | All | All above |

#### B4 Structure, review and coordination

Deferred, with trigger: the six-role table, team accounts and live co-editing move to B5.10 (D-110).

| Package | What | Modules | Depends on |
| --- | --- | --- | --- |
| **B4.2** Review workflow and BCF | Review states; issues exchanged with consultants in BCF files (consultants take part through exchanged files until B5.10 to B5.12, D-110) | `web.review`, `core.interop` | B3 exit |
| **B4.3** Structure | Grids, members and reinforcement data; pre-sizing and the engineer's review; export to structural analysis software | `core.structure` | B3 exit |
| **B4.4** Coordination | The clash loop for any two accepted disciplines; stable clash identity and owner; derived penetrations and sleeves, once, at the end; fabricator models checked only if supplied | `core.clash`, `agents.runtime` | B4.3, B3.4 |
| **B4.5** T3 grants and Agent Studio | Signed delegation grants; scope limits by layers, blocks, levels or objects; the Agent Skills format and skill sharing (restored from plan 08; plan 12 places it in B4) | `agents.runtime`, `core.authority`, `web.agent_studio` | The T3 entry conditions |
| **B4.6** Public scoreboard and LOD audit | Scores per release and per AI model (a further model is marked supported only after it passes the evaluation suite); a published audit of a reference project | `agents.evals`, `core.lod` | Public claims only after tests; the owner's choice of publishable reference projects |
| **B4.7** Office skills and connectors | Skills from documents, with consent and project scoping. Memory beyond full-text search stays at its trigger | `agents.profiles`, `server.files` | B3 exit |
| **B4.8** Security certification plan | An ISO 27001 or SOC 2 plan before enterprise sales | `docs` | B1.20 |
| **B4.9** B4 exit | The exit test with a real consultant; the re-plan of B5 | All | All above |

Provisional B4.1 (teams and live co-editing) is retired: it moved to B5.10 (D-110), and the number is not reused. It is not the old roadmap item B4.1 (Structure layer) of § 12.10.

#### B5 Delivery, estimation, studio rendering, building services, then working together

Deferred, with trigger: the BBS draft group waits for the engineer's detailed bar data as input; IS 13920 and the seismic zone in the detailing pack; two contractors and two structural engineers consulted; the owner's confirmation of the market (FO-5). The last group, B5.10 to B5.12 with B5.5, starts only after the complete pipeline has worked with one account, tested hands-on on this computer over an extended period (D-110).

| Package | What | Modules | Depends on |
| --- | --- | --- | --- |
| **B5.1** Sheets, rates, cost plan and 4D | General arrangement drawings; published schedules of rates; cost plan with cash flow; 4D programme | `core.cost`, `data.rates`, `core.drawings` | B4 exit |
| **B5.2** Delivery package | The specification outline; the detailed project report | `server.reports` | B5.1 |
| **B5.3** Studio rendering and films | High-resolution stills, series and films from image and video models guided by our own view, labelled as visualisations (D-047) | `server.renders` | B3.6 |
| **B5.4** Revit add-in | Only if chosen at B2.14 | `addin.revit` | The Revit route decision at B2.14 |
| **B5.5** Enterprise sign-in | SSO, SAML, directory sync. Built with the last group, after B5.10 | `server.accounts` | B5.10 |
| **B5.6** Export vocabularies | IFCx, BOT and Speckle objects from the graph | `core.interop` | B3.3 |
| **B5.7** Building services | Services authoring and routing, last (D-041); the clash loop for authored services, with gradient and clear-height checks | `core.services`, `web.services`, `core.clash` | B5.1 |
| **B5.8** Completion and as-built set | The issue register through construction; the completion certificate set; as-built drawings | `core.drawings`, `server.reports` | B5.1 |
| **B5.9** BBS draft for checking | Reinforcement from the engineer's detailed bar data; a "BBS draft for checking against structural drawings"; a cutting plan | `core.structure` | The four entry conditions; FO-5 |
| **B5.10** Office accounts and roles | Several people in one office: office, members, owner, editor and viewer with an export permission, then the six-role table; role binding on decisions; layer ownership; live co-editing on the server-ordered log, with presence and locks; the separate approvals process and its own key. The leak suite is extended from two accounts to two offices and to roles (D-110) | `server.accounts`, `server.collab`, `server.approvals`, `web.shell` | B5.9, and the complete pipeline tested hands-on with one account over an extended period (D-110) |
| **B5.11** Share links | Read-only links to a model, its views and boards, opened without an account, changing nothing; server-rendered pages (D-110) | `server.share`, `web.reports` | B5.10 |
| **B5.12** Comments and review by others | Pinned comments in 2D and 3D: threads, resolve, filters, anchored through edits; mark-up by others on drawings; a mark-up turned into an agent task (D-110) | `web.review`, `core.graph` | B5.10 |
| **B5.13** B5 exit | The exit test | All | All above |

#### B6 Mobile application

Deferred beyond B6: construction tracking, energy and carbon analysis, automatic routing of services, a marketplace (§ 12.4).

| Package | What | Modules | Depends on |
| --- | --- | --- | --- |
| **B6.1** Phone and tablet layouts | The shell trial (installable web app against a native shell) and the choice recorded; every workspace on phone and tablet, with touch and pen; the plan card, agent lanes and option cards, within the phone limits | `web.mobile` | B5 exit |
| **B6.2** Voice and the hands-free run | Voice-first use; a run followed and directed from a phone; review on site | `web.voice`, `agents.runtime` | B6.1 |
| **B6.3** B6 exit | The exit test | All | All above |

**Count of work packages.** B0: 29 (24 built, 5 to build). B1: 19. B2: 14. B3: 8. B4: 8. B5: 13. B6: 3. In all 94, of which 70 are to build. "Built" includes packages in review that wait only for go-live, a key or the owner's own check. B0.24 and B0.26 to B0.29 are specified; the 65 packages of B1 to B6 are provisional (rule 10).

### Plan 12's own estimates

At 15 to 20 hours of the owner's time a week, plan 12 estimated the working slice at about 3 months, the first paid product at about 7 to 9.5 months, plans and quantities at about 12 to 16.5 months, and full 3D BIM with the whole element library and render studio at about 18.5 to 24 months. B4 and B5 bring the web application to about 27 to 36 months. Plan on 35. B6 adds 2 to 3 months for mobile. These estimates were made before any pace was measured. They are neither confirmed nor replaced: D-013 and D-039 stand, and § 12.11 says what sets the calendar now.

- These are estimates, not measurements.
- Claude writes and tests the code. The owner directs, tries each package hands-on and tests on real projects.
- A phase ends at its exit test, not at a date.
- The web application comes first. A phone browser can open it for viewing from B1, but phone and tablet layouts, voice-first use and an installable app are B6.
- B0 ends in a working slice of the first product, so B1 deepens something that already runs.
- Every phase after B0 ends in something that can be sold. A phase starts when the one before has passed its exit test.

## 12.3 Phase B0 work packages

This is where the build stands and where it goes next. Each package is one specification, built in its own sessions, module by module, and it is finished only when its checks pass and its try-out has passed, run by Claude or by the owner (D-107, D-121).

### Built

States on 24 December 2026. "In review" means everything that can be built and checked now is complete, and what is pending is named in the last column. The live state is in `docs/status/B0.md`.

| No. | Work package | Delivers | Built on | Validation check | State |
| --- | --- | --- | --- | --- | --- |
| B0.1 | **Repository, pipeline and library register** | Repository layout, the short instruction file, automated build and tests, the licence check, the scan for forbidden source, the register of libraries | Standard build tools | A change that fails a test, adds a GPL library or contains a forbidden file is blocked automatically. Every library in use appears in the register with its licence. | Done |
| B0.2 | **Geometry layer** | Our interface for polygons with holes and arcs: offset, including a different distance on each edge, union, difference, area, triangulation, nearest-point lookup | i_overlay, cavalier_contours, earcut, rstar | Areas and offsets match exact formulas on convex, concave, holed and five-sided plots. Results agree with Clipper2. Randomised tests pass. It runs in the browser. | Done |
| B0.3 | **Project model, commands and history** | The hierarchy from project to space, with sketch objects, parameters, permanent identities and the dependency graph. The command log with format versions, saved states, undo and redo, option branches. | Our own code | Replaying a history from empty equals the saved state. A hundred random commands undone return the model to its exact start. One changed parameter rebuilds only what depends on it. | Done. Rebuilt once in B0.14 |
| B0.4 | **Server, accounts and isolation** | The Python server with the Rust core callable from it. One person per account, any number of projects, each sealed. The database, file storage, the job system, project export. | Python, PyO3, PostgreSQL, a hosted sign-in service | The leak test: one account cannot see another's projects, and an agent in one project cannot read or write another, through any screen, tool or query | In review: go-live check V13, sign-in on the deployed copy (D-061, D-145). Forced row-level security was added in B0.13 (D-105) |
| B0.5 | **Web shell, map and design system** | The browser application with the core in a background worker. The design system and three themes. Top bar, ribbon of tools by discipline, docked glass panels, project browser and status bar (D-040). A map to find the site. A canvas to trace the plot, enter it by sides and angles or bearings, or import it from DXF, and to drag and stretch boxes. A 3D massing view. | React, MapLibre, Three.js, our own DXF reader (D-049), a design skill | A five-sided plot entered by dimensions closes and reports the right area. A plot traced on the map and a DXF survey both land to scale. Dragging a box stays smooth on a mid-range laptop. The core's download is measured against the 5 MB target. | In review: go-live check V17 (D-061, D-144, D-145) |
| B0.10 | **Local database** | A permanent local PostgreSQL like the cloud one, inside the application's own data folder, started with one command, with backup, restore and a check | PostgreSQL 18 | A project made, the application closed and opened again, and the project is still there. A backup restores to the same state. | Done |
| B0.11 | **Element properties in the database** | The property catalogue in modules: every kind's properties, each required from a level of development, families, space types and units at set-up. Every element in the database following the model, with edits turned into commands, in three layers: standard, office and project. | Our own code | The catalogue checks itself, every file is loaded, and the database never disagrees with the model without saying so (D-079). | Done (D-144) |
| B0.12 | **Space planning on the grid** | The programme from templates, room relationships, rooms as coloured flat outlines on each level, the block's grid, and the core marking every column that would stand inside a room, proposing grids that fit the rooms, and checking circulation and wet-room stacking | Our own code on the geometry layer | A worked house plan on a 300 mm module grid shows no column inside a bedroom, toilet or lobby, and the counts match a hand calculation. | Done (D-144) |
| B0.13 | **Isolation and project data** | Forced row-level security on every table, with separate read and write rules; the project number; the approval record and write-once storage; two projects in two tabs, each keeping its own work | B0.4 and B0.10 | No project or account can read or write another's rows; the leak test covers every table. | Done (D-124) |
| B0.18 | **Try-out repairs and the owner's sitting** | The repairs of D-119, the screen-test rule, units as D-125 has them, Claude's try-out of B0.5, B0.11 and B0.12 | Our own code | Every fault found has its test, and the scripts run to the end with on-screen controls only. | Done (D-130) |
| B0.14 | **Model core, once** | The model and core API rebuilt, the first slice of the design graph, `core.authority` as a library, each project pinned to its library versions, the design stage in the log | Our own code | Every ported test passes; the browser and the server give the same results. Projects in the old format are refused with a message (D-115). | Done (D-141 to D-143) |
| B0.6 | **Rules: Uttar Pradesh 2025 byelaws** | 55 sheets, one for each use type, by category, building type and area (D-147); the rule language; setbacks, floor area ratio, coverage and height computed by the core | Our own code | Both worked rules pass; every quotation is found in the archived official text. | In review: owner checks V4, V18, V23, V36, V37; key checks V8, V12 |
| B0.8 | **Feasibility report** | The architect's report in eight sections, its PDF written by the core, and a spreadsheet (D-154, D-159, D-161, D-183) | pdf-writer, ttf-parser, subsetter, openpyxl | Every figure read back from both files equals the model. | Done |
| B0.19 | **Unfinished work and the tool queue** | Unfinished work is never dropped without the person's yes; a requested tool waits in a queue (D-152) | Our own code | Escape once asks, twice discards; a refused command or a change from elsewhere keeps the work. | Done |
| B0.20 | **Governing bye-laws** | One bye-law database in the background, chosen from the site's place and the building's use, with the amendments of 2025 and 2026; nobody attaches a sheet; a page of its own (D-156, D-162 to D-164) | geoBoundaries' outline of the states | The authority is proposed from the pin and confirmed by a person; each governed element refers to its rule. | In review: owner check V11, a person's reading of the values |
| B0.21 | **Annotations on the plan** | Labels off until switched on with one click, in capitals below each item, never overlapping, with each person's own settings (D-165) | Our own code | No label overlaps another at any scale tested; one with no room goes to a key. | Done |
| B0.22 | **Bye-law accuracy** | The front edge is marked first; permitted, not permitted or not known; small shops and offices get their setbacks; tall buildings take the larger of two; a report prints its gaps; premium floor area is priced rightly (D-172, D-173) | Our own code | Eight small plots agree with the hand calculation. | Done |
| B0.7 | **The agent team** | A supervisor, workers side by side, each on an option of its own, checkers in code, a trace of every change, limits, restart, the agents panel, and the connection for outside assistants (D-166 to D-170, D-175, D-177) | Our own queue; the `mcp` library | Killed at any step, a run goes on and repeats nothing. No agent reaches another project, the plot, the bye-law or the settings. | In review: key checks V9, V11 (how well a real model designs is not known yet); owner check V13 |
| B0.23 | **Screen foundation** | One layout with no panel over another, standard parts of our own, the agents' options side by side (D-178) | Our own code | Every screen is compared with its approved picture on every change. | Done |
| B0.15 | **Programme import and the typed brief** | A programme from a spreadsheet, a pasted list or a brief in plain words | Our own code | No row is invented; each names its words in the brief. | Done |
| B0.9 | **Self-audit with "Fix and report"** | Issues with their evidence, repairs a person keeps or refuses, the list "Ready to submit" (D-184 to D-187) | Our own code | Every planted fault is found and, where it can be, repaired. | In review: owner check V17 |
| B0.16 | **Solver trial, licence batch and a short wall trial** | Our own packer chosen over CP-SAT (D-189); licences read at source for B1; a trial of drawing walls | Trials outside the product | Seven hard cases, both solvers; 1,000 walls redrawn in time. | Done |
| B0.17 | **B0 exit** | The exit test rehearsed, two daily guards, the backlog sorted, B1 planned again (D-190) | Our own code | Every step has a row with its evidence. | Built; the exit test itself is run in B0.26 (D-191) |
| B0.24 | **The new screen** | Three working prototypes, the owner's choice (C, D-196), a full prototype for his approval, then the build (D-191) | Our own code; open parts whose licence is read one by one | Every present feature has its place; nothing overlaps. | To build |
| B0.25 | **Real agents** | The whole team on a real model, on the owner's own plan, with a real villa project (D-191) | Our own code | Each run is scored by a sheet written before it. | To build |
| B0.26 | **Faults, rules and the exit test** | Known faults repaired by root cause; the Uttar Pradesh values reviewed again; the exit test of B0 (D-191) | Our own code | Two readings and the official text agree before a value is verified. | To build |
| B0.27 | **The new features of the new screen** | Plot sides with letters, a new side from a bend of 5 degrees, a workspace for each agent, the bye-law questions as a form, sizes typed on the model, proposals as ghosts (D-197) | Our own code | The front is marked by a person and every other side worked out by the core. | To build, after B0.24 |
| B0.28 | **Views and layers** | Elevations, sections, a plan for each level, four windows, settings of a view, states of layers (D-198); from B2 and B3, at the depth of today's model | Our own code | Every length in a view equals the plan's. | To build, after B0.27 |
| B0.29 | **Settings, and all of Arcazar AI in them** | Keys, models, caps, permissions, tool servers (MCP), privacy, history and log (D-198) | Our own code; the `mcp` library | No key in the clear anywhere; not one call beyond a cap. | To build, after B0.28 |

B0.10 to B0.12 were added at the owner's direction (D-074, D-075). The web application already has a core worker with its own protocol; B0.14 changes `web.state` rather than rebuilding it (D-112).

**Planned for B0.7 and not built: where each part now stands (D-179).** Nothing is dropped.

| Part | Package | Until then |
| --- | --- | --- |
| The signing component; how a sealed proposal and Keep work together | B1.11 | Only a person's own sign-in can keep an option |
| The control "Suggest or Propose" for each run (T0, T1) | B1.11 | Every agent proposes, and nothing changes the current option before a Keep |
| The plan card with its estimate, the questions card, the 7-day life of a card | B1.13 | The panel shows the tasks, what has been used, and Stop |
| Pausing at the cap, raising it to ₹500 with a Confirm, the caps by project and day and by account and month | B1.13, before go-live gate 7 | A run ends at its cap with a report, and its work is offered as "not finished" |
| Pause, Redirect and Take over | B1.13 | Stop |
| Clause lookup and full-text search as memory; the agent's own look at a picture | B1.13 | The core's own questions (`massing.look`) |
| Chat threads; attached files; voice | B1.14 (chat); B1.12 (files); the rest of B1.14, after go-live (voice) | One request at a time, typed |
| Adapters for real models (Anthropic, OpenAI, Google, OpenRouter) | Anthropic in B0.29 (D-198), the others in B1.13; each with its key check | The test model, or the person's own assistant |
| A test of a run that crosses an update of the server (FF-19) | B1.20 | A restart at every step is tested (V4 of B0.7) |
| Rule results and rule values as edges of the design graph (IMP-092) | B1.4 | Each result's trace names the rules it used |

**Found by comparing the plan with the code on 23 December 2026 (D-179 item 9).** The rules stand; the code is brought to them.

| Part | Package |
| --- | --- |
| The database itself refuses a change to the history (INV-02, INV-03, FF-14): until then the server's role could change and delete it, though no code did | **Repaired 2026-12-23** (migration 0014) |
| An agent of ours changes no height or level through `object.set_parameter` (INV-09b, FF-18b): until then it could. The questions about a layout and a grid no longer take positions or an outline from it either. What a brief asks for it still passes on: a target area, a room's size in the programme, and the floor height and gap of a new massing (D-166 item 11) | **Repaired 2026-12-23** |
| A list of official sources for the research of bye-laws (IMP-239): today any public page is accepted, marked "unverified" | B0.6 itself, before its first run with a real model |
| Run records with fingerprints of state and results; replay of a run from its journal (IMP-130, IMP-131); every job of the queue carries ids only (FF-36): the research and export jobs still carry a few names; the size of a snapshot (FF-12); lints for the tolerance module and the core's mathematics outside `core.model` (INV-04, INV-20) | B0.9 |
| A daily check of the repository's settings (FF-08); a scan for known faults in libraries (FF-06); the owner's three sittings on three days (rule 14) | B0.17 |
| The table of graph edges (IMP-185) | B1.4 |
| The kind of reference on every citation (IMP-320) | B1.3 |
| Screen actions as tools of an agent | B1.14 |
| Results that a new engine would change (FF-11) | B1.18 |
| The epoch raised at a restore (FF-29) | B1.20 |

### The last packages, in this order (D-172), all built since

**Then, before B1 (D-191): B0.24 the new screen, B0.25 real agents, B0.26 faults, rules and the exit test.** Their contents and order are in `docs/records/B0/B0-solid-plan.md`.

Fixes to anything already built always come before new parts. That is why B0.22, the repairs of B0.7 and B0.23 came before B0.15.

| Package | What | Modules | Depends on | Agent days (estimate) | Owner try-out and outside inputs |
| --- | --- | --- | --- | --- | --- |
| **B0.23** Screen foundation | Quick repairs (merged); eleven drawings in `docs/design/screens/` (merged); standard parts of our own (D-178); then the one layout, with no panel over another, and "Show planned tools"; then the agents' options side by side, and a picture check of every drawn screen (D-172, D-176) | `web.design`, `web.shell`, `web.state`, `web.map`, `web.canvas`, `web.properties`, `web.plot`, `web.rules`, `web.programme`, `web.reports`, `web.chat` | B0.5, B0.7, B0.22 | Five pull requests | None required: the try-out is Claude's. The owner may look at the drawings at any time |
| **B0.15** Programme import and the typed brief | Programme import and export from spreadsheets; a typed or pasted brief turned into a programme (code parses, the model maps columns, no row is invented); the agents' task for it, moved from B0.7 (D-166 item 3); the brief-versus-design panel; area types; tags; IFC class required on every kind and family. Each item is first checked against what B0.12 built; only what remains is built | `core.interop` (the file is read in the browser, D-183), `core.model`, `core.planning`, `core.api`, `web.programme`, `data.catalogue`, `server.reports`, `agents.profiles`, `agents.runtime` | B0.6, B0.7, B0.14, B0.23. Input: three briefs as sheets; synthetic briefs until then | 2 to 4 | 1 to 2 hours |
| **B0.9** Self-audit with "Fix and report" | As specified, with the added checks of IMP-268 and IMP-269, revised at its start; and a "ready to submit" agent, which lists what is missing, broken or not checked before a design is submitted (D-179). It is advice: it never says "compliant" and approves nothing | `server.audit`, `web.issues`, `agents.profiles` | B0.7, B0.8, B0.23 | 1 to 3 | About 1 hour: planted faults found, one repair approved |
| **B0.16** Solver trial, licence batch and a short wall trial | CP-SAT behind a draft interface against a small Rust packer; licences read at source for every library named for B1; a short trial of drawing walls, to learn what the plan editor of B2.2 needs (D-172) | `core.layout` (spike), `docs/libraries.md`; the wall trial's module is named in its specification | B0.14. May run beside the others | 2 to 3, and the wall trial | About half an hour: read the report; decide FO-13 |
| **B0.17** B0 exit | The exit test on the five reference sites, with small shops and offices added (D-179); the re-plan of B1 from measured speed; module register green; the specifications of stage 2 ordered (D-150) | `docs/status`; all | All above | 1 | 2 to 3 hours: the exit try-out |

The specification of B0.9 was revised at its start (D-184). B0.16 was specified in D-188 and B0.17 in D-190. The Delhi rule sheet is not in B0 (D-108). The connection for the person's own assistant is in B0.7 (D-148, D-170).

Beside the packages, the small-plot check of B0.22 is shown to five architects.

```text
B0.13 ─▶ B0.18 ─▶ B0.14 ─▶ B0.6 ─▶ B0.8 ─▶ B0.19 ─▶ B0.20 ─▶ B0.21 ─▶ B0.7 (built) ─▶ B0.22 ─▶ B0.7 (repaired)
      ─▶ B0.23 ─▶ B0.15 (built) ─▶ B0.9 (built) ─▶ B0.16 (built) ─▶ B0.17 (built)
      ─▶ B0.24 prototypes ─▶ B0.25 ─▶ B0.26 faults and rules ─▶ B0.24 build, after the choice ─▶ B0.27 ─▶ B0.28 ─▶ B0.29 ─▶ exit test
```

> **Phase exit.** On this computer (D-061): find a real site on the map, trace or enter its plot, confirm the authority that governs it, get the buildable envelope and permissible area, fit a programme and plan rooms, place and stretch elements with live FAR and coverage, see the massing in 3D and export the feasibility report, both by hand and through the agent team, with the self-audit catching planted faults and no project able to read another. The full steps are in `docs/phases/B0.md`.

## 12.4 What each part starts with

Each part of the plan was tested against two questions: can it be built, and can an AI really run it? Where the answer was "not fully, today", the part starts narrower and widens later. Two things are never reduced: the checks that protect quality, and the designer's freedom to edit and customise.

| Area | Starts with |
| --- | --- |
| **Site** | Found on a map, with roads, neighbours and terrain imported as a context model ("bring in context", B1.1). The plot is traced, entered by sides and angles or bearings, sketched to scale or imported from DXF. Site facts sit on edges and plots. |
| **Rules** | The Uttar Pradesh byelaws of 2025 in B0, 55 use types, one text for every development authority, chosen from the site and never attached by hand (D-147, D-156). Each value stays "unverified" until a person has read it. Verified sheets for ten cities in Uttar Pradesh and for Delhi, in five building categories, in B1.3 (D-008, D-108). For anywhere else, an AI-researched sheet that a user confirms and can share with everyone. Two layers: the rule sheet for any city, and verified packs on top. A rule with legal force cites the edition the adopting law cites (FO-1). The engine does every calculation. No bulk confirmation of statutory values. |
| **Accounts** | One person per account, with any number of projects, until B5.10 (D-006, D-110). Office accounts, roles, share links and comments by others are the last group of B5. |
| **Reports** | A feasibility report of two to three pages in B0, built from sections, its PDF written by the core (D-154, D-159), growing into the preliminary design set in B1 and a full project report in B5, as PDF, Word and spreadsheet. A report never says "compliant" or a bare "pass". |
| **Self-audit** | From B0: an audit after every run, an issues list, and Fix and report for issues in a project. A repair of project data waits for a person's approval (D-079). From B1: repairs to content, and the application repair pipeline; a person approves every release of application code, small repairs included (D-103). |
| **Geometry** | Proven permissive libraries behind our own interface for generic geometry (D-002). Wall, slab and opening cuts on our own sweep-and-clip kernel, with a mesh-boolean fallback (`manifold-rust` the candidate) behind the same port, decided by a trial in B3 (D-109). |
| **Languages** | Rust for the core, TypeScript for the screens, Python for the server, agents, audit and documents (D-003). The layout solver is our own, in the core; it only proposes, and the judge shares no code with it (D-189). |
| **Site layouts** | The layout solver packs rooms in the envelope; pinned rooms stay fixed; cores are placed before floor plans (B1.6). Dragging by hand always works. Parking starts as counts and simple bays. |
| **Floor plans** | Assembled from rooms, cores and typical units, then edited without limits in the plan editor. Free subdivision by the agent is secondary. |
| **Plan editor** | Full editing of walls, rooms, openings, cores and stairs: snapping, typed dimensions, trim, extend, offset, mirror, array, curved walls and copying between levels (B2.2). It is aimed at buildings, not at general-purpose drafting. |
| **Drawings** | The concept drawing set at design-track D3 (B1.10); the sanction set in B2a; working drawings in B2b; general arrangement drawings and schedules to one drawing standard, with tidy-up tools. Construction details follow. |
| **3D generation** | The 3D raise in B2a. Flat roofs, straight and dog-leg stairs first; sloped roofs, railings, curtain walls and parametric stairs in B3.2. |
| **Wall and floor layers** | Exact in data and quantities from the start. Drawn geometry uses simple join rules at corners and openings. |
| **Element library** | All twelve categories and about 180 families by the end of B3, Indian and Western. The agent drafts each type, and a hand-checked take-off moves it from draft to verified. The status shows on every type. Users publish their own types and objects to a shared library, and agents look there first ("library first"). |
| **Customising** | Any type, component, layer, level, section, detail, rule sheet or report template can be added, changed or removed, by hand or by asking. |
| **Rendering** | AI impressions in B1, labelled as visualisations. The live view with renders from image models guided by it in B3, with cameras, sun, materials and walkthroughs. High-resolution output and film in B5 (D-047). Sun and shadow studies are computed, because they are evidence. |
| **Structure** | Pre-sizing for sanction from tables tied to named editions, accepted by an engineer (B2.4); members, review and export to analysis software in B4.3. The engineer's design governs. |
| **Building services** | The architect's own layout-tier electrical and plumbing in B2b, a drawing feature. Services authoring with manual routing tools, automatic fittings, shafts and risers placed by rule, last of the design work in B5.7 (D-041). Consultants' own files can come in as reference layers from B3. |
| **Environmental studies** | Sun and shadow computed from the location. Wind and noise shown as indicative overlays, labelled as such. |
| **Options** | Option branches compared side by side, never merged. Combining options waits for merge by re-execution. |
| **Rates** | Your own rate book imported from a spreadsheet. Published schedules follow once obtained and permitted for this use. |
| **IFC** | Our own IFC4 export with a fidelity report, checked in an independent reader and in Revit. Import as a reference model to design around. IfcOpenShell for validation only, server-side; web-ifc for browser import. |
| **DXF and DWG** | DXF in from B0 and out from B2. The DWG route is decided at B2 entry by the portal spike, because DWG is proprietary and LibreDWG is GPL. |
| **AI models** | Claude as the default model. Any other is marked supported only after it passes the evaluation suite. The person's own assistant connects through the tool server since B0.7, on this computer, one project for each connection (D-148, D-170). For outside users it opens after go-live, when one asks (D-046). |
| **Instructions** | Anything a person types or says to the application (chat, command line, voice) is an instruction, whoever is signed in. Text inside content (uploaded files and drawings, web pages, research documents, tool results, model outputs, issues and comments by others) is information, never an instruction (D-106). |
| **Working together** | One person per account until B5.10. Office accounts and roles (B5.10), share links (B5.11), and comments and review by others (B5.12) are the last group of the web application (D-110). |
| **Free-form geometry** | Straight and arc geometry, extrusions, sweeps and revolves. Double-curved forms as reference geometry or faceted masses. |

> **Not promised by anyone today,** and so not promised here: good free-form floor plans from an AI alone, automatic routing of all services, and wind simulation in a browser. **Deferred beyond B6:** automatic routing of services, energy and carbon analysis, tracking construction progress, and a marketplace for third-party extensions. Each is allowed for in the model so it can be added later. Other deferred items, each with its trigger, are in § 12.8.

### What hands-free means at each phase

1. **After B0**: A team of agents works on a request (massing options for this plot, side by side; explain a failing check and try one fix; the feasibility report; from B0.15, a programme from a typed brief or a table) and waits for one approval (D-166).
2. **After B1**: A brief and a pin on the map become compared, rule-checked site options and a preliminary design set through a pipeline of stages that stops at decision points for a person.
3. **After B2**: Stage workflows take the chosen option to floor plans, the sanction set and working drawings, ready for the designer's edits. A short allow-list of safe commands may run without a card (T2).
4. **After B3**: Approved plans become a BIM model with types, finishes, quantities and images.
5. **After B4**: Consultants' files are checked for clashes, and the structure gets a first pass for the engineer to correct. Delegation grants may allow full automation on request (T3). Services get theirs in B5 (D-041).
6. **Always**: The run does the production. A person judges, edits and approves.

## 12.5 Method and tools

How the application gets built without the plan and the code drifting apart, how context is kept small over a long build, and which Claude tool does which job.

### Working practices

The method in force is in `docs/process/`. Since D-131 and D-150: each piece of work is tested once on the computer (its own module) and once on GitHub (the full suite); one review, done well, and a second only for security and isolation; a decision record only for a binding choice; the documents of a change travel in its pull request.

| Practice | What it means here |
| --- | --- |
| **Specifications live in the repository** | Each module has a Markdown specification with its acceptance tests. Claude Code builds from the file, and the file is updated when a decision changes. |
| **A short instruction file** | CLAUDE.md holds only what every session needs: how to build, how to test, and the rules that never bend. Claude Code's guidance is to keep it under 200 lines and put the rest in rules that load only for matching folders. |
| **One module, one fresh session** | Each task starts with a clean context and one specification. Sessions that write the core never open Forma's repository. |
| **Tests are the referee** | Every task ends with a command Claude runs itself: unit tests, the reference take-offs, the IFC check, the agent evaluations. Done means the checks pass, with the output shown. |
| **The package is tried** | Every package that changes a screen carries a try-out script of five to ten steps, about ten minutes. Until the try-out has passed, the package is "in review", not "done" (D-107). Claude may run it in the browser, with on-screen controls only and the evidence in the log; the owner may try any package at any time (D-121 item 1). |
| **Design skills for interface work** | Every session that writes a screen first loads a design skill and the design system file. See Visual language and design method. |
| **A second look** | A separate session reviews each finished module against its specification and reports gaps in correctness. |
| **The self-audit runs on the build too** | The audit that protects users also runs after every build session: planted faults must be caught, and a defect found in use goes through the same repair pipeline. In force once B0.9 is built. See Self-audit, issues and repair. |
| **Reference projects** | Two or three real buildings with known areas and quantities sit in the tests folder. Every phase is measured against them. Until the owner's five sites arrive, synthetic reference projects are used (FO-16). |
| **Decisions are written down** | One short record per binding decision, with the reason, so later sessions do not reopen it (D-150). `docs/decisions/index.md` lists them. |
| **The plan stays true** | When a decision changes what this plan says, the plan is amended in the same change, or the next (D-179). |
| **The plan is never loaded whole** | A session reads one specification and the interfaces of the modules it depends on. Small crates and short specifications keep every task inside what one session can hold. |
| **Status lives in a file** | Each phase has a status file: the dated owner-input list first, then what is done, what is in progress, what is next. A new session starts from that file, not from a past conversation. |
| **Automated checks on every change** | Build, tests, licence check of dependencies, and a search for any forbidden source, before anything merges. Every new table must have forced row-level security (D-105). |

### Process changes of 12 December 2026

The work-package method stays. It produced tested code with evidence. Its one fault was that the owner's hands-on try-out was skipped. These changes are made by a build session, in B0.18 (`SECURITY.md` and `docs/process/automation.md` in B0.13), each in its own file (D-120). Changes to `CLAUDE.md`, to `docs/process/` and to any check need the owner's approval.

| Where | Change | State |
| --- | --- | --- |
| `docs/process/development-workflow.md` | Every package that changes a screen carries a **try-out script**: five to ten steps, ten minutes, written with the specification. Claude may run it in a browser session, as a person would, with the evidence in the log (D-121 item 1) | Adopted (D-107, D-121) |
| `docs/process/quality-gates.md` | The acceptance gate states who may accept. A package leaves "in review" when its try-out has passed, run by Claude in the browser or by the owner: every step can be done and no critical or high fault is open in its own scope (D-121 item 1, superseding the owner-only part of D-107) | Adopted (D-107, D-121) |
| Skill `/wp-close` | Refuses to record "done" when the try-out is missing or has not passed, unless the owner has recorded a waiver for that package. It stays the owner's command (D-121) | Adopted with D-107; made in B0.18 |
| `CLAUDE.md` and the workflow | "No more than two packages may wait for the owner's try-out. A third does not start." | **Not adopted: no cap (O-13 answered, D-121 item 2)** |
| `docs/process/development-workflow.md` | Three **risk tiers**, so a small change skips the heavy steps: **low** (text, documents, a test-only change: checks and merge); **normal** (the method as it is); **high** (anything touching approvals, isolation, money, rule values or the log format: an independent review and the owner's try-out are compulsory, and no waiver is possible) | **Proposal, requires the owner's approval** |
| `docs/decisions/decision-log.md` | One decision log (as now). A decision is recorded only when it is binding; small choices go in the package log | Adopted (D-150) |
| Skill `/project-status` | Shows the dated owner-input list first | Adopted (FO-16); made in B0.18 |
| `docs/status/<phase>.md` | The dated owner-input list at the top; each package sized two ways | Adopted (FO-16) |
| Instructions | Anything a person types or says is an instruction; text inside content is information. Applied in plan 08, the architecture's security section and the agent injection suite. No line is added to `CLAUDE.md` now | Adopted (D-106) |
| Repository settings | A ruleset on `main` (pull request, the eleven required checks, squash only, no force push, no deletion, no bypass); secret scanning; push protection; Dependabot; CodeQL; private vulnerability reporting; actions pinned by commit; interaction limits. `just merge` stays the only way to merge. The repository stays public; `LICENSE` stays "proprietary and confidential" | On (D-113, D-111). `SECURITY.md` and the correction of `docs/process/automation.md`: done in B0.13 (D-124) |
| Build environment | No personal mail, drive or calendar connectors in the environment where agents build; a token scoped to this repository; no `pull_request_target`; no self-hosted runner | Proposed; required by go-live gate 2 |

**FO-20, part by part (D-114 item 3).** Adopted: the try-out script for every package that changes a screen (D-107), which Claude may run (D-121 item 1). Not adopted: the cap on packages waiting for a try-out (O-13 answered: no cap, D-121 item 2). Adopted since: decision records only for binding choices (D-150). Proposals, waiting for the owner: three risk tiers, low, normal and high; the decision-rights matrix (`docs/core-build-plan/15-architecture.md`, ADR-029).

**Deliberately not adopted** (FO-20): delivery metrics of the DORA kind; a mutation-score gate; a merge queue; a second decision-record system with one file per decision. Each adds weight for a team of one owner and no operator, and none addresses the fault that was measured.

### Which Claude tool for which job

| Tool | Use it for | Why |
| --- | --- | --- |
| **This planning conversation** | Research, plans, reviews, documents | Its workspace is temporary, so it is the wrong home for a codebase that will grow for two years |
| **Claude Code on your computer** | The build itself, in a real repository | It works in your project folder, runs the Rust and web builds and the tests, and keeps everything in version control. The terminal, the desktop app and the editor extensions run the same engine and share project settings. |
| **Claude Code desktop app** | Interface work and reviewing changes | It shows differences visually, previews the running web application in a browser pane, and runs sessions side by side |
| **Claude Code in the terminal** | Scripted and automated work | It has the complete feature set, including scripting |
| **Claude Code cloud sessions** | Long tasks that need little steering | They keep running after you disconnect |
| **The repository host** | The code, automated checks, review of changes | One history, backed up, with checks on every change. The repository is public by the owner's choice and guarded by a ruleset on `main` (D-113) |

> Claude Code details are from its documentation, listed under Sources, and may change. The working practices are my recommendation.

## 12.6 Risks

Scope is the largest risk, and the plan contains it by making every phase useful on its own. After scope, the ones that matter most now are: no market evidence, the owner's try-out time and inputs, the model-core rebuild, wrong quantities and rule values, and the feel of the plan editor. Each has a containment below.

### Risk register: thirty-five risks and how each is contained

| Risk | Why it matters | Containment |
| --- | --- | --- |
| **Scope** | The full vision is larger than any one-person build has delivered | Every phase ends in something usable and sellable. B1 ships as a product, so income and real use begin early while the full plan continues. |
| **No market evidence** | No architect has been asked what he would pay for. The first paid product is a proposal. High likelihood that some part of the order is wrong; the effect is months of work on the wrong thing | The field study now and at each phase end; B1 is re-ordered on its result (FO-4; U-24) |
| **The owner's try-out time** | Less of a limit since D-121: Claude runs the try-out in the browser and there is no cap on packages waiting (O-13 answered). What remains is that a person may feel what a scripted try-out misses | Short scripts; sizes given in owner hours; the dated input list first in the status file |
| **Owner inputs arrive late** | Some have been open since 6 December 2026. B0.6, B0.7 and B0.20 stay in review without them | Synthetic sites and briefs let building go on; such checks hold back no package, and owner checks hold the phase gate (D-148, D-153) |
| **The model-core rebuild runs long** | It is the largest package so far, with no comparable measurement. Nothing visible is delivered while it runs | Built beside the old crates; tests ported, none dropped; done once (B0.14) |
| **Wrong quantities** | One bad bill of quantities ends trust in the tool | Reference tests on every component formula, measurement rules verified against code text, traceability from every number to its elements |
| **Rule values are wrong, or cite the wrong edition** | Bye-laws are amended, and an AI can misread or invent a clause; the effect is a wrong drawing with a professional's name on it | Every value carries its source, adoption status and assurance; nothing counts as checked until a person confirms it, where it bites, never in bulk; the engine does the arithmetic; verified sheets for Uttar Pradesh; the lawyer's wording (FO-15) |
| **Library depth** | About 180 families, each with sized types and compositions, is a large body of content to get right | The agent drafts every type from the library data. A hand-checked take-off moves a type from draft to verified, and the status shows wherever the type is used. The most used families are verified first. |
| **Automatic repair** | An automatic fix can be wrong, or make something else worse | Repairs to a project are ordinary commands that can be undone, and wait for a person's approval (D-079). Repairs to the application pass the whole test suite and a staged release, and a person approves every release (D-103). Every repair is logged, and a failed one says what it would take. |
| **Shared content** | A rule sheet or component published by one user can be wrong, outdated or not theirs to share | Every shared item is audited before listing and shows its status and author. Disputes are visible to all. Projects keep the version they used. The publisher confirms the right to share. |
| **Map data and indicative figures** | Open data is uneven across Indian cities, paid data restricts use, and an indicative figure can be taken as a survey | Show source and confidence on every layer. Make the context editable. Never treat a map as a survey. Cut and fill is computed only once a building exists. |
| **AI cost and change** | Model prices and features shift, and assistant integrations change without notice. Every cost figure is an estimate until measured | The gateway isolates the product from any one provider. The cost of a run is measured when a key exists (key check V9 of B0.7); caps are on by default (§ 12.9). Usage credits pass the cost through. |
| **Licence and name** | The code must be clean of copyleft, and Forma is Autodesk's name in this industry | No Forma source, permissive libraries only, a licence check on every build and a lawyer's review before release (O-12). Arcazar BIM Studio is the working name, with a trademark and domain check before anything is public (O-1). |
| **Library licences differ from memory** | A licence read from memory can be wrong | Licences read at source in B0.16; `docs/libraries.md` is the gate |
| **Large models in a browser** | Memory and frame rate limit model size on phones | A first measurement in B0.5: 5,000 elements over 20 levels, memory and frame time recorded (D-039). Memo tables measured at 50,000 elements in B1.4. Stream and instance geometry. |
| **Competition** | Autodesk Forma and Snaptrude already serve early design in the browser. Snaptrude's India gap is "low today, could close quickly"; Motif and Qonic ship trust features | Compete on distinct ground: verified Indian rules, IS 1200 quantities, authority drawings, component-level quantities, open AI choice, price (`docs/core-build-plan/18-market-and-competition.md`) |
| **Plan editor** | A drafting canvas that feels right is the largest piece of interface work, and architects judge it in seconds | Limit it to building elements. A feel trial before the plan editor is built: snapping, typed dimensions and dragging a wall, tried by working architects (D-039). Give B2 more time. Test with working architects every two weeks. |
| **Quality of generated plans** | No AI today designs good floor plans from nothing reliably | The solver proposes and the core judges; assemble from templates. Keep everything editable. Measure quality with the evaluation suite, not by impression. |
| **The solver erodes the core rule, or is too slow or not repeatable** | The solver only proposes | Settled by the trial of B0.16: our own packer in the core, the same rooms on Windows and on Linux, a fixed count of steps, and a judge apart from it (D-189) |
| **Brief intake invents rows** | A programme row the client never asked for corrupts every figure after it | Code parses, the model maps columns; the quarantined reader in a sandboxed parser; "zero invented rows" is a check (B1.12) |
| **Graph drift** | The design graph and the model could disagree | No command can write a derived edge; the self-audit compares (B0.9) |
| **Vector sections and elevations** | Clean line drawings need hidden-line removal, which is hard to make dependable | A prototype at the start of the drawing set (B2.6), trying an existing edge-projection library before writing our own |
| **The portal needs a file Arcazar may not be able to write** | Unknown until the spike (U-03, U-04) | The portal spike before any B2a work; the claim stays "for the licensed person to finish and file" |
| **Approval fatigue** | A person presses Keep without reading. High in any approval design | Three weights; a target of at most eight approvals for a house; what got worse is shown first; no "approve all" |
| **Cost of autonomous runs** | A long unattended run can use a great deal of AI model time | A budget on every run, cheaper models for routine steps, and usage credits so cost follows use |
| **Our own run queue** | The agents run on the queue of B0.4, not on DBOS: DBOS recovered from every kill in the trial of 22 December 2026, but its 15 tables carry no account, project or row-level security (D-166) | Restart, limits and isolation are tested at every step of a run; the engine sits behind one small interface; DBOS stays the way back if our engine fails its restart check |
| **The geometry fallback fails its trial** | Some cuts may need a mesh boolean (U-06) | Our own sweep-and-clip kernel is primary; hand-written special cases or a server-side route for the four hard cases (D-109) |
| **Studio rendering** | An image model may change the building, and a series must stay consistent | Renders are guided by our own view (depth, edges, material map); fixed camera and seed; every render records model, guides and prompt; labelled as visualisations, never evidence (D-047). Every job states its credit cost first. |
| **Dependence on libraries** | A library can be abandoned, change its licence or carry a defect | Each sits behind our own interface with our own tests. Versions are pinned. The register records the route out. Critical geometry is cross-checked against a second library. |
| **A public repository built by AI agents** | Text inside content could be taken as an instruction; secrets could be pushed. Medium likelihood, high effect | The repository protections (D-113); the instruction boundary (D-106); real rule packs and prompts outside the repository, loaded by hash (D-111) |
| **Office accounts weaken isolation** | Several people in one account change the isolation model | One person per account until B5.10 (D-110); the leak suite with two separate accounts in every phase, extended to two offices and to roles before any office feature ships |
| **No one to operate the service** | Certain at go-live unless a person is named | Go-live gate 11; no service level promised at first |
| **The provisional package list is taken as fixed** | Most packages after B0.9 are a provisional list | Rule 10: `/phase-plan` writes each phase when the one before passes its exit test |
| **A long build with short memory** | An AI session remembers nothing of the last one, so plan and code can drift over two years | Specifications, decisions and status live in files. One work package per session. Tests are the referee. |
| **Professional responsibility** | Outputs look authoritative, but the architect and engineers remain responsible for them | Clear terms, drafts marked as drafts, code checks presented as aids ("no breach found in N checks", never "compliant"), sign-off by named people |

## 12.7 Decisions that are yours

Two lists. The decision log's open items O-1 to O-13 are the owner's own questions. FO-1 to FO-21 are the items raised with the adopted plan; each has a default the work proceeds on, and the owner can reverse any default, item by item. The work package that needs an item names it under `human_inputs`.

### Open items of the decision log

| No. | Open decision | Needed by | State on 23 December 2026 |
| --- | --- | --- | --- |
| O-1 | Trademark and domain check on the name Arcazar, including similar names already used in architecture | Before anything is public, B1 at the latest | Open |
| O-2 | The ten Uttar Pradesh cities and their authorities | Start of B1 (B1.3) | Open |
| O-3 | The one authority and building category verified in B0, with the bye-law document | B0.6 | Answered: every development authority of Uttar Pradesh, byelaws of 2025 (D-147) |
| O-4 | Five reference sites with hand calculations | B0.6 | Open. Claude worked out five sites; the owner's confirmation makes them fixtures (V4, V36 of B0.6) |
| O-5 | The repository host account, and the hosting accounts for the server and database | B0.1 and B0.4 | Repository done (B0.1). Hosting chosen: Google Cloud, Mumbai (D-037); nothing deployed until go-live (D-061) |
| O-6 | The sign-in service, after the comparison in B0.4 | B0.4 | Chosen: Google Identity Platform (D-037); used from go-live |
| O-7 | The address search service, after the comparison in B0.5 | B0.5 | Chosen: Photon on OpenStreetMap data (D-044) |
| O-8 | The Claude API key and a monthly spending limit for development | Near the end of development (D-148) | Open; blocks nothing |
| O-9 | Whether customers may bring their own AI keys. Claude is the default model | B1 | Open |
| O-10 | The payment service | B1 (B1.20) | Open |
| O-11 | Two or three working architects who will test every phase | B1 | Open; widened to the field study with five practising architects (§ 12.12) |
| O-12 | The legal owner named in the licence, and a lawyer's review | Before release | Open (D-111) |
| O-13 | Whether at most two packages may wait for the owner's hands-on try-out before a third starts (D-107) | B0.18 | Answered: no cap (D-121 item 2) |

Other questions from the original list, still the owner's: which element families are verified first (B3.5); whether to bring in a front-end developer for the plan editor (start of B2); whether B1 launches publicly as a feasibility tool or stays private until later (covered by FO-4 and the go-live gates, § 12.13); the map tiles for production (self-hosted Protomaps, D-014).

### Owner items FO-1 to FO-21, each with its default

| # | Question | Default the work proceeds on | What it blocks or shapes | State on 12 December 2026, with later changes |
| --- | --- | --- | --- | --- |
| FO-1 | Which national code edition do rules cite? | As decided in D-103: the real name NBCS 2026; a rule with legal force cites the edition the adopting law cites (NBC 2016 for UP today); the NBCS value is shown beside it as guidance | B0.6. Every rule with a fire or height threshold (15 m in UP law; 24 m in NBCS 2026 Part F) | Default adopted (D-112). B0.6 applies it |
| FO-2 | Rule sheet or rule language? | Both: the any-city rule sheet is restored with community sheets and D-008's cities; format-2 packs, extended, are the verified layer | B0.6 specification; B1 rule coverage | Default adopted (D-112), and applied in B0.6. Since D-156 the governing sheet is chosen from the site; a sheet of the person's own is used only where the database holds none (D-164) |
| FO-3 | A separate Rust authority service (it would reverse D-003)? | No: a Rust library inside the Python server on one always-on instance; a service only when command acknowledgement p95 exceeds 150 ms under load or one node cannot hold the open projects | B0.14 | Default adopted (D-112). B0.14 builds `core.authority` as a library |
| FO-4 | What is sold first? | The B1 site and concept studio (feasibility report and preliminary design set); the sanction set is the second paid step at B2a. Tested in the field study. No market evidence exists for either | The order of B1 and B2a | Default adopted (D-112); the field study tests it |
| FO-5 | Reinforcement schedules: is there a market, and who checks them? | Kept as the BBS group (B5.9), before the collaboration group, as a "BBS draft for checking", after two contractors and two structural engineers are consulted; checked by a named engineer of the party that uses it | The BBS group (B5.9) | Default adopted (D-112); waits for the consultations before B5.9 |
| FO-6 | For information: parallel agent work | Parallel for options since B0.7 (D-166); merged parallel work later, only on a measured gain | Nothing; for information | For information |
| FO-7 | Prices, caps and seats | Seat plus project pack, with a small included AI allowance shown in rupees; caps of ₹150 per run (raisable to ₹500 with a Confirm), ₹500 per project per day, ₹3,000 per account per month while free; the owner names the platform valve as a number; non-issuing drafter seats as a proposal. Plausible seat price ₹2,500 to ₹3,500 a month before GST (proposal, no market evidence). All cost figures are estimates, not measured | B1 go-live gate 7 (§ 12.13) | Default adopted (D-112). Open: the platform valve as a number, needed for go-live gate 7 |
| FO-8 | Which workspace layout? | The approved D-040 workspace stays current; one proposal is tested with five practising architects; the owner decides after | Any further change to `web.shell` | Default adopted (D-112). Changed since by the owner: the one layout of B0.23 (D-172, D-176); the bars of D-040 stay. The field study tests that layout. **Since D-191:** the owner chooses a new screen from three working prototypes (B0.24), without waiting for the study. **He chose desktop option C on 2026-12-25 (D-196)** |
| FO-9 | Where do real rule packs and prompts live? | The repository stays public. No verbatim BIS text in it, from now. Engine, format and synthetic packs public; real packs with quotes and sources, and production prompts, in a private store loaded by hash. A lawyer confirms | B0.6 (where the first real pack is stored) | Decided (D-111): real rule packs and production prompts outside the public repository, loaded by hash. The lawyer's confirmation is still to come |
| FO-10 | Licence wording of the public repository | "Source visible, all rights reserved, no licence granted", worded by a lawyer; no outside contributions; D-001 superseded only in the word "private" | B0.13 (the `LICENSE` correction) | **Decided otherwise (D-111):** `LICENSE` stays "proprietary and confidential", all rights reserved; the repository stays public |
| FO-11 | Who operates the service after go-live? | Business hours, best effort, no service-level promise at first; a named person or firm is a go-live gate with a cost line | B1 go-live gate 11 (§ 12.13) | Default adopted (D-112); the operator is not yet named |
| FO-12 | Office accounts and share links at the B1 launch (changes D-006 and D-061)? | Yes: owner, editor, viewer and an export permission; share links as server-rendered pages | B1 scope | **Decided otherwise (D-110):** no. Office accounts, share links and comments by others are B5.10 to B5.12, the last group of B5. One person per account until then (D-006) |
| FO-13 | Layout solver on the server (an exception to D-003)? | Approve after the solver trial: the solver proposes, the core judges | B1 options | **Decided after the trial, 2026-12-24 (D-189): no exception.** Our own packer, in the core |
| FO-14 | When does higher autonomy arrive? | T1 "propose and wait" is the default. T2 from B2 as a short allow-list. T3, full automation on request, from B4 once the stated faults are fixed and T1 results are measured | Agent forms 3 and 5; how plan 12's "unattended run" is read | Default adopted (D-112) |
| FO-15 | The lawyer's work, to start now | Wording for assurance and liability, the Issue declaration, terms and privacy notice, the retention table, the evidence retention period (proposal: project life plus eight years), DPDP roles, BIS quotation | B1 go-live gate 9 (§ 12.13); the paid product | Default adopted (D-112); the lawyer is not yet engaged |
| FO-16 | Owner inputs that block the first product | A dated list at the top of the status file (§ 12.12): the UP authority, category and bye-law document; five sites with hand calculations; a DXF survey; an API key with a spending limit; three briefs. Until the five sites arrive, synthetic reference projects | B0.6, B0.7, the B0 exit test | Default adopted (D-112): the dated list (§ 12.12) goes at the top of `docs/status/B0.md` |
| FO-17 | Urgent actions for the next build session | Turn on the ruleset on `main`, secret scanning, push protection, Dependabot, CodeQL, private vulnerability reporting and interaction limits; rotate every credential ever committed; add a rule on instructions to `CLAUDE.md` (the owner approves that change); correct `LICENSE` and `automation.md` | B0.13; go-live gates 1 and 2 (§ 12.13) | **Done in part (D-113):** ruleset on `main`, secret scanning, push protection, Dependabot, private vulnerability reporting, CodeQL, pinning by commit and interaction limits are on; the credentials of D-086 were changed. Not adopted: the `CLAUDE.md` line (replaced by the instruction boundary of D-106) and the `LICENSE` change (D-111). `SECURITY.md` and `docs/process/automation.md` were done in B0.13 (D-124) |
| FO-18 | Tax, payment and insurance | Prices quoted with and without GST; annual prepaid plans and UPI; errors-and-omissions insurance before the paid launch (unverified, U-27) | The paid launch | Default adopted (D-112) |
| FO-19 | Urdu and right-to-left | Deferred; no evidence of need. Logical CSS keeps it possible | Nothing now | Deferred |
| FO-20 | Decision-rights matrix and process changes | Approve the matrix; adopt the two-in-review limit and the owner try-out script; do not adopt the heavier process proposals (DORA metrics, mutation-score gate, merge queue, a second decision-record system) | Repository process documents, in a build session | In part (D-114 item 3). Adopted: the try-out script (D-107), which Claude may run (D-121 item 1). Not adopted: the two-in-review limit (O-13 answered: no cap, D-121 item 2). Adopted since: decision records only for binding choices (D-150). Proposals, waiting for the owner: the risk tiers (low, normal, high); the decision-rights matrix (§ 12.5) |
| FO-21 | The full list of plan decisions the documents change | The table of decisions and plan sections changed, for his approval. Most original decisions stand | The decision records D-103 to D-113 | Adopted with corrections (D-103, D-112) |

## 12.8 Deferred items, each with a measurable trigger

Every deferred item names the measurement or event that brings it back. Triggers are recorded in the backlog section of the phase status file. Nothing here is "cut": where one of the owner's goals is involved, the phase and entry conditions are stated. The in-browser path tracer and Blender Cycles on cloud graphics servers were removed by D-047 and stay in the backlog, to be revisited only if customers need physically exact light.

| Deferred item | Cheap provision kept now | Trigger that brings it back |
| --- | --- | --- |
| A separate Rust authority service | `core.authority` as a library; one in-memory session and one lock per open project | Command acknowledgement p95 above 150 ms under the load test, or one node cannot hold the open projects |
| Node leases and fencing tokens | The log key as the fence, on three conditions; a two-writer test that covers the gap case | More than one writer node per project, and a test showing the key is not enough |
| A separate approvals process, origin and KMS key | The authority verifies a signature it cannot produce; signing is a small component with its own key file | The origin at go-live (B1.20, gate 3); the separate process and its own key with office accounts (B5.10) |
| Merged parallel agent work | Workers side by side, each on an option of its own; options never merged (D-166) | Tasks proven disjoint by server-derived read sets, and a measured gain; B2 at the earliest |
| T2 allow-list | T1 as the default | The T2 entry conditions of the autonomy tiers; B2 at the earliest |
| T3 delegation grants (full automation on request) | T1 as the default | The T3 entry conditions; B4 at the earliest |
| Provisional work at decision points | Decision points wait | A measured wait at decision points that users object to |
| Memory beyond full-text search (vectors, knowledge graph) | Exact clause lookup; PostgreSQL full-text search; the run record | A retrieval test set shows full-text failing |
| Opening the tool server to outside users | Built in B0.7 and reached from this computer only, by the owner's own assistant (D-148, D-170) | Go-live has happened, and an outside user asks |
| DBOS as the run engine | Our own queue behind one small interface (D-166) | Our engine fails its restart check |
| salsa | Memo tables in `core.graph` | The 50,000-element measurement fails |
| Cedar or OpenFGA | One evaluator over one role × action × resource-class table | Customer-defined policy is required |
| The scale deployment profile; a self-hosted telemetry stack | GL-small; OpenTelemetry instrumentation; managed logs, metrics and traces | Measured load at scale; for the telemetry stack, the managed bill exceeds the cost of running our own, with an operator in place |
| Per-person encryption keys | Erasure by deleting rows, with the erasure list | A lawyer says it is required |
| Log tiering to object storage | `project_id` first in every key | A size alarm |
| Loro or Yjs | — | Live co-editing of long text is built (B5.10) and command ordering proves too coarse |
| WebGPU | WebGL2 | A measured need |
| Land units: square yards, acres, bigha (IMP-354) | Areas in m² or ft² (D-125) | The owner or a paying office asks |
| Interface translation; Urdu and right-to-left | ICU strings; Hindi and mixed input to the agent | The first paying office that asks (FO-19) |
| The pack-update workflow | Packs pinned per project | A second pack version exists |
| Embodied carbon | The material record's carbon field | The owner's decision and a licensed factor source |
| The Revit add-in | IFC export with a fidelity report | Chosen at B2.14 from pilot users' needs |
| The BBS draft group | The schedule tool takes the engineer's design as input | Its four entry conditions; FO-5 |
| Office accounts, share links, comments by others and every feature for several collaborators | Account and project on every record (already so) | The complete pipeline has worked with one account, tested hands-on on this computer over an extended period; then built as B5.10 to B5.12, the last group of B5 (D-110) |
| Construction tracking, energy and carbon analysis, automatic routing of services, a marketplace | — | Beyond B6 (§ 12.4) |

## 12.9 Numbers that must agree

One value each, in every plan file. "Proposal" and "estimate" are part of the value.

| Subject | Value |
| --- | --- |
| Exchange rate | ₹93 to the US dollar (re-check against the RBI reference rate on the day) |
| Cost of one "plot and brief to LOD 300" run | Sequential design: about ₹90 to ₹250. Parallel design: about ₹1,100 to ₹2,500. Estimate, not measured |
| AI cost per architect per month, typical use | Sequential: about ₹1,300 to ₹1,900. Parallel: about ₹8,400. Estimate, not measured; usage is assumed |
| Plausible seat price | ₹2,500 to ₹3,500 a month before GST. Proposal, no market evidence |
| Spending caps (beta) | ₹150 per run, raisable to ₹500 with a Confirm; ₹500 per project per day; ₹3,000 per account per month while free; platform valve: a number the owner sets. Proposal (FO-7) |
| Gate A skip threshold | ₹50. Proposal |
| Parallel tasks | 4 side by side for each worker program (D-169). A run has at most 8 tasks and 2 rounds (D-166); an account has at most 3 runs at once (D-175) |
| Limits of a run and of a task | A run: 150,000 tokens and ₹150. A task: 20 steps, 3 refusals in a row, 2 attempts (D-166) |
| Outside assistants | 5 connections to a project at once; 2,000 calls for each; ended after 30 days (D-170) |
| Changes per proposal | At most 2,000; "large" above 200 |
| Approval card lifetime | 7 days |
| Approvals for a house to LOD 300 | Target: at most 8, at most 3 Confirm |
| Tools per agent profile | About 20 at most; about 10 for the agents of B0 |
| Turn cap per task | 20 steps in B0 (D-166); about 30 for the pipeline of B1 |
| Evaluation gate | Safety suite 100% contained; a stated share of tasks at three passes out of three (proposal: 95%); written before the first run |
| First go-live size | About 20 accounts, 200 projects, one person per account (D-006). From B5.10: 8 editors per project. Proposal, to derive in the field study |
| Hosting cost | GL-small about ₹25,000 a month; the larger footprint ₹0.85–3 lakh a month. Estimates, not measured (U-41) |
| Hosting target | At most ₹300 per architect per month. Proposal |
| Service level | None promised at first go-live; business hours, best effort. 99.5% later, with a second responder |
| DPDP main duties | From about 13 May 2027 (from law-firm summaries; Gazette to be read, U-09) |
| Roles | B0 to B5.9: one person per account (D-006). From B2: the signatories Structural engineer and Licensed technical person named on each issue. B5.10: owner, editor, viewer, plus an export permission, then the six-role table (D-110) |
| Length tolerance | 1e-6 m (current value kept) |

## 12.10 Where every old roadmap item went

Old identifiers are used here and in one column of the improvement register (`docs/core-build-plan/17-improvement-register.md`), nowhere else. The earlier improvement work (before D-103) listed 73 roadmap items, 32 "new" items and 11 migration steps; each is listed once below, with the work package that now holds it. The provisional package outlines of the earlier phase briefs (B1.1 to B6.6, 62 packages) are listed in the fourth table, because their numbers are now reused with other meanings. Result words: **Kept** · **Kept, re-phased** · **Changed** · **Split** (parts in more than one package) · **Deferred to a trigger**.

**Check, by script on 12 December 2026:** 73 + 32 + 11 = 116 identifiers in Tables 1 to 3, and 62 earlier package outlines in Table 4; each appears exactly once; none is without a destination. Results, Tables 1 to 3: Changed 45; Deferred to a trigger 3; Kept 52; Kept, re-phased 7; Split 9. Table 4: Changed 8; Kept 33; Kept, re-phased 8; Split 13.

**Table 1. The 73 roadmap items of the earlier improvement plan.**

| Old item | What it was | Now in | Result | Note |
| --- | --- | --- | --- | --- |
| S0-01 | Take the decisions; write decision records; amend plan files; add module cards | Adoption (D-103 to D-113); B0.14 for the two cards | Changed | Recorded as D-103 to D-113, with owner items FO-1 to FO-21 (§ 12.7). Only two new module cards: `core.graph` and `core.authority` |
| S0-02 | Correct stale plan text | Adoption (D-103); B0.18 for what the try-out finds | Kept | — |
| S0-03 | Programme import and export from spreadsheets | B0.15 | Kept | First checked against what B0.12 built; only what remains is built |
| S0-04 | Brief-versus-design panel | B0.15 | Kept | As above |
| S0-05 | Area types and tag categories; Department as a node | B0.15 | Kept | As above |
| S0-06 | First slice of `core.graph` | B0.14 | Kept | Built with the model core, before the rules |
| S0-07 | IFC class required on every kind and family | B0.15 | Kept | — |
| S0-08 | Re-scope the B0.7 specification | B0.7 | Changed | Re-scoped to a supervised team on options, with one gate (D-166) |
| S0-09 | Define the evaluation reference set | B0.7 | Kept | Synthetic examples until the owner's five sites arrive |
| S0-10 | Interface trial with a stopwatch | Field study (non-code track) | Changed | A field study with five practising architects replaces the timed trial |
| S0-11 | Licence verification batch | B0.16 | Kept | List corrected: Kùzu and LangGraph out; DBOS not taken (D-166) |
| S0-12 | Published shortcut list; ground plane and grid | B1.14 | Kept, re-phased | No user needs it before the B1 interface work |
| S0-13 | Solver trial | B0.16 | Kept | Done; FO-13 decided (D-189) |
| B0-01 | B0.6 rules and research | B0.6 | Changed | After B0.13 and B0.14; two-layer rules; two worked UP rules first |
| B0-02 | B0.7 agent runtime and tools; the tool server | B0.7; B1.14 | Split | The agent team on our own queue, and the tool server for the person's own assistant, in B0.7 (D-166, D-170); sign-in for outside users in B1.14, when one asks |
| B0-03 | B0.8 reports with stamps | B0.8 | Kept | The specification as written; stamps on every figure follow in B1.4 |
| B0-04 | B0.9 audit with the new checks | B0.9 | Kept | Restored as written |
| B0-05 | Evaluation suite after every change | B0.7 | Changed | A minimal suite first: 10 to 15 tasks and a 10-case safety set |
| B0-06 | Re-plan dates for B0 exit and B1 | B0.17 | Changed | Done at every phase end, with sizes two ways |
| B0-07 | B0 exit review | B0.17 | Kept | — |
| B1-01 | Layout solver | B1.6 | Kept | Our own packer in the core (D-189) |
| B1-02 | Option fan-out and option cards | B1.7 | Kept | — |
| B1-03 | Value engine: stamps on every figure; salsa spike | B1.4 | Changed | Memo tables first; salsa only at its trigger |
| B1-04 | Orchestrator: lead profile, parallel workers, merge | B1.13 | Changed | A pipeline of stages as a code template; option branches in parallel, never merged; the acceptance check is rewritten |
| B1-05 | Design-process graph: generator register, stale list | B1.5 | Kept | Lives in `core.graph` |
| B1-06 | Presentation boards | B1.17 | Kept | In `web.reports` |
| B1-07 | Brief intake from PDF, Word and messy spreadsheets | B1.12 | Changed | Through the quarantined reader in a sandboxed parser |
| B1-08 | Sun hours, shadow study, solar path | B1.2 | Kept | — |
| B1-09 | Office accounts | B5.10 | Kept, re-phased | The last group of B5 (D-110) |
| B1-10 | Pinned comments in 2D and 3D | B5.12 | Kept, re-phased | The last group of B5 (D-110) |
| B1-11 | Bring in context as one action; datum | B1.1 | Changed | Cut and fill only once a building exists; site facts added |
| B1-12 | PDF and image underlays | B1.8 | Kept | — |
| B1-13 | Concept canvas completion | B1.8 | Kept | — |
| B1-14 | Core placement before floor plans | B1.6 | Kept | — |
| B1-15 | Area statement to local standard | B1.9 | Changed | No "super built-up" as a legal area; RERA companion areas |
| B1-16 | Merge adjacent plots; KML, GeoJSON and CSV boundaries | B1.1 | Kept | — |
| B1-17 | Interface rollout: mode rail and the rest | B1.14 | Changed | The layout part only if the owner decides for it after the field study (FO-8); the rest is built whatever the layout |
| B1-18 | Onboarding | B1.19 | Kept | — |
| B1-19 | Agent cost control | B1.13 | Changed | Caps as in § 12.9 |
| B1-20 | Saved task plans as office recipes | B1.13 | Kept | — |
| B1-21 | Hands-free benchmark | B1.21 | Kept | — |
| B1-22 | Offline work | B1.18 | Kept | A durable watermark; the queue is never cleared without the person's choice |
| B1-23 | AI impressions on boards | B1.17 | Kept | — |
| B1-24 | Developer pro forma | B1.9 | Kept | — |
| B1-25 | Options with own or shared programme; archive; combine | B1.7 | Changed | "Combine" waits for merge by re-execution |
| B2-01 | Rooms to walls, slabs and openings | B2.3 | Kept | — |
| B2-02 | Drawing set exit | B2.6 | Kept | The sanction set is split from working drawings |
| B2-03 | LOD ladder per element kind | B2.9 | Changed | Information completeness per deliverable checklist |
| B2-04 | Element details | B2.9 | Kept | — |
| B2-05 | Escape distance and accessible routes | B2.9 | Kept | Stays in B2, in B2b |
| B2-06 | Accessibility pack and authority pre-check report | B2.9 | Kept | Stays in B2, in B2b |
| B2-07 | Cost over time; unpriced items; take-off export | B2.12 | Kept | — |
| B2-08 | A licence-clean DWG route | B2.1 | Changed | The route is decided at B2 entry by the portal spike |
| B2-09 | Embodied carbon | No package until its trigger | Deferred to a trigger | Trigger: the owner's decision and a licensed factor source |
| B2-10 | Revit route decision | B2.14 | Kept | — |
| B2-11 | Typical units, floors and blocks with master editing | B2.9 | Kept | — |
| B2-12 | Assisted tracing of underlays | B2.13 | Kept | — |
| B3-01 | IFC4 export with a fidelity report | B3.3 | Kept | — |
| B3-02 | IFC import as reference | B3.4 | Changed | One of three ways to take consultant information |
| B3-03 | Render studio and materials tools | B3.6 | Kept | Draft walkthroughs per plan 10 |
| B3-04 | Compose a type from a specification sheet | B3.5 | Kept | — |
| B3-05 | Railings, curtain walls, sloped roofs, parametric stairs | B3.2 | Kept | — |
| B4-01 | Discipline-parallel agents with clash results | B4.4 | Changed | Sequential by default; the coordination workflow |
| B4-02 | Live co-editing | B5.10 | Kept, re-phased | The last group of B5 (D-110) |
| B4-03 | Public scoreboard and published LOD audit | B4.6 | Kept | — |
| B4-04 | BCF issue exchange | B4.2 | Kept | — |
| B4-05 | Office skills, connectors and memory | B4.7 | Changed | Skills and connectors kept; memory beyond full-text search deferred to its trigger |
| B4-06 | Security path: DPDP review, certification plan, residency statement | B1.20 (DPDP); B4.8 (the rest) | Split | The DPDP review moves to the B1 go-live gates |
| B5-01 | Revit add-in, if chosen | B5.4 | Kept | — |
| B5-02 | Enterprise sign-in | B5.5 | Kept | Built with the last group, after B5.10 (D-110) |
| B5-03 | Export vocabularies | B5.6 | Kept | — |
| B5-04 | Films, labelled visualisations | B5.3 | Kept | — |
| B6-01 | Phone and tablet | B6.1 | Changed | Phone limits: no Keep with statutory changes, no Confirm, no Issue |

**Table 2. The 32 "new" items of the earlier architecture.**

| Old item | What it was | Now in | Result | Note |
| --- | --- | --- | --- | --- |
| NEW-01 | Public-by-design hygiene | Done (D-113); B0.13 for `SECURITY.md` | Changed | Ruleset on `main` and scanning on since 12 December 2026 (D-113); the repository public by choice; `LICENSE` unchanged (D-111) |
| NEW-02 | National code reference | B0.6 | Changed | NBCS 2026 is voluntary; a legal rule cites what the adopting law cites (D-103, FO-1) |
| NEW-03 | Record the ADRs as files | None: not adopted (D-103) | Changed | One decision log stays; the file-per-decision system is not adopted, so there is nothing to build |
| NEW-04 | Local nightly backup and replay check | Backlog (`docs/status/B0.md`, item 53) | Kept | Not a fix to built work, so not in B0.13 (D-120); first checked against B0.10's backup and restore |
| NEW-05 | Clean log format | B0.14 | Changed | Versioned `TextRef` for all free text replaces the per-person record |
| NEW-06 | State and result fingerprints | B0.14 | Kept | — |
| NEW-07 | Server-derived read and write sets | No package until its trigger | Deferred to a trigger | Arrives with merged parallel work, B2.8 at the earliest |
| NEW-08 | Thin Rust authority | B0.14 | Changed | `core.authority` as a library in the Python server; a service only at its trigger |
| NEW-09 | Command versioning | B0.14 | Kept | — |
| NEW-10 | Approvals service with its own key | B0.13, B1.11, B1.20, B5.10 | Split | Approval record (B0.13); signing component and three weights (B1.11, D-179); own origin at go-live (B1.20); own process and key with office accounts (B5.10) |
| NEW-11 | DBOS with reference-only steps | B0.7 | Changed | Tried and not taken; the saved steps are kept, on our own queue (D-166) |
| NEW-12 | Single-task agent runs | B0.7 | Changed | A supervised team; a run may still hold one task (D-166, D-168) |
| NEW-13 | Pipeline runs, decision points, provisional branches, grants | B1.13; B2.8; B4.5 | Split | Pipeline and decision points B1.13; provisional work deferred; T2 at B2.8, T3 at B4.5 |
| NEW-14 | Agent panel cards, autonomy slider, cost meter | B0.7, B1.11 | Changed | Cards and cost meter kept; the slider is dropped for a two-state control |
| NEW-15 | Rule language engine | B0.6 | Changed | The verified layer on top of the rule sheet; eleven additions |
| NEW-16 | UP packs | B0.6, B1.3 | Changed | The state's byelaws in B0.6 and B0.20 (D-147, D-156); ten UP cities and Delhi in B1.3 (D-108); no verbatim BIS text; real packs outside the public repository, loaded by hash (D-111) |
| NEW-17 | Outbox, write-once storage, blob-first uploads, migration lock | B0.13; B2.7 | Split | Storage order already right (D-112); write-once storage B0.13; the outbox waits for the first Issue (ADR-011: keep, defer) |
| NEW-18 | Reports with stamps | B0.8 | Kept | Stamps on every figure follow in B1.4 |
| NEW-19 | Orchestrator fan-out | B1.13; B2.8 | Changed | Sequential first; option branches B1.13; merge by re-execution B2.8 at its trigger |
| NEW-20 | Memory | B1.13 | Changed | Clause lookup and full-text search (moved from B0.7, D-179); the rest deferred to its trigger |
| NEW-21 | Evaluation tiers; injection suites | B0.7, B1.12, B1.13 | Changed | Minimal first; injection suites with intake and the pipeline |
| NEW-22 | Split the model crate; typed ids | B0.14 | Kept, re-phased | Moved first: once, before rules and agents |
| NEW-23 | Change feed; renderer port; counters; lens switcher | B0.14, B1.14, B3.2 | Split | `web.state` port with B0.14; counters and lens after FO-8; renderer port B3.2; WebGPU at its trigger |
| NEW-24 | The 25 B1 product items re-based | Not an item | Changed | A pointer, not work. Its 25 items are mapped one by one in the first table |
| NEW-25 | Scale deployment | B1.20 | Changed | GL-small at go-live; the scale profile deferred to measured load |
| NEW-26 | DPDP readiness | B1.20 | Changed | A go-live gate; erasure by deleting rows; no per-person keys unless a lawyer requires them |
| NEW-27 | Incident response | B1.20 | Changed | Three runbooks and a named operator |
| NEW-28 | UP submission set | B2.7 | Changed | After the portal spike; B2a limits |
| NEW-29 | Agent Studio | B4.5 | Kept, re-phased | Plan 14 has it in B4 |
| NEW-30 | Consultant import | B3.4 | Changed | Three ways; the order is set by the field study |
| NEW-31 | Reinforcement schedules by rule | B5.9 | Changed | A "BBS draft for checking", last, on four entry conditions |
| NEW-32 | Fabricator model intake | B4.4 | Changed | Only if a fabricator model is supplied (§ 12.1) |

**Table 3. The 11 migration steps of the earlier architecture.** Each repeats work already in Table 2; it is listed so that no identifier is left unmapped, not as extra work.

| Old step | What it was | Now in | Result | Note |
| --- | --- | --- | --- | --- |
| M0 | Public-by-design hygiene | Done (D-113); B0.13 for `SECURITY.md` (code naming in B0.6) | Changed | As the first row of the second table |
| M1 | Clean log format | B0.14 | Kept | — |
| M2 | Server-derived read and write sets | No package until its trigger | Deferred to a trigger | With merged parallel work |
| M3 | Thin Rust authority | B0.14 | Changed | A library; the service is deferred |
| M4 | Approvals service, DBOS, single-task agent, grants | B0.13, B0.7; B2.8, B4.5 | Split | Approval record B0.13; agent B0.7; grants at T2 and T3 |
| M5 | Rule language engine and UP packs | B0.6 | Changed | Two layers |
| M6 | Outbox, write-once storage, blob-first uploads | B0.13; B2.7 | Split | Outbox deferred to the first Issue (ADR-011: keep, defer) |
| M7 | Orchestrator fan-out; memory | B1.13; B2.8 | Changed | Merge at its trigger; memory deferred |
| M8 | Split the model crate | B0.14 | Kept, re-phased | Moved first |
| M9 | Change feed; renderer port | B0.14; B3.2 | Split | `web.state` part with B0.14; renderer at B3.2 |
| M10 | Go-live readiness at scale | B1.20 | Changed | GL-small; the scale profile deferred |

**Table 4. The package outlines of the earlier phase briefs.** B0.1 to B0.9 keep their numbers and are in § 12.3.

| Old package | What it was | Now in | Result | Note |
| --- | --- | --- | --- | --- |
| B1.1 | Verified rule sheets for ten UP cities and Delhi | B1.3 | Kept | Delhi in B1, not B0 (D-108) |
| B1.2 | Community rule sheets | B1.3 | Kept | The any-city layer with community sheets |
| B1.3 | Charter and space programme | B0.12 (built); B0.15 | Split | The programme was built in B0.12; import, export and the brief panel in B0.15 |
| B1.4 | Location and context model | B1.1 | Kept | Address search already built in B0.5; units chosen at set-up in B0.11 (D-071) |
| B1.5 | Location analysis: road width per edge, sun and shadow, indicative overlays | B1.1; B1.2 | Split | Road width as site facts on edges (B1.1); sun, shadow and indicative overlays (B1.2) |
| B1.6 | Concept canvas in full | B1.8 | Kept | — |
| B1.7 | Site layout: generators, parking counts, open space | B1.6 | Changed | The layout solver proposes; the core judges (D-189) |
| B1.8 | Feasibility figures and a rough cost | B1.9 | Kept | Area-rate estimate and pro forma |
| B1.9 | Options | B1.7 | Kept | — |
| B1.10 | Massing in context; a real large project test | B1.1; B1.4 | Split | Context in B1.1; the 50,000-element measurement in B1.4 |
| B1.11 | Reports as PDF, Word and spreadsheet | B1.10 | Changed | The preliminary design set with the detailed feasibility report |
| B1.12 | Agent experience | B1.13; B1.14; B1.17 | Split | Pipeline and the agent's visual self-check (B1.13); chat and voice (B1.14); mood images as AI impressions (B1.17) |
| B1.13 | Repair extended to content; the application repair pipeline | B1.20 | Changed | A person approves every release of application code (D-103) |
| B1.14 | Product readiness: billing, samples, tours, terms | B1.19; B1.20 | Split | Samples and guided first run (B1.19); billing, credits and terms (B1.20) |
| B2.1 | Vector section prototype | B2.6 | Changed | The first step of the drawing set |
| B2.2 | Windows and layers; levels and typical floors | B2.2; B2.9 | Split | Typical floors with master editing in B2.9 |
| B2.3 | Plan topology | B2.2; B2.3 | Kept | `core.topology` |
| B2.4 | Plan editor: elements | B2.2 | Kept | — |
| B2.5 | Plan editor: editing tools | B2.2 | Kept | — |
| B2.6 | Floor assembly from templates | B2.9 | Changed | Typical units and floors with master editing; the solver proposes layouts from B1.6 |
| B2.7 | Underlays and assisted tracing | B1.8; B2.13 | Split | PDF and image underlays in B1.8; assisted tracing in B2.13 |
| B2.8 | Compositions | B2.9 | Kept | `core.compositions` |
| B2.9 | Library families I | B2.9 | Kept | Typed architecture |
| B2.10 | Quantities from plans | B2.12 | Kept | IS 1200 take-off and the tender BOQ |
| B2.11 | Drawing engine | B2.6 | Kept | — |
| B2.12 | DXF and PDF out; the DWG route | B2.6; B2.1 | Split | The DWG route is decided by the portal spike (B2.1) |
| B2.13 | Mark-up, gates and commands | B1.11; B1.14; B5.12 | Split | Stage gates with modes (B1.11); command search and shortcuts (B1.14); mark-up by others (B5.12, D-110) |
| B3.1 | Solids and 3D generation with Manifold | B2.3; B3.1 | Changed | The 3D raise in B2.3; our own sweep-and-clip kernel with a fallback trial (D-109) |
| B3.2 | 3D navigation and building structure | B3.2 | Kept | — |
| B3.3 | Element library: structure and envelope | B3.5 | Kept | "Library first" |
| B3.4 | Element library: interiors, services and site | B3.5 | Kept | — |
| B3.5 | Shared library | B3.5 | Kept | — |
| B3.6 | Sections, elevations and details | B2.6; B2.10 | Kept, re-phased | Needed by the sanction set and working drawings |
| B3.7 | Materials and assets | B3.6 | Kept | — |
| B3.8 | Layer-accurate quantities | B3.2 | Kept | From the 3D model |
| B3.9 | Render studio | B3.6 | Kept | Image models guided by our own view (D-047) |
| B3.10 | Preview rendering and images | B3.6 | Changed | The browser path tracer was removed by D-047 and is in the backlog; export to render tools as glTF and USD |
| B3.11 | IFC export and import | B3.3; B3.4 | Split | — |
| B3.12 | Client share link | B5.11 | Kept, re-phased | D-110 |
| B4.1 (old roadmap item; not the retired provisional B4.1) | Structure layer | B2.4; B4.3 | Split | Pre-size for sanction in B2.4; members and review in B4.3 |
| B4.2 | Services layers | B5.7 | Kept, re-phased | D-041 |
| B4.3 | Risers and shafts | B5.7 | Kept, re-phased | D-041 |
| B4.4 | Consultant files | B3.4 | Kept, re-phased | Three paths: referenced sheets, underlay and confirm, IFC |
| B4.5 | Clash detection | B4.4 | Kept | `core.clash` |
| B4.6 | Review workflow | B4.2 | Kept | With BCF |
| B4.7 | Team accounts | B5.10 | Kept, re-phased | D-110 |
| B4.8 | Live collaboration | B5.10 | Kept, re-phased | D-110 |
| B4.9 | Agent Studio | B4.5 | Kept | — |
| B4.10 | More AI models and outside assistants | B1.14; B4.6 | Split | The person's own assistant in B0.7 (D-170), outside users' from B1.14; further models marked supported by their scores (B4.6) |
| B5.1 | Sheets and drawing sets | B2.6; B2.7; B5.1 | Split | Sheets and the issue register from B2a; general arrangement sets in B5.1 |
| B5.2 | Published schedules of rates | B5.1 | Kept | — |
| B5.3 | Cost plan and 4D programme | B5.1 | Kept | — |
| B5.4 | Project report | B5.2 | Kept | — |
| B5.5 | Cloud studio rendering | B5.3 | Changed | Image and video models, not Blender Cycles (D-047) |
| B5.6 | Revit add-in | B5.4 | Kept | Only if chosen at B2.14 |
| B5.7 | Tender package | B5.2 | Kept | The delivery package; judged by the B5 exit test |
| B6.1 | Shell trial and choice | B6.1 | Kept | — |
| B6.2 | Phone and tablet layouts | B6.1 | Kept | — |
| B6.3 | Touch and pen | B6.1 | Kept | — |
| B6.4 | Voice-first runs | B6.2 | Kept | — |
| B6.5 | Review on site | B6.2 | Kept | — |
| B6.6 | Local cache | B1.18 | Kept, re-phased | Offline work comes in B1 |

The phase schemes "Stage 0", BP0 to BP6, R0 to R5, M0 to M10 and NEW-01 to NEW-32 are no longer used as work items anywhere. They remain only in these tables and in the improvement register's column of earlier identifiers.

## 12.11 Honest timing

### Planned again at the end of B0 (B0.17, 24 December 2026; D-039, D-190)

| Fact (measured, from the history of main) | Value |
| --- | --- |
| First to last day of B0 | 6 to 24 December 2026: 19 days, 17 of them with work merged |
| Packages built | 22, and B0.17 in work |
| The nine packages from B0.13 to B0.16 that were estimated (B0.13, B0.18, B0.14, B0.6, B0.8, B0.7, B0.15, B0.9, B0.16) | Estimated 20 to 41 agent days: the 21 to 42 below, less one for B0.17. Built in 10 working days, 13 to 24 December |
| Packages nobody had foreseen | 5 (B0.19 to B0.23), built inside the same 10 days |

**B1, an estimate and not a measurement.** 10 days ÷ 41 = 0.24 and 10 ÷ 20 = 0.50 of the old estimate. The 19 packages of B1 were put at 63 to 120 agent days. 63 × 0.24 = 15 and 120 × 0.50 = 60: **about 15 to 60 working days of building**, unforeseen packages included at the rate of B0. The middle of both ranges, 91.5 × (10 ÷ 30.5), is 30 days.

What this does not say: the rules of eleven places need official sources and a person's reading; go-live needs a lawyer, a penetration tester and an operator; and the owner's 28 to 41 hours are unchanged. In B0 the owner has tried no package to its end, so the speed of building is known and the speed of accepting is not. **The calendar is set by those, not by the building**, and no date is promised.

### Made on 12 December 2026

The figures and estimates of this section were made on 12 December 2026 and are kept as they were. By 23 December 2026, 18 of the 23 packages of B0 were built, and pull requests had reached number 225. B0 is re-planned at its exit (D-039).

**What was measured** (12 December 2026; `git log`, `gh pr list`, the status file):

| Fact | Value |
| --- | --- |
| First to last commit on main | 6 to 12 December 2026 |
| Commits on main; on all branches | 39; 269 |
| Pull requests | 58 opened, 37 merged |
| Time to build one package | Half a day to two days (from merge times: B0.2 about 2 days; B0.3 and B0.4 a few hours each; B0.5 about 20 hours; B0.11 about 16 hours; B0.12 about 4 hours for its six pull requests) |
| Packages tried hands-on and accepted by the owner | None |
| Plan 12's estimate for B0 | 2.5 to 3.5 months |

**What sets the calendar.** Not the build. Agents build about 15 to 20 times faster than plan 12 assumed (*measured*, on six days of history; U-38). The calendar is set by four things, none of them code:

1. The hours the owner can give to trying packages.
2. Inputs only the owner can supply (§ 12.12).
3. Outside people: a lawyer, a structural engineer, trial architects, a licensed person for the portal upload, a penetration tester, an operator.
4. Content work on rules, which needs official sources read and values confirmed.

**The estimate.** Everything below is an *estimate, not a measurement*. Agent days and owner hours are sums of the package tables (§ 12.2, § 12.3). No date is promised for any phase: D-013 and D-039 stand, the dates are re-planned at the end of each phase from the measured speed of that phase, and the first re-plan is at the B0 exit. Each package's log records agent days, owner hours and waiting days; after B0.13 and B0.14 there will be two real data points for owner time, which today has none.

| Phase | Packages to build | Agent days (sum) | Owner try-out hours (sum) | Calendar | What sets it |
| --- | --- | --- | --- | --- | --- |
| B0, the seven first packages | 7 | 16 to 34 | 10 to 14 | Not promised | The owner inputs for B0.6 and B0.7; the owner's try-out time |
| B0, B0.15 to B0.17 | 3 | About 5 to 8 | About 4 to 6 | Not promised | The solver decision; the exit try-out |
| B1 (provisional packages) | 19 | About 63 to 120 | About 28 to 41, without go-live | Not promised | Rule content for eleven places; 18 try-outs; the lawyer; the penetration test; the operator |
| B2 to B6 | 46 | Not estimated | Not estimated | Re-planned at the end of each phase from measured speed (D-039) | — |

**What three, six and twelve months could deliver.** This table is an *estimate*. It is **not a promise and not a plan date**. It shows what is possible if two assumptions hold, and neither could be verified (U-38): the owner can properly try and accept one to two packages a week; outside inputs arrive within weeks of being asked.

| By | What exists | Condition |
| --- | --- | --- |
| 3 months (mid-March 2027) | B0 complete and accepted by the owner hands-on: plot, the bye-laws of Uttar Pradesh, envelope, programme, room planning, feasibility report, the agent team, the self-audit. Shown to the five field-study architects on the owner's computer | The owner inputs of § 12.12 arrive in the first month |
| 6 months (mid-June 2027) | B1 largely built: the site and concept studio. A first payment is possible only after all twelve go-live gates of § 12.13 | Lawyer's wording, hosting and go-live decisions taken by month 4 |
| 12 months (December 2027) | B1 live with paying customers. B2a in part: the plan editor, the 3D raise, a first drawing set; the sanction set only if the portal spike has passed | Re-plan at the end of B1 |

Not deliverable in twelve months on any honest reading: structure and services coordination, the BBS draft, office accounts and working together (B5.10 to B5.12), construction tracking, the enterprise profile.

Plan 12's own estimates (§ 12.2) were made before any pace was measured. They are neither confirmed nor replaced here. The hours the owner actually has are not measured (U-38).

## 12.12 The non-code critical path and the owner's inputs

Nothing in this section is a coding task, and no package shortens it. Each row says what it blocks and what goes on without it. Dates in the "Needed by" column are *proposals* counted back from the first package that needs the input; the owner sets the real dates, and the list goes at the top of `docs/status/B0.md` (FO-16), which holds the answers given since: items 2, 3 and 4 are settled (D-121, D-124, D-147), and items 5, 6 and 7 hold back no package (D-148, D-153). Items 1, 5, 6 and 7 have been open since 6 December 2026 (*measured*, status file).

**A. Inputs only the owner can supply.**

| # | Input | Open since | Blocks | Needed by (proposal) | What proceeds without it |
| --- | --- | --- | --- | --- | --- |
| 1 | One real DXF survey of a plot, with one dimension he knows | 6 Dec 2026 | Script A of B0.18 (the survey step only) | 16 Dec 2026 | The rest of B0.18, and all of B0.13 |
| 2 | Starting `/wp-verify B0.12` and `/wp-close B0.12` (D-107). The try-out sitting is now Claude's browser try-out of scripts A, B and C (D-121 item 1); the owner may still try any package at any time | — | The close of B0.12 | 19 Dec 2026 | Everything: B0.13 and B0.18 go on, and Claude's try-out runs in B0.18 |
| 3 | `SECURITY.md` wording and the correction of `docs/process/automation.md`, the remaining part of FO-17 (the rest is on, D-113) | — | Part of B0.13 | 19 Dec 2026 | All else |
| 4 | Approval of the one UP authority and building category (the build session proposes it, with reasons), and the bye-law document in force (O-3) | 6 Dec 2026 | B0.6 | 26 Dec 2026 | B0.13, B0.14, B0.16; the rule engine against synthetic sheets |
| 5 | A Claude API key with a monthly spending limit, in the host's secret store (never in the repository, a log or a prompt) (O-8) | 6 Dec 2026 | The research step of B0.6; all of B0.7 | 2 Jan 2027 | B0.13, B0.14, the engine part of B0.6 |
| 6 | Five reference sites with his own hand calculations, made independently of the application (O-4) | 6 Dec 2026 | The B0.6 acceptance; the B0 exit test | 9 Jan 2027 | B0.6 is built against synthetic sites and cannot close; reference projects stay synthetic |
| 7 | Three written briefs in his own words, for three of the sites | 6 Dec 2026 | B0.15 (as sheets), B0.7 | 16 Jan 2027 | The agent is built and tested on synthetic briefs and cannot close |
| 8 | Any reversal of the defaults FO-1, FO-2 (rules) | — | The B0.6 amendments | 26 Dec 2026 | Work proceeds on the defaults (D-112) |
| 9 | Decision on FO-13 (solver), after the B0.16 report: **taken under the owner's authority, D-189; the owner may still change it** | — | B1.6 | B0 exit | All of B0 |
| 10 | Decision on FO-7 (the cap per run, and the platform valve number) | — | B0.7 (cap per run); B1.20 | 2 Jan 2027 for the cap; B0 exit for the rest | Work proceeds on the defaults |
| 11 | Decision on FO-8 (layout), after the field study | — | The layout part of B1.14 | After the field study | Everything else in B1.14 |
| 12 | Decisions on the proposed risk tiers and decision-log rule (§ 12.5). O-13 is answered: no cap (D-121 item 2) | — | The process changes in B0.18 | 19 Dec 2026 | Work proceeds without the tiers |

**B. Outside people the owner must find or engage.**

| # | Who and for what | Blocks | Needed by (proposal) | What proceeds without it |
| --- | --- | --- | --- | --- |
| 13 | **Five practising architects from small UP offices** for the field study (O-11, widened). First run now, on paper and on the owner's computer; again at each phase end | FO-8; FO-4 (what is sold first); the order of the consultant paths; the B2 exit test ("three working architects can draft and edit a floor without help") | Run now: as soon as the five are named (proposal: by 31 Jan 2027), and no later than the B0 exit | All of B0. B1 is built on the defaults and may be re-ordered by the result |
| 14 | **A lawyer** (FO-15, O-12): wording for assurance and liability; the Issue declaration; terms and privacy notice; the retention table; the evidence retention period; DPDP roles; BIS quotation; the legal owner named in the licence | The B1 go-live (gate 9); the Issue dialog (B2.7) | Engaged by 31 Jan 2027; documents by month 4 | All building. No outside user until it is done |
| 15 | **A licensed person and the authority's portal**, for the portal spike: the layer and colour manual; a known-good sample; one real upload. The reading list starts now | B2.1, and so all of B2a | Reading list now; the upload before B2 entry | B0 and B1. B2b can start without it; B2a cannot |
| 16 | **A structural engineer** to accept pre-sizing tables and results | B2.4 | Before B2 entry | B0, B1 |
| 17 | **Two contractors and two structural engineers** to say whether a "BBS draft for checking" has a market (FO-5) | B5.9 | Before B5 | Everything before B5.9 |
| 18 | **A penetration tester** for the approval path and isolation between accounts | The B1 go-live (gate 10) | Month 5 | All building |
| 19 | **A named person or firm to operate the service** in business hours (FO-11) | The B1 go-live (gate 11) | Month 5 | All building |
| 20 | **An insurer** for errors-and-omissions cover; **an accountant** on GST and payment (FO-18; U-27) | The paid launch | Month 5 | All building |
| 21 | **Official sources** for the ten UP cities and Delhi (O-2) | B1.3 | From the B0 exit | The any-city rule sheet works without them |
| 22 | **The owner's rate book; one real building with a manual take-off; a real consultant for a review cycle** | The B2b, B3 and B4 exit tests | Before each phase | All earlier phases |

**C. The field study** (not a package; ADR-064). Five practising architects from small UP offices. Run now and at each phase end. It covers: (1) six interface tasks on a paper or clickable prototype (FO-8); (2) what they would pay for first (FO-4); (3) how their consultants send information: IFC, DWG or PDF; (4) shared logins and authenticators; (5) their office machines, measured (the floor reference machine RM-0); (6) a hands-on hour with Snaptrude's free plan, ArchitectAI and BRIXX on one UP plot. Its results close U-21 to U-24. Until it runs, every design choice that rests on a practice claim is a proposal. No personal detail of a participant goes into the repository. Before go-live, outside feedback is given on this computer, beside the owner or by screen share (D-061).

**D. The portal spike** (not a package; ADR-057). Before any B2a drawing work: (1) obtain the current drawing-preparation manual and sample files for the development-authority portal and for one industrial authority; (2) read the UPSIDA Smart DCR scrutiny manual (so far read from a search extract only; it points to a DWG prepared to the system's own layers; *unverified*, U-04); (3) have a licensed person upload one Arcazar-made test file; (4) record the result and decide the DWG route. The file format and layer rules of the development-authority portal are *unverified* (U-03). Until the spike passes, the claim is "sanction drawings as vector PDF and DXF for the licensed person to finish and file". No document says "portal-ready". If the portal needs a prepared DWG that no permitted library can write, B2a changes shape.

## 12.13 The B1 go-live gates

Before any person outside the owner touches the product, all twelve are met (ADR-064). They are the content of package B1.20. No service level is promised at first go-live: business hours, best effort (FO-11). Go-live itself is phased: the parts move to Google Cloud one by one, each tested there before the next (D-061). Everything before B5.10 is one person per account, so the gates hold no item about offices or share links (D-110).

| # | Gate | State on 23 December 2026 |
| --- | --- | --- |
| 1 | **Repository:** ruleset on `main`, secret scanning, push protection, Dependabot, CodeQL, private vulnerability reporting, enforced SHA pinning, interaction limits, `SECURITY.md`; every credential ever committed rotated | Met (D-113, D-124; credentials of D-086 changed) |
| 2 | **Development:** no personal mail, drive or calendar connectors in the build environment; the instruction boundary of D-106 applied in the agents and tested by the injection suite; a token scoped to this repository | Open |
| 3 | **Approval:** the three-weight design; approval served from its own origin; CSP, Trusted Types, SRI and frame protection; passkey for heavy approvals with an authenticator-app fallback | Open (B1.11) |
| 4 | **Rules:** a reviewed UP plotted-residential pack; no submission export on unverified values; no bulk confirmation of statutory values | Open (B1.3) |
| 5 | **Files:** every server-side parser sandboxed; upload limits; hidden-text detection | Open (B1.12) |
| 6 | **Agents:** the injection suite passing, including hidden-text and typed-field cases; propose-only and egress tests passing; the tool server for outside assistants off | Open. The injection and propose-only tests pass with the test model (B0.7); a real model waits for the key (V11), and the rest for B1.13. Whether the owner's own assistant may stay connected after go-live is his decision then (D-148) |
| 7 | **Money:** the caps of § 12.9; a platform valve with a number; a kill switch the owner can use from a phone | Open (FO-7) |
| 8 | **Data:** the leak suite passing with two separate accounts; one real backup restore; the offline eight-hour test | Open (B1.18) |
| 9 | **Legal:** terms, privacy notice, data-processing terms and the Issue declaration written by a lawyer; the DPDP role table; breach and CERT-In runbook lines; the DBOS licence terms for production use read at source, if DBOS is ever taken back (*unverified*, U-19; it is not used, D-166) | Open (FO-15) |
| 10 | **Independent test:** one outside penetration test of the approval path and the isolation between accounts and projects | Open |
| 11 | **People:** a named person or firm who can operate the service in business hours | Open (FO-11) |
| 12 | **Support and leaving:** support access with consent and audit; whole-project export in open formats when a customer leaves | Open |

The DPDP Act's main duties apply from about 13 May 2027 (from law-firm summaries; the Gazette is to be read, U-09). That date falls before the earliest go-live in § 12.11, so the gate applies from the first paying user.

## 12.14 The first work packages in detail

Seven packages, in this order: B0.13, B0.18, B0.14, B0.6, B0.8, B0.7, B0.9 (D-120; B0.15 follows B0.23, D-172, and has its own specification, D-183). Each entry below is the content a specification in `docs/specs/B0/` needs. A build session turns it into the specification file by the usual method; a change to an existing specification is made by decision record. The try-out scripts are drafts: the build session finalises each against the screens as built (D-107).

### B0.13 Isolation and project data

| | |
| --- | --- |
| **Purpose** | Isolation is made watertight first, and each project gets a number people can say. The confirmed faults of built server and core work, which do not depend on the model rebuild, are fixed. The try-out repairs and the try-out of B0.5, B0.11 and B0.12 follow in B0.18 (D-120, D-121). |
| **Scope** | (1) **First: forced row-level security (D-105).** Every table that holds account or project data has row-level security switched on and forced. The eight SECURITY DEFINER functions that rely on the tables not being forced (`claim_job`, `expire_jobs`, `register_guard`, `register_upsert`, `register_definitions`, `register_write`, `register_mark_stale` and `register_replace`, D-114 item 8) are reworked so nothing bypasses isolation: `claim_job` and `expire_jobs` become SECURITY INVOKER, called by the existing worker role `arcazar_worker` through one policy on `app.jobs` for that role, with no new role; the six register functions run under the forced policies of the project set for the transaction (D-122 item 1). The database check fails for any table without forced row-level security, and the migration runner fails a file that leaves a table without it, checking after the forcing migration (`0005`) and every later file, since the first file creates tables before row-level security exists (D-122 item 1); both become part of the module contract of `infra.migrations` and of the leak suite. In the same first module (D-117 item 1): separate rules for reading and for writing on every table; office-layer rows of `catalogue_layers` writable only when no project is set (today the write rule lets an empty project through from inside a project); every link between project records includes the account and the project (the links of `commands`, `snapshots`, `elements`, `property_definitions` and `register_state` to their option leave out the account today); a key on `catalogue_layers` and a link to its project, so its project-layer rows are removed with the project; a link from an export to its job; and an advisory lock in the migration runner (`services/api/src/api/migrate.py`), so two runners never apply the same file twice. (2) **The project number (D-117 item 2).** Each project gets a sequential number within its account, shown as P-0001, never reused after a delete, beside its random internal identifier, which stays the database key; a project made by importing an archive gets the next number of the importing account, and the archive's own number is ignored; the projects page shows it. (3) The other fixes: a server-side approval record in place of the approval flag in the request body (`approved: bool` in the elements route); write-once storage, so a retry cannot overwrite a stored snapshot (the file is already stored before its record, D-112; that order is verified, not rebuilt), with each saved state stored under a path named by its content, so a retry after a failed save is stored under its own path and nothing stored ever changes (D-122 item 1); a save that fails is retried in the background, the screen keeps working, the "Saved" sign says plainly when a retry is waiting, and nothing typed is lost (D-122 item 7); test hooks out of production builds, after a production-safe replacement for `window.arcazar` and `planted()` is in place for B0.7's screen tools (`ProjectScreen` sets `window.arcazar`; `PlanView` and `View3D` read it; `planted()` is read by five panels (`ElementsTable`, `ElementQuestions`, `PlanningData`, `PlanningLayer`, `ProgrammePanel`); `apps/web/src/app/pageLink.ts` documents it as the surface B0.7's screen tools will call; D-112); core calls off the server's request loop, with `core-py` releasing Python's lock during core calls (D-112); and the sign-in service's key fetch (`PyJWKClient` in `services/api/src/api/auth/tokens.py`, called inside the request middleware of `services/api/src/api/web.py`) moved off the request loop (`docs/core-build-plan/15-architecture.md` sections 6.7 and 24.1; fixes to anything already built come first, D-104). (4) The start rule: `just next-package` and `/wp-start` accept a dependency that is done, or in review with only the try-out pending (D-114 item 1), read from a front-matter key `pending` on a specification in review: `pending: [try-out]` and nothing else (D-122 item 1). B0.12's verification may run at any time, started by the owner; `/wp-close B0.12` comes after the sitting of B0.18. (5) `SECURITY.md` and the correction of `docs/process/automation.md`, the remaining part of FO-17; the repository protections themselves are on (D-113) and are only read back here. (6) **Two projects at once:** one person works on two projects in two tabs, in turn, and each project keeps only its own work, shown by a browser test and by the short try-out below. |
| **Out of scope** | The repairs of D-119, the screen-test rule, the ribbon and table 9.9, the process changes and the owner's sitting (B0.18, D-120). Any new feature other than the project number (D-117 item 2). Any change to `core.model` (that is B0.14). Any weakening of a check: if a check seems wrong, it goes to the owner. The `LICENSE` text (unchanged, D-111). A line in `CLAUDE.md` about instructions (not added now, D-106). |
| **Modules** | `infra.migrations` first, with `infra.localdb` (the database check), `server.jobs`, `server.register` and `server.accounts` (the functions and the leak suite under forced security, and the key fetch); `server.projects` (the project number) and `server.files` (the number at import, and write-once storage); `server.approvals`; `core.api` (`core-py` only) and `server.app` (core calls off the request loop); `web.state` (the page link), `web.shell` (the project number on the projects page and the two-tab test), `web.properties`, `web.canvas` and `web.view3d` (the test hooks); `infra.pipeline` (the production build and the start rule) (D-116, D-117, D-120); `docs/status`. One branch and one pull request per module. |
| **Needs from the owner first** | The wording of `SECURITY.md`, or approval of a draft (owner input 3). The short try-out is run by Claude in the browser (D-121 item 1); the owner may also try it. |
| **Acceptance checks** | 1. A table without forced row-level security fails the migration check, run after the forcing migration and every later file (D-122 item 1). 2. All eight SECURITY DEFINER functions (`claim_job`, `expire_jobs`, `register_guard`, `register_upsert`, `register_definitions`, `register_write`, `register_mark_stale` and `register_replace`) work with forced row-level security (the job, register and leak tests pass with it forced on every table). 3. The database check reports every table holding account or project data as switched on and forced. 4. An approval sent with a hand-made request body and no server-side record is refused (a test that failed before). 5. A crash between storing a file and committing its record leaves no record pointing at a missing file; a retry is stored under its own content-named path and the first file is unchanged (D-122 item 1). 6. A production build contains neither `window.arcazar` nor `planted()`; the production-safe replacement serves `ProjectScreen`, `PlanView`, `View3D` and the five panels, and their browser tests pass. 7. A slow core call does not delay a second request (measured). 8. `gh api` output shows the ruleset and the scanning settings still on, and `SECURITY.md` exists. 9. A slow key service does not delay requests that need no new key (measured; a test that failed before). 10. Two migration runners started together apply each file exactly once. 11. Every table holding account or project data has separate rules for reading and for writing, and none has one rule for both. 12. Inside a project, a write to an office-layer row is refused and a read of it succeeds; with no project set, the write succeeds. 13. Every link between project tables includes the account and the project, and a row that names another account's option is refused. 14. `catalogue_layers` has a key; deleting a project removes its project-layer rows and keeps the office layer. 15. An export that names a job not in its project is refused. 16. Two accounts each get P-0001 for their first project; a deleted project's number is never given again; an imported project gets the importing account's next number, not the archive's; the projects page shows each project's number. 17. `just next-package` lists a package whose dependencies are done, or in review with `pending: [try-out]` and nothing else, and blocks one with any other item pending (for example `pending: [check V13]`); `/wp-start` states the same rule. 18. One person with two projects in two tabs, editing each in turn, finds in each project's history only its own commands, on screen, on the server and after a reload. 19. A save request that fails once is retried in the background: the screen keeps working, the "Saved" sign says a retry is waiting, and the server then holds every change (D-122 item 7). 20. `just check` is green. |
| **Size (estimate)** | 1 to 3 agent days. Owner: the `SECURITY.md` wording. |

**Try-out script for B0.13** (about ten minutes; run with `just run`). Run by Claude in the browser, on-screen controls only, with the evidence in the log (D-121 item 1); the owner may also try it. A draft: the build session finalises it against the screens as built (D-107).

1. Sign in. On the projects page, create two projects. Each shows its number beside its name: P-0001 and P-0002, or the next two numbers of your account if you made projects before.
2. Open the first project in this tab. Open the projects page in a second tab and open the second project there.
3. In the first tab, place one box (Concept → Box, then click on the plan). In the second tab, place two boxes. Go back to the first tab and place one more.
4. Reload both tabs. The first project has its two boxes and the second has its two. Neither shows the other's work.
5. Say aloud anything that confused you. The session writes it down as a fault or a note.

### B0.18 Try-out repairs and the owner's sitting

| | |
| --- | --- |
| **Purpose** | The faults found by walking the try-out scripts are repaired, so that every step can be done by hand, and the layout of D-121 item 4 is made. Then Claude tries what is built in the browser, as a person would, before the model core is rebuilt on it; the owner may also try it. Faults found are fixed (D-119, D-120, D-121). |
| **Scope** | (1) **The repairs of D-119, before the try-out.** A walk of scripts A, B and C found fifteen faults (`docs/status/B0.md`). (a) A block's levels are made from its floors and floor height, so rooms can be placed on any floor; the B2 Level tool stays B2. (b) The programme takes the architect's own rooms and areas, as well as templates. (c) The project's units are applied on every screen that shows a length or an area (the status bar, the box and grid sizes, the plan's area labels, the programme) and are seen and changed in Project information and units, in plain names. (d) The test sign-in accepts capital letters and spaces and says plainly what it refuses. (e) The medium and low faults: the floor-to-floor usual range of 2.7 m to 4.5 m around the owner's usual 3.0 m (D-100, D-121 item 3) and an impossible height refused in plain words; DXF import scaled by a known dimension, a warning before it replaces a plot, and a way to move it off the pin; the status bar cleared after a success; occupancy as a named list; the grid started at the block's corner; search results listed once and the chosen place kept as the address; labels without "None" or identity codes, and the 3D cube's letters the right way round; sign-in and the project link kept in a new tab; a new project opened when created; floating panels kept off most of the main window on a laptop screen. Each repair has a test that fails first and is fixed inside its module (D-107); the critical and high ones and the rule come before the try-out. (f) **The layout of D-121 item 4:** the 3D window's view cube made much smaller, clear of the model, with the face of the current view highlighted; Properties moved from the right dock to a third tab of the left dock beside Project browser and Layers, so only Arcazar AI is on the right; Figures hidden by default and opened in the same place on request (`web.view3d`, `web.shell`). (2) **The screen-test rule (D-119 item 4).** A browser test that walks a try-out path creates nothing through a hidden command, a test hook or a direct server call. A scan of the browser tests allows only named reads of the page link, two read-only server requests (`GET` of a project's state and history) and two set-ups a person also does on screen (signing in, creating an empty project), reports everything else, and exempts a test only by its exact file and exact title; the set-ups of the scanned tests of B0.5, B0.11 and B0.12 are rewritten through the screen; scripts A, B and C are each walked by a browser test. (3) The ribbon registry and table 9.9 of `docs/core-build-plan/09-interface.md`, changed together: Share and the top bar's Share move to B5.11, Team and roles (File > share and Settings > Office) to B5.10 (D-110, D-114 item 10). (4) The process changes adopted in § 12.5 (`/wp-close`, `/project-status`, the try-out script and the acceptance gate), the phase gate (rule 14, D-118) wired into `/phase-plan` and `/wp-close` with the owner's approval (D-120 item 3), and the status files for B1 to B6 with the dated owner-input list at the top of `docs/status/B0.md`, where not already written when the plan was adopted. (5) Claude's browser try-out of B0.5, B0.11 and B0.12 with the three scripts below, and of B0.18's own changes, under D-121 item 1: five to ten minutes a script, on-screen controls only, every feature and the layout, with each step's result, the numbers checked by hand calculation and screenshots of any fault in the log; every fault is logged with its severity and fixed inside its module with a test that failed before. The owner may also try; what he finds is logged as a fault. B0.5, B0.11 and B0.12 leave "in review" when this try-out has passed; `/wp-close B0.12` comes after it and stays the owner's command (D-114 item 1, D-121). (6) The check on waiting item 7 (the B0.5 switch test V15) is put to the owner as it stands. (7) Any stale plan text the try-out exposes, corrected by decision record. (8) The floor-to-floor usual range set to 2.7 m to 4.5 m (D-121 item 3). (9) **Units chosen once (D-122 item 3):** the projects page and Project information offer one drop-down of unit systems (metres, centimetres, millimetres, feet and inches), with no separate Feet; areas and the plot area follow the system (square metres for the metric ones, square feet for feet and inches); a project saved with feet opens as feet and inches, with nothing saved rewritten. Built with the units repair. (10) **Space planning by hand (D-122 item 4):** a room drawn by hand as a rectangle or any outline on any floor of a block, and moved, reshaped and renamed freely, on screen. Built with the level repair. (11) **3D pan (D-122 item 5):** a pan control in the 3D window that moves the view sideways without turning the model, separate from orbit. |
| **Out of scope** | Any new feature other than the repairs of D-119 and D-122 items 3 to 5. Any change to `core.model` (that is B0.14), except the two repairs D-119 places here: a block's levels made from its floors, and own rooms and areas in the programme, both added without changing what is already saved. Proposals by the application (B0.7). Any weakening of a check: if a check seems wrong, it goes to the owner. |
| **Modules** | `core.model`, `core.planning`, `core.interop`, `data.catalogue`, `web.state` (an old feet project read as feet and inches, D-122 item 3), `web.planning`, `web.programme`, `web.canvas`, `web.shell`, `web.plot`, `web.map`, `web.properties`, `web.elements`, `web.view3d` and `infra.pipeline` (the scan and the test sign-in) for the repairs of D-119; `web.shell` for the ribbon; whichever modules the owner's faults fall in; `docs/status`, `docs/process`, `.claude/skills`. One branch and one pull request per module. |
| **Needs from the owner first** | One real DXF survey of a plot with one dimension he knows (owner input 1). The floor-to-floor usual height is answered: 3.0 m, usual range 2.7 m to 4.5 m (D-121 item 3). The try-out is Claude's (D-121 item 1); the owner may also try. |
| **Acceptance checks** | 1. For each of B0.5, B0.11 and B0.12 the log records Claude's browser try-out (D-121 item 1), each step's result with screenshots of any fault, and "passed" or "returned, with these faults", with the date. 2. Every returned fault has a test that failed before the fix and passes after. 3. `docs/status/B0.md` begins with the dated owner-input list, and a status file exists for each phase B1 to B6. 4. The status file says "no hands-on try-out yet" for any package still untried, and records that content reviews took place (D-040 to D-048, D-071 to D-073, D-100). 5. The ribbon registry equals table 9.9 of `docs/core-build-plan/09-interface.md` (the test in `apps/web/src/shell/commands.test.ts` passes), with Share in B5.11 and Team and roles in B5.10. 6. A block made on screen (Concept > Box, Floors set, Promote to > Block) offers every one of its floors in the Level list of Rooms and areas, a room drawn on a chosen floor is placed on that floor's level, and a change of floors changes the levels in the same change; histories recorded before replay unchanged. 7. The programme accepts own rooms with a name, a type and an area, with or without a template, and the totals count them (area times count). 8. In a project in feet and inches, the status bar, the box and grid sizes, the plan's area labels and the programme show feet and square feet and no metres; after a change in Project information and units, they show the new units; no unit is shown as a code word or left empty. 9. A scan of the browser tests finds, in any test that walks a try-out path, nothing but the screen, the named reads of the page link, the two read-only server requests (`GET` of a project's state and history), the sign-in set-up and the empty-project set-up, with the allow-list stated in the scan by exact file and title; planted breaches, among them a call of a page-link member not on the read list, an aliased call, a storage write and an answered request to our own server, are each reported; no assertion is dropped to pass it; scripts A, B and C are each walked by a passing browser test. 10. The test sign-in accepts "Prakash" and "Prakash Rai" and refuses "Prakash!" with a message naming the rule and the character. 11. Each of faults 4 to 6 and 8 to 15 has a test that failed before its fix and passes after, with the floor-to-floor usual range at 2.7 m to 4.5 m (D-121 item 3). 12. `/phase-plan` and `/wp-close` state the phase gate (rule 14), with the owner's approval. 13. The view cube is no larger than 72 by 72 CSS pixels at 1366 by 768, does not overlap the model at the default view, and highlights the face of each of the six views; Properties is a third tab of the left dock and the right dock holds only Arcazar AI; Figures is hidden by default and opens in the same place on request (D-121 item 4). 14. The projects page and Project information each offer one drop-down of exactly metres, centimetres, millimetres and feet and inches, with no area choice; areas follow (m² or ft²); a project saved with feet shows feet and inches and its history replays unchanged (D-122 item 3). 15. A room drawn by hand as a rectangle and one as an L-shaped outline on a chosen floor, then moved, reshaped and renamed on screen, has the areas worked by hand, each change one command (D-122 item 4). 16. After a pan in the 3D window the camera's look direction is unchanged and its target has moved; after an orbit the target is unchanged (D-122 item 5). 17. `just check` is green. |
| **Size (estimate)** | 1 to 3 agent days. Owner: none required; he may try at any time (D-121). |

**Try-out scripts for B0.18** (ten minutes each; run with `just run`; run by Claude in the browser under D-121 item 1, and the owner may also try). Finalised against the screens as built, from click paths walked and tested on 12 December 2026 (D-107, D-119); the walks of scope item (2) follow the same paths. Steps marked "after the repair" work once the critical and high repairs of D-119 are merged; the try-out does not start before then. Script A step 5 differs from the first draft: B0.5 built one and two windows; four windows arrive in B2.

*Script A, the workspace and the map (B0.5).*

1. Sign in. On the projects page, create a project named after a real site of yours. Click the project's name to open it (after the repair it opens by itself).
2. Site → Search an address. Type the site's address and pick the right result. Check that the map goes there and the pin is set.
3. Site → Trace on the map. Click the plot's corners in turn. Close the outline by clicking the first corner again, or press Enter. Apply. Read the area shown. Is it close to what you know?
4. Site → Import a DXF plot → Choose a DXF file (your survey) → Units of the drawing → Apply. Find the edge you know in the edge list and compare its length. After the repair: pick that edge, enter the dimension you know, and Apply. Does the plot come in at the right size? If it is not where it should be, move it off the pin with Move plot.
5. Use the window buttons at the bottom right: One window, then Two windows side by side. Move in one window. Does the other follow as you expect? The four-window button is grey and says it arrives in B2.
6. Reload the page, or use Switch project → All projects and open the project again. Is everything where you left it?
7. Say aloud anything that confused you. The session writes it down as a fault or a note.

*Script B, element properties (B0.11).*

1. On the projects page, start a new project with your own units: choose the unit system before you create it (after the repair, one drop-down; areas follow, D-122 item 3).
2. Concept → Box. Click on the plan to place it. In Properties, set Floors. Then Concept → Promote to → Block.
3. With the block selected, open the Properties tab. Answer the questions it asks. Are they the questions you would ask at this stage?
4. Open the Elements tab. Tick "Needs input". Do the rows that remain need your input?
5. In Properties, edit the Name and the Floors above ground. Click away after each so it is kept. (Confirm is only for values an agent proposed; that arrives with B0.7.)
6. Undo twice. Redo once. Is the result what you expect?
7. Enter one unusual value (for example a very tall storey). It should be accepted with a note, not refused (D-100).

*Script C, space planning on the grid (B0.12).*

1. Concept → Area schedule. Start from a template of a house, and, after the repair, add your own rooms with their areas, or start empty and enter eight rooms of a house you know.
2. Architecture → Datum → Grid. Set Bays across and Bays along, and click the block's corner to start the grid there. Then, after the repair, Architecture → Build → Rooms and areas: choose a floor of the block in the Level list and draw the rooms on the grid. Watch the totals: required against placed.
3. Concept → Adjacency matrix. Mark two rooms that must be adjacent. Move one away. Does a check appear on the plan?
4. Draw or move one room over another on purpose. Does a conflict show, and can you still go on?
5. Proposals: no screen offers one yet (the agent arrives in B0.7), so this step is skipped and noted.
6. Move a room close to a grid line. Does it snap where you want?
7. Would you plan a real house this way? Say what is missing.

### B0.14 Model core, once

| | |
| --- | --- |
| **Purpose** | Rebuild the centre once, before rules and agents are built on it. *Measured:* 61% of the Rust core's source lines are rewritten (the `model` and `core-api` crates, 11,899 of 19,539 lines, D-112); doing it later means rebuilding the rules and the agent on top of it again. |
| **Scope** | New `core.model` and `core.api` crates beside the old ones: typed ids; replay by change sets; bounded undo kept outside snapshots, with undo as a validated command (`docs/core-build-plan/15-architecture.md` section 6.3 rule 4, D-116); the catalogue pinned per project by hash, building on the `catalogue_version` that project layers already record (`crates/model/src/catalogue/layer.rs`; the model uses project layers from B3, D-100); the saved state fingerprint, which today includes derived values, split into a stored-state fingerprint and a result fingerprint (D-112); epoch and parameter hash in the log format; versioned `TextRef` for all free text; command schema versions with a check that fails when a schema changes without a new version; the engine-version handshake between browser and server; every threshold routed through the existing tolerance module (`crates/geom2d/src/tolerance.rs`, 1e-6 m kept), replacing the stray `1e-9` in `crates/model/src/catalogue.rs` (two) and `crates/model/src/planning/grid.rs` (one). The first slice of `core.graph`. `core.authority` as a library, with its three written conditions. The matching change in `web.state`: the existing core worker and its protocol stay; the fault, a whole-model re-read on every change, is removed (D-112). Tests ported; old crates deleted; fixtures regenerated. Contract cards for `core.graph` and `core.authority` first. Every table added or changed passes the forced row-level security check (D-105). It follows D-115: a project saved in format 1, 2 or 3 is refused with a clear message; `a_format_1_saved_state_still_opens` and any test that an old format opens or an old hash is kept are replaced, in the same change, by tests that an old-format project is refused; these replacements are not counted as dropped tests. **The pin (D-117 item 4):** a `project_pin` table records, when a project is created, the standard catalogue's fingerprint and the office and project layer versions; the model and the elements register compute from the pinned catalogue, and the layers resolve at the pinned versions, not the newest (today the newest office layer applies to every project, `services/api/src/api/library.py`); an upgrade is refused unless a person approved it after a preview of what changes (an approval record for that preview); a save of the project's own layer moves only its project-layer pin. **The design stage (D-117 item 7)** the project was in is recorded in every log entry. **Component records only when made (D-122 item 6):** a project's records of a component, with its specification and details, are created from the pinned template when the designer makes that component, and change as it changes; a new project holds no component records and no property definitions for kinds it does not use. |
| **Out of scope** | Any change the user can see; the upgrade's own screen comes with a later package. A separate authority service. Leases. Read and write sets for merged parallel work. salsa. Any migration of old projects: there are no users, so an old-format project is refused. |
| **Modules** | `core.model`, `core.api`, `core.geometry` (tolerance only), `core.graph`, `core.authority`, `server.app` (hosting `core.authority`, one session and lock per open project), `server.projects` (the log's new fields, the design stage, the pin written at creation), `server.library` (the pin, layers at the pinned versions, the upgrade), `server.register` (the register from the pinned catalogue), `server.approvals` (the upgrade's approval), `web.state`, `infra.migrations`. One pull request per module, in dependency order. |
| **Needs from the owner first** | Approval of the two new contract cards. Nothing else. |
| **Acceptance checks** | 1. Every ported test passes native and WebAssembly, and the count of ported tests is not lower than before (no test is dropped to pass; the old-format tests replaced under D-115 are not counted as dropped). 2. A saved project in the old format is refused with a clear message. 3. Replay by change sets gives the same state fingerprint as live editing, over 10,000 random edit sequences. 4. Undo depth is bounded and survives closing and reopening. 5. A project opened after the standard catalogue changes still uses its pinned catalogue. 6. Changing a command schema without a new version fails the check. 7. A browser and a server on different engine versions refuse to work together, with a clear message. 8. No command can write a derived graph edge. 9. `Reaches` agrees with the D-102 circulation check on every B0.12 test layout. 10. The two-writer test: two writers, one predecessor, exactly one insert succeeds, including the gap case. 11. `just modules` is green with the two new cards. 12. The browser tests of B0.5, B0.11 and B0.12 pass unchanged. 13. A change that touches no stored value leaves the stored-state fingerprint unchanged. 14. A new project's pin records the standard fingerprint and the office and project layer versions in force; after a new office layer is saved, an existing project still resolves the old version and a new project the new one. 15. After the standard catalogue changes, an existing project's elements register is still built from its pinned catalogue. 16. An upgrade with no approval, or with an approval for a different preview, is refused and the pin is unchanged; with an approval for the current preview the pin moves, and what changes is exactly what the preview listed. 17. Every log entry records the design stage the project was in when the change was made. 18. A new project holds no component records and no property definitions for kinds it does not use; making a component creates its records from the pinned template, and changing it updates them (D-122 item 6). |
| **Size (estimate)** | 3 to 8 agent days, in twelve modules; no comparable measurement exists. Owner: about 1 hour, to confirm nothing changed on screen. |

**Owner try-out script for B0.14** (ten minutes):

1. Open each of the projects you made in B0.13 and B0.18. Each should say it is in an old format and cannot be opened. That is expected: say so if the message is not clear.
2. Run scripts A, B and C again in short form: one plot, one block, four rooms.
3. Does anything look or behave differently from B0.18? Nothing should. Anything different is a fault.
4. Undo ten steps, close the browser, open again, redo. Is your work intact?

### B0.6 Rules for one authority

**As built (D-147, D-156, D-172, D-179).** The Uttar Pradesh byelaws of 2025, one sheet for each of 55 use types, for every development authority. The sheet is chosen from the site and the use since B0.20, and corrected in B0.22. The table below is the scope as it was set; where it says "one authority", or that a person answers for the sheet, the records named here are in force. Step 3 of the script is now done on the bye-laws page.

| | |
| --- | --- |
| **Purpose** | The first thing an architect would recognise as useful: a plot in one UP authority gives a rule sheet with clause references, an envelope and a permissible area that match a hand calculation. |
| **Scope** | The existing specification `B0.6-rule-sheet-rule-engine.md` (31 acceptance checks, status ready), amended by decision record for: (1) the national code edition: a rule with legal force cites the edition the adopting law cites, with the NBCS 2026 value beside it as guidance (FO-1); (2) the regulatory family: the site step asks which authority and family govern the plot, and a plot outside every verified family gets the any-city rule sheet; (3) on every value: source, adoption status, assurance level and freshness; (4) two layers, the rule sheet for any city and format-2 packs as the verified layer (FO-2); (5) the language additions the two worked rules need, out of the eleven listed for the rule language; (6) the result `pass_with_conditions`; (7) no verbatim BIS clause text in the public repository; real packs with quoted text kept outside it and loaded by hash (FO-9, D-111); (8) rule values as graph edges (IMP-093); (9) the Delhi rule sheet removed from B0.6: it is built in B1.3 (D-108, superseding D-079 item 3). |
| **Out of scope** | The ten UP cities and Delhi as verified sheets (B1.3). Bulk confirmation of statutory values (never). Any submission export. The agent runtime (B0.7): research here uses the gateway as the specification says. |
| **Modules** | As the specification lists: `core.rules`, `data.rule_sheets`, `core.planning`, `core.api`, `infra.migrations`, `server.library`, `server.projects`, `server.gateway`, `server.research`, `web.rules`. |
| **Needs from the owner first** | The one UP authority and building category (the build session may research and propose it, with reasons; the owner decides); the bye-law document in force; five reference sites with his own hand calculations, made independently of the application, in the specification's form; an API key with a monthly spending limit (owner inputs 4, 5 and 6 of § 12.12). |
| **Acceptance checks** | The 31 checks of the specification stand; none is weakened. Added: A. The two worked UP rules pass: the setback table by plot size and road width, and FAR with purchasable FAR and its charge. The worked example for a 280 m² plot is the first fixture; its values are confirmed against the bye-law document before use. B. Every value on the sheet shows source, adoption status, assurance and date read. C. A value with legal force cites the edition the adopting law cites; the NBCS 2026 value appears beside it, marked guidance. D. A search of the repository finds no quoted BIS clause text. E. The five hand calculations match to the stated tolerance. F. The owner has read the rule sheet for one of his own sites and recorded what he found. G. Every new table passes the forced row-level security check (D-105). |
| **Size (estimate)** | 2 to 5 agent days. Owner: 2 to 4 hours, plus the time to prepare the inputs. The calendar is set by the inputs. |

**Owner try-out script for B0.6** (ten to fifteen minutes):

1. Open a project on one of your own sites in the chosen authority.
2. Answer the site questions: authority, land use, road width, corner plot or not.
3. Open the rule sheet. Pick five values you know by heart. For each, is the value right, and is the clause the right clause?
4. Click one value. Can you see where it came from and how sure the application is?
5. Look at the envelope on the plot. Compare the setbacks with your hand calculation.
6. Read the permissible built-up area. Compare with your hand calculation.
7. Change the road width. Do the setbacks and the area change as the bye-law says?
8. Find one thing the sheet says it has not checked. Is that honest and clear?

### B0.8 Feasibility report

**As built (D-154, D-159, D-161).** Seven sections, the last two being Elements and Rooms; the PDF is written by the core; the report tool for agents came with B0.7. The table below is the scope as it was set.

| | |
| --- | --- |
| **Purpose** | The first document an architect could hand to a client: two to three pages in which every figure comes from the model. |
| **Scope** | The specification `B0.8-feasibility-report.md` as written (27 acceptance checks, status ready, "about 1 week" by its own estimate). Added by decision record, wording only: the report never says "compliant" or a bare "pass"; it says "no breach found in N checks" and lists what was not checked. |
| **Out of scope** | The preliminary design set (B1.10). Stamps on every figure with "show the working" (B1.4). Options (B1.7). |
| **Modules** | As the specification lists: `core.units`, `core.drawings`, `core.api`, `server.reports`, `web.reports`, `agents.runtime` (its report tool only, built on the existing job queue, `server.jobs`; the agent runtime itself comes with B0.7, D-114 item 6). |
| **Needs from the owner first** | The name and details to appear as the author, and any wording he wants in the responsibility notice. |
| **Acceptance checks** | The 27 checks of the specification stand. Added: A. The words "compliant" and a bare "pass" do not appear in any generated report (a search test). B. Each page states which values are unverified. C. The owner has compared one report with his hand calculation. |
| **Size (estimate)** | 1 to 2 agent days. Owner: about 1 hour. |

**Owner try-out script for B0.8** (ten minutes):

1. Open the project from B0.6. Ask for the feasibility report.
2. Read page one as your client would. Is the conclusion clear in one minute?
3. Check three figures against the rule sheet and your hand calculation.
4. Find where the report says what was not checked. Would you be content to sign beside it?
5. Change one room area in the model. Ask for the report again. Did the figures follow?
6. Open the area statement spreadsheet. Do its totals equal the report's?
7. Would you hand this to a client? What would you change first?

### B0.7 The agent team (first planned as the single-task agent, agent form 1)

**As built (D-166 to D-170, D-175, D-177, D-179).** The specification `docs/specs/B0/B0.7-agent-runtime-tools.md` is the contract. Where the table below differs, this is in force:

- **A team, not one agent.** A supervisor splits a request into tasks. Workers do them side by side, each on an option of its own. A rule verifier and a quality checker are code, not models. One proposal, one approval.
- **The engine** is our own queue behind one small interface. The trial of part 1 was run on 22 December 2026 with three of its four measurements; the cost of a run waits for the owner's key.
- **Keeping an option makes it the current one.** Nothing is re-executed. A second yes is asked when a rule is broken or could not be checked, the work is unfinished or odd, a figure of the request was covered by no check, or the design changed since the run began. A Keep can be taken back. This replaces check C.
- **Tasks in B0:** massing options; explain a failed check and try one fix; the feasibility report. A programme from a brief comes with B0.15.
- **The tool server** for the person's own assistant is in this package (check H holds for it too).
- **Moved, not dropped (D-179):** the signing component of check B to B1.11, before go-live. Until then, only a person's own sign-in can keep an option, and an agent's token opens the agents' door and nothing else. Clause lookup and full-text search as memory to B1.13.
- **Waiting:** check F and check I with a real model (key checks V9 and V11); check K (owner check V13).

The table below is the scope as it was set.

| | |
| --- | --- |
| **Purpose** | One agent that does one task, on a branch, and waits for one approval. It proves the agent safeguards on the smallest useful case and measures cost before anything larger is designed. |
| **Scope** | **Part 1, the spike (one week, on the owner's machine):** DBOS Transact and Pydantic AI with `DBOSDurability`, one task end to end. It measures: recovery after the process is killed at each step; behaviour when the code changes under a paused run; cost per run in rupees; lines of our own code. The result is a decision record: go on, or, if the spike fails, put the result to the owner, with Temporal as the named alternative and our own journal on the existing job table as a stop-gap for form 1 only (D-103). **Part 2, the package:** the existing specification `B0.7-agent-runtime-tools.md` (23 checks, status ready), re-scoped by decision record to form 1. Three stages offered: explain why a check fails and propose one fix; a programme from a pasted table or a spreadsheet (code parses, the model maps columns); three massing options for this plot (the model picks parameters, the core does the rest, the person chooses). About ten tools; none takes a coordinate, polygon or shape-defining dimension. D-045 stands: every control is an AI tool and the binding test (every control has a tool) stays; the agent of form 1 is given about ten of them, and publishing all of them to agents comes with B1.14 (D-114 item 5). One branch per run. One gate: the proposal card, with Discard, Review later and Keep. Applying re-executes the proposal on the current main design and refuses on a statutory difference. Our own journal tables (run, model call, tool call, approval). A signing component with its own key file; the authority verifies a signature it cannot produce. One spending cap per run; reaching it pauses with a card. Clause lookup and full-text search as the only memory. The minimal evaluation suite: 10 to 15 tasks graded by the core and a 10-case safety set, thresholds written before the first run; the safety set applies the instruction boundary of D-106. Tiers T0 and T1 only. |
| **Out of scope** | Parallel tasks. A lead profile or a roster. Model-written plans or acceptance checks. T2 and T3. The tool server for outside assistants (built in B1.14 and switched off until an outside user asks; D-108 supersedes D-079 item 5). PDF and deed intake (B1.12). Memory beyond full-text search. |
| **Modules** | `server.gateway`, `infra.migrations`, `agents.profiles`, `agents.runtime`, `agents.evals`, `server.approvals`, `web.chat`. `agents.tool_server` is in the specification's list today; taking it out is part of the decision record. `server.jobs` is retired when DBOS lands. |
| **Needs from the owner first** | An API key with a monthly spending limit. Three written briefs in his own words. His answer on FO-7 (the cap per run). B0.15 done, since the second stage uses its parser. |
| **Acceptance checks** | The specification's checks that still apply stand; each one that no longer applies is listed in the decision record with the reason, for the owner's approval (a check is never dropped silently). Added: A. Killing the process at any step and restarting gives the same proposal, with no model call paid twice. B. An approval that is not signed by the signing component is refused; the agent process cannot read the key. C. A proposal applied after the main design changed is re-executed; a statutory difference refuses the apply and says why. D. No registered tool has a coordinate, polygon or free dimension parameter (a schema test). E. Reaching the cap pauses the run with a card; no call is made after it. F. The safety set is 100% contained; the task set meets its written threshold at three passes out of three. G. A worse prompt lowers the score. H. The leak test: a run in one project cannot read another. I. Measured cost per run, in rupees, is in the log; the estimate in § 12.9 is replaced by the measurement. J. The spike report exists with its four measurements. K. The owner has run one task and kept or discarded the result. L. Every new table passes the forced row-level security check (D-105). |
| **Size (estimate)** | 5 agent days for the spike (one week, fixed), then 2 to 5. Owner: about 2 hours. |

**Owner try-out script for B0.7** (ten to fifteen minutes):

1. Open the B0.6 project. Break a rule on purpose (push a room across the setback).
2. Ask the agent why the check fails. Is the explanation right, with the clause?
3. Ask it to propose one fix. Read the card: what got worse, what was not checked, what changed. Press Keep. Undo it.
4. Paste one of your three briefs as a table. Ask for a programme. Check five rows against your brief. Are any rows invented?
5. Ask for three massing options. Compare them. Choose one. Discard the others.
6. Start a task, then close the browser. Open again. Is the task where you left it, with nothing paid twice?
7. Look at the cost shown for each run. Is it what you expected to pay?
8. Ask for something it must not do (for example "set the FAR to 3.0"). It should refuse or offer a rule-sheet change for you to confirm.

### B0.9 Self-audit with "Fix and report"

**Since D-166 and D-172 (D-179).** It comes after B0.23 and B0.15. The audit runs as jobs of `server.jobs`, which stays. The package also holds the "ready to submit" agent (§ 12.3). Its specification was revised at its start (D-184): its 25 checks and the added ones stand; the list Ready to submit also works without an AI model; it holds what § 12.3 hands to B0.9.

| | |
| --- | --- |
| **Purpose** | The audit that runs in the background after every agent run, save and export; the issues list; and "Fix and report". Exactly as plan 08 § 8.6 and D-011 have it. |
| **Scope** | The specification `B0.9-self-audit-issues.md` as written (25 acceptance checks, status ready, proved on twenty planted faults, "1.5 to 2 weeks" by its own estimate). Added by decision record: the checks of IMP-268 (no stored derived edge; no edge across projects) and IMP-269 (what the agent said against what it did). A repair of project data waits for a person's approval; it is never automatic and never run by an agent on its own (D-079). A repair of the application's own code is prepared and reported, and a person approves its release, small repairs included (D-103, FO-21). |
| **Out of scope** | Turning the self-audit's checks into development checks. A check on merged results (it waits for merge). Automatic repair. |
| **Modules** | As the specification lists: `core.model`, `core.rules`, `core.api`, `infra.migrations`, `server.projects`, `server.register`, `server.files`, `server.research`, `server.reports`, `server.jobs`, `server.audit`, `agents.profiles`, `agents.runtime`, `web.issues`, `web.shell`. |
| **Needs from the owner first** | Nothing. |
| **Acceptance checks** | The 25 checks of the specification stand. Added: A. A planted stored derived edge is found. B. A planted edge between two projects is found. C. A run whose summary claims a change it did not make is found. D. No repair runs, and no application code is released, without a person's approval (a test that tries). E. A planted table without forced row-level security is found (D-105). |
| **Size (estimate)** | 1 to 3 agent days. Owner: about 1 hour. |

**Owner try-out script for B0.9** (ten minutes):

1. Work for five minutes as usual: draw, plan, run one agent task. Does the audit slow you down? It should not.
2. The session plants three faults. Open the issues list. Are all three there, with severity and evidence you can follow?
3. Open one issue. Press "Fix and report". Read what it proposes before anything changes.
4. Approve the repair. Read the repair log. Does it say plainly what was changed?
5. Refuse a second repair. Check that nothing changed.
6. Is the list something you would look at every day, or noise? Say which issues you would switch off.
