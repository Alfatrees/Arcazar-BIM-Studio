---
name: wp-start
description: Start or resume a work package. Checks that it may start, reads its specification, creates its log, asks the open questions, writes the plan and waits for the owner's approval before any code is written.
argument-hint: "<work package id, for example B0.2>"
disable-model-invocation: true
metadata:
  pack-id: SKILL-WP-START
  type: skill
  owner: Prakash
  updated: "2027-01-02"
---
# Start a work package: $ARGUMENTS

Follow `docs/process/development-workflow.md`, steps 0 to 4, exactly. Do not skip, shorten or reorder a step. Work on this one package only.

## 0. Select, and check gate G0

1. Read `docs/status/<phase>.md` for the phase of `$ARGUMENTS`.
2. Find the specification: `docs/specs/<phase>/$ARGUMENTS-*.md`. If there is none, stop and say so.
3. Check, and report each result:
   - the specification's `status` is `ready` or `in-progress`;
   - every package in `depends_on` is settled (D-114 item 1, with D-121 and D-122 item 1): its status is `done`, or it is `in-review` and its front matter's `pending` lists only `try-out` and checks that wait for a hosted server, each written `go-live check V<n>` (D-145, D-219: such a check never holds back later work; it is run with B1.20, if the owner orders hosting). A dependency `in-review` whose `pending` lists anything else (such as `[check V13]` or `[try-out, check V13]`), or that has no `pending`, is not settled. `just next-package` applies the same rule;
   - every item in `human_inputs` that is needed before the first step is available.
4. If any check fails, stop. Tell the owner what is missing. Change nothing.
5. If the status is `in-progress`, open the log at `docs/records/<phase>/$ARGUMENTS.log.md`, read its tasks and session notes, and continue from the first unticked task. Skip to section 4 below.
6. Confirm a green pipeline run on the current commit of main, or run the quick tests once with `just test` (D-066, D-131). For B0.1 itself, where nothing is built yet, run `python tools/pack-check/pack_check.py` instead. If the repository is not in a working state, report it and fix that first.

## 1. Understand

1. Read the specification in full.
2. Read only the plan sections listed under `plan_refs`, and the specification's section for the module at hand (D-150 P6). Read `docs/decisions/index.md`, then open in `docs/decisions/decision-log.md` only the records the specification cites or that bear on the work (D-150 P2). Do not read the rest of `docs/core-build-plan/`.
3. Read `docs/process/engineering-rules.md`.
4. Look at the code and tests the package touches. Use a subagent for wide searches.
5. Create the log from `docs/process/templates/work-log.md` at `docs/records/<phase>/$ARGUMENTS.log.md`.
6. Fill in "Understanding": the goal in two or three sentences, and anything in the specification that looks wrong, contradictory or impossible.
7. Write every open question under "Questions and answers". **Ask the owner all of them now, in one message, in plain words.** Wait. Record the answers.

## 2. Plan

1. Fill in "Plan" in the log: design, files, libraries with the licence of each read on its own page today, and how each acceptance check will be run.
2. Fill in "Tasks": small tasks in order, each naming the requirements and checks it serves. Every R and every V in the specification must be covered. Say so explicitly, with a table if needed.
3. Fill in "Risks".
4. **Plan review, one pass (D-149, after gstack's engineering plan review).** Before presenting, check the plan once, and write the result under "Plan": the data flow end to end (who calls what, where each value is computed, where it is stored); each input's edge cases and failure paths; that every R and V has a test named; and what could be left out. The session does this itself: no extra agent and no outside model, and it is not repeated.
5. Present the plan to the owner in plain language: what will be built, in what order, what he will be asked for, and what he will be able to try at the end.
6. **Stop and wait for approval. This is gate G1.** Write no product code before it. Record the approval and its date in the log.

## 3. Tests first

1. Create the branch `wp/$ARGUMENTS-<short-name>`.
2. Set the specification's `status` to `in-progress`. Update the status file.
3. Write the tests and fixtures for the acceptance checks, from the specification's test data. Where a value comes from the owner, use exactly his value.
4. Run them. Confirm each fails because the feature is missing. Paste the failing run into the log under "Tests failing first". This is gate G2.
5. Commit.

## 4. Build

1. Work through the tasks in order. After each: run the relevant tests, format, lint, commit with a message such as `$ARGUMENTS T3: <task>`, and tick the task in the log.
2. One pull request per module (or one for modules that change the same crate, D-150 P7), opened when the module's work is complete and tested, with its agent tool and skill beside each new command (agent parity, D-150): run once in the session's own machine `just test-module <id> --own`, the module's own browser files, format, lint and type check, then push; the dependents run in the complete suite on GitHub (D-150 P4), once, and green there means done. Put all faults of one module from one try-out sitting into one pull request. The log and status changes ride in that pull request (D-131).
3. A fresh review (a new subagent) for each pull request that changes the Rust core, the server, data and migrations, security or sign-in; at most two rounds. Other pull requests wait for the package's close review (D-131).
4. Browser tests start from a prepared model (`openPrepared` in `apps/web/tests/canvas.ts`, models in `apps/web/tests/fixtures/`, `just record-fixtures` after a command changes) unless they test a tool's own clicks, drags or typing, or are a try-out walk (D-131). New browser test files go in `apps/web/tests/walks/`, `tools/` or `screens/`, as R32 of B0.18 lists them.
5. Stay inside the specification's scope and `paths`. Put other ideas in the backlog of the status file.
6. If a stop condition in `docs/process/development-workflow.md` is met, stop, record it in the log and the status file, set the package to `blocked` if needed, and tell the owner.
7. When every task is ticked and local checks pass (gate G3), tell the owner the package is ready for `/wp-verify $ARGUMENTS`.

## Before the session ends

Follow `docs/process/session-protocol.md`: commit, update the log's session notes, update the status file with a hand-off note, and report to the owner what was done, what was checked, what is not done and what he needs to do.

## Never

- Never weaken, skip or delete a test or a check.
- Never mark anything done without running its check in this session.
- Never continue past a stop condition.
- Never start a second package.
