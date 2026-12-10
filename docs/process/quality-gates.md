---
id: PROC-GATES
title: "Quality gates, test tiers and evidence"
type: process
status: approved
owner: Prakash
updated: 2026-12-10
summary: "The six gates a work package passes, the checks behind each, the phase exit gate, and what counts as evidence."
read_when: "Before verifying or closing a work package, and when setting up the pipeline."
---
# Quality gates

## The gates

| Gate | Between | Passes when | Who decides |
| --- | --- | --- | --- |
| G0 Ready | Select and Understand | Specification is `ready`. Every `depends_on` package is `done`. Required owner inputs exist. | Claude |
| G1 Plan approved | Plan and Tests | The plan covers every requirement and check. Libraries and their licences are listed. The owner has approved. | Owner |
| G2 Tests fail first | Tests and Build | Each automatable acceptance check has a test that fails because the feature is missing. | Claude |
| G3 Local checks | Build and Verify | Format, lint, type checks, unit tests and the package's own tests all pass locally. | Claude |
| G4 Verified | Verify and Review | Every acceptance check passes in this session. The pipeline is green. Evidence is in the log. | Claude |
| G5 Reviewed | Review and Close | The independent review has no open finding. Owner acceptance is given where the specification requires it. | Owner |
| Phase exit | Last package and next phase | The phase's exit test, in `docs/phases/<phase>.md`, passes end to end, run by the owner or in front of him. | Owner |

A gate that fails sends the work back to the step before it. A gate is never waived by an agent.

## What every change must pass

These run locally before G3 and again in the pipeline before G4. Work package B0.1 builds them.

| Check | Applies to | Passes when |
| --- | --- | --- |
| Format | Rust, TypeScript, Python | No changes when the formatter is run |
| Lint | Rust, TypeScript, Python | No warnings at the agreed level |
| Types | TypeScript, Python | No type errors |
| Unit tests | All | All pass, none skipped |
| Package acceptance tests | The work package | All pass |
| Build | Core for native and for WebAssembly, web app, server | All build |
| Licence check | Every dependency, direct and indirect | Only allowed licences, per `engineering-rules.md` |
| Forbidden source scan | Whole repository | No file from the Forma repository, no GPL or AGPL source |
| Register check | `docs/libraries.md` | Every direct dependency is listed with its licence |
| Size budget | Core WebAssembly file | Under the budget set in `engineering-rules.md`, or a recorded exception |
| Secrets scan | Whole repository | No keys or passwords |

## Test tiers

The cheapest tests run first. After a fix, only the tests of what it touched run again. The complete suite runs once per package, and on every pull request (D-058, D-066).

| Tier | What | When | Target time |
| --- | --- | --- | --- |
| 1 | Tests of the code just changed (`just test-module <id>`, or narrower: `just test-crate`, `just test-py`, `just test-web`, `just e2e <files>`) | After every task and every fix | Seconds |
| 2 | Quick tests of the modules touched and of the modules that depend on them (the commit check runs them, D-077; `just affected` lists the pipeline jobs a branch needs) | On every commit, and before a module's pull request | A minute or two |
| 3 | Complete suite, reference sites and reference projects, browser tests (`just check`) | Once at the end of the package, and in the pipeline on every pull request and on main | Minutes |
| 4 | Agent evaluation suite | Only when prompts, skills, tools or the agent runtime changed, and before a phase exit | As budgeted |
| 5 | Phase exit test | End of the phase | Run with the owner |

## Kinds of test this project uses

| Kind | Purpose | Example |
| --- | --- | --- |
| Exact-formula tests | Geometry and quantities against values that can be worked out by hand | A 30 × 40 m plot with setbacks 6, 3, 3 and 3 gives an envelope of 744 m² |
| Property tests | Rules that must hold for any input | An inward offset never has a larger area than the original |
| Cross-check tests | Our result against a second, independent library | Polygon union against Clipper2 |
| Replay tests | The same commands always give the same model | Replay a history from empty and compare with the saved state |
| Reference-site tests | The rule engine against the owner's hand calculations | Five real plots, envelope and permissible area |
| Leak tests | Project isolation | Data planted in one project must not be reachable from another |
| Planted-fault tests | The self-audit | Twenty known faults must all be caught |
| Round-trip tests | Files we write can be read back | A DXF, PDF or spreadsheet is re-opened and its figures compared with the model |
| Browser tests | The screens behave | Drag a box and read the live area |
| Evaluation runs | An agent completes a task unattended | Brief and plot in, rule-checked massing out |

## What counts as evidence

| Counts | Does not count |
| --- | --- |
| The command and its output, pasted into the log in this session | "Tests pass", with no output |
| A screenshot or recording saved in the repository and referenced in the log | A description of what the screen would show |
| A file produced by the check, with its path | A check run in an earlier session, except a pipeline run on the same commit, recorded by its run number |
| The owner's written acceptance | An assumption that the owner would accept |

Evidence for a number always shows the expected value, the actual value and the tolerance.

A green pipeline run on the exact commit being verified is evidence for the suite-wide checks it ran: format, lint, build, licences, the tests and the rest. Record its run number. Acceptance checks the pipeline cannot run, such as those judged on a real computer or by the owner, are run and recorded in the session (D-066).

### Intermittent failures and timing tests

- A test that fails only sometimes is reproduced alone with repeats (for example `--repeat-each=20 --workers=8`). It is fixed at its cause and shown passing in repeats. It is never re-run until it happens to pass.
- Tests that measure time (`just e2e-timing`) run alone, one at a time, never beside other heavy work. Only they are run again when one of them fails.

## Tolerances

| Quantity | Tolerance | Note |
| --- | --- | --- |
| Lengths in the model | 1e-6 m | Equality tolerance in the geometry layer |
| Areas against a formula | 1e-6 m² for straight edges, 1e-3 relative for arcs | Arcs are exact in the model and approximated only for display |
| Areas against a hand calculation | 0.01 m² | Hand sheets are rounded |
| Report figures against the model | Exact after the stated rounding | The same rounding function is used in both places |

## Definition of done for a work package

- [ ] Every requirement in the specification is met.
- [ ] Every acceptance check passes, with evidence in the log from this session.
- [ ] The pipeline is green on the branch.
- [ ] The independent review has no open finding.
- [ ] Owner acceptance is recorded where required.
- [ ] The specification matches what was built.
- [ ] `docs/libraries.md` and the decision log are up to date.
- [ ] The phase status file is updated with a hand-off note.
- [ ] The branch is merged and deleted.

## Definition of done for a phase

- [ ] Every work package in the phase is `done`.
- [ ] The phase exit test passes, run with the owner.
- [ ] The agent evaluation suite has been run and its scores recorded.
- [ ] Open issues are listed in the status file with a decision on each: fix now, carry forward or drop.
- [ ] The next phase's brief has been reviewed against what was learned, and its specifications written with `/phase-plan`.
