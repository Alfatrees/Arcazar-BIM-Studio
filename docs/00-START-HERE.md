---
id: START
title: "Start here: map of the development pack"
type: index
status: living
owner: Prakash
updated: 2027-01-02
summary: "Every document in the pack, the order to read them, and the front matter every file carries."
read_when: "First session, and whenever you are unsure where something is."
---
# Start here

**Read first:** `docs/core-build-plan/00-core-build-plan.md`, the front page of the application core build plan: what is built, in what order, and when a phase ends (D-118).

## The idea in one paragraph

The plan is approved. It is not rebuilt for every task. Each build phase is split into work packages. Each work package has one specification, which is its contract, and one log, which holds its plan, its task list and the evidence that its checks passed. A package moves through seven fixed steps and six quality gates. Nothing is skipped. Status lives in files, so any session can pick up where the last one stopped.

## Reading order

| When | Read |
| --- | --- |
| First time, and at the start of every phase | `docs/core-build-plan/00-core-build-plan.md`, the front page of the plan |
| Every session | `CLAUDE.md` (loaded automatically), then `docs/status/<current phase>.md` |
| Starting a work package | Its specification in `docs/specs/<phase>/`, then only the `plan_refs` it lists |
| First time, or when unsure of method | `docs/process/development-workflow.md`, `docs/process/quality-gates.md` |
| Before any design choice | `docs/process/engineering-rules.md`, `docs/decisions/decision-log.md` |
| Adding a library | `docs/libraries.md` |
| Starting a phase after Release 1 | `docs/phases/<phase>.md`, then run `/phase-plan <phase>` |

## Document map

```text
CLAUDE.md                              working rules, loaded every session
README.md                              how to start, for the owner
docs/
├─ 00-START-HERE.md                    this file
├─ glossary.md                         terms used in the pack
├─ libraries.md                        register of third-party libraries
├─ core-build-plan/                    the approved plan, one file per section; kept in line with the decisions (D-179)
│  ├─ 00-core-build-plan.md            the front page: the order of work, the phases and the phase gate
│  ├─ 01-product-and-decisions.md
│  ├─ 02-design-workflow.md
│  ├─ 03-concept-canvas.md
│  ├─ 04-site-location-and-rules.md
│  ├─ 05-model-and-library.md
│  ├─ 06-quantities-and-estimation.md
│  ├─ 07-layers-and-review.md
│  ├─ 08-agents-context-and-audit.md
│  ├─ 09-interface.md
│  ├─ 10-render-studio.md
│  ├─ 11-technology.md
│  ├─ 12-phases-and-packages.md
│  ├─ 13-sources.md
│  ├─ 14-modules.md
│  ├─ 15-architecture.md               system structure, data, agents, rules, security, deployment; 24 decision diagrams and ADR-001 to ADR-066
│  ├─ 16-agent-workflow-graphs.md      the agent workflows WG-00 to WG-17, node by node
│  ├─ 17-improvement-register.md       IMP-001 to IMP-368, each with its phase and package
│  └─ 18-market-and-competition.md     the market, competitors and what not to copy
├─ process/
│  ├─ development-workflow.md          the seven steps every work package follows
│  ├─ quality-gates.md                 the six gates, test tiers and what counts as evidence
│  ├─ engineering-rules.md             rules for code, libraries, licences and data
│  ├─ session-protocol.md              how a session starts, runs and ends
│  ├─ automation.md                    repository, pipeline and how the pack can be driven by scripts
│  └─ templates/                       work-package, work-log, phase status and decision templates
├─ phases/
│  ├─ README.md                        the seven phases at a glance
│  └─ B0.md … B6.md                    one brief per phase: goal, work packages, inputs, exit test
├─ specs/
│  ├─ B0/                              the specifications of phase B0, built
│  └─ B1/                              the specifications of Release 1, every package (D-213)
├─ records/
│  └─ B0/                              one log per package, created by /wp-start, and its evidence (D-131)
├─ status/
│  ├─ B1.md                            the live status of the current phase, Release 1
│  ├─ B1-backlog.md                    the phase's backlog, read when planning
│  ├─ B0.md, B0-backlog.md, B0-archive.md   phase B0, closed
│  └─ B2.md … B6.md                    one per later phase; "not started" until /phase-plan fills it
├─ design/                             the design system file, created by work package B0.5
└─ decisions/
   ├─ index.md                         one line per decision, made by `just decision-index`
   └─ decision-log.md                  decisions taken, with reasons
.claude/
├─ rules/                              path-scoped rules for Rust, web, Python, tests and docs
└─ skills/                             /wp-start, /wp-verify, /wp-close, /project-status, /phase-plan
```

Where the repository tree in `docs/core-build-plan/11-technology.md` and this map differ on the layout of `docs/`, this map is the one in force.

## Front matter

Every Markdown file starts with YAML front matter, so the pack can be read by scripts as well as by people.

| Key | Used in | Meaning |
| --- | --- | --- |
| `id` | all | Stable identifier, such as `B0.2`, `PLAN-04`, `PROC-WORKFLOW` |
| `title` | all | Human title |
| `type` | all | `plan`, `process`, `phase`, `work-package`, `work-log`, `status`, `decision-log`, `template`, `rule`, `index`, `register`, `glossary`, `instructions` |
| `status` | all | For work packages: `draft`, `ready`, `in-progress`, `blocked`, `in-review`, `done`. For phase briefs: `outline` until their specifications are written, then `ready`. For other documents: `approved`, `living`. |
| `owner` | all | Who approves changes |
| `updated` | all | Date of the last change, as `YYYY-MM-DD` |
| `summary` | most | One line on what the file holds |
| `read_when` | reference files | When a session should open the file |
| `phase` | phases, work packages, status | `B0` to `B6` |
| `depends_on` | work packages | Packages that must be `done` first |
| `blocks` | work packages | Packages waiting on this one |
| `parallel_with` | work packages | Packages that may be built at the same time in separate sessions |
| `languages`, `paths` | work packages | What is touched |
| `plan_refs` | work packages | The only plan sections to read for this package |
| `human_inputs` | work packages | What the owner must supply before the package can finish |
| `plan_approval` | work packages | `required`: nothing is built before the owner approves the plan in the log |
| `human_acceptance` | work packages | `required` when the owner must try the result before closing |
| `package`, `branch` | work logs | The package the log belongs to, and its branch |
| `estimate` | work packages, phases | An estimate, not a deadline |
| `paths` | `.claude/rules/` | The folders in which the rule loads. The only key Claude Code itself reads in a rule. |

Skills in `.claude/skills/` use the front matter keys Claude Code defines for skills.

## Status values and who may change them

| Change | Who | Condition |
| --- | --- | --- |
| `draft` → `ready` | The owner | He has read and approved the specification |
| `ready` → `in-progress` | Claude, through `/wp-start` | Every `depends_on` package is `done`, or waits only for a try-out or a check that needs a hosted server or a key, and the owner has approved the plan |
| `in-progress` → `blocked` | Claude | A stop condition was met. The reason is written in the status file. |
| `in-progress` → `in-review` | Claude, through `/wp-verify` | Every acceptance check passed in this session, with output recorded |
| `in-review` → `done` | Claude, through `/wp-close` | The independent review is complete, its findings are resolved, and the checks and the try-out have passed. A note "owner's review later" may stand beside it and holds nothing back (D-219) |
| any → `blocked` → back | Claude sets it. The owner clears it. | The blocker named in the status file is resolved |

## How the pack relates to the plan

| The plan says | The pack carries it as |
| --- | --- |
| What the product is, and why | `docs/core-build-plan/`, kept in line with the decisions (D-179), read in parts |
| Seven build phases with exit tests | `docs/phases/B0.md` to `B6.md` |
| The work packages of B0 and of Release 1 | `docs/specs/B0/` and `docs/specs/B1/`, each expanded into requirements, checks with exact pass criteria, test data and steps |
| Engineering rules fixed from the first day | `docs/process/engineering-rules.md` and `.claude/rules/` |
| Method and tools | `docs/process/`, `.claude/skills/` and `CLAUDE.md` |
| Library register and licence rules | `docs/libraries.md`, enforced by the pipeline from B0.1 |
| Decisions that are the owner's | `docs/decisions/decision-log.md`, under "Decisions still open" |

The plan is the authority on what to build. A specification is the authority on how a package is judged done. If the two disagree, stop and ask the owner.
