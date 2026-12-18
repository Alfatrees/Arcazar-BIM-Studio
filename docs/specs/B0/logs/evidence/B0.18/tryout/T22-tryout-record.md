---
id: B0.18-T22-TRYOUT
title: "B0.18 T22: Claude's browser try-out record"
type: work-log
status: in-progress
owner: Prakash
updated: 2026-12-18
phase: B0
package: B0.18
summary: "Each step of scripts A to D, with hand working, faults and screenshots."
---
# T22: Claude's browser try-out, scripts A to D (R37, V29)

Date: 17 December 2026. Run by Claude (subagent), in a Playwright browser at 1440 by 900.
App: `just try` equivalent at http://localhost:4173, throw-away database, built from main 6ad0d14, test person "prakash".

How it was driven: on-screen controls only. Clicks, typing, keys and drags. Where a click had to land on a map or plan point (no button there), real mouse input at screen coordinates was used (Playwright `page.mouse`). The page was reloaded through the address bar for step A6. No page-link writes, no test hooks, no `browser_evaluate`, no direct server calls.

Result in short: scripts A and B were walked in full. Scripts C and D could not be run. At about 18:50 the try-out server's throw-away PostgreSQL stopped. After that every server call answered 500, including `/api/v1/me`, so no project would open. This is an environment stop, not a judged fault of C or D. Both need running again on a fresh `just try`.

Second sitting, 17 December 2026, late night: a fresh throw-away database built from main 88de09a, same address, same test person, same way of driving (on-screen controls only; real mouse input at screen coordinates for map and plan points). `browser_evaluate` was used read-only only, to test whether a button is the top element under its own centre (is it covered?) and to read the view cube's marked face and a field's read-only flag; nothing was changed through it. In this sitting the fixed steps were walked again (R38), and scripts C and D were walked in full. `C0-layout.png` was taken again in this sitting and replaces the earlier picture of that name.

## Script A: the workspace and the map (B0.5)

Layout at the start: `A1-layout.png` (also `A1-opened.png`, taken before this session). Plan on the left, 3D on the right ("Two windows side by side"). The left dock has Project browser, Layers and Properties as tabs. Arcazar AI is at the bottom right. The view cube sits top right in the 3D window.

| Step | Result | Working and notes |
| --- | --- | --- |
| A1 | Done before this session | The project opened by itself. The layout matched D1. |
| A2 | Passed | Site > Search an address, typed "Hazratganj, Lucknow". Eight results, all in Lucknow. Picked "Hazratganj Chauraha, 226001". The map moved there and the pin was set at 26.846642° N, 80.946310° E. That is the Hazratganj crossing in central Lucknow, so it is right. The three "Hazratganj" rows are three different places with different postcodes, not repeats. The outside map and the address search could both be reached from this machine. |
| A3 | Passed | Site > Trace on the map. The panel said "one screen pixel is 0.133 m". I clicked 4 corners, 150 px by 225 px apart, then clicked the first corner to close. Expected about 150 × 0.133 = 19.95 m by 225 × 0.133 = 29.9 m. Shown: edges 19.994, 29.830, 19.994 and 29.830 m. Area 596.42 m². Check: 19.994 × 29.830 = 596.42 m². Perimeter 2 × (19.994 + 29.830) = 99.648 m, as shown. The north–south edge is 0.53% shorter per pixel than the east–west edge. That matches the earth's shape at 26.8° N: (1 − e²) ÷ (1 − e² sin²φ) = 0.99331 ÷ 0.99864 = 0.9947. So the core measures on the real earth, not on the flat web map. That is right. After Apply: "Plot 596.42 m², traced on the map". |
| A4 | Passed | There is no owner survey on this machine, so I used the V8 fixture `tests/dxf/known-dimension.dxf`. Site > Import a DXF plot > Choose a DXF file. Units of the drawing: metres, from the drawing. The edge list showed 0.030, 0.040, 0.030 and 0.040 m, perimeter 0.140 m. I picked Edge 1 (0.03 m), typed a known length of 30 m and moved on. The factor is 30 ÷ 0.03 = 1000. The edges became 30.000, 40.000, 30.000 and 40.000 m. The area became 1,200.00 m², because 0.03 × 0.04 × 1000² = 1200. Perimeter 140.000 m. Apply asked "Replace the plot?" and I chose Replace. The plot read "1,200.00 m², from a DXF drawing". On screen it was 302 px tall: 302 × 0.133 = 40.2 m, which is right. The plot sat over the pin, so I used Move plot: 20 m east and −5 m north, then Apply. It moved 151 px east (20.1 m) and 38 px south (5.05 m). The area stayed 1,200.00 m². |
| A5 | Passed, with faults F1 and F2 | The window buttons are at the bottom right. The four-window button is grey; its tooltip says "Four windows: arrives in B2". One window gave the plan alone. Two windows gave plan and 3D again. Moving in one window: zooming the plan (1:504 to 1:361) did not move the 3D view, which is what I expected for two different views. Turning the 3D view moved the 3D camera marker on the plan, from the south-east corner to the east side. So the plan follows the 3D camera, as expected. |
| A6 | Passed | I reloaded the page, then went to Switch project > All projects and opened the project again. The pin, the 1,200.00 m² plot at its moved place, Two windows, and the address "Hazratganj Chauraha, 226001, Hazratganj, Lucknow, Uttar Pradesh, India" (Manage > Project information and units) were all kept. The plan zoom went back to 1:504 and the 3D camera went back to south-east (note N5). Screenshot: `A6-reopened.png`. |
| A7 | Notes below | |

Faults found in script A:

- **F1. A second plot outline is left behind in the wrong place after the window layout changes.** Step A5. What I did: traced, imported and moved the plot in Two windows, then pressed One window. Expected: one plot outline, on the plot. What happened: a dashed outline the size of the plot was drawn about 360 px (about 48 m) east of the real plot. That is where the plot had been on the screen in the narrower window. Back in Two windows it lies on the plot again. After a reload it is drawn correctly. An architect could take it for a second plot or a wrong position. Severity: **medium**. Module: **web.canvas** (the plan's overlay is not redrawn when the window is resized; it could also be web.map). Screenshot: `A5-stale-dashed-outline.png`.
- **F2. Tool panels open over the 3D window and hide the view cube.** Steps A2 to A5. What I did: opened Search an address, Trace on the map, Import a DXF plot and Move plot in Two windows. Expected (D-121 item 4): nothing on the right but Arcazar AI, and the 3D window and its cube left clear. What happened: each tool panel floats at the top of the right half. It covers the 3D window's view cube and Orbit/Pan buttons and part of the model. Severity: **medium**. Module: **web.shell**. Screenshot: `A5-tool-panel-covers-view-cube.png`.

Notes from script A (low, no fault raised):

- N1. After a search or a trace is applied, the status bar still shows the tool's prompt ("Search an address: type at least three letters."). This is the same kind of issue as the known "messages not cleared by a later success", seen here in the status bar. **Known.**
- N2. In the DXF panel, the outline's radio label still reads "PLOT 0.00 m²" after scaling, while the totals below read 1,200.00 m².
- N3. The left dock covers about 268 px of the 720 px plan window. The traced plot was partly hidden under it.
- N4. The switcher menu reads its last item as one item, "All projects New project". The "All projects" tooltip stays on screen after the project opens again.
- N5. Plan zoom and the 3D camera are not kept across a reload.
- Console: only the logged `favicon.ico` 404 and the map's "circle-11" warning. **Known.**

**B0.5 (A), 2026-12-17: passed.** Every step was done. There is no critical or high fault. The open faults are medium: F1 (web.canvas) and F2 (web.shell).

## Script B: element properties (B0.11)

Layout at the start: `B1-layout.png`. It is the same as in A. The status bar reads "Feet and inches · Square feet".

| Step | Result | Working and notes |
| --- | --- | --- |
| B1 | Passed | On the projects page, Unit system had Metric and Imperial. With Metric a second drop-down shows Metres, Centimetres and Millimetres. With Imperial: "Lengths: Feet and inches", and the area unit and plot area unit both read Square feet. There is no area choice. I created "Try-out B feet house" with Imperial (`B1-projects-page-imperial.png`). It opened by itself. |
| B2 | Passed | Concept > Box. The defaults read 32′-9 3/4″ by 32′-9 3/4″, floor height 9′-10 1/8″. Check: 10 m ÷ 0.3048 = 32.808 ft = 32 ft 9.70 in, which rounds to 9 6/8 = 9 3/4 in at 1/8″. 3 m = 9.843 ft = 9 ft 10.11 in, which rounds to 10 1/8 in. I typed Width 30′ and Depth 40′-6″, and they showed as 30′-0″ and 40′-6″. I clicked the plan. The label read 1,215.00 ft²; check 30 × 40.5 = 1,215. In Properties I set Floors to 2. Height became 19′-8 1/4″: 6 m = 19.685 ft = 19 ft 8.22 in, which rounds to 8 2/8 = 8 1/4 in. Concept > Promote to > Block gave Footprint 1,215.00 ft² and Built-up area 2,430.00 ft² (2 × 1,215). |
| B3 | Passed, with fault F3 | The Properties tab asked one question: "What is the occupancy (NBC group) of Box? (needed for LOD 100)". The list ran from A Residential to J Hazardous, 9 entries. I chose A Residential, and Level reached went from Brief to LOD 100. Is it the question I would ask? Yes, occupancy is the first thing at this stage. A designer would soon also want the number of dwelling units and the plot's permitted use. Those can come later. Screenshot: `B3-questions.png`. |
| B4 | Passed, with fault F4 | The Elements tab lists Level 1, Ground, the block, the project and the site. With "Needs input" ticked, only the project (target Brief: design phase and principal use are empty) and the site (no latitude, longitude, address or authority) remain. Both do need my input, so the filter is right. |
| B5 | Passed | Name "Box" changed to "Rai house", then I clicked away: kept. Floors 2 changed to 3, then I clicked away: kept. Height 29′-6 3/8″: 9 m = 29.528 ft = 29 ft 6.33 in, which rounds to 6 3/8 in. Built-up 3,645.00 ft² (3 × 1,215). |
| B6 | Passed | Undo: Floors went back to 2. Undo: Name went back to "Box". Redo: Name became "Rai house". End state: Rai house, 2 floors, 19′-8 1/4″, 2,430.00 ft². That is what I expected. |
| B7 | Passed | I typed a floor-to-floor height of 16′ and clicked away. It was accepted and shown as 16′-0″. A note said: "Floor-to-floor height: 16′-0″. Outside the usual range, 8′-10 1/4″ to 14′-9 1/8″. A reference, not a limit." Check: 2.7 m = 8.858 ft = 8 ft 10.30 in, rounded to 10 2/8 = 10 1/4 in. 4.5 m = 14.764 ft = 14 ft 9.17 in, rounded to 9 1/8 in. Height 2 × 16 = 32′-0″. Screenshot: `B7-unusual-value.png`. |

Faults found in script B:

- **F3. Once the occupancy question is answered, occupancy disappears from the Properties tab.** Step B3. What I did: answered Occupancy with "A Residential". Expected: the answer stays visible and can be changed in Properties. What happened: the question and its drop-down go away, and nothing in the Properties tab shows the block's occupancy any more. It can only be seen and changed in the Elements tab. Severity: **medium**. Module: **web.properties**. Screenshot: `B3-questions.png` (taken after the answer).
- **F4. The Elements tab shows raw unit codes and empty area units.** Step B4. What I did: opened the Elements tab in the Imperial project. Expected (R21, V17): plain names, with area units never empty. What happened: the project row shows "Unit system: imperial" and "Length unit: ft_in", and Area unit and Plot area unit are empty. The Project information screen does show plain names. This is in the scope of both B0.11 and B0.18 (D-122 item 3). Severity: **medium**. Module: **web.elements**. Screenshot: `B4-elements-raw-unit-codes.png`.

Notes from script B (low):

- N6. The status bar keeps the old name: "Selected Box: …" after the block was renamed "Rai house".
- N7. The same field is labelled "Floors" in Properties and "Floors above ground" in Elements. The script uses the second name.
- N8. Rotation is shown as "0.0000°". Four decimals are more than a designer needs.
- N9. A promoted block keeps the name "Box". The Elements tab lists Level 1 above Ground and calls the rows "the project" and "the site" in lower case.
- N10. The default floor-to-floor height in an Imperial project is 9′-10 1/8″ (3 m converted). A feet user would expect a round 10′-0″.

**B0.11 (B), 2026-12-17: passed.** Every step was done. There is no critical or high fault. The open faults are medium: F3 (web.properties) and F4 (web.elements, also B0.18 scope).

## Re-walk of fixed steps (R38), 17 December 2026, late night

Project "Try-out R38 Hazratganj" (Metric), made on the projects page; it opened by itself (`R38-new-project.png`). Then the steps of A2 to A5 again, in Two windows.

| Fault | Result | Working and notes |
| --- | --- | --- |
| F2, Search an address (A2) | Passed | The panel opens over the left dock, just below its tabs (`R38-F2-search.png`). The 3D window, its cube and its Orbit and Pan buttons are clear. Hit test: the dock's three tabs and its Minimise and Close buttons are each the top element under their own centre, so they can be clicked. Picked "Hazratganj Chauraha, 226001": pin 26.846642° N, 80.946310° E, as in A2. |
| F2, Trace on the map (A3) | Passed | Same place, 3D clear (`R38-F2-trace.png`). Four corners 150 px by 225 px apart. Edges 19.994, 29.830, 19.994, 29.830 m; area 596.42 m², the same as in A3. Check: 19.994 × 29.830 = 596.42 m². Perimeter 2 × (19.994 + 29.830) = 99.648 m, as shown. |
| F2, Import a DXF plot (A4) | Passed | Same place, 3D clear (`R38-F2-dxf.png`). `known-dimension.dxf`, Edge 1 (0.03 m), known length 30 m: edges 30.000, 40.000, 30.000, 40.000 m, area 1,200.00 m² (0.03 × 0.04 × 1000² = 1,200), perimeter 140.000 m. Replace. The outline's radio label still reads "PLOT 0.00 m²" (N2, still open). |
| F2, Move plot (A4) | Passed | Same place, 3D clear (`R38-F2-move.png`). 20 m east, −5 m north. The plot moved 151 px east (151 × 0.133 = 20.1 m) and 37 px south (4.9 m). On screen it is 226 px by 302 px: 226 × 0.133 = 30.1 m, 302 × 0.133 = 40.2 m. |
| F2, Bearings and distances | Passed | Same place, 3D clear (`R38-F2-bearings.png`). Hit test with this panel open: dock tabs, Minimise, Close, all seven cube buttons, Orbit and Pan are each the top element under their centre. |
| F1, One window after the plot work (A5) | Passed | Plan tab chosen in Two windows, then One window: one outline only, on the plot (`R38-F1-one-window-after-two.png`). Zoomed out one step: still one outline (`R38-F1-one-window-zoomed-out.png`). Back in Two windows: one outline (`R38-F1-two-windows.png`). At 1:220 the plot is 517 px by 690 px: 517 ÷ 690 = 0.749, and 30 ÷ 40 = 0.75. A new fault was found on the way (F6, below). |
| F4, Elements tab, Metric | Passed | The project row reads Unit system "Metric", Length unit "Metres", Area unit "Square metres", Plot area unit "Square metres" (`R38-F4-elements-metric.png`). The four cells are read-only: I clicked Area unit, typed "xx" and pressed Tab; it still read "Square metres". |
| F4, Elements tab, Imperial | Passed | New project "Try-out D feet house" (Imperial): "Imperial", "Feet and inches", "Square feet", "Square feet" (`R38-F4-elements-imperial.png`). |
| F5, "Level not set" from area units | Passed | A new project reads "Level not set, target Brief" only while Design phase and Principal use are empty. I typed D1 and A: the row became "Level Brief, target Brief" (`R38-F5-level-brief.png`). The area units no longer hold it back. On the way: typing "Concept" in Design phase was cleared without a word on the row (F20). |

Faults found in the re-walk:

- **F6. After One window, the plan opens at world scale.** What I did: in Two windows the 3D tab was active (I had pressed Tab in a field and focus went to it); I pressed One window, which showed the 3D; then I clicked the "Plan: Ground" tab. Expected: the plan at the plot, as before. What happened: the plan opened at 1:16,507,799, showing all of India; the plot could not be seen. Fit brought it back at 1:220. Severity: **medium** (the plot looks lost). Module: **web.shell** (or web.canvas). Screenshot: `R38-F1-one-window-plan.png`; after Fit: `R38-F1-one-window-plan-fit.png`.

**R38 re-walk, 2026-12-17: F1, F2, F4 and F5 passed.** One new medium fault (F6) and one low one (F20).

## Script C: space planning on the grid (B0.12)

Second sitting. Project "Try-out R38 Hazratganj" (Metric), with its 1,200.00 m² plot. Layout at the start: `C0-layout.png`. As set-up I made a block on screen: Concept > Box, 12 m by 15 m, clicked inside the plot, Floors 2, Promote to > Block (`C0-block.png`). Footprint 180.00 m² (12 × 15), built-up 360.00 m² (2 × 180), height 6.000 m (2 × 3.000). Figures: coverage 180 ÷ 1,200 = 0.15, floor area ratio 360 ÷ 1,200 = 0.30, as shown.

| Step | Result | Working and notes |
| --- | --- | --- |
| C1 | Passed, with fault F7 | Concept > Area schedule, template "House, 4 bedrooms, two storeys", Use template: 19 rows. Sum of the rows except the balcony: 5.67 + 22.68 + 10.80 + 9.72 + 3.60 + 4.32 + 12.87 + 3.60 + 3.15 + 14.58 + 19.80 + 14.58 + 18.90 + 14.58 + 25.74 + 4.86 + 16.20 + 5.40 = 211.05 m², the carpet area shown. Circulation 10 % = 21.105, shown 21.11. Gross 211.05 + 21.11 = 232.16 m², as shown. Balcony 9.00 m² under "Outdoor, not counted". In Room list I added my own room: "Home office", Private cabin, 9 m², count 1. The carpet area became 220.05 (211.05 + 9), circulation 22.01, gross 242.06 (220.05 + 22.01). Correct. The Programme panel floats over the top of the plan and the 3D window, and in Room list grows to almost full height over the 3D model (F7). Screenshots: `C1-area-schedule-open.png`, `C1-room-list.png`. |
| C2 | Passed, with faults F11, F14, F15, F17 | Architecture > Datum > Grid, Bays across 4, 4, 4 and Bays along 5, 5, 5. I clicked the block's north-west corner: the grid was drawn going north from it, almost all outside the block (F11, `C2-grid.png`). Undo, then a click at the south-west corner: the grid covers the block exactly (`C2-grid-sw-corner.png`). Lines 1 to 4 are 92.3 px apart at 23.08 px per metre: 4.00 m; 3 × 4 = 12 m, the block's width. Rows A to D are 115.3 px apart: 5.00 m; 3 × 5 = 15 m. Architecture > Build > Rooms and areas, Level "Box, Ground": Living room clicked 3 px inside A1 and B2 gave 3.77 × 4.77 = 17.98 m². That is a 4 × 5 m bay less half a 230 mm wall on each side: (4 − 0.23) × (5 − 0.23) = 3.77 × 4.77 = 17.98. That is the snapping rule of B0.12. Kitchen clicked exactly on A3 and B4 gave 4.00 × 5.00 = 20.00 m², and Bedroom on A1 and B2 gave 3.77 × 5.00 = 18.85 m²: the same bay gives three sizes (F14, `C2-kitchen.png`, `C2-bedroom.png`). Once, after Escape and two Undos, the Room tool still held an old first corner. My next click finished a room from it, a 2.69 m² "Bedroom", and every later click was out by one (F15, `C2-ghost-corner.png`, `C2-rooms-on-grid.png`). Totals, in Programme > Area targets (`C2-area-targets.png`): Living room 22.68 target against 17.98 drawn; Kitchen 9.72 against 20.00; Bedroom, ground 12.87 against 18.85. "Bedroom, first" also shows 18.85 drawn, though nothing is drawn on the first floor (F17). There is no total of required against placed. |
| C3 | Passed, with notes | Programme > Adjacency matrix. The template already marks Living room and Dining A, Dining and Kitchen A. I set Living room and Kitchen to A. At once Planning checks listed "Living room should share a wall with a door Kitchen, and does not" (`C3-adjacency-marked.png`). I moved Kitchen under the Living room: the finding went away (`C3-moved-adjacent.png`). Moved away again: it came back (`C3-moved-away.png`). The check shows in the Planning checks panel, not on the plan itself (low note: a mark on the plan would be clearer). The panel covers the 3D window and the right edge of the Programme panel (F8). Every room, including the Kitchen on the block's south-east corner, is reported as "needs daylight and has no outside wall" (F12, `C3-check-on-plan.png`). |
| C4 | Passed, with fault F13 | I dragged Kitchen 2 m over Bedroom. It was allowed and I could go on. But no conflict shows, on the plan or in Planning checks; the list was the same as before (F13, `C4-overlap.png`). Undo put it back. |
| C5 | Skipped | No screen offers a proposal yet; the agent arrives in B0.7. |
| C6 | Passed, with a note | Living room dragged 4 m east and 5 m north, to near B2. Its corner kept its 0.115 m offset from the grid lines, as the snapping rule says (`C6-snap-move.png`). It snaps to the inside face of a 230 mm wall on the grid line, which is what I want once I know the rule. Nothing on screen says so (low note). In a second drag, which I started inside the Living room, the plan view jumped about 97 px and the drag landed on the block. The block moved 4.00 m west and 5.00 m south, exactly one bay each way. Its grid and its rooms stayed where they were (F21, `C6-snap-move-2.png`). Undo put the block back. |
| C7 | Notes | See the architect's view below. |

The two items I was asked to judge as an architect:

- **Side and area labels on small rooms**: they collide. A 1.53 × 2.06 m toilet (1.53 × 2.06 = 3.15 m², shown 3.15 m²) shows its name, area and both side lengths on top of each other; when not selected, its name and area sit outside it, over grid line C (`C-small-room-labels.png`, `C-small-room-labels-zoom.png`). Even a 3.77 × 4.77 m living room has its side lengths running into its name, and the block's "180.00 m²" label sits on the Living room's own name and area. When a room is selected, the grips are drawn on the side labels and hide a digit: a 4.00 m side reads "4.▪m" (`C4-overlap.png`). This is F9.
- **Picking a grid by clicking its line**: it cannot be done. With Select, a click on grid line 3 inside the block selects the block. Clicks on line D outside the block, on line 4 below it, on bubble B or on bubble 3 select nothing ("Ready."). The grid can only be seen in the Elements tab, as "Grid 1" (F16, `C-pick-grid.png`).

Would an architect plan a real house this way (C7)? Partly. The template, its totals and the adjacency matrix are good and quick. The snapping to the inside face of the wall is the right idea. But in this state the plan is hard to read and hard to trust:

- the labels collide (F9);
- the same bay gives different room sizes (F14);
- every room is said to have no outside wall (F12);
- overlapping rooms are not flagged (F13);
- a ground-floor room also counts for the first floor (F17);
- the grid cannot be picked again (F16);
- two floating panels cover the 3D window (F7, F8).

What is missing:

- a running total of placed against required, per floor;
- room sizes per row in the area targets;
- door and wall positions to judge adjacency;
- a way to place a room by typing its size;
- the 230 mm wall rule shown on screen.

First sitting (kept for the record): I created "Try-out C grid house" (Metric), and it opened by itself. As set-up I made a block on screen: Box 12 m by 15 m, Floors 2, Promote to > Block. Footprint 180.00 m² (12 × 15), built-up 360.00 m² (2 × 180), height 6.000 m. Then the server stopped answering. When I armed Box, the history poll `/api/v1/projects/…/history?after=2` answered 500. From then on every `/state` call answered 500. The top bar showed "Offline: 1 unsent, retrying soon", then 2, then 3. The status bar showed "No connection to the server. 2 changes are kept on this computer and will be sent when it returns." A second tab opening project B showed only "The server cannot be reached. Trying again.", with `/api/v1/me` answering 500. Waiting 30 s did not help. The try-out server's Python processes (PIDs 30184, 8640, 15780, started 18:38, from `apps/wt-tryout`) were still running, but there was no PostgreSQL process left. The throw-away database had stopped. I was told not to start or stop the server, so I stopped here. Screenshot: `C0-offline-server-500.png`.

- **E1. Environment stop: the try-out server's throw-away PostgreSQL stopped at about 18:50.** Not judged as a product fault. The cause is unknown. Check whether a clean-up of leftover databases ran during the try-out. The app itself behaved well: it kept the 3 changes on this computer and said so plainly. One low note: the server answers 500 rather than "unavailable" when its database is gone.

In the first sitting, steps C1 to C7 were not run (E1). They were run in the second sitting, above.

**B0.12 (C), 2026-12-17: passed.** Every step could be done (C5 is skipped by design until B0.7). No critical or high fault is open in its scope. The open faults are all medium: F7, F9, F11, F12, F13, F14, F15, F16, F17, F21 (web.planning, web.programme, core planning checks); F8 is shared with B0.18. I would not call the planning screen ready for real work until F9, F12, F14 and F15 are fixed.

## Script D: the layout and the additions of this package (B0.18)

Second sitting. First a new person's layout (`R38-new-project.png`, `D1-layout.png`), then the Imperial project "Try-out D feet house". In the first sitting D was not started (E1).

| Step | Result | Working and notes |
| --- | --- | --- |
| D1 | Passed | Left dock tabs: Project browser, Layers, Properties. Figures is closed. On the right only Arcazar AI. Box 30′ × 40′-6″: 30 × 40.5 = 1,215.00 ft², as shown. Floors 2: height 19′-8 1/4″ (2 × 3.000 m = 6.000 m = 19.685 ft = 19′-8.22″, to the nearest 1/8″ 19′-8 1/4″). Promote to > Block: built-up 2,430.00 ft² (2 × 1,215). Low notes: Promote refused until Floors was set, with a message that starts with a small letter ("set the sketch's floors…"); the layout I set in one project carries to the next for the same person, which is good. |
| D2 | Passed | Renamed the project "Rai house"; kept. Floor-to-floor 9′-10 1/8″ (3.000 m = 9.843 ft = 9′-10.11″) shown. I typed 15′-1 1/8″ (4.6 m = 15.092 ft): accepted, with the note "Outside the usual range, 8′-10 1/4″ to 14′-9 1/8″. A reference, not a limit." (`D2-tall-storey-note.png`). Height became 30′-2 1/4″: 2 × 15′-1 1/8″ = 30′-2 1/4″. Level 1 elevation 15′-1 1/8″. All lengths in feet and inches, no decimal point. Low: the status bar still read "Selected Box" after the block was made (known N6). |
| D3 | Passed, with fault F19 | Figures opens from the button at the foot of the left dock and from Analyze > Figures, in the same place (8, 706, 260 px wide). The dock tabs stay clickable (`D3-figures-from-button.png`, `D3-figures-from-analyze.png`). Without a plot, Footprint and Built-up area show "–", though the block has 1,215 and 2,430 ft² (F19). With the plot (project R38): 1,200.00 m², 180.00 m², 360.00 m², coverage 0.15 (180 ÷ 1,200), floor area ratio 0.30 (360 ÷ 1,200). |
| D4 | Passed, with fault F18 | The cube is small and at the top of the 3D window: left of the AI column when AI is open (x about 1,072), top right when AI is closed (x about 1,340) (`D4-3d-view.png`). Each face click turns the view and marks that face (read-only check of `aria-current`): Top, S, E, N, W, Btm (`D4-cube-*.png`). East view: the block is 183 px by 136 px, 183 ÷ 136 = 1.35, and 40′-6″ ÷ 30′ = 1.35. Bottom view ratio 1.34. The Top view shows the block turned about 45°, a diamond, not north-up like the plan (F18, `D4-cube-top.png`). Low notes: the tab still reads "3D: South-east" after the camera turns; the South-east home view marks S (sometimes E), never SE. |
| D5 | Passed | Right-drag orbits. Exactly one face is marked at a time, and it follows the turn: S, E, N, N, W (`D5-orbit-1.png` to `D5-orbit-3.png`). |
| D6 | Passed | Two windows with AI closed: a read-only hit test on a 40 px grid over the 3D window found no point covered by anything else (`D6-two-windows-ai-closed.png`). But the Programme panel and the Planning checks panel, when open, do float over the 3D window (F7, F8). |
| D7 | Passed | Pan slides the model without turning it; Orbit turns it (`D7-before.png`, `D7-after-pan.png`, `D7-after-orbit.png`). Low: after Pan, the marked face changed from S to E though the view had not turned. |
| D8 | Passed | Projects page, Imperial: "Lengths: Feet and inches", Area and Plot area both "Square feet"; no area choice (`D8-projects-page-imperial.png`). Metric offers Metres, Centimetres, Millimetres. Project information shows the same (`D8-project-information.png`). Every length I saw in D reads like 12′-6 1/2″, except the Elements tab codes (F10). Low: Project information opened with no pin shows a country map behind a 1:315 plan; it goes when closed. |
| D9 | Passed, with faults F8, F9, F10 | Rooms and areas, Rectangle: 11′-10 5/8″ × 14′-11 7/8″ = 11.885 × 14.990 = 178.16 ft², shown 178.20 ft² (`D9-rectangle-room.png`). The 0.04 ft² is within the 1/8″ rounding: sides from metres. L-shaped Bedroom, sides 23′-3 1/8″, 7′-9″, 12′-11 1/8″, 10′-4″, 10′-4″, 18′-1 1/8″: as two rectangles 23.260 × 7.75 + 10.333 × 10.344 = 180.27 + 106.89 = 287.16, shown 287.20 ft² (`D9-l-shaped-room.png`). Moved the rectangle: area unchanged (`D9-moved-room.png`). Dragged its west side 6′ out: 268.07 ft²; by hand 17.885 × 14.990 = 268.10, within rounding (`D9-reshaped-room.png`). Renamed it "Guest bedroom": kept, and the planning check text changed to the new name (`D9-renamed-room.png`). Faults: labels collide (F9); the Elements tab shows "Space type: living_room" (F10); the Planning checks panel covers the 3D window (F8). Low notes: room corners do not snap to the block's corners (no grid in this project); "Staff room" is listed twice in Room type. |
| D10 | Notes | The layout is calm and clear: one dock on the left, AI on the right, the cube small. The feet-and-inches display is right everywhere a person reads it. What gets in the way: panels that float over the 3D window (F7, F8), labels on rooms (F9), raw codes in Elements (F10, F20), and the Top view turned 45° (F18). |

**B0.18 (D), 2026-12-17: passed.** Every step could be done. No critical or high fault is open in its scope. Open faults in its scope: F6, F8, F10, F18, F20 (medium) and F19 (low).

## Third sitting: R38 re-walk of O1 and F6–F22 (2026-12-18)

Date: 18 December 2026. Run by Claude (subagent), Playwright browser at 1440 by 900. App: a fresh throw-away database (`tests/web/server/harness.py`, port 4173), web build `dist-dev` from main 2301abe (all try-out fixes merged), test person "prakash". Driven as before: on-screen controls, keys, and real mouse input at screen coordinates for plan points. Page scripts were used read-only only: to read field values, list options, and test whether anything covers the 3D window. No test suites were run.

Set-up, on screen: new project "Try-out R38 third sitting" (Metric). Concept > Box 12 m × 15 m, Floors 2, Promote to > Block: footprint 12 × 15 = 180.00 m², built-up 2 × 180 = 360.00 m², height 2 × 3.000 = 6.000 m. Pin by Site > Coordinates at 26.846642° N, 80.946310° E. Plot by Site > Trace on the map, 225 px by 300 px at 0.133 m per pixel: edges 29.990, 39.774, 29.991, 39.774 m, area 1,192.84 m² (29.990 × 39.774 = 1,192.8). Grid 4, 4, 4 by 5, 5, 5. Plan at 1:133, where the block is 341 px by 427 px: 341 ÷ 12 = 28.4 px per metre, 427 ÷ 15 = 28.5.

| Item | Result | What I did and saw |
| --- | --- | --- |
| O1, move | Passed | Select, clicked the block where no room is, dragged 57 px west and 29 px south. During the drag the grid and the four rooms move with the block's outline (`R38-O1-during-move.png`). After: the block's west edge went from x 341 to 284, 57 ÷ 28.4 = 2.0 m; south edge 688 to 717, 29 ÷ 28.5 = 1.0 m. Grid line 1 and row A moved by the same amounts; the rooms kept their places in their bays (`R38-O1-before-move.png`, `R38-O1-after-move.png`). |
| O1, turn | Passed | Typed Rotation 15°: block, grid lines and rooms turned together; the block's south edge rises 88 px over 330 px, atan(88 ÷ 330) = 14.9° (`R38-O1-turned-15.png`). Undo, then dragged the turn grip about 20°: it settled at −15.0000° (15° steps) and grid and rooms turned with it, during and after the drag (`R38-O1-turn-grip-during.png`, `R38-O1-turn-grip-after.png`). |
| O1, resize | Passed | Undo, then dragged the east side grip 57 px: Width 14.000 m, footprint 14 × 15 = 210.00 m², built-up 2 × 210 = 420.00 m². The grid and the rooms stayed where they were (`R38-O1-resize-during.png`, `R38-O1-resize-after.png`). Low: after the resize, bubbles A and D sit under the block's corner grips. Undo. |
| F6 | Passed | Two windows, 3D tab active, One window, then the "Plan: Ground" tab: the plan opened at 1:504 with the plot and block in view, not at world scale (`R38-F6-one-window-plan.png`). |
| F7 | Passed | Concept > Area schedule opens "Programme" as a view tab in the 3D window's place; the plan stays clear (`R38-F17-area-targets.png`). Clicking "South-east" in the Project browser, or the "3D: South-east" tab, brings the 3D back with its cube (`R38-F7-3d-back.png`). Low: the Programme tab closes when 3D comes back; it is opened again from Area schedule. |
| F8 | Passed | Search an address, Figures, Properties and Planning checks all sit in the left dock column, x 8 to 268 (`R38-F8-dock-column.png`, `R38-F14-rooms-in-bays.png`). Read-only hit test on a 40 px grid over the 3D window with Search and Figures open: no point covered. Low: once Planning checks is closed, I found no button to open it again. |
| F9 | Passed, with F24 | Rooms of 3.77 × 4.77 m show name and area inside, no overlap. The block's "180.00 m²" label is left out where it would sit on the Dining label (`R38-O1-before-move.png`) and shown when the Dining moves off it (`R38-F22-shared-0.57m.png`). A 1.50 × 2.00 m toilet (42.6 × 56.8 px; 1.499 × 1.995 = 2.99 m², shown 2.99 m²) and a 1.45 m² store show no label at 1:133 (left out); at 1:91 the toilet shows "2.99 m²" and the store "Store" (`R38-F9-small-rooms.png`, `R38-F9-small-rooms-zoom.png`). But when the toilet is selected at 1:133, its side grips cover the area label: it reads "99 m" (F24, `R38-F9-small-room-selected.png`; at 1:91 it reads clearly, `R38-F9-small-room-selected-zoom.png`). |
| F10 | Passed | Elements: Space type reads "Living room", "Kitchen", "Common toilet", "Store", "Dining", "Bedroom"; Grid form reads "Rectangular". In each of these lists "not set" is greyed out (disabled), because a value is set. Occupancy, still unset, keeps "not set" available. Low (known): "Staff room" is listed twice. New: coverage and floor area ratio show long raw decimals (F25). |
| F11 | Passed | Grid tool, clicked 2 px inside the block's north-west corner: the grid lies over the block, lines 1 to 4 on its west and east faces, rows A to D on its south and north faces (`R38-F11-grid-from-nw-corner.png`). Lines 113.7 px apart: 113.7 ÷ 28.4 = 4.00 m, 3 × 4 = 12 m. Rows 142 px apart: 142 ÷ 28.5 = 5.00 m, 3 × 5 = 15 m. Low: the tool's option box covers the top of row D and bubble 1 while the tool is on. |
| F12 | Passed | Living room, Kitchen and Bedroom on the south face (row A): no daylight finding. A Bedroom in the middle bay (2–3, B–C), with no outside face: "Bedroom needs daylight and has no outside wall", Required (`R38-F12-outside-wall.png`). That is the right split. |
| F14 | Passed | Bay 1–2 / A–B, clicked 3 px inside both corners: Living room 17.98 m². Bay 2–3 / A–B, clicked exactly on the grid crossings: Kitchen 17.98 m². Bay 3–4 / A–B, clicked 3 px across line 3 and 3 px outside the block: Bedroom 17.98 m², sides 3.77 m. By hand: (4 − 0.23) × (5 − 0.23) = 3.77 × 4.77 = 17.98 m². Three ways of clicking, one size (`R38-F14-rooms-in-bays.png`). Note: clicks 0.6 to 0.8 m inside the bay are not snapped; they give a free room, 75 px × 103 px = 2.64 × 3.62 = 9.56 m², as shown. That is free drawing, not a fault. |
| F15 | Passed | Room tool, Store: first corner, then Escape: the rubber band went (`R38-F15-after-escape.png`). Then two clicks in bay 3–4 / B–C made one Store of 17.98 m² exactly in that bay, not a room from the old corner (`R38-F15-escape-then-room.png`). Then Dining: first corner, then the Undo button: the Store was undone and the corner dropped (`R38-F15-after-undo.png`); two clicks in bay 1–2 / B–C made a Dining of 17.98 m² there (`R38-F15-undo-then-room.png`). Low: after Escape the status bar still read "Room: click the opposite corner." (known kind, N1). |
| F16 | Passed, with F23 | With nothing selected: a click on grid line 2 inside the block, where there is no room, selects "Grid 1" ("Selected the grid: it shows in Properties.", `R38-F16-line-in-block.png`); a click on bubble 3 and on bubble C selects the grid (`R38-F16-bubble.png`); a click on line 2 in the wall gap between Living room and Kitchen selects the grid; a click inside the Kitchen selects the Kitchen; a click 2 m from any line selects the block. But with the block selected, a click on grid line 2 keeps the block (`R38-F16-line-after-block-selected.png`); see F23. |
| F17 | Passed | Template "House, 4 bedrooms, two storeys". Area targets, column headed "Drawn, this type and floor": Living room, ground 17.98; Dining, ground 17.98; Kitchen, ground 17.98; Bedroom, ground 17.98; Store, ground 1.45; Common toilet, ground 2.99; "Bedroom, first" 0.00, and every first-floor row 0.00 (`R38-F17-area-targets.png`). The ground bedroom is no longer counted on the first floor. With the block's Floors set to 1, every first-floor row reads "No first floor yet" (`R38-F17-no-first-floor.png`); Undo put Floors back to 2. Before that, the "Apartment unit, 4 bedrooms" template (rows with no level): "Bedroom" target 38.61 against drawn 17.98, the one bedroom on the ground, counted from every storey (`R38-F17-no-level-rows.png`). Low: choosing a second template replaced the first without asking. |
| F18 | Passed | View cube > Top: the block is upright, taller than wide, like the plan, not a diamond (`R38-F18-top-north-up.png`). On screen 170 px by 205 px: 170 ÷ 205 = 0.83; 12 ÷ 15 = 0.80. The small difference and a thin sliver of the west face come from the perspective camera (low note). |
| F19 | Failed | Without a plot, Figures reads "No plot yet" for Plot area, Footprint, Built-up area, Coverage and Floor area ratio (`R38-F19-figures-no-plot.png`). The block's footprint (12 × 15 = 180.00 m²) and built-up area (2 × 180 = 360.00 m²) are known and shown in Properties, but not in Figures. The merged change (pull request 151) replaced the dash with a message; it does not show the block's figures. With the plot: 1,192.84, 180.00, 360.00, coverage 180 ÷ 1,192.84 = 0.151 (shown 0.15), floor area ratio 360 ÷ 1,192.84 = 0.302 (shown 0.30). F19 stays open, low. |
| F20 | Passed | Elements, the project: Design phase and Principal use are lists, not typed boxes. I chose "D2 Concept" and "A Residential"; both were kept, and "not set" then became greyed out in both lists (`R38-F20-design-phase-list.png`). |
| F21 | Passed, with F23 | Nothing selected. Dragged from inside the Dining (bay 1–2 / B–C) 114 px east: the Dining moved 114 ÷ 28.4 = 4.0 m into bay 2–3 / B–C, still 17.98 m². The block, grid and other rooms stayed, and the view did not jump (`R38-F21-before-drag.png`, `R38-F21-drag-moves-room.png`). Same with the Store later (`R38-F8-dock-column.png`). But with the block selected first, a drag from inside the Kitchen moved the whole block 4.0 m east, with its grid and rooms (`R38-F21-block-selected-drag.png`); see F23. Undo put it back. |
| F22 | Passed | Rule: rooms are adjacent with a shared edge of at least 0.9 m, or a wall between. Kitchen (bay 2–3 / A–B) and Dining (bay 2–3 / B–C) share the 3.77 m stretch of the wall on line B: no Kitchen–Dining finding (`R38-F21-drag-moves-room.png`). Dining touches the Living room only at one corner: "Dining should share a wall with a door Living room, and does not", Preferred, which is right. With Snap off I slid the Dining east so the shared stretch was 565 − 537 = 28 px = 0.99 m: still no finding (`R38-F22-shared-1.0m.png`). Then 565 − 548 = 17 px = 0.60 m: "Kitchen should share a wall with a door Dining, and does not" came back (`R38-F22-shared-0.57m.png`). 0.99 ≥ 0.9 passes; 0.60 < 0.9 fails. |

New faults found in the third sitting:

- **F23. With the block selected, a click or drag inside a room acts on the block.** What I did: selected the block (a click where no room is), then clicked inside the Kitchen; later dragged from inside the Kitchen, and once from inside the Store. Expected (F16, F21): a click inside a room picks the room; a drag that starts inside a room moves the room. What happened: the block stayed selected; a click on a grid line also kept the block; and the drag moved the whole block 4.0 m (113.7 ÷ 28.4) east with its grid and rooms. Undo put it back. It only happens when the block is already selected, which is common, because the block is selected after Floors or any block edit. Severity: **medium**. Module: **web.canvas** (picking order). Screenshots: `R38-F21-block-selected-before.png`, `R38-F21-block-selected-drag.png`, `R38-F23-block-selected-drag-in-store.png`, `R38-F16-line-after-block-selected.png`.
- **F24. A selected small room's grips cover its area label.** What I did: selected a 1.50 × 2.00 m toilet at 1:133. Expected (F9): labels readable, or left out. What happened: the side grips sit on the label, which reads "99 m" instead of "2.99 m²". At 1:91 it reads clearly. Severity: **low**. Module: **web.planning** (labels). Screenshot: `R38-F9-small-room-selected.png`.
- **F25. Elements shows coverage and floor area ratio as long raw decimals.** What I did: opened Elements, the site. Expected: plain values like Figures (0.15 and 0.30). What happened: "0.150900358123…" and "0.301800716247…", cut off at the box edge. Latitude and longitude read "26.846642 deg" rather than with a degree sign (low). Severity: **low**. Module: **web.elements**. Screenshot: `R38-F25-elements-coverage-digits.png`.

Low notes (no fault raised): Site > Trace stays armed after Apply, and the status bar keeps its prompt (N1 kind); with Snap off, a Store drawn as 1.0 × 1.2 m (28.4 × 34.1 px) came out 1.45 m², about 1.2 × 1.2 m, so one side seems to have been pulled to a wall face near the toilet, worth a check; the Room tool's option box covers row D at the top of the block. Console: no errors. The server answered every call.

**R38 third sitting, 2026-12-18: O1, F6, F7, F8, F9, F10, F11, F12, F14, F15, F16, F17, F18, F20, F21 and F22 passed. F19 failed and stays open (low).** New: F23 (medium, web.canvas), F24 (low, web.planning), F25 (low, web.elements). No critical or high fault.

## Fourth sitting: R38 re-walk of F23–F25 and the Room tool (2026-12-18)

Date: 18 December 2026. Run by Claude (subagent), Playwright browser at 1440 by 900. App: a fresh throw-away database (`tests/web/server/harness.py`, port 4173), web build `dist-dev` from main 06d02f4 (pull requests 157, 158, 159 and 160 merged), test person "prakash". Driven as before: on-screen controls, keys, and real mouse input at screen coordinates for plan points. Page scripts were used read-only only, to read field values and the status bar. No test suites were run.

Set-up, on screen: new project "Try-out R38 fourth sitting" (Metric). Pin by Site > Coordinates at 26.846642° N, 80.946310° E. Plot by Site > Sides and angles, four sides 30, 40, 30, 40 m at 90°: area 30 × 40 = 1,200.00 m², perimeter 2 × (30 + 40) = 140.000 m, as shown. One window, AI closed. Concept > Box 12 m × 15 m inside the plot, Floors 2, Promote to > Block: footprint 12 × 15 = 180.00 m², built-up 2 × 180 = 360.00 m², height 2 × 3.000 = 6.000 m. Grid 4, 4, 4 by 5, 5, 5, clicked just inside the block's south-west corner: it covers the block. Rooms were drawn at 1:125 (block 362 px wide: 362 ÷ 12 = 30.2 px per metre), and the rest was walked at 1:132 (block 342 px by 427 px: 342 ÷ 12 = 28.5 and 427 ÷ 15 = 28.5 px per metre).

| Item | Result | What I did and saw |
| --- | --- | --- |
| Room tool (160, F15), two quick rooms | Passed | Room tool, Living room, Snap on. Four clicks 80 ms apart: bay 1–2 / A–B on the grid crossings, then bay 2–3 / A–B on the grid crossings. Both rooms were made, each 17.98 m² with sides 3.77 m: (4 − 0.23) × (5 − 0.23) = 3.77 × 4.77 = 17.98 m². No room was lost and none was made from a wrong corner (`R38b-160-two-quick-rooms.png`). |
| Room tool, Undo | Passed | Kitchen, first corner at bay 3–4 / A–B: the rubber band followed the mouse (`R38b-160-half-drawn.png`). I pressed the Undo button: the rubber band went, and the second Living room was undone too, as in the third sitting (`R38b-160-after-undo.png`). Then two clicks on bay 2–3 / A–B made a Kitchen of 17.98 m² exactly in that bay, not a room from the old corner (`R38b-160-undo-then-room.png`). |
| Room tool, Escape | Passed | Bedroom, first corner at the crossing of line 2 and row C, then Escape: the rubber band went (`R38b-160-after-escape.png`). Then two clicks on bay 3–4 / A–B made a Bedroom of 17.98 m² exactly in that bay (`R38b-160-escape-then-room.png`). Elements then listed exactly the rooms I meant to draw, no stray room. Low (known, N1): after Undo and after Escape the status bar still read "Room: click the opposite corner." |
| F23, click inside a room | Passed | Block selected ("Selected Box"). A click inside the Kitchen selected the Kitchen: "Selected Kitchen: drag it, a corner or a side…", Properties "Room, Kitchen, 17.98 m²" (`R38b-F23-click-room-with-block-selected.png`). |
| F23, drag from inside a room | Passed | Block selected again by a click in bay 3–4 / C–D, where there is no room and no line (`R38b-F23-before-drag.png`). Then a drag from inside the Kitchen, 142 px north: the Kitchen moved 142 ÷ 28.5 = 5.0 m, one bay, into bay 2–3 / B–C, still 17.98 m². The block stayed: its edges still at x 683 and 1,025, y 293 and 720; the grid and other rooms did not move (`R38b-F23-drag-in-room-moves-room.png`). Undo put the Kitchen back. |
| F23, click on a grid line | Passed | Block selected; a click on line 2 inside the block, between rows C and D where there is no room: "Selected the grid: it shows in Properties." (`R38b-F23-line-with-block-selected.png`). Block selected again; a click on row C outside the block, between bubble C and the block's west face: the grid again. |
| F23, the block still moves | Passed | Block selected; a drag from inside it, away from rooms and lines (bay 3–4 / C–D), 57 px west: the block moved 57 ÷ 28.5 = 2.0 m; its west edge went from x 683 to 626. The grid and all five rooms moved with it, and the footprint stayed 180.00 m² (`R38b-F23-block-before-move.png`, `R38b-F23-block-drag-outside-rooms.png`). Undo put it back. Low: I found no separate move grip on the block. Its grips are the four corners and four sides (resize) and the turn circle; so "by its grip" was not tested apart from the drag. |
| F24, small room at 1:132 | Passed | Snap off. Common toilet drawn 43 px by 57 px: 43 ÷ 28.5 = 1.51 m, 57 ÷ 28.5 = 2.00 m, 1.51 × 2.00 = 3.02 m², shown 3.01 m² (one pixel of clicking). Selected with Select: the label reads "3.01 m²" in full, inside the room under its top edge, with the eight grips round it and none on the text (`R38b-F24-small-room-selected.png`, `R38b-F24-small-room-selected-zoom.png`). A smaller Store, 29 px by 34 px: 1.02 × 1.19 = 1.21 m², shown 1.21 m². Selected, its label "1.21 m²" sits above the room, clear of the grips (`R38b-F24-tiny-store-selected.png`, `R38b-F24-tiny-store-selected-zoom.png`). |
| F24, the label ignores clicks | Passed | With the Store selected, I clicked on its label above the room. The click went through to what lies beneath, the block: "Selected Box" (`R38b-F24-click-on-label.png`). Also, a click on the toilet's label inside the toilet selected the toilet. |
| F25, Elements, 2 decimals | Passed | Elements, the site: Plot area 1,200.00 m², Perimeter 140.000 m, Built-up area 360.00 m², Ground coverage achieved 0.15 (180 ÷ 1,200 = 0.15), Floor area ratio achieved 0.30 (360 ÷ 1,200 = 0.30) (`R38b-F25-elements-coverage.png`). As those are exact, I also set the block's Width to 12.5 m: footprint 12.5 × 15 = 187.50 m², built-up 2 × 187.5 = 375.00 m². Elements: coverage 0.16 (187.5 ÷ 1,200 = 0.15625), floor area ratio 0.31 (375 ÷ 1,200 = 0.3125) (`R38b-F25-elements-coverage-12.5m.png`). Figures showed the same, 0.16 and 0.31 (`R38b-F25-figures-12.5m.png`). Undo put the width back to 12 m; Figures went back to 0.15 and 0.30. Low (already noted in F25): latitude and longitude still read "26.846642 deg" and "80.94631 deg". |

Low notes (no fault raised): one press of Undo while a room is half drawn both drops the corner and undoes the room drawn before it; it would be clearer if the first press only dropped the corner. Console: only the known `favicon.ico` 404 and the "circle-11" warning. The server answered every call.

**R38 fourth sitting, 2026-12-18: F23, F24, F25 and the Room tool (F15 after pull request 160) passed.** No new fault. No critical or high fault.

## Fault list

| No. | Script step | Severity | Module | Screenshot |
| --- | --- | --- | --- | --- |
| F1 | A5 | medium | web.canvas (or web.map) | `A5-stale-dashed-outline.png` |
| F2 | A2–A5 | medium | web.shell | `A5-tool-panel-covers-view-cube.png` |
| F3 | B3 | medium | web.properties | `B3-questions.png` |
| F4 | B4 | medium | web.elements | `B4-elements-raw-unit-codes.png` |
| E1 | C setup | environment | the try-out set-up (`tests/web/server/harness.py` database) | `C0-offline-server-500.png` |
| F6 | R38 (A5) | medium | web.shell (or web.canvas) | `R38-F1-one-window-plan.png` |
| F7 | C1 | medium | web.programme (or web.shell) | `C1-room-list.png` |
| F8 | C3, D9 | medium | web.planning (or web.shell) | `D9-l-shaped-room.png`, `C3-check-on-plan.png` |
| F9 | C2, C6, D9 | medium | web.planning | `C-small-room-labels-zoom.png`, `D9-moved-room.png` |
| F10 | D9 | medium | web.elements | `D9-rectangle-room.png`, `C-elements-raw-space-type.png` |
| F11 | C2 | medium | web.planning | `C2-grid.png` |
| F12 | C3 | medium | core planning checks (`layout.check`, daylight) | `C3-check-on-plan.png` |
| F13 | C4 | medium | core planning checks (or web.planning) | `C4-overlap.png` |
| F14 | C2 | medium | web.planning (snapping) | `C2-kitchen.png`, `C2-bedroom.png` |
| F15 | C2 | medium | web.planning (Room tool) | `C2-ghost-corner.png`, `C2-rooms-on-grid.png` |
| F16 | C6 | medium | web.planning (or web.canvas picking) | `C-pick-grid.png` |
| F17 | C2 | medium | web.programme | `C2-area-targets.png` |
| F18 | D4 | medium | web.view3d | `D4-cube-top.png` |
| F19 | D3 | low | web.figures | `D3-figures-from-button.png` |
| F20 | R38 (B3) | medium | web.elements | `R38-F5-design-phase-dropped.png` |
| F21 | C6 | medium | web.canvas (or web.planning) | `C6-snap-move-2.png` |
| O1 | the owner's try-out | medium | core.model, web.canvas | (the owner's report; the same as F21) |
| O2 | the owner's try-out | not a fault in B0 scope | web.view3d | (the owner's report) |
| F19 (wording fixed; the rest is backlog 93) | R38 third sitting | low | web.figures (web.shell) | `R38-F19-figures-no-plot.png` |
| F23 | R38 third sitting (F16, F21) | medium | web.canvas (picking order) | `R38-F21-block-selected-drag.png`, `R38-F16-line-after-block-selected.png` |
| F24 | R38 third sitting (F9) | low | web.planning (labels) | `R38-F9-small-room-selected.png` |
| F25 | R38 third sitting (F10) | low | web.elements | `R38-F25-elements-coverage-digits.png` |

What each new fault is (expected, then what happened):

- **F6.** Expected: Plan tab after One window opens at the plot. Happened: it opens at 1:16,507,799, all of India; Fit brings it back.
- **F7.** Expected: the Programme panel to sit clear of the 3D window. Happened: it floats over the top of both windows, and in Room list reaches almost the full height over the 3D model.
- **F8.** Expected: Planning checks clear of the 3D window. Happened: it floats over the right of the 3D window (x 1,132 to 1,432) and over the Programme panel's edge.
- **F9.** Expected: readable labels. Happened: on rooms under about 4 m, name, area and side lengths sit on top of each other; on a 1.53 × 2.06 m toilet they spill outside it; the block's area label sits on a room's label; grips hide a digit of a side length.
- **F10.** Expected: "Living room". Happened: Elements shows the code "living_room" (also "common_toilet", "bedroom", "kitchen"); the grid shows "rectangular".
- **F11.** Expected: a grid placed from the block's north-west corner to cover the block. Happened: it always grows north and east of the click, so it lay outside the block. Only a south-west click works, and nothing says so.
- **F12.** Expected: a room on the block's outer edge has an outside wall. Happened: every room, including the Kitchen on the south-east corner, is reported "needs daylight and has no outside wall", marked Required.
- **F13.** Expected: a room dragged over another is flagged. Happened: allowed, which is right, but nothing is flagged on the plan or in Planning checks.
- **F14.** Expected: one 4 × 5 m bay gives one room size. Happened: 3.77 × 4.77 (clicked just inside), 3.77 × 5.00 (clicked on A1 and B2) and 4.00 × 5.00 (clicked on A3 and B4). The wall-face snap applies on some sides and not others.
- **F15.** Expected: Escape or Undo clears a half-drawn room. Happened: the Room tool kept the old first corner; my next click made a 2.69 m² room I did not want, and every later room was out by one click. Changing tool clears it.
- **F16.** Expected: clicking a grid line or bubble selects the grid. Happened: inside the block it selects the block; outside it selects nothing. The grid can be reached only in the Elements tab.
- **F17.** Expected: a ground-floor bedroom counts once. Happened: Area targets shows its 18.85 m² against "Bedroom, ground" and again against "Bedroom, first", where nothing is drawn. The column is headed "Drawn, this type", so it may be by design, but it reads as a first-floor bedroom placed.
- **F18.** Expected: Top view north-up, like the plan. Happened: the block shows as a diamond, turned about 45°.
- **F19.** Expected: Footprint and Built-up area without a plot. Happened: "–", though the block has 1,215 and 2,430 ft².
- **F20.** Expected: a list for Design phase and Principal use, or a message. Happened: typing "Concept" was cleared silently; only a hint in the status bar says "answer D1…D6".
- **F21.** Expected: a drag that starts inside a room moves the room. Happened: the plan view jumped about 97 px and the drag moved the block, 4.00 m west and 5.00 m south; its grid and rooms stayed behind. Undo restored the block; the view stayed shifted.
- **F19, re-walked 2026-12-18.** Still open: without a plot, Figures now reads "No plot yet" instead of "–", but still does not show the block's footprint and built-up area. Decided for the owner (D-130, 18 December): in B0.18 F19 is closed by the wording ("No plot yet" instead of a bare "–"). Showing Footprint and Built-up from the model alone needs a core change and is backlog 93.
- **F23.** Expected: with the block selected, a click inside a room picks the room, a click on a grid line picks the grid, and a drag inside a room moves the room. Happened: the block stays selected, and the drag moves the whole block with its grid and rooms.
- **F24.** Expected: a selected small room's area label readable or left out. Happened: at 1:133 the side grips cover it; "2.99 m²" reads "99 m".
- **F25.** Expected: coverage 0.15 and floor area ratio 0.30, as in Figures. Happened: Elements shows "0.150900358123…" and "0.301800716247…", cut off.

Known items seen: the status bar keeping a tool's prompt after a success (N1, the same as "messages not cleared by a later success"); `favicon.ico` 404; the "circle-11" warning. The "Ground" title on other levels was not reached: no other level was opened. Seen again in the second sitting: the status bar keeps stale messages across tools and projects; the "All projects" tooltip stays on screen; a dashed preview of a half-drawn room stays after Escape (low); `favicon.ico` 404 and the "circle-11" warning. The server answered every call; no environment stop.

The owner's own findings (17 December 2026, late night): **O1**, a moved block leaves its grid behind (the same as F21; repaired in pull request 130, core.model, and the web.canvas pull request that follows). **O2**, the grid is not shown in the 3D view: no B0 specification asks for it; the plan puts "ground plane and grid in 3D" in B1.14 (IMP-148), so it is on the backlog (item 87) with the owner's request.
