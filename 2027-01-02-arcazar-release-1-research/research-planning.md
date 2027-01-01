# Research: floor plans like an architect's, and a grid that follows the structure

Date 2 January 2027. Read-only for the repository.

**How to read the sources.** [R] = I opened the source and read the passage. [S] = I saw it only in a search summary or a page digest, so check it before it goes into a rule sheet. **Inference** = my own judgement; no source says it. Numbers marked *default* are proposals to be tuned, not standards.

---

## 0. Where the project stands, and why plans look poor

Read in the repository:

| Finding | Where | Effect on the plan |
| --- | --- | --- |
| The model's bodies are Zone, Block, Level, Space, Grid and Sketch. There is no wall, door, window, column or furniture body. Columns exist as a catalogue kind only. | `crates/core-model/src/object.rs` (`enum Body`); `catalogue/kinds/structure.json` | No wall thickness, doors or columns can appear, whatever an agent does |
| The packer moves independent boxes (`Box4`), with a score for area, touching and outside walls. Nothing asks it to fill the floor or line up walls. | `trials/layout/packer/src/main.rs`; B0.16 report § 1 | Gaps, ragged outside, rectangles only |
| B0.16 says itself that none of the layouts "is a good plan yet". D-189 item 2 lists what B1.6 must add: filled floor, walls in line, templates, early refusal, several seeds. | `docs/records/B0/B0.16-report.md`; decision log | The method below is the answer to that list |
| In the trial's first brief the kitchen is asked at 15 m² and the bedroom at 17 m². | `trials/layout/cases.json`, case 1 | "Kitchens as big as bedrooms" comes partly from the **brief**, not the packer. Catalogue kitchen M is 2.7 × 3.6 (9.7 m²), bedroom M is 3.3 × 3.9 (12.9 m²) |
| In trial briefs, toilets and kitchens are marked `through: true`. In the core, `may_pass` lets people walk through any circulation, public, semi-private or service space; the common toilet is classed semi-private, the powder room public, the kitchen service. | `cases.json`; `planning/checks.rs`; `catalogue/spaces/types/residential.json` | A plan can pass the circulation check with a bedroom reached through a toilet or kitchen |
| Reachability rests on a shared edge of 0.9 m, not on a door. | `planning/checks.rs`, `DOOR_WIDTH` | "Reachable" means "a door could fit", not "there is a door" |
| `grid::propose` tries one bay width across and one along, on a 300 mm module. | `planning/grid.rs` | This is the source of the equal grid |
| The stored grid already takes a **list** of bay widths, a turn, and skewed and radial forms. | `arc.grid.spacing_across`, `.spacing_along`, `.form` | Unequal bays are possible now; partial lines, inserted lines and columns attached to lines are not |
| The wall trial gives six needs for walls, and whole-plan recomputation is fast (1,000 walls: 9.1 ms at the 95th percentile, native). | B0.16 report § 3 | Recompute everything on each edit; no clever caching needed |
| Plan step 5.2 (grid) comes before 5.4 (space layout). | `02-design-workflow.md` § 2.3 | For small buildings the two should be solved together (section D). The document needs an amendment |

**Conclusion (inference).** The largest gap is the model, not the search. Until walls, openings, columns and furniture are objects in the core, no agent or solver can produce a real plan.

---

## A. How professional tools work

| Tool | What is documented | Source |
| --- | --- | --- |
| **Revit: rooms** | Walls are the source; rooms are computed inside room-bounding elements. Walls and columns bound by default. Separation lines close open-plan rooms. Area is measured to the wall finish face by default, or to the wall centre, core face or core centre. | [S] https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-9348929C-18CA-40AC-BB64-71D01CC52F2B.htm |
| **Revit: wall line** | Each wall has a location line: wall centre, core centre, finish face outside or inside, core face outside or inside. | [S] https://help.autodesk.com/cloudhelp/2020/ENU/Revit-Model/files/GUID-F26DB6DA-A0EC-424D-B656-3BDF47607F4F.htm |
| **Revit: joins** | Butt by default; miter or square-off on request; a wall can be told not to join. | [S] https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-6B18982C-1FBA-4E5C-AE30-6FAE4022CE35.htm |
| **Revit: doors** | Hosted by a wall. Moving one to another wall is a named action, "Pick New Host". | [S] https://help.autodesk.com/cloudhelp/2015/ENU/Revit-Model/files/GUID-9958015A-2449-4EA0-804C-E561C3D24D6B.htm |
| **Revit: column to grid** | "Moves With Grids" ties a column to the grid; the column can still be moved by itself. **The tie runs one way: grid moves column.** | [S] https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-8B484FA9-1657-4EA7-BCB5-955BC96B6CFF.htm |
| **Revit: weak spot** | Users report off-centre columns not following their grid, or being tied to the wrong lines. | [S] https://forums.autodesk.com/t5/revit-structure-forum/columns-are-not-moving-with-grids/m-p/6357034 |
| **Archicad: zones** | Made by inner edge, by wall reference line, or drawn by hand. Hand-drawn zones serve early space planning. A wall can be set to have no effect on zones. | [S] https://help.graphisoft.com/AC/28/INT/_AC28_Help/040_ElementsVB/040_ElementsVB-137.htm |
| **Archicad: grid** | A grid system can place dimensions, beams and columns at crossings; single grid elements stay editable. | [S] https://help.graphisoft.com/AC/28/INT/_AC28_Help/070_Documentation/070_Documentation-52.htm |
| **Vectorworks** | Works both ways: walls from spaces and spaces from walls. Net area to inside faces; gross to the outside of outer walls and the centre of inner walls. Grid lines can be placed one by one anywhere. | [S] https://app-help.vectorworks.net/2024/eng/VW2024_Guide/Spaces/Space_settings.htm , https://app-help.vectorworks.net/2022/eng/VW2023_Guide/Annotation2/Structural_grids.htm |
| **Snaptrude** | Programme from a spreadsheet; adjacency as strong, indirect or restricted; department bubble diagram. I found no public explanation of how it places walls or columns. | [S] https://www.snaptrude.com/product-releases/3-28-0 , https://www.snaptrude.com/product-releases/3-44-0 |
| **Finch** | Fills an empty unit with a **ranked plan from a library**, adapted to fit. Scores: adaptivity, graph rules (area, passage width, room width) and daylight. The user marks which walls admit daylight or an entrance. | [S] https://docs.finch3d.com/docs/units/generate-unit-plan |
| **TestFit** | Unit database and unit editor; odd-sized units are hard because the others must still line up with the structural grid. | [S] https://testfit.io/blog/2018/06/25/definitely-units |
| **Hypar** | Two steps: zone functions make space boundaries; layout functions furnish each boundary (open office, private office, meeting, pantry and so on). HyparSpace is MIT (licence file read). | [R] https://github.com/hypar-io/HyparSpace |
| **qbiq** | Takes a shell plan, returns several test fits with figures for efficiency, privacy and daylight; validated by in-house architects. | [S] https://qbiq.ai/capabilities/space-planning |
| **Maket** | Inputs are room sizes and adjacency; exports PDF and DXF. | [S] https://www.maket.ai/faqs |
| **Autodesk Forma** (public pages only) | Building Design creates and edits plans with automations, custom unit layouts and a tracked unit mix; an experimental layout explorer uses trained models. | [S] https://www.autodesk.com/products/forma-building-design/overview , https://adsknews.autodesk.com/en/news/building-layout-explorer-in-autodesk-forma/ |
| **Planner 5D** | Room first: pick a shape, drag corners or walls, type a wall length, add partitions. | [S] https://support.planner5d.com/en/articles/7210615-how-to-resize-a-room |
| **ArchitectAI** | I found no product of that exact name with documented floor planning. MyArchitectAI makes images, not measured plans. | [S] https://www.myarchitectai.com/architecture-generator |

**What to take from this (inference)**
1. **Two modes, one model.** Early on, rooms lead (fast). Once walls exist, walls lead and rooms are computed. "Make walls" is a one-way step that can be undone. Rooms keep name, type and identity (B0.16 need 3).
2. **Shared walls from the start.** Two neighbouring rooms refer to one wall. Moving it changes both. This is impossible with independent boxes.
3. **Library first, generator second.** Finch and TestFit, both commercial, start from real plans. Our own unit and room templates will give better plans sooner than free search.
4. **Our opening:** the owner wants a moved column to move its line. I found no mainstream tool documenting that direction.

---

## B. How architects plan

### B1. The order of decisions (inference, supported by the sources below)
1. Programme: who lives or works there, rooms, sizes, what must be near or apart.
2. Site: road side, entry, sun, wind, views, blind walls.
3. Zones: public, semi-private, private, service.
4. The **spine**: how people move from the door to every room. Choose this before sizing rooms.
5. Wet group and stair: fix them, because they repeat on each floor.
6. Rooms along the spine, main rooms on the outside walls.
7. Columns and walls together.
8. Doors, windows, then furniture as the proof.
9. Adjust dimensions; remove leftover space.

### B2. Principles with sources
- **Privacy gradient.** Common rooms near the entrance, bedrooms farther away; rooms largely convex without deep recesses. [R] Merrell, Schkufza, Koltun 2010: https://www.cs.princeton.edu/courses/archive/spring11/cos598A/pdfs/Merrell10a.pdf
- **Indian zoning.** Public (living, formal dining, foyer, guest), semi-public (family, study, courtyard), private (bedrooms, attached baths, pooja), service (kitchen, utility, servant, store). Entry runs gate, path, shoe area, foyer, living, bedrooms. No direct view from living into the bedroom corridor. Service route reaches the kitchen without crossing the living room. [S] https://www.studiomatrx.org/guides/space-planning-principles-india
- **Wet rooms.** Kitchen and utility adjacent; back-to-back plumbing; pooja kept apart from a toilet; no WC next to kitchen or dining. [S] same guide.
- **No WC opening directly into a kitchen.** "No such room shall open directly into any kitchen or cooking space". [R] NBC 2005 Part 3, cl. 12.4.4: https://law.resource.org/pub/in/bis/S03/is.sp.7.1.2005.pdf
- **Utility** off the kitchen, ventilated, with balcony access; **parents' room** with its own bath in joint families; **shoe storage** at entry. [S] https://www.studiomatrx.org/guides/programming-your-home-room-functions
- **Cross ventilation** needs openings on at least two sides; useful depth about five times ceiling height. [S] studiomatrx guide above.
- **Vastu** is an option the client switches on. It should be a scored preference that never beats a safety or access rule (matches plan row B1.6). The common example is pooja in the north-east. [S] https://www.designcafe.com/blog/home-interiors/how-to-choose-pooja-room-layout/

### B3. Legal and reference minimums

**Important:** the National Building Code 2016 (SP 7:2016) was **withdrawn on 30 April 2026** and replaced by SP 7:2026, "National Building Construction Standards". [R] Gazette: https://egazette.gov.in/WriteReadData/2026/272177.pdf (row "SP 7 : 2026 … SP 7 : 2016 … 30 April 2026"). I did not find the 2026 text on room sizes. The values below are from the freely readable **2005** edition, as reference only. The authority's rule sheet governs.

| Item | NBC 2005 Part 3 [R] | Clause |
| --- | --- | --- |
| Only habitable room | 9.5 m², width 2.4 m | 12.2.2 |
| Two rooms | One 9.5 m²; other 7.5 m², width 2.1 m | 12.2.2 |
| Kitchen with separate dining | 5.0 m², width 1.8 m (4.5 m² with a store) | 12.3.2 |
| Kitchen with dining | 7.5 m², width 2.1 m | 12.3.2 |
| Bathroom | 1.8 m², width 1.2 m | 12.4.2 |
| WC | 1.1 m², width 0.9 m | 12.4.2 |
| Bath and WC together | 2.8 m², width 1.2 m | 12.4.2 |
| Bath or WC opening | At least one wall to open air; opening 0.3 m² | 12.4.3 |
| Habitable height | 2.75 m | 12.2.1 |
| House stair | Width 1.0 m; tread 250 mm; riser 190 mm max; 12 risers a flight; headroom 2.2 m | 12.18 |
| Window area | Floor area × 1/10 dry hot, 1/6 wet hot, 1/8 intermediate, 1/12 cold; kitchen 25 % more | 15.1.2 |
| Daylight depth | No part counted as lit beyond 7.5 m from its opening | 15.1.2 note 2 |

A state table that cites NBC 2016 gives the same habitable, kitchen and bath values but a WC of 1.2 m². [S] https://indiankanoon.org/doc/116903645/ . So WC size must come from the rule sheet.

English comparison: single bedroom 7.5 m² and 2.15 m wide; double 11.5 m²; main double 2.75 m wide. Sizes were derived from furniture plus activity space, which is the method to copy. [R] https://assets.publishing.service.gov.uk/media/5a74a13de5274a410efd1266/03__140731__HSR_Supporting_Doc2_Space.pdf (2014 consultation draft)

### B4. Usual sizes for a mid-range Indian home
Keep the catalogue's own presets as the target; they are sensible. Add **ceilings and ratios**, which are missing (defaults, inference):

| Room | Target m² | Clear short side | Length : width | Cap |
| --- | --- | --- | --- | --- |
| Living | 16 to 27 | 3.3 m | up to 1.6 | Largest room in the home |
| Master bedroom | 13 to 19 | 3.3 m | up to 1.5 | |
| Bedroom | 10 to 14 | 3.0 m | up to 1.5 | |
| Kitchen | 6.5 to 11 | 2.1 m one-sided, 2.4 m two-sided | up to 2.0 | **At most 70 % of the smallest full bedroom unless the client asks** |
| Dining | 8 to 13 | 2.7 m | up to 1.6 | |
| Bath with WC | 3.2 to 5.5 | 1.5 m | up to 2.0 | |
| Passage | as needed | 1.0 to 1.2 m | none | Share of floor, section C4 |
| Pooja | 1.5 to 3.5 | 1.2 m | up to 1.5 | |
| Utility | 2 to 4.5 | 1.2 m | up to 2.5 | |

HouseBench uses a similar idea: kitchen, dining and balcony may not exceed the largest living room, and a bathroom may not exceed the largest bedroom. [R] https://arxiv.org/pdf/2612.01873

### B5. Furniture and clearances (mm)

| Room | Item size | Clear space | Source |
| --- | --- | --- | --- |
| Bedroom | Queen 1500 × 2000; king 1800 × 2000; side table 400 to 500; wardrobe depth 550 to 650 | 600 to 750 beside bed | [S] https://www.studiomatrx.org/utilities/furniture-size-chart |
| Bedroom, accessible | | 750 clear route from door to window; main double 750 on both sides and foot; other doubles one side and foot | [R] Approved Document M vol 1, 2.25: https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/540330/BR_PDF_AD_M1_2015_with_2016_amendments_V3.pdf |
| Wardrobe | | 900 to 1000 in front | [S] https://www.coohom.com/article/standard-room-size-in-india-essential-dimensions-for-every-home |
| Living | 3-seat sofa 1800 to 2100 long; coffee table 900 to 1100 | 400 to 450 sofa to table; 750 to 900 walkway | [S] furniture chart above |
| Dining | 4 seats 1200 to 1400 long; 6 seats 1500 to 1800 | 750 behind chair; 813 where nobody passes behind | [S] chart; [R] NKBA below |
| Kitchen | Counter 600 deep, 800 to 900 high | Work aisle 1067 (one cook), 1219 (two); walkway 914 | [R] NKBA: https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf |
| Kitchen triangle | Total up to 7.9 m; each leg 1.2 to 2.7 m; no main route through it | Landing 305 and 381 beside hob; 381 by fridge; 4013 total counter front | [R] NKBA for landings and counter; [S] for the triangle |
| Appliances | Hob 600 to 900 wide; washing machine about 600 square (the exact size is my assumption); fridge niche 700 to 1000 wide, 650 to 750 deep | 70 behind machine; 50 to 75 beside fridge | [S] https://www.homestyler.com/article/optimal-kitchen-dimensions-and-ergonomic-design , https://ao.com/help-and-advice/guides-and-advice/measurement-guides/washing-machine-and-washer-dryer |
| Bath | WC about 400 × 700; basin 500 × 400; shower 900 × 900 (defaults, inference) | 600 to 750 in front (default, inference) | confirm with the owner |

The NKBA counter total (4.0 m) is American and large. For a small Indian kitchen use 2.4 to 3.0 m as the minimum (inference).

**Licence note.** Neufert and Time-Saver Standards are copyright works. Copies on the web are not a licence. Do not copy their tables or drawings. Single dimensions are facts, but build our table from our own measurements, makers' data and open documents, each with its source. NKBA's PDF and BIS standards are also copyright: cite, do not reproduce tables. UK government documents are normally under the Open Government Licence; check each (from memory, not verified).

### B6. Small offices
Hypar's split fits: first zones and aisles, then furnish each room from a template. Programme order: reception near entry; meeting rooms reachable without crossing the work area; open work area on daylight; toilets, pantry, server and stair grouped (inference). The catalogue's office types already cover this.

---

## C. Algorithms

### C1. What exists

| Approach | What it gives | Limit | Source |
| --- | --- | --- | --- |
| Squarified treemap | Fills the floor with good proportions, instantly | Ignores adjacency; corridors are added afterwards and waste space | [S] Marson and Musse 2010; criticised in Mirahmadi and Shami: https://arxiv.org/pdf/1211.5842 |
| Constrained growth | Rooms grow from seeds on a grid, including L shapes; always inside | Ragged results, weak control of sizes | [S] Lopes et al. 2010: https://publications.graphics.tudelft.nl/papers/584 |
| Stochastic search on **shared walls** | Moves: slide a wall, swap rooms. Costs: access, dimensions, floor, shape. Rooms are rectilinear. About 35 s on a 2010 computer | Depends on cost weights | [R] Merrell et al. 2010 (link in B2) |
| Mixed-integer quadratic programming | Rooms as sets of rectangles; size, position, adjacency, outline; works hierarchically up to offices and malls | Needs a strong solver; I could not read the full paper | [S] Wu et al. 2018: https://diglib.eg.org/handle/10.1111/cgf13380 |
| Graph to dimensioned plan | From adjacency graph to several distinct rectangular plans; sizes by linear optimisation with minimum width and ratio range | Adjacency graph must be suitable; no open licence found | [S] https://arxiv.org/abs/2008.01803 , https://arxiv.org/pdf/1910.00081 |
| Evolution with local search | Rooms **and openings** on several levels | Slow, many weights | [S] Rodrigues et al. 2013: https://estudogeral.uc.pt/handle/10316/27167 |
| Trained generators | Plausible pictures | Only 16 % of specialised generators' plans connect the entrance to every room; general language models reach 93 % | [R] HouseBench (link in B4) |

HouseBench matters for our agents. It also finds circulation is the weakest dimension of specialised generators, and that models adding doors **by rule** score better on circulation (2.17) than models that learn to place them (1.20). That supports our rule: the model chooses, code places.

### C2. Recommended combination
**Plan patterns, a shared-wall tree, exact dimensioning, then code-placed openings and furniture.** All in Rust, whole millimetres, fixed seed.

1. **Check the brief first.** Sum areas plus 10 to 15 % for walls (default) plus circulation. Count rooms that need an outside wall against available outside length. Refuse or ask with a reason before any search (D-189 item 2c).
2. **Choose a circulation pattern.** Small library: central hall; short passage; L passage; living room as hub with private passage; stair hall; double-loaded corridor for units; racetrack for small offices. The agent or the seed picks two to four to try.
3. **Arrange rooms as a cutting tree.** Each cut is one wall line across part of the floor. Leaves are rooms; the spine is a leaf too. The floor is filled by construction, and walls line up by construction. Search by swapping leaves, turning a cut, or moving a branch.
4. **Leave the rectangle.** Three controlled moves (inference): (a) join a leaf to part of its neighbour to make an L; (b) notch a room for a bath, wardrobe or shaft; (c) open the wall between living and dining. Limit: at most 6 corners for a habitable room, each leg at least its minimum width. L-shaped **outlines** are first split into two or three wings.
5. **Dimension exactly.** For a fixed tree, widths are distances between wall lines. Minimum clear widths plus wall thickness are difference constraints, solved by longest path in whole numbers. Then improve areas by moving one line at a time through allowed positions (50 mm step, then column and brick preferences). No new library is needed and every computer gives the same answer.
6. **Fit structure** (section D) and repeat step 5 with column positions as preferences. Two or three rounds, fixed count.
7. **Place doors** by rule: entry first, then along the spine, hinge near a corner with a 100 to 150 mm nib, swing into the room against a wall, no swing clash. **Windows** on outside walls: area from the rule sheet, clear of columns and wardrobes.
8. **Place furniture** from room templates: anchor the main item, try each wall, each mirror, check clearances and door swings. Failure sends a message back to step 5: "needs 150 mm more width".
9. **Judge** with separate code. Keep the best few that truly differ (different pattern or different spine, not a 100 mm change).

**Why this and not better boxes.** Filling the floor, sharing walls and lining up become facts of the representation. In the packer they would be extra penalties fighting each other.

**What becomes of the packer (D-189).** The decision stands: our own solver, in the core. Its seeded chance, fixed work count and independent judge are reused. Its free boxes are replaced. Keep it for loose arrangements and as a comparison on the nine cases. This changes how B1.6 is built, so it needs a decision record.

**Large repeated floors** (the failed 27-room hotel) come from unit and corridor templates, not search.

### C3. Libraries

| Library | Licence | Use |
| --- | --- | --- |
| None beyond those present (`geom2d`, i_overlay, rstar) | already in | **Recommended start** |
| microlp, pure Rust, runs in WebAssembly, small MILP | Apache-2.0 [S] https://github.com/Specy/microlp | Later, if exact area fitting is wanted. Uses floating point, so repeatability must be tested |
| good_lp, a front end to solvers | MIT [S] https://docs.rs/crate/good_lp | Only with microlp |
| kasuari, Cassowary constraint solver | MIT or Apache-2.0 [S] https://docs.rs/crate/kasuari/0.4.4 | Possible for live dragging with locked dimensions |
| petgraph | MIT or Apache-2.0, already read for B1 | Optional; our graphs are small |
| HiGHS | MIT, already read for B1 | C++, so server only; not needed now |

No GPL library is needed anywhere.

### C4. Data sets

| Data | Licence | Use for us |
| --- | --- | --- |
| Swiss Dwellings | **CC BY 4.0** [R, Zenodo record] https://zenodo.org/record/7788422 | Yes, with credit: real statistics for door counts, depth, corridor share. Swiss habits, not Indian |
| Modified Swiss Dwellings | **CC BY 4.0** [R, 4TU record] https://doi.org/10.4121/e1d89cb5-6872-48fc-be63-aadd687ee6f9 | Yes, same |
| ResPlan, 17,000 plans | Data CC BY 4.0, code MIT [R] https://arxiv.org/pdf/2508.14006 | Caution: taken from property listings; has a takedown process |
| RPLAN, 80,000+ | "Custom (research)" per the ResPlan paper's table [R] | **No** for a paid product |
| CubiCasa5K | CC BY-NC-SA 4.0 per the same table [R] | **No** |

Use data only to calibrate measures, not to train, in this phase. The best set for India is **the owner's own plans**: 15 to 30, marked up by us (inference).

### C5. Measures a separate judge can compute

Two levels. **Must** = the plan is not shown as finished. **Score** = ranks options. This follows the owner's rule that checks are notes, not blocks, for a person's own drawing: a person may always keep a plan. The Must level applies only to what **our generator** offers.

| # | Measure | How computed | Threshold | Source |
| --- | --- | --- | --- | --- |
| 1 | Reachability | A 0.6 m disc moves through real door openings from the entrance | **Must** 100 % | 0.6 m disc: [R] HouseBench |
| 2 | No trespass | Bedroom after coming home, bedroom to bath, kitchen to dining, without crossing a bedroom, bath or kitchen | **Must** 100 % | [R] HouseBench tasks; kitchen added by me |
| 3 | No overlap, no gap | Rooms + walls + shafts = floor area | **Must** within 0.01 m² | inference |
| 4 | Minimum area and width | Clear, face to face | **Must**: rule sheet | B3 |
| 5 | Usable shape | Opening of the room by a 1 m square covers it | **Must** | [R] HouseBench |
| 6 | Furniture fit | Required set placed with clearances | **Must** for the basic set; Score for generous | B5 |
| 7 | Door conflicts | Swing areas against each other, furniture, columns | **Must** 0 | inference |
| 8 | Window area | Glazed area ÷ floor area | **Must**: rule sheet (reference 1/10 to 1/6). HouseBench uses 1/7 | [R] NBC 2005; HouseBench |
| 9 | Daylight depth | Farthest point from the window | Score; flag beyond 7.5 m | [R] NBC 2005 |
| 10 | Privacy depth | Doors from entrance: bedroom minus living | Score; at least +1 | principle [R] Merrell; number is a default |
| 11 | Views into private rooms | Share of bedroom or WC seen from public rooms with doors open | Score; aim under 10 % (default) | method [R] HouseBench |
| 12 | Circulation share | Passage, lobby and hall ÷ carpet area | Score; homes 6 to 14 %, flag over 18 % (default) | **No source found**; calibrate on Swiss Dwellings |
| 13 | Directness | Walking path ÷ straight line | Score; lower is better | [R] GFLAN: https://arxiv.org/pdf/2512.16275 |
| 14 | Proportion | Long side ÷ short side | Score; table B4 | default |
| 15 | Size order | Living ≥ master ≥ bedroom > kitchen > bath | Score; kitchen over the cap is flagged | partly [R] HouseBench |
| 16 | Wet grouping | Number of separate wet groups; offset between floors | Score; homes 1 to 2 groups, shafts stack within 300 mm | default |
| 17 | Wall alignment | Length on shared lines ÷ total inner wall length; number of jogs under 300 mm | Score; aim 80 %; jogs 0 | default |
| 18 | Column fit | Columns hidden in walls or corners ÷ all; none in openings or routes | **Must** 0 in openings; Score aim 90 % | default |
| 19 | Cross ventilation | Rooms or the home open on two sides | Score | [S] studiomatrx |
| 20 | Spans | Share of beams within the comfortable range | Score; section D | D |

**Validation.** HouseBench's judge reached 87.2 % agreement with the human majority, against 67.7 % for similarity to a reference plan. [R] Do the same in small: the owner compares 30 pairs, and the judge should agree with at least 24 (default).

The judge must share no code with the generator, as in B0.16. Show the owner measures, never one bare total.

---

## D. Structure and a grid that follows it

### D1. Rules an architect uses for a first layout

| Topic | Rule of thumb | Source |
| --- | --- | --- |
| Order of placing | Four outer corners; every wall junction; off door and window openings; split long spans; then stair walls and water tank | [S] https://www.comaron.com/blog/column-layout-house-construction-2026-position-spacing-grid-lines |
| Spacing | Houses 3.0 to 4.9 m; open hall or shop 4.9 to 6.1 m; above about 4.5 m clear the beam depth needs a check | [S] same page |
| Hiding columns | Width equal to wall thickness, column inside the wall | [S] same page |
| Direction | Deeper face along the beam with most load; width matched to wall. Architect and engineer agree where these conflict | [S] https://www.studiomatrx.org/guides/understanding-column-layout-drawings |
| Beams | Every column line becomes a beam line | [S] comaron |
| Vertical | Columns stack. Columns that "hang or float on beams" break the load path | [R] IITK-BMTPC Tip 6: https://www.iitk.ac.in/nicee/EQTips/EQTip06.pdf |
| Plan shape | Simple plans do well; L, U, H, + plans suffered; an L can be split by a separation joint | [R] same Tip 6 |
| Open ground storey | Parking storeys without walls are dangerous; avoid sudden loss of stiffness | [S] Tip 21: https://ddma.delhi.gov.in/sites/default/files/ddma/EQT/eqtip21.pdf |

### D2. Preliminary sizes (always labelled "first size, for the engineer")

| Item | Rule | Source |
| --- | --- | --- |
| Beam and slab deflection | Span ÷ effective depth: cantilever 7, simply supported 20, continuous 26, up to 10 m, before modification factors | [R] IS 456:2000 cl. 23.2.1: https://law.resource.org/pub/in/bis/S03/is.456.2000.pdf |
| Two-way slab, short span up to 3.5 m, light load | 35 simple and 40 continuous, × 0.8 for Fe 415, so 28 and 32 | [S] cl. 24.1; the scan was not readable there |
| One-way or two-way | Long ÷ short above 2 is one-way | [S] https://www.studiomatrx.org/guides/roof-slab-drawings-explained |
| Beam depth, practice | Main beam about span/12, secondary about span/15 | [S] https://www.scribd.com/document/413700206/Rule-of-Thumb |
| Beam shape | Width at least 200 mm; width ÷ depth preferably over 0.3; depth at most a quarter of clear span | [R] IS 13920:**1993** cl. 6.1: https://law.resource.org/pub/in/bis/S03/is.13920.1993.pdf |
| Column, 1993 edition | At least 200 mm; 300 mm where beam spans exceed 5 m or unsupported height exceeds 4 m; short ÷ long preferably at least 0.4 | [R] cl. 7.1 |
| Column, 2016 edition | **Sources disagree.** One: 300 mm for more than two storeys in Zones III to V, else 200 mm, and 15 × beam bar. Others: the larger of 300 mm and 20 × beam bar | [S] https://infralens.in/code/IS-13920-2016/clause/7-1 against https://infralens.in/code/IS-13920-2016 |
| Plan irregularity | Software checks re-entrant corners at 15 % of the plan dimension | [S] https://docs.bentley.com/LiveContent/web/STAAD.Pro%20Help-v13/en/GUID-7B168567-0A0C-4295-B14A-64E6F955E956.html |

**Worked example.** A 4.5 m continuous beam: 4500 ÷ 26 = 173 mm is only the deflection floor; span/12 gives 375 mm, so start at 230 × 375 or 400. A 3.5 m short-span two-way slab: 3500 ÷ 32 = 109 mm effective, so about 125 to 150 mm overall.

**A conflict to put to an engineer.** 230 mm columns hidden in 230 mm walls are common, but all the 2016 readings point to 300 mm in many taller buildings in Zones III to V. Then columns project 70 mm from a 230 mm wall. Default (inference): offer 230 mm only for two storeys or fewer, otherwise 300 mm with the projection put in the less visible room. Confirm against the edition of IS 13920 and IS 1893 in force; I could not read current texts, and editions may have changed.

### D3. What stays with a licensed structural engineer
NBC 2005 makes the structural engineer a distinct professional with stated qualifications and asks for structural plans, details and calculations signed by an engineer or structural engineer before the second-stage permit (Part 2, and Annex A-2.3). [R] https://law.resource.org/pub/in/bis/S03/is.sp.7.1.2005.pdf . The 2026 text and the UP bye-law wording must be checked.

- **The application may propose:** column positions, direction, first sizes, beam lines, slab span direction, and warnings.
- **Only the engineer decides:** final sizes, steel, concrete grade for design, foundations, soil, seismic design and detailing, shear walls, floating or transfer columns, removal or movement of a column after design, cantilever safety, safety certificates.

This agrees with `08-agents-context-and-audit.md`: "the profile proposes, a structural engineer accepts".

### D4. How real drawings show the grid
- Lines lettered one way, numbered the other, each ending in a bubble; a column's address is B-3. Lines are **centre lines, not faces**; spacing is given centre to centre. [S] studiomatrx column guide.
- For a 230 × 450 column centred on the line, 115 mm is marked each side one way and 225 mm the other. [S] comaron.
- For an outer column flush with the wall face, the column sits **off** the line. The drawing dimensions line to both column faces, for example 115 and 335 (inference; I found no Indian source stating this).
- Practical display (inference): overall dimension outside, bay string inside it, offsets at the column. Column mark (C1) is a type, listed in a schedule.

### D5. Recommended grid model
**The grid is a result of the columns, kept as named lines a person can also edit.**

```
GridLine { id, label, label_locked, family (direction), position, extent: whole | from..to,
           role: main | secondary, bubble: start|end|both|none, locked }
Column   { id, line_a, line_b, offset [x, y], size, rotation, from_level, to_level, locked,
           status: proposed | accepted_by_engineer }
```

- **Unequal:** each line has its own position. Bay widths are computed, not stored. Existing `spacing_*` lists convert without loss.
- **Close together:** two lines 300 to 1000 mm apart are allowed. Bubbles move apart on the drawing by an elbow, which Revit does too [S] https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-BF2EB9CD-3547-4694-BEFA-2DCCC449FB13.htm .
- **Partial:** a line runs only where its columns and beams run.
- **Not square:** each family has a direction; a second wing can have its own family.
- **Labels:** a line inserted between 2 and 3 becomes 2A. Nothing is renumbered unless asked, since drawings and comments refer to labels.

**Moving a column** (owner's rule):

| Action | Result |
| --- | --- |
| Drag column | Its line moves with it, and so do the other columns on that line. A shaded preview shows all of them, and the spans that change, before release |
| Drag with a modifier key | Only this column moves, up to 300 mm (default); stored as an offset from its line |
| Same, farther | The application offers a new partial line |
| Drag a line | All its columns move; offsets stay |
| Lock a line or column | Others adjust, or the move is refused with the reason |

Walls do not move with a column silently. Walls lying on the line are offered as "move walls too", shown in the preview.

### D6. Deriving the columns
1. Candidates: outer corners, wall junctions, wall ends, points along long walls.
2. Remove candidates in openings, routes, or rooms marked column-free (`conflicts` already does the last).
3. Group candidate x and y positions within 150 mm into lines; prefer lines with many candidates and long walls.
4. Choose the fewest columns so that every outer wall and main inner wall has support, each span is within limits (target 3.0 to 4.5 m; flag over 5.0 m; avoid under 2.0 m; defaults), and slab panels are mostly below 4.5 m on the short side.
5. Nudge walls up to 150 mm where that removes a line or hides a column. The dimensioner decides; areas are checked again.
6. Test on every floor: a column must run from foundation to top. Choose one set for all floors, not one per floor.
7. Add beams on lines, secondary beams under long inner walls and around sunken toilets, then stair and lift openings.

Research supports the idea but gives no ready code: Shaw et al. derived columns for orthogonal plans by sweep line and evolution; Herr and Fischer worked on column and beam patterns for concrete buildings in China. [S] https://link.springer.com/chapter/10.1007/978-981-99-8405-3_5 , https://scholar.xjtlu.edu.cn/en/publications/generative-column-and-beam-layout-for-reinforced-concrete-structu/

**Which comes first?** Houses and small flats: rooms first, columns derived, then adjusted together. Offices, parking below flats, and repeated units: grid first, because parking bays and open floors rule (inference; TestFit's remark on odd units supports it). `propose` stays useful for that second case if it may return unequal bays.

---

## E. The three agents

Common rules: an agent sends **intent and choices**, never coordinates as truth. Every change is a command on a branch with a preview. Anything a person locked stays. The agent reports what it tried, the measures, and what it could not solve. At most four rounds per request (default).

### E1. Floor planner
- **Inputs:** programme, rule sheet, outline and levels, entry side and road, north, blind walls, stair and wet positions below, client options (Vastu, joint family, servant room), locked items.
- **May decide:** circulation pattern; zone placement; adjacency weights; which rooms are open to each other; target sizes within the range; which options to show.
- **May not decide:** legal minimums, exits and stair provision (the plan keeps this with a person), areas, whether a check passed.
- **Tools needed:** `brief.check`, `plan.propose(pattern, weights, seed, count)`, `plan.adjust(room, wish)` such as "wider by 300" or "swap with", `wall.move`, `room.join`/`split`, `opening.place`, `plan.judge`, `plan.compare`.

### E2. Interior planner
- **Inputs:** rooms with faces, doors, windows, columns; who uses the room; furniture catalogue with sizes and clearances; kitchen habits; accessibility wish.
- **May decide:** template per room (bed wall, kitchen form: one-wall, L, parallel, U), door hinge side, wardrobe position, optional pieces, style.
- **May not decide:** moving walls or columns. It raises a request with the amount needed, and the floor planner or a person answers.
- **Tools needed:** `furnish.propose(room, template, seed)`, `furnish.place`, `furnish.check`, `kitchen.layout`, `bath.layout`, `opening.flip`, `room.request_change`.

### E3. Structural layout assistant
- **Inputs:** plans of **all** floors, walls, openings, column-free rooms, seismic zone, storeys, parking, locked columns, engineer's comments.
- **May decide:** proposed column places and direction, line positions and extents, beam lines, slab direction, first sizes **from the core's table**.
- **May not decide:** anything in D3. Results carry "first layout, not for construction" until an engineer accepts; acceptance records name and role.
- **Tools needed:** `columns.propose(all_levels, limits, seed)`, `column.move(mode)`, `gridline.add`/`move`/`trim`/`label`, `beams.propose`, `presize`, `structure.check`, `columns.conflicts`.

### E4. Checks that must be code, never the model
Areas, clear widths and thicknesses; overlap and gaps; reachability through real doors; door swings; furniture clearance; window area and daylight depth; rule sheet values; spans, first sizes, columns stacked on all floors; columns in openings; grid labels unique and every column on its lines; same input and seed give the same plan. The model may **explain** a result, never state one that no tool returned.

### E5. Order between them
Floor planner proposes, structural assistant derives columns, core re-dimensions, interior planner tests furniture, judge scores, floor planner repairs or reports. A conflict the rules cannot settle goes to the person with two options and their effects, for example "column at the jamb, door 200 mm narrower" or "span 5.2 m, deeper beam".

---

## F. Building order

| # | Part | Proof that it is done |
| --- | --- | --- |
| 1 | **Model:** walls on a shared-wall graph with thickness and reference line; openings hosted by wall and distance; columns; furniture; rooms computed from walls | The six needs of B0.16 § 3 pass; net areas to the face match hand work |
| 2 | **Truthful checks:** reach through real doors; no route through toilet or kitchen; kitchen cap; brief check. **The route rule is D-102 item 2, so changing it needs a decision record and the owner's approval** | Known bad plans fail, known good plans pass |
| 3 | **Judge** with the measures of C5, and 12 to 15 hand-drawn reference plans approved by the owner | Reference plans score above today's packer results |
| 4 | **Grid lines and columns** as in D5, with the move rules | Move a column, its line follows; offset, partial and close lines survive save and undo |
| 5 | **Layout engine:** patterns, cutting tree, dimensioning, L shapes, doors, windows | Cases 1 to 6 filled, no gaps, all Must measures pass; same answer on Windows, Linux and browser |
| 6 | **Furniture and kitchen or bath templates** | Basic set fits in every room of the reference plans |
| 7 | **Column proposal** joined with the dimensioner, all floors | No column in an opening; at least 90 % hidden; stacked |
| 8 | **Agents** with the tools of section E | Agent plans never beat the checks by wording; owner compares pairs |
| 9 | **Unit templates and corridors**, small offices, hotel floor | Case 8 solved from templates |

Parts 1 to 4 already make hand drawing much better, before any generator. Parts 2 and 3 come early so that progress is measured, not felt. Parts 1, 4 and 5 touch B2.2, B2.3, B2.9, B1.4 and B1.6, so the order in `12-phases-and-packages.md` must be reconciled.

## G. Risks and open points
1. **Code editions.** SP 7:2016 is withdrawn. Any sentence in the product that says "NBC 2016 minimum" needs review. I did not obtain the 2026 room sizes, nor the current IS 13920 and IS 1893.
2. **Liability.** A neat column layout looks final. Label it on screen, in prints and in exports.
3. **Sameness.** A cutting tree can give similar plans. The pattern library, L moves and a difference test reduce this. Some good plans, such as pinwheels, cannot be made by straight cuts (known property, from memory); add two or three as fixed patterns.
4. **Weights.** A score can be satisfied by an ugly plan. Hence Must rules, reference plans and the owner's pair test.
5. **Defaults without source:** circulation share, privacy and alignment numbers, kitchen cap, bath fixture sizes, column tolerances.
6. **Weak sources.** Indian practice figures come mainly from two commercial guides read through digests. An Indian architect (the owner) and a structural engineer should confirm B4, B5 and D1.
7. **Time limits.** No timing of the new method exists. Measure early in part 5; stop on a work count, not a clock, to stay repeatable.
8. **Not found or not read:** Wu 2018 in full; RPLAN's own terms; Snaptrude's, qbiq's and Maket's inner methods; an Indian source for flush-column dimensions.
