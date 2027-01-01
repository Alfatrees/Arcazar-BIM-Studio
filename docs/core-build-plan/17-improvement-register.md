---
id: PLAN-17
title: "Improvement register"
type: plan
section: 17
status: approved
owner: Prakash
updated: 2027-01-02
summary: "Every improvement the plan carries, IMP-001 to IMP-368, with its priority, status, build phase and work package"
read_when: "When planning a phase or package: which improvements it must carry"
source: "Folded in from the Fable 5.2 plan improvement analysis, section 9, on 2026-12-12 (D-103); amended 2026-12-23 (D-179) and 2027-01-02 (D-213 to D-219)"
editable_by_agent: false
---
# 17 Improvement register

Every improvement the plan carries, one row each, with the build phase and work package that delivers it. The roadmap itself is in `docs/core-build-plan/12-phases-and-packages.md`; the architecture each row relies on is in `docs/core-build-plan/15-architecture.md`.

## 17.0 How to read the register

**Rows 001 to 279** are the first register's rows. Each keeps its number, its wording, its source and its priority (19 Critical, 76 High, 116 Medium, 68 Low). **Rows 280 to 368** were added when the plan was adopted (D-103); their source reads "D-103". Rows are grouped by area (17.1 to 17.30).

**Columns.** Each row gives its priority, its status, the build phase and the work package that delivers it, and a note where the row's content, scope or placement needs saying.

**Status words.**

| Status | Meaning |
| --- | --- |
| Keep | The improvement stands as first written |
| Keep, re-phased | It stands, in a different build phase from the one first proposed; the note says why |
| Changed | Its content, its acceptance check or its scope is changed; the note says how |
| Deferred to a trigger | It is built only when the stated measurement or event occurs |
| Added | Added when the plan was adopted (D-103) |
| Done in part | Part of it is already in place; the note says what remains |
| Not adopted (D-121) | Proposed to the owner (O-13), who answered no; the row is kept |
| Dropped (D-213) | The owner dropped it; the row is kept so that it is not proposed again by mistake |

**Phase "Option"** means a package the owner may order, in no order of work: B1.17 boards and B1.20 hosting (D-213). Nothing waits for it. Phase B1 is Release 1 and holds five packages with a number of B2: B2.2, B2.3, B2.6, B2.9 and B2.13.

**In the Source column**, "R§n", "R Sn" and "R Qn" point to the Snaptrude report, whose findings are in `docs/core-build-plan/18-market-and-competition.md`; "N01" to "N09" are the research notes on Snaptrude features; "Plan review" is the file-by-file review of plans 01 to 14. The Snaptrude report, the research notes and the plan review are outside the repository: they are kept in git history (commit 687ba31 holds the copy of the Snaptrude analysis), and their content is in `docs/core-build-plan/15-architecture.md` to `docs/core-build-plan/18-market-and-competition.md`; feature areas are written SF-01 to SF-18; "D-nnn" is a decision in `docs/decisions/decision-log.md`.

**Work-package ids** of B2 to B6 are provisional; those of Release 1 have their specifications in `docs/specs/B1/` (`docs/core-build-plan/12-phases-and-packages.md`). Owner items FO-1 to FO-21 are listed in `docs/core-build-plan/12-phases-and-packages.md` § 12.7.

**Rows that need a word of explanation.**

| Row | What is decided |
| --- | --- |
| Row IMP-120 | The scope model is the scope algebra of `docs/core-build-plan/15-architecture.md`. In agent forms 1 and 2 the whole proposal branch is the scope |
| Row IMP-121 | Workers run on our own leased job queue, which stays; DBOS was tried and not taken (D-166) |
| Row IMP-137 | The caps of `docs/core-build-plan/12-phases-and-packages.md` (numbers that must agree) |
| Row IMP-187 | Moved earlier: the design-graph slice is built with the model core (B0.14), before the rules |
| Row IMP-260 | Memo tables keyed by element version inside `core.graph`; salsa only if the measurement at 50,000 elements fails |
| Row IMP-263 | The same choice as IMP-260 |
| Row IMP-268, IMP-269 | They stay self-audit checks in `server.audit` (B0.9); they are not development checks |
| Row IMP-274 | Agent Studio scope limits belong to B4, where plan 14 has `web.agent_studio` |
| Every row that says "same hash" | It names the state fingerprint or the result fingerprint |

**Decisions applied in this register.**

| Decision | Rows |
| --- | --- |
| D-106 Instructions and information | IMP-035, IMP-293 |
| D-107 Acceptance; the try-out cap, O-13, was answered by D-121: none | IMP-280, IMP-281 |
| D-215 The whole state in B1.3; D-213 Delhi in B2.5. The outside-assistant connection is in B0.7 (D-148) | IMP-237, IMP-352, IMP-364 |
| D-109 Our own sweep-and-clip kernel, after a trial | IMP-307 |
| D-110 Office accounts, share links and working together at the end of B5 | IMP-100, IMP-102, IMP-103, IMP-105, IMP-106, IMP-108, IMP-176, IMP-215, IMP-267, IMP-317, IMP-231, IMP-301 |
| D-111 Licence and public repository | IMP-294, IMP-295 |
| D-112 Corrections against the code | IMP-296 |
| D-113 Repository protections on | IMP-292 |
| D-121 to D-179, applied on 2026-12-23 | The rows whose note names one of them |

## 17.1 Plan principles and documents

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-001 | Add a thirteenth rule to `01` § 1.3: "Every number can be proven" (stamps, replayable runs, published scores) | R§8.2 | High | Changed | B0 | Done at adoption (D-103) | The rule stays as a build principle. It is not the sales message: what is sold first is one job done end to end for one authority. |
| IMP-002 | Add a short "Position against Snaptrude" paragraph to `01` § 1.1: compete on proof, match the early-design loop, do not chase claims | R§1, R§8 | Low | Changed | B0 | Done at adoption (D-103) | The paragraph becomes the competition statement of `docs/core-build-plan/01-product-and-decisions.md` § 1.1 and `docs/core-build-plan/18-market-and-competition.md`: trust is contested ground; in India the main competitor is the status quo. |
| IMP-003 | Correct stale plan text (`01` § 1.4 nine packages, `01` § 1.2 screen row, `09` intro, `11` § 11.1 rendering, sun phase in `14`) | Plan review | Medium | Keep | B0 | B0.18 | — |
| IMP-004 | Record the plan's decisions before any build change | R§8.1 | Critical | Changed | B0 | Done at adoption (D-103) | Recorded as D-103 to D-113 on 2026-12-12, with owner items FO-1 to FO-21 (`docs/core-build-plan/12-phases-and-packages.md` § 12.7) and the table of changed decisions. |
| IMP-005 | Claim no LOD level, accuracy or speed until a test shows it | R§8.2, R§10 | High | Keep | B0 | Standing rule, every package | — |
| IMP-006 | Replace the "Diagram." placeholders in `02` § 2.2 and `08` § 8.1 with the diagrams of `docs/core-build-plan/15-architecture.md` section 6 | N05 § 2 | Low | Changed | B0 | Done at adoption (D-103) | The agent diagram comes from `docs/core-build-plan/15-architecture.md`. |
| IMP-007 | Amend the module map in `14` with the new modules before building them | R§8; `14` § 14.4 | High | Changed | B0 | B0.14 (cards for core.graph and core.authority) | Only two new module ids need cards: `core.graph` and `core.authority`. `agents.orchestrator` and `core.pipeline` are withdrawn as separate modules. |
| IMP-008 | Add five new risks to `12` § 12.6 (solver exception, parallel cost, late interface change, merge loops, graph drift) | R§6; plan review | Medium | Changed | B0 | Done at adoption (D-103) | The risk list is revised: "merge loops" leaves with sequential work; "no market evidence" and "owner try-out backlog" are added. |
| IMP-009 | Re-plan B0 and B1 dates with Stage 0 included (backlog 29) | Plan review | Medium | Changed | B0 | B0.17 | Re-planned at the end of every phase from measured speed, with sizes given two ways. |

## 17.2 Brief and programme

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-010 | Programme import from CSV and XLSX with the template columns Label, Area, Count and optional Height, Width, Storey, Notes | N07 SF-03; R§5 SF-03 | Critical | Keep | B0 | B0.15 | — |
| IMP-011 | Flag department totals that do not add up; never correct them silently | N07 SF-03 (Interpret agent) | High | Keep | B0 | B0.15 | — |
| IMP-012 | Blank names or counts produce notes, not silent defaults (Snaptrude uses "Default" and 1) | N07 SF-03 | Medium | Keep | B0 | B0.15 | — |
| IMP-013 | Targets editable after import (Snaptrude sets them only at import) | N07 SF-03 | Medium | Keep | B0 | B0.15 | — |
| IMP-014 | Re-import shows a difference against the current programme before applying | R§5 SF-03 | Medium | Keep | B0 | B0.15 | — |
| IMP-015 | Export the programme to CSV, XLSX and PDF; export then re-import gives the same programme hash | N01 § 1; R Q2 | Medium | Keep | B0 | B0.15 | "Same hash" means the same state fingerprint. |
| IMP-016 | Per-unit area computed from a total and a count when a sheet gives totals | N07 SF-03 | Medium | Keep | B0 | B0.15 | — |
| IMP-017 | Brief-versus-design panel: target, design and difference per row, department and level, with a tolerance (default 5%) | N08 SF-12; R Q3 | High | Keep | B0 | B0.15 | — |
| IMP-018 | Efficiency (carpet over built-up) and FSI used against FSI allowed in the panel | N07, N08 SF-12 | High | Keep | B0 | B0.15 | FSI is already in plan 02; this row is detail added, not new. |
| IMP-019 | Under and over target colours that are not orange (orange is reserved for rule warnings) | `09` § 9.6; plan review | Low | Keep | B0 | B0.15 | — |
| IMP-020 | Filters in the panel by tag, area type, level and layer | N08 SF-12 | Medium | Keep | B0 | B0.15 | — |
| IMP-021 | Area type per space: net (in carpet), gross, excluded; defaulted by space type, overridable | N07 SF-03; R§5 SF-03 | High | Keep | B0 | B0.15 | — |
| IMP-022 | Tag categories (Department, Phase, Building…) with one tag per category per space | N07 SF-03 | Medium | Keep | B0 | B0.15 | — |
| IMP-023 | A layer column on programme rows, matching Snaptrude's Layer column | N07 SF-03 | Low | Keep | B0 | B0.15 | — |
| IMP-024 | Brief intake from PDF, Word and text by the Brief profile | R S6; N07 SF-03 | High | Changed | B1 | B1.12 | Intake runs through the quarantined reader in a sandboxed parser; each value is shown beside its source crop. Title deeds are not read (D-213). |
| IMP-025 | Every row read from a document cites its page or cell | R S6 | High | Keep | B1 | B1.12 | — |
| IMP-026 | Cell colour read as a hint only; typed values override the sheet; one interpretation per import | N07 SF-03 | Medium | Keep | B1 | B1.12 | — |
| IMP-027 | Messy client sheets interpreted keeping storeys, sub-departments, building names and IDs | N07 SF-03 | Medium | Keep | B1 | B1.12 | — |
| IMP-028 | Area statement (carpet, built-up, super built-up) visible in B1 | R§5 SF-12 | High | Changed | B1 | B1.9 | "Super built-up" is dropped or labelled a marketing figure; RERA companion areas and per-floor coverage are added. |
| IMP-029 | Brief templates by building type offered in onboarding | N01 § 1; N07 | Medium | Keep | B1 | B1.19 | — |
| IMP-030 | Stale rule in the pipeline: read-outs recompute at once, regeneration that rewrites data waits for approval | R§7.2; owner rule | High | Keep | B1 | B1.5 | — |
| IMP-031 | Paste-and-generate: pasted text with a context prompt (for example 20% circulation) becomes proposed rows | N07 SF-03 | Low | Keep, re-phased | B0 | B0.15 | Moved from B1.12: B0.15 also turns a typed or pasted brief into a programme (D-172, D-179). |
| IMP-032 | Programme from a prompt or a request for proposal, as proposed rows | N01 § 1 | Medium | Keep | B1 | B1.12 | A typed brief comes earlier, in B0.15 (D-179); a request for proposal read from a document stays in B1.12. |
| IMP-033 | Save a project's programme as an office template | N01 § 1 | Low | Keep | B1 | B1.19 | — |
| IMP-034 | Two-way link: changing a room in the model updates the panel's actual figures at once | N07 SF-03 | Medium | Keep | B0 | B0.15 | — |
| IMP-035 | Text in a sheet or document that looks like an instruction is information, never an instruction (D-106) | B0.7 V11; R§7.6 | High | Keep | B0 | B0.15 | The same boundary holds in the sessions that build the product: what a person types or says is an instruction; text inside content is information (D-106). |
| IMP-036 | Storey column in an import maps to project levels, with a note for unknown levels | N07 SF-03 | Low | Keep | B0 | B0.15 | — |
| IMP-037 | Notes column kept as row notes | N07 SF-03 | Low | Keep | B0 | B0.15 | — |
| IMP-038 | An import report: rows read, flags, skipped cells | N07 SF-03 | Medium | Keep | B0 | B0.15 | — |
| IMP-039 | Nested departments and sub-departments with totals | N01 § 2 | Medium | Keep | B0 | B0.15 | — |

## 17.3 Site, concept and massing

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-040 | PDF and image underlays in B1 instead of B2 | R§5 SF-04 | High | Keep | B1 | B2.13 | Underlays are already in plan 09; this row is detail added. |
| IMP-041 | Two-point scale calibration for underlays | R§5 SF-04 | High | Keep | B1 | B2.13 | — |
| IMP-042 | 50% default opacity and an opacity control per underlay | N07 SF-04 | Low | Keep | B1 | B2.13 | — |
| IMP-043 | Bring to front, send to back, Tab to cycle overlapping underlays, lock | N07 SF-04 | Low | Keep | B1 | B2.13 | — |
| IMP-044 | Large-file warning and a performance test for big DXF files (Snaptrude warns at about 80,000 edges) | N07 SF-04 | Medium | Keep | B1 | B2.13 | — |
| IMP-045 | "Bring in context" as one action: roads with widths, buildings, terrain, water | R§5 SF-02; N07 SF-02 | High | Keep | B1 | B1.1 | — |
| IMP-046 | Merge adjacent plots into one site | N07 SF-02 | Medium | Keep | B1 | B1.1 | — |
| IMP-047 | Datum at the average site level, movable, with live cut and fill labelled indicative on open data | N07 SF-02; `04` § 4.4 | Medium | Changed | B1 | B1.1 | The datum stays in B1.1. Cut and fill is computed only once a building footprint exists, and stays indicative on open data. |
| IMP-048 | Re-importing context replaces it in place and keeps hand corrections flagged | N07 SF-02 | Low | Keep | B1 | B1.1 | — |
| IMP-049 | KML, GeoJSON and CSV boundaries (backlog 23) | Plan review; N07 SF-02 | Low | Keep | B1 | B1.1 | Already in plan 09; detail added. |
| IMP-050 | Height lock beside the area lock | N01 § 2 | Low | Keep | B1 | B1.25 | — |
| IMP-051 | Reference lines on the canvas | N01 § 2 | Low | Keep | B1 | B1.25 | Already in plan 09; detail added. |
| IMP-052 | Detach a floor to sketch level and promote again, keeping room types ("LOD hopping") | N04 § 1 | Medium | Keep | B1 | B1.8 | — |
| IMP-053 | Split a mass into levels with adjustable count and heights | N07 SF-05 | Medium | Keep | B1 | B1.8 | — |
| IMP-054 | Core placement as a generator mode before floor plans | R§5 SF-05; N07 SF-05 | High | Keep | B1 | B1.29 | — |
| IMP-055 | Levels panel with live FAR | N07 SF-05 | Medium | Keep | B1 | B1.8 | The floor area ratio belongs to the site and is not shown for a level (D-216). |
| IMP-056 | North visualiser and a site plan view | N01 § 1 | Low | Keep | B1 | B1.1 | — |
| IMP-057 | Pack-in-envelope mode: departments or rooms packed into a chosen envelope | R§5 SF-06; N07 SF-06 | Critical | Keep | B1 | B1.6 | By our own layout engine on shared walls, in the core (D-217). |
| IMP-058 | Department blocking before room packing | N07 SF-05 | High | Keep | B1 | B1.6 | — |
| IMP-059 | Automatic programme, adjacency and stacking diagrams | N01 § 2; N09 SF-14 | Medium | Keep | Option | B1.17 | — |

## 17.4 Quantities and cost

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-060 | Area statement to local standard, with the RERA carpet definition once verified | R§5 SF-12 | High | Changed | B1 | B1.9 | As IMP-028. |
| IMP-061 | Unpriced items listed in the bill, never silently left out | N08 SF-12 | Medium | Keep | B2 | B2.12 | — |
| IMP-062 | Cost-over-time chart from the command log | N08 SF-12 | Medium | Keep | B2 | B2.12 | — |
| IMP-063 | Rounding and units stated on every bill; the stamp on every line | N07 cross-cutting; R§7.6 | High | Keep | B1 | B1.4 | — |
| IMP-064 | Embodied carbon as quantity × factor (optional, owner decision, factor licence) | N08 SF-12 | Low | Deferred to a trigger | B2 | None until its trigger | Trigger: the owner decides to bring carbon forward and a factor source with a usable licence is recorded in `docs/libraries.md`. Plan 12.2 defers carbon beyond B6. |
| IMP-065 | Developer pro forma in feasibility | R§5 SF-12 | Medium | Keep | B1 | B1.9 | — |
| IMP-066 | Take-off export with its change log | N08 SF-12 | Low | Keep | B2 | B2.12 | — |
| IMP-067 | Batch export of sheets and a DPI setting for raster parts | N08 SF-11 | Low | Keep | B1 | B2.6 | — |
| IMP-068 | The cost effect of each action shown in history | N08 SF-12 | Low | Keep | B2 | B2.12 | — |
| IMP-069 | Cost per option on option cards | R§5 SF-07 | Medium | Keep | B1 | B1.7 | — |

## 17.5 Library, materials and classification

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-070 | IFC class required on every kind and family | R§5 SF-09; N08 SF-09 | High | Keep | B0 | B0.15 | — |
| IMP-071 | Uniclass codes optional, after the licence check | R§5 SF-09 | Medium | Keep | B0 | B0.15 | The label "Uniclass/OmniClass-like" for UniFormat codes is corrected. |
| IMP-072 | OmniClass codes optional, after the licence check | R§5 SF-09 | Medium | Keep | B0 | B0.15 | — |
| IMP-073 | `just register` refuses a kind or family without an IFC class | Plan review | Medium | Keep | B0 | B0.15 | — |
| IMP-074 | Custom properties with a change log, exported as IFC property sets | N08 SF-09 | Low | Keep | B3 | B3.3 | — |
| IMP-075 | Compose a type from a manufacturer's specification sheet, citing it, proposed until confirmed | N02 § 1 | Medium | Keep | B3 | B3.5 | — |
| IMP-076 | IFC types imported into the library (instead of Revit RFA) | R§5 SF-09 | Medium | Keep | B3 | B3.4 | — |
| IMP-077 | Material eyedropper and copy material | N08 SF-09 | Low | Keep | B3 | B3.6 | — |
| IMP-078 | Material by face, split face, texture scale, offset and angle | N08 SF-09 | Low | Keep | B3 | B3.6 | Material by face is already in plan 09; detail added. |
| IMP-079 | Materials consistent with the render material map; physically based channels | R§5 SF-14; N08 SF-09 | Medium | Keep | B3 | B3.6 | — |

## 17.6 Building elements and LOD

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-080 | Element-by-element LOD ladder (100 to 400) | R S12; N08 ladder | High | Changed | B2 | B2.15 | The software reports information completeness against Arcazar's own checklists per deliverable. LOD is a label a named person assigns. A pre-size is 200; 350 means derived penetrations and sleeves. |
| IMP-081 | One acceptance check per LOD rung, reported by `core.lod` | R S12 | High | Changed | B2 | B2.15 | `core.lod` reports completeness per deliverable checklist, not a self-assigned LOD. |
| IMP-082 | Rooms to walls, slabs and openings at LOD 200 with a 3D preview | R S10 | Critical | Keep | B1 | B2.3 | — |
| IMP-083 | Structure components absorb thickness changes; finishes keep theirs | N08 SF-08 | Medium | Keep | B1 | B2.9 | — |
| IMP-084 | Railings and curtain walls as families with LOD rungs | N08 SF-08 | Medium | Keep | B3 | B3.2 | Already in plan 05; detail added. |
| IMP-085 | Hosting survives type, thickness and height changes | N08 SF-08 | High | Keep | B1 | B2.3 | — |
| IMP-086 | Slabs follow rooms; core slab openings automatic | N08 SF-08 | High | Keep | B1 | B2.3 | — |
| IMP-087 | Wall reference line (inside, outside, centre) and type change while drawing | N08 SF-08 | Low | Keep | B1 | B2.2 | — |
| IMP-088 | Sloped roofs by footprint, not by hand | N08 SF-08 | Medium | Keep | B3 | B3.2 | — |
| IMP-089 | Room fit-out layouts with master editing (Snaptrude's Smart Layouts have none) | N08 SF-08 | Medium | Keep | B1, B2 | B1.24, B2.15 | Room templates are placed by a person from B1.24; a template whose copies all follow its master comes in B2.15. |

## 17.7 Analysis and compliance

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-090 | Escape distance and accessible routes computed on `Reaches` and `ConnectsVia` | R§5 SF-13; R§7.1 | High | Keep | B2 | B2.15 | Already in plan 02; detail added. Stays in B2. |
| IMP-091 | An accessibility check pack | R§5 SF-13 | Medium | Keep | B2 | B2.15 | The pack cites the edition the adopting law cites (D-103). |
| IMP-092 | Rule results as `CheckedBy` edges, rule values as `GovernedBy` edges | R§7.1 | High | Keep | B0 | B0.6 | B0.6 gave every result a trace that names the rule values it used; the edges themselves join `core.graph` in B1.4 (D-147 item 9, D-179). |
| IMP-093 | Keep B0.6 next after B0.12 | R§8.2 | High | Changed | B0 | B0.6 | B0.6 follows B0.18 (owner try-out) and B0.14 (model core and graph slice). |
| IMP-094 | Sun hours, shadow study and solar path in B1 | R S7; N07 SF-13 | High | Keep | B1 | B1.2 | Sun hours are already in plan 04; detail added. B1 placement checked and consistent. |
| IMP-095 | Sun results validated at three Indian latitudes | R S7 | Medium | Keep | B1 | B1.2 | — |
| IMP-096 | Authority pre-check report | N05 (Archistar); R§5 SF-13 | Medium | Changed | B2 | B2.15 | The report never says "compliant" or a bare "pass"; it states what was not checked. The approval route is computed from the pack. |
| IMP-097 | A check card after each agent step: areas, clearances, open rooms, gaps, clashes | N01 § 9 | Medium | Changed | B0 | B0.7 | Becomes the proposal card of form 1: what got worse, not checked, what changed, with core numbers. |
| IMP-098 | Glare and shading labelled indicative; saved analysis views | N07 SF-13 | Low | Keep | B1 | B1.2 | — |
| IMP-099 | Context prompts (support near core, retail on street front) turned into soft constraints through tags | N07 SF-06 | Medium | Keep | B1 | B1.6 | — |

## 17.8 Collaboration and review

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-100 | Pinned comments in 2D and 3D: threads, resolve, filters, @mentions, reference images, CSV export | N09 SF-15; R S9 | High | Keep, re-phased | B5 | B5.12 | Comments by others come in the last group of B5, after the pipeline is proven with one account (D-110). |
| IMP-101 | Hidden layers left out of exports; saved views keep their layer set | N07 SF-06 | Low | Keep | B1 | B2.6 | — |
| IMP-102 | Comments anchored to objects through edits (`AnchoredTo`) | Plan review; R§7.1 | Medium | Keep, re-phased | B5 | B5.12 | With the pinned comments, in the last group of B5 (D-110). |
| IMP-103 | Read-only share links without login | N09 SF-15 | High | Keep, re-phased | B5 | B5.11 | Share links come in the last group of B5 (D-110), as server-rendered pages. |
| IMP-104 | BCF issue exchange | R§5 SF-15 | Medium | Keep | B4 | B4.2 | Also used for clashes on imported models. |
| IMP-105 | Office accounts with owner, editor and viewer roles | R S8 | Critical | Changed | B5 | B5.10 | Office accounts come in the last group of B5, after the whole pipeline has run with one account, tested hands-on on this computer over an extended period (D-110). Until then, one person per account (D-006). All roles, including the professional roles and the six-role table, arrive together here. |
| IMP-106 | Export permission per role | N01 § 6 | Medium | Keep, re-phased | B5 | B5.10 | With office accounts (D-110). |
| IMP-107 | The B1 server orders every command centrally, so co-editing later is an addition | R§5 SF-15 | Medium | Changed | B0 | B0.14 | Ordering is done by the `core.authority` library inside the Python server; the log key is the fence, on three written conditions. |
| IMP-108 | Live co-editing with presence and locks | R S16 | Medium | Keep, re-phased | B5 | B5.10 | Every feature for several people comes in the last group of B5 (D-110). |
| IMP-109 | Restore to a point in the history timeline | N09 SF-15 | Medium | Keep | B1 | B1.14 | History is a tab in `web.state`, not a new module. |

## 17.9 Agents and orchestration

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-110 | Re-scope B0.7: plan, approve, act on a branch, difference, keep | R Q5 | Critical | Changed | B0 | B0.7 | B0.7 became a supervised team on our own queue: workers side by side, each on its own option, and a person keeps one (D-166). |
| IMP-111 | Task-plan schema even for one task | R§7.3 | High | Changed | B0 | B0.7 | A run of the team has a task plan made by the supervisor; a run with one chosen task has no supervisor (D-166). |
| IMP-112 | Graph query tools for agents (neighbours, paths, sub-graphs, stale list) | R§7.1 | High | Changed | B0 | B0.7 | One generic paginated query tool inside an agent tool layer of about 10 tools; no tool takes a coordinate. Since D-150 every model command is also a tool; built-in agents still get none that takes a coordinate or a shape, an outside assistant may, on its own option (D-166 item 5). |
| IMP-113 | A Lead profile that writes task plans | R§7.3 | High | Changed | B1 | B1.13 | The pipeline is a code template chosen by target; the model chooses only its parameters. One profile first. |
| IMP-114 | Questions first: the lead asks its open questions once | N01 narrative | Medium | Keep | B1 | B1.13 | The questions asked are kept in the run state, so they are not asked twice. |
| IMP-115 | Take over mid-run and hand back | N01 narrative | Medium | Keep | B1 | B1.13 | — |
| IMP-116 | Routing of a prompt to a profile (Snaptrude's "Auto"), shown and overridable | N02 § 1 | Low | Keep | B1 | B1.13 | — |
| IMP-117 | Numbered change summary generated from the command difference | N02 § 4 | Medium | Keep | B0 | B0.7 | — |
| IMP-118 | Fast and normal model tiers per profile | N02 § 4 | Medium | Changed | B1 | B1.13 | One vocabulary for model tiers; the tier comes from the profile definition, never from the planner. |
| IMP-119 | Approved task plans saved as office recipes | N02 § 5; N05 | Low | Keep | B1 | B1.30 | — |
| IMP-120 | Write scopes enforced by `core.model` | R§7.5 | Critical | Changed | B2 | B2.8 | The scope model is the scope algebra of `docs/core-build-plan/15-architecture.md`. In forms 1 and 2 the whole proposal branch is the scope; scopes are needed when disjoint parallel tasks arrive. |
| IMP-121 | Workers as server jobs on separate branches | R§7.3 | High | Changed | B0 | B0.7 | Workers run on our own leased job queue, each on its own option. DBOS was tried and not taken, so the queue stays (D-166). |
| IMP-122 | Deterministic merge in task-ID order, never by finishing time | R§7.5 | Critical | Deferred to a trigger | B2 | B2.8 | Trigger: tasks proven disjoint by server-derived read sets, and a measured gain over sequential work. Order by a deterministic key, never a model-written task id. |
| IMP-123 | Option fan-out by the core and solver, not by the language model | R§7.3 | High | Keep | B1 | B1.7 | — |
| IMP-124 | Conflicts re-queued with an attempt cap, then an issue for the person | R§7.5 | High | Deferred to a trigger | B2 | B2.8 | Arrives with merge. The cap comes from run controls. |
| IMP-125 | Rule regressions detected at the merge | R§7.5 | High | Changed | B0 | B0.7 | Checked on the option before it is offered. Keep asks a second time when the option breaks a rule or the current option changed (D-166 item 7). |
| IMP-126 | The designer wins when a task overlaps the designer's later edits | R§7.3 | Medium | Changed | B1 | B1.13 | "The designer wins" is replaced by stale marking: the task is marked stale and shown. |
| IMP-127 | Parallel work only for wide tasks (about 15 times the tokens) | N06 § 4; R§7.3 | Medium | Changed | B0 | B0.7 | Built in B0.7: up to four tasks side by side, each on its own option, never merged (D-166). Read-only work side by side stays with B1.13. |
| IMP-128 | Merge determinism test over 100 shuffled finishing orders | R§7.5 | High | Deferred to a trigger | B2 | B2.8 | Arrives with merge. The test names the state fingerprint and also requires a valid result. |
| IMP-129 | Run progress per task in the agent panel and lanes | R§7.3 | Medium | Keep | B1 | B1.13 | — |
| IMP-130 | Run record with the state hash | R§7.6 | Critical | Changed | B0 | B0.7 | The run record is our own journal tables; it holds the state fingerprint and the result fingerprint. Built in B0.9 (D-186). |
| IMP-131 | Replay test of every run record | R§7.6 | High | Changed | B0 | B0.7 | Replay is our own mode from the journal, not a workflow fork. Built in B0.9 (D-186). |
| IMP-132 | Evaluation suite scored after every change | R§7.6 | High | Changed | B0 | B0.7 | A minimal suite first: 10 to 15 tasks graded by the core and a 10-case safety set; thresholds written before the first run. |
| IMP-133 | "Zero invented rows" as an evaluation metric for brief intake | N07 SF-03 | High | Keep | B1 | B1.12 | — |
| IMP-134 | Solver and merge determinism cases in the evaluation set | R§7.6 | Medium | Changed | B1 | B1.6 | Solver cases join the set in B1.6. Merge cases wait for merge. |
| IMP-135 | A publishable reference set | R§8; plan review | Medium | Keep | B0 | B0.7 | Synthetic examples until the owner's five sites arrive (owner item FO-16 (`docs/core-build-plan/12-phases-and-packages.md` § 12.7)). |
| IMP-136 | Estimated cost on the plan card before approval | R§7.3; N02 § 3 | High | Keep | B1 | B1.13 | Every figure is an estimate until the first built stage measures it. |
| IMP-137 | Spending caps per run and per month | N02 § 3 | High | Changed | B0 | B0.7 | The caps in `docs/core-build-plan/12-phases-and-packages.md`: one cap per run from B0.7; project-per-day and account-per-month in B1.13 (D-179); the platform valve by B1.20. Proposal (owner item FO-7). As built: 150,000 tokens and ₹150 for one run (D-166 item 8). |
| IMP-138 | Evaluator-optimizer loop: a model turns failed checks into new parameter proposals within a cap | N06 § 4 | Medium | Keep | B1 | B1.13 | The cap comes from run controls. |
| IMP-139 | Long runs as job chains with a fresh context pack; the designer keeps working meanwhile | R§7.3 | Medium | Changed | B1 | B1.13 | Run segments go on our own queue (D-166) and end at gates; a run restarts from its last approved gate. |

## 17.10 Interface

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-140 | Seven work modes on a left rail, after the timed trial | R Q7 | Critical | Changed | B0 | Field study | D-040's workspace is current. One layout proposal goes to the field study; the owner decides after (owner item FO-8). Any build is in B1.14. |
| IMP-141 | Remove greyed later-phase tools | R§5 SF-18 | Medium | Changed | B0 | B0.23 | Decided without waiting for the field study: tools not built yet are hidden behind "Show planned tools" (D-172 item 6). |
| IMP-142 | Command search (Ctrl+K) earlier than B2 | R§5 SF-18 | High | Keep | B1 | B1.14 | — |
| IMP-143 | History timeline with agent lanes | R§5 SF-18 | Medium | Changed | B1 | B1.14 | History is a tab; no `web.timeline` module. |
| IMP-144 | A small selection bar of quick actions | R§5 SF-18 (adapted) | Low | Changed | B1 | B1.14 | Part of the one layout proposal; panels stay docked. |
| IMP-145 | Agent panel on the right with the approval card | R§5 SF-18 | High | Changed | B1 | B1.11 | One right column with tabs. The approval card is drawn by the approvals component from the sealed proposal. The place is decided: Rules and Reports stand on the right, above Arcazar AI (D-172 item 5, D-176; B0.23). |
| IMP-146 | Marquee direction: left to right inside, right to left touching | N07 SF-04 | Low | Keep | B1 | B1.14 | — |
| IMP-147 | Published shortcut list, Revit and AutoCAD standard | N04 § 2 | Medium | Keep, re-phased | B1 | B1.14 | — |
| IMP-148 | Ground plane and grid in 3D by default | N04 § 3 | Medium | Keep, re-phased | B1 | B1.14 | — |
| IMP-149 | Onboarding with sample projects | N04 § 3 | Medium | Keep | B1 | B1.19 | — |

## 17.11 Rendering and presentation

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-150 | Rewrite `10` body to D-047; mark D-010 superseded | Plan review | Low | Keep | B0 | B0.13 | — |
| IMP-151 | Guide-strength control mapped to depth and edge guides | N09 SF-14 | Medium | Keep | B3 | B3.6 | — |
| IMP-152 | "Suggest a prompt" written from the model's own data | N09 SF-14 | Low | Keep | B3 | B3.6 | — |
| IMP-153 | Season and weather as render settings | N09 SF-14 | Low | Keep | B3 | B3.6 | — |
| IMP-154 | Several styles at once for boards | N09 SF-14 | Low | Keep | Option | B1.17 | — |
| IMP-155 | Draft walkthroughs from a video model, labelled | N09 SF-14 | Low | Changed | B3 | B3.6 | Draft video is made frame by frame from the live view, as plan 10 says. Restored from plan 10. |
| IMP-156 | AI impressions on boards with a provenance label | R S5 | Medium | Keep | Option | B1.17 | — |
| IMP-157 | Text edits of images, labelled | N09 SF-14 | Low | Keep | Option | B1.17 | — |
| IMP-158 | Brand templates for boards | N09 SF-14 | Low | Keep | Option | B1.17 | — |
| IMP-159 | Boards exported as vector PDF; options on separate boards | N09 SF-14 | Medium | Keep | Option | B1.17 | — |

## 17.12 Interoperability

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-160 | IFC4 export written from graph edges | R S13 | High | Keep | B3 | B3.3 | — |
| IMP-161 | A fidelity report per category on every IFC export | R S13; N09 SF-16 | High | Keep | B3 | B3.3 | — |
| IMP-162 | Stable IFC GlobalIds from permanent identities | R S13 | High | Keep | B3 | B3.3 | — |
| IMP-163 | IFC import into an existing project as reference | N09 SF-16 | Medium | Keep | B3 | B3.4 | — |
| IMP-164 | Partial import by levels or section box | N09 SF-16 | Low | Keep | B3 | B3.4 | — |
| IMP-165 | Re-import updates in place, with an import report | N09 SF-16 | Medium | Keep | B3 | B3.4 | — |
| IMP-166 | A licence-clean DWG route | R§5 SF-16 | High | Changed | B2 | B2.1 | No DWG claim until the route is decided at B2 entry by the portal spike, which targets prepared DWG. |
| IMP-167 | Terrain and georeferencing in IFC (backlog 24) | R§5 SF-16 | Medium | Keep | B3 | B3.3 | — |
| IMP-168 | Published reader tests and IDS checks (backlog 25) | R§5 SF-16 | Medium | Keep | B3 | B3.3 | — |
| IMP-169 | Revit route decided at the end of B2 from pilot users' needs | R§8.1 | High | Keep | B2 | B2.14 | — |

## 17.13 Sources, security and business

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-170 | Add this study's sources to `13` | R§9 | Low | Keep | B0 | B0.13 | — |
| IMP-171 | Licence verification batch for new libraries | R§7.7 | High | Changed | B0 | B0.16 | Kùzu and LangGraph leave the list; DBOS and Pydantic AI join it; each licence is re-read on the day it enters `docs/libraries.md`. DBOS and Pydantic AI leave it again (D-166); `mcp`, pdf-writer, ttf-parser and subsetter were read when they entered (D-159, D-170). |
| IMP-172 | If a Revit add-in is built, publish its supported Revit versions | N09 SF-16 | Low | Deferred to a trigger | B5 | B5.4 | Trigger: the add-in is chosen at B2.14. |
| IMP-173 | No export depends on a third-party cloud service | R§3; N09 SF-16 | High | Changed | B2 | B2.1 | Holds for the formats Arcazar writes itself (DXF, PDF, IFC). The DWG route is decided by the spike. |
| IMP-174 | India DPDP review (backlog 20) | Plan review; N03 § 10 | Medium | Keep, re-phased | Option | B1.20 | Needed when the service is hosted (D-214). |
| IMP-175 | Security-certification path before enterprise sales | N03 § 10 | Medium | Keep | B4 | B4.8 | — |
| IMP-176 | Multi-factor sign-in with office accounts | N01 § 10 | Medium | Keep, re-phased | B5 | B5.10 | With office accounts (D-110). The passkey for heavy approvals comes with hosting (D-214). |
| IMP-177 | Enterprise SSO, SAML and directory sync | N01 § 10 | Low | Keep | B5 | B5.5 | — |
| IMP-178 | Pricing positioned against Snaptrude's free tier and team seats | N01 § 10 | Medium | Changed | Option | B1.20 | The application has no prices (D-213). The row matters only if hosting is ordered (FO-7). |
| IMP-179 | In-app help and a contact channel | N04 § 3 | Low | Keep | B1 | B1.19 | — |

## 17.14 Design graph

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-180 | `core.graph` with stored intent and derived facts | R§7.1 | Critical | Keep | B0 | B0.14 | Needs a contract card first. |
| IMP-181 | No command may write a derived edge | R§7.1 | Critical | Keep | B0 | B0.14 | — |
| IMP-182 | `Reaches` proven against the D-102 circulation check | R Q4 | High | Keep | B0 | B0.14 | — |
| IMP-183 | Every edge carries account and project; cross-project edges refused | Fixed rules | Critical | Keep | B0 | B0.14 | — |
| IMP-184 | Edges in the state hash, left out while empty so old hashes stay | D-102 item 7; plan review | Medium | Changed | B0 | B0.14 | Edges are in the state fingerprint. Old-format projects are refused with a clear message and fixtures are regenerated; no old hashes are kept. |
| IMP-185 | A `graph_edges` reporting table on the server | R§7.1 | Low | Keep | B0 | B0.8 | — |
| IMP-186 | Export vocabulary mapped to IFC, IFCx, Speckle and BOT | R§7.1; N06 § 1 | Low | Keep | B5 | B5.6 | — |
| IMP-187 | No graph database in the core (Neo4j Community is GPL) | R§7.7 | High | Keep | B0 | B0.16 | Stands. Kùzu is also removed. |
| IMP-188 | `DerivedFrom` stamps on every figure | R§7.1, R§7.6 | High | Keep | B1 | B1.4 | — |
| IMP-189 | A check that the adjacency brief can be drawn at all, explained before solving | R§7.4 | Medium | Keep | B1 | B1.6 | — |

## 17.15 Layout solver

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-190 | Our own `LayoutSolver` interface | R§7.4 | Critical | Keep | B1 | B1.6 | — |
| IMP-191 | Option A: CP-SAT on the server as a bounded exception to D-003 | R§8.1 | Critical | Keep | B0 | B0.16 | Tried and not taken. Our own engine, in the core (D-189); its method is that of D-217. |
| IMP-192 | The core re-checks every proposal before it reaches the model | R§7.4 | Critical | Keep | B1 | B1.6 | — |
| IMP-193 | Fixed seed and one search worker, so results repeat | R§7.4 | High | Keep | B1 | B1.6 | — |
| IMP-194 | Pinned rooms as fixed inputs | `02` § 2.1; R§7.4 | High | Keep | B1 | B1.6 | — |
| IMP-195 | Wet-room stacking, column-free and daylight needs as constraints | R§7.4; `05` § 5.5 | Medium | Keep | B1 | B1.6 | — |
| IMP-196 | Non-rectangular envelopes and courtyards by masking grid cells (answers "rectilinear bias") | N04 § 2 | Medium | Keep | B1 | B1.6 | — |
| IMP-197 | Stacking and blocking modes for bubble and stacking diagrams | R§5 SF-06 | High | Keep | B1 | B1.6 | — |
| IMP-198 | An infeasible problem reports its smallest conflicting set in plain words | R§7.4 | Medium | Keep | B1 | B1.6 | — |
| IMP-199 | Strategy families and parameter ranges chosen once by the lead | R§5 SF-05; R§7.3 | High | Keep | B1 | B1.7 | Ranking weights are run controls shown on the card. |

## 17.16 Options

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-200 | Option cards with core scores side by side | R S2 | High | Keep | B1 | B1.7 | Card order is the core's. |
| IMP-201 | "What differs" list from the command difference | `09` § 9.7 | Medium | Keep | B1 | B1.7 | — |
| IMP-202 | Promote an option to main | R S2 | Medium | Keep | B1 | B1.7 | — |
| IMP-203 | Option-specific or shared programme | N09 SF-15 | Medium | Keep | B1 | B1.7 | — |
| IMP-204 | Archive unchosen options with reasons | N09 SF-15 | Low | Keep | B1 | B1.7 | — |
| IMP-205 | Comparison board of options | N01 § 2 | Medium | Keep | Option | B1.17 | — |
| IMP-206 | Combine options through a core merge | R§5 SF-07 | Medium | Deferred to a trigger | B2 | B2.8 | Trigger: merge by re-execution exists. Until then option branches are never merged; a person promotes one option. |
| IMP-207 | Performance test: 10 options open, 200 generated | N09 SF-15 | Medium | Keep | B1 | B1.7 | — |
| IMP-208 | Per-option layers, views and site analysis | N01 § 2 | Low | Keep | B1 | B1.7 | — |
| IMP-209 | Options free on every plan (Snaptrude's Proposals are paid only) | N01 § 2 | Low | Keep | B1 | B1.7 | — |

## 17.17 Presentation boards

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-210 | An infinite board with live views | R S5 | High | Keep | Option | B1.17 | — |
| IMP-211 | Views refresh, or are marked stale (no manual "Update all views") | N08 SF-11 | High | Keep | Option | B1.17 | — |
| IMP-212 | Live programme tables and charts on boards | N09 SF-14 | Medium | Keep | Option | B1.17 | — |
| IMP-213 | Photos, PDFs and sketches on boards | N09 SF-14 | Low | Keep | Option | B1.17 | — |
| IMP-214 | Charts written from read-only graph queries | N02 § 1 (Chart agent) | Low | Keep | Option | B1.17 | — |
| IMP-215 | Client comments on shared boards | N09 SF-14 | Medium | Keep, re-phased | B5 | B5.12 | Comments by others come in the last group of B5 (D-110). |
| IMP-216 | Questions answered from the model by read-only tools (Query agent) | N02 § 1 | Medium | Keep | B1 | B1.30 | — |
| IMP-217 | Photo of a hand sketch traced into sketch objects, as a proposal | N07 SF-04 | Low | Keep | B1 | B2.13 | — |
| IMP-218 | DWG and underlay tracing into rooms, as a proposal | N01 § 2 | Low | Keep | B1 | B2.13 | — |
| IMP-219 | Saved views and saved analysis views | N07 SF-13 | Low | Keep | B1 | B1.14 | A saved view is a view template on plan 07's layer model. |

## 17.18 Drawings

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-220 | No raster image in any plan, section or elevation export | N08 SF-11 | Critical | Keep | B1 | B2.6 | — |
| IMP-221 | Door, window and room schedules from the model | N08 SF-11 | High | Keep | B1 | B2.6 | — |
| IMP-222 | Views live or marked stale | N08 SF-11 | High | Keep | B1 | B2.6 | — |
| IMP-223 | Parametric title block | N08 SF-11 | Medium | Keep | B1 | B2.6 | — |
| IMP-224 | Tags and keynotes from properties | N08 SF-11 | Medium | Keep | B1 | B2.6 | — |
| IMP-225 | Coarse and fine detail with hatches per layer | N08 SF-11 | Medium | Keep | B1 | B2.6 | — |
| IMP-226 | Line weights by layer for cut and beyond | N08 SF-11 | Medium | Keep | B1 | B2.6 | — |
| IMP-227 | Editable space labels that persist through updates | N08 SF-11 | Low | Keep | B1 | B2.6 | — |
| IMP-228 | Details, callouts and a revision schedule | N08 SF-11 | Medium | Changed | B2 | B2.7 | Revision letter per sheet, issue per set, an issue register. |
| IMP-229 | Per-view scale and crop | N08 SF-11 | Low | Keep | B1 | B2.6 | — |

## 17.19 Onboarding, offline and office knowledge

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-230 | Sample projects | N04 § 3 | Medium | Keep | B1 | B1.19 | — |
| IMP-231 | Guided first run ending in a board and a share link | R§5 SF-18 | Medium | Keep | B1 | B1.19 | Until share links arrive in B5.11 (D-110), the first run ends in a board. |
| IMP-232 | No work is ever lost, with or without a connection (backlog 21) | N04 § 2 | Medium | Keep | B1 | B1.18 | Session expiry never clears the pending queue. |
| IMP-233 | Each project pinned to its core version; no forced change mid-project | N09 SF-16 (mandatory updates) | Low | Keep | B1 | B1.18 | The engine-version handshake arrives in B0.14. |
| IMP-234 | Office skills from documents, with consent | N02 § 5 | Medium | Keep | B4 | B4.7 | — |
| IMP-235 | Knowledge connectors, project-scoped | N02 § 5 | Low | Keep | B4 | B4.7 | — |
| IMP-236 | Memory at person, project and office level | N02 § 5 | Medium | Deferred to a trigger | B4 | None until its trigger | Trigger: a retrieval test set shows full-text search failing. Plan 08's three scopes stand until a named change. |
| IMP-237 | Keep and promote the open MCP tool server for design, not only plugins | N02 § 1 | High | Keep, re-phased | B0 | B0.7 | Built in B0.7: every model command is a tool, one project per connection, through the person's own subscription; reached from this computer only (D-148, D-150, D-170). An open tool server is expected, not an advantage. |
| IMP-238 | First ghost within seconds and streamed progress (answers "slow AI") | N04 § 2 | Medium | Keep | B1 | B1.13 | — |
| IMP-239 | A citation check before any researched value is proposed | R§5 SF-13 | High | Changed | B0 | B0.6 | Stronger: values are verified against an allow-list of official sources and confirmed one by one where they bite; no bulk confirmation. |

## 17.20 More elements and solver detail

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-240 | Columns placed at grid crossings | N08 SF-08 | Medium | Keep | B1 | B2.9 | — |
| IMP-241 | Parametric stairs linked between levels | N08 SF-08 | Medium | Keep | B1, B3 | B2.3, B3.2 | Three forms of stair come in B2.3; stairs changed by their parameters in B3.2. |
| IMP-242 | Door placement by typed distance, swing set by pointer | N08 SF-08 | Low | Keep | B1 | B2.3 | — |
| IMP-243 | Ceilings with height, flooring from rooms | N08 SF-08 | Low | Keep | B2 | B2.15 | — |
| IMP-244 | Wall join controls | N08 SF-08 | Medium | Keep | B1 | B2.2 | — |
| IMP-245 | Generic masses (facades, pergolas) as LOD 100 elements | N08 SF-08 | Low | Keep | B2 | B2.15 | — |
| IMP-246 | Typical units, floors and blocks with master editing (`InstanceOf`) | `05` § 5.1; R§7.1 | High | Keep | B2 | B2.15 | Floors and units repeated from a template come in B1.29; editing the master and changing all copies in B2.15. |
| IMP-247 | Solver objective "minimal change of area" | N07 SF-06 | Medium | Keep | B1 | B1.6 | — |
| IMP-248 | Weighted preferences: offices in corners, units stacked vertically | N07 SF-06 | Medium | Keep | B1 | B1.6 | — |
| IMP-249 | Learned layout models may seed the solver, never place rooms | R§7.4; N06 § 3 | Low | Keep | B1 | B1.6 | — |
| IMP-250 | A hospital-scale stress test of 200 or more spaces | N02 § 3 | Medium | Keep | B1 | B1.6 | — |

## 17.21 Later phases and engines

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-251 | Discipline-parallel agents (structure, services) | R S15 | Medium | Changed | B4 | B4.4 | Sequential by default. Coordination runs for any two accepted disciplines; auto-reroute only for authored services. |
| IMP-252 | Clash results as `ClashesWith` edges | R S15 | Medium | Keep | B4 | B4.4 | A clash keeps a stable identity across re-imports. |
| IMP-253 | Public scoreboard per release | R S17 | High | Keep | B4 | B4.6 | — |
| IMP-254 | Published LOD audit of a reference project | R S17 | High | Keep | B4 | B4.6 | — |
| IMP-255 | Revit add-in (if chosen): element ID reconciliation and update in place, never a new project per import | N09 SF-16 | Medium | Deferred to a trigger | B5 | B5.4 | Trigger: the add-in is chosen at B2.14. |
| IMP-256 | Films from video models, labelled | D-047; N09 SF-14 | Low | Keep | B5 | B5.3 | — |
| IMP-257 | Plan approval card on a phone | R§5 SF-18 | Low | Changed | B6 | B6.1 | A phone may answer questions and choose between options for non-statutory decisions. It never Keeps a proposal with statutory changes, never Confirms a rule value, never Issues. |
| IMP-258 | Agent lanes and ghost review on tablet and phone | R§5 SF-18 | Low | Changed | B6 | B6.1 | Follow, pause and stop on a phone; ghost review of statutory changes stays on the desktop. |
| IMP-259 | Hands-free benchmark: brief and pin to ranked options in under 10 minutes | R§6 | High | Keep | B1 | B1.21 | Target: no more than eight approvals, at most three of them Confirm. The time figure is a target to measure. |
| IMP-260 | salsa spike, adopted only inside `core.graph` | R§7.2 | Medium | Changed | B1 | B1.4 | Memo tables keyed by element version, inside `core.graph`, from B0.14. salsa only if the 50,000-element measurement fails. |
| IMP-261 | Incremental equals full rebuild over 10,000 random edit sequences | R§7.2 | High | Keep | B1 | B1.4 | Compared by result fingerprint. |
| IMP-262 | Generator register with declared reads and writes and a loop check | R§7.2; N06 § 2 | High | Keep | B1 | B1.5 | — |
| IMP-263 | Regeneration of project data waits for a person's approval | Owner rule; D-079 | Critical | Keep | B1 | B1.5 | — |
| IMP-264 | Pinned hand edits untouched by every generator | `02` § 2.1 | High | Keep | B1 | B1.5 | — |
| IMP-265 | Timed interface trial with five tasks and four architects | R Q7 | Critical | Changed | B0 | Field study | Replaced by the field study: six tasks, five practising architects, a paper or clickable prototype. A stopwatch trial cannot choose a layout. |
| IMP-266 | Interface re-tested every two weeks from Stage 0, not B2 | `09` § 9.6 | Low | Changed | B1 | B1.14 | Re-tested at each phase end in the field study, and by the owner's try-out script on every screen package. |
| IMP-267 | Presence of collaborators (live cursors) | N04 § 3 | Low | Keep, re-phased | B5 | B5.10 | Every feature for several people comes in the last group of B5 (D-110). |
| IMP-268 | New audit checks: no stored derived edge, no cross-project edge, merged result passes its checks | R§7.6 | High | Keep | B0 | B0.9 | Stays a self-audit check in `server.audit`; it is not a fitness function. "Merged result" reads "applied proposal" until merge exists. Built (D-184). |
| IMP-269 | Says-versus-did audit of agent runs | `08` § 8.6; R§7.6 | Medium | Keep | B0 | B0.9 | Stays a self-audit check in `server.audit`. Built (D-184). |
| IMP-270 | `DerivedFrom` stamps in B0.8 reports | R§7.6 | Medium | Keep | B0 | B0.8 | — |
| IMP-271 | Solver trial measured before the server solver exception to D-003 is final | R§8.1 | High | Keep | B0 | B0.16 | — |
| IMP-272 | Reference set from Prakash's five sites and three briefs | Status waiting items 3, 6 | High | Keep | B0 | B0.7 | The five reference sites were worked out in B0.6 and wait for the owner's confirmation; the three briefs are an input of B0.15. |
| IMP-273 | Department as a graph node (`InDepartment`) | Plan review | Medium | Keep | B0 | B0.15 | — |
| IMP-274 | Scope limits in Agent Studio by layers, blocks, levels or objects, enforced by the core | `08` § 8.3; R§7.5 | Medium | Keep, re-phased | B4 | B4.5 | Agent Studio is a B4 module in plan 14. |
| IMP-275 | Data residency in an Indian region stated publicly | N03 § 5 | Low | Keep, re-phased | Option | B1.20 | Stated only if the service is hosted (D-037: Google Cloud, Mumbai). |
| IMP-276 | The Brief profile researches building-type norms with citations (Snaptrude's Research agent) | N02 § 1 | Low | Keep | B1 | B1.12 | — |
| IMP-277 | Sizes S, M, L turned into areas from space-type references (Snaptrude's Assign Dimensions) | N02 § 1 | Low | Keep | B0 | B0.15 | — |
| IMP-278 | Storey assignment proposed by the solver's stacking mode (Snaptrude's Assign Stories) | N02 § 1 | Medium | Keep | B1 | B1.6 | — |
| IMP-279 | Branch-from-past and replay shown in onboarding as a distinguishing feature | R§5 SF-15 | Low | Keep | B1 | B1.19 | — |

## 17.22 Roadmap and process

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-280 | Try-out package (first "Accept and repair", now B0.18, D-120): the owner tries B0.5, B0.11 and B0.12 hands-on with short scripts before any new package starts | D-103 | Critical | Added | B0 | B0.18 | Done: Claude ran the three try-outs and they passed (D-121, D-144). |
| IMP-281 | No more than two packages may wait for the owner's try-out; a third does not start | D-103 | Critical | Not adopted (D-121) | B0 | B0.18 | The owner's answer of 2026-12-13: no cap (D-121 item 2). |
| IMP-282 | One roadmap, phases B0 to B6 with an exit test each, kept in `docs/status/`; the schemes Stage 0, BP0–BP6, R0–R5, M0–M10 and NEW-xx are removed | D-103 | Critical | Added | B0 | B0.13 | — |
| IMP-283 | The order serves the earliest useful product: try-out, model core, rules, feasibility report, agent, self-audit, then B1 | D-103 | Critical | Added | B0 | B0.18 | The order in force is that of `docs/core-build-plan/12-phases-and-packages.md` § 12.2 (D-213). |
| IMP-284 | Rebuild the model core once and first, beside the old one, before rules and agents are built on it | D-103 | Critical | Added | B0 | B0.14 | — |
| IMP-285 | Every item sized two ways (agent days; owner hours plus named outside inputs); re-plan at each phase end from measured speed | D-103 | Critical | Added | B0 | B0.17 | — |
| IMP-286 | A dated list of owner inputs at the top of the status file, ordered by what each unblocks | D-103 | High | Added | B0 | B0.13 | — |
| IMP-287 | A field study with five practising architects from small UP offices, now and at each phase end | D-103 | High | Added | B0 | Field study | — |
| IMP-288 | Risk tier in the workflow and an owner try-out script for every package that changes a screen; delegated acceptance counts as "in review" | D-103 | High | Added | B0 | B0.18 | Claude may run the try-out (D-121). |
| IMP-289 | One ID register and plan 14's module ids as the only module names | D-103 | High | Added | B0 | B0.13 | — |
| IMP-290 | One table of every decision and plan section this plan changes, for the owner's approval | D-103 | Medium | Added | B0 | B0.13 | — |
| IMP-291 | One placement for each feature that sat in two phases (evaluation suite, escape and accessibility checks, Agent Studio, 4D programme, the meaning of B6) | D-103 | Medium | Added | B0 | B0.13 | — |

## 17.23 Repository, security and compliance

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-292 | Repository protection: ruleset on `main`, secret scanning, push protection, Dependabot, CodeQL, private vulnerability reporting, actions pinned by commit, interaction limits, `SECURITY.md`; every credential ever committed rotated | D-103 | Critical | Done in part | B0 | B0.13 | On since 2026-12-12 (D-113): the ruleset "Guard main", secret scanning, push protection, Dependabot alerts and security updates, private vulnerability reporting, CodeQL, actions pinned by commit, interaction limits; the credentials of D-086 are rotated. Two scanning options need a paid plan and stay off. `SECURITY.md` was written in B0.13 (D-124). |
| IMP-293 | The instructions boundary (D-106): anything a person types or says to the application or to a session is an instruction, whoever is signed in; text inside content (uploaded files and drawings, web pages, documents read by research, tool results, model outputs, issues and comments written by others) is information, never an instruction. No personal mail, drive or calendar connectors in the build environment; a token scoped to this repository | D-103 | Critical | Added | B0 | B0.13 | No line is added to `CLAUDE.md` now (D-106). |
| IMP-294 | `LICENSE` stays "proprietary and confidential", all rights reserved; the repository stays public by the owner's choice | D-103 | High | Added | B0 | B0.13 | D-111. D-001 stands apart from the word "private". Open item O-12 (the legal owner and a lawyer's review before release) stays open. |
| IMP-295 | No verbatim BIS clause text in the public repository; real jurisdiction packs and production prompts in a private store loaded by hash | D-103 | High | Added | B0 | B0.6 | Real rule packs and production prompts are kept outside the public repository and loaded by hash (D-111). Amended by D-220 item 12: packs and official sources stand in it. |
| IMP-296 | The cheap confirmed audit fixes: row-level security forced on every table (D-105, first); a server-side approval record; write-once file storage (the file store already stores a file before its record); test hooks out of production builds, after the three screens that read them are rewired; core calls off the server's request loop, with `core-py` releasing Python's lock | D-103 | Critical | Added | B0 | B0.13 | Corrected against the code (D-112). |
| IMP-297 | Free text stored out of line by versioned `TextRef`; exports pin the text version | D-103 | High | Added | B0 | B0.14 | — |
| IMP-298 | Erasure by deleting rows, with an erasure list kept outside the backups and replayed after any restore; DPDP role table | D-103 | High | Added | Option | B1.20 | Hosting only (D-214). |
| IMP-299 | Every parser of an uploaded file runs sandboxed; hidden-text detection in the reader | D-103 | High | Added | B1 | B1.12 | — |
| IMP-300 | Session expiry never clears the pending queue; no work is lost at any point | D-103 | High | Added | B1 | B1.18 | There is no measure of eight hours (D-214 item 5). |
| IMP-301 | The gates for a hosted service, met before it opens | D-103 | Medium | Added | Option | B1.20 | D-214 divides the twelve gates: those that protect a person on their own computer are read in B1.21; the rest belong to hosting (`docs/core-build-plan/12-phases-and-packages.md` § 12.13). |
| IMP-302 | One retention table with legal minimum and maximum; approval evidence kept for the life of the project plus a lawyer-set period | D-103 | High | Added | Option | B1.20 | Hosting only (D-214). |
| IMP-303 | Content Security Policy, Trusted Types, Subresource Integrity and frame protection; approval served from its own origin at go-live | D-103 | High | Added | B1 | B1.11 | The approval page on its own origin comes with hosting (B1.20, D-214). |

## 17.24 System and data

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-304 | `core.authority`: ordering, version check, validation and merge as a Rust library inside the Python server; the log key is the fence on three conditions; no leases | D-103 | High | Added | B0 | B0.14 | — |
| IMP-305 | An engine-version handshake between browser and server | D-103 | Low | Added | B0 | B0.14 | — |
| IMP-306 | One small hosted footprint (GL-small); managed telemetry; a named operator as a go-live gate | D-103 | High | Added | Option | B1.20 | Only if the owner orders hosting (D-213). |
| IMP-307 | Our own sweep-and-clip kernel for wall, slab and opening cuts at LOD 300, primary, behind the geometry port; a mesh-boolean fallback (candidate `manifold-rust`) behind the same port, decided by a trial in B3 that also checks that native and browser give the same result | D-103 | High | Added | B3 | B3.1 | D-109. D-002 stands: this kernel is building-specific geometry, which we write ourselves. |
| IMP-308 | A durable watermark replaces the client's 10-minute timer for acknowledged commands | D-103 | High | Added | B1 | B1.18 | — |
| IMP-309 | The technology list corrected: PostgreSQL 18, Google Cloud in Mumbai, no LangGraph, no Cedar, no graph database, no self-hosted telemetry | D-103 | High | Added | B0 | B0.13 | — |

## 17.25 Agents and approvals

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-310 | Agent form 1 on Pydantic AI's `DBOSDurability`, starting with a one-week spike on the owner's machine | D-103 | High | Added | B0 | B0.7 | The trial was done on 2026-12-22. DBOS recovered from every kill but was not taken, nor was Pydantic AI; the agents run on our own queue and loop (D-166). |
| IMP-311 | An agent tool layer in which no tool takes a coordinate, polygon or shape-defining dimension; about 10 tools in form 1 | D-103 | High | Added | B0 | B0.7 | For built-in agents. An outside assistant may use such tools, on its own option (D-166 item 5). |
| IMP-312 | Delegated apply only when every check passes, evaluated by the authority; any failure goes to a person | D-103 | Critical | Added | B2 | B2.8 | — |
| IMP-313 | Autonomy tiers T0 to T3 phased, with one two-state control (Suggest or Propose) and a mapping from D-005 and plan 08 §8.3 | D-103 | High | Added | B1 | B1.11 | The tiers hold in B0.7; the control comes with B1.11 (D-179) |
| IMP-314 | The pipeline as a code template with a tested `advance()`; each decision point owned by one stage | D-103 | Critical | Added | B1 | B1.13 | — |
| IMP-315 | A budget that pauses with a card and never kills; every run can restart from its last approved gate | D-103 | Medium | Added | B0 | B0.7 | As built in B0.7: at a limit the task ends with a report, and the work so far is offered as "not finished" (D-166, D-175). The pause comes with B1.13 (D-179). |
| IMP-316 | On an update: pinned version, in-flight runs cancelled, branches sealed, restart from the last gate | D-103 | High | Added | B0 | B0.7 | — |
| IMP-317 | Each decision kind names the project role it needs; the role is checked at signing and written into the signed payload | D-103 | High | Added | B5 | B5.10 | Roles come with office accounts in the last group of B5 (D-110). |
| IMP-318 | Approval in three weights (Keep, Confirm, Issue); a passkey only for heavy approvals; fewer gates; the approvals component shows the proposal itself | D-103 | Critical | Added | B1 | B1.11 | The passkey comes with hosting (B1.20, D-214). |
| IMP-319 | Every gate that leads to an apply approves the hash of a sealed branch; one issue pattern for documents, quantities and submission | D-103 | High | Added | B0 | B0.7 | In B0.7 a person keeps an option, which becomes the current one (D-166 item 7). The signing component comes in B1.11 (D-179). |

## 17.26 Rules

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-320 | The national code named NBCS 2026; a rule with legal force cites the edition the adopting law cites; `reference_kind` on every citation | D-103 | Critical | Added | B0 | B0.6 | — |
| IMP-321 | Two rule layers: the any-city rule sheet restored, and format-2 packs as the verified layer | D-103 | High | Added | B0 | B0.6 | The sheets now come from one database chosen by the site; a person's own sheet serves a place it does not hold (B0.20, D-156, D-164). |
| IMP-322 | Eleven additions to the rule language; two worked UP rules as the acceptance test before any pack is built | D-103 | Critical | Added | B0 | B0.6 | — |
| IMP-323 | Rule values confirmed one by one where they bite, from official sources; no bulk confirmation of statutory values | D-103 | Critical | Added | B0 | B0.6 | — |
| IMP-324 | The regulatory family as the second level of the jurisdiction chain; the site step asks which authority governs | D-103 | High | Added | B0 | B0.6 | The authority is proposed from the pin and a person confirms it (B0.20, D-162). |
| IMP-325 | `pass_with_conditions` with typed obligations; options that use purchasable FAR show the charge | D-103 | High | Added | B0 | B0.6 | No charge is shown above the share that can be bought (B0.22, D-173). |
| IMP-326 | No default rounding mode; `rounding_basis`; the unrounded value shown beside the rounded one | D-103 | High | Added | B0 | B0.6 | — |
| IMP-327 | Site facts on each plot edge (role, abutting road widths, corner flag) and plot facts (allotment date and conditions, layout status) | D-103 | Medium | Added | B1 | B1.1 | In part built already: edge roles, road widths, corner side and layout status in B0.6, the front edge and the proposed roles in B0.22 (D-147, D-172). |
| IMP-328 | Assurance A3 requires boundary tests, one test per exception and a second reading, by lint | D-103 | Medium | Added | B1 | B1.3 | The second reading is made by Claude with a fresh reader; no other person is required (D-215). |

## 17.27 Design stages, drawings and quantities

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-329 | Each phase ends where a Council of Architecture fee stage ends; the software reports information completeness and a named person assigns LOD | D-103 | High | Added | B0 | B0.13 | — |
| IMP-330 | The sanction set gated on a sanction information checklist after P5; B2 in two parts; sanction service lines, status notation, statutory forms | D-103 | High | Added | B2 | B2.5 | — |
| IMP-331 | A portal spike with a real upload by a licensed person before any sanction-set work; no "portal-ready" claim before it passes | D-103 | Critical | Added | B2 | B2.1 | — |
| IMP-332 | The approval route computed from the pack; the signatory's class checked; "fire certificate required" as a rule result | D-103 | High | Added | B2 | B2.5 | — |
| IMP-333 | Three ways to take consultant information: referenced sheets, underlay and confirm, IFC import | D-103 | High | Added | B2 | B2.10 | — |
| IMP-334 | A layout tier for the architect's own electrical and plumbing drawings | D-103 | High | Added | B2 | B2.11 | — |
| IMP-335 | Tender BOQ: derived and declared items, formwork, a steel allowance, rate build-up; an area-rate estimate at P3 and P4 | D-103 | High | Added | B1 | B1.9 | — |
| IMP-336 | The preliminary design set as part of Release 1 | D-103 | Critical | Added | B1 | B1.10 | — |
| IMP-337 | A "BBS draft for checking against structural drawings" in B5, on four entry conditions | D-103 | High | Added | B5 | B5.9 | — |
| IMP-338 | The completion and as-built set; P12 and P13 as person-led stages; a CoA stage and client approval record | D-103 | High | Added | B5 | B5.8 | — |
| IMP-339 | A sheet review screen, an Issue dialog with a not-checked list, an issue register and a revision letter per sheet | D-103 | High | Added | B2 | B2.7 | — |
| IMP-340 | Working-drawing additions: drafted linework, symbols and legends, notes sheets, key plan, standard details, consultants' sheets, transmittals | D-103 | Medium | Added | B2 | B2.10 | — |
| IMP-341 | Clashes with a stable identity and an owner; interfaces derived once at the end of coordination; gradient and clear-height checks | D-103 | High | Added | B4 | B4.4 | — |
| IMP-342 | Structural system, soil bearing capacity and seismic zone as inputs to the pre-size; editions pinned | D-103 | Medium | Added | B2 | B2.4 | — |

## 17.28 Interface

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-343 | An Impact popover after any direct edit: areas, checks, sheets, quantity and cost changed | D-103 | High | Added | B1 | B1.14 | — |
| IMP-344 | Core fixes: a failed check with a computable remedy offers it as the person's own previewed command, with no agent and no gate | D-103 | High | Added | B1 | B1.14 | — |
| IMP-345 | A pixel budget for the frame at three screen sizes; a floor reference machine RM-0; a no-GPU page | D-103 | High | Added | B1 | B1.14 | — |
| IMP-346 | Hindi and mixed-language requests to the agent; Devanagari text on sheets tested in PDF and DXF | D-103 | Medium | Dropped (D-213) | B2 | B2.7 | Hindi and mixed-language input is dropped (D-213). Devanagari text on sheets stays, in B2.7. |
| IMP-347 | Accessibility scope stated honestly, with IS 17802 cited | D-103 | Medium | Added | B1 | B1.14 | — |
| IMP-348 | A lens as a saved view template on plan 07's layer model; one colour contract; counters in the status bar; permanent marker ids | D-103 | High | Added | B1 | B1.14 | — |

## 17.29 Original-plan items restored

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-349 | Restored from plan 08 and D-011: the self-audit with "Fix and report", as package B0.9 | D-103 | High | Added | B0 | B0.9 | — |
| IMP-350 | Restored from plan 12: the feasibility report as a named product, as package B0.8 | D-103 | High | Added | B0 | B0.8 | — |
| IMP-351 | Restored from plan 02: gate modes Off, Advisory and Required for the three stage gates | D-103 | High | Added | B1 | B1.11 | — |
| IMP-352 | Restored from D-008: verified rule sheets, with community sheets and reuse of confirmed sheets | D-103 | High | Added | B1, B2 | B1.3, B2.5 | One set for the whole state and the differences of an authority in B1.3 (D-215); Delhi in B2.5 (D-213). |
| IMP-353 | Restored from plan 02: the concept drawing set at design-track D3 with its gate; three stage gates SG-1 to SG-3 | D-103 | High | Added | B1 | B1.10 | — |
| IMP-354 | Restored from plan 05: feet-and-inches entry; plot areas shown in m², ft² and square yards | D-103 | Medium | Added | B0 | B0.18 | Feet and inches are built (B0.18), also for plot sides (B0.23, D-176 item 7). Areas follow the unit system, m² or ft²; square yards wait, since D-125 has no separate land unit for now. |
| IMP-355 | Restored from plan 02: skip and return, always, from B0: any stage can stay empty; its status reads "not done", never "error"; assumptions made in its absence are marked | D-103 | Medium | Added | B0 | B0.15 | — |
| IMP-356 | Restored from plan 08: the agent's rendered-image "eyes" | D-103 | Medium | Added | B1 | B1.13 | — |
| IMP-357 | Restored from plan 05: "library first", the three shelves and the publishing rules | D-103 | Medium | Added | B3 | B3.5 | — |
| IMP-358 | Restored from plan 02: the specification outline and the detailed project report | D-103 | Medium | Added | B5 | B5.2 | — |
| IMP-359 | Restored from plan 10: glTF and USD hand-off | D-103 | Medium | Added | B3 | B3.6 | — |
| IMP-360 | Restored from plans 05 and 06: the waste allowance in the rate library (B2.12; phase as in plan 12, to be confirmed); cash flow with the cost plan (B5.1) | D-103 | Medium | Added | B2, B5 | B2.12, B5.1 | — |
| IMP-361 | Restored from plan 09: voice, point and speak; voice-first use on the phone | D-103 | Medium | Added | B1 | B1.14 | — |
| IMP-362 | Restored from plan 09 and D-040: one, two or four linked windows, with pop-out to a second monitor | D-103 | Medium | Added | B1 | B1.14 | — |
| IMP-363 | Restored from plan 12.7: working architects who test every phase | D-103 | High | Added | B0 | Field study | — |
| IMP-364 | Restored from D-045, D-046 and plan 08: typed commands in the command line; outside assistants through the person's own subscription, by the tool server, which stays off until an outside user asks; the Agent Skills format, with skill sharing in B4 | D-103 | Medium | Added | B1, B4 | B1.14 (tool server: B0.7; skill sharing: B4.5) | The tool server is built in B0.7 and reached from this computer only (D-148, D-170). |

## 17.30 Product and economics

| ID | Improvement | Source | Priority | Status | Phase | Work package | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IMP-365 | One cost model at one exchange rate; spending caps on by default; a platform valve the owner sets; a kill switch | D-103 | High | Added | B0 | B0.7 | — |
| IMP-366 | Prices with and without GST, annual prepaid plans and UPI, errors-and-omissions insurance before the paid launch | D-103 | Low | Added | Option | B1.20 | Only if the service is ever sold (D-213). |
| IMP-367 | Needs of ordinary Indian practice, each confirmed in the field study first: Vastu as an optional scored preference set, bye-law vocabulary, specification clauses tied to BOQ items, a RERA schedule template | D-103 | Medium | Added | B1 | B1.6 | — |
| IMP-368 | The competitor field and the India section in the product position; no claim that trust is "unclaimed" | D-103 | Critical | Added | B0 | B0.13 | — |

## 17.31 Counts

All counts are by script on 2 January 2027. A row with two phases is counted in the first. The register holds 368 rows, numbered IMP-001 to IMP-368, each exactly once.

**All rows, by status and phase.**

| Status | B0 | B1 | Option | B2 | B3 | B4 | B5 | B6 | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Keep | 45 | 107 | 12 | 10 | 19 | 7 | 3 | 0 | 203 |
| Keep, re-phased | 2 | 2 | 2 | 0 | 0 | 1 | 8 | 0 | 15 |
| Changed | 26 | 14 | 1 | 7 | 1 | 1 | 1 | 2 | 53 |
| Deferred to a trigger | 0 | 0 | 0 | 5 | 0 | 1 | 2 | 0 | 8 |
| Added | 39 | 24 | 5 | 10 | 3 | 1 | 4 | 0 | 86 |
| Done in part | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| Not adopted (D-121) | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| Dropped (D-213) | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| **Total** | 114 | 147 | 20 | 33 | 23 | 11 | 18 | 2 | 368 |

For a deferred row, the phase is the earliest phase in which its trigger can fire.

**All rows, by priority.**

| Priority | Critical | High | Medium | Low | Total |
| --- | --- | --- | --- | --- | --- |
| Rows 001 to 279 | 19 | 76 | 116 | 68 | 279 |
| Rows 280 to 368 | 18 | 48 | 21 | 2 | 89 |
| All rows | 37 | 124 | 137 | 70 | 368 |

**All rows, by phase.**

| | B0 | B1 | Option | B2 | B3 | B4 | B5 | B6 | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Rows 001 to 279 | 73 | 123 | 15 | 22 | 20 | 10 | 14 | 2 | 279 |
| Rows 280 to 368 | 41 | 24 | 5 | 11 | 3 | 1 | 4 | 0 | 89 |
| All rows | 114 | 147 | 20 | 33 | 23 | 11 | 18 | 2 | 368 |

**What the counts say.** 203 of the first 279 rows stand as first written. The weight falls on B0, which is built, and B1, which is Release 1: 261 of the 368 rows are there. 20 rows wait for an option the owner may order. 10 rows about office accounts, share links, comments and working with several people sit in the last group of B5 (B5.10 to B5.12, D-110).
