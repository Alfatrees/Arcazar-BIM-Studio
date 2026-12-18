---
id: TPL-WORK-LOG
title: "Template: work-package log"
type: template
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Copied to docs/specs/<phase>/logs/<id>.log.md by /wp-start. The single working record of a package."
read_when: "Running /wp-start."
---
# Template: work-package log

Copy from the line below.

```markdown
---
id: <B0.2>-LOG
title: "Log: <B0.2 Geometry layer>"
type: work-log
phase: <B0>
package: <B0.2>
status: in-progress
owner: Prakash
updated: <YYYY-MM-DD>
branch: wp/<B0.2-geometry-layer>
---
# Log: <id> <title>

## 1. Understanding
<The goal restated in two or three sentences. Anything in the specification that looks wrong or unclear.>

## 2. Questions and answers
| No. | Question | Answer | Answered by | Date |
| --- | --- | --- | --- | --- |

## 3. Plan
### Design
<A few paragraphs: the approach, the main types and functions, how the pieces fit.>
### Files
| File | New or changed | Purpose |
| --- | --- | --- |
### Libraries
| Library | Version | Licence | Purpose | Already in the register |
| --- | --- | --- | --- | --- |
### How each check will be run
| Check | Test or procedure |
| --- | --- |

**Plan approved by the owner:** <date, or "not yet">

## 4. Tasks
- [ ] T1 <task> (R1, V1)
- [ ] T2 <task> (R2, V1)

## 5. Risks
| Risk | Choice made | Decision record |
| --- | --- | --- |

## 6. Decisions
| Date | Decision | Reason | Recorded in decision log as |
| --- | --- | --- | --- |

## 7. Evidence
### Tests failing first (gate G2)
<Command and output.>

### Acceptance checks (gate G4)
| Check | Command or procedure | Result | Evidence |
| --- | --- | --- | --- |
| V1 | | pass / fail | <output pasted below, or a file path> |

<Pasted outputs, each under a heading with the check number and the date.>

### Pipeline
<Link or run number, and result.>

## 8. Review (gate G5)
| No. | Finding | Resolution |
| --- | --- | --- |

**Owner acceptance:** <date and words, or "not required">

## 9. Reconciliation
- Specification updated: <yes, with what changed / no change needed>
- Libraries register updated: <yes / not applicable>
- Decision log updated: <entries>
- CLAUDE.md updated: <yes, with what / not needed>

## 10. Session notes
<One short entry per pull request: date, number, what it does, local checks, pipeline run and result. One entry at each session end: where it stopped (D-131).>
```
