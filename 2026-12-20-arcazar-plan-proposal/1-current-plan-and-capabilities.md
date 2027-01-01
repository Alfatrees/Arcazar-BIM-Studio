# Arcazar BIM Studio: the current plan, phase by phase, and the proposed changes

For review only. Nothing here changes the repository. Source: `docs/core-build-plan/12-phases-and-packages.md` (§ 12.2 and § 12.3) and `docs/status/B0.md`, read on 2026-12-20. The right-hand column shows what the proposal in file 2 would change. **No package is dropped and no built work is discarded.** Package numbers stay as they are; only the order changes.

Key to the last column:
- **Kept**: same content, same place.
- **Earlier**: same content, built sooner.
- **After go-live**: same content, built right after the first paid release instead of before it.
- **Widened**: same package, with something added.
- **Split**: part of it is built sooner and the rest stays where it is.

## Where we are (2026-12-20)

| Measure | Value |
| --- | --- |
| Phases in the plan | 7: B0, B1, B2 (a and b), B3, B4, B5, B6 |
| Work packages in the plan | 83 |
| Packages done | 9 of B0's 18 (B0.1–B0.3, B0.10–B0.14, B0.18), plus B0.4 and B0.5 in review; B0.6 under way |
| Share of the whole product built | About 5–10% (not 78%). B0 is the foundation, and the most expensive part to change later |
| Application code and documents | About 0.2 GB; 1,392 files |

## The plan's twelve rules (unchanged by the proposal)

Rule 1 is **"2D first, 3D derived"**: the architect works in plan; every 2D object is already a parametric building element; the 3D is generated from it and never modelled twice. Sections and elevations are then cut from that exact 3D, which comes from the plans, so they agree with the plans by construction. The other rules: one model with many views; agents propose and people decide; free by default; nested and parametric; cheap options; disciplines as layers; one core for all calculation. The proposal keeps every one of them.

## Phase overview

| Phase | What the architect can do at the end (current plan) | Design stage / LOD | Agents | Proposed change |
| --- | --- | --- | --- | --- |
| **B0** Foundations and first working slice | Enter a plot in one UP authority; see the rule sheet with its clauses; see the envelope and permissible area; fit a programme; plan rooms; get a feasibility report where every number is traced; ask one agent to do one task, then keep or discard the result | Site and concept | Form 1: one agent, one task; T0 Suggest, T1 Propose | **Kept**; B0.7 **widened**: every existing command becomes an agent tool (MCP) |
| **B1** Site and concept studio: first paid product | Pay for: site context, sun and shadow, options compared, feasibility report, preliminary design set (scaled vector plans, site plan, area and FAR statements, approval-route note), agent pipeline | CoA stages 1–3 | Form 2: pipeline of stages; T0, T1 | **Split.** The plan-to-model core of B2 (plan editor, walls, slabs, openings, 3D raise, first plan-and-section sheet) moves **before** B1. B1's paid release then sells real plans and 3D. Six comfort packages go **after go-live** |
| **B2a** Sanction set | Sanction set for buildings up to 15 m and four storeys (not special buildings), as vector PDF and the format the portal accepts | CoA stage 4; LOD 200 | Form 3: stage workflows; T2 may arrive | **Split.** B2.2, B2.3 and the B2.6 prototype move earlier; the rest is **kept** |
| **B2b** Working drawings and BOQ | Architectural working drawings and a tender BOQ for a house or small building, with electrical and plumbing layouts | CoA stage 5 (part); LOD 300 | As B2a | **Kept**; part of B2.9 (wall types, columns at grid) moves earlier |
| **B3** 3D BIM, full library, render studio | Work in 3D; exchange with consultants (referenced sheets, IFC); export IFC; render; full tender set; sanction sets over 15 m and for special buildings | LOD 300+ | As B2 | **Kept** |
| **B4** Structure, review and coordination | Model and review the structure with the engineer; review with consultants; coordinate any two disciplines; derive penetrations and sleeves | — | Coordination workflow; Agent Studio; T3 may arrive | **Kept** |
| **B5** Delivery, estimation, rendering, services, working together | Tender package with cost plan and 4D; building services; completion and as-built set; BBS draft for checking; office accounts, share links, comments | — | Services workflows | **Kept** |
| **B6** Mobile | Follow and direct a run on a phone; voice; review on site | — | A phone never keeps statutory changes | **Kept** |

**Revit parity remains the end goal.** Phases B2b to B5 cover what Revit covers: plans, sections, elevations, details, schedules, quantities to IS 1200, a tender BOQ, IFC exchange, structure, services, clash detection, coordination and documentation through construction. The proposal moves none of that out of the plan.

## B0: Foundations and first working slice (18 packages)

| Package | What it gives | State | Proposed change |
| --- | --- | --- | --- |
| B0.1 | Repository, pipeline, library register | Done | Kept |
| B0.2 | Geometry layer (exact 2D geometry, tolerances, identical in browser and server) | Done | Kept |
| B0.3 | Project model, commands, undo and history | Done (rebuilt in B0.14) | Kept |
| B0.4 | Server, accounts, project isolation | In review (one go-live check left) | Kept |
| B0.5 | Web shell, map, design system | In review (one go-live check left) | Kept: the screens stay as the manual mode |
| B0.10 | Local database | Done | Kept |
| B0.11 | Element properties in the database | Done | Kept |
| B0.12 | Space planning on the grid | Done | Kept |
| B0.13 | Isolation and project data | Done | Kept |
| B0.18 | Try-out repairs and the owner's sitting | Done | Kept |
| B0.14 | Model core, once (`core-model`, `core-graph`, `core-authority`, `core-api`) | Done | Kept |
| B0.6 | Rules for one authority: UP 2025 bye-laws, envelope, permissible figures, checks | In progress (modules A–C of 10 merged) | Kept |
| B0.8 | Feasibility report, every number traced | To build | Kept |
| B0.15 | Programme import and the brief panel | To specify and build | Kept |
| B0.7 | The single-task agent; connector server for Claude, ChatGPT, Gemini, OpenRouter (D-148) | To build | **Widened**: the connector exposes **every** model command as a tool, with a test proving that the screen and an agent take the same route through the same checks |
| B0.9 | Self-audit with "Fix and report" | To build | Kept |
| B0.16 | Solver trial and licence batch | To specify (beside B0.6–B0.9) | Kept |
| B0.17 | B0 exit test | To specify | Kept |

## B1: Site and concept studio (19 packages)

| Package | What it gives | Proposed change |
| --- | --- | --- |
| B1.1 | Site facts and context; datum; KML, GeoJSON, CSV boundaries | Kept (before go-live) |
| B1.2 | Sun hours, shadow study, solar path | **After go-live** |
| B1.3 | Rule sheets for ten UP cities and Delhi | Kept (before go-live): rules are the core value |
| B1.4 | Figure stamps: every figure shows where it came from | **Earlier**, into the plan-to-model stage: precision tracing should exist before drawings do |
| B1.5 | Stale marking; nothing regenerated without a person | **Earlier**, with B1.4 |
| B1.6 | Layout solver and core placement | Kept (before go-live) |
| B1.7 | Options compared | Kept (before go-live) |
| B1.8 | Concept canvas: split a mass into levels, live FAR, underlays | **Earlier**: levels and multi-storey are needed for the 3D raise |
| B1.9 | Area statement, estimate, pro forma | Kept (before go-live) |
| B1.10 | Preliminary design set: scaled vector plans, site plan, FAR statement | Kept (before go-live), now built on the real plan editor and sheet engine instead of room outlines only |
| B1.11 | Approvals in three weights (Keep, Confirm, Issue) | Kept (before go-live) |
| B1.12 | Document intake (PDF, Word, deeds) through a quarantined reader | **After go-live** |
| B1.13 | Agent form 2: the pipeline of stages | Kept (before go-live) |
| B1.14 | Interface additions: command search, chat and voice, feet-and-inches entry, outside assistants | **Split.** Chat panel and typed commands go **earlier** (agent-first); voice and the rest are kept |
| B1.17 | Boards for clients | **After go-live** |
| B1.18 | Offline work | **After go-live** |
| B1.19 | Onboarding, sample projects, templates | **Split.** A short guided start before go-live; the rest after |
| B1.20 | Go-live: Google Cloud Mumbai, payment, the twelve gates | Kept |
| B1.21 | B1 exit | Kept |

## B2: Plans, drawings and quantities (14 packages)

| Package | Part | What it gives | Proposed change |
| --- | --- | --- | --- |
| B2.1 | a | Portal spike result; the DWG route | Kept |
| B2.2 | a | Full plan editor; layer tree; linked windows | **Earlier** (plan-to-model stage) |
| B2.3 | a | Walls, slabs and openings from rooms or drawn directly; hosting survives changes; the 3D raise (extrusion of the plan, openings cut in 2D first) | **Earlier** (plan-to-model stage): this is 2D first, 3D derived, made real |
| B2.4 | a | Pre-sizing of frame and footings for sanction; engineer acceptance | Kept |
| B2.5 | a | Sanction information and checks | Kept |
| B2.6 | a | Drawing set: views, sections, elevations, sheets, schedules, title block, tags, scale system | **Split.** A prototype (one plan sheet and one section sheet, vector PDF, to scale) goes **earlier**; the full set is kept |
| B2.7 | a | Issue, revisions, the sanction set, statutory forms | Kept |
| B2.8 | a | Agent form 3; T2 allow-list | Kept |
| B2.9 | b | Typed architecture: wall types, ceilings, flooring, columns at grid, typical units, escape and accessibility checks | **Split.** Wall types and columns at grid go **earlier**; the rest is kept |
| B2.10 | b | Working drawings, details, consultants' sheets | Kept |
| B2.11 | b | Electrical and plumbing layout tier | Kept |
| B2.12 | b | Quantities to IS 1200 and the tender BOQ | Kept |
| B2.13 | b | Assisted tracing of underlays and DXF | **Earlier** (plan-to-model stage): bringing in existing drawings speeds real use |
| B2.14 | — | B2 exit with three working architects; Revit route decision | Kept |

## B3 to B6 (32 packages): kept as they are

| Phase | Packages | Proposed change |
| --- | --- | --- |
| B3 | B3.1 solids kernel; B3.2 3D BIM and more elements; B3.3 IFC export; B3.4 consultant information; B3.5 library; B3.6 render studio; B3.7 tall and special buildings; B3.8 exit | Kept |
| B4 | B4.2 review and BCF; B4.3 structure; B4.4 coordination and clashes; B4.5 T3 grants and Agent Studio; B4.6 scoreboard and LOD audit; B4.7 office skills; B4.8 security certification plan; B4.9 exit | Kept |
| B5 | B5.1 sheets, rates, cost plan, 4D; B5.2 delivery package; B5.3 rendering and films; B5.4 Revit add-in (if chosen); B5.5 enterprise sign-in; B5.6 export vocabularies; B5.7 building services; B5.8 completion and as-built; B5.9 BBS draft; B5.10 office accounts; B5.11 share links; B5.12 comments; B5.13 exit | Kept |
| B6 | B6.1 phone and tablet; B6.2 voice and hands-free run; B6.3 exit | Kept |

## Capability table: when each capability arrives

| Capability | Current plan | Proposal | Change |
| --- | --- | --- | --- |
| Plot on a map, site context | B0 / B1.1 | B0 / B1.1 | Same |
| Rule sheets with clauses (UP) | B0.6 | B0.6 | Same |
| More cities and Delhi | B1.3 | B1.3 | Same |
| Envelope and permissible area, 2D and 3D | B0.6 | B0.6 | Same |
| Room planning on a grid | B0.12 (done) | Done | Same |
| Feasibility report, every number traced | B0.8 | B0.8 | Same |
| One agent, one task, through chat or connectors | B0.7 (connector off until asked) | B0.7, connector on for every command | Wider, same time |
| Figure stamps ("show the working") | B1.4 | Plan-to-model stage | Earlier |
| Multi-storey levels | B1.8 | Plan-to-model stage | Earlier |
| Plan editor: walls, slabs, openings drawn in 2D | B2.2–B2.3 (B2a) | Plan-to-model stage, right after B0 | Much earlier |
| 3D generated from the plans | B2.3 (B2a) | Plan-to-model stage | Much earlier |
| First plan and section sheet to scale, vector PDF | B2.6 (B2a) | Plan-to-model stage (prototype) | Much earlier |
| Wall types, columns at grid | B2.9 (B2b) | Plan-to-model stage | Earlier |
| Tracing existing drawings | B2.13 (B2b) | Plan-to-model stage | Earlier |
| Layout solver, options | B1.6–B1.7 | Same, before go-live | Same |
| Preliminary design set | B1.10 | Same, now on real plans | Same time, better |
| Agent pipeline (form 2) | B1.13 | Same, before go-live | Same |
| First paid release | B1.20 | B1.20 | Same gate, stronger product |
| Sun and shadow, boards, offline, document intake | B1, before go-live | Right after go-live | Later, still in the plan |
| Sanction set (≤15 m) | B2a | B2a | Same |
| Working drawings, details | B2b | B2b | Same |
| Quantities to IS 1200, tender BOQ | B2.12 | B2.12 | Same |
| Full 3D BIM, stairs, roofs, curtain walls | B3.2 | B3.2 | Same |
| IFC export and import | B3.3–B3.4 | B3.3–B3.4 | Same |
| Render studio | B3.6 | B3.6 | Same |
| Structure, clashes, coordination | B4 | B4 | Same |
| Cost plan, 4D, services, as-built, BBS | B5 | B5 | Same |
| Office accounts, sharing, comments | B5.10–B5.12 | B5.10–B5.12 | Same |
| Phone and voice | B6 | B6 (chat panel and typed commands earlier) | Same, chat earlier |
