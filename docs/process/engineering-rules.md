---
id: PROC-ENGINEERING
title: "Engineering rules"
type: process
status: approved
owner: Prakash
updated: 2027-01-02
summary: "The rules every change obeys: architecture, the three languages, libraries and licences, data and isolation, testing, security and performance budgets."
read_when: "Before any design choice in a work package, and during the independent review."
---
# Engineering rules

Rules marked **[checked]** are enforced by the pipeline once work package B0.1 is done. The others are enforced by the independent review. A rule is changed only through a decision record approved by the owner.

## 1. Architecture

1. **Four layers, each calling only the one below:** applications → agent layer → project core → geometry layer.
2. **The core knows nothing about the screen.** The browser, the Python server and the tool server call it through the same commands and queries.
3. **Three languages, each in its place.**

| Language | Does | Never does |
| --- | --- | --- |
| Rust | Geometry, the project model, commands and history, rules, quantities | Screens, network calls, anything tied to one platform |
| TypeScript | Screens, drawing to the graphics card, input | Any calculation of geometry, area, rule result or quantity |
| Python | Server, sign-in, jobs, agent service, self-audit and repair, documents | Any calculation of geometry, area, rule result or quantity. It calls the core. |

4. **A language model never produces geometry or numbers.** It chooses tools and parameters. The core computes. Every figure shown to a user comes from the core.
5. **Shared data shapes are defined once** and generated for the other languages. Hand-written copies of a shape in two languages are a defect. **[checked]** from B0.3.
6. **Folder layout** follows `docs/core-build-plan/11-technology.md`, section 11.6. A new top-level folder needs a decision record.

## 2. The model

1. **Identities never change.** Every object has a permanent identity that survives regeneration, undo, options and export.
2. **Geometry is rebuilt from parameters, never edited in place.**
3. **A dependency graph from the start.** Only what depends on a change rebuilds.
4. **The same commands always give the same model.** No clocks, random numbers, hash-map ordering or floating-point shortcuts that differ between the browser and the server may influence a result.
5. **Every command carries a format version** and an upgrade step from each earlier version.
6. **Saved states at intervals,** so a long history opens quickly.
7. **One expression engine** for parameters and quantity formulas.
8. **Units.** Lengths are stored in metres as 64-bit floating-point numbers. Angles are stored in radians. Display units and rounding are applied only at the edge, by one shared function.
9. **One tolerance policy.** The geometry layer defines the tolerances in `quality-gates.md`. No other code compares coordinates with its own tolerance.

## 3. Libraries and licences

1. **Licence groups. [checked]**

| Group | Licences | Condition |
| --- | --- | --- |
| Allowed | MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC, BSL-1.0, Zlib, Unicode, CC0-1.0, 0BSD, PSF-2.0 | None |
| Allowed, isolated | MPL-2.0 | Used unmodified, kept as a separate file or package |
| Allowed, fonts only | OFL-1.1 | Fonts embedded in the application and in documents |
| Server only | LGPL | Used unmodified as a library on the server. Never sent to the browser or a phone. |
| Never | GPL, AGPL, SSPL, any "non-commercial" or "source-available" licence | No exception |

   A licence not in this table is treated as "Never" until the owner approves it in a decision record.
2. **No Forma source code**, from any version. Do not open, read, clone or search that repository. **[checked]** by the forbidden source scan.
3. **Every library sits behind our own interface.** Only the wrapper module imports it. **[checked]** by an import rule per language.
4. **The register.** Every direct dependency is listed in `docs/libraries.md` in the same change that adds it. **[checked]**
5. **Pinned versions.** Lock files are committed. An upgrade is its own change, with the complete suite re-run.
6. **Before adding a library,** record in the work-package log: what it is for, its licence as read on its own repository, its last release, who else uses it, and the route out if it fails. Prefer a library already in the register.
7. **Our tests decide.** A library is accepted when it passes our reference set. Critical 2D results are cross-checked against Clipper2.
8. **Notices.** The licence notices of shipped libraries are collected by the build and shipped with the application.

## 4. Data and isolation

1. **Every record carries its account and its project.** A table without both needs a decision record.
2. **The database enforces separation,** not only the application code: row-level security on every project table, with the account and project set per connection from the signed-in session.
3. **A tool or an agent run is bound to one project by the server.** The AI model never supplies a project or account identifier.
4. **Files** are stored under a path per account and per project.
5. **Caches and search indexes** are keyed by project.
6. **Text inside an imported file is data,** never an instruction to an agent.
7. **Migrations** are forward-only files in `infra/`, each tested on a copy of the previous schema.
8. **The leak test runs on every change. [checked]** from B0.4.

## 5. Testing

1. **Tests first.** The acceptance tests of a work package exist and fail before its code is written.
2. **No skipped, ignored or commented-out tests** on the main branch. **[checked]**
3. **A test is never weakened to pass.** Changing an expected value needs the owner's approval and a decision record.
4. **Every defect found gets a test that reproduces it** before it is fixed.
5. **Numbers are tested against formulas or hand calculations,** never against the output of the code under test.
6. **Deterministic tests.** Randomised tests print their seed and can be replayed from it.
7. **Fixtures live in `tests/`** with a note on where each came from.

## 6. Code

1. **Small modules.** A Rust crate, a React feature folder or a Python package does one thing and can be built and tested alone.
   - Every module is in the plan's map (`docs/core-build-plan/14-modules.md`), with a contract card in the specification that builds it. Every source file belongs to one module in `tools/modules/modules.toml`. **[checked]** by `just modules` and the pack check.
   - A module uses another only through its interface, and never writes another module's data.
   - **Faults stay inside their module** (plan 14.2):
     - an error carries the module's code (`<module>.<error>`);
     - a faulty data file is refused alone, and the last good one stays in use;
     - a server module's failure is a structured error naming the module, never a crash of the server;
     - each panel and view sits in its own error boundary, so one failing panel never blanks the screen;
     - a failed agent run leaves the project as it was.
2. **Public interfaces are documented** where they are declared: what it does, units, errors.
3. **Errors are values with a code and a message a person can act on.** The Rust core does not panic on bad input. No silent fallbacks.
4. **No dead code, no commented-out code, no unexplained "to do" notes.** A deferred item goes to the backlog in the status file.
5. **Unsafe Rust** is not used in our crates without a decision record.
6. **Formatting and lint are automatic** and not argued about. **[checked]**
7. **Commits are small,** each leaves the build green, and each message names the work package and task, for example `B0.2 T4: per-edge offset`.

## 7. Security and privacy

1. **Secrets never enter the repository, logs, prompts or error messages. [checked]** by the secrets scan. They are read from the environment.
2. **Sign-in.** The installed application has one simple local sign-in (D-213, B1.22). If the service is ever hosted (B1.20), sign-in is delegated to a hosted service. We never store passwords.
3. **Every server route checks the session and the project** before doing anything.
4. **Input from the browser, from files and from an AI model is validated** on the server before use.
5. **A person's own AI keys** are stored encrypted and never returned to the browser.
6. **Personal data** is kept to what the product needs, and a project can be exported in full and deleted on request.
7. **Logs** carry identifiers, not content of drawings, briefs or chats.

## 8. Performance budgets

Budgets are measured by the pipeline from the package that introduces them. A change that breaks one fails, unless an exception is recorded.

| Budget | Value | Measured from |
| --- | --- | --- |
| Core WebAssembly download, compressed | Under 5 MB | B0.5 |
| Dragging a box on the canvas, mid-range laptop | 60 frames a second target, never under 30 | B0.5 |
| One edited element regenerates | Within one screen frame, 16 ms | B0.3 for the model, B0.5 on screen |
| Editing with the self-audit running | No measurable difference from the audit switched off | B0.9 |
| Agent context pack | Inside the size limit of its profile | B0.7 |
| Tier 1 and 2 tests | Under two minutes locally | B0.1 onward |

## 9. Interface work

1. **Every session that writes a screen first loads the design skill and the design system file** named in the work package.
2. **Design tokens only.** Colours, type sizes and spacing come from the design system. No literal values in components.
3. **Keyboard and touch.** Every action reachable by pointer is reachable by keyboard. Touch targets are at least 44 px. Nothing may depend on hover or a right click alone, and no calculation, command or server answer may depend on the size of the screen, so that the mobile version can use it later (D-220).
4. **Contrast** of text against its background is at least 4.5 to 1.
5. **Screens are verified by looking at them:** a browser test with a screenshot, checked by the session and recorded as evidence.

## 10. Agents inside the product

1. **One agent runtime, many profiles.** A profile is a set of skills, tools and limits.
2. **Agents act only through the published tools,** which are the same commands a person uses.
3. **Every run has a budget** in tokens and money, and stops when it is reached.
4. **Every run is recorded:** model, tools called, cost, outcome.
5. **Claude is the default model.** Another model is marked supported only after it passes the evaluation suite.
6. **Prompts and skills are files in the repository,** versioned and tested by the evaluation suite like code.
