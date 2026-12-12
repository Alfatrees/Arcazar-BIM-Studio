---
id: FABLE-INTEGRATION
title: "Step-by-step plan: folding the Fable 5.2 plan into our own plan"
type: plan
status: living
owner: Prakash
updated: 2026-12-12
summary: "The steps, checks and progress of merging the Fable 5.2 plan into docs/plan; removed with this folder at step 6, its record kept in D-103"
editable_by_agent: true
---
# Folding the Fable 5.2 plan into our own plan

**Goal.** One plan, inside this repository, that every session follows without looking anywhere else. It contains everything in the Fable 5.2 documents, including every diagram and graph at the same level of detail. It carries the corrections found on 2026-12-12 and Prakash's answers of the same day, and it matches what is already built. After this, `docs/proposals/` is removed.

**Branch:** `plan/adopt-fable-5.2`. One pull request, merged with `just merge`. No code changes in it.

**Approved by Prakash, 2026-12-12:** adopt the plan with the corrections; B0.13 and B0.14 before B0.6; the instructions rule as he worded it; B0.5, B0.11 and B0.12 in review with only the hands-on try-out pending; Delhi and the outside-assistant connection out of B0; our own geometry kernel after a trial; office accounts and share links at the very end; the licence stays "proprietary and confidential"; the remaining defaults left to Claude.

## Where each part goes

| Source (in `docs/proposals/fable-5.2/`) | Destination | How |
| --- | --- | --- |
| Blueprint, sections 1 to 24 (architecture, 24 diagrams, ADR-001 to ADR-066) | `docs/plan/15-architecture.md` (new) | Moved whole; review notes removed; decisions applied |
| Blueprint, section 0 (summary) | `docs/plan/01-product-and-decisions.md` | The parts not already in 01 |
| Blueprint, section 25 (roadmap) and analysis, section 8 | `docs/plan/12-build-plan.md` and `docs/phases/B0.md` to `B6.md` | Rewritten as the one roadmap |
| Blueprint, section 26 and analysis, sections 2.3 and 11 (owner items, unverified points) | `docs/plan/12-build-plan.md` § 12.7 (owner items FO-1 to FO-21) and `docs/plan/13-sources.md` (unverified points) | Moved |
| Agent workflow graphs (WG-00 to WG-17, every node, edge, gate and diagram) | `docs/plan/16-agent-workflow-graphs.md` (new) | Moved whole; review notes removed |
| Analysis, section 3 (plan file by plan file) and sections 4 to 7 | `docs/plan/` files 01 to 11, 13 and 14 | Each file revised in place |
| Analysis, section 9 (improvements IMP-001 to IMP-368) | `docs/plan/17-improvement-register.md` (new) | Moved, with each row's phase and package |
| Analysis, section 10 (risks; what not to copy) | `docs/plan/12-build-plan.md` § 12.6 and `docs/plan/18-market-and-competition.md` | Moved |
| Snaptrude versus Arcazar analysis | `docs/plan/18-market-and-competition.md` (new) | Moved; review notes removed |
| Decisions DT-01 to DT-16 and the analysis's table 2.2 | `docs/decisions/decision-log.md`, D-103 onward | Recorded as decisions |
| Hand-off, review report, findings registers, "changed from the Opus edition" notes | Not carried over | Kept in git history only |

## The steps

Each step ends with a check. A step is ticked only when its check has passed in this session.

| # | Step | Check that proves it | State |
| --- | --- | --- | --- |
| 0 | Branch created; repository protections on; source copied in (pull request 59) | `gh api` readouts; pull request 59 merged | done |
| 1 | **Decisions recorded**: D-103 onward in the decision log, one per approved change, each naming what it supersedes | Pack check 0 errors; every row of the analysis's table 2.2 traced to a decision | |
| 2 | **Big documents moved** (in parallel): `15-architecture.md`, `16-agent-workflow-graphs.md`, `17-improvement-register.md`, `18-market-and-competition.md` | Counted by script: 24 diagrams and 66 ADRs in 15; 18 graphs with their node, edge and gate counts unchanged in 16; 368 improvement rows in 17; no "Opus", "Fable" or finding number (F-001 to F-186) left; no path outside the repository | |
| 3 | **Plan files 01 to 11, 13 and 14 revised** to the adopted plan and the decisions | Each change traced to a decision or a section of 15; `updated` set; pack check | |
| 4 | **The one roadmap**: `12-build-plan.md`, `docs/phases/B0.md` to `B6.md` and `README.md` rewritten | Every package in the phase briefs appears once; every improvement row and every old roadmap item has a destination; office accounts and share links at the end (D-110) | |
| 5 | **Pointers fixed**: `docs/00-START-HERE.md`, `CLAUDE.md` table, skills and specifications that cite plan sections | Pack check (all plan references resolve); search finds no reference to `docs/proposals` or the analysis folder | |
| 6 | **`docs/proposals/` removed** | The folder is gone; pack check | |
| 7 | **Independent review** by fresh reviewers: (a) the plan agrees with itself; (b) every claim about built code matches the code; (c) the plan agrees with the decision log | Findings listed; each fixed or decided on the owner's behalf with a decision record | |
| 8 | **Second review** of the fixes, and the repository checks | `just pack-check`, `just fmt-check`, `just forbidden`, `just secrets`, `just modules`, `just next-package` | |
| 9 | **Next steps set up**: `docs/status/B0.md` rewritten (fixes to built work first, starting with forced database isolation); B0.5, B0.11, B0.12 in review with only the try-out pending; specifications B0.13 and B0.14 written; B0.6 to B0.9 marked for revision at their start | Pack check; `just next-package` answers B0.13 | |
| 10 | **Pull request**, pipeline green, merged with `just merge`; plain report to Prakash | Merge output; main green | |

## Rules for every step

- Nothing is lost: every table, diagram, graph, number and decision record of the source has a destination, or is listed as deliberately dropped (review apparatus only).
- Where the Fable text and the code disagree, the code is the fact; the plan is corrected to it.
- Where the Fable text and a decision of Prakash disagree, his decision wins.
- Where two documents disagree and no decision covers it, Claude decides, records the decision with its reason, and lists it in the report.
- `docs/plan/` is written only in this branch, with Prakash's approval of 2026-12-12.
