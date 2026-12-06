---
id: PHASES
title: "The seven build phases at a glance"
type: index
status: approved
owner: Prakash
updated: 2026-12-06
summary: "What each phase delivers, its estimate and exit test, and how a phase is started and closed."
read_when: "Starting or closing a phase, or checking where a capability belongs."
---
# The seven build phases

| Phase | Name | You get | Estimate | Brief | Detailed specifications |
| --- | --- | --- | --- | --- | --- |
| B0 | Foundations and first working slice | A slice you can test: site on a map, plot, rule sheet, envelope, boxes with live figures, 3D massing, feasibility report, self-audit | 2.5 to 3.5 months | `B0.md` | Written: `docs/specs/B0/` |
| B1 | Site and concept studio | The first paid product | 4.5 to 6 months | `B1.md` | Written at the start of B1 |
| B2 | Plans, drawings and quantities | Free plan editing, a concept drawing set, a first bill of quantities | 5 to 7 months | `B2.md` | Written at the start of B2 |
| B3 | 3D BIM, full element library and render studio | A measured, render-ready BIM model from approved plans | 6.5 to 7.5 months | `B3.md` | Written at the start of B3 |
| B4 | Disciplines, review and collaboration | Consultants working and reviewing in their own layers | 5 to 7 months | `B4.md` | Written at the start of B4 |
| B5 | Delivery, estimation and studio rendering | A package ready to issue, with cost, time and final images | 3 to 5 months | `B5.md` | Written at the start of B5 |
| B6 | Mobile application | Voice-directed runs and review on a phone or tablet | 2 to 3 months | `B6.md` | Written at the start of B6 |

The web application, B0 to B5, is about 27 to 36 months at 15 to 20 hours of the owner's time a week. Plan on 35. These are estimates. A phase ends at its exit test, not at a date.

## Why only B0 has detailed specifications now

A specification written two years before it is built describes a codebase that does not exist yet, and it would be wrong by the time it is used. So each later phase has a brief now: its goal, its work packages in outline, what the owner must supply and its exit test. Its detailed specifications are written at the start of the phase, against the code as it then stands, with the skill `/phase-plan <phase>`. The outline in the brief fixes what must be covered, so nothing is dropped.

## Starting a phase

1. The previous phase's exit test has passed and is recorded in its status file.
2. Run `/phase-plan <phase>`. It reads the brief, the plan sections the brief lists, the previous phase's backlog and the current code, and writes one specification per work package from the template, with status `draft`.
3. The owner reads the specifications, in plain language, and approves them. Their status becomes `ready`.
4. The status file `docs/status/<phase>.md` is created from the template.
5. Work begins with `/wp-start <first id>`.

## Closing a phase

1. Every work package is `done`.
2. The exit test in the brief is run with the owner, step by step, and each step is recorded in the status file with its evidence.
3. The agent evaluation suite is run and its scores recorded.
4. The backlog is reviewed: each item is fixed now, moved to a later phase's brief, or dropped.
5. The repository is tagged `phase-<id>-exit`.
6. The next phase's brief is updated with what was learned.

## Rules that hold in every phase

- One work package per session and per branch.
- The seven steps and the six gates in `docs/process/`.
- The reference projects in `tests/reference-projects/` are run at every phase exit.
- A phase delivers something usable. If a phase is running long, its scope is not cut silently: the owner decides what moves.
