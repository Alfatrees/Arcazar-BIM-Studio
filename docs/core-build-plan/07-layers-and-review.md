---
id: PLAN-07
title: "Disciplines and review"
type: plan
section: 7
status: approved
owner: Prakash
updated: 2027-01-02
summary: "The three-deep layer tree for every discipline, layer behaviour, lenses, review states, collaboration by phase, roles and the clash workflow"
read_when: "Building layers (B2), discipline tools, the review and clash workflow (B3, B4), or office accounts, share links and comments (B5.10 to B5.12)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 07; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179) and 2027-01-02 (D-213 to D-219)"
editable_by_agent: false
---
# 07 Disciplines and review

Each discipline works in its own layer. Layers run three deep, and at any depth one can be shown, hidden, locked, reviewed and revised on its own.

## 7.1 The layer tree

Layers run three deep: discipline, sublayer and sub-sublayer. Mechanical, electrical, plumbing and fire sit together under Services. Pick a discipline to see its sublayers and what each contains.

### Architecture

Architecture. Owner: architect. 9 sublayers, 37 sub-sublayers.

| Sublayer | Sub-sublayers |
| --- | --- |
| **Walls** | `External walls` `Internal walls` `Partitions` `Parapets` `Wall finishes` |
| **Openings** | `Doors` `Windows` `Ventilators` `Lintels and sills` `Grilles and jali` |
| **Floors** | `Floor finishes` `Screeds and waterproofing` `Skirting` `Thresholds` |
| **Ceilings** | `False ceilings` `Ceiling finishes` `Coves and bulkheads` |
| **Roofs** | `Roof covering` `Insulation and waterproofing` `Skylights` `Rainwater outlets` |
| **Stairs and circulation** | `Stairs` `Ramps` `Railings` `Lifts and escalators` |
| **Facade** | `Curtain panels` `Mullions` `Cladding` `Shading devices` |
| **Furniture and fittings** | `Casework` `Furniture` `Sanitary accessories` `Signage` `Specialty equipment` |
| **Rooms and areas** | `Room boundaries` `Area schemes` `Occupancy` |

### Structure

Structure. Owner: structural engineer. 9 sublayers, 34 sub-sublayers.

| Sublayer | Sub-sublayers |
| --- | --- |
| **Grid and levels** | `Grid lines` `Level datums` |
| **Foundations** | `Footings` `Rafts` `Piles and pile caps` `Plinth beams` `Retaining walls` |
| **Columns** | `Concrete columns` `Steel columns` `Composite columns` |
| **Beams and framing** | `Primary beams` `Secondary beams` `Lintel bands` `Trusses` `Bracing` |
| **Slabs and decks** | `Slabs` `Drops and capitals` `Slab openings` `Metal deck` |
| **Walls and cores** | `Shear walls` `Core walls` `Load-bearing masonry` |
| **Reinforcement** | `Main bars` `Stirrups and ties` `Mesh` `Tendons` |
| **Connections** | `Steel connections` `Base plates` `Stiffeners` `Expansion joints` |
| **Analytical model** | `Nodes` `Members` `Loads` `Supports` |

### Services: Mechanical

Services: Mechanical. Owner: mechanical engineer. 7 sublayers, 27 sub-sublayers.

| Sublayer | Sub-sublayers |
| --- | --- |
| **Equipment** | `Chillers and heat pumps` `Air handling and fan coil units` `Split and VRF units` `Cooling towers` `Fans` `Pumps` |
| **Supply air** | `Ducts` `Duct fittings` `Duct accessories` `Air terminals` `Insulation` |
| **Return air** | `Ducts` `Duct fittings` `Grilles` |
| **Exhaust and ventilation** | `Toilet exhaust` `Kitchen exhaust` `Car park ventilation` `Smoke extract` `Fresh air` |
| **Chilled and hot water** | `Supply pipes` `Return pipes` `Valves and accessories` `Insulation` |
| **Refrigerant and condensate** | `Refrigerant pipes` `Condensate drains` |
| **Controls** | `Thermostats and sensors` `Control devices` |

### Services: Electrical

Services: Electrical. Owner: electrical engineer. 9 sublayers, 35 sub-sublayers.

| Sublayer | Sub-sublayers |
| --- | --- |
| **Power distribution** | `Transformers and substation` `Generators` `Main panels` `Distribution boards` `Bus ducts` `UPS` |
| **Containment** | `Cable trays` `Cable tray fittings` `Conduits` `Conduit fittings` `Trunking` |
| **Wiring and circuits** | `Power circuits` `Lighting circuits` `Sub-main cables` `Switch wiring` |
| **Lighting** | `Lighting fixtures` `Emergency and exit lights` `External lighting` `Switches and sensors` |
| **Power outlets** | `Socket outlets` `Equipment connections` `Electrical fixtures` |
| **Data and communication** | `Data devices` `Telephone` `Communication devices` `Audio visual devices` |
| **Security and call systems** | `Security devices` `Access control` `Nurse call devices` `Public address` |
| **Earthing and lightning protection** | `Earth pits` `Earthing conductors` `Lightning conductors` |
| **Solar** | `Photovoltaic modules` `Inverters` |

### Services: Plumbing

Services: Plumbing. Owner: plumbing engineer. 7 sublayers, 26 sub-sublayers.

| Sublayer | Sub-sublayers |
| --- | --- |
| **Water supply** | `Domestic cold water` `Domestic hot water` `Recirculation` `Recycled water` `Valves and meters` |
| **Soil, waste and vent** | `Soil pipes` `Waste pipes` `Vent pipes` `Floor traps and cleanouts` |
| **Rainwater** | `Rainwater pipes` `Gutters and outlets` `Rainwater harvesting` |
| **Fixtures** | `Water closets and urinals` `Basins and sinks` `Showers and taps` `Kitchen fixtures` |
| **Tanks and equipment** | `Underground tanks` `Overhead tanks` `Pumps` `Water heaters` `Treatment plants` |
| **External drainage** | `Manholes and chambers` `Sewer lines` `Septic tank and soak pit` |
| **Gas** | `Gas piping` `Meters and regulators` |

### Services: Fire

Services: Fire. Owner: fire consultant. 5 sublayers, 21 sub-sublayers.

| Sublayer | Sub-sublayers |
| --- | --- |
| **Wet systems** | `Hydrants and hose reels` `Wet risers` `Sprinkler pipes` `Sprinklers` `Fire pumps and tanks` |
| **Dry and special systems** | `Dry risers` `Pre-action systems` `Gas suppression` `Extinguishers` |
| **Detection and alarm** | `Detectors` `Manual call points` `Sounders` `Fire alarm panels` |
| **Passive protection** | `Compartments` `Fire doors` `Fire stopping` `Rated shafts` |
| **Escape** | `Escape routes` `Refuge areas` `Exit signs` `Fire tender access` |

### Site and landscape

Site and landscape. Owner: architect or landscape architect. 6 sublayers, 26 sub-sublayers.

| Sublayer | Sub-sublayers |
| --- | --- |
| **Boundary and survey** | `Plot boundary` `Setback lines` `Survey points` `Contours` |
| **Roads and parking** | `Carriageways` `Parking bays` `Kerbs` `Footpaths` `Road markings` |
| **Hard landscape** | `Paving` `Compound wall and gates` `Steps and ramps` `Site furniture` |
| **Soft landscape** | `Trees` `Shrubs` `Lawns` `Water bodies` |
| **External services** | `Storm drains` `Sewers` `Water mains` `Electrical trenches` `Street lighting` |
| **Earthworks** | `Pads` `Cut` `Fill` `Retaining structures` |

### Context

Context. Owner: architect. 5 sublayers, 12 sub-sublayers.

| Sublayer | Sub-sublayers |
| --- | --- |
| **Terrain** | `Ground surface` `Contours` |
| **Neighbouring buildings** | `Massing` `Confirmed heights` `Estimated heights` |
| **Roads** | `Road edges` `Road widths` `Planned roads` |
| **Natural features** | `Trees` `Water` |
| **Imagery** | `Satellite image` `Map backdrop` |

### Annotation and sketches

Annotation and sketches. Owner: whoever owns the view. 6 sublayers, 19 sub-sublayers.

| Sublayer | Sub-sublayers |
| --- | --- |
| **Dimensions** | `Linear` `Levels and spot heights` `Areas` |
| **Tags and text** | `Room tags` `Door and window tags` `Notes` |
| **Reference marks** | `Grids` `Section marks` `Elevation marks` `Key plan` |
| **Mark-ups and issues** | `Review mark-ups` `Clashes` `Change requests` |
| **Underlays** | `Imported drawings` `Images` `Reference models` |
| **Sketch objects** | `Bubbles and boxes` `Routes and arrows` `Freehand strokes` |

*This is the set the application ships with: nine disciplines, 63 sublayers and 237 sub-sublayers. Names follow the element categories and system classifications of Autodesk Revit where one exists, with additions for Indian practice such as jali, plinth beams, lintel bands and overhead tanks. Every name can be changed, and layers can be added or removed at any depth.*

## 7.2 How layers behave

| Behaviour | How it works |
| --- | --- |
| **Every element has a home** | An element's type decides its layer. A sprinkler lands on Fire, Wet systems, Sprinklers without anyone choosing. |
| **Show, hide, lock, ghost** | At any depth. Hide all of Structure, or only reinforcement. Lock containment while routing ducts. |
| **One active, any number visible** | Work goes on one layer at a time. What is visible is separate: solo, a saved set, or all. See Levels and layers on screen. |
| **Lenses** | A lens is a saved view template on top of the layer tree: which layers show, how they look, and which checks are drawn. Lenses never replace the tree; any number can be made. |
| **Look by layer** | Colour, line weight and line type can be set per layer for drawings and for coordination views. |
| **Owner and review** | Each discipline has an owner. Review states apply to a discipline or to a single sublayer. |
| **Your own layers** | Add one with the plus button or by asking the agent. Custom layers are saved in the office template and arrive in every new project. |
| **Export names** | On export to DXF each layer maps to a name under the standard you choose. AutoCAD's building toolsets ship with two, one based on the AIA convention and one on BS 1192. Under the first, a standard duct goes on M-Duct-Std. Hidden layers are left out of exports. |
| **Quantities by layer** | Any bill of quantities can be grouped or filtered by layer, so a consultant sees only their own trade. |

## 7.3 Review states

1. **Draft**: The owner or an agent is working. ISO 19650: work in progress.
2. **In review**: Shared with the other disciplines for comment. ISO 19650: shared.
3. **Changes requested**: A reviewer names the elements to change. Work continues meanwhile.
4. **Approved**: Signed off. ISO 19650: published.
5. **Superseded**: Replaced by a later revision and kept. ISO 19650: archived.

- Only the owner edits a layer. Everyone else comments and marks up, pinned to elements. Until office accounts arrive (B5.10, D-110) the account holder works every layer; a discipline's owner is a named person on the project, and consultants' content comes in as references (7.6).
- An approved layer stays editable through a change request. Accepting one creates a new revision, and the old one is kept.
- A change in one layer flags what it touches in the others. Moving a column marks the walls, ducts and pipes that need a look.
- Review never freezes the project. Other layers, and other parts of the same layer, stay open while a review runs.

## 7.4 Working together, by phase

Everything before the last group of B5 is one person per account (D-006). Office accounts, share links, comments by others and every feature for several collaborators come at the very end of B5, and need the hosted service (B1.20, optional, D-213), after the whole pipeline has worked with one account, tested hands-on on this computer over an extended period (D-110). Every record already carries its account and project, so adding offices later needs no rebuild. The detail is in `docs/core-build-plan/15-architecture.md` section 15.

| Need | How | Arrives |
| --- | --- | --- |
| Working apart | Branches and options. Options are never merged; the person chooses one | Agents' options in B0.7 (D-166); a person's own options in B1.7 |
| Notes on elements | The account holder's own notes, anchored to elements, views or sheets so they survive edits. Note text is held outside the history, so it can be erased | B1 |
| Issues | Status, due date, element links and a viewpoint. Clashes and rule failures can create issues. BCF import and export to exchange issues with consultants as files | B3 (list), B4 (full workflow) |
| Office accounts and roles | Several people in one office, each with a role | **B5.10 Office accounts and roles** |
| Share links | Server-rendered pages with no model copy, for outside reviewers | **B5.11 Share links** |
| Comments and review by others | Other people comment and mark up, a reviewer opens an issued revision read-only, and the architect answers each mark-up; presence of others on screen | **B5.12 Comments and review by others** |

A text-editing library for two people typing in the same text at once is not brought in until a feature needs it.

## 7.5 Roles and who may decide

Each kind of decision declares the role it needs. The role, and the record that granted it, are written into the signed approval, and a signature from the wrong role is refused. Signing arrives in B1.11 (D-179); until then only a person's own sign-in can keep an option.

| Decision | Role needed |
| --- | --- |
| Keep an agent's proposal, the option choice included | Editor (the person who started the run, or one with the project's permission) |
| Confirm the boundary, the brief, a rule value | Owner or Editor; a statutory rule value may be confirmed or replaced at any time (D-215) |
| Accept a pre-size, or a consultant's structural model as the basis; keep a sleeve or opening through a structural member | Structural engineer |
| Issue a sanction set | Licensed technical person, within the class limits of the UP bye-laws (§14.2) |
| Issue any other set | A member with the export permission |
| Check a BBS draft | A named engineer of the party that will use it |

Before B5.10 the one account holder is every role. Where a decision needs an engineer or a licensed person, the account holder records that person's name, registration and written acceptance as an attachment to the approval, worded "recorded by the account holder on behalf of"; it is never a signature in that role, and the refusal of a wrong-role signature applies from B5.10 (D-114 item 4). From B5.10 the roles are held by separate people: Owner, Editor and Viewer with an export permission; the Structural engineer and Licensed technical person as registrations on a member; then the full table (Owner, Project lead, Designer, Consultant, Reviewer, Viewer). Every approval shows "signed in as" with the person's name.

## 7.6 Clashes with consultants' models

Consultant information is imported, not re-designed. A consultant's model is a read-only reference in Arcazar, so the clash workflow is built around who owns each side.

| Case | What Arcazar can do | Phase |
| --- | --- | --- |
| **Imported** discipline (a consultant's model) | Find, group, assign, report, re-import, verify. The consultant fixes it in their own tool | Clash list in B3; full workflow in B4 |
| **Authored** discipline (architecture now; services when authored in B5) | The same, plus "propose fix" and, for authored services only, automatic reroute | Architecture in B4; services in B5 |

1. **Detect** between any two accepted disciplines (architecture against an accepted structural model is a valid run), with clearance, gradient and clear-height checks.
2. **Identify.** Each clash has a stable identity and a permanent short marker that is never reused. A clash found again after a re-import is the same clash.
3. **Show the owners** of each side, and **assign** an issue with a viewpoint to the side that should move.
4. **Report** as BCF and PDF; the consultant opens the BCF in their own tool.
5. **Fix** in the owner's tool, or, where Arcazar owns the element, by the architect or a proposed fix.
6. **Re-import** the consultant's new version; a person accepts it as the basis (a Confirm).
7. **Verify.** A clash closes only when the re-check shows it gone.
8. **Derive** penetrations and sleeves once, at the end (LOD 350).

Consultants who send sheets, not models, cannot be clash-checked: their sheets enter the drawing register, and coordination is by review and issues.

## 7.7 The inbox and what a phone may do

- **Inbox.** Decision cards, approvals waiting, issues and "results changed" notices. Approval cards expire after 7 days. Email and phone notices carry ids and links only, with no model content.
- **Daily digest.** Once changes can be applied without asking (B2 at the earliest), each one is listed in a daily digest with one-click undo, showing what depends on it.
- **A phone** may pause, stop, answer a question, and choose between option cards for decisions that are not statutory. It never keeps a proposal with statutory changes, never confirms a rule value, and never issues.
