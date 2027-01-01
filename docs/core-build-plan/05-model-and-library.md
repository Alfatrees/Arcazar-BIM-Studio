---
id: PLAN-05
title: "Model and element library"
type: plan
section: 5
status: approved
owner: Prakash
updated: 2027-01-02
summary: "The project model hierarchy, the design graph, compositions, level of development and information completeness, units, the shared component library, and project data with the pinned template library (D-117)"
read_when: "Building the project model (B0.3, B0.14), project data and pins (B0.13, B0.14), the design graph, compositions and quantities (B2) or the shared library (B3)"
source: "Arcazar BIM Studio - Core Development Plan.html, section 05; revised 2026-12-12 to the adopted plan (D-103); amended 2026-12-23 (D-179)"
editable_by_agent: false
---
# 05 Model and element library

One nested model holds the whole project, from the map location down to a single reinforcing bar. Its elements come from a library of compositions covering Indian and Western construction, which every user can add to.

## 5.1 Project model

Every level of the model has properties, and every property can be read back out.

> **Diagram.** A site spreads into zones and blocks; each block stacks levels around cores.

### What each level contains

| Level | What it is | Key properties | Repeats as |
| --- | --- | --- | --- |
| **Project** | The charter and its rules | Project type, client, units, rule sheet, targets, gate modes; pins of the catalogue, rule sheets and packs and rate book it uses | Template |
| **Location** | Where it is | Coordinates, address, the authority, proposed from the pin and confirmed by a person (D-162), and its regulatory family, climate data, the rule sheet, context layers and their sources | None |
| **Site** | The land | Boundary, edges each with a role, an abutting road (existing and master-plan widths) and a corner flag, plot facts (allotment, layout approval), seismic zone, levels and pads, north, datum, existing features, buildable envelope | None |
| **Zone** | A part of the site with one use or phase | Boundary, use, phase, target areas | None |
| **Block** | One building | Footprint, typology, levels, grid, cores, structural system | Block type, placed many times |
| **Level** | One storey | Elevation, floor-to-floor height, use | Floor type over a range of levels |
| **Space** | A room or area | Boundary, use, area type, the programme row it fulfils, required and actual area, occupancy, finish set, environmental needs | Unit type, such as a typical flat |
| **Element** | Wall, slab, column, door, duct and so on | Permanent typed id, type, host, position rules, dimensions, discipline layer, classification code, status (existing, proposed or demolished), who gave each value | Element type |
| **Component** | A layer or part inside an element | Role, material, size rule, quantity formula, unit, rate link | Defined in the type |
| **Material** | What it is made of | Grade, density, appearance for rendering, unit rate, embodied carbon | Library item |

Repetition works at three scales: unit, floor and block. Edit a typical flat and every instance on every floor of every tower updates.

### Objects that cut across the hierarchy

- **Grid**: The structural and planning grid of a block.
- **Core**: Lifts, stairs, shafts and risers, defined once with a range of levels. Every slab gets its opening automatically.
- **Vertical run**: Columns, shear walls and service risers that continue through levels, with a size schedule by level.
- **System**: A mechanical, electrical or plumbing network spanning levels and blocks.
- **Option**: An alternative at any level, from a whole site layout to one wall type.
- **Layer**: The discipline and sublayer an object belongs to.
- **View and sheet**: A plan, section, elevation, 3D view, schedule or render, and the sheet it sits on.
- **Issue**: A comment, mark-up, clash or change request pinned to elements.
- **Sketch object**: A bubble, box, free shape, stroke or note that is not yet a building element. It carries a name, a use and an area, and can be promoted to a zone, a block or a room.

### Getting information out: six routes

| Route | What you get |
| --- | --- |
| **Ask** | A question in chat or by voice: "total area of 230 brick wall on level 3", "which rooms have no window". The answer highlights the elements it counted. |
| **Schedules** | Live tables of any element kind and any properties: doors, windows, finishes, rooms, reinforcement. |
| **Quantities and cost** | Bill of quantities by trade, level, block or phase, linked back to elements. |
| **Files** | IFC for other BIM tools, DXF and PDF for drawings, spreadsheets for tables, glTF and USD for rendering. |
| **Tool interface** | The same commands the agents use, available to outside assistants and scripts in Python. The connection for outside assistants was built in B0.7; it is reached from this computer only, unless hosting is ordered (D-148, D-170). |
| **History** | Every change with its author, person or agent, the time and the reason. |

## 5.2 Element library

Twelve categories of building element, each with the families used in Indian and Western practice. Pick a category to see its families, what each is made of and how it is measured.

### Walls 28

Walls differ most between regions: load-bearing and infill masonry dominate Indian work, framed and cavity construction dominate Western work. 28 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Masonry** |  |  |  |
| **Burnt clay brick, one-brick and half-brick** | `India` | Bricks, cement mortar joints, plaster each face, putty and paint or tile dado, damp-proof course, lintels | Masonry by volume, half-brick by area, plaster and paint by area, lintels by volume |
| **Fly ash brick** | `India` | As clay brick, with fly ash bricks | As clay brick |
| **AAC block** | `Both` | Aerated blocks, thin-bed adhesive, mesh at junctions with concrete, thin plaster or skim, bond beams | Blockwork by volume or area, adhesive by area, mesh by length, plaster by area |
| **Concrete block, solid or hollow** | `Both` | Blocks, mortar, grouted cores and vertical bars where reinforced, bond beams, finish | Blockwork by area, grout by volume, bars by weight |
| **Stone masonry: random rubble, coursed, ashlar** | `India` | Stone, mortar, through stones, pointing | Masonry by volume, pointing by area |
| **Rat-trap bond brick** | `India` | Bricks on edge with an internal cavity, mortar, plaster or exposed pointing | Masonry by area, bricks by number |
| **Cavity wall** | `Western` | Outer brick leaf, cavity, insulation, wall ties, inner block leaf, cavity trays, weep holes, plasterboard or plaster | Each leaf by area, insulation by area, ties by number, trays by length |
| **Compressed earth block, adobe, rammed earth** | `Both` | Earth units or rammed layers, stabiliser, plinth protection, render or sealant | Wall by volume, render by area |
| **Concrete** |  |  |  |
| **Cast-in-place RCC wall and shear wall** | `Both` | Concrete by grade, vertical and horizontal bars, formwork on both faces, cover blocks, finish | Concrete by volume, steel by weight, formwork by area |
| **Monolithic wall in aluminium formwork** | `India` | Thin RCC walls cast with slabs, mesh or bars, embedded conduits, putty applied directly | Concrete by volume, steel by weight, formwork by contact area |
| **Precast concrete panel** | `Both` | Panel, reinforcement, lifting inserts, connections, joint sealant, insulation in sandwich panels | Panels by number and area, joints by length |
| **Insulated concrete form wall** | `Western` | Foam forms left in place, concrete core, bars, board finish | Wall by area, concrete by volume |
| **Retaining wall** | `Both` | Stem, base, key, reinforcement, drainage layer, weep holes, waterproofing | Concrete by volume, steel by weight, drainage by area |
| **Framed and dry construction** |  |  |  |
| **Timber stud wall** | `Western` | Studs, plates, noggins, sheathing, membrane, insulation, plasterboard, external cladding | Framing by length, boards and insulation by area |
| **Light steel stud partition with gypsum board** | `Both` | Tracks, studs, one or two board layers each side, insulation, screws, joint tape and compound, paint | Tracks and studs by length, boards and insulation by area |
| **Structural insulated panel** | `Western` | Panels, splines, sealant, internal lining, cladding | Panels by area |
| **Cross-laminated timber wall** | `Western` | Timber panels, connectors, membrane, insulation, lining | Panels by area and volume, connectors by number |
| **Glazed and panel walls** |  |  |  |
| **Curtain wall, stick or unitised** | `Both` | Mullions, transoms, brackets, glazing units, spandrel panels, gaskets, sealant, fire stops | Wall by area, framing by length, units by number |
| **Structural glazing and glass partition** | `Both` | Glass, fittings, channels, silicone, doors | Glass by area, fittings by number |
| **Insulated metal sandwich panel** | `Both` | Panels, girts, flashings, fasteners, sealant | Panels by area, girts and flashings by length |
| **Jali or perforated screen wall** | `India` | Screen blocks or cut stone, frame, mortar or fixings | Screen by area |
| **Cladding on a backing wall** |  |  |  |
| **Stone cladding, wet or dry fixed** | `Both` | Stone, mortar bed or clamps and rails, joints | Cladding by area, fixings by number |
| **Brick veneer** | `Western` | Brick skin, ties, cavity, shelf angles, weep holes | Veneer by area, ties by number |
| **Aluminium composite and metal panels** | `Both` | Panels, sub-frame, brackets, sealant | Panels by area, sub-frame by length |
| **External insulation and render** | `Western` | Insulation boards, adhesive, mesh, base coat, finish coat | System by area |
| **Tile, terracotta and fibre cement cladding** | `Both` | Tiles or boards, rails or adhesive, trims | Cladding by area |
| **Site and special walls** |  |  |  |
| **Compound and boundary wall** | `India` | Foundation, masonry or precast panels, piers, coping, plaster, railing or fence | Wall by length and area |
| **Parapet** | `Both` | Masonry or concrete upstand, coping, waterproofing turn-up | Parapet by length |

### Columns 13

A column is its material, its section, and everything inside or around it. Reinforced concrete dominates Indian work, steel and timber are common in Western work. 13 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Reinforced concrete** |  |  |  |
| **Rectangular and square, tied** | `Both` | Concrete by grade, main bars, ties with closer spacing near joints, cover blocks, formwork, plaster and paint | Concrete by volume, steel by weight from bar schedule, formwork by area |
| **Circular, with ties or spiral** | `Both` | Concrete, main bars, circular ties or spiral, circular formwork | As above |
| **Shaped: L, T and cross** | `India` | Concrete, bars, ties to each limb, formwork | As above |
| **Precast** | `Both` | Column unit, corbels, connection sleeves, grout | Units by number, grout by volume |
| **Stub column and pedestal** | `Both` | Concrete, bars, ties, formwork | As above |
| **Steel** |  |  |  |
| **Rolled I and H sections** | `Both` | Section, base plate, anchor bolts, grout, splices, fire protection, paint | Steel by weight from length and section, plates by weight, bolts by number, protection by area |
| **Hollow sections: square, rectangular, circular** | `Both` | Section, cap and base plates, anchor bolts, paint | As above |
| **Built-up, box, laced and battened** | `Both` | Plates or sections, welds, lacing or battens, base | Steel by weight, welds by length |
| **Composite** |  |  |  |
| **Concrete-filled steel tube** | `Both` | Steel tube, concrete fill, shear connectors, base | Steel by weight, concrete by volume |
| **Concrete-encased steel** | `Both` | Steel section, bars, ties, concrete, formwork | Steel by weight, concrete by volume, formwork by area |
| **Timber and masonry** |  |  |  |
| **Solid timber post and glulam** | `Western` | Timber, connectors, base shoe, treatment or finish | Timber by volume, connectors by number |
| **Brick and stone pier** | `India` | Masonry units, mortar, cap, plaster | Masonry by volume |
| **Carved stone column** | `India` | Base, shaft, capital, dowels | Stone by volume and number |

### Beams and lintels 13

Beams follow the frame material. The library separates them by how they are made, because that changes what is measured. 13 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Reinforced concrete** |  |  |  |
| **Rectangular beam** | `Both` | Concrete, top and bottom bars, stirrups, side bars in deep beams, cover blocks, formwork to sides and soffit | Concrete by volume, steel by weight, formwork by area |
| **T and L beam cast with slab** | `Both` | Web concrete below slab, bars, stirrups, formwork | Web measured as beam, flange as slab |
| **Inverted and concealed beam** | `India` | As rectangular, positioned above or within the slab | As rectangular beam |
| **Plinth beam and tie beam** | `India` | Concrete, bars, stirrups, formwork, damp-proof course over | As rectangular beam |
| **Lintel and lintel band** | `India` | Concrete, bars, bearing each side, formwork | Concrete by volume or lintel by length |
| **Post-tensioned beam** | `Both` | Concrete, tendons, ducts, anchorages, ordinary bars, grout | Concrete by volume, tendons by weight, anchorages by number |
| **Precast beam** | `Both` | Unit, bearing pads, connection, topping | Units by number |
| **Steel and composite** |  |  |  |
| **Rolled steel beam** | `Both` | Section, connections, fire protection, paint | Steel by weight, bolts by number |
| **Plate girder and castellated beam** | `Both` | Plates, stiffeners, welds | Steel by weight, welds by length |
| **Composite beam with metal deck** | `Both` | Steel beam, shear studs, deck, concrete topping, mesh | Steel by weight, studs by number, deck and topping by area |
| **Steel truss** | `Both` | Chords, web members, gussets, bolts or welds, bearings | Steel by weight |
| **Timber** |  |  |  |
| **Solid joist, glulam and LVL beam** | `Western` | Timber, hangers, connectors, treatment | Timber by length and volume, hangers by number |
| **Timber truss** | `Western` | Chords, webs, nail plates or bolts, bracing | Trusses by number, timber by volume |

### Slabs and floors 14

The structural slab, what sits on it and what hangs under it are separate components, so the floor finish can change without touching the structure. 14 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Cast-in-place concrete** |  |  |  |
| **One-way and two-way solid slab** | `Both` | Concrete, bottom and top bars, distribution bars, chairs, cover blocks, formwork and props | Concrete by volume, steel by weight, formwork by area |
| **Flat slab with drops, and flat plate** | `Both` | Slab, drop panels or column heads, bars, punching shear reinforcement, formwork | As above, drops measured with slab |
| **Ribbed and waffle slab** | `Both` | Ribs, topping, void formers or moulds, bars | Concrete by volume, moulds by number |
| **Post-tensioned flat slab** | `Both` | Concrete, tendons, anchorages, ordinary bars | Concrete by volume, tendons by weight |
| **Filler slab** | `India` | Concrete, bars, clay tile or pot fillers | Concrete by volume, fillers by number |
| **Sunken slab for wet areas** | `India` | Dropped slab, waterproofing, filling, screed | Slab by volume, waterproofing by area, filling by volume |
| **Precast and composite** |  |  |  |
| **Hollow-core plank** | `Both` | Planks, bearing strips, joint grout, structural topping | Planks by area, topping by area and volume |
| **Precast plank and joist with topping** | `India` | Joists, planks or blocks, topping, mesh | System by area |
| **Composite metal deck slab** | `Both` | Deck, shear studs, mesh, concrete, edge trims | Deck and concrete by area, studs by number |
| **Timber** |  |  |  |
| **Timber joist floor** | `Western` | Joists, hangers, blocking, subfloor sheets, insulation, ceiling board | Joists by length, sheets by area |
| **Cross-laminated timber floor** | `Western` | Panels, connectors, acoustic layers, screed | Panels by area |
| **On the ground** |  |  |  |
| **Ground floor slab** | `Both` | Compacted fill, hardcore or soling, sand, damp-proof membrane, plain concrete, mesh or bars, joints | Fill and hardcore by volume, membrane and concrete by area |
| **Raft slab** | `Both` | Blinding, waterproofing, concrete, top and bottom mats, thickenings | Concrete by volume, steel by weight |
| **Traditional** |  |  |  |
| **Jack arch and stone slab roof** | `India` | Steel joists, brick arches or stone slabs, lime concrete over | Roof by area, joists by weight |

### Roofs 10

Flat concrete terraces with built-up waterproofing are the Indian norm. Pitched framed roofs are the Western norm. 10 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Flat roofs** |  |  |  |
| **RCC terrace with waterproofing** | `India` | Slab, screed to falls, waterproofing such as brick-bat coba or membrane, protective tile or china mosaic, parapet turn-up, rainwater outlets | Waterproofing and finish by area, outlets by number |
| **Insulated membrane roof** | `Both` | Slab or deck, vapour control layer, insulation, membrane, ballast or paving | Each layer by area |
| **Green roof** | `Both` | Waterproofing, root barrier, drainage layer, filter, growing medium, planting | Layers by area, medium by volume |
| **Pitched and framed roofs** |  |  |  |
| **Timber rafter or truss roof with tiles or shingles** | `Western` | Rafters or trusses, battens, underlay, tiles or shingles, ridge, flashings, gutters, insulation | Covering by area, timber by length, gutters by length |
| **Steel truss and purlin roof with sheeting** | `Both` | Trusses, purlins, bracing, sheets, ridge and flashings, insulation, gutters | Steel by weight, sheeting by area |
| **Clay tile roof on timber or steel** | `India` | Rafters, battens, clay tiles, ridge tiles | Covering by area |
| **Standing seam metal roof** | `Western` | Deck, insulation, clips, metal pans, flashings | Covering by area |
| **Special roofs** |  |  |  |
| **Shell, folded plate and space frame** | `Both` | Concrete shell or steel nodes and members, cladding | Structure by area and weight |
| **Tensile fabric roof** | `Both` | Membrane, cables, masts, anchors | Membrane by area, cables by length |
| **Skylight and roof light** | `Both` | Kerb, frame, glazing, flashings | Units by number and area |

### Foundations 10

Foundations bring earthwork into the model: excavation and backfill are components too. 10 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Shallow** |  |  |  |
| **Isolated pad footing, flat, stepped or sloped** | `Both` | Excavation, plain concrete bed, footing concrete, bottom mat, column starters, formwork, backfill | Excavation and backfill by volume, concrete by volume, steel by weight |
| **Combined and strap footing** | `Both` | As pad footing, with strap beam | As above |
| **Strip footing under walls** | `Both` | Trench, plain concrete, footing, bars | By length and volume |
| **Stepped brick or stone wall footing** | `India` | Trench, lean concrete, masonry in steps, damp-proof course | Masonry by volume |
| **Raft or mat** | `Both` | Excavation, blinding, waterproofing, concrete, mats, edge thickening | Concrete by volume, steel by weight, waterproofing by area |
| **Deep** |  |  |  |
| **Bored cast-in-place pile and pile cap** | `Both` | Boring, cage, concrete, cut-off, cap concrete and bars | Piles by length and number, cap by volume |
| **Under-reamed pile** | `India` | Boring with bulbs, cage, concrete, cap or beam | Piles by length and number |
| **Driven precast and steel pile** | `Western` | Pile units, driving, splices, cap | Piles by length |
| **Substructure items** |  |  |  |
| **Plinth: beam, filling and protection** | `India` | Plinth beam, compacted filling, anti-termite treatment, damp-proof course, plinth protection apron | Filling by volume, treatment and apron by area |
| **Basement wall and waterproofing** | `Both` | Retaining wall, waterproofing, protection board, drainage, backfill | Wall by volume, waterproofing by area |

### Stairs, ramps and lifts 12

Vertical circulation is generated to fit the storey height, so risers and treads always work out. 12 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Stairs by layout** |  |  |  |
| **Straight, dog-leg and open-well** | `Both` | Flights, landings, steps, finish, railing | Per the construction below |
| **Quarter-turn, half-turn and winder** | `Both` | As above, with winders | As above |
| **Spiral and helical** | `Both` | Central post or helical slab, treads, balustrade | Stair by number and rise |
| **Stairs by construction** |  |  |  |
| **RCC waist slab with steps** | `India` | Waist concrete, bars, steps in brick or concrete, formwork, tread and riser finish, nosing, skirting | Concrete by volume, steel by weight, finishes by area, nosing by length |
| **Folded plate and cantilever tread** | `Both` | Concrete, bars, formwork | As above |
| **Steel stringer with treads** | `Both` | Stringers, treads in plate, timber or stone, connections | Steel by weight, treads by number |
| **Timber stair** | `Western` | Strings, treads, risers, newels, balusters | Stair by number, parts by length |
| **Precast flight** | `Both` | Flight units, bearings, grout | Units by number |
| **Guarding** |  |  |  |
| **Railing and balustrade** | `Both` | Posts, rails, infill in bars, glass or masonry, fixings | Railing by length |
| **Ramps and lifts** |  |  |  |
| **Ramp** | `Both` | Slab, falls, finish, kerbs, handrails | Ramp by area |
| **Lift** | `Both` | Shaft, pit, machine space, car and equipment, doors at each landing | Lift by number, shaft by its wall and slab elements |
| **Escalator and travelator** | `Both` | Truss, steps, balustrade, supports | Units by number |

### Doors 15

A door is an opening, a frame, one or more leaves and a hardware set, each chosen separately. 15 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Hinged doors** |  |  |  |
| **Flush door on timber frame** | `India` | Opening, lintel, timber frame, hold-fasts, flush shutter, laminate or polish, hinges, lock, handle, stopper, tower bolt | Door by number and area, frame by length, hardware by number |
| **Panelled timber door** | `Both` | Frame, stiles and rails, panels, hardware, finish | As above |
| **Moulded or hollow-core door in lined opening** | `Western` | Lining, architrave, door leaf, hinges, latch, stops, paint | Door set by number, architrave by length |
| **Glazed door** | `Both` | Frame, glazed leaf, beads, hardware | As above |
| **Pressed steel frame and steel door** | `Both` | Steel frame, leaf, hardware, paint | As above |
| **Fire-rated door set** | `Both` | Rated frame and leaf, intumescent seals, closer, rated hardware, signage | Door set by number |
| **PVC, WPC and FRP door for wet areas** | `India` | Frame, moulded leaf, hardware | Door by number |
| **Sliding and folding** |  |  |  |
| **Sliding and pocket door** | `Both` | Track, rollers, leaf, guides, pulls | Door by number, track by length |
| **Folding and bi-fold door** | `Both` | Track, hinged leaves, hardware | As above |
| **Sliding glass and patio door** | `Western` | Frame, glazed panels, rollers, seals, threshold | Door by number and area |
| **Entrance and service** |  |  |  |
| **Aluminium and frameless glass entrance** | `Both` | Frame or patch fittings, glass leaf, floor spring, pull handles | Door by number and area |
| **Revolving and automatic door** | `Both` | Unit, drive, sensors | Units by number |
| **Rolling shutter** | `India` | Guides, slats, spring or motor, hood, lock | Shutter by area |
| **Sectional and garage door** | `Western` | Panels, tracks, springs, opener | Door by number |
| **Collapsible gate** | `India` | Channels, pickets, rollers, lock | Gate by area |

### Windows 22

Windows are grouped by how they open and what they are made of. Sunshades, grilles and mesh shutters are components that Indian windows usually carry and Western ones usually do not. 22 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **By operation** |  |  |  |
| **Casement, side-hung** | `Both` | Opening, lintel, sill, frame, shutters, glazing, hinges, handle, stay | Window by number and area, sill by length, hardware by number |
| **Sliding** | `Both` | Frame with tracks, sliding sashes, rollers, interlock, lock | As above |
| **Fixed light** | `Both` | Frame, glazing, beads or gaskets | Window by area |
| **Top-hung and bottom-hung** | `Both` | Frame, sash, hinges or friction stays, handle | As above |
| **Louvred window and ventilator** | `India` | Frame, glass or metal blades, operating gear, mesh | As above |
| **Single-hung and double-hung sash** | `Western` | Frame, sashes, balances, locks, screens | As above |
| **Tilt-and-turn** | `Western` | Frame, sash, multi-point gear, handle | As above |
| **Pivot** | `Both` | Frame, sash, pivots, lock | As above |
| **Bay, bow and corner** | `Both` | Angled frames, posts, seat board, head | Each light as its type, plus posts |
| **French window** | `Both` | Frame, glazed leaves, threshold, bolts | As door |
| **Roof window and clerestory** | `Both` | Frame, flashing kit, glazing | Units by number |
| **By material** |  |  |  |
| **Timber** | `Both` | Frame and shutters in timber, paint or polish | Sized types of the families above |
| **Steel section** | `India` | Rolled steel sections, glazing with putty or beads, paint | As above |
| **Aluminium** | `Both` | Extruded sections, gaskets, powder coat or anodising | As above |
| **uPVC** | `Both` | Reinforced profiles, welded corners, gaskets | As above |
| **Fibreglass and composite** | `Western` | Pultruded or clad profiles | As above |
| **Components chosen per type** |  |  |  |
| **Glazing** | `Both` | Single, double-glazed unit, laminated, toughened, tinted or low-emissivity glass | Glass by area and thickness |
| **Sill and reveals** | `Both` | Stone, tile or precast sill, plaster and paint to reveals, or timber trim | Sill by length, reveals by area |
| **Sunshade over the opening** | `India` | Concrete projection with bars, drip mould, finish | Concrete by volume, finish by area |
| **Safety grille** | `India` | Steel bars or flats, frame, paint | Grille by area or weight |
| **Insect mesh shutter** | `India` | Frame, mesh, hinges or rollers | Shutter by area |
| **Flashing, sill pan and trim** | `Western` | Head flashing, sill pan, tape, casing | By length |

### Finishes 19

Finishes attach to rooms as well as to elements. A room carries a finish set for floor, skirting, walls and ceiling, measured from the room boundary. 19 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Floors** |  |  |  |
| **Cement floor** | `India` | Concrete base, cement topping, dividing strips | Floor by area |
| **Vitrified and ceramic tile** | `Both` | Screed or adhesive bed, tiles, grout, skirting | Floor by area, skirting by length |
| **Natural stone: kota, marble, granite** | `India` | Mortar bed, stone slabs, polishing, skirting | As above |
| **Terrazzo and mosaic** | `Both` | Base, terrazzo layer, strips, grinding and polishing | Floor by area |
| **Timber and engineered wood** | `Western` | Underlay or battens, boards, finish, skirting | As above |
| **Laminate, vinyl and carpet** | `Western` | Underlay, floor covering, trims | As above |
| **Epoxy and industrial floors** | `Both` | Primer, screed or coating, joints | Floor by area |
| **Walls** |  |  |  |
| **Cement plaster, putty and paint** | `India` | Plaster coats, putty, primer, paint coats | By area, per the measurement rule |
| **Gypsum plaster or skim on board** | `Both` | Gypsum plaster or joint finish, primer, paint | By area |
| **Tile dado** | `Both` | Adhesive or mortar, tiles, grout, trims | By area |
| **Stone and timber panelling** | `Both` | Framing or adhesive, panels, trims | By area |
| **Wallpaper and texture** | `Both` | Preparation, covering or texture coat | By area |
| **Exposed brick or concrete** | `Both` | Pointing or form finish, sealer | By area |
| **Ceilings** |  |  |  |
| **Plaster and paint to slab soffit** | `India` | Plaster, putty, paint | By area |
| **Gypsum board false ceiling** | `Both` | Hangers, framing, board, jointing, paint, access panels | Ceiling by area, panels by number |
| **Grid ceiling with tiles** | `Both` | Grid, tiles, hangers, perimeter trim | Ceiling by area |
| **Metal, timber and stretch ceilings** | `Both` | Carrier system, panels or membrane | Ceiling by area |
| **External** |  |  |  |
| **Weatherproof paint and texture** | `India` | Primer, texture or paint coats | By area |
| **Render, siding and shingles** | `Western` | Lath or battens, render coats or boards | By area |

### Building services 18

Services are runs, fittings, fixtures and equipment, connected into systems. Runs measure by length and size, everything else by number. 18 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **HVAC** |  |  |  |
| **Rectangular and round sheet-metal duct** | `Both` | Duct sheets, flanges, supports, insulation, dampers | Duct by surface area or weight, insulation by area, dampers by number |
| **Flexible duct, grilles and diffusers** | `Both` | Flexible lengths, terminals, plenum boxes | Duct by length, terminals by number |
| **Chilled water and refrigerant piping** | `Both` | Pipes, fittings, valves, insulation, supports | Pipe by length and diameter, valves by number |
| **Equipment** | `Both` | Air handling units, fan coils, chillers, cooling towers, split and multi-split systems, fans | By number and capacity |
| **Plumbing and drainage** |  |  |  |
| **Water supply pipe: CPVC, PPR, GI, copper** | `Both` | Pipes, fittings, valves, supports, insulation on hot lines | Pipe by length and diameter, fittings by number |
| **Soil, waste and vent pipe: uPVC, cast iron** | `Both` | Pipes, fittings, traps, cleanouts, supports | As above |
| **Sanitary fixtures** | `Both` | Water closets, basins, sinks, showers, taps, floor traps | By number |
| **Tanks, pumps and treatment** | `Both` | Storage tanks, pump sets, water treatment, sewage treatment plant | By number and capacity |
| **Rainwater system and harvesting** | `India` | Outlets, down pipes, chambers, recharge pits | Pipe by length, chambers by number |
| **Electrical** |  |  |  |
| **Conduit and wiring** | `Both` | Conduits, wires, boxes, switches and sockets | Points by number, conduit by length |
| **Cable tray, ladder and trunking** | `Both` | Trays, covers, bends, supports | Tray by length |
| **Cables and bus ducts** | `Both` | Cables by size, terminations, bus duct sections | Cable by length, terminations by number |
| **Panels, transformers and generators** | `Both` | Distribution boards, main panels, transformer, generator set, UPS | By number and rating |
| **Lighting** | `Both` | Luminaires, emergency lights, controls | By number |
| **Low-voltage systems** | `Both` | Data, CCTV, access control, public address | Points and devices by number |
| **Earthing and lightning protection** | `Both` | Earth pits, strips, air terminals, down conductors | Pits by number, strip by length |
| **Fire protection** |  |  |  |
| **Hydrant and sprinkler system** | `Both` | Pipes, valves, sprinkler heads, hose reels, pumps, tanks | Pipe by length, heads by number |
| **Detection and alarm** | `Both` | Detectors, call points, sounders, panels, cabling | Devices by number |

### Site works 9

Everything outside the building footprint, measured the same way as the building. 9 families in this category.

| Family | Common in | Made of | Measured as |
| --- | --- | --- | --- |
| **Earthwork** |  |  |  |
| **Site clearing, cut and fill, pads** | `Both` | Clearing, excavation, filling in layers, compaction, disposal | Earthwork by volume, clearing by area |
| **Roads and paving** |  |  |  |
| **Bituminous road** | `Both` | Subgrade, granular sub-base, base course, binder and wearing course | Each layer by area and thickness |
| **Concrete road and paver blocks** | `Both` | Subgrade, sub-base, concrete slab with joints or sand bed and blocks | By area |
| **Kerbs, footpaths and parking** | `Both` | Kerb units, paving, markings, wheel stops | Kerbs by length, paving by area, bays by number |
| **Drainage and services** |  |  |  |
| **Storm water drain** | `Both` | Channels or pipes, covers, chambers | Drain by length, chambers by number |
| **External water, sewer and power** | `Both` | Trenches, pipes or cables, manholes, bedding | By length, manholes by number |
| **Boundaries and landscape** |  |  |  |
| **Gates and fencing** | `Both` | Posts, panels or mesh, gates, hardware | Fence by length, gates by number |
| **Soft landscape** | `Both` | Topsoil, lawn, shrubs, trees, irrigation | Lawn by area, trees by number |
| **Hard landscape and furniture** | `Both` | Paving, seating, lighting, signage, water features | Paving by area, items by number |

*`India` common in Indian practice · `Western` common in North America, the UK and Europe · `Both` used widely in both. The library is a starting point, stated from general professional knowledge. Each family expands into sized types, and you can add your own.*

## 5.3 Compositions

A type is not a fixed object. It is a list of components, and each component knows what it is, how big it is, and how to measure itself.

1. **Category**: Wall
2. **Family**: Burnt clay brick masonry
3. **Type**: 230 mm, plastered both faces, painted
4. **Composition**: Seven components, each with a role, a material, a size rule and a quantity formula
5. **Instance**: Wall W-12 on level 2, 6.0 m long, hosting one door and one window

### What every component carries

| Field | Meaning | Example: internal plaster on a brick wall |
| --- | --- | --- |
| **Role** | Structure, substrate, finish, membrane, accessory or fixing | Finish |
| **Material** | An item in the material library | Cement plaster, 1:4 |
| **Size rule** | Thickness, section, spacing or count | 12 mm thick |
| **Applies to** | Which face, edge or zone of the element | Inner face |
| **Quantity formula** | How the quantity comes from the geometry | Face area, less openings by the measurement rule |
| **Unit** | The unit it is billed in | Square metre |
| **Measurement rule** | Deductions and additions under the chosen standard | Opening deduction rule for plaster |
| **Waste** | Allowance added for ordering, kept separate from the net quantity | Set in the rate library |
| **Rate item** | The matching item in a schedule of rates or your own rate book | Plaster item in the state schedule |
| **Explicit geometry from** | The level of development at which it is drawn as its own solid | LOD 300 |

A type's thickness is the sum of its components' thicknesses. It is computed, never typed separately, so the plan line, the 3D solid and the quantities always agree.
| **Appearance** | Colour, texture and reflectance for the viewport and renders | Painted, off-white, matt |

### Three ways to get a type

- **Pick from a pack**: India pack and Western pack ship with the families in the element library, already sized and composed.
- **Duplicate and edit**: Open any type in the composition editor. Add, remove, reorder or resize components. Every instance updates.
- **Ask for it**: "A 200 AAC wall with gypsum plaster inside and texture paint outside." The agent looks in the library first, then composes it from library components and shows it for your approval.
- **From a specification sheet**: Upload a manufacturer's sheet. The agent reads it as information (D-106) and proposes a type with the values it found, each shown beside its source; you confirm it.

### How detail grows with the design, from LOD 200 to LOD 400

| Stage | How components exist | What you get |
| --- | --- | --- |
| 3D generation, LOD 200 | As a type name and overall size. Structural pre-sizes are LOD 200: "pre-sized, engineer-accepted for sanction" | Areas, volumes, a first cost |
| Detailed design, LOD 300 | As layers and parts with exact thickness and material | Finish schedules, layer-accurate quantities, wall sections, realistic renders |
| Coordination, LOD 350 | Derived penetrations and sleeves only, from accepted LOD 300 inputs | Sleeve schedules, clash-ready geometry |
| Fabrication detail, LOD 400 | Only the "BBS draft for checking", from the engineer's detailed bar data, in the last group of B5 | A bar schedule draft for a named engineer to check |

A steel weight before any bar data exists is an allowance on the bill of quantities, marked as such (`docs/core-build-plan/06-quantities-and-estimation.md` § 6.3). How the LOD label is given is in 5.8.

## 5.4 Shared library

Nobody should model the same door twice. Every type and object lives in a library with three shelves, and the AI looks there before it builds anything new.

- **Standard** (Shelf 1): Ships with the application and is checked by us: the twelve categories and about 180 families of Indian and Western construction.
- **Community** (Shelf 2): Published by users for every other user: doors, windows, furniture, equipment, pipes, fixtures, light fittings, wall and floor types. Each item shows its author, its status and how often it is used.
- **Yours** (Shelf 3): Private to your account: your office standards, and anything you have made and not published.

1. **Request**: "A 1200 flush door with a vision panel", by hand or from an agent
2. **Search the library**: Yours, then standard, then community, by category, family, size and description
3. **Adapt**: The nearest type, with its sizes and components changed
4. **Compose**: A new type from components, only when nothing fits
5. **Offer to publish**: The new type can go to the community shelf

| Kind of item | Stored as | Fetching it | Building it new |
| --- | --- | --- | --- |
| **Parametric types** walls, floors, doors, windows, pipes, ducts | A composition: components, sizes, formulas and appearance. A few kilobytes. | Instant. The Rust core generates the geometry from it in milliseconds. | The geometry is just as quick. The time goes into composing the type and checking it: AI use, and a take-off to prove the quantities. |
| **Fixed objects** furniture, equipment, sanitary fixtures, light fittings | A 3D shape with its data: size, connection points, material and cost item | Instant after the first download, and one copy is shared by every instance in the model | Slow. The shape has to be modelled or generated, and then checked. |

The decision is library first, always. Generating geometry is cheap in Rust either way. What the library saves is the authoring and the checking, which is where the time and the mistakes are.

| Rule for publishing | How it works |
| --- | --- |
| **By choice** | Nothing leaves a project or an account by itself. The author presses Publish, one item at a time. |
| **No project data** | A published item carries its own definition and nothing about the project it came from. |
| **Checked before listing** | An automatic audit: the composition is valid, the quantity formulas pass a test take-off, and it has a category, a family and an appearance. A failed item goes back with the reason. |
| **Status on every item** | Draft, community or verified. A well-used community item can be promoted to verified after a hand check. |
| **Rights** | The publisher confirms they may share it. A manufacturer's content is published only with permission. |
| **Versions** | An item is never changed in place: an improved copy becomes a new version with its own fingerprint, and old versions are kept. A project keeps the version it pinned until a person approves an upgrade after seeing a preview of what changes (5.9). |
| **Duplicates** | Near-identical items are grouped, and the most used is shown first. |
| **Report** | Any user can report a fault in an item. The report goes to the issues list. |

> Saving a programme as a template to your own library arrives in B1. Your own library of types and compositions, with "Save to library", arrives with the composition editor in B2. The community shelf, publishing and library-first search arrive in B3. Shared rule sheets, which work the same way, arrive in B1. How a project pins what it uses, and how saving works, is in 5.9.

## 5.5 Property catalogue, space types and layers

*Added 2026-12-10 at the owner's direction (D-069 to D-075).*

Every element carries a fixed set of properties for its kind. Each property is required from a stated level of development, so a concept needs only a few fields and LOD 300 needs many more. A missing field is asked as a plain question and never blocks design. Values given by an agent stay proposed until a person confirms them.

- **Modules**:
  - The catalogue is kept in modules, one per discipline: the model; grids, shafts and cores; structure; architecture; site; and the four services disciplines (HVAC, plumbing, electrical, fire).
  - Each module can be reviewed, versioned and fixed on its own.
- **Families and variants**:
  - Every family of the element library in 5.2 is held once.
  - A family adds its own requirements: a pile its diameter, length and cut-off level; a raft its thickness.
- **Placement**: Every kind states how it is placed: at a point, as a path of points at a set height (walls, beams, ducts, pipes, trays), as an outline, set into a host, as a system (a grid), or as a datum (a level).
- **Space types**:
  - 70 types of room and space in residential, common, office, education, healthcare, hospitality and retail use.
  - Each has a zone, a colour on plans, whether it is a wet room, its daylight need, whether columns must be kept out of it, small, medium and large sizes, and the reference minimum it must meet.
  - Usual relationships say which spaces sit next to each other, near each other or apart. The authority's rule sheet governs the legal minimums.
- **Units**:
  - Chosen once, when a project is created, as one unit system: metric (metres, centimetres or millimetres) or imperial (feet and inches). Areas and plot areas follow it, in m² or ft²; there is no separate land unit for now (D-122, D-125).
  - Everything is stored in SI.
  - Drawings show metres to two decimals, and feet and inches with their marks, to 1/8 inch (D-125).
  - Lengths can be typed in feet and inches (for example 12'6") whatever the project's units.
- **Layers across projects**:
  - What a project uses comes from three layers: the standard shelf, your own shelf (your office's sizes, colours and rules, 5.4), and changes for one project. The project wins, then yours, then the standard.
  - Each project pins the standard catalogue and your office layer at the versions in force when it is created, and keeps them until a person approves an upgrade after a preview. A change for one project is written to that project's own layer only (5.9).

## 5.6 The design graph

The model is held as a graph in the core. **Stored** links change only through commands: what contains what, what is on which level, which space fulfils which programme row, what is hosted by what, which type and material an element has, which rule value governs it, who proposed and who approved a change, which comment is anchored to which object, what was sanctioned, and who accepted a pre-size or a consultant's model, with the role they held. **Derived** links are computed by the core and never stored as truth: adjacency, circulation and travel distance, what bounds a space, rule results, quantity lines, clashes, sanction drift, and where every figure came from. No graph database is used; the graph lives in the core.

The first slice of the graph is built with the model core, in B0.14, before the rules that need it. The node and link tables, and when each part arrives, are in `docs/core-build-plan/15-architecture.md` section 6.2.

Other points of the data design, in plain words (detail in `docs/core-build-plan/15-architecture.md` section 6):

- **Permanent ids.** Every element has a typed id from birth. Elements made inside a command get the same ids when the command is replayed. The IFC identifier is derived from it.
- **Options are branches.** Options and agent work are both branches: anything can differ.
- **Free text sits outside the history.** Project names, room names, comments and programme rows are held by reference, so personal text can be erased without rewriting the history.
- **Two fingerprints.** One for the stored state, one for computed results. B0.14 splits today's single fingerprint, which includes derived values, into these two (D-112).
- **Numbers.** Authored lengths are stored as whole micrometres; the length tolerance is 1e-6 m.
- **Isolation.** Every record carries its account and project, every link between records includes both, and row-level security is forced on every table, with separate rules for reading and writing (D-105, D-117; 5.9).

## 5.7 Classification and area types

- **Classification.** Element classes carry UniFormat codes, used for the level-of-development checklists, schedules and exchange.
- **Area types.** Each space has an area type, so the area statement can be built by rule: carpet area, built-up area, the RERA carpet area with its companion areas, and areas excluded from FAR. "Super built-up" is not a legal area; if an office wants it, it is labelled "marketing figure, not a legal area".
- **Tags.** Elements and spaces can carry tags for selection, schedules and filters.

## 5.8 Level of development and information completeness

The software reports **information completeness**: for each element, how much of what its deliverable needs is present, against Arcazar's own checklists. A named person assigns the LOD label at a gate, and the label is recorded with their name. The checklists are a versioned data file in the project, taken from an office template; rows are element classes, columns are deliverables (concept, preliminary, sanction, tender, construction, as built). `core.lod` (built in B0.11) computes completeness and shows the gap. The gate is the checklist, not the number.

| Label | What it means in Arcazar | Who decides |
| --- | --- | --- |
| Schematic plan | 2D room plans with tags and areas. Not LOD 200 | The designer |
| LOD 100 | Plot, envelope, blocks, massing | The person chooses the option |
| LOD 200 | Plans raised to 3D with generic types; structural pre-sizes | An engineer accepts or edits the sizes |
| LOD 300 | Typed architecture with compositions, details and schedules; consultant information imported | The architect for architecture; the consultant owns their own content |
| LOD 350 | Derived penetrations and sleeves only | A person keeps every derived element and resolves every clash |
| LOD 400 | Only the "BBS draft for checking" | A named engineer of the party that uses it |

The full matrix by element class and deliverable is in `docs/core-build-plan/15-architecture.md` section 7.4. No table derived from the BIMForum LOD Specification is shipped: its licence forbids derivatives.

## 5.9 Project data and the template library (D-117)

*Added 2026-12-12 at the owner's direction (D-117).*

A project is a sealed container. It reads from a library that it can never change, and it writes only to its own records. This section says how, in plain words.

- **Account and project on every record.** Every record of a project carries the account and the project it belongs to, and every link between two records includes both. A record can never point into another project or another account. The database itself enforces this (row-level security, forced, D-105): a request names one project, and inside it only that project's records can be read or written. There are separate rules for reading and for writing. The library is read through its own read-only path, so fetching from it is always free. An office's own library layer can be written only from a request that names no project, so work inside a project can never change it.
- **Several projects at once.** One person may have two or three projects open, in separate tabs. Each request names its own project, so they never block each other and never mix.
- **Project number and internal identifier.** Each project gets a number within its account: P-0001, P-0002 and so on. Numbers are never reused, even after a project is deleted. This is the number people see, say and write on drawings. Behind it, each project has an internal identifier, a long random code, which is the database key. The random code cannot be guessed, never collides when a project is exported from one place and imported into another, and stays safe when offices with many accounts arrive (B5.10). Two accounts can each have a P-0001; their internal identifiers differ. Built in B0.13.
- **The library is read-only and versioned by content.** The core library holds the templates: the standard catalogue that ships with the application, your office layer, and later your own types, compositions and programme templates (5.4). A template is never edited in place. A change makes a new version, identified by a fingerprint of its content; old versions are kept for ever.
- **The pin, a frozen copy.** When a project is created it records a pin: the fingerprint of the standard catalogue, and the versions of the office layer and of its own project layer. The project computes from those pinned versions for ever. This works as a frozen copy of the library for that project without copying any data. A new catalogue or office version never reaches an existing project by itself. Built in B0.14.
- **Upgrade only with a preview and approval.** A project moves to newer library versions only when a person asks, sees a preview of every value that would change, and approves. Without that approval the upgrade is refused. Never automatic.
- **Copy on write.** Changing a type or a value for one project writes to that project's own layer, never to the standard catalogue or to the office layer. Saving the project's own layer moves its pin to the new project-layer version, because that layer belongs to the project.
- **Save to library.** A person can take a component, type or programme made in a project and press "Save to library". It is copied into the account's library as a new, versioned item, stripped of everything that belongs to the project (the "no project data" rule of 5.4). Other projects can then fetch and pin it. Updating that template makes a new version; projects that use the old one keep it until they are upgraded with approval. Programme templates come first (B1, with the programme tools); types and compositions with your own library (B2); publishing to the community shelf (B3).
- **Design stage on every change.** Every saved change records the design stage (P0 to P13) it was made in, beside who made it and when (B0.14). A project's records can then be read by component, by detail and by stage.

```text
  CORE LIBRARY (read-only to projects)        PROJECT P-0001 (internal id: random code)
  +------------------------------+            +-------------------------------------------+
  | Standard catalogue           |            | Pin, recorded at creation:                |
  |   fingerprints a1, b7, ...   |            |   standard a1, office v3, project layer v1|
  | Office layer   v1 v2 v3 ...  |---- pin -->|                                           |
  | Programme templates, types,  |            | Project tree: every record keyed by       |
  | compositions  v1 v2 ...      |            |   (account, project, ...)                 |
  +------------------------------+            |   model, log (with design stage), layer   |
          ^         ^                         +-------------------------------------------+
          |         |                                   |                 |
          |         +--- upgrade: preview, then a  -----+                 |
          |              person approves (never automatic)                |
          |                                                               |
          +--- new version (v+1), stripped of project data <-- "Save to library"
```

## 5.10 The building elements of Release 1

Added 2 January 2027 (D-216, D-217). This is the one definition of the elements that the packages of Release 1 add to the model. A specification may add fields; it may not give an element, a command or a rule another meaning than here. Lengths are metres in the model. What is **computed** is worked out again at each change and never stored.

### The elements

| Element | Belongs to | What is stored | What is computed | Package |
| --- | --- | --- | --- | --- |
| **Storey** | The site | Name, elevation, floor-to-floor height, whether it is below ground | Order from bottom to top | B1.8 |
| **Level** (exists) | A building element, and one storey | The storey it stands on; its own outline, height and use, each only where it differs from its building element; a height of its own only on the top floor | Floor area; what overhangs or steps back | B1.8 |
| **Wall** | A level | Two ends, or an arc; type or thickness; which face the line is (centre, inner, outer); its height if not the storey's; whether it is outer, inner or only a room divider with no thickness | Joints, both faces, length, which rooms lie on each side | B2.2 |
| **Room** (exists, Space) | A level | Name, type, number, and how it is bounded: a drawn outline, or the walls | With walls: its outline to the finished faces, net area, perimeter | B2.2 |
| **Opening** | A wall | Door, window or plain opening; distance from the wall's first end; width, height, sill; type; hinge side and swing | Its place on the plan and in 3D, the rooms it joins | B2.3 |
| **Slab** | A level | Outline if not the level's own; thickness; holes drawn by hand | Holes at stairs, lifts and shafts | B2.3 |
| **Stair** | A level | Form (straight, dog-leg, L); start, direction, width, tread; the storey it reaches; the greatest riser wished for | Number of risers, riser height, landings, headroom | B2.3 |
| **Core** | A building element | What it holds (stairs, lifts, shafts); outline; the storeys it runs through | Area on each level | B1.29 |
| **Grid line** | A grid | Label, and whether the label is fixed; direction; position; whole or from where to where; main or secondary; bubbles; locked | Distances between lines | B2.9 |
| **Column** | A building element | The two lines it stands on; offset from them; size; rotation; from which storey to which; locked; proposed or accepted by an engineer | Its place on each level | B2.9 |
| **Beam** | A level | The line or wall it follows, from and to; width and depth; proposed or accepted | Span | B2.9 |
| **Item** (furniture, fitting, appliance) | A room; it may be held by a wall or a counter | Family and size from the catalogue; place; rotation; mirrored; for a counter, its run | The free space it needs, and what stands in it | B1.24 |
| **Dwelling** | A building element | Name, type, and the rooms that belong to it, on one level or several | Carpet and built-up area of the dwelling | B1.9 |
| **Zone** (exists) | The site or a level | Use, and an outline if it has one | Area; spaces for parking; open space | B1.25, B1.29 |
| **Sheet** | The project | Paper size, title block, and what is placed on it: views at a scale, schedules, texts | The drawing itself | B2.6 |

Every element also carries two marks: **how it was made** (by hand, or by an agent and in which run), and, where a generator wrote it, **which generator and from what** (`made`). A change by hand ends the second mark for that part (B1.5). Each generator, B1.6, B1.27, B1.28 and B1.29 among them, is registered with B1.5.

### Rules that hold for all of them

1. **One wall between two rooms.** Moving it changes both. Walls that end on a moved wall go with it.
2. **A room keeps its identity** when its walls change: it is followed to the room that covers most of it. If a room disappears, the person is told which.
3. **An opening goes with its wall,** also when the wall is cut. A cut through an opening is refused with the reason. When the wall is deleted its openings go too, and the person is told which.
4. **A chain of walls closes by itself up to 10 mm.** Beyond that the application says by how much it misses.
5. **Area is measured to the finished wall face** and says so. Area to the wall centre is a second figure with its own name.
6. **From room boxes to walls** is one step, "Make walls". It keeps every room's name, type and links, and can be undone.
7. **Dragging a column** moves its grid line and every column on it, after a preview that shows the spans that change. With a modifier key only that column moves, up to 300 mm, as an offset from its line; beyond that a new partial line is offered. Walls on the line move only if the person says so.
8. **A line put in between 2 and 3 is 2A.** Nothing is renumbered unless asked.
9. **A column runs through every storey between its lowest and its highest.** One that stops in between is marked for the engineer.
10. **Locked means locked** for people and agents alike: the move is refused and the reason is shown.
11. **Several changes as one step.** A list of commands is stored whole or not at all, and undone in one step. B1.18 builds the sending of such a list; later packages use it.
12. **Nothing here refuses an unusual building** (D-100). Only what cannot exist is refused, such as a door wider than its wall.

### The commands

Each is a command of the core, a tool on the screen with its parameters, and a tool of the agents (D-191). Names are fixed here so that packages agree.

| Group | Commands | Package |
| --- | --- | --- |
| Storeys and levels | `storey.add`, `storey.set`, `storey.delete`, `level.set` | B1.8 |
| Walls and rooms | `wall.add`, `wall.set`, `wall.move`, `wall.split`, `wall.delete`, `walls.make`, `room.set` | B2.2 |
| Openings, slabs, stairs | `opening.place`, `opening.set`, `opening.delete`, `slab.set`, `stair.place`, `stair.set` | B2.3 |
| Grid and structure | `gridline.add`, `gridline.set`, `gridline.move`, `gridline.delete`, `column.place`, `column.move`, `column.set`, `beam.place`, `beam.set`, `structure.accept` | B2.9 |
| Items | `item.place`, `item.set`, `item.delete` | B1.24 |
| Cores, and one grid for several buildings | `core.place`, `core.set`, `grid.share` | B1.29 |
| Plot and surroundings | `context.bring`, `context.set`, `context.add`, `context.delete`, `feature.add`, `feature.set`, `feature.delete`, `ground.set`, `pad.set`, `pad.delete`, `plots.join`, `plots.part` | B1.1 |
| Drawings underneath | `underlay.add`, `underlay.set`, `underlay.delete`, `trace.apply` | B2.13 |
| Editing of any mix of elements | `elements.transform`, `elements.copy`, `elements.offset`, `elements.match`, `elements.lock`, `wall.trim`, `shape.edit`, `shape.combine`, `shape.split`, `group.set`, `group.delete`, `sketch.link`, `refline.add`, `refline.set`, `refline.delete`, `level.insert` | B1.25 |
| Zones | `zone.add`, `zone.set`, with an outline, a level and a use | B1.25 |
| Marks of made parts | `made.update`, `made.release` | B1.5 |
| Dwellings and cost | `dwelling.set`, `dwelling.delete`, `cost.set_rates`, `cost.set_pro_forma` | B1.9 |
| Sheets and drawing | `sheet.add`, `sheet.set`, `sheet.delete`, `sheet.place`, `sheet.take_off`, `drawing.annotate`, `drawing.unannotate`, `drawing.set_style` | B2.6 |

Questions, which change nothing, are named in the specification that builds them. Those used across packages: `plan.brief` (B1.6), `options.propose` and `options.compare` (B1.7), `structure.check` and `structure.sizes` (B1.27), and the agents' tool `change.request` (B1.28). Joining two walls is `wall.set` with `join_with`; deleting a stair is `object.delete`.

**Applying a proposal a second time** replaces what the same kind of generator wrote before in the same scope, in one step of undo. What a person made, changed or locked, and what an engineer accepted, stays. The one exception is a replacement that the person chose with the list of what goes in front of them; what is locked or accepted stays even then (B1.5). Furnishing takes over the items that the floor layout placed.

What the core proposes comes as numbered candidates that an agent or a person applies, as massing does today: `plan.propose` and `plan.apply` (B1.6), `columns.propose` and `columns.apply` (B1.27), `furnish.propose` and `furnish.apply` (B1.28, on the templates of B1.24). `sheets.propose` and `sheets.apply` (B2.6). `plan.judge` (B1.26) measures a plan, whoever made it.
