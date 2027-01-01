---
id: PLAN-00
title: "Arcazar BIM Studio: the application core build plan"
type: plan
section: 0
status: approved
owner: Prakash
updated: 2027-01-02
summary: "Front page of the plan: what the plan is, the order of work (the core first, then capabilities phase by phase), the phase gate and the package try-out, and a map of files 01 to 18"
read_when: "First, before any other plan file; and at the start of every phase"
source: "Written 2026-12-12 at the owner's direction (D-118 item 2); the phase table is taken from § 12.2 of 12-phases-and-packages.md; amended 2026-12-23 (D-179) and 2027-01-02 (D-213 to D-219)"
editable_by_agent: with a decision record (D-179)
---
# Arcazar BIM Studio: the application core build plan

## What this plan is

This is the development plan for the whole application. It says what is built, in what order, and how we know each part is finished. The files 01 to 18 hold the detail; this page is the way in. Where this page and § 12.2 of `docs/core-build-plan/12-phases-and-packages.md` differ, § 12.2 is the one in force.

## The order of work

1. **The core first (phase B0).** The model, the project data, isolation between projects, the governing bye-laws of Uttar Pradesh, the feasibility report, a supervised team of agents and the self-audit. It is built, and runs on this computer.
2. **Then the application's capabilities, phase by phase (B1 to B6).** Each phase covers a group of design stages and a level of development (LOD), and ends where a Council of Architecture fee stage ends. B1 is Release 1: the design application, installed on the architect's own computer (D-213). B2 is Release 2: the sanction set, then working drawings. B6 takes the finished application to the phone.

Release 1 is built in six stages, with two proofs on the way: a real house drawn by hand, and three briefs that become plans. The stages are in § 12.2, under the rules of the roadmap. Hosting, payment and accounts for other people are an option (B1.20), and so are boards for a client (B1.17). Neither is in the order, and nothing waits for them.

Each phase is split into work packages. Each package has one specification, its contract, and is built module by module.

## What each phase lets the architect do

Taken from § 12.2. The exit tests are shortened here; the full wording is there.

| Phase | What the architect can do and test at the end | Design stage and LOD | Exit test, in short |
| --- | --- | --- | --- |
| **B0** Foundations and first working slice | Enter a plot in Uttar Pradesh; see whether the use is permitted, the rules with their clauses, the envelope and permissible area; fit a programme and plan rooms; get a traceable feasibility report; ask the agent team for work and keep or discard it; see the self-audit with "Fix and report". Not for outside users | P0 to P3 in part. Schematic plan (not LOD 200) | Five reference sites match a hand calculation, by hand and by an agent run; every rule value shows its source; planted faults are caught; no project can read another; forced isolation on every table |
| **B1** Release 1: the design application | On their own computer: take a plot in any major city of Uttar Pradesh; draw or generate real floor plans with walls, doors, windows, stairs, columns and furniture on several levels; raise the 3D; compare options; get sheets, areas, a first estimate and a preliminary design set | CoA stages 1 to 3, and the plans of stage 4. P0 to P5. Plans at label 200 | Three real sites match a manual bye-law calculation; one real house is drawn by hand; three briefs become compared options in an unattended run; the installed application works on a clean computer without internet, updates, and restores a backup without loss |
| **B2, first part.** Release 2: sanction set | A sanction set for buildings up to 15 m and four storeys that are not special buildings | CoA stage 4. P5 and P7. Engineer-accepted frame and footing sizes (label 200) | A set opens in AutoCAD with no clean-up; three architects draft a floor without help; quantities match a hand take-off; the portal spike has passed |
| **B2, second part.** Release 2: working drawings | Architectural working drawings and a tender BOQ for a small building, with own electrical and plumbing layouts | CoA stage 5 in part. P6 and P10. LOD 300 architecture | The B2 test, applied to the working-drawing set and the BOQ |
| **B3** 3D BIM, the full element library and render studio | Work in 3D; exchange with consultants; export IFC; render; a full tender set for a consultant-led building; sanction sets for taller and special buildings | CoA stage 5 complete. LOD 300 with consultant information | Quantities for one real building match a manual take-off; its IFC opens cleanly in Revit |
| **B4** Structure, review and coordination | Model and review the structure with the engineer; coordinate two disciplines; derive penetrations and sleeves | LOD 350 as derived penetrations and sleeves | One floor coordinated, every clash reported, through a full review cycle with a real consultant |
| **B5** Delivery, estimation, studio rendering, building services, then working together | Tender-ready package with cost plan and 4D programme; services authored last; completion set; "BBS draft for checking"; then office accounts, share links and comments by others | CoA stage 5 to completion; P12 and P13. LOD 350 for services; LOD 400 only as the BBS draft | A package a consultant accepts without redrawing; one floor of services routed and clash-checked; the leak suite passes with two offices |
| **B6** Mobile application | Follow and direct a run from a phone; answer questions; choose between options; review on site | — | A hands-free run from brief to options on a phone; a review cycle on site |

## When a phase ends

- **The phase gate (D-118, D-219).** A phase ends, and the next begins, only when every package of the phase is done, or waits only for a check that needs a hosted server or a key, its exit test has passed, and no serious fault is open (D-219). Claude runs the exit test and the sittings on real work, with a fresh reader. Faults found in a sitting are fixed in the same or the next session, inside their module, with a test.
- **The package try-out (D-107).** Inside a phase, every package that changes a screen ends with a short try-out: five to ten steps, about ten minutes. Claude runs it in the browser, and the owner may try any package at any time (D-121). Work whose reviews and checks have passed is "done". A note "owner's review later" may stand beside it and holds nothing back, the end of the phase included (D-219).

## Map of the plan files

| File | What it holds |
| --- | --- |
| `docs/core-build-plan/01-product-and-decisions.md` | The plan in brief: what is built, the releases, the shaping decisions and principles |
| `docs/core-build-plan/02-design-workflow.md` | The design workflow: its stages, the pipeline stages P0 to P13, gates, approval weights and the sanction path |
| `docs/core-build-plan/03-concept-canvas.md` | The concept canvas: bubbles, boxes and free shapes, and how they become building elements |
| `docs/core-build-plan/04-site-location-and-rules.md` | Site and location: the map, the plot, site facts, the rule sheet and verified packs |
| `docs/core-build-plan/05-model-and-library.md` | The project model, the element library, compositions, project data and the pinned template library |
| `docs/core-build-plan/06-quantities-and-estimation.md` | Quantities, the BOQ and estimates |
| `docs/core-build-plan/07-layers-and-review.md` | Disciplines and review: the layer tree, review states, roles and the clash workflow |
| `docs/core-build-plan/08-agents-context-and-audit.md` | AI agents, skills and context: agent forms, autonomy tiers, approvals and the self-audit |
| `docs/core-build-plan/09-interface.md` | The screens, the ribbon and every tool with its phase |
| `docs/core-build-plan/10-render-studio.md` | The render studio: renders guided by the live 3D view, walkthroughs |
| `docs/core-build-plan/11-technology.md` | The technology: Rust core, TypeScript screens, Python server |
| `docs/core-build-plan/12-phases-and-packages.md` | The one roadmap: phases, exit tests, every work package, risks and timing |
| `docs/core-build-plan/13-sources.md` | Sources and what is still unverified |
| `docs/core-build-plan/14-modules.md` | The module map: every module, its job and when it arrives |
| `docs/core-build-plan/15-architecture.md` | The system's architecture: data, agents, rules, security, deployment |
| `docs/core-build-plan/16-agent-workflow-graphs.md` | The agent workflows, node by node |
| `docs/core-build-plan/17-improvement-register.md` | Every improvement, with its phase and package |
| `docs/core-build-plan/18-market-and-competition.md` | The market, competitors and what not to copy |

## Keeping the plan true

When a decision changes what the plan says, the plan is amended in the same change, or the next, and the record is cited (D-179). What stays the owner's: the scope, the exit tests, whether the application is ever hosted, and anything that costs money. The HTML copy of the plan is a picture of an earlier day and is not updated (D-131); these files are the plan.

## Where the status lives

What is done and what comes next is in `docs/status/`, one file per phase. Decisions are in `docs/decisions/decision-log.md`. Each package's evidence is in its log under `docs/records/<phase>/`.
