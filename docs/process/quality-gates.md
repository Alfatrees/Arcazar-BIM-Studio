---
id: PROC-GATES
title: "Quality gates, test tiers and evidence"
type: process
status: approved
owner: Prakash
updated: 2027-01-02
summary: "The six gates a work package passes, the checks behind each, the phase exit gate, and what counts as evidence."
read_when: "Before verifying or closing a work package, and when setting up the pipeline."
---
# Quality gates

## The gates

| Gate | Between | Passes when | Who decides |
| --- | --- | --- | --- |
| G0 Ready | Select and Understand | Specification is `ready`. Every `depends_on` package is `done`. Required owner inputs exist. | Claude |
| G1 Plan approved | Plan and Tests | The plan covers every requirement and check. Libraries and their licences are listed. The owner has approved; for Release 1 he did so for all 32 packages on 2027-01-02 (D-221). | Owner |
| G2 Tests fail first | Tests and Build | Each automatable acceptance check has a test that fails because the feature is missing. | Claude |
| G3 Local checks | Build and Verify | Format, lint, type checks, unit tests and the package's own tests all pass locally. | Claude |
| G4 Verified | Verify and Review | Every acceptance check passes in this session. The pipeline is green. Evidence is in the log. | Claude |
| G5 Reviewed | Review and Close | The independent review has no open finding. The try-out has passed, or the owner has waived it in writing (see "Who may accept" below). Owner acceptance is given where the specification requires it. | Claude for the review and the try-out; the owner for a waiver and where his acceptance is required |
| Phase exit | Last package and next phase | The phase's exit test, in `docs/phases/<phase>.md`, passes end to end. Claude runs it, with a fresh reader for the calculations; the owner may look at any time (D-219). | Claude |
| Phase gate | One phase and the next | Every package of the phase is `done`, or waits only for a check that needs a hosted server or a key; its exit test has passed; and no serious fault is open (D-118 item 3, D-219). Claude runs the sittings on real work. A note "owner's review later" holds nothing back. | Claude; the owner may look at any time |

A gate that fails sends the work back to the step before it. A gate is never waived by an agent.

## Who may accept: the acceptance gate

Adopted by the owner on 2026-12-14 (D-125 item 3), from D-107 and D-121 item 1. It replaces the owner-only part of D-107.

A package that changes a screen leaves `in-review` and may become `done` in one of three ways:

1. **Claude's try-out has passed.** Claude ran the package's try-out script in the browser under D-121 item 1, with on-screen controls only. Every step could be done, and no critical or high fault is open in the package's own scope. The results are in the log.
2. **The owner's own try-out has passed**, on the same terms, and is recorded in the log.
3. **The owner has waived the try-out in writing** for that package, and the waiver is recorded in the log.

Nothing else counts. An assumption that the try-out would pass is not a try-out. The owner may try any package at any time; what he finds is logged as a fault and fixed inside its module, with a test that fails first.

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

The cheapest tests run first. After a fix, only the tests of what it touched run again. Each piece of work is tested **once in the session's own machine** (D-220) (tiers 1 and 2, with the module's own browser files) and **once on GitHub** (the complete suite, on its pull request). Green on GitHub means done; nothing is run again for the same commit (D-058, D-066, D-131).

| Tier | What | When | Target time |
| --- | --- | --- | --- |
| 1 | Tests of the code just changed (`just test-module <id>`, or narrower: `just test-crate`, `just test-py`, `just test-web`, `just e2e <files>`) | After every task and every fix | Seconds |
| 2 | Quick tests of the modules touched (the commit check runs them, D-221); those that depend on them run on the pull request (`just affected` lists the pipeline jobs a branch needs) | On every commit, and before a module's pull request | A minute or two |
| 3 | Complete suite, reference sites and reference projects, browser tests | In the pipeline: once on each pull request (again on each new commit to it that changes more than documents), and on main after the merge only when its files differ from those that were tested (D-221). Locally (`just check`) only for what the pipeline cannot run, or when it is unavailable (D-131) | Minutes |
| 4 | Agent evaluation suite | Only when prompts, skills, tools or the agent runtime changed, and before a phase exit | As budgeted |
| 5 | Phase exit test | End of the phase | Run by Claude (D-219) |

## Kinds of test this project uses

| Kind | Purpose | Example |
| --- | --- | --- |
| Exact-formula tests | Geometry and quantities against values that can be worked out by hand | A 30 × 40 m plot with setbacks 6, 3, 3 and 3 gives an envelope of 744 m² |
| Property tests | Rules that must hold for any input | An inward offset never has a larger area than the original |
| Cross-check tests | Our result against a second, independent library | Polygon union against Clipper2 |
| Replay tests | The same commands always give the same model | Replay a history from empty and compare with the saved state |
| Reference-site tests | The rule engine against hand calculations made by Claude with a fresh reader (D-219) | Five real plots, envelope and permissible area |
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

**After a fault (D-221).** The fault is repeated by a test in its own module, mended there, and only that module is tested, in the session. Then it is pushed once, and the full suite runs once on the files that will be merged. A change of documents alone never starts the heavy tests.

A green pipeline run on the exact commit being verified is the evidence for the suite-wide checks it ran: format, lint, build, licences, the tests and the rest, and for each acceptance check implemented by a test in it. Record its run number; do not run them again (D-131). Acceptance checks the pipeline cannot run, such as those judged on a real computer or by the owner, are run and recorded in the session (D-066).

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
- [ ] Every acceptance check passes, with evidence in the log: the green pipeline run on the verified commit, or a run in this session for what the pipeline cannot run (D-131).
- [ ] The pipeline is green on the branch.
- [ ] The independent review has no open finding.
- [ ] Owner acceptance is recorded where required.
- [ ] For a package that changes a screen: a passed try-out, or the owner's written waiver, is recorded in the log.
- [ ] The specification matches what was built.
- [ ] `docs/libraries.md` and the decision log are up to date.
- [ ] The phase status file is updated with a hand-off note.
- [ ] The branch is merged and deleted.

## Definition of done for a phase

- [ ] Every work package in the phase is `done`, or waits only for a check that needs a hosted server or a key.
- [ ] The phase exit test passes, run by Claude.
- [ ] Claude has used the phase's capabilities on real work, and no serious fault is open (the phase gate, D-118 item 3, D-219).
- [ ] The agent evaluation suite has been run and its scores recorded.
- [ ] Open issues are listed in the status file with a decision on each: fix now, carry forward or drop.
- [ ] The next phase's brief has been reviewed against what was learned, and its specifications written with `/phase-plan`.
