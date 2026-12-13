---
id: RULE-DOCS
title: "Rules for the documents in docs/"
type: rule
status: approved
owner: Prakash
updated: 2026-12-06
summary: "Loaded when working in docs/. Who may change which document, and how."
paths:
  - "docs/**"
---
# Documents

- `docs/core-build-plan/` is the approved plan. Do not edit it. If it is wrong or out of date, tell the owner.
- `docs/process/` changes only with the owner's approval and a decision record.
- A specification in `docs/specs/` is the contract. During a package it changes only through "When the specification is wrong" in `docs/process/development-workflow.md`. At close, reconcile it with what was built.
- The log of a package is the only working document. Do not create other planning files, notes or summaries.
- `docs/status/<phase>.md` is updated at the end of every session.
- `docs/decisions/decision-log.md` only grows. Never edit an entry: add one that supersedes it.
- `docs/libraries.md` is updated in the same change that adds or upgrades a library.
- Every Markdown file starts with front matter carrying the keys its type needs, listed in `docs/00-START-HERE.md`. Set `updated` whenever you change a file.
- Write for the owner in plain words and short sentences. He is an architect, not a programmer.
- Paths in backticks must exist, unless marked as created by a later package.
