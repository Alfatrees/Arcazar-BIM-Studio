---
name: phase-plan
description: Plan a build phase. Turns the phase brief into one detailed specification per work package, against the code as it now stands, for the owner to approve. Used once at the start of each phase after Release 1 (B1), which is already specified.
argument-hint: "<phase, for example B2>"
disable-model-invocation: true
metadata:
  pack-id: SKILL-PHASE-PLAN
  type: skill
  owner: Prakash
  updated: "2027-01-02"
  decision: "D-125 item 3 (the phase gate, approved by the owner on 2026-12-14); D-219 (who checks, 2027-01-02)"
---
# Plan phase $ARGUMENTS

This writes specifications. It writes no product code.

## 1. Preconditions. Stop if any is not met.

1. The phase before has passed its **phase gate** (D-118 item 3, D-219; rule 14 of `docs/core-build-plan/12-phases-and-packages.md` § 12.2, applied here by rule 10). Its status file must show all three, with evidence:
   1. every package of that phase is `done`, or waits only for a check that needs a hosted server or a key;
   2. its exit test has passed;
   3. no serious fault is open. Claude ran the exit test and the sittings on real work. A note "owner's review later" holds nothing back.

   If any of the three is missing, refuse. Write no specification for this phase. Tell the owner which condition is not met.
2. `docs/phases/$ARGUMENTS.md` exists.

## 2. Read

1. `docs/phases/$ARGUMENTS.md` in full.
2. The plan sections the brief lists under `plan_refs`. Use one subagent per plan file, and ask each for what the phase must deliver from that file, with section numbers.
3. `docs/decisions/decision-log.md` and the backlog of the previous phase's status file.
4. The code as it stands: the crates, services and screens the phase will extend, and their public interfaces. Use subagents.
5. `docs/process/templates/work-package.md`, including its rules for writing a specification, and two existing specifications in `docs/specs/B1/` as examples of the standard expected.

## 3. Check coverage before writing

1. List every capability the plan gives this phase: the row for the phase in `docs/core-build-plan/12-phases-and-packages.md` § 12.2 "What each phase builds, in full", and the items for the phase in § 12.4.
2. Map each capability to a module of the phase in `docs/core-build-plan/14-modules.md` § 14.4, then to a work package in the brief's outline. A capability that fits no module needs the map amended first, with the owner's approval. Every capability must land in a package. Show the owner the table.
3. Propose any split or merge of packages, with the reason. A package may not be dropped without the owner's decision.
4. List what the owner must supply, and by when. Ask every question now, in one message. Wait for the answers.

## 4. Write the specifications

For each work package, write `docs/specs/$ARGUMENTS/<id>-<short-name>.md` from the template, with status `draft`:
1. Requirements that are single testable statements, each naming its check.
2. Acceptance checks with how each is run and an exact pass criterion.
3. Test data whose expected values come from a formula, shown, or from the owner. Compute every expected value with a script and keep the script. Never write a real bye-law value, rate or code clause from memory.
4. `modules`, naming the modules of `docs/core-build-plan/14-modules.md` the package builds or changes, each with a full contract card under Interfaces, written against the code that exists (D-076). A module the map lacks is added to the map first, with the owner's approval.
5. `plan_refs` as the smallest set of plan sections that covers the package.
6. `depends_on`, `blocks` and `parallel_with` that form no cycle.
7. A package sized for a few sessions. Split one that has more than about fifteen steps.

## 5. Check the set

1. Every capability from step 3 is covered by at least one requirement. Show the table again, now with requirement numbers.
2. Every engineering rule that applies is reflected in a requirement or a check.
3. The self-audit gains checks for what this phase builds, and the leak test and the evaluation suite are extended, each in a named package.
4. The phase exit test in the brief can be passed by the packages as specified.
5. Run `just pack-check` and fix every error it reports.

## 6. Hand to the owner

1. Fill in `docs/status/$ARGUMENTS.md` from `docs/process/templates/phase-status.md` (the file already exists as a placeholder; keep its pointer to the phase gate). Keep "Owner inputs, dated" as the first section, filled with every input the owner must supply and the date each is needed by (§ 12.5, D-125 item 3).
2. Update `docs/phases/$ARGUMENTS.md`: set its status to `ready`, and replace the outline table's entries with links to the specifications.
3. Give the owner a plain-language summary of each package: what it delivers, what he must supply, what he will try at the end, and the estimate.
4. Wait for his approval. Then set each specification's status to `ready`, and commit on a branch `plan/$ARGUMENTS` through a pull request.

## Never

- Never start building in the same session.
- Never copy a specification from an earlier phase without checking it against the present code.
- Never lower a standard set in `docs/process/`.
