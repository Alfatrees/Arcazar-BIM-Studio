# Proposal: productivity first, plans then models, a lighter process

For review only. Nothing here changes the repository until you approve it. File 1 holds the current plan in full, with the effect of this proposal on every package.

## 0. Two corrections first

1. **The plan is already 2D first.** Its Rule 1 is "2D first, 3D derived": plans are drawn as parametric building elements, and the 3D is generated from them and never modelled twice. In my earlier answer I wrote "drawings generated from the model"; for floor plans that was wrong. The accurate wording:
   - **Floor plans are the authored base.** The architect (or an agent) draws walls, openings, rooms and levels in 2D, with exact dimensions.
   - **The 3D is raised from the plans**: each wall's plan line extruded to its level height, with openings cut in 2D before extrusion (plan B2.3). It is exact because it is computed from the plan, not modelled separately.
   - **Sections and elevations** are cut from that 3D. Since the 3D is the plans made solid, a section agrees with the plans by construction, and a test proves it (section 1.4 below).
   - **Schedules, areas and quantities** are computed from the same elements. One source, many views.

   This proposal keeps the approach and makes it the centre of the next stage.
2. **Revit parity stays the goal.** Plans, sections, elevations, details, schedules, IS 1200 quantities, tender BOQ, IFC, structure, services, clash detection, coordination and documentation through construction all stay in the plan (B2 to B5). Nothing is cut. What changes is **the order**: the parts that make the product productive come first.

## 1. Productivity first: the plan-to-model stage

### 1.1 The idea

The screens already built stay; they are the manual mode. Instead of continuing with B1's comfort features, the work after B0 moves to the core of an architect's day: **draw the plan, get the 3D, get a sheet to scale**, with agents able to do each step through the same commands.

### 1.2 New order of stages (package numbers unchanged)

| Stage | Packages | What exists at its end | Compared with now |
| --- | --- | --- | --- |
| **1. Finish B0** | B0.6 (rest), B0.8, B0.15, B0.7 (widened), B0.9, B0.17; B0.16 beside | Rules, envelope, feasibility report, programme, one agent through chat **and** through Claude, ChatGPT, Gemini or OpenRouter, with every command available as a tool; self-audit | Same, with B0.7 widened |
| **2. Plan to model** (new grouping) | B1.4, B1.5, B1.8 (levels), B2.2, B2.3, B2.9 (wall types, columns at grid), B2.13, B2.6 (prototype), B1.14 (chat panel, typed commands) | Draw or trace a plan with real walls, openings and slabs on several levels; see the exact 3D raised from it; print a plan sheet and a section sheet to scale as vector PDF; every figure shows its working; an agent can do each step | **New position.** These were in B1 and B2a/b; now right after B0 |
| **3. First paid product** | B1.1, B1.3, B1.6, B1.7, B1.9, B1.10, B1.11, B1.13, B1.19 (short start), B1.20, B1.21 | Paid site-and-concept studio: rules for ten cities and Delhi, solver and options, area statement and estimate, preliminary design set on **real plans and 3D**, approvals, the agent pipeline, go-live | Same gate, stronger product |
| **3b. Right after go-live** | B1.2, B1.12, B1.14 (rest, incl. voice), B1.17, B1.18, B1.19 (rest) | Sun and shadow, document intake, voice, boards, offline, full onboarding | Was before go-live |
| **4. Sanction set (B2a)** | B2.1, B2.4, B2.5, B2.6 (full), B2.7, B2.8 | Sanction set for buildings up to 15 m | Same, minus parts already built |
| **5. Working drawings and BOQ (B2b)** | B2.9 (rest), B2.10, B2.11, B2.12, B2.14 | Working drawings, details, IS 1200 quantities, tender BOQ | Same |
| **6. B3** | B3.1–B3.8 | Full 3D BIM, IFC, render studio, tall and special buildings | Same |
| **7. B4** | B4.2–B4.9 | Structure, review, coordination | Same |
| **8. B5** | B5.1–B5.13 | Cost, 4D, services, as-built, BBS, offices and sharing | Same |
| **9. B6** | B6.1–B6.3 | Phone and voice-first runs | Same |

### 1.3 The agent-parity rule (applies from stage 1 on)

Every new capability arrives in three parts in the same pull request:
1. **The core command**, exact and tested (as today).
2. **The agent tool**: the same command exposed through the connector, taking the same route, with the same checks, author mark and undo. A test proves that the screen and an agent produce the same change.
3. **A short agent skill** (a few lines: when to use it, its inputs, its guardrails), kept beside the command.

The screen for that capability can be thin at first: properties panel, direct edit, and the 2D and 3D views already built. A dedicated tool palette comes when the manual mode needs it.

**Why:** agents become useful at once, and nothing needs rework when agents arrive later. Guardrails live in the engine, where a prompt cannot bypass them.

### 1.4 Precision gates for the plan-to-model stage (added checks, each run once)

| Check | What it proves | How |
| --- | --- | --- |
| Plan to 3D agreement | Every wall, opening and slab in the 3D sits exactly where the plan puts it | For each element: plan line vs 3D footprint within the geometry tolerance (`geom2d`), on hand-calculated buildings |
| Section to plan agreement | A section cut shows walls and openings at the plan's positions and the levels' heights | Cut at known lines on reference buildings; positions compared with the hand calculation |
| Area agreement | Room and floor areas are the same from plan, 3D and schedule | One computation in the core, three views; test that the three readings agree exactly |
| Sheet to model agreement | A dimension printed on a sheet equals the model value at that scale | Read the PDF's vector text and lines back; compare with the model |
| Native and browser agreement | The browser and the server compute identical results | The existing fingerprint tests, extended to walls, openings and the 3D raise |
| Multi-storey stacking | Level heights, slab thicknesses and floor-to-floor values add up | Hand-calculated G+3 and G+7 buildings |

These replace nothing: they are added to the existing tests, and expected values come from hand calculations written beside each test, as the rules require.

### 1.5 Why this order is better

- **Earlier real value.** The first paid release sells plans, 3D and sheets, not only feasibility.
- **The hardest engineering is proven early.** If plan-to-3D-to-sheet has a flaw, we find it before thirty packages depend on it.
- **Agents get real work.** "Plan a G+2 house on this plot within the rules" becomes possible end to end in stage 2, as proposals a person keeps or discards.
- **Nothing is lost.** Every B1 package is still built; six move just after go-live.

## 2. Less process per change

### 2.1 Measured today

| Item | Size |
| --- | --- |
| Decision records | 133 in about 14 days (`docs/decisions/decision-log.md`, 335 KB) |
| Package logs | 14 logs, 906 KB in all; largest 132 KB |
| Status file read at every session start | Was 105 KB (about 26,000 tokens); now 23 KB |
| Local test run for one core module with its dependents | About 25 minutes (Rust, Python, web), then the full suite again on GitHub |
| Reviews of module C | Two fresh reviews plus three automated security notes, each a round of fixes and re-runs |

### 2.2 Already addressed

| Change | Where | Effect |
| --- | --- | --- |
| Test once locally, once on GitHub; never repeat | D-131 | No duplicate full runs |
| Fresh review only for core, server, data, security; at most two rounds | D-131 | Screens and documents need no review of their own |
| Log session notes one line per pull request | D-131 | Shorter logs going forward |
| Screenshots and large evidence linked, not committed | D-131 | Smaller repository |
| Clean-up of leftover helper copies and old builds, automatic at close | D-149 (today) | About 210 GB freed; no more growth |
| Helper agents work in the main folder | D-149 (today) | No 6 GB copy per agent |
| Status page split into live, archive and backlog | D-149 (today) | About 20,000 fewer tokens per session start |
| Automated PR notes answered in the same review round | D-149 (today) | No extra rounds |
| One-pass plan review; five-line retro | D-149 (today) | Catches design gaps before code, without extra agents |

### 2.3 Further proposals

| # | Proposal | What it saves | What it keeps |
| --- | --- | --- | --- |
| P1 | **Three tiers of decisions.** (a) A decision record only for: architecture and data formats; security and project isolation; licences; your product choices; any change to a test, check or expected value; process changes. (b) A choice inside one package goes in that package's log only. (c) A detail goes in the commit message. | Expect about 70% fewer new decision records (estimate) | Every decision that binds later work or that you approved stays recorded |
| P2 | **A one-line index of decisions** (number, date, one line, still in force or superseded by). Sessions read the index and open only the records they need. | Most of the 335 KB is no longer read | The full log stays, unedited, as the plan requires |
| P3 | **A leaner package log.** Five fixed parts: plan (after the one-pass review), task list, evidence table (check, command, result, GitHub run), decisions table, review table. No narrative; one line per pull request. Aim: under 30 KB per package. | Logs about a quarter of today's size (estimate) | Every piece of evidence the rules require |
| P4 | **Local runs test the module itself; GitHub tests the dependents.** Locally: the changed crate or package's own tests, format, lint, type check. The full suite with all dependents runs once on GitHub, as it already does. | About 15–20 minutes per core pull request; fewer machine stalls | Nothing merges without the full suite green; `just merge` still refuses anything red |
| P5 | **One review round, done well.** A fresh reviewer gets the diff, the specification section and the engineering rules, plus the automated notes in the same pass. The author fixes everything, then one short check that the fixes hold. A second full round only for security or isolation code. | About one round per core pull request | Fresh, independent eyes on every core change; security gets two |
| P6 | **Specifications written by module.** Each module's section holds its requirements and acceptance checks; a session reads only its module's section (D-148 began this for B0.8). | Fewer tokens per session; less re-reading | The specification stays the contract; no check is weakened |
| P7 | **Fewer, larger pull requests where a crate is shared.** Modules that change the same crate and are reviewed together go in one pull request. | Fewer 25-minute GitHub runs | One module's fault still stays in its own module (isolation by code boundary, not by pull request) |
| P8 | **The weekly retro drives the process.** The five-line retro (D-149) names one step to keep or drop by what it caught; you approve any change. | Steps that catch nothing are retired | Steps that catch faults are kept, with evidence |

### 2.4 What never changes (the quality charter)

1. All calculation lives in the Rust core; a language model chooses parameters and never produces a number or a shape directly.
2. Every change goes through a command: validated first, applied completely or not at all, with history and undo.
3. Expected values in tests come from hand calculations written beside the test, never from the code under test.
4. One tolerance module; identical results in the browser and on the server.
5. No test or check is weakened, skipped or deleted to pass; any change to one needs your approval and a record.
6. Every record carries its account and project; nothing crosses a project boundary.
7. Every rule value carries its clause and source; only a person confirms a value.
8. The full suite runs green on GitHub before any merge; `just merge` is the only way to merge.
9. Speed is never bought with precision. A step may take a few seconds longer if that keeps it exact and repeatable.

## 3. Risks of this proposal and how each is contained

| Risk | Containment |
| --- | --- |
| The plan editor arrives before the full drawing rules of B2.6, and drawings need rework later | The B2.6 prototype in stage 2 settles the drawing method first, as the plan already asks ("a vector-section prototype first, to settle the method") |
| B1 comforts after go-live make the first release feel thinner | The release now has real plans, 3D and sheets, a stronger offer; the moved items follow directly after |
| Fewer decision records lose context | Tier (b) keeps package choices in the log; the index makes past decisions easier to find than now |
| Local runs that skip dependents let a fault reach GitHub | GitHub runs everything before merge; a red run blocks the merge, so the cost is one extra run, never a broken main |
| Thin screens frustrate manual use | The screens already built stay; a dedicated tool palette is added when the manual mode needs it, in the same stage |

## 4. What you would decide

1. Approve the plan-to-model stage right after B0 (section 1.2).
2. Approve the agent-parity rule (section 1.3).
3. Approve the six packages moving to just after go-live (B1.2, B1.12, B1.14 rest, B1.17, B1.18, B1.19 rest).
4. Approve the process proposals P1 to P8, all or some.

## 5. If approved, how it would be applied

- One decision record (D-150) states the new order and the process changes. The plan in `docs/core-build-plan/` is not edited; it is read together with that record, as with earlier changes of order.
- The order table in `docs/status/B0.md` is updated. The specifications of the stage-2 packages are written when their turn comes, each with the precision gates of section 1.4.
- The work-log template and the `/wp-start`, `/wp-verify` and `/wp-close` skills are adjusted for P1 to P7.
- B0.6 continues from T7 meanwhile: nothing in this proposal changes the work under way.
