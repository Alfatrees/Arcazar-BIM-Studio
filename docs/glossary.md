---
id: GLOSSARY
title: "Glossary"
type: glossary
status: living
owner: Prakash
updated: 2026-12-06
summary: "Terms used across the pack."
read_when: "A term in a specification is unclear."
---
# Glossary

| Term | Meaning |
| --- | --- |
| Work package | The unit of development: one specification, one branch, one log, closed by passing every acceptance check. |
| Acceptance check | A numbered check in a work package (`V1`, `V2`, …) with a command or procedure and a pass criterion. |
| Quality gate | One of six points (`G0` to `G5` and the phase exit) that a package must pass in order. |
| Core | The Rust code that holds the project model and does every calculation. Runs in the browser as WebAssembly and on the server through Python. |
| Geometry layer | Our own interface over third-party geometry libraries. Application code calls the interface, never the library. |
| Command | One small instruction that changes the model, such as "move wall W-12 by 0.5 m". Every change is a command in the project history. |
| Option | A branch of a project's history holding an alternative design. |
| Sketch object | A bubble, box, free shape, stroke or note on the concept canvas that is not yet a building element. |
| Promote | Turn a sketch object into a zone, block or room. |
| Rule sheet | The table of values that decide what may be built on a plot: setbacks, FAR, coverage, height, parking. Each value has a clause, a source and a status. |
| Rule sheet status | `verified` (checked by us), `community` (confirmed and shared by a user), `confirmed` (confirmed by the user, private), `unverified` (researched by the AI only). |
| Rule engine | Core code that applies a rule sheet to a plot and returns the buildable envelope and permissible area. |
| Composition | The list of components that makes up an element type, each with a role, material, size rule and quantity formula. |
| Context pack | The compact set of facts assembled fresh for each agent turn from one project only. |
| Project isolation | The guarantee that nothing in one project can be read or written from another. |
| Self-audit | Checks the application runs on its own output and health, in the background, after every run, save and export. |
| Fix and report | The button on an issue that starts diagnosis, repair, re-audit and a logged report. |
| Leak test | An automated test that fails if data planted in one project can be reached from another. |
| Reference site | A real plot with a hand calculation of its envelope and permissible area, used as a test. |
| Decision record | An entry in `docs/decisions/decision-log.md` stating a decision, its reason and what it replaces. |
