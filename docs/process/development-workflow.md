---
id: PROC-WORKFLOW
title: "Development workflow: the seven steps of a work package"
type: process
status: approved
owner: Prakash
updated: 2027-01-02
summary: "The fixed sequence every work package follows, with the stop conditions. No step is skipped, shortened or reordered."
read_when: "Starting, verifying or closing any work package."
---
# Development workflow

A work package is selected, and then goes through the same seven steps, in this order. Each step has an output that is written down. A step is finished only when its output exists. The quality gates in `quality-gates.md` sit between the steps.

```text
0 Select ──G0──▶ 1 Understand ──▶ 2 Plan ──G1──▶ 3 Tests first ──G2──▶ 4 Build ──G3──▶ 5 Verify ──G4──▶ 6 Review ──G5──▶ 7 Reconcile and close
```

## The two files of a work package

| File | Holds | Who writes it |
| --- | --- | --- |
| `docs/specs/<phase>/<id>-<name>.md` | The specification: goal, scope, deliverables, requirements, acceptance checks. The contract. | Written before the phase. Changed only through step 7 or a decision record. |
| `docs/records/<phase>/<id>.log.md` | The working record: questions and answers, the plan, the task list, decisions, and the evidence for every check. | Claude, starting from `templates/work-log.md`. |

There are no other planning files. Anything that would otherwise become a new document goes into the log.

## Step 0. Select

- Read `docs/status/<phase>.md`. Take the first package whose status is `ready`, whose `depends_on` packages are all `done`, and whose group has begun (plan § 12.2). The owner may name a different one.
- Never start a second package in the same session.
- **Output:** the package id, stated to the owner.
- **Gate G0:** specification status is `ready`, dependencies are `done`, the owner's inputs listed under `human_inputs` are available or the package says they are needed only later.

## Step 1. Understand

- Read the specification in full. Read only the plan sections listed in its `plan_refs`. Read the decision log entries it cites.
- Read the code and tests the package touches, if any exist. Use a subagent for wide searches.
- Write in the log: a restatement of the goal in two or three sentences, the list of open questions, and anything in the specification that looks wrong, contradictory or impossible.
- **Ask the owner every open question now, in one message.** Record the answers in the log. Do not start planning with a question open.
- **Output:** log sections "Understanding" and "Questions and answers".

## Step 2. Plan

- Write the implementation plan in the log: the design in a few paragraphs, the public interfaces, the files to be created or changed, the libraries to be used with their licences, the order of tasks, and how each acceptance check will be run.
- Break the work into tasks small enough to finish and test one at a time. Each task names the requirement (`R…`) and the check (`V…`) it serves. Every requirement and every check is covered by at least one task.
- List risks and the choice made for each. A choice inside the package goes in the log's decisions table. A decision record is written only for architecture and data formats, security and project isolation, licences, the owner's product choices, any change to a test, check or expected value, and process changes; a detail goes in the commit message (D-150 P1). Read `docs/decisions/index.md` first and open only the records that bear on the work (D-150 P2).
- **Output:** log sections "Plan", "Tasks" and "Risks".
- **Gate G1:** the owner approves the plan. For packages marked `plan_approval: required` nothing is built before this. For the 32 packages of Release 1 his approval of the plan on 2027-01-02 is this approval; a package asks again only when its scope, a check or a cost changes (D-221).

## Step 3. Tests first

- Create the branch `wp/<id>-<short-name>`.
- Write the automated tests for the acceptance checks before the code they test. Use the fixtures named in the specification. Where a check needs data from the owner, such as a hand calculation, use exactly that data.
- Run the tests and confirm they fail for the right reason: the feature is missing, not the test is broken.
- **Output:** tests committed, and the failing run pasted into the log.
- **Gate G2:** every acceptance check that can be automated has a failing test.

## Step 4. Build

- Work through the tasks in order. After each task: run the relevant tests (tier 1), format, lint, and commit with a message that names the task. The commit check runs the quick tests of the modules touched (D-221, from B1.31 on; until then also those of the modules that depend on them, D-077). The modules that depend on them are tested once, on the pull request.
- **Agent parity (D-150).** Every new capability ships in one pull request as its core command, its agent tool (the same command through the connector server, the same checks, author mark and undo, with a test that screen and agent make the same change) and a short skill beside it. Its screen may start thin.
- Build module by module, as the specification divides the package into the modules of `docs/core-build-plan/14-modules.md`, each with its contract card (D-076). A module's code stays inside the paths the module register gives it (`tools/modules/modules.toml`); a new file is added to the register in the same commit. A module reaches another only through that module's interface, never into its data.
- Fixing a fault: reproduce it with a test in the module where it lies, fix it there, and run `just test-module <id>`. If the fix changes the module's interface, update its contract card and run `just test-module` for each module that depends on it.
- Each module has its own branch (`wp/<id>-<module>`), its own tests and checks, and merges into main through its own pull request when they and the pipeline are green. Open the pull request when the module has a complete, tested piece of work, not for each fix; modules that change the same crate and are reviewed together may share one pull request (D-150 P7); all faults of one module found in one try-out sitting go into one pull request. The log and status changes ride in the pull request of the work they describe (D-131).
- Before the pull request, run once in the session's own machine: `just test-module <id> --own` for each module touched, the module's own browser files (`just e2e <files>`), format, lint and type check. The modules that depend on it are tested once, in the complete suite on GitHub (D-150 P4). Then push: the pipeline runs the complete suite once. Green there means done (D-131). Bring the branch up to date with main before the pull request. A shared file (a migration number, the route cases, the library register) belongs to the module that claims it in the plan (D-066).
- Keep to the scope. An idea outside it goes to the phase's backlog, `docs/status/<phase>-backlog.md`.
- Follow `engineering-rules.md` and the path rules in `.claude/rules/`.
- If a task turns out to need a change to the specification, stop and go to "When the specification is wrong" below.
- Tick each task in the log as it is finished.
- **Output:** code and tests committed, tasks ticked.
- **Gate G3:** all local checks pass (see `quality-gates.md`).

## Step 5. Verify

- Go through every acceptance check in the specification, in order. A check implemented by a test is recorded from the green pipeline run on the verified commit (its run number) and the test's name; it is not run again. Run in this session only what the pipeline cannot run: the try-out, checks judged by eye or by the owner, and timing on a quiet machine when needed. `just check` runs locally only when the pipeline is unavailable (D-066, D-131).
- For each check, record in the log: the command or procedure, the output or a screenshot path, and pass or fail.
- A check that cannot be run is a failed check. Say so.
- Push the branch and confirm the pipeline passes.
- Set the specification status to `in-review`.
- **Output:** log section "Evidence", complete.
- **Gate G4:** every check passes, the pipeline is green, evidence is recorded.

## Step 6. Review

- A fresh review is required for each pull request that changes the Rust core, the server, data and migrations, security or sign-in: one round, done well, then a short check that the fixes hold; a second full round only for security and project isolation (D-150 P5). What is left becomes a backlog item or a question to the owner. Small screen fixes and documents have no review of their own. At the end of the package, one close review reads the whole change (D-131).
- Start a fresh-context reviewer (a subagent, or a new session) with only: the specification's section for the module, the diff, `engineering-rules.md`, and any automated notes already on the pull request. It does not see the log.
- The automated notes on a pull request (security review, CodeQL) are answered within the same review round, not as a round of their own (D-149).
- Helper agents work in the main folder: reviewers and searches only read. An agent gets its own working copy (a worktree) only when two agents change files at the same time, and `just clean-local` removes the copy once its work is merged (D-149).
- The reviewer answers three questions: does the change meet every requirement and check, does it break any engineering rule, and is anything in the change not asked for by the specification. It reports gaps in correctness, not style.
- Fix every finding or record why it is not a defect. Re-run the checks and tests of what each fix touched (tiers 1 and 2), not the whole of step 5. The pipeline runs everything on the pull request.
- Where the specification says `human_acceptance: required`, give the owner the exact steps to try the result, and wait for his answer. If his look is only wanted later, the status row carries the note "owner's review later", and the note holds nothing back (D-219).
- Run the package's try-out (see "The try-out" below).
- **Output:** log section "Review", with findings and their resolution, and the try-out's results.
- **Gate G5:** no open finding, the try-out has passed or the owner has waived it in writing, and owner acceptance where required.

## The try-out

Adopted by the owner on 2026-12-14 (D-125 item 3), from D-107 and D-121 item 1.

- Every package that changes a screen has a **try-out script** in its specification: five to ten steps, about ten minutes. It is written with the specification, before building starts.
- Claude runs the script in the browser, as a person would. The session takes five to ten minutes. Use only the controls on the screen: no hidden command, test hook or direct server call. Try every feature the package touches. Look at the layout too: where each panel sits, what it covers, and whether the model stays in view.
- Write in the log, for each step: what was done and what happened. Check each number shown by hand calculation, and write the expected value beside the shown one. Save a screenshot of every fault, and give its path in the log.
- The try-out **passes** when every step can be done and no critical or high fault is open in the package's own scope.
- A fault found is logged with its severity and fixed inside its module, with a test that fails first. Then the failed step is done again, with those after it that build on it, and nothing else (D-221).
- Until the try-out has passed, or the owner has waived it in writing, the package is `in-review`, not `done`. There is no limit on how many packages may wait for a try-out (D-121 item 2).
- The owner may try any package at any time. What he finds is logged as a fault in the same way.

## Step 7. Reconcile and close

- Compare what was built with the specification. Where they differ for a good reason, update the specification and add a decision record. The specification must describe what exists.
- Update `docs/libraries.md` for every library added or upgraded.
- Update `CLAUDE.md` only if a command or a rule that every session needs has changed.
- Update the phase status file: set the package to `done`, write the hand-off note, list what the next package should know. A package that changes a screen is set to `done` only when its try-out has passed or the owner's written waiver is in the log (D-125 item 3).
- Merge the branch through a pull request with the pipeline green.
- **Output:** specification and status file updated, branch merged.

## Stop conditions

Stop work, write the reason in the log and the status file, and tell the owner, when any of these happens:

1. A question about intent cannot be answered from the specification, its `plan_refs` or the decision log.
2. Two documents disagree.
3. The same check has failed three times after three different fixes.
4. The work needs something outside the package's scope or `paths`.
5. A library with a licence outside the allowed groups would be needed.
6. A test or check appears to be wrong.
7. An owner input listed under `human_inputs` is missing.
8. A secret, a payment or a paid service account is needed.

## When the specification is wrong

1. Stop building.
2. Write in the log what is wrong and what you propose instead, with the effect on requirements and checks.
3. Ask the owner.
4. If approved, change the specification first, add a decision record, then continue.

## What is never done

- Marking a task or a package done without running its check.
- Editing a test so that it passes without the behaviour being right.
- Leaving a failing or skipped test in the suite.
- Building two packages in one branch.
- Loading the whole plan into context.
- Continuing after a stop condition.
