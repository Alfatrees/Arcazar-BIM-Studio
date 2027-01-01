---
id: STATUS-B0-ARCHIVE
title: "Status archive: phase B0"
type: status
phase: B0
status: living
owner: Prakash
updated: 2027-01-02
summary: "History of phase B0 moved out of the status file (B0.6a): earlier hand-off notes and the try-out records of 2026-12-12 and 13. Read only when a past step is needed."
---
# Status archive: phase B0

## Faults found walking the try-out scripts, 2026-12-12 (D-119)

An independent tester walked scripts A, B and C in the running application before the owner's sitting. All are repairs for B0.18; the first three are fixed before the sitting.

| # | Fault | Part | Severity |
| --- | --- | --- | --- |
| 1 | Rooms need a level and no level can be made on screen; space planning cannot be tried by hand. The browser tests pass through a hidden command | B0.12 | critical |
| 2 | Project units only partly used: status bar, box and grid sizes, the plan's area label and the programme stay in metres | B0.5, B0.11, B0.12 | high |
| 3 | The programme takes no own rooms or areas, only a template trimmed by count, size and remove | B0.12 | high |
| 4 | Floor-to-floor usual range is 0 to 100 m, so a 12 m storey gets no note; above 100 m is refused with a programmer's message | B0.11 | medium |
| 5 | DXF import: no known dimension to scale by; it replaces the traced plot without warning; it cannot be moved off the pin | B0.5 | medium |
| 6 | Units cannot be seen or changed after creation; the area unit shows empty; code words (imperial, ft_in, yd2) shown | B0.11 | medium |
| 7 | The test sign-in refuses capital letters ("Prakash") with a message that does not say why | B0.10 | medium |
| 8 | The status bar keeps old messages after a success | B0.5 | low |
| 9 | Occupancy is a box for a letter, not a named list | B0.11 | low |
| 10 | The grid starts at the click point, not at the block's edge | B0.12 | low |
| 11 | Identical search results; the chosen place is not saved as the address; "use Drop pin" text out of date | B0.5 | low |
| 12 | Labels: "None of Brief", "the grid 093a96d3", "LOD 100 of None"; mirrored letters on the 3D cube | B0.11, B0.5 | low |
| 13 | A new tab asks for sign-in again and loses the project link | B0.10 | low |
| 14 | Creating a project does not open it | B0.5 | low |
| 15 | Floating panels cover much of the 3D window on a laptop screen | B0.5 | low |

## Try-out steps run in the owner's Chrome, 2026-12-13 (pre-check, not the owner's own try-out)

At the owner's request, Claude ran the try-out page's steps A1–A6, B1–B6 and T1–T3 in his Chrome (Browser 1) against `just run` on the local database, signed in as "prakash". This is a pre-check: under D-107 a package stays in review until the owner has tried it himself or waived the try-out in writing. No console errors.

| Step | Result | Evidence and faults confirmed |
| --- | --- | --- |
| A1 create and open | works | project listed but not opened (fault 14) |
| A2 address search | works | Hazratganj Chauraha: map flies there, pin 26.846642° N, 80.946310° E; three identical "Hazratganj" results; old status-bar message stays (faults 11, 8) |
| A3 trace the plot | works | square of 14.658 × 14.573 m reads 213.61 m² (hand check 14.658 × 14.573 = 213.61); Figures update |
| A4 DXF import | works, faults | public-survey.dxf: 3,275.73 m², Edge 5 92.617 m (both as the fixture states); no known-dimension box; replaced the traced plot without warning (fault 5) |
| A5 windows | works | one and two windows switch; plan zoom leaves 3D alone; four windows disabled, "arrives in B2" |
| A6 reopen | works | pin, DXF plot and layout kept after reload |
| B1 own units | fault | feet and inches project: Properties in ft-in, but status bar "Metres", box option bar 10.000 m and plan label 100.00 m² (fault 2) |
| B2 block | works | box 32′ 9 11/16″ (10 m), 1,076.39 ft² (100 m² × 10.7639); 2 floors → built-up 2,152.78 ft² |
| B3 question | works, fault | "Residential" refused, "A" accepted, LOD 100 reached; refusal stays in status bar (faults 9, 8) |
| B4 Needs input | works | block hidden; project and site cards stay; area unit shows "ft2" (not empty); code words imperial, ft_in, yd2, "None of Brief" (faults 6, 12) |
| B5 undo/redo | works | 3 floors × 11′ = 33′, 3,229.17 ft²; undo ×2 → 2 floors, 9′ 10 1/8″; redo → 3 floors |
| B6 unusual value | fault | 12 m floor height accepted (39′ 4 7/16″; height 118′ 1 5/16″ = 3 × 12 m) with no note (fault 4) |
| T1–T3 two projects | works, fault | second tab asks for sign-in again and loses the project link (fault 13); a box drawn in each project stays only in its own project after reload |

New observation 16 (low): in the feet-and-inches project the Figures panel shows "–" for footprint and built-up area although a block exists (the project has no plot); B0.18 to check whether Figures should show them without a plot.

## Hand-off notes, earlier
- **2026-12-20, B0.6 modules A1 and A2 built; the session stopped before module B.** The sheet layer (PR 185) and the rule language (PR 186) are built and merged (main at 102d9888), each with a fresh review whose findings were fixed with tests first. Next: module B, the UP sheets, in a fresh session. The decisions for it are already taken and recorded in the B0.6 log's session note of 2026-12-20. Then T6 to T14, then B0.8.
- **2026-12-20, B0.6 started (D-146, D-147).** The order after B0.6 is kept (B0.8, B0.15, B0.7, B0.9; D-146). B0.6's specification is revised to the plan: Uttar Pradesh only, the 2025 bye-laws (GO 1323/2025) as sheets by use type, building type and area, every quotation checked against the archived official text (D-147). Log: `docs/records/B0/B0.6.log.md`.
- **2026-12-20, the go-live rule (D-145).** At the owner's word, a check that waits only for the go-live server no longer holds back later packages or the phase exit; B0.4 and B0.5 stay in review until go-live, which waits for every planned element and the owner's order. **Next:** revise B0.6's specification to the plan (D-103), then build it.
- **2026-12-20, B0.11 and B0.12 closed; B0.5 waits only for V17 (D-144).** **Next:** B0.6 depends on B0.4 and B0.5, which wait only for the go-live server. The owner decides whether such a wait holds B0.6 back (D-144 Consequences). Then B0.6's specification is revised to the plan (D-103) and `/wp-start B0.6` runs.
- **2026-12-20, B0.14 closed.** Verified against all 36 checks on pipeline run 50544860808 (every job green), the close review's one blocking finding (V21) resolved by the owner's decision (D-143), its other notes resolved or in backlog 107; specification reconciled; status `done`. **Next:** settle B0.5, B0.11 and B0.12 (their try-outs passed in B0.18), then `/wp-start B0.6`.
- **2026-12-20, B0.14 (working).** Pull request 177 (T13) merged at dce55129; pull request 178 (T14, D-141) merged at e9f5901c: the old crates `crates/model` and `crates/core-api` deleted, `core-api-next` renamed `core-api`; the catalogue, the schema and the entry point's purity lint moved, not copied; tests counted after: 362 against 300 before; the same hash native, in WebAssembly and in Python. T16, Claude's browser try-out (D-142), found one fault and fixed it with a test on `wp/B0.14-tryout`: a project made before B0.14 made the server fail, so the page waited for ever; it now says "This project was saved in an older format (3) and cannot be opened" (seen on the owner's own projects too). The local database was backed up first (`data/backups/20261219-205204`). Steps 2 to 4 passed; screenshots before and after match. **For the owner:** V21's "diff empty" is not met on its letter for one B0.5 test file (D-142 item 4, recommendation: accept); three paths in the plan file 14 to correct (D-142 item 6). Pull request 179 (the try-out's fix and records) merged at 098efb1e, 26 checks green. The owner accepted V21 (D-143); B0.14 verified and closed the same day (next note).
- **2026-12-20, early, B0.14 (working).** Pull request 176 (T12) merged at fc8e9bc2 on its second run (the first found three test set-ups, fixed; D-139 item 10). T13 (`web.state`, D-140) built test-first on `wp/B0.14-page`: V20 one question after one move (was 200), every command with its base, the engine handshake with a Reload button (browser check V18); `just test-module web.state` 0 of 11 failed; screens and walks 145 passed. **Next:** T13's pull request, green, `just merge`; then T14 (old crates removed, `core-api-next` renamed, fixtures recorded, counts after), T15, T16.
- **2026-12-19, late night, B0.14 (working).** T12 built on `wp/B0.14-authority` (D-139): the server hosts the core's authority with one session and one lock per open project; an entry is stored only on the predecessor it was made on (two servers on one project: exactly one wins, 100 runs); texts and undo steps kept in their tables in the command's transaction; the handshake route; a resend answers with the stored result; exports carry `texts.json`. Tests first: 10 of 11 failing, then all passed. Module checks: `server.app` with its dependents 0 of 20 failed, `server.projects` again after the review's fixes; the agent-route browser files 8 passed, the walks 8 passed. Two fresh review rounds: nothing blocking; fixes made with tests. **For the owner (D-139 item 3):** a change that fails on a 200th entry can leave one unused saved-state file, which nothing reads; B0.13's V18 requires that behaviour; no file at all would mean changing V18, his decision. **Next:** T12's pull request, green, `just merge`; then T13 (`web.state`: changed objects only, the base on every command, the handshake with a Reload message), then T14 to T16.
- **2026-12-19, night, B0.14 (working).** Pull request 174 (T11b, migration 0009) merged at e229db24; T11a ticked and T11b listed in the log. T11 built and committed on `wp/B0.14-library` (ba02408a): every project is created with its pin and opened with its pinned bundle; the shipped bundle is kept at `ref/catalogue/<fingerprint>.json` at start; the upgrade preview `GET /projects/{p}/library/upgrade` and the approved upgrade `POST` on the same address; the general route refuses `project.upgrade_catalogue`; the register stores the catalogue's definitions of the kinds used beside the project's own. Tests first: `tests/server/test_pin.py` 7 of 9 failing, then 9 passed. Module checks, every command alone: all passed after D-136 (four older test set-ups follow the pin; no assertion changed). Review round 1 (nothing blocking) and an automated security review answered in 51ed4392, with three tests written first; projects made before pins are pinned to what they already use when a person next opens them (D-137). All 20 module commands passed again. Review round 2 (the last): one blocking finding fixed with its test (an old project keeps its own newest layer when pinned, D-138), the 11 server commands passed again. T11 ticked; pull request 175 merged at 09a1a269 (26 checks green). The branch `wp/B0.14-authority` (pushed, not merged) holds this note and is T12's branch: continue on it. **Next (fresh session, at the owner's request): `/wp-start B0.14`, task T12** (hosted authority, handshake route, predecessor inserts, undo rows, texts), then T13 (`web.state`), then T14 to T16.
- **2026-12-19, evening, B0.14 (working).** T11a: pull request 173 (the catalogue pin in the core) open, its pipeline running; reviewed twice, module check passed. T11 begun: migration 0009 on `wp/B0.14-definitions` (the register may store the catalogue's `arc.` definitions beside the project's `prj.` ones, as V30 and V36 need), test first; its fresh review found nothing blocking (one point carried to T11, a test on existing data added); its module check running. PR 173 merged at fff4e084 (T11a done). T11's server tests written first in `tests/server/test_pin.py` (not yet run: they need main's engine after the rebase). Next: rebase on main, 0009's pull request (T11b), then the server work of T11.
- **2026-12-19, morning, B0.14 (working).** T9 done: pull request 169 (`core.api` on the new model, the bindings switched, the history read back as sent) merged at 29dfe592 after three runs (the first two each found browser walks that compared stored commands, ported with every assertion kept; log section 6). Two points for the owner in the log (R10 and R28, the late undo after an agent's change). T10 done: migration 0007, PR 170, merged at 149a6981. The owner chose step-back undo (D-134): T10a done, PR 171, merged at e6c1c775. T10b (migration 0008, the undo rows keyed by option) on branch `wp/B0.14-undo-rows`: tests first, module check passed; next its review and pull request, then T11 (carry the T10 round-2 notes in log section 6).
- **2026-12-19, evening, B0.14 (working).** T11a on `wp/B0.14-upgrade-core`: the queries `pin` and `kind_definitions` listed, the types regenerated; review round 1 answered (an office upgrade had recorded a step that changed nothing: each upgrade now keeps its layer versions and preview; commit ec193e29); review round 2 (the last) found nothing blocking, its notes carried to T11; the module check (stopped twice for low memory) running one command at a time. Next: its pull request, then T11 (server: pin at creation, layers at pinned versions, approved upgrade only; the security note of df9a014a applies).
- **2026-12-19, morning, B0.14 (working).** T9 done: pull request 169 (`core.api` on the new model, the bindings switched, the history read back as sent) merged at 29dfe592 after three runs (the first two each found browser walks that compared stored commands, ported with every assertion kept; log section 6). Two points for the owner in the log (R10 and R28, the late undo after an agent's change). T10 done: migration 0007, PR 170, merged at 149a6981. The owner chose step-back undo (D-134): T10a done (PR 171), T10b done (PR 172, merged at 7643bdae). T11a in progress on branch `wp/B0.14-upgrade-core` (commit df9a014a, pushed as a backup, no pull request yet): the command `project.upgrade_catalogue`, opening with the pinned bundle, the shipped bundle handed out, the layer preview and per-kind definitions are built test-first; local runs: `core-model` 265/0, `core-api-next` 90/0 (the new `catalogue_pin.rs` 7/7, seen failing first), the random undo test draws 28 of 28 commands. **Next session, in order:** (1) add `pin` and `kind_definitions` to `QUERIES` in `crates/core-api-next/src/lib.rs`; (2) `just types` (schema, Python and TypeScript types); (3) the WebAssembly binding if the web needs `preview_layers` (it does not in T11a); (4) the module check `just test-module core.model` and `core.api`, and `tests/core_py`; (5) the G2 and section 7 evidence for T11a in the log; (6) fresh review (max 2 rounds), pull request, green, `just merge`; then T11 (server; carry the T10 round-2 notes in log section 6). **T11 must** refuse `project.upgrade_catalogue` on every general change route (history apply, authority submit, agent tools), accept it only inside the approved-upgrade transaction, and check there that its `preview` equals the approved preview's fingerprint and its `catalogue_version` the preview's; a server test for each route first (security review of df9a014a). Then T12 to T16.
- **2026-12-19, late night, B0.14 (working).** PR 167 (`core.authority`) merged. T9 begun. First, its own small pull request on branch `wp/B0.14-core-tessellate`: the drawing code (`tessellate`) moved to the new model, its 7 tests passing unchanged; the old interface keeps a built-in copy of the same source until step 13 deletes it (decision in the log). Then the new interface (`core-api-next`), keeping today's requests and answers so the server and browser keep working until T11–T13. Next: the module check of `core.tessellate` (running), its pull request, then `core-api-next`.
- **2026-12-19, night, B0.14 (working).** PR 166 (`core.graph`) merged. T8 `core.authority` built on branch `wp/B0.14-core-authority`: the part of the core that decides whether a change can be saved. A change made on an older state of the project, touching something another person has changed since, is checked again if it is a simple value edit or a placement, and is otherwise refused, naming the change that came first; nothing is saved for a refused change. It does no file, network or database work. V15, V28 and the order of sequences pass locally; the fresh review's round 1 found that a refusal could fail to name the change that came first, and three commands were wrongly allowed to be re-applied; all fixed with tests first; round 2, the last, found no defect, two small gaps fixed with tests first and two duties for the server and the browser recorded (backlog 99). Local checks passed. Next: the pull request, merge when green, then T9 `core.api`.
- **2026-12-19, evening, B0.14 (working).** PR 165 (`core.model`) merged. T7 `core.graph` built on branch `wp/B0.14-core-graph`: the new `core-graph` crate answers the ten links of the design graph; rooms can now be linked to a programme row and to grid lines by a new command, `space.link`; the "can this room be reached" rule of the planning checks is shared, not copied, so the graph and the check always agree (checked over 143 layouts from the planning tests). No command can write a computed link. Checks V12, V13, V14 and V23 pass locally; the layouts of the old `core-api` tests join at T9 (log, section 6). The fresh review's round 1 (12 points) is answered, each defect with a test first (commit 62124fec); round 2, the last, found no defect (three minor points fixed). `just test-module core.model` passed on the final code (0 of 33 failed). Pull request 166 opened: first run 25 passed, 1 skipped, CodeQL failed on one test assertion that printed an error message; fixed with fixed sentences, second run under way. Next: `just merge 166` when green, then T8 `core.authority` (the list of rebasable commands to be decided by the plan's rule, "most property edits and placements").
- **2026-12-19, later, B0.14 (working).** PR 164 (`core.geometry`, T3) merged. T4 to T6 done on branch `wp/B0.14-core-model`: the new `core-model` crate beside the old one, with typed ids, the pinned catalogue bundle, replay by stored change sets, undo per person or agent run kept outside saved states, the two fingerprints, free text held by reference, the design stage, the recorded command schemas, and old saved formats refused. 254 tests pass; the old crate's 232 tests are all there by name except the three D-115 replacements, listed in the log. Decisions taken on the owner's standing instruction are in the log, section 6. `just test-module core.model` passed (0 of 32 commands failed); the fresh review's two rounds are answered (log section 6; backlog 98). Pull request 165 is open, its second pipeline run under way after a CodeQL fix to seven copied test assertions. Next: `just merge 165`, then T7 `core.graph` on a new branch.
- **2026-12-19, B0.14 started (working).** G0 passed (D-125 makes the specification ready); the owner answered the one question that changed a check: the project and site rows stay, and V36 counts components (D-132). The plan was approved on his standing instruction, renewed for B0.14 today. The two new contract cards were corrected after a fresh review and approved (D-133). Old tests counted: 300. The "before" screenshots were taken from the three walks. The hand-off hook was fixed for the records folder. T3 added `ANGLE` to the tolerance module, on branch `wp/B0.14-geometry`. Next: open its pull request, then T4, the new `core-model` crate (tests first).
- **2026-12-18, after the B0.18 close: D-131 adopted (the owner's approval).** Applied now: one GitHub run per pull request (a branch push starts none; test added); `quality-gates.md`, `development-workflow.md`, `session-protocol.md`, the work-log template, `/wp-start`, `/wp-verify`, `/wp-close` and `CLAUDE.md` follow D-131. Still to build: items 5 and 8 (see "Next" above), then B0.14.

- **2026-12-18, B0.18 closed.** T23: `just check` on main 06d02f4 passed (the browser tests that timed out under load passed one at a time; timing V19 from GitHub's Speed job, D-130). Every check V1–V42 recorded; fresh close review: D-130 written, `draggedOutline` to B0.14 (backlog 96), test sign-in case (backlog 97). B0.12's adjacency line reconciled. Next: `/wp-start B0.14` in a fresh session. Optional, any time: close B0.5 and B0.11, and verify then close B0.12; their try-outs passed. Old worktrees on disk (wt-tryout2, wt-carry, wt-f17*, wt-f22 to wt-f25, wt-plan2/3/6, wt-corner, wt-merge, wt-f17-own) can be removed; 51 old postgres.exe processes were left alone.

- **2026-12-17, night, B0.18 (working; session ended at the owner's request).** Merged today: 110, 113 to 122, 124, 125, 126. Open: 123 (two browser tests fail on GitHub). Main's guard is red for 124 because the guard and `just merge` disagree on a skipped speed job: fix first. Try-out: B0.5 (A) and B0.11 (B) passed; faults F1, F2, F4, F5 fixed; F3 not a fault (backlog 80). Speed budget raised to 7.5 ms with the owner's approval. Next: fix the guard, finish 123, rebuild the try-out, walk the fixed steps and scripts C and D, then T23 and the close, then B0.14. Resume point: the B0.18 log, "Resume here".
- **2026-12-15, B0.18 paused for the weekly usage limit (resets 17 Dec 2026, 2:30 am).** Nothing was lost. Merged since the last note: 88-111 (T1, T2, T3, T6-T10, T13's seven rewrites, T14, T15, T16, and the B5 repair 111). Open: 84 (T12 scan, draft), 110 (T21 walks), 112 (C6 drag snap, review must-fix: move the snapping choice into the core), 113 (Properties fields keyed by object, not yet reviewed). Two builders stopped mid-work; their untested changes are saved as patches in `docs/records/B0/evidence/B0.18/wip/` (C6 core snap-move query; Programme panel field). **Resume with `/wp-start B0.18`: the log's "Resume here" list gives the order, starting by testing the C6 core patch, the item cut off.** Two owner questions are waiting (rows 11 and 12 below). The log branch is `wp/B0.18-log3`.

- **2026-12-14, early morning, B0.18 (stopped for memory).** The computer ran low on memory and Claude Code stopped two background runs, so the session stopped here. Merged on main: 79-83, 85 (T4 units), 86, 87 (T5 catalogue), 90 (T18 canvas), 92 (D-129). Open, in this order:
  1. **89** (T18 shell layout): fixed (massing.spec.ts opens Properties first; whole browser suite 172 passed locally). Watch its checks and `just merge 89`.
  2. **91** (T3 DXF known edge): review fixes pushed. A clean rebase on main sits in the scratch worktree `rb91` (not pushed). Redo: rebase on main, `just types`, `cargo test -p interop -p core-api`, push, merge.
  3. **88** (T1 levels): rebased on main and pushed (head dfae5f5); V21 expected texts now 32′-9 3/4″, 41′-0 1/8″, 40′-0″, footprint 1,345.49 ft² (D-129 item 3); panel.rs 3.81 m reads 12′-6″. The whole browser suite and `just test-module core.model` were NOT run locally (stopped for memory): let CI run them, then `just merge 88`.
  4. **84** (T12 scan, draft): merges after T13.
  Then: T2 (after 88), T6-T8 (units on screens), T13, T16, T9, T10, T14, T15, T21-T23. To record in D-130: PR 85 widened the ft² read-back tolerance 0.0005 to 0.005 ft² and replaced the tie case 150.0625 in by 150.06 in; T3 added the refusal "That edge is not in the outline". Backlog: `just test-module` runs speed tests of tests/core_py; the local database start-up is flaky under load. Run at most two builders at once on this computer.

```text
Hand-off, 2026-12-14, night (B0.18 in progress): merged so far: 79 (start), 80 (T20 process files), 81 (T11 sign-in), 82 (T17 view cube and pan), 83 (T19 ribbon), 86 (log, R36, D-128). Open: 84 (T12 scan, draft until T13 rewrites the set-ups), 85 (T4 units, review fixes), 87 (T5 catalogue, finishing retired 1/16), 88 (T1 levels and own rooms, review fixes), 90 then 89 (T18 layout, review fix). Building: T3 (DXF scaling). D-129 written on branch wp/B0.18-log2 (not yet merged). Browser tests: each agent sets its own ARCAZAR_WEB_PORT. If this session stops: merge what is green with `just merge`, then continue from the first unticked task of `docs/records/B0/B0.18.log.md`; only one agent at a time may run browser tests (one shared port).
```

```text
Hand-off, 2026-12-14, evening (before B0.18): the owner answered every open choice of B0.18 and B0.14 (D-125): units: Metric (Metres, Centimetres, Millimetres) or Imperial (always feet and inches written 12′-6 1/2″, to 1/8″ at the finest, never decimals; stored in metres); areas follow, no land unit; levels Ground, Level 1, 2; view cube Front from the south; layout and process changes approved as drafted; the DXF survey step uses the fixture until he gives a real one; B0.5's V15 change approved; B0.14: old formats refused after a backup, template pin with approved upgrades, contract cards approved by Claude with a fresh reviewer, Claude's try-out, stage P0. B0.18 gains R50 and V41 (backlog 61), and R51 and V42 (feet and inches, module `core.units` added). His request for a scale system recorded as D-126 for B2.6 (backlog 63). Package names stay; every report shows the order table. Next: a fresh session, `/wp-start B0.18`.
```

```text
Hand-off, 2026-12-14 (B0.13 done): T11 to T17 finished. Pull requests 72 to 76 merged and the close pull request merged by `just merge`. `just check` passed every step; every check V1 to V30 was run again on 2026-12-14 and passed; Claude's browser try-out passed (two projects, two tabs, each keeps its own work after a reload); a fresh review of the whole package found no must-fix defect. Reconciliation in D-124: the project number is given by a database trigger; SECURITY.md worded by Claude on the owner's instruction. Faults for later: backlog 61 (the Box tool's Width field under the Project browser; the plan not framing the boxes after a reload) and 62, both B0.18; 57 (start barriers for V13 and V21) for B0.14. For the owner to confirm: D-123 item 2 removed leftover layer rows of projects already deleted. Next: `/wp-start B0.18` (owner approves its plan, G1), in a fresh session.
```

```text
Hand-off, 2026-12-13, afternoon (B0.13 in progress): the owner started B0.13 and approved its plan (G1); D-121 (Claude runs try-outs; no cap; 3.0 m usual floor-to-floor; B0.18 layout changes) and D-122 (four specification corrections; units chosen once; rooms by hand; 3D pan; component records only when made; background save retry; Claude may start /wp-verify and /wp-close during development) recorded; start pull request 62 merged. Module A (`infra.migrations`, forced isolation) built on branch `wp/B0.13-A-migrations`: checks written first and seen failing (G2), then the forcing migration and the runner's check and lock; the one conflicting B0.11 test set-up settled by D-123. Module tests passed (migrations and register, 0 of 19 failed each); T2-T3 committed; an independent review found no path across projects and seven fixes (job identity guard, a migration test on a database with data and on a copy of the owner's local database, orphan rule, runner details, number rights), all applied and rechecked: 39 database tests passed, and the copy of the owner's database migrated with no row lost. Pull request 63 merged (all 49 checks green), 2026-12-13. T4 to T6 (forcing in `just db-check`, key fetch off the loop, project number by the route) built with tests first and rechecked (61 tests passed); pull requests 64 (T4), 65 (T5) and 66 (T6) merged (two timing checks on GitHub's machine passed on one re-run, limits untouched; backlog 58). T7 (`server.approvals`, the approval kept on the server) built and reviewed: the job worker's role can neither record nor use an approval, even after switching role, and a used approval cannot be made unused; pull request 67 merged (49 checks green). T8 (write-once storage, content-named saved states, the imported project's number) being built on `wp/B0.13-F-storage`, not yet committed. Its build found that the content-named saved-state paths can pass Windows' 260-character limit, so `just db-backup` would skip them silently; fix chosen: the local database tool reads and writes long paths (R19's name unchanged). T8 built, committed and rebased; its fresh review's points (bytes on disk before the name, a damaged file reported, plain reason on a disk without links, no half backup, no cut-short save in a backup) fixed with tests first and committed (storage tests 16, local database tests 34 passed; `server.files` and `server.projects` module runs 0 of 20 failed). T8 goes in two pull requests: 68 (`infra.localdb`, backups) merged; 69 (storage and saved states, `wp/B0.13-H-saves`) open, its checks running. T8 finished: pull request 69 merged after its code scan was satisfied (the storage folder check now uses the form the scanner recognises; behaviour was already safe). T9 (`core.api`, Python's lock released in every `core_py` method) merged as pull request 70: V19's first probes (a 20 MB plot outline; a 100,000-command script) measured memory copying, not the lock, and failed on GitHub's machine; remade as a star-shaped block (old binding about 2.0, new 1.01 to 1.03 on GitHub). T10 (`server.app`, core calls on worker threads, one lock per model; V20, V21) built, reviewed afresh and in pull request 71. Owner's instructions of 2026-12-14: tests and rules stay humanly realistic (about 100,000 corners as a reference, not a hard limit); Claude decides every open choice itself with reasons recorded and does not stop for his confirmation (so T15's `SECURITY.md` wording and backlog 55 are Claude's to decide and record), except a change that weakens a check. Hand-off for a fresh session (the owner asked to stop after T10): if pull request 71 is not yet merged, wait for its checks and `just merge 71`. Then T11 to T17 in the order of the log (`docs/records/B0/B0.13.log.md`, section 4), each module on its own branch from main: T11 page link moved to `web.state` and the background save retry shown on the save sign (V23, V25); T12 project number on the projects page and two projects in two tabs (V24, V29); T13 clean production build (V22); T14 start rule with the `pending` key (V26, V27); T15 `SECURITY.md` and `docs/process/automation.md` (V28); T16 Claude's browser try-out; T17 `just check`, `/wp-verify B0.13`, `/wp-close B0.13`. At close, reconcile the items marked for reconciliation in the log's Decisions. Backlog 58 (steadier timing checks) is for the B0 exit.

Hand-off, 2026-12-13 (branch plan/data-model-and-build-plan): plan renamed docs/core-build-plan (D-118); project data model D-117; try-out walk faults D-119; B0.13 split into B0.13 and B0.18 (D-120); specs drafts. Three fresh review rounds of the branch, all findings fixed. The try-out page steps A, B and T were run in the owner's Chrome on 2026-12-13 as a pre-check (section above); his own try-out is still pending (D-107). Next: merge; then the owner runs /wp-start B0.13. The owner's try-out page covers scripts A and B now.

Hand-off, 2026-12-12, night (plan adopted; branch plan/adopt-fable-5.2, pull request to follow):
State: the Fable 5.2 plan is folded into docs/core-build-plan (files 01-18, phase briefs); decisions D-103 to D-116; two independent review rounds done and their findings fixed; specifications B0.13 and B0.14 written as drafts; B0.5, B0.11, B0.12 in review with only the owner's try-out pending (D-107); B0.6 to B0.9 drafts to be revised at their start. GitHub protections on (D-113).
Next: merge this branch with `just merge`. Then B0.13 in a fresh session: the owner runs `/wp-start B0.13` and approves its specification (G1); its first module is forced isolation (D-105). `just next-package` lists nothing until B0.13 changes the start rule (D-114 item 1): B0.13 is next by D-104. The owner may run `/wp-verify B0.12` at any time; `/wp-close B0.12` after his try-out.
Open for the owner: the dated inputs above; O-12, O-13.

Hand-off, 2026-12-12, evening (plan review; no code changed):
State: B0.12 still closing (the owner starts /wp-verify B0.12 and /wp-close B0.12). The build is paused for a plan decision.
Done: GitHub protections turned on (ruleset "Guard main": pull request only, the eleven required checks, squash only, no force push or deletion, no bypass; secret scanning, push protection, Dependabot alerts and security updates, private vulnerability reporting, CodeQL, SHA pinning, interactions limited to collaborators until 2027-06-12). Full-history gitleaks: no leaks. The Fable 5.2 plan copied in as a proposal with an adoption proposal: code reviewed keep/change/rebuild, the plan's own errors, the proposed order B0.13, B0.14, B0.6, B0.8, B0.15, B0.7, B0.9 (B0.16 beside, B0.17 exit), and eight questions for the owner.
Note: CodeQL now adds "Analyze" checks to every pull request; `just merge` refuses any check that does not pass or skip.
Open for the owner: the eight questions in section 7 of the adoption proposal; the `CLAUDE.md` line and `LICENSE` wording (O-17, O-10 of the plan).
Next: his answers; if he adopts, B0.13 starts with the decision records (from D-103).

Hand-off, 2026-12-12, later (B0.12 in progress):
State: modules A to E merged (#53 to #57). Module F (`web.planning`) committed on `wp/B0.12-F-planning`: rooms in their colour with name and area, grids with bubbles, conflict markers, the Room, Promote to Room and Grid tools (table 9.9 amended), the planning checks panel, boundary and switch; V19, V20, V21 and the ribbon checks pass; `just test-module web.planning` passed. Pull request #58; merge with `just merge 58` when its pipeline is green.
Note: the commit check runs every Python test in the working folder, so a test written ahead of its code must sit outside the folder until its own module is committed. On Windows, `just e2e` cannot take a `-g` filter with `|`; call `pnpm --dir apps/web exec playwright test` directly.
Done since: the V9 whole-flow test passes (committed to #58). `just check`: all 14 steps passed. #58 merged (main green). Branch `wp/B0.12-close` holds this hand-off. Next: the owner runs `/wp-verify B0.12`, then `/wp-close B0.12` (these two only he can start); the package closes with his try-out and template review recorded as pending manual verification.

Hand-off, 2026-12-11, B0.11 closed (D-101):
State: B0.11 is done. The owner accepted it on his catalogue review (D-100) and directed the close; his hands-on try-out waits until the application is fuller, at the latest the phase exit test (item 9). He kept the model's geometry guards (1 to 1,000 floors; floor height above 0 and at most 100 m): backlog 48 answered.
What B0.12 should know:
- The catalogue is version 2.2.0. Ranges are split (D-100): `min`/`max` is what is possible and refuses (`core.catalogue.out_of_range`); `usual_min`/`usual_max` is a reference and gives a note. Space-type reference minimums give notes (`Catalogue::notes()`, `Resolved.notes`), never refusals. B0.12's R8 and V8 already treat minimums as read-outs; keep that.
- The project's catalogue, in the owner's sense, is the register and its Elements tab: only what the project has. Do not build a second list.
- Space types, sizes and relationships live in `crates/core-model/catalogue/spaces/`; layers resolve standard, office, project (`crates/core-model/src/catalogue/layer.rs`).
- The model still uses the standard catalogue; a project's own layers reach the model in B3 (D-100 item 1).
Open for the owner: items 2 to 7 and the deferred item 9.
Can start now: B0.12 (every dependency done). Then B0.6, B0.7 with B0.8, B0.9.
Next: `/wp-start B0.12` in a fresh session.

Hand-off, 2026-12-11, late (B0.11 module G):
State: the owner reviewed the catalogue. Alternatives and never blocking were already built; the project's catalogue is the register (Elements tab); schedules, select or deselect and the bill of quantities are B2; the editable library is B3 (D-100). Module G (pull request 50, merged e677772): checks are references. Only impossible values are refused; unusual ones are kept with a note; catalogue 2.2.0. Also fixed: the Properties panel now stays within the window.
Owner items: 8 (catalogue review) answered by D-100; 10 (R16) decided: the rest moves to B3. Item 9 (try-out) remains. Backlog 48: the model's own geometry guards, for his review.
Not run locally: `just test-module` for the eight affected modules (stopped for low memory); the pipeline on the final commit passed every job.
Next: B0.12 in a fresh session (`/wp-start B0.12`); `/wp-close B0.11` after his try-out.

Hand-off, 2026-12-11, night (B0.11 built; in review):
State: D2 (pull request 47) and E, the close (48), merged with `just merge`, each green. Every module of B0.11 is on main. E added the agent tools for B0.7, the checks V5, V6, V8 and V31, the independent review with its six fixes (D-099), and the specification's section 12 (As built).
Found on the way: a Properties field lost its whole-text selection when a value landed (pipeline 48690365237 and again 48700326553). The final fix reads the selection just before the value changes (D-099 item 6); a mutation check shows its test guards it.
Not run: the full local `just check` on the final state. Claude Code stopped it because the computer ran low on memory. The pipeline on the same commit (run 48702620036) passed every job and is the evidence.
For the owner: items 8 to 10 below. B0.11's acceptance needs his catalogue review (review page: https://claude.ai/artifact/PuGSbF1bFrjpHzRMVsLtMC) and his try-out.
Worktrees: none. The local database gets migration 0004 at the next `just db-migrate`.
Next: B0.12 Space planning on the grid, in a fresh session (`/wp-start B0.12`). Its specification needs plan approval: approved by the owner (D-081). B0.11 closes (`/wp-close B0.11`) after his acceptance.
```

```text
Hand-off, 2026-12-11, evening (B0.11 in progress):
State: merged with `just merge`, each green: 36 (B1 core.model), 37 (B2 core.lod), 38 (F core.units), 39 (pipeline: refresh the package list before installing the test browsers), 40 (B3 core.api), 41 (the state hash costs what a change touches, D-094), 42 (C1 infra.migrations). 43 (C2 server.register and C3 server.projects, D-093; its independent review's nine findings fixed test-first or recorded). 44 (C4 server.library, D-095), 45 (C5 infra.localdb, D-096), 46 (D1 web.properties, D-097). D2 web.elements (D-098) is in review.
Found on the way: the C2 speed marker missed its goal (69 ms); the cause was the core's state hash, not the register. Fixed without changing any hash (D-094); the marker now reads 24.9 ms against 50.
For the owner: B0.5's switch test V15 failed once on the pipeline (a poll sent while the project menu was open was counted) and passed on re-run. The application is right; the test's window is wider than V15's wording. Changing the check needs his approval (see "Waiting on the owner").
Worktrees: none left. The local database gets migration 0004 at the next `just db-migrate`.
Next: once D2 merges, E (independent package review, owner's catalogue review and try-out), then B0.12.

Hand-off, 2026-12-11 (recheck before the next session):
State: everything of 2026-12-10 was rechecked on main: pull requests 32 to 35 merged and main's pipeline green after each; quick tests pass (Rust, Python 257, screens 186); fmt-check, lint, licences, forbidden, secrets, register, pack-check, modules and skipped all 0 findings; no file of data/ in main; the four leaked local passwords are refused and the new ones work (D-086). The old branch wp/B0.5-web-shell, wholly contained in main, was deleted with the owner's approval. GitHub now holds main and wp/B0.11-B1-model.
Order of work (the owner's, 2026-12-10, unchanged):
  1. B0.11, its remaining modules in the specification's order (section 9): B1 core.model, B2 core.lod, F core.units, B3 core.api, C1 infra.migrations, C2 server.register, C3 server.projects, C4 server.library, C5 infra.localdb, D1 web.properties, D2 web.elements, E close (review, full suite, the owner's catalogue review and try-out).
  2. B0.12 Space planning on the grid (approved, D-081).
  3. B0.6 Rule sheet and rule engine.
  4. B0.7 Agent runtime and tools and B0.8 Feasibility report (they may run side by side).
  5. B0.9 Self-audit and issues.
Each module: its own branch, tests first, its own pull request, merged with `just merge` (D-066). Each package closes with an independent review and the owner's acceptance where its specification requires it.
Next: B0.11 module B1 on wp/B0.11-B1-model.
```

```text
Hand-off, 2026-12-10, late (B0.11 in progress):
State: Pull requests 32 (the process change D-066 with B0.5), 33 (B0.10), 34 (B0.11 module A, with all the records) and 35 (B0.11 module A5: catalogue layers, coded errors, IDS files; V11, V17, V18) are merged with `just merge`. B0.5 is in review until V17 (go-live); B0.10 is done after an independent review whose findings were fixed test-first. Module B1 starts on `wp/B0.11-B1-model`.
Watch out for: on a branch made before D-068, git does not ignore `data/`; stage files by name (D-086). The local database's passwords were changed after the mistake. A squash merge hides shared history: bring main into a stacked branch by merging the merged branch's last commit, then main with `-s ours` (D-083).
Next: module B1 (`core.model`), in a fresh session, on `wp/B0.11-B1-model`. Then B2, F, B3, C1 to C5, D1, D2, E, then B0.12.
```

```text
Hand-off, 2026-12-10, T26 (B0.5 in progress):
State: All modules and the review fixes are merged on wp/B0.5-web-shell and pushed (1bf0c98). T1 to T25 are done. T26: `just try` is added; the complete `just check` was run once, and found one real fault (a typed width lost in Properties), now fixed test-first; the failing files and the remaining check steps were re-run and pass. The table of V1 to V25 is in the log, and the specification is reconciled with D-060 and D-061 (cc9bca6). V19 passes with the graphics card (98.6%, 886 MB). Decisions D-056 to D-061; D-061: local development, phased go-live, so V17 and B0.4 V13 wait for it. The merged worktrees are removed.
Since then: pipeline run 48492827494 failed V10 slowed (90.6%, every late frame two screen frames) and Firefox (no WebGL on the pipeline machine). The owner decided D-063 (33 ms is two screen frames). The second independent review's findings are fixed (D-062): a queued undo survives a reload, the project form keeps its settings, and test builds go to `dist-dev`. Without 3D graphics, each view now says so and the workspace keeps working. Firefox in the pipeline may draw in software. Pipeline 48501776979 on e02ee9e: V10 passes; still open: (a) plot tracing fails intermittently (2 of 5 complete runs); (b) Firefox on the pipeline machine cannot draw 3D, so V20's Firefox step fails there (passes locally): the owner to decide where it is judged. Final report given to the owner. Then the owner decided D-064 (Firefox's 3D step judged on a real computer) and the tracing test was fixed (D-065); pushed 7c092d4, pipeline in flight. If it is green: open the pull request, then wait for the owner's V18 try-out and V10 look before merging. **Later on 2026-12-10:**
- The owner made the repository public, so GitHub's minutes are free.
- B0.5's V8 typing fault was fixed (commit 326d5ea; pipeline run 48520863952 in flight).
- Process overhaul D-066 is on branch `wp/process-modular-testing`. It covers tests by area, the pipeline in parallel parts and `just check --failed`.
- B0.10 Local database (D-067) is built on `wp/B0.10-local-database`, which also carries the process branch; pipeline in flight. The owner's permanent database is set up at `%LOCALAPPDATA%\Arcazar\local`, port 5433.

B0.10 also passes the backup password through the environment (54ae89f). Run 48523541980 was cancelled by that newer push, which is expected; the run on 54ae89f is in flight.

Later still on 2026-12-10:
- B0.5's V15 leak was fixed test-first (2ed38bd). Run 48524943507: 136 of 137 passed, and V15 now passes. Only V10 timing failed (90.4% against 95%), because B0.5's own pipeline still runs timing beside the other tests; the new pipeline's timing job passed. Merge order: the process branch, then B0.5.
- B0.10's pipeline was fully green (run 48524099412).
- D-068: the local database and PostgreSQL's programs now live in `data/`, which git ignores (9ce4d62). The old AppData copy is kept, stopped, until the owner confirms it can go.
- B0.11 "Element properties in the database" is drafted from research. It waits for the owner's G1 approval, and for his answer on building it before B0.6. No code yet.

B0.11 (approved 2026-12-10, before B0.6):
- The specification was updated for properties staged by level of development (D-069, D-070), from three research passes.
- Module A, the catalogue, is done on `wp/B0.11-catalogue` (86d1983): 98 properties, 25 kinds, milestones D1 to D6, 22 tests.
- The owner's review page: https://claude.ai/artifact/7JyWdRgibrcvRCribVsgAG
- The owner's review (2026-12-10) produced D-071 (units at set-up) and D-072 (catalogue version 2).
- Module A2 is done: 188 properties, 66 kinds, 243 families, 30 variants; 34 catalogue tests.
- The review page was republished.
- Module F (units) is specified, not built.
- The owner's second review asked for room types, sizes, colours, relationships and grid-aligned planning (D-073).
  - Module A3 is done: 70 space types, 17 reference minimums, 50 relationships, 9 tests.
  - The new package B0.12 "Space planning on the grid" is specified. It is a draft, waiting for the owner's G1 approval, and comes after B0.11 and before B0.6.
- Finding: NBC 2016 was withdrawn on 30 April 2026. SP 7:2026 (NBCS) replaces it and is voluntary. The authority's bye-laws govern, so the B0.6 rework adds room minimums per authority (backlog).
- Next: B0.11 module B, the model and the level-of-development engine. Then F, then B0.12 once approved.

**Next:**
1. The pipeline results.
2. Pull requests: B0.5, then process, then B0.10.
3. Merging waits on the owner's B0.5 try-out (V18) and B0.10 `just run` (V5).
4. Then part C: rework the specifications of B0.6 to B0.9, with modules, no CI-timed frame checks, a fake model plus OpenRouter, and Claude-researched inputs: criteria, the Uttar Pradesh sheet, the Delhi sheet and verified reference sites.

**Owner's direction for B0.6 (2026-12-10):** during Understand, review every rule on the sheet against his own requirements, and make each one work both by hand (rule sheet panel: view, confirm, correct) and through the same commands the AI agents use. The owner may be using `just try`, so local browser tests wait (same port 4173).
Next: act on the pipeline and the review; set the specification to in-review; give the owner the 8.5 steps through `just try` (V18) and the V10 look; final report. PostgreSQL: set ARCAZAR_PG_BIN=C:/Users/arpra/tools/pgsql/bin.

Hand-off, 2026-12-10 (B0.5 in progress):
State: The owner approved the layout and plan (D-040 to D-048); D-049 (own DXF reader) was taken on his standing instruction. Standing instruction: decide on his behalf, finish B0.5 without stopping, then report every decision with its reason. T1 to T8 are done and merged on wp/B0.5-web-shell; all quick, screen and browser tests pass.
Done also: Module D (T13 to T16), merged; D-050; the degree arithmetic moved into the core, merged. Module C (T9 to T12, T20a) is joined and merged (D-051, D-052): quick tests, 46 browser tests and 48 database tests pass locally. The branch is pushed; pipeline run 48453024697 all green. Module E (T17 to T20) merged (D-053, D-054); 62 browser tests pass. T25 recorded: preview copies wait on billing (D-038), V17 open. In flight: Module F (T21 to T24) on branch module-f; fixes for the independent review's findings (lost or doubled queued changes, undo across authors, typed values, DXF spline vertices, a V15 check that could not fail) on branch review-fixes, both in worktrees. Decision D-055. Next: merge F, then T26 (every check, a one-command local try-out for the owner, reconcile, final report). Before committing in a worktree, run just test there (the hook tests the main folder). Merge them, then switch Module D's PlotCore to the worker.
Next: Module E (T17 to T20a), then F (T21 to T26). PostgreSQL 18.1 programs are in C:/Users/arpra/tools/pgsql/bin (set ARCAZAR_PG_BIN).

Hand-off, 2026-12-09 (plan reassessed, D-039):
State: the owner asked for an unbiased reassessment, including a pivot to desktop. Three reviews (the plan, and the earlier Alfatrees Desktop project's two halves) found the browser plan sound and the earlier project's geometry and rules unusable as code. The owner approved D-039: browser plan stays; server figures are official (plan rule 11); geometry tested against independent values (rule 12); large-model measurement and browser smoke test added to B0.5 (R20, R21); feel trial at B1 start; strict reuse rules; reuse items in backlog 21-30.
What B0.5 should know: R20, R21 and V19, V20 are new. Step 16 asks the owner about billing first (D-038). Only extra bearings test cases may come from the earlier project, each worked out again by hand.
Next: /wp-start B0.5 in a fresh session.
```

```text
Hand-off, 2026-12-09 (deployment deferred, D-038):
State: the owner chose not to switch on billing or deploy until the application has screens to use. B0.4 stays in-review; V13 is unchanged and runs later on the same deployment as B0.5's preview copy. B0.5 may start now (D-038 item 3), against the local server.
Next: /wp-start B0.5 in a fresh session. At B0.5 step 16 (preview deployments), stop and ask the owner whether to switch billing on (D-038 item 5).
Waiting on owner: nothing for B0.5 to start. The deferred deployment items are listed in "Deployment, deferred (D-038)" below.
```

B0.1, B0.2 and B0.3 are done and merged. Backlog 13 is done (D-032). **B0.4 is merged into main and stays `in-review`** (D-033 item 7): every check passed except V13, the owner's sign-in on the test deployment, which needs his AWS account. It becomes `done` in a small follow-up change after V13. The owner's step-by-step list: B0.4 log, section 10, "For the owner". Next: the owner's AWS steps, then the deployment and V13 (Claude, about one session); B0.5 can then start (`/wp-start B0.5`, fresh session).

```text
Hand-off, 2026-12-09 (B0.4 follow-up: Google Cloud, D-037):
State: at the owner's request, hosting and sign-in moved from AWS to Google Cloud, Mumbai (D-037), on branch wp/B0.4-google-cloud. The owner opened the project arcazar-test and the service account claude-deployer; Claude connected and confirmed access. Billing is not linked yet, so the paid services cannot be switched on. Code added with tests first: Google storage (api/storage/gcs.py), Identity Platform tokens (ARCAZAR_SIGN_IN), the job waker (ARCAZAR_JOB_WAKER, api/jobs/waker.py), the run-once worker (start.sh worker-once), lease renewal (backlog 16), and infra/README.md rewritten.
What later packages should know:
- gcloud on this computer: set CLOUDSDK_CONFIG=C:\Users\arpra\.gcp-arcazar\gcloud-config; gcloud.cmd is in %LOCALAPPDATA%\Google\Cloud SDK\google-cloud-sdk\bin. The key never enters the repository or the chat.
- B0.5's sign-in screen uses Identity Platform (email and password).
Waiting on owner: B0.4 log section 10, "For the owner", item 2 (link billing, budget, switch on sign-in). Then Claude deploys and gives the V13 steps (backlog 18).
```

```text
Hand-off, 2026-12-09 (B0.4 merged, in review):
State: B0.4 merged into main with `just merge`; status in-review until V13. V1-V12, V14, V15 passed on the final code (log section 7); independent review: 14 findings, 7 fixed with tests, the rest recorded (D-036, backlog 15-17). V13 waits on the owner's AWS account.
What later packages should know:
- Server code: `services/api/src/api/`. Start: `python -m api`; worker: `python -m api.jobs.worker`; migrations: `python -m api.migrate` as `arcazar_owner`. Settings: `ARCAZAR_*` (see `infra/README.md`).
- Every request runs in `db.tx(account, project)`; row-level security does the separation. A new route needs a case in `tests/route_cases.py` (V7 fails otherwise) and gets the sign-in and leak tests from it.
- The worker connects as `arcazar_worker`, the only role allowed `app.claim_job` and `app.expire_jobs` (D-036).
- Database tests: marker `database`, `just test-db`; they need PostgreSQL (`ARCAZAR_PG_BIN`) and never skip. Until the owner's item 1, they run only in the pipeline.
- Third-party libraries only in their wrapper modules; ruff TID251 enforces it (`pyproject.toml`).
- Unexpected faults are caught in `web.py`'s middleware and logged by type only.
Watch out for: one pipeline run now uses about 15 free minutes (Tests about 11, image build about 5).
Waiting on owner: B0.4 log section 10, "For the owner" (items 1 to 4 for V13).
```

```text
Hand-off, 2026-12-09 (B0.3 closed):
State: B0.3 is done. Merged into main with `just merge`. All 13 acceptance checks passed on the final code (log section 7); independent review: 6 findings fixed, 2 explained, 1 decided by the owner (D-031); no open finding. Owner acceptance not required. Pipeline run 48143456192 green.
What later packages should know:
- The model lives only in `crates/core-model` (the old `crates/model` until B0.14 T14); everything reaches it through `crates/core-api`: JSON text in, `{"ok": …}` or `{"error": {code, message}}` out. Builds: `core-wasm` (browser), `core-py` (Python module `core_py`), `core-cli`.
- Never write a request or answer type by hand. Change `crates/core-api/src/shapes.rs` (or a command's argument struct), then `just types`; `just types-check` fails the pipeline otherwise. TypeScript: `apps/web/src/state/generated/core-api.ts`; Python: `services/api/src/api/core_api.py` (moved there in B0.4 so the server imports it).
- Identities are 32 lower-case hex digits and come from the caller (the server, B0.4): the core never invents one. Time is milliseconds since 1970, also from the caller.
- The core's entries and saved states carry project and option; the server stores them in tables with the account (D-031 item 3). Store every entry `apply` returns, and the `upgrade` entries `open` returns; when an answer says `save_state_due`, call `save_state` and store it (every 200 history entries, D-031 item 4).
- `just same-hash` (V7) proves native, browser and Python give the same hash; it is part of `just test-all`.
- Speed (V12, `just bench`): a width change on 1,000 terraced blocks takes about 0.7 ms of its 1 ms budget, the smallest margin.
Watch out for: the commit hook still fires on shell commands holding multi-line scripts (backlog 9).

Hand-off, 2026-12-08 (B0.2 closed):
State: B0.2 is done. Pull request 25 merged into main with `just merge 25`. All 16 acceptance checks passed on the final code (log section 7); independent review: 3 defects fixed with tests, 2 coverage gaps closed or deferred (backlog 14); no open finding. Owner acceptance not required.
What later packages should know:
- Geometry lives only in `crates/geom2d` (offsets, setbacks, booleans, measures, triangulation) and `crates/spatial` (nearest point). Never call i_overlay, cavalier_contours, earcut, rstar or Clipper2 directly (V13 refuses it).
- An offset is a moved line (owner's definition, D-029): each edge moved parallel, trimmed or extended to meet. Setbacks: `offset_per_edge`, arcs as straight pieces within 0.1 mm.
- Walls (B2) and 3D faces (B3): `offset_polyline`, verified for one distance on every segment, at most 3 arcs. Different distances per segment need backlog 11 first.
- Tolerances come only from `geom2d::tolerance`. A sagitta below 1e-6 m is refused.
- Random runs print their seed; replay with GEOM_SEED. The 100,000-case run takes about 8 minutes, the Clipper2 comparison about 10 to 11.
- Test builds keep cavalier_contours' internal debug assertions off (D-029 item 7).
- The commit hook also fires on shell commands holding multi-line scripts (backlog 9): write scripts and commit messages to files.
Watch out for: one pipeline run uses about 12 free minutes now (the Tests job is about 10).
Waiting on owner: nothing for backlog 13, B0.3 or B0.4 to start. Items 2 to 6 below are needed later.
```

## State line replaced on 2026-12-20 (B0.6a)

**Next:** B0.14 is done (2026-12-20, D-141 to D-143): the model core is rebuilt once (`core-model`, `core-graph`, `core-authority`, `core-api`) and the old crates are deleted. Before B0.6 starts, the packages still in review are settled (B0.5, B0.11, B0.12, below). Then B0.6 (rules for one authority), whose specification is first revised to the plan (D-103). What B0.6 should know from B0.14: every model change goes through the authority and carries its base, its epoch and the hash of its values; free texts are stored apart by reference; each project computes from its pinned catalogue and layers; projects saved before B0.14 are refused with a clear message, and the owner's local projects of that kind are kept in the backup `data/backups/20261219-205204`; backlog 107 (the server's own base and engine checks for agents) belongs before the first agent writes. D-131 items 1–4, 6 and 7 remain in force.

## The owner inputs of phase B0, as they stood at its end (moved here 2027-01-02)

From `docs/core-build-plan/12-phases-and-packages.md` § 12.12, which also lists the outside people needed later. "Needed by" dates are proposals.

| # | Input | Blocks | Needed by | What goes ahead without it |
| --- | --- | --- | --- | --- |
| 1 | One real DXF survey of a plot, with one dimension you know | Script A of B0.18 (the survey step only) | 16 Dec 2026 | The rest of B0.18, and all of B0.13 |
| 2 | Claude's browser try-out (D-121): the B0.18 try-out of scripts A, B and C is run by Claude, not in an owner sitting; you may try any package at any time. Still yours: starting `/wp-verify B0.12` (its close follows the try-out, D-114) | The close of B0.12 | 19 Dec 2026 | Everything: B0.13 and B0.18 go on |
| 3 | **Done 2026-12-14** (worded by Claude on his instruction; D-124): `SECURITY.md` wording and the correction of `docs/process/automation.md` | Part of B0.13 | 19 Dec 2026 | All else |
| 4 | **Answered (D-147).** The one UP authority and building category (the build session proposes it, with reasons), and the bye-law document in force (O-3) | B0.6 | 26 Dec 2026 | B0.13, B0.14, B0.16 |
| 5 | A Claude API key with a monthly spending limit, in the host's secret store (O-8) | The research step of B0.6; all of B0.7 | 2 Jan 2027 | B0.13, B0.14, the engine part of B0.6 |
| 6 | Five reference sites with your own hand calculations (O-4) | B0.6 acceptance; the B0 exit test | 9 Jan 2027 | B0.6 is built on synthetic sites; holds back no package, only the phase gate (D-153) |
| 7 | Three written briefs in your own words, for three of the sites | B0.15, B0.7 | 16 Jan 2027 | Built and tested on synthetic briefs; holds back no package, only the phase gate (D-153) |
| 8 | Any reversal of the defaults FO-1, FO-2 (rules) | The B0.6 amendments | 26 Dec 2026 | Work proceeds on the defaults |
| 9 | **Taken under your authority of 2026-12-24 (D-189): our own packer.** Decision on FO-13 (solver), after the B0.16 report; you may still change it | B1.6 | B0 exit | All of B0 |
| 10 | Decision on FO-7 (cap per run, platform valve) | B0.7 (cap per run) | 2 Jan 2027 | Work proceeds on the defaults |
| 12 | O-13 (try-out cap): **answered, no cap (D-121, 2026-12-13).** Still open: the other process proposals of FO-20 (D-114 item 3); not blocking | The process changes in B0.18 | 19 Dec 2026 | Work proceeds without the tiers |
| 13 | **Answered 2026-12-17: yes (D-130).** **B0.18 V9 set-up.** V9 (dragging a room through the screen) is now set up with Snap turned off, because with Snap on the room would now snap and land somewhere else. Every expected value and check of V9 is unchanged; it reproduces the old result exactly. Because it changes how a check is set up, it needs your approval. | Owner |
| 14 | **Answered 2026-12-17: yes (D-130).** **B0.18 C4 test.** The walk found that two rooms can overlap without a warning (C4). Because an overlap check is a new feature, it went to the backlog (item 64), and the walk's test for it was taken out of pull request 110 before merging; the failing run is kept as evidence. Taking a test out needs your approval: approve, or ask for it to be kept (it would then keep the walks red until the overlap check is built). | Owner |
| 15 | **Answered 2026-12-17: yes (D-130).** **Leftover test databases.** 102 test database processes left by earlier test runs are still running (none is your permanent database; none accepts connections). They make local browser tests fail at random. May Claude stop them? | Owner |
| 16 | **Answered 2026-12-18: yes, 17.98 m² (D-130).** **B0.18 script C, step C2: the Study's expected area.** After the F14 decision (B0.12 R7 kept: the wall centre on the grid line, 230 mm walls), a room drawn in a 4 × 5 m bay is 3.77 × 4.77 = 17.98 m². Script C's check expected 19.08 m². The change (in pull request 146, merged) sets it to 17.98 m². Every other value is unchanged. Please answer yes or no. | The close of B0.18 | 19 Dec 2026 | If no, 146's check value is put back and the room size rule is decided again |
| 13 | The floor-to-floor height you would call usual (D-119 item 6): **answered, 3.0 m, usual range 2.7 m to 4.5 m (D-121, 2026-12-13)** | Nothing now; B0.18 applies it | — | — |
