---
id: PLAN-02
title: "Design workflow"
type: plan
section: 2
status: approved
owner: Prakash
updated: 2026-12-06
summary: "The free design workflow: eleven stages with all sub-steps, design phases and gates"
read_when: "Building any stage of the design pipeline, the gate logic, or guided and autopilot modes"
source: "Arcazar BIM Studio - Core Development Plan.html, section 02"
editable_by_agent: false
---
# 02 Design workflow

Eleven stages describe everything a project can contain and how information flows between its parts. They are a map. The designer chooses the route.

## 2.1 A map, not a rail

The eleven stages are a map of what a project can contain and how information passes between its parts. The application does not enforce them as a sequence. A designer can begin with a sketch, a plan, a mass or an old drawing, and the application fills in around that.

- **Free** (Way of working 1 · the default): Open any workspace at any time and work by hand. Nothing is locked and nothing is required first.
- **Guided** (Way of working 2): The application shows what is done, what is missing and a suggested next step. Every suggestion can be ignored.
- **Autopilot** (Way of working 3): Hand one stage or a whole run to the agents, within limits you set. Everything they produce stays editable.

The three mix on one project. Sketch the site layout by hand, let the agent assemble the typical floors, then redraw the ground floor yourself.

| Freedom | How the application provides it |
| --- | --- |
| **Start anywhere** | A blank canvas, a traced drawing, a massing block or a typical flat. Stages you have not done are filled with assumptions that are marked as assumptions: no site yet means an open site, no charter yet means areas are read from what you drew. |
| **Skip and return** | Any stage can stay empty. Its status reads "not done", never "error". Come back to it when it matters. |
| **Go back at any time** | Change the site, the brief or a plan after the 3D model exists. What depends on the change regenerates. |
| **Hand edits are kept** | An element you edited by hand is pinned. Regeneration and agents leave it alone, and flag it if it no longer fits. Nothing you drew is discarded without your say. |
| **Rules advise** | A failing rule is a halo on the element with the clause behind it. It is never a refusal to draw. A rule can be overridden with a note, and the note is kept. |
| **Sketch before commit** | Bubbles, boxes, strokes and notes are sketch objects. They carry names and areas but no building rules until you promote them. See Concept canvas. |
| **Any shape** | Plots, zones and rooms take any polygon, with arcs. Walls can curve. Anything the library lacks can be a free-form mass with a material and a measured volume. |
| **Break from a template** | A floor assembled from templates, or any generated result, can be detached and edited freely. Any instance of a typical unit can be made unique in one step. |
| **One thing is controlled** | The approved stamp on an official issue, and only when you set a gate to Required. See Gates that never block. |

> **Where the geometry does stop.** The kernel handles straight and arc geometry, extrusions, sweeps and revolves. Double-curved surfaces such as shells and free-form facades come in as reference geometry or as faceted masses, not as parametric elements. That limit is about geometry, not about the order of work.

## 2.2 Design pipeline

Eleven stages in six design phases. The first six stages are 2D. Arrows show how information flows, not an order you must follow. Select any stage to open its sub-steps.

> **Diagram.** Design pipeline: eleven stages in six design phases with three gates beside the path. Tinted bands are design phases. Diamonds are gates: checkpoints that record approval while work carries on. A change in any stage regenerates the stages after it.

## 2.3 Stages and sub-steps

Each stage is a node with inputs, sub-steps, outputs and checks. The AI and the designer share every stage: either can do any sub-step.

### Stage 1 of 11: Project charter

Design phase D1 · Brief and feasibility · Built in phase B1 · Level of development: none · 9 sub-steps · AI autonomy at launch: high

Turn a conversation and a pile of documents into a structured brief that every later stage can check itself against.

**Sub-steps**

- **1.1 Start**: Project name, client, project-type pack, units and currency.
- **1.2 Place**: A first pin on the map, handed to stage S2.
- **1.3 Programme**: Every space with its count and area, grouped by department or unit type.
- **1.4 Relationships**: Which spaces must be adjacent, which must be apart, what is public, private or service.
- **1.5 Targets**: Budget, FAR to be used, parking ratio, number of floors, green rating.
- **1.6 Preferences**: Orientation preferences such as Vastu, style, materials, phasing, future expansion.
- **1.7 Team**: Consultants, reviewers, who approves what, and the mode of each gate.
- **1.8 Assumptions**: A list of everything assumed, each one open for correction.
- **1.9 Charter sheet**: A one-page summary to confirm with the client.

- **Takes in:** Conversation or voice, uploaded briefs and spreadsheets, a template from a past project.
- **Passes on:** Charter, space programme, adjacency matrix, gate settings.
- **The AI does:** Extracts the programme from documents, proposes areas from space standards, asks about what is missing, drafts the charter sheet.
- **You do:** Correct areas and priorities, settle the targets, confirm assumptions.
- **Checks that run:** Programme total against a first cost range. Space sizes against standards. Missing mandatory spaces for the project type.

### Stage 2 of 11: Site and location

Design phase D1 · Brief and feasibility · Built in phase B1 · Level of development: none · 10 sub-steps · AI autonomy at launch: high, boundary stays human

Fix the project to a real place, bring in its surroundings, find out what the rules allow there, and work out exactly what may be built.

**Sub-steps**

- **2.1 Locate**: Search an address, type coordinates or drop a pin. Country, state and authority are set.
- **2.2 Context layers**: Choose how much of the surroundings to bring in: terrain, roads, buildings, water, trees and imagery, each with its source and licence.
- **2.3 Boundary**: Trace it on the map, type sides and angles or bearings and distances, sketch it to scale, or import a survey drawing as DXF.
- **2.4 Edges**: Road width, frontage type, access points and neighbours for each side.
- **2.5 Levels**: Contours and spot levels, and pads with cut and fill.
- **2.6 Rule sheet**: The AI researches the bye-laws for the location and fills a rule sheet: land use, setbacks per edge, FAR, ground coverage, height and parking, each with its clause and source.
- **2.7 Confirm**: Check the rule sheet against the bye-law and confirm or correct each value. A verified sheet needs no research.
- **2.8 Climate**: Sun path, prevailing wind, rainfall and orientation.
- **2.9 Existing features**: Trees, structures, utilities and easements to keep or remove.
- **2.10 Site report**: Buildable envelope in plan and volume, permissible built-up area, a constraints plan.

- **Takes in:** Location, survey or title information, charter targets.
- **Passes on:** Site and context model, confirmed rule sheet, buildable envelope, permissible area, site analysis sheet.
- **The AI does:** Fetches the context data, suggests a boundary from a trace, researches the rules with their sources, computes the envelope and explains every rule it applied.
- **You do:** Verify the boundary against the title or survey, confirm road widths and the rule sheet, override any rule with a reason.
- **Checks that run:** Boundary closes and its area matches the deed. Every rule value has a source and a status. Unconfirmed and approximate data is flagged on every output.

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

### Stage 4 of 11: Layout options

Design phase D2 · Concept · Built in phase B1 · Level of development: LOD 100 · 9 sub-steps · AI autonomy at launch: medium to high for supported forms

Turn the diagrams into real building blocks on the site, in several versions, and choose one on evidence.

**Sub-steps**

- **4.1 Zones**: Divide a large site into zones by use or phase.
- **4.2 Block forms**: Slab, tower, courtyard, cluster or podium and tower, from the project-type pack.
- **4.3 Placement**: Drag blocks with live dimensions, or generate arrangements inside the envelope.
- **4.4 Roads and parking**: Internal roads, surface, stilt or basement parking, drop-offs.
- **4.5 Open space**: Greens, courts, play areas and amenities.
- **4.6 Analysis**: FAR achieved, coverage, yield, parking count, open space, sun hours, shadows, views, cut and fill.
- **4.7 Compare**: Options side by side on the same measures.
- **4.8 Combine**: Take the towers from one option and the parking from another.
- **4.9 Choose**: Select an option and record the reasons.

- **Takes in:** Envelope, studies, programme, context model.
- **Passes on:** Chosen site layout with blocks, their floors and uses, a first area statement, a massing model.
- **The AI does:** Generates options, runs the analyses, explains the trade-offs between options.
- **You do:** Move and reshape blocks, set weights for the comparison, choose.
- **Checks that run:** Setbacks, distance between blocks, height, FAR, coverage, parking and open space norms, fire access.

### Stage 5 of 11: Floor plans (2D)

Design phase D3 · Schematic design · Built in phase B2 · Level of development: 2D with data · 10 sub-steps · AI autonomy at launch: medium with templates, low free-form

Design each floor in plan. Every line drawn is already a building element with a type and properties.

**Sub-steps**

- **5.1 Level table**: Names, elevations, floor-to-floor heights and uses.
- **5.2 Grid**: The structural and planning grid for the block.
- **5.3 Cores**: Lifts, stairs, lobbies and shafts, sized from occupancy and rules.
- **5.4 Space layout**: Floors assembled from unit, core and corridor templates, or rooms subdivided from the bubble diagram.
- **5.5 Walls and openings**: Walls with types, doors and windows placed in plan.
- **5.6 Typical unit and floor**: Define once, place and stack many times.
- **5.7 Circulation and escape**: Corridor widths, travel distances, accessible routes.
- **5.8 Furniture test**: Furniture and fixtures laid out to prove the rooms work.
- **5.9 Wet areas and shafts**: Kitchens, toilets and shafts aligned from floor to floor.
- **5.10 Area tabulation**: Carpet, built-up and super built-up areas by unit and by floor.

- **Takes in:** Chosen block, programme, studies, rule packs.
- **Passes on:** A plan model for every level, with rooms, walls, openings, cores and areas.
- **The AI does:** Assembles floors from unit, core and corridor templates, sizes cores, proposes unit layouts, fixes rule failures on request.
- **You do:** Draft and edit directly in plan, accept or adjust proposals, set the typical floors.
- **Checks that run:** Room sizes and heights, door widths, escape distances, light and ventilation, accessibility, vertical alignment.

### Stage 6 of 11: 2D drawing set

Design phase D3 · Schematic design · Built in phase B2 · Level of development: drawings · 8 sub-steps · AI autonomy at launch: high, with manual tidy-up

Produce drawings a consultant or authority would accept, straight from the plan model.

**Sub-steps**

- **6.1 Sheet list**: Site plan, floor plans, terrace plan, parking plan and area statement, from a template.
- **6.2 Graphic standards**: Line weights, hatches by material, text styles and layer names.
- **6.3 Dimensions**: Grid, overall and opening dimensions placed automatically.
- **6.4 Tags and schedules**: Room, door and window tags with their schedules.
- **6.5 Sheet furniture**: Title block, north point, scale bar, key plan, revision table.
- **6.6 Submission set**: The sheets and formats a particular authority asks for.
- **6.7 Export**: DXF and PDF, with layers intact.
- **6.8 Issue**: Send the set to Gate 1 for concept approval.

- **Takes in:** Plan model, drawing standards template.
- **Passes on:** Concept drawing set in DXF and PDF, area statement, compliance report.
- **The AI does:** Composes the sheets, places dimensions and tags, lists anything unresolved.
- **You do:** Adjust annotation, add notes, choose what to issue.
- **Checks that run:** Every room tagged, dimensions closing, scale legible, sheet index complete, layer standards met.

### Stage 7 of 11: 3D generation

Design phase D4 · Design development · Built in phase B3 · Level of development: LOD 200 · 10 sub-steps · AI autonomy at launch: high

Stand the whole building up from its plans in one step, and get the first quantities.

**Sub-steps**

- **7.1 Heights**: Wall and storey heights taken from the level table.
- **7.2 Walls**: Plan walls raised with their types.
- **7.3 Slabs**: Floors made from room and floor outlines, with core openings cut.
- **7.4 Cores and runs**: Cores, columns and risers stacked through the levels.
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

Design phase D4 · Design development · Built in phase B3 · Level of development: LOD 300 · 10 sub-steps · AI autonomy at launch: medium to high

Give every element its real construction and finish, so the model can be drawn, measured and rendered properly.

**Sub-steps**

- **8.1 Element types**: Assign wall, slab, column and opening types from the library.
- **8.2 Compositions**: Review or edit the components of each type.
- **8.3 Room finishes**: Floor, skirting, dado, wall and ceiling finishes by room.
- **8.4 Surfaces**: Define special surfaces such as feature walls and tiled areas.
- **8.5 Facade**: Cladding, shading, balconies, railings and screens.
- **8.6 Doors and windows**: Frames, shutters, glazing and hardware sets.
- **8.7 Wet areas**: Waterproofing, sunken slabs and falls.
- **8.8 Sections and elevations**: Generated from the model, with wall sections.
- **8.9 Materials**: Appearance of every material for the viewport and renders.
- **8.10 Quantities and renders**: LOD 300 quantities, a cost check and the first proper images.

- **Takes in:** LOD 200 model, element library, material library.
- **Passes on:** Architectural model at LOD 300, finish schedules, sections, elevations, quantities, renders.
- **The AI does:** Suggests types to meet a budget or a performance target, composes custom types, sets up views.
- **You do:** Choose and edit types, paint surfaces, direct the look.
- **Checks that run:** Every element has a complete composition. Finishes cover every room. Quantities reconcile with LOD 200.

### Stage 9 of 11: Discipline layers

Design phase D5 · Technical coordination · Built in phase B4 · Level of development: LOD 350 · 8 sub-steps · AI autonomy at launch: structure medium, services low

Add structure and building services in their own layers and coordinate them with the architecture.

**Sub-steps**

- **9.1 Structure**: System choice, grid, first-pass member sizes, foundations, reinforcement data.
- **9.2 HVAC**: First-pass loads, system choice, equipment, risers, duct and pipe routes.
- **9.3 Electrical**: Load estimate, substation and panels, risers, trays, lighting and power layouts.
- **9.4 Plumbing**: Demand, tanks and pumps, shafts, supply and drainage routes, rainwater.
- **9.5 Fire**: Hydrants and sprinklers, detection, escape and refuge.
- **9.6 Coordination**: Clash detection, clearances and ceiling void zoning.
- **9.7 Openings and sleeves**: Holes through structure for services, agreed between layers.
- **9.8 Discipline quantities**: Steel, ducts, pipes, cables and fixtures measured.

- **Takes in:** Approved or provisional architectural model, engineers' criteria.
- **Passes on:** Coordinated discipline models, clash report, discipline quantities.
- **The AI does:** Proposes grids, rule-of-thumb sizes, and riser and shaft positions as starting points, and groups clashes. Automatic routing of services comes after the first six phases.
- **You do:** Engineers edit and own their layers. The architect resolves conflicts.
- **Checks that run:** Clashes, clearances, structure under every load path, services reaching every room that needs them.

### Stage 10 of 11: Consultant review

Design phase D5 · Technical coordination · Built in phase B4 · Level of development: LOD 350 · 7 sub-steps · AI autonomy at launch: assistant only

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

- **11.1 Drawing packages**: Statutory, tender and good-for-construction sets.
- **11.2 Schedules**: Doors, windows, finishes, rooms and reinforcement.
- **11.3 Bill of quantities**: Measured to the chosen standard, by trade, level or phase.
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

> D7 is in the plan so the model is designed to carry through construction. It is not part of the six web phases. The equivalents in the last column are approximate and given from general professional knowledge of the RIBA Plan of Work, the AIA phases and the Council of Architecture stages.

## 2.5 Gates that never block

A gate records a decision. It does not stand in the path. You can keep designing past any gate, and the application keeps track of what is approved and what is still provisional.

> **Diagram.** Work continues past a gate and is marked provisional until approved.

| Behaviour | How it works |
| --- | --- |
| **Three modes per gate** | Off, Advisory or Required to issue. Advisory is the default. A solo designer can switch gates off entirely. |
| **Work is never locked out** | Every stage is always open. Work done ahead of an approval is marked provisional, in the model and on every sheet. |
| **Only issuing is controlled** | In Required mode the one thing a pending gate holds back is the approved stamp on an official issue. Draft exports are always available, clearly marked as drafts. |
| **Checks run all the time** | Rule checks run continuously, not at the gate. The gate shows their current state as a checklist, so there are no surprises on the day. |
| **Partial approval** | Approve one block, one level or one layer, and leave the rest open. Approve with noted exceptions. |
| **Changes after approval** | The affected stages regenerate. Approvals they invalidate show as needing a re-check, with a visual comparison of what changed. |
| **One-click sign-off** | When you are the client, the architect and the reviewer, approval is a single action with a note. |

