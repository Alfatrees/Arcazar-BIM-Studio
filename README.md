---
id: README
title: "Arcazar BIM Studio: project folder"
type: index
status: living
owner: Prakash
updated: 2026-12-06
summary: "What is in this folder and how to start building with Claude Code."
---
# Arcazar BIM Studio

This folder holds the development pack for Arcazar BIM Studio. The application is built from it with Claude Code, one work package at a time.

## What is here

| Item | What it is |
| --- | --- |
| `Arcazar BIM Studio - Core Development Plan.html` | The approved plan, for reading in a browser. It is the visual master. |
| `CLAUDE.md` | The short rules Claude Code loads at the start of every session. |
| `docs/00-START-HERE.md` | The map of every document, and the reading order. |
| `docs/plan/` | The plan as Markdown, one file per section. Reference only. |
| `docs/process/` | How the work is done: workflow, quality gates, engineering rules, session protocol, templates. |
| `docs/phases/` | One brief per build phase, B0 to B6, with its work packages and exit test. |
| `docs/specs/B0/` | The nine detailed specifications for phase B0. Later phases get theirs when they start. |
| `docs/status/` | What is done, what is in progress, what is next. |
| `docs/decisions/decision-log.md` | Every decision already taken, with its reason. |
| `docs/libraries.md` | The register of third-party libraries and their licences. |
| `.claude/rules/` | Rules that load only when Claude works in a matching folder. |
| `.claude/skills/` | The commands that run the workflow. |
| `tools/pack-check/` | A script that checks the pack is complete and consistent. |

## One step before the first session

The folder `.claude`, which holds the rules and the commands for Claude Code, is **not in this folder yet**. The tool that copied this pack here is not allowed to write Claude Code's own settings on your computer, so you add that folder yourself, once:

1. Download `Arcazar-claude-folder.zip` from the planning conversation.
2. Extract it into this folder. You should then see `.claude\rules` with five files and `.claude\skills` with five folders.

Until this is done, the commands below, such as `/wp-start`, do not exist. Everything in the zip is plain text, and you can read each file before you add it.

## How to start

1. Open a terminal in this folder and start Claude Code.
2. Type `/project-status`. Claude reports where the project stands and what comes next.
3. Type `/wp-start B0.1`. Claude reads the specification, asks any questions, writes a plan and waits for your approval.
4. When the work is built, type `/wp-verify B0.1`. Claude runs every acceptance check and shows the results.
5. When all checks pass and you have seen the evidence, type `/wp-close B0.1`.
6. Repeat with the next work package in `docs/status/B0.md`.

## What you do, and what Claude does

| You | Claude |
| --- | --- |
| Approve each plan before code is written | Reads the specification and writes the plan |
| Answer questions and take decisions | Writes tests first, then the code |
| Provide inputs listed in each phase brief, such as reference sites and bye-law documents | Runs every check and records the output |
| Try each finished package yourself where the specification says so | Has a second, fresh session review the work |
| Approve closing each package | Updates the status file and the decision log |

## If something goes wrong

- Claude must stop and ask when a specification is unclear or a check keeps failing. If it does not, tell it to re-read `CLAUDE.md`.
- Nothing is lost between sessions. A new session reads `docs/status/` and the work-package log and carries on.

## Checking the pack itself

`tools/pack-check/pack_check.py` checks that every file in the pack has valid front matter, that references between files resolve, that work-package dependencies are consistent and that every requirement is tied to a check. Claude runs it when a package is closed. To run it yourself: `python tools/pack-check/pack_check.py` from this folder. It needs Python and the PyYAML package.
