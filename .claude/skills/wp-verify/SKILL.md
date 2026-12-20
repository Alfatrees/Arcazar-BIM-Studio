---
name: wp-verify
description: Verify a work package. Runs every acceptance check in its specification in this session, records the evidence in its log, and runs the independent review with a fresh subagent.
argument-hint: "<work package id, for example B0.2>"
disable-model-invocation: false
metadata:
  pack-id: SKILL-WP-VERIFY
  type: skill
  owner: Prakash
  updated: "2026-12-06"
---
# Verify a work package: $ARGUMENTS

Follow `docs/process/development-workflow.md`, steps 5 and 6, and `docs/process/quality-gates.md`.

## 1. Preconditions

1. The specification's status is `in-progress`, and every task in the log is ticked. If not, stop and say what is left.
2. The working tree is clean and on the package's branch.

## 2. Run every acceptance check (gate G4)

1. Do not run the suite again. The evidence for every check implemented by a test is the green pipeline run on the commit being verified: record its run number (D-066, D-131). Run `just check` locally only when the pipeline is unavailable; after a failure, `just check --failed` runs only what failed.
2. Go through the specification's "Acceptance checks" table from the first row to the last. For each check:
   - if a test implements it, name the test and cite the green pipeline run; otherwise (a try-out, a check judged by eye or by the owner, a timing check the pipeline cannot run) run it exactly as the "How it is run" column says, in this session;
   - compare with the "Passes when" column;
   - record in the log's evidence table: the command or procedure, pass or fail, and where the output is;
   - paste the output under a heading with the check number and today's date, or save the file or screenshot and give its path.
3. A check that cannot be run is a failed check. Record why.
4. For a number, show the expected value, the actual value and the tolerance.
5. Do not summarise a result you did not see. Do not reuse a result from an earlier session, except a pipeline run on the verified commit.

## 3. If any check fails

1. Do not change the check or its expected value.
2. Fix the code, add a test that reproduces the failure if none exists, and run again the failed check and the tests of what the fix touched (tiers 1 and 2). Do not run the whole table again: the pipeline runs everything on the pull request (D-066). An intermittent failure is first reproduced with repeats (`quality-gates.md`).
3. After three failed attempts at the same check, stop. Record what was tried in the log, set the package to `blocked`, and ask the owner.
4. If you believe the check itself is wrong, stop and ask the owner. Follow "When the specification is wrong".

## 4. Pipeline

Push the branch. Wait for the pipeline. Record its run and result in the log. A red pipeline is a failed gate.

## 5. Independent review (gate G5, first part)

1. Set the specification's `status` to `in-review`. Update the status file.
2. Start a fresh subagent. Give it only: the specification, the diff of the whole package against main (every merged pull request of the package), and `docs/process/engineering-rules.md`. Do not give it the log. This close review is the one review of the package's small screen fixes and documents (D-131). One round, done well, then a short check that the fixes hold; a second full round only where the package changes security or project isolation (D-150 P5). What is left becomes a backlog item or a question to the owner.
3. Ask it three questions, and to answer each with evidence from the diff:
   - Is every requirement R and every check V in the specification met by this change? List any that is not.
   - Does the change break any engineering rule? List each, with the file and line.
   - Does the change contain anything the specification did not ask for?
   Tell it to report gaps in correctness only, not style, and to say "none found" where that is true.
4. Record every finding in the log under "Review".
5. Fix each finding, or record why it is not a defect. Re-run the affected checks and record the new evidence.

## 6. Owner acceptance (gate G5, second part)

If the specification says `human_acceptance: required`:
1. Give the owner the exact steps to try the result, in plain words, with the link or command to open it. Use the steps in the specification where it gives them.
2. Wait for his answer. Record his words and the date in the log.
3. What he asks to change becomes review findings. Resolve them and return to section 2.

## 7. Report

Tell the owner: which checks passed, with a one-line result for each, what the review found and how it was resolved, and that the package is ready for `/wp-close $ARGUMENTS`. If anything is not passing, say so first.
