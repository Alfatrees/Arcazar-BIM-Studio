---
id: TPL-DECISION
title: "Template: decision record"
type: template
status: approved
owner: Prakash
updated: 2026-12-06
summary: "The format of one entry in docs/decisions/decision-log.md."
read_when: "Recording a decision."
---
# Template: decision record

A decision is recorded when a choice was made between real alternatives, when a rule or a check changes, when a library is added outside the register, or when a specification is changed after work began. Add the entry at the end of `docs/decisions/decision-log.md`. Never edit an old entry: add a new one that supersedes it.

```markdown
## D-<next number>: <the decision in one line>

| | |
| --- | --- |
| Date | <YYYY-MM-DD> |
| Status | <accepted | superseded by D-NNN> |
| Raised in | <work package or conversation> |
| Approved by | <Prakash, or "within the package's own scope"> |

**Context.** <What had to be decided, in two or three sentences.>

**Decision.** <What was chosen.>

**Alternatives considered.** <Each with one line on why it was not chosen.>

**Consequences.** <What this makes easier, what it makes harder, what must be revisited and when.>
```

## Who approves

| Kind of decision | Approver |
| --- | --- |
| Anything that changes an engineering rule, a check, an expected value, a licence group, scope or cost | The owner |
| A choice inside a package that the specification leaves open | The session, recorded for the review |
