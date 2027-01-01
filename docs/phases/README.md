---
id: PHASES
title: "The seven build phases at a glance"
type: index
status: approved
owner: Prakash
updated: 2027-01-02
summary: "What each phase delivers, its packages, estimate and exit test, and how a phase is started and closed. The one roadmap is docs/core-build-plan/12-phases-and-packages.md."
read_when: "Starting or closing a phase, or checking where a capability belongs."
---
# The seven build phases

The one roadmap is `docs/core-build-plan/12-phases-and-packages.md`. These briefs repeat it phase by phase; where a brief and the plan differ, the plan is right and the brief is corrected.

| Phase | Name | Complete job at the end | Packages | Plan 12's estimate | Brief | Detailed specifications |
| --- | --- | --- | --- | --- | --- | --- |
| B0 | Foundations and first working slice | Plot, the governing bye-laws of Uttar Pradesh, envelope, programme, room planning, feasibility report, a team of agents, self-audit | 29, built | 2.5 to 3.5 months | `B0.md` | `docs/specs/B0/` |
| B1 | Release 1: the design application | On the person's own computer: a building designed from plot to dimensioned plans, 3D and a preliminary design set (CoA 1 to 3, and the plans of 4) | 31 | 4.5 to 6 months, for the old B1 | `B1.md` | All, in `docs/specs/B1/` |
| B2 | Release 2: sanction set and working drawings | First a sanction set up to 15 m and four storeys (CoA 4). Then working drawings and a tender BOQ for a small building (CoA 5 in part) | 10 | 5 to 7 months, for the old B2 | `B2.md` | When B2 begins |
| B3 | 3D BIM, full element library and render studio | Full tender set for a consultant-led building; IFC; renders; sanction set for taller and special buildings (CoA 5 complete) | 8 | 6.5 to 7.5 months | `B3.md` | When B3 begins |
| B4 | Structure, review and coordination | A coordinated model, by one person with consultants' files; derived penetrations and sleeves | 8 | 4 to 5.5 months | `B4.md` | When B4 begins |
| B5 | Delivery, estimation, studio rendering, building services, then working together | A tender-ready package with cost and time, services, the completion set, the BBS draft; then office accounts, share links and comments by others (D-110) | 13 | 4.5 to 6.5 months, then continuing | `B5.md` | When B5 begins |
| B6 | Mobile application | Voice-directed runs and review on a phone or tablet | 3 | 2 to 3 months | `B6.md` | When B6 begins |

In all 103 packages, 74 still to build (2 January 2027). Two more are optional and in no order: B1.17 boards and B1.20 hosting (D-213). Five packages with a number of B2 belong to Release 1: B2.2, B2.3, B2.6, B2.9 and B2.13. A number is a name, not a place in the order. The packages of B2 to B6 are a provisional list.

Plan 12's estimates were made before any pace was measured. Agents build far faster than they assumed (`docs/core-build-plan/12-phases-and-packages.md` § 12.11). No date is promised; the plan is made again at the end of each phase from measured speed (D-039). A phase ends at its exit test, not at a date.

## When a phase gets its specifications

Release 1 is specified whole, before its first package is built, in `docs/specs/B1/` (D-213). Each later phase has a brief now: its goal, what each package delivers by hand, by assistant and by agent, what it needs, what is uncertain, and its exit test. Its detailed specifications are written when it begins, against the code of that day, with the skill `/phase-plan <phase>`. A specification written long before would describe code that does not exist. The brief fixes what must be covered, so nothing is dropped.

## Starting a phase

1. The phase before has passed its phase gate (rule 14 of § 12.2, D-219), recorded in its status file: every package is done, or waits only for a check that needs a hosted server or a key; the exit test has passed; no serious fault is open.
2. Dates and sizes are re-planned from the measured speed of the phase before (D-039).
3. Run `/phase-plan <phase>`. It reads the brief, the plan sections the brief lists, the previous phase's backlog and the current code, and writes one specification per work package from the template, with status `draft`. Each package that changes a screen gets a try-out script (D-107).
4. The owner reads the specifications, in plain language, and approves them. Their status becomes `ready`.
5. The status file `docs/status/<phase>.md` is created from the template, with the dated owner-input list at the top.
6. Work begins with `/wp-start <first id>`.

## Closing a phase

1. Every work package is `done`: it is reviewed, and its checks and its try-out have passed (D-219). A note "owner's review later" holds nothing back.
2. Claude runs the exit test in the brief, step by step, with a fresh reader for the calculations; the owner may look at any time. Each step is recorded in the status file with its evidence.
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
