---
id: TPL-PHASE-STATUS
title: "Template: phase status file"
type: template
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Copied to docs/status/<phase>.md when a phase starts. The first file every session reads."
read_when: "Running /phase-plan."
---
# Template: phase status file

Copy from the line below.

```markdown
---
id: STATUS-<B1>
title: "Status: phase <B1 name>"
type: status
phase: <B1>
status: living
owner: Prakash
updated: <YYYY-MM-DD>
summary: "Live state of the phase. Read first in every session."
---
# Status: <phase and name>

**Phase state:** <not started | in progress | exit test pending | complete>
**Current package:** <id, or "none">

## Work packages
| Id | Package | Status | Depends on | Branch | Last update |
| --- | --- | --- | --- | --- | --- |

## Hand-off notes
<One block per package in progress, in the format given in docs/process/session-protocol.md.>

## Waiting on the owner
| No. | What is needed | For package | Asked on |
| --- | --- | --- | --- |

## Open questions
| No. | Question | Raised by | Date |
| --- | --- | --- | --- |

## Backlog
Ideas and improvements that are outside the current packages. Reviewed at the phase exit.
| No. | Item | Raised in | Suggested phase |
| --- | --- | --- | --- |

## Phase exit test
| Step | Result | Date | Evidence |
| --- | --- | --- | --- |
```
