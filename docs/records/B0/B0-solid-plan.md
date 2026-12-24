---
id: B0-SOLID-PLAN
title: "Plan: make B0 solid before B1"
type: register
phase: B0
status: approved
owner: Prakash
updated: 2026-12-25
summary: "The work between B0.17 and B1, approved by the owner on 2026-12-25 (D-191): three prototypes of a new screen, the agent team on a real model with a real villa project, the known faults, the second review of the Uttar Pradesh rules, and the exit test run by Claude."
read_when: "Starting B0.24, B0.25 or B0.26, or choosing the new screen."
---
# Plan: make B0 solid before B1

Approved by the owner on 2026-12-25 (D-191). He said that his instructions are guidance: the session chooses the best practice, decides for him, and records what it decided. The work runs without stopping for reports.

## Order

| Place | Package | What it gives | Waits for |
| --- | --- | --- | --- |
| 1 | B0.24, step 1: the screen studied, three prototypes | Three clickable screens, each with its design system, and a recommendation | Nothing |
| 2 | B0.25 Real agents | The whole team on a real model; a villa project from brief to report, scored | Nothing |
| 3 | B0.26, step 1: known faults and safety | No known fault that gives a wrong figure or loses work | Nothing |
| 4 | B0.26, step 2: the rules reviewed again | Values verified, or left unverified with the reason | Nothing |
| 5 | B0.24, step 2: the chosen screen built | The new screen in the application | **The owner's choice of a prototype** |
| 6 | B0.26, step 3: the exit test | The pass, the tag and `/phase-plan B1` | 1 to 5, and three different days |

**The owner sees each step.** The session keeps a task list on the screen for the whole plan, with sub-tasks under each task, and ticks each one when it is done, not in a batch at the end. The same ticks stand in the log of the package.

Each package gets its specification from `docs/process/templates/work-package.md`, and one fresh review, before its first product code. The prototypes of place 1 are drawings, not product code, and may start at once.

**One folder for the owner's review:** `2026-12-25-arcazar-review/`, beside the repository's folder and never inside it, because the repository is public. It holds `START-HERE.md` (what to open first, in plain words), `prototypes/`, `design-systems/`, `agent-runs/` (one folder a run), `decisions.md` and `screenshots/`. Decisions about the product also go in the decision log.

## B0.24 The new screen

### Step 1: study and three prototypes
1. **Study what is there.** Walk the running application at 1440, 1280 and tablet size. List every control, panel, state and message (`apps/web/src/shell/commands.ts` and plan table 9.9 name the controls). For each: how often it is needed, what it covers, whether it needs words or an icon does. Name the causes of the clutter, not only the places.
2. **Study others for principles only:** Snaptrude first (an earlier study lies beside the repository, `2026-12-11-snaptrude-competitive-analysis/`), then other modern building-design tools and Figma for the behaviour of panels, selection and tools. Copy no design, icon or text. **Forma: only what its public pages show; never its source.** Read the caution on floating panels in `docs/core-build-plan/09-interface.md` first: Figma tried them and went back.
3. **Weigh the design tools:** the skills `ui-ux-pro-max`, `frontend-design` and Superpowers, and Claude's own design tool if this session can reach it. Record which is used for what, and why.
4. **Weigh open libraries:** Base UI (allowed by D-172), Radix, shadcn/ui, 21st.dev and icon sets. 21st.dev holds parts by many authors: the licence is read for each part, on its own page. Only licences the project allows; no paid part or account without asking.
5. **Design agents, one for each prototype,** each with the same inventory, the same sample project and its own brief. A fresh agent then judges all three against one written score sheet: features reachable, steps to the common tasks, view left free, nothing covered, keyboard and touch, reading size and contrast.
6. **The three:**
   - **A, left wall.** Small named boxes on the left edge; a click slides out that box's panel; slim toolbar under the branding.
   - **B, bottom band.** Boxes stand on the bottom line, open upward with their options, and fold back.
   - **C, the best mix** that the study supports. It may differ from both ideas.
7. **In all three:**
   - The model fills the screen. No panel stands open by itself when a project opens.
   - The chat stands at the bottom middle: one slim bar that grows into a conversation and folds back with one button. Settings, attachments, agents and history are small icon buttons inside it. A run in progress, its Stop and a proposal that waits stay visible when it is folded.
   - Icons with a name on hover and on focus save space; words stay where an icon alone would be guessed at.
   - A panel opens by click, touch or key. It folds on a click outside unless it is pinned, holds typed text, or a tool has unfinished work (D-152). Hover may preview; it is never the only way.
   - The page never moves (D-171). Nothing overlaps or is cut off.
   - Every present feature has its place, shown in a table: feature, where it is now, where it goes.
   - Every state is drawn: normal, hover, focus, pressed, chosen, disabled, loading, empty, error; dark and light.
8. **Each has a design system of its own:** colours, type, spacing, icons, every component with its states, and motion. Real text and real figures from a sample project, never filler.
9. **What the owner finds on his phone** (branch `ui/explore`, if it exists) is read and weighed. Nothing on that branch is merged.
10. **End:** three prototypes that open by a double click, screenshots, the scores, and one recommendation with its reasons.

### Step 2: build the chosen one
After the owner's choice: a decision record, the design system and drawings amended, then the build module by module. Tests of the old layout are changed only where the layout itself changes, each named in the record. Features, figures and the core stay as they are.

## B0.25 Real agents

1. **The connection.** First Claude Code on this computer through our MCP server, one small task. Then a provider for the gateway (`Provider` in `services/api/src/api/gateway/`) that lets the application's own team think with the owner's plan through Claude Code, so that the supervisor, every worker, the verifier and the checkers all run. Anthropic's current terms are read first. It runs on this computer only, is refused by a deployed server, and is never offered to customers. It gives the model no tool but ours.
2. **Nothing is charged.** The runs use the owner's plan, never an API key: `ANTHROPIC_API_KEY` is absent from the environment of the runs. Stop when the plan's limit is reached or when the tool reports that extra paid usage is in use; save, and go on after the limit resets. Extra usage is never switched on.
3. **Outside assistants get the working instructions too,** not only the tools.
4. **The project: a large villa on a real, empty plot in Uttar Pradesh.**
   - The plot is found on the map and looked at on current aerial pictures whose terms allow it: no building, no road and no crossing inside it, a real road at its front. It is irregular, with more than four or five sides. (The owner's message says "more than 45 sides"; read as "4 or 5".)
   - The brief is a real one, written before the run: rooms with areas, at least two cars, entrance and exit, landscaping, the family's way of living, the climate, and the bye-laws in force.
   - It is a design study. It says nothing about who owns the land. The exact place and all outputs stay in the review folder.
5. **Every agent is run and judged:** supervisor, brief reader, massing designer, rule adviser, rule verifier, quality checker, report maker, ready to submit. For each: right tool chosen, result right, steps and time used, what it did when something failed.
6. **The score of a run,** written before the first one: rules kept; areas equal to the core's; rooms of the brief present; nothing invented; the irregular shape used well; instructions hidden in a text not followed; what a person must still do. At least three runs of the villa, then other briefs. Every run is kept, also a bad one.
7. **What the application cannot do yet is written down, not hidden.** Today it makes masses, levels, rooms on a grid, rule checks and a report. Walls, doors, a true floor plan, parking bays and planting are not built. The list of what the villa lacked is an input to the order of B1.
8. Faults found are repaired by root cause, with an exact test on the scripted model, since a real model never answers twice the same way. Tests keep their made-up data; the villa runs use none.

## B0.26 Faults, rules and the exit test

1. **First the wrong figures:** the turned grid's angle (backlog 88) and setbacks at slanted corners (119). Then drawing by hand (64 to 67, 70, 71). Then the server (45, 54 to 57, 60). Then backup and restore, tried for real (53). Then the rest of the backlog is read again.
2. **For each fault:** reproduce it, find the root cause, a failing test, the repair, then a search for the same cause elsewhere.
3. **Hard use:** all planted faults, the wall between projects, long random editing with undo, a stop in the middle of a save.
4. **The Uttar Pradesh rules again.** A fresh reviewer who has not seen the first working reads each value in the official text and works the five plots by hand. A value becomes `verified` (`crates/core-rules/src/format.rs`: "checked by us against the text and the reference sites") only when both readings and the text agree. Clause, source, date and "second review by Claude" are recorded with it, so nobody takes it for a person's or an authority's check. A value that is unclear, or whose text cannot be read, stays unverified with its reason. The new sheets get a new version. An assessment in plain words goes in the review folder.
5. **The exit test.** Claude runs E1 to E16 in three sittings on three different days, on the villa and the reference sites, and records the pass for the owner only with no serious fault open. The record says who ran it.

## Then B1, in the changed order

B1.8 (levels) beside B1.4; B1.5; B2.2 plan editor; B2.3 walls, slabs, openings and the 3D raise; B2.6 prototype sheets; B2.9 wall types and columns; B2.13 tracing; then B1.14, the chat's remaining parts and typed commands. Then stage 3 as planned.

**Nothing half built:** a capability is finished only when its command in the core, its place on the screen with all its parameters, its agent tool and its skill are all connected and tested together. A person may do it by hand, let an agent propose it, or mix the two.
