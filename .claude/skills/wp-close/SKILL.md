---
name: wp-close
description: Close a work package after it is verified and accepted. Reconciles the specification with what was built, updates the register, decision log and status, and merges the branch.
argument-hint: "<work package id, for example B0.2>"
disable-model-invocation: false
metadata:
  pack-id: SKILL-WP-CLOSE
  type: skill
  owner: Prakash
  updated: "2027-01-02"
  decision: "D-125 item 3 (try-out and phase gate, approved by the owner on 2026-12-14); D-219 (who checks, 2027-01-02)"
---
# Close a work package: $ARGUMENTS

Follow `docs/process/development-workflow.md`, step 7.

## 1. Preconditions. Stop if any is not met.

1. The specification's status is `in-review`.
2. The log's evidence table has a pass for every acceptance check: a green pipeline run on the verified commit, or a run in the verification session (D-131).
3. The pipeline is green on the branch.
4. The review has no open finding.
5. Owner acceptance is recorded where the specification requires it. A note "owner's review later" in the status row holds nothing back (D-219).
6. **The try-out.** For a package that changes a screen, the log records either a passed try-out (Claude's browser try-out under D-121 item 1, or the owner's own) or the owner's written waiver for this package. A passed try-out means every step of the script could be done and no critical or high fault is open in the package's own scope. If neither is recorded, refuse to record "done": the package stays `in-review`, and say what is missing (D-107, D-121 item 1, D-125 item 3).
7. Every item of the specification's "Done when" list can be ticked. Tick them now, one by one, checking each.

## 2. Reconcile

1. Compare what was built with the specification, section by section: deliverables, interfaces, requirements.
2. Where they differ for a good reason that the owner has agreed, update the specification to describe what exists, and add a decision record. Where they differ without agreement, stop and ask.
3. Never change an acceptance check or an expected value at this step.
4. Fill in "Reconciliation" in the log.

## 3. Update the records

1. `docs/libraries.md`: every library added or upgraded, with version, licence and route out.
2. `docs/decisions/decision-log.md`: a record only for what D-150 P1 names (architecture and data formats, security and isolation, licences, the owner's product choices, a change to a test or check, process); other choices stay in the log. Then run `just decision-index`.
3. `CLAUDE.md`: only if a command or a rule every session needs has changed. Keep it under 200 lines.
4. Set the specification's `status` to `done` and its `updated` date. Set the log's `status` to `done`.
5. `docs/status/<phase>.md`: set the package to `done`, clear its hand-off note, add what the next packages should know, and list which packages can now start.
6. **Retro, five lines in the log (D-149, after gstack's retro).** What shipped (pull requests); test health (counts, any test that was flaky); folder size after `just clean-local`; anything that cost many tokens or many rounds; one process step to keep or to drop, by what it caught ("delete what loses"). No new check is added by a retro: a change to the process goes to the owner as a proposal.
7. Run `just clean-local`: old helper copies, old build copies and finished branches go; it removes only what is saved elsewhere.
8. Run `just pack-check`. Until work package B0.1 has added that command, run `python tools/pack-check/pack_check.py` from the repository root. Fix every error it reports.

## 4. Merge

1. Open a pull request from the package's branch with a summary: what was built, the checks and their results, the decisions. Run nothing again locally (D-131).
2. Confirm the pipeline is green on the pull request.
3. Merge, and delete the branch.

## 5. Report to the owner

In plain words: what now exists and how to try it, what was checked, what was decided, what is in the backlog, and which package comes next.

## 6. The last package of a phase

If this was the last package of the phase, the phase does not end here. It ends only at its phase gate (D-118 item 3, D-219; rule 14 of `docs/core-build-plan/12-phases-and-packages.md` § 12.2). Write in `docs/status/<phase>.md`, and tell the owner, what the gate still needs:

1. every package of the phase is `done`, or waits only for a check that needs a hosted server or a key;
2. the phase's exit test, in `docs/phases/<phase>.md`, has passed;
3. no serious fault is open. Claude runs the exit test and the sittings on real work; the owner may look at any time.

For each, say whether it is met and what is missing. Do not start the next phase, and do not run `/phase-plan` for it, until the gate has passed. Faults found in a sitting are fixed in the same or the next session, inside their module, with a test.
