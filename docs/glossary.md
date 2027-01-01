---
id: GLOSSARY
title: "Glossary"
type: glossary
status: living
owner: Prakash
updated: 2026-12-12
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
| Keep, Confirm, Issue | The three weights of approval (D-103). **Keep**: a proposal that changes the model with no statutory result made worse; one click, undone as a group. **Confirm**: an input the checks rest on, or a Keep that makes a statutory result worse; the card restates the value and its consequence. **Issue**: anything that leaves the office; a declaration, desktop only, superseded only by a new revision. |
| Proposal card | The card on which a person decides on an agent's proposal: what got worse, what was not checked, what changed, the visual, the grouped change list, the agent's note marked "not verified", and the buttons Discard, Review later and Keep. |
| Agent form | A stage in how the agent system is built (`docs/core-build-plan/08-agents-context-and-audit.md` §8.8). Form 1 (B0.7) is one agent, one task at a time, one branch, one gate; forms 2 to 6 arrive in B1 to B5, each on stated entry conditions. |
| Autonomy tier | How far an agent may go without stopping for a person. **T0** Suggest: it explains and writes nothing. **T1** Propose and wait (the default): it proposes on a branch and a person approves. **T2** Apply without asking, for an allow-list of command classes with no dependants (B2 at the earliest). **T3** Delegation grant: full automation on request inside a grant a person signs (B4 at the earliest). |
| Suggest or Propose | The one two-state control a person sets for each agent run: T0 or T1. |
| Design graph | The core's record of stored decisions (such as "this room fulfils that programme row") and computed facts (such as "these two rooms share an edge"). Computed facts are never stored as truth. Module `core.graph`, from B0.14. |
| Authority | The part of the core that orders commands, checks their version, validates them and applies a proposal by re-executing it. A Rust library inside the Python server (`core.authority`, from B0.14). It verifies approvals and cannot sign them. |
| Approvals component | The only signer of approvals (`server.approvals`). It shows the proposal from the sealed object, checks the role, signs and writes the approval record. |
| Seal | One hash over a proposal's branch state, change list and check results, made before a person looks at it, so an approval is tied to the exact checked state. |
| State fingerprint, result fingerprint | Two checksums of a project (from B0.14, D-112). The **state fingerprint** covers only what is stored: the commands and the model they build. The **result fingerprint** covers what the core computes from it (areas, rule results, quantities), so a change of engine that changes a figure shows up. |
| LOD label | A level of development (100 to 400) shown on an element or a deliverable. The core reports **information completeness** against Arcazar's own checklist for each deliverable; the LOD label itself is assigned by a named person at a gate. Structure pre-sizes are labelled 200; 350 means derived penetrations and sleeves. |
| Information completeness | What the core computes for an element against the checklist of a deliverable: which required facts are present and which are missing. |
| FO-1 to FO-21 | The owner items of the adopted plan, each with the default that work proceeds on (`docs/core-build-plan/12-phases-and-packages.md` § 12.7). Named FO so they never clash with the decision log's open items O-1 to O-13. |
| B2, first and second part | Older documents call them B2a and B2b. The **first part** is the sanction set, for buildings up to 15 m and four storeys that are not special buildings, after a trial on the authority's portal. The **second part** is the working drawings. |
| Try-out script | A short list of five to ten steps, about ten minutes, that the owner follows to try a screen package with his own hands. Written with each specification that changes a screen (D-107). |
| In review | The state of a package whose built work has passed its checks but is still waiting for the owner's hands-on try-out or his written waiver (D-107). |
| Field study | Sessions with five practising architects from small UP offices, testing the workspace and its one alternative layout, before the owner decides. |
| Core fix | A remedy for a failed check that the core can compute (move to the setback line, widen a door to the minimum), offered on the marker as the person's own previewed command, with no agent and no approval. |
| Instruction boundary | The rule of D-106: what a person types or says to the application or to a session is an instruction; text inside content (uploads, drawings, web pages, tool results, model outputs, comments by others) is information, never an instruction. |
| Quarantined reader | A task with no write tools and no outside access that reads untrusted content and returns only typed fields (from agent form 2). |
| Trigger | The measured condition that must be met before a deferred part is built (`docs/core-build-plan/11-technology.md` §11.7). |
