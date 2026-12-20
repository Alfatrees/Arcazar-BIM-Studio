---
id: TPL-WORK-LOG
title: "Template: work-package log"
type: template
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Copied to docs/records/<phase>/<id>.log.md by /wp-start. The single working record of a package."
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

<Kept short: aim under 30 KB. Evidence is a command and its result, or a GitHub run number; no narrative (D-150 P3).>

## 1. Understanding
<The goal restated in two or three sentences. Anything in the specification that looks wrong or unclear.>

## 2. Questions and answers
| No. | Question | Answer | Answered by | Date |
| --- | --- | --- | --- | --- |

## 3. Plan
### Design
<A few paragraphs: the approach, the main types and functions, how the pieces fit.>
### Plan review (one pass)
<Data flow end to end; each input's edge cases and failures; a test named for every R and V; what could be left out (D-149).>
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
| Date | Decision | Reason | Decision record (only if D-150 P1 calls for one) |
| --- | --- | --- | --- |

## 7. Evidence
### Tests failing first (gate G2)
<Command and output.>

### Acceptance checks (gate G4)
| Check | Command or procedure | Result | Evidence |
| --- | --- | --- | --- |
| V1 | | pass / fail | <output pasted below, or a file path> |

<For a check run in the pipeline: the run number and the test's name. Paste only what the pipeline cannot show (a try-out, a judgement by eye), briefly.>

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
- Retro (D-149): <what shipped; test health; folder size after `just clean-local`; what cost many tokens or rounds; one step to keep or drop>

## 10. Session notes
<One short entry per pull request: date, number, what it does, local checks, pipeline run and result. One entry at each session end: where it stopped (D-131).>
```
