---
id: TPL-WORK-PACKAGE
title: "Template: work-package specification"
type: template
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Copy this to docs/specs/<phase>/<id>-<short-name>.md when a phase is planned. Replace everything in angle brackets."
read_when: "Running /phase-plan."
---
# Template: work-package specification

Copy from the line below. The front matter block inside the code fence becomes the front matter of the new file.

```markdown
---
id: <B1.3>
title: "<Short name of the package>"
type: work-package
phase: <B1>
status: draft            # draft → ready when the owner approves the specification
owner: Prakash
updated: <YYYY-MM-DD>
summary: "<One line: what exists when this is done>"
depends_on: [<ids that must be done first>]
blocks: [<ids waiting on this>]
parallel_with: [<ids that can be built at the same time>]
languages: [<rust, typescript, python>]
paths: [<folders this package may change>]
plan_refs:
  - "<docs/plan/NN-file.md § section number and name>"
human_inputs:
  - "<what the owner must supply, and by which step>"
plan_approval: required
human_acceptance: <required | not-required>
estimate: "<range in weeks. An estimate, not a deadline>"
---
# <id> <Title>

## 1. Goal
<Two or three sentences. What a user or a later package can do when this is done.>

## 2. Context
<Where this sits in the architecture. What exists already. What comes after.>

## 3. Scope
### In scope
- <…>
### Out of scope
- <… and the package or phase where it belongs>

## 4. Deliverables
| No. | Deliverable | Where |
| --- | --- | --- |
| D1 | <…> | <path> |

## 5. Interfaces
<The public functions, commands, routes, tools or screens this package adds, with inputs, outputs, units and errors. Enough for a dependent package to be written against it.>

## 6. Requirements
| No. | Requirement | Verified by |
| --- | --- | --- |
| R1 | <One testable statement> | V1 |

## 7. Acceptance checks
| No. | Check | How it is run | Passes when |
| --- | --- | --- | --- |
| V1 | <…> | <command or procedure> | <exact criterion, with numbers and tolerances> |

## 8. Test data
<Fixtures with their expected values and where each came from. Mark any that the owner supplies.>

## 9. Steps
<The order of work, as numbered steps. Each names the requirements it covers. The session turns these into tasks in its log.>

## 10. Risks and decisions to record
| Risk or open choice | Default | Record a decision when |
| --- | --- | --- |

## 11. Done when
- [ ] Every requirement R… is met.
- [ ] Every check V… passes, with evidence in the log.
- [ ] <package-specific items>
- [ ] The definition of done in `docs/process/quality-gates.md` is met.
```

## Rules for writing a specification

1. Every requirement is one sentence that can be tested, and names the check that tests it.
2. Every check states how it is run and the exact pass criterion. "Works correctly" is not a criterion.
3. Expected numbers come from a formula or from the owner's hand calculation, and the source is stated.
4. Scope lists what is out as carefully as what is in.
5. `plan_refs` lists the smallest set of plan sections that covers the package.
6. A package is sized to finish in a few sessions. If its steps number more than about fifteen, split it.
7. The specification says what and how well. It leaves the how to the plan in the log, except where an interface or a library is already decided.
