---
id: PROC-AUTOMATION
title: "Automation: repository, pipeline and scripted runs"
type: process
status: approved
owner: Prakash
updated: 2027-01-02
summary: "How the repository, the automated pipeline and the front matter let the build be driven and checked by scripts, and what stays with the owner."
read_when: "During work package B0.1, and when adding any automation."
---
# Automation

The pack is written so that scripts can read it. Work package B0.1 builds the automation below. Until then the same steps are done by hand through the skills.

## What is automated, and what is not

| Automated | Stays with the owner |
| --- | --- |
| Build, format, lint, type checks and tests on every change | Approving a plan (gate G1) |
| Licence check, forbidden source scan, secrets scan, register check | Accepting a result where the specification asks for it (gate G5) |
| Size and speed budgets | Looking at any result, whenever he wishes (D-219) |
| Checking that every file has valid front matter and that references resolve | A yes before anything is bought or signed up for (D-213) |
| A preview copy of the web application for each change, from B0.5 | Supplying the inputs listed at the top of the status file |
| The status summary (`/project-status`) | Any change to a rule, a check or an expected value |

## The repository

- One repository on GitHub, public by the owner's choice (free automated checks), so nothing secret is ever put in it. GitHub is the host because Claude Code's own automation is documented for it.
- The main branch is guarded by the host's ruleset "Guard main" (D-113, which replaces the premise of D-017): changes arrive only through a pull request with the required checks green, squash merges only, no force push, no deletion and no bypass. Our own guards stay as a second line: the pre-push hook, the `just merge` command (the only way to merge) and the main guard job in the pipeline.
- Also on at the host (D-113): secret scanning with push protection, Dependabot alerts and security updates, private vulnerability reporting, code scanning (CodeQL), and actions pinned by commit. How to report a weakness is in `SECURITY.md`.
- One branch per work package: `wp/<id>-<short-name>`.
- Tags mark phase exits: `phase-B0-exit`.

## The pipeline

Runs on every push to any branch. A pull request shows the run of its newest commit, so every pull request is covered without running the checks twice (D-025). The jobs are those listed in `quality-gates.md` under "What every change must pass". The pipeline also runs:

| Job | Purpose |
| --- | --- |
| Pack check | Every Markdown file under `docs/`, `.claude/` and the root has front matter with the keys its `type` requires. Every file path written in backticks resolves. Every `depends_on` names a real package. A package marked `done` has a log with evidence for every check. |
| Status check | The status file agrees with the `status` key of each specification |
| Nightly run | The complete suite, the agent evaluation suite where it exists, and a dependency licence re-check, once a day |

## Scripts that read the front matter

Work package B0.1 delivers these in `tools/`.

| Script | Reads | Gives |
| --- | --- | --- |
| `tools/pack-check` | All front matter | Pass or fail, with the file and key at fault |
| `tools/next-package` | `status`, `depends_on`, `parallel_with` | The packages that can start now |
| `tools/status-report` | Specifications, logs and the status file | A one-page summary for the owner |

## Running Claude Code without a person

Claude Code can be run from a script, and from the repository host's automation. Use it for work that needs no judgement from the owner.

| Use | How | Limit |
| --- | --- | --- |
| The independent review at gate G5 | A scripted run that receives the specification and the diff, and writes its findings as a comment on the pull request | It reports. It does not change code. |
| The nightly status report | A scripted run of `/project-status` | Read-only |
| Building the packages (D-220) | One cloud session for each package, started with `/wp-start <id>`, side by side by the groups of plan § 12.2 | Each stops alone at a stop condition |

Scripted runs are given only the tools they need, and never the permission to merge, to change a check, or to edit `docs/core-build-plan/` or `docs/process/`.

How to set these up is in the Claude Code documentation: <https://code.claude.com/docs/en/headless> for scripted runs, <https://code.claude.com/docs/en/github-actions> for the repository host, <https://code.claude.com/docs/en/hooks-guide> for hooks, and <https://code.claude.com/docs/en/sub-agents> for subagents. Check the pages when B0.1 is built, because the details change.

## Hooks worth adding in B0.1

A hook is a command Claude Code runs by itself at a fixed moment. These three remove the need to remember.

| When | What runs | Why |
| --- | --- | --- |
| After a file is edited | The formatter for that file's language | Formatting never becomes a review topic |
| Before a session stops | A check that the work-package log and the status file were updated in this session | No session ends without a hand-off |
| Before a commit | Tier 1 tests and the secrets scan | Nothing broken or secret is committed |

## What is deliberately not automated

- Merging without the owner's acceptance where the specification requires it.
- Writing or changing a specification's acceptance checks.
- Starting the next phase.
- Anything that spends money.
