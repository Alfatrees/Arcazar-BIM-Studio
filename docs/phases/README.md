---
id: PHASES
title: "The seven build phases at a glance"
type: index
status: approved
owner: Prakash
updated: 2026-12-23
summary: "What each phase delivers, its packages, estimate and exit test, and how a phase is started and closed. The one roadmap is docs/core-build-plan/12-phases-and-packages.md."
read_when: "Starting or closing a phase, or checking where a capability belongs."
---
# The seven build phases

The one roadmap is `docs/core-build-plan/12-phases-and-packages.md`. These briefs repeat it phase by phase; where a brief and the plan differ, the plan is right and the brief is corrected.

| Phase | Name | Complete job at the end | Packages | Plan 12's estimate | Brief | Detailed specifications |
| --- | --- | --- | --- | --- | --- | --- |
| B0 | Foundations and first working slice | An internal proof on this computer: plot, the governing bye-laws of Uttar Pradesh, envelope, programme, room planning, feasibility report, a team of agents, self-audit | 23 (18 built) | 2.5 to 3.5 months | `B0.md` | Written in `docs/specs/B0/`, except B0.15 to B0.17, as their turn comes |
| B1 | Site and concept studio | The first paid product: feasibility report and preliminary design set (CoA 1 to 3) | 19 | 4.5 to 6 months | `B1.md` | Written at the start of B1 |
| B2 | Plans, drawings and quantities | B2a: a sanction set up to 15 m and four storeys (CoA 4). B2b: working drawings and a tender BOQ for a small building (CoA 5 in part) | 14 | 5 to 7 months | `B2.md` | Written at the start of B2 |
| B3 | 3D BIM, full element library and render studio | Full tender set for a consultant-led building; IFC; renders; sanction set for taller and special buildings (CoA 5 complete) | 8 | 6.5 to 7.5 months | `B3.md` | Written at the start of B3 |
| B4 | Structure, review and coordination | A coordinated model, by one person with consultants' files; derived penetrations and sleeves | 8 | 4 to 5.5 months | `B4.md` | Written at the start of B4 |
| B5 | Delivery, estimation, studio rendering, building services, then working together | A tender-ready package with cost and time, services, the completion set, the BBS draft; then office accounts, share links and comments by others (D-110) | 13 | 4.5 to 6.5 months, then continuing | `B5.md` | Written at the start of B5 |
| B6 | Mobile application | Voice-directed runs and review on a phone or tablet | 3 | 2 to 3 months | `B6.md` | Written at the start of B6 |

In all 88 packages, 70 still to build (23 December 2026). The packages of B1 to B6 are a provisional list. After B0 they are built in stages, some of B2 before the end of B1 (D-150; plan § 12.2).

Plan 12's estimates were made before any pace was measured: the web application, B0 to B5, about 27 to 36 months at 15 to 20 hours of the owner's time a week. Agents build far faster than that assumed; the calendar is now set by the owner's try-outs, his inputs and outside people (`docs/core-build-plan/12-phases-and-packages.md` § 12.11). Dates are re-planned at the end of each phase from measured speed (D-039). A phase ends at its exit test, not at a date.

## Why only B0 has detailed specifications now

A specification written two years before it is built describes a codebase that does not exist yet, and it would be wrong by the time it is used. So each later phase has a brief now: its goal, its work packages in outline, what the owner must supply and its exit test. Its detailed specifications are written at the start of the phase, against the code as it then stands, with the skill `/phase-plan <phase>`. The outline in the brief fixes what must be covered, so nothing is dropped.

## Starting a phase

1. The previous phase's exit test has passed and is recorded in its status file.
2. Dates and sizes are re-planned from the measured speed of the phase before (D-039).
3. Run `/phase-plan <phase>`. It reads the brief, the plan sections the brief lists, the previous phase's backlog and the current code, and writes one specification per work package from the template, with status `draft`. Each package that changes a screen gets a try-out script (D-107).
4. The owner reads the specifications, in plain language, and approves them. Their status becomes `ready`.
5. The status file `docs/status/<phase>.md` is created from the template, with the dated owner-input list at the top.
6. Work begins with `/wp-start <first id>`.

## Closing a phase

1. Every work package is `done`: its checks pass and the owner has tried it hands-on, or waived the try-out in writing (D-107).
2. The exit test in the brief is run with the owner, step by step, on this computer until go-live (D-061), and each step is recorded in the status file with its evidence.
3. The agent evaluation suite is run and its scores recorded.
4. The backlog is reviewed: each item is fixed now, moved to a later phase's brief, or dropped.
5. The repository is tagged `phase-<id>-exit`.
6. The next phase's brief is updated with what was learned.

## Rules that hold in every phase

- One work package per session; one branch and one pull request per module (D-066).
- The seven steps and the six gates in `docs/process/`.
- Fixes to anything already built come before new parts (D-104).
- Every table holding account or project data has forced row-level security (D-105).
- One person per account until B5.10 (D-006, D-110). The leak suite runs with two separate accounts in every phase.
- The reference projects in `tests/reference-projects/` are run at every phase exit.
- A phase delivers something usable. If a phase is running long, its scope is not cut silently: the owner decides what moves.
