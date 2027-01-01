---
id: PLAN-02
title: "Design workflow"
type: plan
section: 2
status: approved
owner: Prakash
updated: 2027-01-02
summary: "The free design workflow: eleven stages with all sub-steps, the fourteen pipeline stages P0 to P13, design phases, gates, approval weights and the sanction path"
read_when: "Building any stage of the design pipeline, the gate logic, approval weights, guided and autopilot modes, or the sanction set"
source: "Arcazar BIM Studio - Core Development Plan.html, section 02; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179) and 2027-01-02 (D-213 to D-219)"
editable_by_agent: false
---
# 02 Design workflow

Eleven stages describe everything a project can contain and how information flows between its parts. They are a map. The designer chooses the route. For building and for agent runs, the same eleven stages are grouped into fourteen pipeline stages, P0 to P13 (2.4.1); the full detail is in `docs/core-build-plan/15-architecture.md` section 7.

## 2.1 A map, not a rail

The eleven stages are a map of what a project can contain and how information passes between its parts. The application does not enforce them as a sequence. A designer can begin with a sketch, a plan, a mass or an old drawing, and the application fills in around that.

- **Free** (Way of working 1 · the default): Open any workspace at any time and work by hand. Nothing is locked and nothing is required first.
- **Guided** (Way of working 2): The application shows what is done, what is missing and a suggested next step. Every suggestion can be ignored.
- **Autopilot** (Way of working 3): Hand one stage or a whole run to the agents, within limits you set. Everything they produce stays editable.

The three mix on one project. Sketch the site layout by hand, let the agent assemble the typical floors, then redraw the ground floor yourself. How far Autopilot may go in each build phase is set by the autonomy tiers (2.1.1).

| Freedom | How the application provides it |
| --- | --- |
| **Start anywhere** | A blank canvas, a traced drawing, a massing element or a typical flat. Stages you have not done are filled with assumptions that are marked as assumptions: no site yet means an open site, no charter yet means areas are read from what you drew. |
| **Skip and return** | Any stage can stay empty. Its status reads "not done", never "error". Come back to it when it matters. |
| **Go back at any time** | Change the site, the brief or a plan after the 3D model exists. What depends on the change regenerates. |
| **Hand edits are kept** | An element you edited by hand is pinned. Regeneration and agents leave it alone, and flag it if it no longer fits. Nothing you drew is discarded without your say. |
| **Rules advise** | A failing rule is a halo on the element with the clause behind it. It is never a refusal to draw. A rule can be overridden with a note, and the note is kept. |
| **Sketch before commit** | Bubbles, boxes, strokes and notes are sketch objects. They carry names and areas but no building rules until you promote them. See Concept canvas. |
| **Any shape** | Plots, zones and rooms take any polygon, with arcs. Walls can curve. Anything the library lacks can be a free-form mass with a material and a measured volume. |
| **Break from a template** | A floor assembled from templates, or any generated result, can be detached and edited freely. Any instance of a typical unit can be made unique in one step. |
| **One thing is controlled** | The approved stamp on an official issue, and only when you set a gate to Required. One addition: an Issue that carries a statutory breach records a named person's acknowledgement, whatever the gate mode. It never blocks design. See Gates that never block. |

> **Where the geometry does stop.** The kernel handles straight and arc geometry, extrusions, sweeps and revolves. Double-curved surfaces such as shells and free-form facades come in as reference geometry or as faceted masses, not as parametric elements. That limit is about geometry, not about the order of work.

### 2.1.1 Ways of working and autonomy tiers

The three ways of working stand (D-005). Autopilot arrives in steps, by build phase, not by stage. Every agent in every stage starts at Propose and wait. The tiers and their entry conditions are in `docs/core-build-plan/15-architecture.md` section 8.1.

| Way of working | Autonomy tier | Arrives |
| --- | --- | --- |
| **Free** | No agent, or T0 Suggest: the agent may suggest, and changes nothing | B0 |
| **Guided** | T0 Suggest: what is done, what is missing, a suggested next step | B0 |
| **Autopilot** | T1 Propose and wait: the agent works on a branch, and nothing is applied until a person keeps it | B0, a supervised team with each worker on its own option (B0.7, D-166); a pipeline of stages in B1 |
| | T2: changes of a few listed kinds, with nothing depending on them, are applied without asking, each listed in a daily digest with one-click undo | From B2, as a short allow-list |
| | T3: full automation on request, inside a signed delegation grant; a delegated change is applied only if every check passes | From B4, on its entry conditions (FO-14) |

Whatever the tier, some acts stay a person's: choosing the authority, confirming the boundary, confirming or replacing a statutory rule value, choosing the option, accepting pre-sizes, and every Issue.

## 2.2 Design pipeline

Eleven stages in six design phases. The first six stages are 2D. Arrows show how information flows, not an order you must follow. Select any stage to open its sub-steps.

> **Diagram.** Design pipeline: eleven stages in six design phases with three gates beside the path. Tinted bands are design phases. Diamonds are gates: checkpoints that record approval while work carries on. A change in any stage regenerates the stages after it.

## 2.3 Stages and sub-steps

Each stage is a node with inputs, sub-steps, outputs and checks. The AI and the designer share every stage: either can do any sub-step.

### Stage 1 of 11: Project charter

Design phase D1 · Brief and feasibility · Built in phase B1 · Level of development: none · 9 sub-steps · AI autonomy at launch: high

Turn a conversation and a pile of documents into a structured brief that every later stage can check itself against.

**Sub-steps**

- **1.1 Start**: Project name, client, project-type pack, one unit system (areas follow it, D-122, D-125) and currency.
- **1.2 Place**: A first pin on the map, handed to stage S2.
- **1.3 Programme**: Every space with its count and area, grouped by department or unit type.
- **1.4 Relationships**: Which spaces must be adjacent, which must be apart, what is public, private or service.
- **1.5 Targets**: Budget, FAR to be used, parking ratio, number of floors, green rating. The structural system (frame, load-bearing or mixed) is asked here, because later pre-sizing needs it.
- **1.6 Preferences**: Orientation preferences such as Vastu, style, materials, phasing, future expansion.
- **1.7 Team**: Consultants, reviewers, who approves what, and the mode of each gate. Until office accounts arrive (B5.10, D-110) the account has one person; consultants are named on the project, not signed in.
- **1.8 Assumptions**: A list of everything assumed, each one open for correction.
- **1.9 Charter sheet**: A one-page summary to confirm with the client.

- **Takes in:** Conversation or voice, a pasted table, a spreadsheet or a typed brief (B0.15), a template from a past project; PDF and Word briefs as attachments (B1.12). Spreadsheets are read by code and a model only maps their columns. Documents are read in a sealed reader, and their text is information, never instruction (D-106).
- **Passes on:** Charter, space programme, adjacency matrix, gate settings.
- **The AI does:** Extracts the programme from documents, proposes areas from space standards, asks about what is missing, drafts the charter sheet.
- **You do:** Correct areas and priorities, settle the targets, confirm assumptions.
- **Checks that run:** Programme total against a first cost range. Space sizes against standards. Missing mandatory spaces for the project type.
- **Decision:** DP-BRIEF, a Confirm (2.5.1).

### Stage 2 of 11: Site and location

Design phase D1 · Brief and feasibility · Built in phase B1 · Level of development: none · 10 sub-steps · AI autonomy at launch: high, boundary stays human

Fix the project to a real place, bring in its surroundings, find out what the rules allow there, and work out exactly what may be built.

**Sub-steps**

- **2.1 Locate**: Search an address, type coordinates or drop a pin. Country and state follow from it. The authority is the body that notified or allotted the land. The application proposes it and you choose it; distance never decides (D-215).
- **2.2 Context layers**: Choose how much of the surroundings to bring in: terrain, roads, buildings, water, trees and imagery, each with its source and licence.
- **2.3 Boundary**: Trace it on the map, type sides and angles or bearings and distances, sketch it to scale, or import a survey drawing as DXF.
- **2.4 Edges**: For each side: its role (you name the front, the core proposes the side and rear edges, B0.22), the abutting road with its existing and master-plan widths, frontage type, access points and neighbours; and whether the plot is a corner plot. Plot facts the rules need are added: built-up or non-built-up area, layout approval status, allotment date and conditions, and nearby constraints such as electric lines, monuments and riverbanks.
- **2.5 Levels**: Contours and spot levels. Pads with cut and fill are computed by the core once elements exist (stage S4 onward), not at the site step.
- **2.6 Rule sheet**: The governing bye-laws come from the database, chosen by the site and the use; nobody attaches a sheet (D-156). For a place the database does not hold, the AI researches the bye-laws and fills a rule sheet: land use, setbacks per edge, FAR, ground coverage, height and parking, each with its clause, source, adoption status, assurance and recheck date. Where a verified rule pack exists for the authority, it is used instead (`docs/core-build-plan/04-site-location-and-rules.md` § 4.6).
- **2.7 Confirm or replace**: Every value is a default, with the clause from the official source beside it. You may confirm or replace any of them at any time while designing. An unconfirmed value is used and marked, and stops nothing (D-215).
- **2.8 Climate**: Sun path, prevailing wind, rainfall and orientation.
- **2.9 Existing features**: Trees, structures, utilities and easements to keep or remove.
- **2.10 Site report**: Buildable envelope in plan and volume, permissible built-up area, a constraints plan.

- **Takes in:** Location, survey or title information, charter targets.
- **Passes on:** Site and context model, rule sheet with the status of each value, buildable envelope, permissible area, site analysis sheet.
- **The AI does:** Fetches the context data, suggests a boundary from a trace, researches the rules with their sources, and explains every rule that was applied. The core computes the envelope.
- **You do:** Choose the authority, verify the boundary against the title or survey, confirm edge roles and road widths, confirm or replace rule values where you wish, override any rule with a reason.
- **Checks that run:** Boundary closes, and its area is shown beside the area of the title where you typed it. No envelope without an authority and a front edge. Whether the use is permitted, not permitted or not known (D-173). Every rule value has a source and a status. Unconfirmed and approximate data is flagged on every output.
- **Decisions:** DP-BOUNDARY (the boundary, the authority and the site facts, together) and DP-RULES, both Confirm (2.5.1).

### Stage 3 of 11: Pre-design studies

Design phase D2 · Concept · Built in phase B1 · Level of development: diagram · 10 sub-steps · AI autonomy at launch: high

Work out how the parts of the project relate to each other and to the site before any wall is drawn.

**Sub-steps**

- **3.1 Site zoning**: Public, semi-public, private and service areas on the site, with noise and views.
- **3.2 Bubble diagram**: Spaces as bubbles sized by area and linked by adjacency strength.
- **3.3 Stacking diagram**: Which functions sit on which level.
- **3.4 Vehicle movement**: Entry, exit, drop-off, parking access, service and fire tender routes.
- **3.5 Pedestrian movement**: Arrival, main paths, accessible routes, separation from vehicles.
- **3.6 Service and escape**: Goods, waste and emergency escape routes.
- **3.7 Environmental overlays**: Sun and shade computed. Wind, views and road noise shown as indicative overlays.
- **3.8 Massing intent**: Height zones and the structure of open space.
- **3.9 Alternatives**: Several arrangements kept side by side with notes.
- **3.10 Direction**: The arrangement chosen to carry forward, and why.

- **Takes in:** Programme, adjacency matrix, envelope, context model.
- **Passes on:** Zoning, bubble, stacking and movement diagrams, a scored arrangement, a movement framework.
- **The AI does:** Generates bubble and stacking arrangements, proposes routes, scores each alternative.
- **You do:** Drag bubbles, redraw routes, set what matters most, pick a direction.
- **Checks that run:** Adjacency score. Every space placed. Vehicle and pedestrian crossings. Fire tender access rules.
- **Decision:** The direction to carry forward, chosen by a person.

### Stage 4 of 11: Layout options

Design phase D2 · Concept · Built in phase B1 · Level of development: LOD 100 · 9 sub-steps · AI autonomy at launch: medium to high for supported forms

Turn the diagrams into real building blocks on the site, in several versions, and choose one on evidence.

**Sub-steps**

- **4.1 Zones**: Divide a large site into zones by use or phase.
- **4.2 Block forms**: Slab, tower, courtyard, cluster or podium and tower, from the project-type pack.
- **4.3 Placement**: Drag elements with live dimensions, or generate arrangements inside the envelope. A solver may propose arrangements; the core scores and checks each one.
- **4.4 Roads and parking**: Internal roads, surface, stilt or basement parking, drop-offs.
- **4.5 Open space**: Greens, courts, play areas and amenities.
- **4.6 Analysis**: FAR achieved, coverage, yield, parking count, open space, sun hours, shadows, views, cut and fill. A FAR statement with any purchasable-FAR charge, and an area-rate estimate shown as a range with the rates named.
- **4.7 Compare**: Options side by side on the same measures.
- **4.8 Combine**: Take the towers from one option and the parking from another. Options are branches and are never merged in the first agent forms; combining waits until merging by re-running commands is proven (`docs/core-build-plan/15-architecture.md` section 15).
- **4.9 Choose**: Select an option and record the reasons.

- **Takes in:** Envelope, studies, programme, context model.
- **Passes on:** Chosen site layout with blocks, their floors and uses, a first area statement, a massing model.
- **The AI does:** Generates options, runs the analyses, explains the trade-offs between options.
- **You do:** Move and reshape elements, set weights for the comparison, choose.
- **Checks that run:** Setbacks, distance between blocks, height, FAR, coverage, parking and open space norms, fire access. Staircase and exit provision is a core check whose decision always goes to a person; no model places exits or stairs.
- **Decision:** DP-OPTION, a Keep (a Confirm when the chosen option carries an obligation such as a purchasable-FAR charge).

### Stage 5 of 11: Floor plans (2D)

Design phase D3 · Schematic design · Built in phase B1 · Level of development: 2D with data · 10 sub-steps · AI autonomy at launch: medium with templates, low free-form

Design each floor in plan. Every line drawn is already a building element with a type and properties.

**Sub-steps**

- **5.1 Level table**: Names, elevations, floor-to-floor heights and uses.
- **5.2 Grid**: The structural and planning grid of the building. Each line has its own identity; lines may be unequal, close, partial or turned, and a moved column moves its line (D-216).
- **5.3 Cores**: Lifts, stairs, lobbies and shafts, sized from occupancy and rules.
- **5.4 Space layout**: Floors assembled from unit, core and corridor templates, or rooms subdivided from the bubble diagram. The layout engine, our own code in the core, arranges rooms on shared walls with doors, windows and furniture, and a separate judge in the core measures every plan (D-217).
- **5.5 Walls and openings**: Walls with types, doors and windows placed in plan.
- **5.6 Typical unit and floor**: Define once, place and stack many times.
- **5.7 Circulation and escape**: Corridor widths, travel distances, accessible routes.
- **5.8 Furniture test**: Furniture and fixtures laid out to prove the rooms work.
- **5.9 Wet areas and shafts**: Kitchens, toilets and shafts aligned from floor to floor.
- **5.10 Area tabulation**: Carpet and built-up areas by unit and by floor, the RERA carpet area with its companion areas, and covered area per floor as a share of the plot. "Super built-up" has no legal definition: if an office wants it, it is labelled "marketing figure, not a legal area".

- **Takes in:** Chosen block, programme, studies, rule packs.
- **Passes on:** A plan model for every level, with rooms, walls, openings, cores and areas.
- **The AI does:** Assembles floors from unit, core and corridor templates, sizes cores, proposes unit layouts, fixes rule failures on request.
- **You do:** Draft and edit directly in plan, accept or adjust proposals, set the typical floors.
- **Checks that run:** Room sizes and heights, door widths, escape distances, light and ventilation, accessibility, vertical alignment.

### Stage 6 of 11: 2D drawing set

Design phase D3 · Schematic design · Built in phase B1 (drawing sheets in B2.6 and the preliminary design set in B1.10, as scaled vector PDF and DXF, made on request) and B2 · Level of development: drawings · 8 sub-steps · AI autonomy at launch: high, with manual tidy-up

Produce drawings a consultant or authority would accept, straight from the plan model.

**Sub-steps**

- **6.1 Sheet list**: Site plan, floor plans, terrace plan, parking plan and area statement, from a template.
- **6.2 Graphic standards**: Line weights, hatches by material, text styles and layer names.
- **6.3 Dimensions**: Grid, overall and opening dimensions placed automatically.
- **6.4 Tags and schedules**: Room, door and window tags with their schedules.
- **6.5 Sheet furniture**: Title block, north point, scale bar, key plan, revision table.
- **6.6 Submission set**: The sheets and formats a particular authority asks for. The sanction set itself is its own pipeline stage, P7, built in the first part of B2, after the 3D model (2.6).
- **6.7 Export**: DXF and PDF, with layers intact. The DWG route is decided at B2 entry by the portal trial; no DWG claim before then.
- **6.8 Issue**: Send the set to Gate 1 (SG-1) for concept approval.

- **Takes in:** Plan model, drawing standards template.
- **Passes on:** Concept drawing set in DXF and PDF, area statement, compliance report.
- **The AI does:** Composes the sheets, places dimensions and tags, lists anything unresolved.
- **You do:** Adjust annotation, add notes, choose what to issue.
- **Checks that run:** Every room tagged, dimensions closing, scale legible, sheet index complete, layer standards met.

### Stage 7 of 11: 3D generation

Design phase D4 · Design development · Built in phase B1 (the raise from plans, B2.3) and B3 · Level of development: LOD 200 · 10 sub-steps · AI autonomy at launch: high

Stand the whole building up from its plans in one step, and get the first quantities.

**Sub-steps**

- **7.1 Heights**: Wall and storey heights taken from the level table.
- **7.2 Walls**: Plan walls raised with their types.
- **7.3 Slabs**: Floors made from room and floor outlines, with core openings cut.
- **7.4 Cores and runs**: Cores, columns and risers stacked through the levels. Frame and footing pre-sizes are proposed by the core from pack tables, using the structural system, the soil bearing capacity and the seismic zone; an engineer accepts, edits or replaces them (DP-PRESIZE). A pre-size is LOD 200 and never a structural design.
- **7.5 Stairs and lifts**: Stairs, ramps and lift shafts generated to fit the storey heights.
- **7.6 Openings**: Doors and windows with sills and lintels.
- **7.7 Roof**: Terrace, parapets and roof forms.
- **7.8 Context**: The building placed on the terrain among its neighbours.
- **7.9 Sanity checks**: Gaps, overlaps and unsupported elements found and listed.
- **7.10 First quantities**: Areas, volumes and a first cost at LOD 200.

- **Takes in:** Plans, level table, element types.
- **Passes on:** BIM model at LOD 200, first quantities and cost, a massing check in context.
- **The AI does:** Generates the model, resolves joins, reports anything that could not be built as drawn.
- **You do:** Inspect in 3D and section, correct in plan or in the model.
- **Checks that run:** Solid validity of every element, openings inside their hosts, slabs meeting walls, stairs meeting levels.

### Stage 8 of 11: Detailed design

Design phase D4 · Design development · Built in phase B2, second part (typed architecture for a house or small building) and B3 · Level of development: LOD 300 · 10 sub-steps · AI autonomy at launch: medium to high

Give every element its real construction and finish, so the model can be drawn, measured and rendered properly.

**Sub-steps**

- **8.1 Element types**: Assign wall, slab, column and opening types from the library.
- **8.2 Compositions**: Review or edit the components of each type.
- **8.3 Room finishes**: Floor, skirting, dado, wall and ceiling finishes by room.
- **8.4 Surfaces**: Define special surfaces such as feature walls and tiled areas.
- **8.5 Facade**: Cladding, shading, balconies, railings and screens.
- **8.6 Doors and windows**: Frames, shutters, glazing and hardware sets.
- **8.7 Wet areas**: Waterproofing, sunken slabs and falls. The architect's own electrical and plumbing layouts (symbols, schematic runs, legend and point schedule) are a drawing feature here in B2 (B2.11), not services modelling.
- **8.8 Sections and elevations**: Generated from the model, with wall sections.
- **8.9 Materials**: Appearance of every material for the viewport and renders.
- **8.10 Quantities and renders**: LOD 300 quantities, a cost check and the first proper images.

- **Takes in:** LOD 200 model, element library, material library.
- **Passes on:** Architectural model at LOD 300, finish schedules, sections, elevations, quantities, renders.
- **The AI does:** Suggests types to meet a budget or a performance target, composes custom types, sets up views.
- **You do:** Choose and edit types, paint surfaces, direct the look.
- **Checks that run:** Every element has a complete composition. Finishes cover every room. Quantities reconcile with LOD 200.

### Stage 9 of 11: Discipline layers

Design phase D5 · Technical coordination · Built in phases B2 to B5 (consultants' sheets from B2, underlays and IFC from B3, coordination in B4, services authored last in B5, D-041) · Level of development: LOD 350 · 8 sub-steps · AI autonomy at launch: structure medium, services low

Add structure and building services in their own layers and coordinate them with the architecture.

**Sub-steps**

- **9.1 Structure**: System choice, grid, first-pass member sizes, foundations, reinforcement data.
- **9.2 HVAC**: First-pass loads, system choice, equipment, risers, duct and pipe routes.
- **9.3 Electrical**: Load estimate, substation and panels, risers, trays, lighting and power layouts.
- **9.4 Plumbing**: Demand, tanks and pumps, shafts, supply and drainage routes, rainwater.
- **9.5 Fire**: Hydrants and sprinklers, detection, escape and refuge.
- **9.6 Coordination**: Clash detection, clearances and ceiling void zoning.
- **9.7 Openings and sleeves**: Holes through structure for services, agreed between layers. They are derived once, at the end of coordination, from accepted inputs; LOD 350 here means exactly these derived penetrations and sleeves.
- **9.8 Discipline quantities**: Steel, ducts, pipes, cables and fixtures measured.

- **Takes in:** Approved or provisional architectural model, engineers' criteria. Consultant information is imported, not re-designed, by one of three paths: referenced sheets, an underlay whose sizes a person confirms, or an IFC reference model.
- **Passes on:** Coordinated discipline models, clash report, discipline quantities.
- **The AI does:** Proposes grids, rule-of-thumb sizes, and riser and shaft positions as starting points, and groups clashes. Automatic routing of services comes after phase B6.
- **You do:** Engineers own their content: it comes in by the three paths and is never re-designed in Arcazar. Once office accounts exist (B5.10), engineers can sign in and edit their own layers. The architect resolves conflicts.
- **Checks that run:** Clashes, clearances, structure under every load path, services reaching every room that needs them.

### Stage 10 of 11: Consultant review

Design phase D5 · Technical coordination · Built in phase B4 for the one account (issue log, compare, record, BCF with consultants), and in B5.10 to B5.12 for review by other people signed in to the project (D-110) · Level of development: LOD 350 · 7 sub-steps · AI autonomy at launch: assistant only

Let every discipline review the others in one place, with a complete record.

**Sub-steps**

- **10.1 Share**: Put a layer, a level or a block into review.
- **10.2 Comment**: Comments, mark-ups and voice notes pinned to elements in 2D or 3D.
- **10.3 Change requests**: A reviewer names the elements to change and why.
- **10.4 Compare**: See exactly what changed between two revisions.
- **10.5 Approve**: Sign off by layer, level or block, with notes.
- **10.6 Issue log**: Every issue with its status and owner.
- **10.7 Record**: A full history of who did what and when.

- **Takes in:** Coordinated model, review team.
- **Passes on:** Approved layers, resolved issues, an audit trail.
- **The AI does:** Summarises changes, drafts replies, proposes fixes for requested changes.
- **You do:** Review, decide, approve.
- **Checks that run:** No unanswered change request. No unresolved hard clash in an approved layer.

### Stage 11 of 11: Delivery

Design phase D6 · Documentation and tender · Built in phase B5 · Level of development: LOD 350 to 400 · 10 sub-steps · AI autonomy at launch: high for quantities and documents

Issue everything the project needs from the one model.

**Sub-steps**

- **11.1 Drawing packages**: Tender and good-for-construction sets, with a drawing issue register. The statutory set is the sanction set of stage P7 (2.6). The completion and as-built set follows construction (P13).
- **11.2 Schedules**: Doors, windows, finishes, rooms and reinforcement. A reinforcement schedule exists only as a "BBS draft for checking", from the engineer's detailed bar data, in the last group of B5.
- **11.3 Bill of quantities**: Measured to the chosen standard, by trade, level or phase. A tender BOQ for a small building arrives in B2.12 (`docs/core-build-plan/06-quantities-and-estimation.md`).
- **11.4 Cost plan**: Rates applied, totals, cost per square metre, comparison with budget.
- **11.5 Programme**: Activities linked to elements, with a playback of the construction sequence.
- **11.6 Specification outline**: Materials and workmanship clauses collected from the compositions.
- **11.7 Project report**: A detailed project report assembled from the model and the charter.
- **11.8 Exports**: IFC, DXF, PDF, spreadsheets, and glTF or USD for visualisation.
- **11.9 Renders**: Final stills, panoramas and walkthroughs.
- **11.10 Issue and archive**: A numbered revision, issued and stored.

- **Takes in:** Approved or provisional model, rate library, sheet templates.
- **Passes on:** Drawings, schedules, bill of quantities, cost plan, programme, report, model files, images.
- **The AI does:** Assembles packages, checks completeness, explains cost differences between revisions.
- **You do:** Decide what is issued, to whom, at which status.
- **Checks that run:** Sheets complete, quantities reconciled, every issued item carries its approval status.

## 2.4 Design phases

The design track follows the way architects already structure a commission: D1 Brief and feasibility, D2 Concept, D3 Schematic design, D4 Design development, D5 Technical coordination, D6 Documentation and tender, D7 Construction and handover. Each phase has a purpose, a level of development and a deliverable.

### The seven design phases: what is decided, level of development, deliverables

| Phase | Stages | What is decided | Level of development | Deliverables | Closest to |
| --- | --- | --- | --- | --- | --- |
| **D1 Brief and feasibility** | S1, S2 | What is needed, and what the site allows | None | Charter, space programme, site model, rule sheet, buildable envelope, feasibility figures | RIBA 0 to 1, AIA pre-design |
| **D2 Concept** | S3, S4 | How the site is organised and where the blocks go | LOD 100 | Bubble, zoning, stacking and movement diagrams, compared site layout options, massing | RIBA 2, CoA concept design |
| **D3 Schematic design** | S5, S6 | The plans | 2D plans with full element data | Floor plans, area statement, concept drawing set in DXF and PDF | AIA schematic design, CoA preliminary design and approval drawings |
| **D4 Design development** | S7, S8 | The building in three dimensions, with real types and finishes | LOD 200 to 300 | BIM model, sections, elevations, finish schedules, first cost plan, renders | RIBA 3, AIA design development |
| **D5 Technical coordination** | S9, S10 | Structure and services, coordinated and reviewed | LOD 350 | Discipline models, clash report, approved layers | RIBA 4, AIA construction documents |
| **D6 Documentation and tender** | S11 | What is issued | LOD 350, with LOD 400 where needed | Working drawings, schedules, bill of quantities, cost plan, programme, project report, IFC | CoA working drawings and tender documents |
| **D7 Construction and handover** | After S11 | Progress against plan, changes on site, what was actually built | As built | Progress tracking against the 4D programme, variations, as-built model, handover data | RIBA 5 to 7, AIA construction administration |

> D7 is in the plan so the model is designed to carry through construction. It is not part of phases B0 to B5. The equivalents in the last column are approximate and given from general professional knowledge of the RIBA Plan of Work, the AIA phases and the Council of Architecture stages. Each build phase is planned to end where a Council of Architecture fee stage ends, so an architect can finish a stage of work without another tool (2.4.1).

### 2.4.1 The fourteen pipeline stages, P0 to P13

The eleven stages above are grouped into fourteen pipeline stages under the design track. A pipeline run of agents covers P0 to P11. P12 and P13 are led by a person, with documents and no agent. The order is the order of information, not a forced order: a person can go back to any stage, and what depends on the change is regenerated as proposals. Inputs, outputs, checks and the diagram of the pipeline are in `docs/core-build-plan/15-architecture.md` section 7.2.

| Pipeline stage | Plan stage; design phase | CoA fee stage | First built | Decision or approval |
| --- | --- | --- | --- | --- |
| **P0 Brief** | S1; D1 | 1 | B0 (programme), B1 | DP-BRIEF (Confirm) |
| **P1 Site and rules** | S2; D1 | 1 | B0 (the Uttar Pradesh development authorities, D-147), B1 (every major city of the state, D-215) | DP-BOUNDARY, DP-RULES (both Confirm) |
| **P2 Studies** | S3; D2 | 2 | B1 | Direction, by a person |
| **P3 Layout options** | S4; D2 | 2 | B0 (elements), B1 | DP-OPTION; exit provision always to a person |
| **P4 Plans** | S5, S6; D3 | 3 | B0 (rooms), B1 (walls, doors, windows, columns and furniture; concept drawing set) | SG-1 concept approval |
| **P5 3D model** | S7; D4 | — | B1 (the raise from plans; first sizes), B2 (sizes for sanction) | DP-PRESIZE: the engineer accepts, edits or replaces the sizes |
| **P7 Statutory submission** | S6 in part; D3 to D4 | 4 | B2, first part (low-rise), B3 (taller and special) | Issue to the licensed person; marking the set sanctioned |
| **P6 Detailed architecture** | S8; D4 | 5 in part | B2, second part | SG-2 design development |
| **P8 Discipline information** | S9; D5 | 5 | B2 (sheets), B3 | Accept as basis (Confirm) |
| **P9 Coordination** | S9, S10; D5 | 5 | B3 (clash list), B4 | Keep derived openings and sleeves; SG-3 |
| **P10 Delivery documents** | S11; D6 | 5 | B2, second part (small building), B3, B5 | Issue |
| **P11 Fabrication outputs** | After S11; D6 | Not a fee stage | Last group of B5 | A named engineer's recorded check; Issue |
| **P12 Construction records** (person-led) | D7 | Construction | B5 | Re-sanction decision |
| **P13 Completion and as-built set** (person-led) | D7 | Completion | B5 | A person |

P7 follows P5, not P6: the sanction set is gated on a sanction information checklist, not on typed LOD 300 architecture, and the fee stage for statutory drawings comes before working drawings. The Council of Architecture stage numbers used here are not yet checked against the official text; that text is still to be read (`docs/core-build-plan/13-sources.md`).

### 2.4.2 Level of development, stated honestly

The software computes **information completeness** for each element against Arcazar's own checklist for each deliverable (concept, preliminary, sanction, tender, construction, as built). A named person assigns the LOD label at a gate, and it is recorded with their name. A schematic room plan is not LOD 200. A structural pre-size is LOD 200, "pre-sized, engineer-accepted for sanction". LOD 350 means derived penetrations and sleeves only. LOD 400 exists only as the "BBS draft for checking", from the engineer's detailed bar data. The table by element class is in `docs/core-build-plan/05-model-and-library.md` § 5.8.

## 2.5 Gates that never block

A gate records a decision. It does not stand in the path. You can keep designing past any gate, and the application keeps track of what is approved and what is still provisional.

> **Diagram.** Work continues past a gate and is marked provisional until approved.

| Behaviour | How it works |
| --- | --- |
| **Three modes per gate** | Off, Advisory or Required to issue. Off is the default (D-213). |
| **Work is never locked out** | Every stage is always open. Work done ahead of an approval is marked provisional, in the model and on every sheet. |
| **Only issuing is controlled** | In Required mode the one thing a pending gate holds back is the approved stamp on an official issue. Draft exports are always available, clearly marked as drafts. |
| **Checks run all the time** | Rule checks run continuously, not at the gate. The gate shows their current state as a checklist, so there are no surprises on the day. |
| **Partial approval** | Approve one block, one level or one layer, and leave the rest open. Approve with noted exceptions. |
| **Changes after approval** | The affected stages regenerate. Approvals they invalidate show as needing a re-check, with a visual comparison of what changed. |
| **One-click sign-off** | When you are the client, the architect and the reviewer, approval of a stage gate is a single action with a note. |
| **Three approval weights** | Every approval is a **Keep** (an ordinary yes to a proposal, with undo as the safety net), a **Confirm** (a stated value and its consequence, such as the boundary or a rule value) or an **Issue** (something leaves the project). Only an Issue is heavy: it asks for a named signature. Target: a house to LOD 300 in no more than eight approvals, at most three of them Confirm. |
| **Statutory acknowledgement at Issue** | An Issue that carries a statutory breach or an unmet obligation records a named person's acknowledgement on the Issue declaration. This applies whatever the gate mode. It never blocks design (D-100 stands). |
| **Agent approvals are separate** | Approving an agent's proposal is not a stage gate and is not switched off by gate mode. |

### 2.5.1 Stage gates and decision points

The three gates of the diagram are named **SG-1** (concept approval, after the concept drawing set, step 6.8), **SG-2** (design development approval) and **SG-3** (approved layers, after coordination and review). Each has a mode: Off (the default), Advisory () or Required. Any further gate would be a recorded change.

An agent run also stops at five **decision points**, each owned by one stage: DP-BRIEF, DP-BOUNDARY, DP-RULES, DP-OPTION and DP-PRESIZE. In a run, the inputs (brief, boundary, rule values) are confirmed once, together, at the start. Decision points are where a person decides; they are not gates and are not switched off by gate mode. Work past an undecided decision point is not done in the first agent forms.

## 2.6 The sanction set and after

The sanction set is pipeline stage P7, built in the first part of B2. It follows the Uttar Pradesh law as read at source; the detail and the sources are in `docs/core-build-plan/15-architecture.md` section 7.5.

| Part | How it works |
| --- | --- |
| **Which rules** | The rules come from the regulatory family of the authority the person chose at the site step (development authorities, or industrial development authorities), never from a guess |
| **Approval route** | Computed from the pack: low, medium or high risk, standard design, or deemed approval. The route selects the sheet list, and the named signatory's class is checked against its limits |
| **Fire certificate** | A rule result, "required: yes or no, by which limb", from occupancy, height, floor areas and basements; not a height test alone |
| **What it covers first** | Buildings up to 15 m and four storeys that are not special buildings (B2). Taller and special buildings follow in B3, with consultants' services and fire sheets |
| **Gate** | A sanction information checklist per element class: plan geometry, heights, openings, sanitary fittings, engineer-accepted frame sizes, footing size, parking, and the fire layout where required |
| **What it holds** | Plans, sections, elevations; site, terrace, parking and key plans; sanction-level water, drainage and rainwater lines; existing, proposed and demolished notation; area, FAR and parking statements; statutory forms for the named professionals to sign |
| **File format** | Until a trial upload to the portal by a licensed person has passed, the claim is: sanction drawings as vector PDF and DXF for the licensed person to finish and file. The trial decides the DWG route, before any work on the sanction set |
| **Never automated** | The licensed person's certificate and signature, portal filing, fee payment and replies to objections (drafts are allowed) |
| **After submission** | Objections are recorded as issues against elements. A revised set is a new revision with a table of what changed |
| **Sanction drift** | Once the set is marked sanctioned, the core compares the model with the sanctioned figures after every change, and raises a re-sanction decision when a threshold is crossed |
