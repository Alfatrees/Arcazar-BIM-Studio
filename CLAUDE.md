---
id: CLAUDE
title: "Arcazar BIM Studio: working rules for Claude Code"
type: instructions
status: living
owner: Prakash
updated: 2027-01-02
summary: "Loaded at the start of every session. Short on purpose: detail lives in docs/."
---
# Arcazar BIM Studio

A desktop application for architects that takes a building project from a first sketch and a pin on a map to coordinated 3D BIM, drawings, quantities and renders, with AI agents working beside the designer. Rust core, TypeScript screens, Python server. The owner, Prakash, is an architect and does not write code: explain results in plain language and show evidence.

## How work is done here

1. Work happens in **work packages**. One work package per session; the packages of one group run in sessions side by side, in the cloud, on the real database (D-220). A package is built module by module: one branch and one pull request per module (D-066).
2. The order of work, and what is done, is in `docs/status/`. Read the status file of the current phase first, every session.
3. Each work package has one specification in `docs/specs/<phase>/`. It is the contract. Follow `docs/process/development-workflow.md` step by step. No step is skipped, shortened or reordered.
4. A work package is done only when every acceptance check in its specification passes and the evidence is recorded in its log. "It should work" is not evidence. Command output is. Each piece of work is tested once in the session's own machine (its modules) and once on GitHub (the full suite, on its pull request); green there is the evidence, never repeated (D-131).
5. Use the skills: `/wp-start <id>`, `/wp-verify <id>`, `/wp-close <id>`, `/project-status`, `/phase-plan <phase>`.

## Rules that never bend

- **Never weaken, skip or delete a test or an acceptance check to make it pass.** If a check seems wrong, stop and ask Prakash. A change to a check needs a decision record and his approval.
- **Never mark anything done without running its checks in this session** and pasting the result into the log.
- **Stop and ask** when a specification is ambiguous, when two documents disagree, when a check fails three times in a row, or when the work would go outside the package's scope. Do not guess and continue.
- **No Forma source code**, from any version, may be read, copied or adapted. Do not open that repository.
- **Licences.** Allowed freely: MIT, Apache-2.0, BSD, ISC, BSL-1.0, Zlib. Allowed unmodified and isolated: MPL-2.0. Server-side only, unmodified: LGPL. Never: GPL, AGPL. Every new library is added to `docs/libraries.md` in the same change.
- **All calculation lives in the Rust core.** TypeScript draws screens. Python runs the server, agents, audit and documents, and calls the core. A language model never produces geometry, areas, quantities or rule results directly: it chooses parameters, and the core computes.
- **Every record carries its account and its project.** No query, tool, cache or agent run may cross a project boundary.
- **Every library sits behind our own interface.** Application code never calls a third-party geometry, IFC, map or document library directly.
- **Scope.** Do only what the work package says. Put good ideas that are out of scope in the phase's backlog, `docs/status/<phase>-backlog.md`.
- **Secrets** never go into the repository, logs or prompts.

## Where things are

| Need | File |
| --- | --- |
| Map of all documents | `docs/00-START-HERE.md` |
| What to do next | `docs/status/<phase>.md` |
| The contract for a work package | `docs/specs/<phase>/<id>-<name>.md` |
| The step-by-step method | `docs/process/development-workflow.md` |
| Checks every change must pass | `docs/process/quality-gates.md` |
| Engineering rules in full | `docs/process/engineering-rules.md` |
| How a session starts and ends | `docs/process/session-protocol.md` |
| The owner's general rules, for every session | `.claude/rules/general.md` |
| Decisions already taken | `docs/decisions/index.md` (one line each), then the record in `docs/decisions/decision-log.md` |
| Libraries in use and their licences | `docs/libraries.md` |
| Product and design reference | `docs/core-build-plan/` (read only the part a work package points to) |

## Context discipline

- Do not read all of `docs/core-build-plan/`. Read the sections listed under `plan_refs` in the work package.
- Use a subagent for wide searches and for the independent review, so the main session stays small.
- Start a fresh session for each work package. Everything a new session needs is in the status file and the work-package log.

## Commands

Run from the repository root. `just` alone lists them all.

Needed on the computer before `just setup`: git, just, rustup, uv, Node 24.21.0, pnpm, gitleaks and the GitHub command-line tool (`gh`, signed in). On Windows also the C++ workload of Visual Studio. Versions are in `docs/libraries.md`. In a cloud session `bash tools/cloud/start.sh` installs these, and opens the real database; run it first, in every session.

| Command | Does |
| --- | --- |
| `just setup` | Installs the pinned toolchains and dependencies, and the hook that guards main |
| `just build` | Builds the core (native and WebAssembly), the web application, the server and the notices file |
| `just fmt`, `just fmt-check` | Formats all three languages, or fails if formatting would change anything |
| `just lint` | Lints and type-checks all three languages |
| `just test` | Quick tests, tiers 1 and 2. The commit check runs the part a change needs. |
| `just test-crate`, `just test-py`, `just test-web`, `just e2e <files>`, `just e2e-timing`, `just affected` | One module's tests; the timing tests alone; which checks a branch's changes need (D-066) |
| `just test-module <id> [--own]`, `just modules` | One module's tests, then the quick tests of the modules that depend on it (`--own`: the module's own tests only, the local run of D-150); the check of the module register (D-076) |
| `just decision-index` | Writes the one-line index of decisions, `docs/decisions/index.md` (D-150) |
| `just test-all` | Everything, with browser tests and the slow fault tests |
| `just data-open`, `just data-check`, `just data-figures`, `just data-publish` | The owner's real projects in `project-data/`: open them here, compare every figure, write the figures anew, publish a searched backup (B1.31) |
| `just licences`, `just forbidden`, `just secrets`, `just register`, `just skipped` | The licence check, forbidden source scan, secrets scan, register check and skipped-test check |
| `just size` | Compressed size of the core's WebAssembly file |
| `just pack-check`, `just next-package`, `just status-report` | The pack scripts |
| `just check` | Everything the pipeline runs, locally; only when the pipeline cannot run something or is unavailable (D-131). `just check --failed` runs only what failed. |
| `just merge <number>` | The only way to merge a pull request. Refuses one that is not green. Never push to main. |
| `just desktop`, `just desktop-pack` | On Windows: the window of the installed application from the sources; the folder that runs by itself (B1.22). GitHub's Windows machine runs both for a session, by `desktop.yml` |
| `just web`, `just server` | Run the web application and the server locally |

## Writing for the owner

Reports to Prakash use plain words, short sentences, and state: what was done, what was checked and the result, what is not done, and what he needs to decide or test.
