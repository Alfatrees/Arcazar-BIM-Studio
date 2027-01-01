---
id: README
title: "Arcazar BIM Studio: project folder"
type: index
status: living
owner: Prakash
updated: 2027-01-02
summary: "What is in this folder and how to start building with Claude Code."
---
# Arcazar BIM Studio

This folder holds Arcazar BIM Studio, a desktop application for architects, and the development pack it is built from with Claude Code, one work package at a time. Phase B0 is built. The work now is **Release 1** (phase B1): the design application, installed on the architect's own computer (D-213).

## What is here

| Item | What it is |
| --- | --- |
| `Arcazar BIM Studio - Core Development Plan.html` | A picture of the plan as it was in December 2026. It is not updated (D-131); the plan in force is `docs/core-build-plan/`. |
| `CLAUDE.md` | The short rules Claude Code loads at the start of every session. |
| `docs/00-START-HERE.md` | The map of every document, and the reading order. |
| `docs/core-build-plan/` | The plan in force, one file per section. Start with `docs/core-build-plan/00-core-build-plan.md`. |
| `docs/process/` | How the work is done: workflow, quality gates, engineering rules, session protocol, templates. |
| `docs/phases/` | One brief per build phase, B0 to B6, with its work packages and exit test. |
| `docs/specs/B1/` | The specifications of Release 1. Those of phase B0 are in `docs/specs/B0/`. Later phases get theirs when they begin. |
| `docs/status/` | What is done, what is in progress, what is next. |
| `docs/decisions/decision-log.md` | Every decision already taken, with its reason. |
| `docs/libraries.md` | The register of third-party libraries and their licences. |
| `.claude/rules/` | Rules that load only when Claude works in a matching folder. |
| `.claude/skills/` | The commands that run the workflow. |
| `tools/pack-check/` | A script that checks the pack is complete and consistent. |

## How to start

1. Open a terminal in this folder and start Claude Code.
2. Type `/project-status`. Claude reports where the project stands and what comes next.
3. Type `/wp-start B1.22`, or the package that comes next. Claude reads the specification, asks any questions, writes a plan and waits for your approval.
4. When the work is built, type `/wp-verify` with its number. Claude runs every acceptance check and shows the results.
5. When all checks pass, `/wp-close` with its number closes it.
6. Repeat with the next work package in `docs/status/B1.md`.

## What you do, and what Claude does

| You | Claude |
| --- | --- |
| Approve each plan before code is written | Reads the specification and writes the plan |
| Answer questions and take decisions | Writes tests first, then the code |
| Provide the inputs listed at the top of the status file, if you wish; nothing in Release 1 waits for them | Runs every check, makes the hand calculations and records the output |
| Try any finished package whenever you like; what you find is logged as a fault | Tries each package on the screen, and has a second, fresh session review the work |
| Say yes before anything is bought or signed up for | Closes each package, and updates the status file and the decision log |

## If something goes wrong

- Claude must stop and ask when a specification is unclear or a check keeps failing. If it does not, tell it to re-read `CLAUDE.md`.
- Nothing is lost between sessions. A new session reads `docs/status/` and the work-package log and carries on.

## Checking the pack itself

`tools/pack-check/pack_check.py` checks that every file in the pack has valid front matter, that references between files resolve, that work-package dependencies are consistent and that every requirement is tied to a check. Claude runs it when a package is closed. To run it yourself: `python tools/pack-check/pack_check.py` from this folder. It needs Python and the PyYAML package.
