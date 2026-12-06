---
id: PLAN-07
title: "Disciplines and review"
type: plan
section: 7
status: approved
owner: Prakash
updated: 2026-12-06
summary: "The three-deep layer tree for every discipline, layer behaviour and review states"
read_when: "Building layers (B2), discipline tools or the review workflow (B4)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 07"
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
| **Look by layer** | Colour, line weight and line type can be set per layer for drawings and for coordination views. |
| **Owner and review** | Each discipline has an owner. Review states apply to a discipline or to a single sublayer. |
| **Your own layers** | Add one with the plus button or by asking the agent. Custom layers are saved in the office template and arrive in every new project. |
| **Export names** | On export to DXF each layer maps to a name under the standard you choose. AutoCAD's building toolsets ship with two, one based on the AIA convention and one on BS 1192. Under the first, a standard duct goes on M-Duct-Std. |
| **Quantities by layer** | Any bill of quantities can be grouped or filtered by layer, so a consultant sees only their own trade. |

## 7.3 Review states

1. **Draft**: The owner or an agent is working. ISO 19650: work in progress.
2. **In review**: Shared with the other disciplines for comment. ISO 19650: shared.
3. **Changes requested**: A reviewer names the elements to change. Work continues meanwhile.
4. **Approved**: Signed off. ISO 19650: published.
5. **Superseded**: Replaced by a later revision and kept. ISO 19650: archived.

- Only the owner edits a layer. Everyone else comments and marks up, pinned to elements.
- An approved layer stays editable through a change request. Accepting one creates a new revision, and the old one is kept.
- A change in one layer flags what it touches in the others. Moving a column marks the walls, ducts and pipes that need a look.
- Review never freezes the project. Other layers, and other parts of the same layer, stay open while a review runs.

