# Phase B1: coverage, order and questions (draft)

Written 2026-12-29 for steps 2 and 3 of the phase-plan skill. It is a draft for Prakash and is not in the repository. No specification is written. The code was read, not run: "built" means the code or a finished package's record shows it.

**State of the gate.** Step 1 of the skill refuses to plan B1 until B0 has passed its gate. On 29 December the status file of B0 still listed closing the packages in review and setting the mark `phase-B0-exit`. The specifications wait for that.

**Letters a, b, c after a package** are splits proposed here (section 2). **"plan 12"** is `docs/core-build-plan/12-phases-and-packages.md`; the other plans are named by their number in the same way.

## 1. Coverage

State: **built** in B0, **partly** built, or **not** built.

### Stage 2: plan to model (B1 packages)

| No. | Capability | Plan | Module | Package | State today |
| --- | --- | --- | --- | --- | --- |
| 1 | Levels: a mass split into floors, count and heights adjustable | 12 § 12.2; 17 IMP-053, IMP-055 | `core.model`, `web.canvas` | B1.8a | Partly. An element makes one level for each floor (`crates/core-model/src/levels.rs`), but all its floors have one height and one outline. The command `level.add` exists; no screen control uses it. A plan for each level is built (B0.28) |
| 2 | Floors of different size, height or use | None; backlog 140a, 168 | `core.model`, `core.api` | **None.** Proposed: B1.8a | Not |
| 3 | Detach a floor from a stack, and make it part again | 03 § 3.2; IMP-052 | `core.model`, `web.canvas` | B1.8a | Not |
| 4 | Live floor area ratio while drawing | 12 § 12.2; IMP-055 | `web.canvas`, `web.shell` | B1.8a | Built at the foot of the screen (`shell/frame/Foot.tsx`); missing per level |
| 5 | Every figure says what it was worked out from ("show the working") | 12 § 12.2; IMP-188 | `core.graph`, `core.model`, `server.reports` | B1.4 | Partly. Rule results have a trace (B0.6) and the report has a manifest (B0.8). No general stamp |
| 6 | Stated rounding and unit on every figure | IMP-063 | `core.model`, `core.units` | B1.4 | Partly. Units are the core's (B0.11, D-182); rounding is not stated |
| 7 | Rules and their values as links in the design graph | D-179; IMP-092 | `core.graph` | B1.4 | Not |
| 8 | Speed measured at 50,000 elements; an edit gives the same as a full rebuild over 10,000 random edits | IMP-260, IMP-261 | `core.graph` | B1.4 | Partly. The graph keeps computed links between questions; the measurement is not made |
| 9 | What is out of date is marked and listed | IMP-030, IMP-262 | `core.graph` | B1.5 | Not as a list. An agent's or a page's old base is refused (B0.14) |
| 10 | A register of what each generator reads and writes, with a check for loops | IMP-262 | `core.graph` | B1.5 | Not |
| 11 | Making again waits for a person; what was edited by hand is not touched | IMP-263, IMP-264 | `core.graph` | B1.5 | Partly. Rebuilds and upgrades wait for approval (B0.13, B0.14); nothing is pinned by hand |
| 12 | PDF and picture underlays at scale, by two points; opacity, order, lock; warning for large files | IMP-040 to IMP-044 | `web.canvas`, `web.plot` | B1.8b, with B2.13 | Not. DXF is read for the plot only (B0.5) |
| 13 | A photo of a hand sketch traced, as a proposal | IMP-217 | `web.canvas` | B1.8b | Not |
| 14 | Typed commands, "revert this action", search with Ctrl+K | D-045; IMP-142 | `web.shell` | B1.14a | Partly. The chat's line finds tools (D-199). The command line shows its input in grey |
| 15 | Chat panel | 09 § 9.12 | `web.chat` | B1.14a | Built (B0.24, B0.29): talks, export, delete, states, settings. Only setting values by typing is left |

### Stage 3: the first paid product

| No. | Capability | Plan | Module | Package | State today |
| --- | --- | --- | --- | --- | --- |
| 16 | "Bring in context": roads with widths, buildings, terrain, water, in one action; brought in again without losing corrections | IMP-045, IMP-048 | `server.context` | B1.1 | Not |
| 17 | Datum at the average level; indicative cut and fill | IMP-047 | `core.site` | B1.1 | Not |
| 18 | Site facts on sides and plot | IMP-327 | `core.site`, `web.plot` | B1.1 | Mostly built: roles, road widths, corner, layout status, sides A, B, C (B0.6, B0.22, B0.27). Allotment date and conditions not found |
| 19 | Several plots joined into one site | IMP-046 | `core.site`, `web.plot` | B1.1 | Not |
| 20 | KML, GeoJSON and CSV boundaries | IMP-049; backlog 23 | `web.plot` | B1.1 | Not |
| 21 | The authority question | 12 § 12.2; D-162 | `web.rules` | B1.1 | Built (B0.20): proposed from the pin, confirmed by a person |
| 22 | North shown, and a site plan view | IMP-056 | `web.map`, `web.plot` | B1.1 | Built (B0.28) |
| 23 | Trees, structures, utilities and easements to keep or remove | 02 stage 2, 2.9 | `core.site` | **None.** Proposed: B1.1 | Not |
| 24 | Landscape, spot levels and pads | 09 § 9.9, rows Context and Terrain | `core.site` | **None.** Proposed: B1.1 (spot levels, pads), B1.6 (landscape areas) | Not; grey on the screen |
| 25 | Rules for ten UP cities | D-008, D-108, D-156 | `data.rule_sheets`, `core.rules` | B1.3a | Partly. 55 sheets, version 5, serve every UP development authority. The industrial authorities have none (D-162 item 6) |
| 26 | Rules for Delhi | D-108 | `data.rule_sheets` | B1.3a | Not |
| 27 | A reviewed pack for plotted houses in UP; confirming values where they bite; the lint for the highest assurance | Gate 4; IMP-328 | `core.rules`, `web.rules` | B1.3a | Partly. 609 of 920 values were verified by two readings of Claude (D-195, sheet version 4). No person has read them |
| 28 | Research of any city | D-206, D-208 | `server.research` | B1.3b | Mostly built. Conditions and tables of values are missing (backlog 111, 172) |
| 29 | Rule sheets shared with other users and used again | 04 § 4.3; IMP-352 | `server.library` | B1.3b | Not |
| 30 | Our own packer of rooms: fills the floor, walls in line, several tries, says early that a brief cannot fit | D-189; IMP-057, IMP-189 to IMP-198 | `core.layout` | B1.6a | A trial only (`trials/layout/packer`), outside the product |
| 31 | A judge of layouts that shares no code with the packer | IMP-192 | `core.planning` | B1.6a | Partly. Six layout checks are built (`crates/core-model/src/planning/`) |
| 32 | Departments before rooms; rooms put on storeys; pinned rooms stay | IMP-058, IMP-194, IMP-278 | `core.layout` | B1.6a | Not |
| 33 | Cores placed before floor plans; repeated floors from templates | IMP-054; D-189 item 2 | `core.layout` | B1.6b | Not |
| 34 | Vastu as an optional preference | IMP-367 | `core.layout` | B1.6b | Not. To be confirmed in the field study first |
| 35 | Site layouts: forms of building, parking counts and bays, open space | 12 § 12.4 and § 12.10 (old B1.7); 14 § 14.3 | `core.layout` | B1.6b. **The row of B1.6 does not name it** | Partly. Equal rectangular elements only (`massing.propose`) |
| 36 | Shape tools: lines, arcs, L, T, U, courtyard, rounded and cut corners, push and pull, join, split | 03 § 3.2; 09 § 9.9; 12 § 12.10 (B1-13) | `web.canvas`, `core.geometry` | B1.8c. **The row of B1.8 does not name them** | Box, bubble, free shape and moving a corner are built |
| 37 | Link, group, stack, align, distribute, lock; height lock; reference lines | 03 § 3.2; IMP-050, IMP-051 | `web.canvas` | B1.8c | Not. Links between rooms and rows exist in the core |
| 38 | Cut, copy, paste, align, scale, pin; menu on a right click | 09 § 9.9 | `web.shell`, `web.canvas` | **None.** Proposed: B1.8c | Not; grey on the screen |
| 39 | Movement and zoning diagrams: vehicles, people on foot, service, fire tender | 02 stage 3, 3.1 and 3.4 to 3.6 | `web.canvas` | **None.** Proposed: B1.8c, drawn by hand, no checks | Not |
| 40 | Options made in number by the core | IMP-123, IMP-199 | `core.layout`, `core.api` | B1.7 | Partly. Agents make up to four options side by side (B0.7) |
| 41 | A person's own options | 07; 09 § 9.9 | `web.canvas`, `core.api` | B1.7 | Partly. The server can make an option; the buttons are grey |
| 42 | Option cards, compared; what differs | IMP-200, IMP-201 | `web.canvas` | B1.7 | Partly. Cards, Compare and ghosts for agents' options (B0.23, B0.27) |
| 43 | Make an option the current one; put others aside with the reason; own or shared programme; cost on the card | IMP-202 to IMP-204, IMP-069 | `web.canvas`, `core.api` | B1.7 | Partly. Keep, Go back and Discard for agents' options |
| 44 | Ten options open and 200 made, inside a time limit | IMP-207 | `core.api` | B1.7 | Not |
| 45 | Area statement: carpet and built-up, RERA, per floor | IMP-028, IMP-060 | `core.planning` | B1.9 | Partly. Net and gross totals; not RERA carpet (D-183 item 6) |
| 46 | Estimate on area rates, as a range | 06; IMP-335 | `core.cost`, `data.rates` | B1.9 | Not |
| 47 | Developer pro forma | IMP-065 | `core.cost` | B1.9 | Not |
| 48 | Plans to scale as PDF, with cores and typical floors; site plan | IMP-336 | `core.drawings` | B1.10 | Partly. The report's plot plan and a PDF writer (B0.8); rooms and labels on the plan; elevations and sections on the screen (B0.28) |
| 49 | Statement of the floor area ratio with any charge for more | 12 § 12.2 | `core.rules`, `server.reports` | B1.10 | Mostly built, in the feasibility report |
| 50 | Note on the approval route | 12 § 12.2 | `core.rules` | B1.10 | Not |
| 51 | Concept drawing set, and the record of the client's approval and the fee stage | IMP-353 | `core.drawings`, `web.reports` | B1.10 | Not |
| 52 | The report in Word | 14 § 14.4; 12 § 12.10 (old B1.11) | `server.reports` | B1.10. **The row of B1.10 does not name it** | Not. PDF and spreadsheet are built |
| 53 | Keep, Confirm and Issue, with a card drawn from the sealed proposal | IMP-318 | `server.approvals`, `web.chat` | B1.11 | Partly. Keep, with a second yes when a rule breaks (D-166) |
| 54 | A signer with its own key; a passkey for heavy approvals | D-179; gate 3 | `server.approvals` | B1.11 | Not. The authority library exists and checks no signature |
| 55 | "Suggest or Propose" for each run | IMP-313 | `web.chat` | B1.11 | Not. Every agent proposes |
| 56 | Browser protections (CSP, Trusted Types, SRI, frames) | IMP-303 | `web.shell` | B1.11 | Not |
| 57 | Stage gates: Off, Advisory, Required | IMP-351 | `server.approvals` | B1.11 | Not |
| 58 | Uploaded files read in a closed box; limits; hidden text found | Gate 5; IMP-299 | `server.files` | B1.12a | Not. PDFs are read with a page limit, in the server's own process (`documents/reader.py`) |
| 59 | The pipeline: stages in code, decision points, inputs confirmed once | IMP-314; 16 WG-00 | `agents.runtime` | B1.13a | Not. A task may follow another (D-193) |
| 60 | Plan card with the cost, questions card, decision card | IMP-114, IMP-136 | `web.chat` | B1.13a | Not |
| 61 | Caps for a run, a day and a month; pausing and raising | 12 § 12.9 | `server.gateway` | B1.13a | Partly. The three caps are built for a person's own key (B0.29). At a cap the run ends; it does not pause |
| 62 | Pause, Redirect, Take over and hand back | D-179; IMP-115 | `agents.runtime` | B1.13a | Stop is built |
| 63 | Recipes; choice of agent shown; tries again within a cap | IMP-116, IMP-119, IMP-138 | `agents.runtime`, `agents.profiles` | B1.13b | Not |
| 64 | Agents look up clauses and search earlier work | D-179; 16 WG-15 | `agents.runtime` | B1.13b | Not |
| 65 | The agent looks at its own drawing | IMP-356 | `agents.runtime` | B1.13b | Partly. The core can draw a picture of an option |
| 66 | Requests in Hindi and mixed language | IMP-346 | `agents.runtime` | B1.13b | Partly. Number words in Hindi are read in a brief (B0.15) |
| 67 | OpenAI, Google and OpenRouter (Grok to be confirmed) | D-198; 08 § 8.7 | `server.gateway` | B1.13b | Not. Anthropic is built (B0.29) |
| 68 | Skills of an agent on or off | 08 § 8.3; B0.29 section 2 | `agents.profiles` | **None.** Proposed: B1.13b | Not; grey in the settings. Workspaces with rules, tools, limits and versions are built (B0.27) |
| 69 | A short guided start with a sample project | D-150; IMP-230 | `web.onboarding` | B1.19a | Not |
| 70 | On Google Cloud, Mumbai, with the twelve gates | 12 § 12.13 | `infra.deploy` | B1.20a | Scaffold only. Gate 1 is met |
| 71 | Payment, prices, credits | FO-7, FO-18 | `server.billing` | B1.20a | Not |
| 72 | Kill switch, retention table, erasure list, whole-project export | IMP-298, IMP-302; gates 7, 9 and 12 | `server.accounts`, `server.billing` | B1.20a | Partly. "Stop all" for agents (B0.29); a project archive in the server, grey on the screen |
| 73 | The repair pipeline of the application; "Fix and report" for content | 08 § 8.6; exit step E3 | `server.audit`, `infra.pipeline` | B1.20b | Partly. Issues and repairs of project data (B0.9) |
| 74 | The exit test, the benchmark, the second field study, the new plan of B2 | IMP-259 | All | B1.21 | Not |

### Stage 3b: right after go-live

| No. | Capability | Plan | Module | Package | State today |
| --- | --- | --- | --- | --- | --- |
| 75 | Sun hours, shadows, sun path, checked at three Indian latitudes | IMP-094, IMP-095 | `core.site` | B1.2 | Not |
| 76 | Wind and noise as indications; saved analysis views | IMP-098 | `web.map`, `core.site` | B1.2 | Not |
| 77 | Briefs in PDF and Word; requests for proposal; deeds; values beside the piece they came from; no invented row | IMP-024 to IMP-027, IMP-133 | `agents.runtime`, `agents.profiles` | B1.12b | Partly. Spreadsheet and typed brief (B0.15) |
| 78 | A person's own files as knowledge | B0.29 section 2 | `server.files` | B1.12b | Not |
| 79 | Voice | IMP-361 | `web.voice` | B1.14b | Not; grey |
| 80 | "What did this change?" after an edit | IMP-343 | `web.properties` | B1.14b | Not |
| 81 | A failed check offers its repair as the person's own command | IMP-344 | `web.properties`, `web.rules` | B1.14b | Partly. The issues panel offers repairs (B0.9) |
| 82 | History with restore | IMP-109, IMP-143 | `web.state` | B1.14b | Partly. The log and undo are built; an earlier state can be opened from an issue |
| 83 | Named versions | 09 § 9.9 | `web.state` | **None.** Proposed: B1.14b, with restore | Not |
| 84 | Published shortcuts; choosing by a box in two directions | IMP-146, IMP-147 | `web.shell` | B1.14b | Undo and redo keys only |
| 85 | Feet and inches in every field; ground and grid in 3D; a page for no graphics card; four windows | IMP-148, IMP-345, IMP-362 | `core.units`, `web.view3d` | B1.14b | Mostly built (B0.18, B0.23, B0.24, B0.28). Left: a check of every field, and moving a window to a second monitor |
| 86 | Saved looks for views | IMP-219, IMP-348 | `web.view3d` | B1.14b | Partly. Settings kept for each view, saved sets of layers (B0.28) |
| 87 | Sign-in for outside users' assistants | D-046, D-170 | `agents.tool_server` | B1.14b, when one asks | The tool server is built, for this computer only |
| 88 | A person's own notes on elements | 07 § 7.4; 15, "Commenting" | `web.review` | **None.** Proposed: B1.17, or move to B2 | Not |
| 89 | Boards with live or marked views; comparison; tables and charts; vector PDF | IMP-205, IMP-210 to IMP-214 | `web.reports` | B1.17 | Not |
| 90 | AI pictures, labelled; several styles; brand templates | IMP-154, IMP-156 to IMP-158 | `server.renders` | B1.17 | Not |
| 91 | Questions about the model answered by reading only | IMP-216 | `agents.runtime` | B1.17 | Partly. The rule adviser answers from the rules |
| 92 | Work without a connection | IMP-232, IMP-300, IMP-308 | `web.state`, `server.projects` | B1.18 (a before go-live, b after) | Partly. Changes wait in the browser and are named if they fail. A project cannot be opened without a connection |
| 93 | Templates of briefs; "Save programme as template" | IMP-029; D-117 item 6 | `data.templates`, `server.library` | B1.19b | Templates ship with the application (B0.12); saving does not |
| 94 | Full guided run, help, a way to reach us | IMP-179, IMP-231 | `web.onboarding` | B1.19b | Not |
| 95 | Project charter: targets, preferences, team, assumptions, one-page summary | 02 stage 1; 14 § 14.4 | `web.programme` | **None.** Proposed: B1.13a, since the pipeline confirms the brief there | Partly. Targets and programme are built (B0.12, B0.15) |

**In no package: nine** (2, 23, 24, 38, 39, 68, 83, 88, 95). **Placed only by the old list of plan 12 § 12.10, and missing from the package's own row: three** (35, 36, 52).

## 2. The packages, in the order to build them

Size: small = up to about 3 agent days in plan 12's old estimate, medium = 3 to 6, large = more. The five B2 packages stand here because D-150 builds them in stage 2.

### Stage 2 (order fixed by D-191)

| Place | Package | Delivers | Exists already | Size | Needs | Split or merge, and why |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **B1.8a Levels** | A building whose floors can differ in height, size and use | Levels made from floors; a plan for each level; the ratio at the foot | Medium | B0 exit | **Split from B1.8.** D-150 takes only the levels first. Floors of different size belong here: walls are drawn on these levels next |
| 2 | **B1.4 Figure stamps** | Click any figure and see what it came from | Traces of rules, manifest of the report, first design graph | Medium | B0.14. May run beside place 1 | — |
| 3 | **B1.5 Stale marking** | What is out of date is shown, and nothing is made again without a yes | Approval of rebuilds | Medium | B1.4 | — |
| 4 | B2.2 Plan editor | Walls and rooms drawn and edited | The wall trial and its report (B0.16); four windows and layers (B0.28) | Large | B1.5, B1.8a | Smaller than planned: windows and layers are built |
| 5 | B2.3 Walls, slabs, openings, the 3D raise | The 3D building raised from its plans | — | Large | B2.2 | — |
| 6 | B2.6, first part | One plan sheet and one section sheet, to scale | PDF writer; sections on the screen; drawing scale | Medium | B2.3 | — |
| 7 | B2.9, first part | Types of wall, and columns where the grid crosses | Grid | Medium | B2.3 | — |
| 8 | B2.13 with **B1.8b Underlays** | A PDF or picture under the plan, and tracing it into rooms | DXF outlines | Medium | B2.3 | **Merge**, as plan 12 line 90 already says |
| 9 | **B1.14a Typed commands** | Work by typing, and search for any command | The chat; tools found from its line | Small | B0.24 | **Split from B1.14.** The chat panel itself is built |

### Stage 3 (D-150 names the packages, not their order; this order follows what each needs)

| Place | Package | Delivers | Exists already | Size | Needs | Split or merge, and why |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | **B1.3a Rules: UP industrial authorities, Delhi, reviewed houses** | Rules for the first market that a customer may rely on | 55 UP sheets, the engine, the page of bye-laws, research | Large | Official texts; a second person | **Split.** Reading the sources can start now, beside stage 2: it is the slowest work and touches no other package. The build stays in stage 3 |
| 10, second half | **B1.3b Any city, shared sheets** | Rules researched for any city, and shared with other users | Research with sources (B0.6, B0.26) | Medium | B1.3a | The other half of B1.3. It may follow at any place in stage 3 |
| 11 | **B1.1 Site and context** | The surroundings of the plot in one action | Sides, roads, authority, drawing the boundary | Medium | B0 exit | — |
| 12 | **B1.6a Packer and judge** | Rooms laid out inside a floor, and judged | Trial, layout checks | Large | B1.5, B1.8a, B2.3 | **Split**: 20 improvements of the register are assigned to B1.6, too many for one package |
| 13 | **B1.6b Cores, repeated floors, site layouts** | Stairs and lifts first, typical floors, parking and open space | Equal rectangular elements | Large | B1.6a | See above |
| 14 | **B1.8c Rest of the canvas** | Shapes, links, groups, locks, copy and paste | Box, bubble, free shape | Medium | B1.8a | **Split.** No stage names this part (contradiction 3). It could wait for stage 3b |
| 15 | **B1.7 Options** | Your own options, made, compared and chosen | Cards, Compare, ghosts, Keep for agents' options | Medium | B1.6a | Smaller than planned |
| 16 | **B1.9 Areas, estimate, pro forma** | Area statement and a first cost, as a range | Net and gross totals | Medium | B1.7; RERA definition; rate book | — |
| 17 | **B1.10 Preliminary design set** | A set you can hand to a client | PDF writer, report, first sheets of B2.6 | Large | B1.3a, B1.9, **B2.6 first part, B1.6b** | The two needs in bold are missing in the brief |
| 18 | **B1.11 Approvals** | Three weights of yes, signed | Keep, the record of approvals | Medium | B0.7 | May run beside places 11 to 17 |
| 19 | **B1.12a Safe reading of files** | An uploaded file can do no harm | PDF text reader | Small | B0.7 | **Split and moved before go-live**, for gate 5 (question 2) |
| 20 | **B1.13a The pipeline** | From brief and plot to compared options, stopping where you decide | The team, caps, Stop, workspaces | Large | B1.7, B1.11. Starts on typed briefs and spreadsheets | **Split**: fourteen subjects in one package |
| 21 | **B1.13b What the agents know and can use** | Memory, recipes, Hindi, other providers | Anthropic, the brief reader | Medium | B1.13a | See above |
| 22 | **B1.18a Nothing is lost** | Eight hours without a connection lose no work | Changes wait in the browser | Small | B0 exit | **Split and moved before go-live**, for gate 8 (question 2) |
| 23 | **B1.19a Short guided start** | A first user finds the way alone | — | Small | B1.13a | Split by D-150 |
| 24 | **B1.20a Go-live** | The service on Google Cloud, with payment and the twelve gates | Deployment scaffold, gate 1 | Large | All of stages 2 and 3; the outside people | **Split** from the repair pipeline |
| 25 | **B1.20b Repair pipeline** | A fault of the application is repaired, tested and released after your yes | Issues and repairs of project data | Medium | B0.9. Can be built earlier, beside others | See above |
| 26 | **B1.21a Check before go-live** | Exit steps E1 to E4 and E8 | — | Small | Places 1 to 25 | **Split**: the full exit test runs after stage 3b (plan 12 line 97) |

### Stage 3b (right after go-live)

| Place | Package | Delivers | Exists already | Size | Needs |
| --- | --- | --- | --- | --- | --- |
| 27 | **B1.2 Sun and shadow** | Hours of sun and shadows, computed | — | Medium | B1.1 |
| 28 | **B1.12b Document intake** | A PDF brief or deed becomes values you check | Typed brief, spreadsheet | Medium | B1.12a |
| 29 | **B1.17 Boards** | A presentation for the client | — | Large | B1.7 |
| 30 | **B1.14b Rest of the interface** | Voice, history with restore, shortcuts | Many parts, see 85 and 86 | Medium | B1.14a |
| 31 | **B1.18b Open and work offline** | A project opens without a connection | — | Medium | B1.18a |
| 32 | **B1.19b Full onboarding** | Samples, templates, help | Templates that ship | Small | B1.13, B1.14b |
| 33 | **B1.21b Exit of B1** | The full exit test and the new plan of B2 | — | Small | All |

### Needs that conflict with the order

| Conflict | Proposal |
| --- | --- |
| B1.13 needs B1.12, which stands after go-live | B1.13a starts on typed briefs and spreadsheets (as plan 12 line 97 proposes) |
| B1.20 and B1.21 need "all above" | B1.20a needs stages 2 and 3 only; the exit test is split |
| Go-live gates 5 and 8 need parts of B1.12 and B1.18 | B1.12a and B1.18a come forward |
| B1.19 needs all of B1.14 | The short start needs only B1.13a |
| B1.7's option cards show hours of sun (plan 03 line 65); B1.2 comes after go-live | The cards come without that line until B1.2 |
| B1.10 needs typical floors; the editing of typical units is in B2.9, after go-live (plan 12 lines 274 and 870) | B1.6b makes repeated floors; editing one master for all stays in B2.9 |
| B1.10 needs a note on the approval route; the route is computed in B2.5 (IMP-332) | B1.10 writes a plain note from the bye-law; the computed route stays in B2.5 |
| B2.3 cuts slabs at cores (stage 2); cores are placed in B1.6 (stage 3) | A core drawn by hand comes with B2.2; the placing by the core with B1.6b |

## 3. Backlog of B0, by package

Lines 1 to 144 follow the sorted table of 2026-12-24 (D-190), changed only where said. **Lines 145 to 174 were never sorted: the places below are proposals.**

| Package | From the sorted table | Proposed, from 145 to 174 |
| --- | --- | --- |
| B1.8a | 77, 140a (moved from B1.6) | 168 |
| B1.4 | 93, 101, 108, 133a, 133b, 133d, 138b | — |
| B1.5 | 42, 43, 44, 98, 99, 100, 102, 107, 130a, 138c | — |
| B1.8b | — | — |
| B1.14a | 141b | 147, 156 |
| B1.3a | 109, 125, 128b, 132b | 155 |
| B1.3b | 111 | 162, 172 |
| B1.1 | 23, 85, 117, 123, 131a, 131c, 137b, 143, 144a, 144b, 144e | 145b, 145c, 145d, 150, 157, 158, 161 |
| B1.6 | 51, 91, 140i | — |
| B1.8c | 72, 73, 78, 92, 96, 112, 113, 128e, 139c, 139d, 142 | — |
| B1.7 | — | 153, 168 (the agents' side) |
| B1.10 | 122, 135a, 137c | 169 |
| B1.11 | 144c, 144d | — |
| B1.13 | 27, 47, 110, 136, 140b to 140h, 140j | 152, 159, 163, 166, 173, 174 |
| B1.14b | 34, 39, 40, 46, 49, 50, 68, 79, 81, 82, 87, 126b, 126c, 128c, 129, 131b, 131d, 132a, 133c, 135b, 137a, 141 (rest) | 170, 171 |
| B1.18a | 21 (with B1.18b) | 167 |
| B1.20 | 1 to 8, 14, 15, 17, 19, 20, 31, 33, 35, 37, 38, 41, 58, 59, 69, 74, 76, 86, 97, 104, 120, 127, 128a, 130b, 138a, 139a, 139b. **139a has a last day: 23 March 2027** | 146, 149 (tests that fail now and then), 164 |
| Done, or to be confirmed as done | 87 looks done (grid in 3D, B0.24) | 145a, 145e, 148, 160, 165 done. 151 looks done in `agents/checks.py`; 154 ends with the old screen |

## 4. Questions only you can answer

| No. | Question | Recommended answer if you say nothing | Needed by |
| --- | --- | --- | --- |
| 1 | **Which ten places in Uttar Pradesh, besides Delhi?** All development authorities share one set of values (D-162), so an ordinary city needs no new rules. New work is only where an industrial authority has its own. | Lucknow, Kanpur, Ghaziabad, Agra, Varanasi, Prayagraj and Meerut, which the present sheets serve, and Noida, Greater Noida and Yamuna Expressway, which need new sheets. This list is my proposal | Before B1.3a is specified |
| 2 | **May two small safety parts come before go-live?** Two of the twelve gates need them, and the order you approved puts them after. | Yes: the safe reading of files (B1.12a) and "nothing is lost offline" (B1.18a). The rest of both stays after go-live | Before stage 3 is specified |
| 3 | **Who is the second person that reads the bye-law values?** Our rule for "verified for customers" asks for a person. So far only Claude has read them. | You read the plotted houses; an architect or town planner you name reads the rest. Until then those values stay marked | Name by the start of B1.3a; reading before go-live |
| 4 | **May Claude again make your hand calculations and try-outs, as in B0?** Your permission was for B0 only (D-202, D-205). | Claude does the calculations with a fresh reader. The three sittings on three days are yours, since B1 is sold to others | Before the first B1 package closes |
| 5 | **Money:** which payment service, what price, the most the AI may cost us in a month, and may customers use their own AI key? | Razorpay; a price inside the plan's ₹2,500 to ₹3,500 a month, set after the field study; ₹60,000 a month (20 accounts × the plan's ₹3,000); own keys allowed, since that is built | Own keys: before B1.13b. The rest: before B1.20a |
| 6 | **May your own assistant stay connected after go-live?** Gate 6 asks for that door to be closed. | Closed on the public service; it stays open on your own computer | Before B1.20a |
| 7 | **Do you agree with the places for the nine capabilities that had none?** (Section 1, "None".) | Yes, as proposed. The notes on elements (88) could also wait for B2 | With the approval of this table |

**To supply, not to decide:** three real sites and a rate book (before B1.9); the RERA definition checked (before B1.9); five architects for the field study (the plan proposes naming them by 31 January 2027); a lawyer (same date); a penetration tester, an operator, an insurer and an accountant, and the check of the name Arcazar (before B1.20a).

**Not asked, because it is decided:** the solver (D-189), the screen (D-196), the order of stage 2 (D-191), what comes after go-live (D-150), and that production prompts leave the public repository (D-111; the prompts in `packs/skills` still have to be moved).

## 5. Contradictions between documents

| No. | What disagrees | Where | Proposal |
| --- | --- | --- | --- |
| 1 | The skill refuses to plan a phase before the phase before it has passed. Stage 2 needs five packages of B2 while B1 is open. So no session may write their specifications. | `.claude/skills/phase-plan/SKILL.md:19` and `docs/status/B2.md` ("When this phase starts") against plan 12 lines 68 and 74 | Write them with B1; amend the skill |
| 2 | The skill writes all specifications of a phase at once. D-150 writes those of stage 2 "when their turn comes". | `SKILL.md`, step 4, against `decision-log.md:3188` | Write stage 2 now, stage 3 before it starts |
| 3 | B1.8 has three parts, and only two have a place: the levels (place 1) and the underlays (place 8). The rest is in no stage. | plan 12 lines 74 to 76, 83 and 90, against line 245 | B1.8c in stage 3 |
| 4 | The first paid product promises sun and shadow, boards and offline work. All three come after go-live. | plan 12 lines 36 and 106, `docs/phases/B1.md:36`, against plan 12 lines 75 and 76 | Say plainly what is sold on the first day |
| 5 | Gates 5 and 8 need B1.12 and B1.18, which stand after go-live. | plan 12 line 97 and § 12.13, against line 76 | Question 2 |
| 6 | "Start the rule sheets first and run them beside the others", but they stand in stage 3. | `docs/phases/B1.md:107` against line 28 of the same file | Read the sources now, build in stage 3 |
| 7 | "Every value is still unverified until a person confirms it", but 609 of 920 were marked verified by Claude. | plan 04 line 60 and plan 12 line 461, against D-191 item 4 and D-195 | Amend the plan. The highest assurance still needs a person (plan 04 line 136) |
| 8 | Underlays, reference lines and "Level" are listed for B2, but belong to B1.8. | plan 09 lines 160, 190 and 193, against plan 12 line 245 | Correct plan 09 and `apps/web/src/shell/commands.ts` |
| 9 | Keyboard shortcuts: B2 in one place, B1.14 in the others. | plan 09 line 243, against plan 12 line 251 and plan 14 line 190 | B1.14 |
| 10 | Sun and shadow in `core.site`: B3 in the module map, B1.2 in the package. AI pictures use `server.renders`, which the map brings in B3. | plan 14 lines 81, 124 and 192, against plan 12 lines 239 and 252 | Amend the map |
| 11 | The map's row for B1 lacks modules that B1 changes, among them `core.graph`, `core.model`, `core.api`, `web.map`, `web.plot`, `web.state`, `web.view3d`, `web.properties`, `server.files`, `server.projects`, `server.research`, `infra.deploy` and `data.templates`. | plan 14 line 190, against plan 12 lines 238 to 256 | Amend the map |
| 12 | The repair pipeline is in B1.20, but `server.audit` is not among its modules. | plan 12 line 255 against plan 14 line 190 | Add it |
| 13 | "Save a programme as a template": B1.13 in the register, B1.19 in the plan. | plan 17 line 111 against plan 12 line 254 | B1.19 |
| 14 | DXF out: with the concept set in B1, or from B2. | plan 02, heading of stage 6, against plan 12 line 482 and plan 14 § 14.4 | PDF only in B1 |
| 15 | A person's own notes on elements: B1, but their module comes in B2. | plan 07 line 184 against plan 14 line 165 | Question 7 |
| 16 | Four windows are still listed for B1.14 and B2.2; they are built. | plan 17 line 575 and plan 12, row B2.2, against B0.28 | Amend both |
| 17 | The brief of B1 leaves out what plan 12 has: the other AI providers (B1.13), "Save programme as template" (B1.19) and repeated floors (B1.6). | `docs/phases/B1.md` lines 49, 56 and 60, against plan 12 lines 243, 250 and 254 | Copy from plan 12 |
| 18 | The turn of a grid is called "the first work of B1.4"; it was repaired in B0.26. | `decision-log.md:3798` against `docs/records/B0/B0.26.log.md:46` | Nothing to build; the log is never edited |
