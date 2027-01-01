# Code inventory of Arcazar BIM Studio, for the next work packages

Read at commit 37c9f3d2 (main, clean), 2027-01-02. By reading only: no test suite was run, nothing in the repository was changed. Paths are relative to `C:\Users\arpra\claude-api-apps\apps\Arcazar_BIM_App`. Items marked (inferred) follow from the code but were not tried in the running application.

UI words differ from model words: block = "element", space = "room" (`object.rs:595 in_words`).

---

## 1. Model core (crates/core-model, crates/core-api)

### 1.1 Entry points
- Everything passes as JSON through `core-api` `Project` (crates/core-api/src/lib.rs:361-1126): `open, opened, apply, submit, undo, redo, query, display, state_hash, save_state, branch`. Stateless: `engine, rules, accepts, params_hash, check_layers, standard_bundle, preview_layers, run_script`.
- Browser mirror: crates/core-wasm/src/lib.rs:19-274. Server mirror: crates/core-py (pyo3).
- `enum Command` command.rs:460; names `COMMANDS` registry.rs:13 (47); `REBASABLE` registry.rs:75.
- Versions: `rules.attach`, `rules.update` v3; `block.add, sketch.promote, rules.govern, programme.set, site.set_plot` v2; the rest v1. Schemas: crates/core-model/schema/commands/*.json.
- **Adding a command touches**: payload struct, `Command` enum, `COMMANDS`, `read`, `argument_schemas` (a unit test enforces it), schema file, agent label in services/api/src/api/agents/tools.py, generated TypeScript and Python types, and usually `apps/web/src/state/actionLog.ts` and `agents/words.ts`.

### 1.2 Commands and payload fields (`?` = optional)
Project
- `project.set_info` {name, units, number_format{decimals, grouping}}
- `project.set_stage` {stage P0..P13}; `project.set_drawing_scale` {scale?} (person only, 1:10 to 1:50,000)
- `project.upgrade_catalogue` {catalogue_version, office?, project?, preview} (person only)

Site
- `site.set_location` {latitude, longitude, north_angle}
- `site.set_plot` {outline[[x,y,bulge]], edges[{role, road_width?}], entry?{method trace|sides_angles|bearings|dxf, misclosure, closing, source_units?, rotation?}, from_edges?}
- `site.set_edge` {index, role, road_width?}; `site.set_front` {edge, road_width?}; `site.set_side` {edge, role?, road_width?}; `site.set_bend` {vertex, joined?}

Masses, levels, sketches
- `zone.add` {id, parent, name, use}
- `block.add` {id, parent, name, footprint: box{centre,width,depth,rotation} | free{outline}, floors, floor_height, base_level}
- `level.add` {id, parent, name, elevation}
- `space.add` {id, parent, name, target_area?} (a room without an outline)
- `sketch.add` {id, parent, label, target_area?, shape: box{centre,width,depth,rotation,floors?,floor_height?} | bubble{centre,area} | free{outline,floors?,floor_height?}}
- `sketch.promote` {id, kind, level?, space_type?}

Any object
- `object.set_parameter` {id, name, value}; `object.transform` {id, move?, rotate?, size?{width,depth}, with_contents?}
- `object.set_outline` {id, outline}; `object.reparent` {id, parent}; `object.delete` {id}
- `object.set_properties` {lines[{element, property, value, seen_at, by?}]}
- `property.define` {id, label, type, unit?, values?, min?, max?, kinds, required_from?}; `property.retire` {id}; `property.confirm` {lines[{element, property}]}; `lod.set_target` {scope, level?}

Programme, rooms, grid
- `programme.set` {programme?{template?, circulation, rows[Row]}, continues?[row?]}
- `adjacency.set` {a, b, relation?} (space types, not rooms)
- `space.place` {id, level, type, name, outline} (layout.rs:24); `space.reshape` {id, outline} (:42)
- `grid.set` {id, block, origin[2], across[], along[]} (layout.rs:53)
- `space.link` {id, fulfils?{row, type}, aligned_to[{grid, axis, index}]} (links.rs:44)

Rules (rules.rs:161-279)
- `rules.attach` {sheet, authority?}; `rules.govern` {sheet?, authority}; `rules.update` {sheet}; `rules.detach` {}
- `rules.set_facts` {facts{area_class?, side_two[], layout?, building_type?, circle_rate?}}
- `rules.confirm` {key, name, date}; `rules.correct` {key, row?, value, name, date, note?}; `rules.restore` {key, value}; `rules.mark_unverified` {key}
- `rules.answer` {question, reading?, answer, source, name, date, figures[]}

Views and layers (kept.rs:148-216)
- `view.set` {key, name?, place?, settings}; `view.delete` {key}; `view.add_section` {id, through, way}; `layer.lock` {layer, locked}; `layer.keep_set` {name, states?}

### 1.3 Queries (core-api/src/lib.rs, `QUERIES` near :55, match :513-1041)
- Model: object, children, site, site.sides, site_totals, history, pin, kind_definitions, steps, elements, readiness, show, read, element_properties, read_property, definitions, project, options
- Rooms and grid: space, grid, grid.start, grid.propose, planning.conflicts, planning.snap, planning.snap_move, layout.check, adjacency.score, links, fingerprints
- Programme: templates, space_types, relations, programme.from_template/totals/comparison/read_table/difference/table
- Drawing: drawing, view.drawing, view.plan, views, layers, annotations.sheet, annotations.plan, report_data
- Massing and options: massing.met, massing.look, massing.propose, proposal.shapes, proposal.difference
- Rules: rules.load/resolve/envelope/permissible/room_minimum/check/results/governing/update_preview/table; stateless place/questions/pack in rule_questions.rs

### 1.4 Element kinds actually modelled: six (`object.rs:505 enum Body`)
- Zone{name, use}; Block{name, footprint Box|Free, floors, floor_height, base_level}; Level{name, elevation, floor: Option<u32>}; Space{name, target_area?, outline?, fulfils?, aligned_to[]}; Grid{name, origin}; Sketch{label, target_area?, shape Box|Bubble|Free}
- Parents (command.rs, near :683): zone to site; block to site|zone; level to block; space to level; grid to block; sketch to site|block|level.
- Limits: floors 1..1000, floor height above 0 and up to 100 m.
- Catalogue 2.5.0 (crates/core-model/catalogue/kinds/*.json) **defines but does not model** (`"modelled": false`):
  - architecture 17: wall, curtain_wall, projection, roof, ceiling, stair, ramp, lift, escalator, railing, door, window, opening, covering, furniture, casework, specialty_equipment
  - grids-and-cores 4: grid, grid_line, shaft, core (grid is flagged false although `Body::Grid` exists)
  - structure 6: column, beam, truss, bracing, slab, foundation; site 4: site_work, parking_bay, planting, terrain
  - services: electrical 10, fire 4, HVAC 5, plumbing 9
- So properties, IFC class and LOD steps for walls, doors and columns exist already; geometry, command and storage do not.

### 1.5 Levels
- Made with the element (`block.add`, `sketch.promote` v2), levels.rs. Identity = first 32 hex digits of SHA-256 of `<block>/level/<i>`; elevation = base_level + i x floor_height; names "Ground", "Level 1"...
- **Every floor has the same footprint and the same height.** No step-backs, no per-floor height.
- A made level can only be renamed; anything else is refused ("comes from the element's floors; change the floors instead"). Removing a floor that holds rooms is refused.
- No basement from an element (floors start at 0). `level.add` makes free-standing extra levels.
- **Levels belong to one element; there is no shared building storey.** Only the view list gathers levels of several elements at one height (views.rs, `View.levels`, `level_up`).

### 1.6 Derived figures (derived.rs:225 `regenerate`)
- Block: footprint_area; built_up_area = footprint x floors; height = floors x floor_height.
- Site: plot_area, plot_perimeter, built_up_area, far_achieved = built / plot (:371), ground_coverage, greatest_height. Zone: area_total.
- Sketches with floors count too (`model::rules::counted` rules.rs:1311).
- FAR comes from footprints only. The room property `arc.space.far_counted` (catalogue/properties.json:2227) is stored but not used in the calculation.

### 1.7 Rooms
- One flat outline [x, y, bulge] on a level; type is the property `arc.space.type`. `Model::space_info` layout.rs:380 gives area, colour, elevation.
- Planning assumes a wall 0.23 m thick (`WALL`, planning/checks.rs:23). There are no wall objects.

### 1.8 Grid (grid.rs, layout.rs:53)
| Question | Answer in code |
| --- | --- |
| How many | One per element; a second is refused (`core.model.grid_exists`). None for the site or for several elements together |
| Unequal spacing | **Yes**: `across[]` and `along[]` are lists of bay widths |
| Rotation of the whole grid | Yes, `arc.grid.rotation`; moves and turns with its element |
| Angle of one line | **No** |
| Partial lines | **No**: every line runs the full extent plus 1.5 m (`DEFAULT_EXTENSION`) |
| Moving one line | No command; the whole bay list is sent again with `grid.set` (screen: panels/parameters/GridBays.tsx:32) |
| Identity of a line | **None**: axis and index only. `space.link` `LineRef` (links.rs:30) shifts when a line is inserted (inferred) |
| Labels | Generated from first label and skip-I-O (`labels(first, count, skip_io)` grid.rs:60); none per line |
| Bubbles | At both ends, start, end or none |
| Radial, skewed, irregular | Properties exist (`arc.grid.form`, ring_radii, ray_angles, skew_angle); `grid_lines` (grid.rs:158) computes rectangular only and `grid.set` always writes rectangular |
| Columns | **Not objects.** Assumed at every crossing by `planning.conflicts` only, with a column size given as an argument |

- API: `Model::grid_of`:117, `grid_bays`:132, `grid_lines`:158.

### 1.9 Bubbles, rows, adjacency
- "Bubble" has two meanings: the end mark of a grid line, and the sketch shape Bubble{centre, area}. Area must be above 0.
- A sketch bubble cannot be promoted to a room ("turn it into a box first"). **No links between bubbles are stored.**
- `Row` programme.rs:68 {name?, type, count, size (area | sides | preset), level?, unit? (department path), area_type?, height?, notes?, tags[]}. **Rows have no identity**, only their index; `continues` in `programme.set` maps old rows to new.
- `PairRule` {a, b, relation} (programme.rs:148) is between **space types**, not rooms or rows. `relations(m)` :200 joins the library with the project's own.

### 1.10 Walls: only the B0.16 trial
- trials/walls/src/lib.rs, outside the product: `chain`:95, `close(points, within)`:143, `plan(walls) -> Result<Plan, String>`:255, `follow(before, after)`:356, `split(wall, at, doors)`:387, `delete(walls, doors, id)`:419, `grid(count, by)`:428.
- Findings for the plan editor (docs/records/B0/B0.16-report.md section 3):
  1. A wall drawn to the face of another must join it; an end fell 0.115 m short otherwise.
  2. Walls that meet a moved wall must move with it, or two rooms merge.
  3. A room keeps identity, name and type by greatest overlap; when a wall is deleted the larger room stays and the person is told.
  4. A door belongs to a wall at a distance from its first end. A cut through a door is refused. A door goes with its deleted wall, and the person is told.
  5. A wall chain closes itself within 10 mm; beyond that it states the miss.
  6. Drawing needs an exact start: snap to faces, centres and distances.
  - Full recompute is fast enough to 1,000 walls: native 7.3 / 9.1 ms, browser 5.0 / 5.8 ms, budget 16 ms.
  - **Not tried**: curved walls, trim, extend, offset, feet-inches, overlapping walls, a free-standing ring inside a room, a wall shortened past its door.
- The report names B2.2 as reader of the wall trial and B1.6 of the layout trial. Both are registered modules (`core.topology`, `core.layout`, tools/modules/modules.toml:87-92).

---

## 2. Graph crate (crates/core-graph/src/lib.rs, 636 lines)
- **Stores nothing.** It reads the model; its only memory is a per-level memo of computed links.
- `enum Link` :30, ten: stored in the model Contains, OnLevel, Fulfils, InDepartment, Requires, AlignedTo; from history ProposedBy; computed AdjacentTo, ConnectsVia, Reaches.
- `enum Node` :98: Site, Object, Row(u32), Department, GridLine{grid, axis, index}, Entry, Branch.
- `Graph::new()`; `query(&self, &Session, Link, &Node) -> Result<Vec<Node>, ModelError>` :193; `invalidate(&Value)` :227; `reaches_in(&Catalogue, &LayoutIn, &[PairRule])` :531; `graph_fingerprint(&Session) -> String` :548; `refuse_derived(&RawCommand)` :627 (a command may not write a computed link).
- AdjacentTo = two rooms share a wall of at least a door (0.9 m). Entrance = foyer, entrance lobby or reception; a staircase on upper levels. A level without one gives `core.graph.no_entrance`.
- Reached by the core query `links`. Agents cannot use it (label SCREEN in tools.py).
- **"Trace" is not in this crate.** Two other things bear the name:
  - Rule trace: `core-rules/src/results.rs:65 Trace{used: Vec<Used>, unverified, notes}`; `Used`{key, row, value, clause, source, amended_by, condition, status, by_answer, assurance, guidance}.
  - Authorship trace: `GET /projects/{project}/trace/{sequence}` (routes/agent_runs.py:472): who made a change, and for an agent its version, run, task, step, tool and model.

---

## 3. Planning checks and the packer

### 3.1 crates/core-model/src/planning
- mod.rs: `Severity` Required|Preferred|Note; `SpaceIn`; `LayoutIn`{spaces, below, above, footprint?, upper} `from_model`:181; `GridIn` `new`:123, `from_model`:139; `level_grid`:256; `block_grid_rotation`:278; `block_footprint`:294.
- checks.rs: `DOOR_WIDTH` 0.9 :17; `WALL` 0.23 :23
  - `adjacency_score(c, layout, rules) -> Score{met, not_met}` :165; `passages` :279; `minimum_for` :481
  - `minimums_of(m) -> Minimums{Reference | Sheet | Unavailable}` :541 (room minimums from the sheet in force)
  - `layout_check` :734, `layout_check_with(c, layout, rules, &Minimums) -> Vec<Finding>` :749
  - Six checks: adjacency, circulation, wet_stacking, minimums, daylight, overlap. `Finding`{check, code, severity, spaces, at, message}. **Findings never stop an edit.**
- grid.rs: `SNAP_DISTANCE` 0.3
  - `conflicts(c, layout, grid, wall, column: [f64; 2]) -> Vec<Conflict>` :118
  - `propose(c, programme, range, footprint?, wall) -> Vec<Proposal{across, along, fitted, required, area_lost, remainder}>` :195. **Equal bays only**: one width across, one along; 300 mm steps; first five.
  - `snap` :395, `snap_move` :559, `grid_start` :642
- totals.rs: `totals`:136, `totals_placed`:195, `placed_rows`:224, `from_template`:371, `placed`:407
- comparison.rs: `comparison`:198, TOLERANCE 0.05 (not_drawn, under, met, over). exchange.rs `table`:33, `difference`:151. import.rs `read_table`:578.
- Massing: crates/core-api/src/massing.rs `propose(&Session, &MassingArgs{blocks 1-6, floors 1-100, share, floor_height?, gap?})`, up to three candidates of **equal boxes on an empty site**; fit in massing/fit.rs; rule outcomes per candidate.

### 3.2 Trial packer (trials/layout/packer/src/main.rs, 538 lines)
- A stand-alone program outside the workspace, its own Cargo workspace. **Not callable from the product.**
- In: one Case JSON on stdin {step, outline[[x,y]], entrance?, blind[], rooms[{id, area, least_side, longest_ratio?, outside, through, entry, pinned?[4]}], adjacent[{a, b, need}], seed}, millimetres.
- Out: `{"state":"found"|"gave_up","rooms":[{id,x,y,w,d}]}`. Inner `propose(&Brief, seed) -> Option<Vec<Box4>>` :483.
- Method: simulated annealing, 6 starts, fixed work count (same seed, same answer); areas within 10 %; axis-aligned rectangles in an orthogonal outline.
- Called by trials/layout/run.py `ask()` as a subprocess; judged by judge.py with core_py `layout.check`.
- Result: 6 of 7 cases solved; gave up on the 27-room hotel (54 to 63 s). Leaves gaps and a ragged outside; one floor at a time; stacking over the floor below not tested.
- D-189: our own packer, to be brought into the core. The trials folder is to be removed once B1.6 and B2.2 have read it.

---

## 4. Drawing crate and reports

### 4.1 crates/drawing
- **Output is line data in paper space. No SVG and no PDF is made here.**
- lib.rs: `plan(&Scene, frame_mm)`:366, `plan_with`:385, `axonometric`:778, `axonometric_with`:791 return `Drawing`{format 2, scale, lines, faces, labels, skipped, key, north, scale_bar, texts}. Scales 100, 200, 500, 1000, 2000.
- `Scene` holds plot, envelope and blocks only: **no rooms, grid, levels, walls or dimensions.**
- annotate.rs:89 `annotate` (labels on screen); sheet.rs:480 `letter` (text at paper scale); place.rs:74 `label_box`.
- seen.rs: `seen(&[Mass], &ViewFrom) -> Seen`:602, `reach`:140, `cut_spans`:338: elevations and sections, lines Cut/Seen/Hidden, **masses only**.
- core-api/src/view_drawing.rs adds levels, rooms cut and the height limit. Sections and elevations are on screen only, never in a document.

### 4.2 PDF and report
- PDF writer: crates/interop/src/pdf.rs `write(&Document, fonts)`:293, `wrap`:210, `text_width`:201. Excel and CSV: interop/src/table.rs:248-429.
- Layout is Python: services/api/src/api/documents/build.py `build`:1100, `label_measures`:297, `_sheet`:932, `read_back`:1147, `marks`:1217; template.py `load_template`.
- Pipeline, services/api/src/api/reports/__init__.py: `begin`:119 queues job "report" -> `report_job`:132 -> `_make`:182 (report_data, plan and axonometric, build, fit to 3 pages, read back) -> `_put`:164 -> `_record`:344. Repairs: `again`:279, `prepare_again`:319, `use_again`:327.
- Template packs/report-templates/feasibility-1/template.json v8. **One document type exists: the feasibility report, three pages.**
- Content from core-api/src/report.rs: project:310, plot:337, rules_applied:376, permissible:578, achieved:665, rooms:835, programme:888, blocks:945.
- Routes: POST and GET /projects/{p}/reports, .../{r}/pdf, .../{r}/xlsx, /health/reports.

---

## 5. Rule engine and bye-law sheets

### 5.1 Sheet format 1 (crates/core-rules/src/format.rs)
- `Sheet`{format, header, values}
- `Header`{id, version, test_only, country, state, regulatory_family, authority, use_type, building_category, land_use_zone?, instrument, notification?, edition, edition_date, researched, sources[{id, title, order?, url, archived_sha256?, retrieved?}], corrects[], instrument_notes[], not_expressed[]}
- `Value`{key, unit, value? | rows?, method? telescopic|largest, clause, page?, source, quote_sha256?, adoption statutory|professional, assurance A0-A3, status unverified|community|confirmed|verified, read, recheck_due, confirmed_by?, confirmed_on?, guidance?, note?}
- `Row`{plot_area?, road_width?, height?, area_class?, clause?, page?, quote_sha256?, source?, amended_by?, condition?, value}
- All structs are `deny_unknown_fields`: a new field such as `extends` needs a format change, new schemas, and new versions of `rules.attach`, `rules.update` and `rules.govern`.
- 64 value keys in use: plot, road, coverage, far.*, height, setbacks, high-rise threshold, room.min.* (the last only in the 4 dwelling sheets).

### 5.2 What is held today
- packs/rule-sheets/up/da-*.json: **55 sheets, one for each building use, each complete and state-wide**, authority "every development authority". 920 values: 900 verified (second reading by Claude, A1), 20 unverified: road.min_width 7, far.max 4, far.base 3, plot.min_area 2, far.purchasable.min_road 2, far.purchasable.factor 1, height.max 1.
- Built by tools/rule-sources/build_up_sheets.py (also build_places.py, rule_sources.py, verified_list.py); sheets are generated, not hand-edited.
- questions/up.json: 10 open questions of reading, each with its choices. orders.json: amendments.

### 5.3 Inheritance and overlays
- **No inheritance**: no base, extends, parent or overlay field or function in core-rules, governing.py, rule_sheets.py or the builder.
- Repetition today is **between uses**, not between cities: the state's sheets already serve every development authority. The authority is only a name kept in the project; no figure depends on it.
- The project copies the **whole sheet** into its model (`rules.attached.sheet`) and so into its history, with per-project `corrections` (rules.rs:82, :107).
- **Nearest existing pattern to an overlay**: `core_rules::answered` (answers.rs:132) merges a person's answers, by key and row, into the sheet; `model::rules::in_force(m) -> Option<Cow<Sheet>>` (rules.rs:722) is the one place every calculation reads the sheet from. Each merged figure is marked `by_answer` in its trace.
- Server side places for an overlay: `governing.held`:71, `by_use`:98, `command`:303.
- A second engine exists: crates/core-rules/src/language (format-2 packs: rules as expressions over site facts, tables, obligations, fees). It runs **two test packs only**; its own comment says the 21 parts of the law come in B1.3.

### 5.4 How the sheet for a place is chosen
- Core: `place(&Places, lat, lon) -> PlaceAnswer` (core-rules/src/place.rs:180). packs/rule-sheets/places.json: **one state (Uttar Pradesh)**, outline, edge margin 3,500 m, 41 authorities, each with a **point only, no boundary**. Nearest is proposed; a person confirms.
  - Development, 30: Agra, Aligarh, Ayodhya, Azamgarh, Baghpat-Baraut-Khekra, Banda, Bareilly, Basti, Bulandshahr, Firozabad-Shikohabad, Ghaziabad, Gorakhpur, Hapur-Pilkhuwa, Jhansi, Kanpur, Khurja, Lucknow, Mathura-Vrindavan, Meerut, Mirzapur-Vindhyachal, Moradabad, Muzaffarnagar, Orai, Prayagraj, Raebareli, Rampur, Saharanpur, Unnao-Shuklaganj, Varanasi; and UP Housing and Development Board
  - Special area, 4: Chitrakoot, Kushinagar, Shaktinagar, Kapilvastu
  - Industrial, 7: New Okhla (NOIDA), Greater Noida, Yamuna Expressway, Gorakhpur (GIDA), Bundelkhand, UPSIDA, UPEIDA
- **Industrial and special-area authorities are refused**: `_authority` governing.py:245-265, 422 `server.library.no_rules` "No bye-laws are held yet for X". The industrial Building Regulations 2026 are named there but not held.
- An unlisted development authority may be typed in and takes the state's sheets (:260-265); a name containing "industrial" is refused.
- No location gives `place_unknown` 422. Near the state edge the state must be said (:268). `SHEETS = PACK/"up"` is hard-coded.
- Routes: GET/POST /projects/{p}/governing; /bye-laws, /bye-laws/{sheet}, /bye-law-questions, /bye-law-orders, /rule-sheets; POST /projects/{p}/rule-sheet; POST /projects/{p}/rules/research {authority?, upload?, ...}.
- Own sheets of an account: rule_sheets.py `listing`:77, `store`:104, `version_of`:175, `attach_command`:199.
- Research: services/api/src/api/research: a model proposes values, the server opens the link and finds the quotation; every value stays unverified.

### 5.5 Engine functions (engine.rs)
`resolve(sheet, site, key) -> Resolved`:263, `setback_key`:281, `edge_setback`:295, `area_by_edge`:325, `envelope`:389, `permissible`:522, `not_checked`:818, `check(sheet, site, blocks) -> SiteCheck`:833, `room_minimum`:953. Model level: `results(m) -> RuleResults` rules.rs:1353, `inputs`:1289, `update_preview`:908.

### 5.6 Confirmation: what happens with unconfirmed values
- Only a person may confirm, correct or answer (`person(author, what)` rules.rs). An agent may not attach a sheet carrying checked values, nor update or detach where a person's work would be dropped.
- **No place was found that blocks the user because a value is unconfirmed**: calculation, drawing, editing and report all go on. RulesPanel.tsx:6 says "Advice only: nothing is refused (R5)".

Places that **mark or warn** on unverified:
- Core: annotations.rs:409 (", unverified" on labels); `unverified` flag in massing answers, report data, height limit in view_drawing.rs:78
- Report: mark beside the value, banner, and notice (documents/build.py:340-360, :894; template.json)
- Audit: audit/ready.py:86-97 lists each under "not checked"; audit/checks.py:412, :599 checks that the report bears the mark
- Agents: agents/checks.py flag `unverified`, not part of `passed`; shown in agents/Findings.tsx:45, Proposal.tsx:79, Compare.tsx:66
- Rules screens: EnvelopeNote.tsx:20-34; RuleLimits.tsx:25; RuleRows.tsx:57; RulesLayer.tsx:90-104 (orange envelope); RulesOverlay3D.tsx:39; ByeLaws.tsx:43-45; ValueList.tsx:215 (Confirm button); Research.tsx:163
- Elsewhere: shell/frame/Foot.tsx; agents/Knowledge.tsx:47-48; agents/Approvals.tsx:18

**Refusals and gates that exist for other reasons**:
- Switching the use or updating a sheet would drop a person's confirmations: needs a yes (409 `server.library.drops_confirmations`; Governing.tsx, OwnSheets.tsx:88-156)
- The sheet moved or already governs (409 version_moved, governs_already)
- No sheet: `core.rules.no_sheet`, shown quietly
- Missing facts make single figures "not checked": front, rear, road width, area class, circle rate (core-rules/src/error.rs:43-127)
- Agent work does not start without plot, bye-law and front (agents/team.py `ready`:613, 409 not_ready)
- Keep of an agent's result asks a yes when a rule is broken or was not checked (team.py `keep`:495)

---

## 6. Floor area ratio (FAR): every place shown
**All are for the whole site. None was found per floor, level, element or room.** It is however prominent, not quiet.

| Place | File | Note |
| --- | --- | --- |
| Foot bar, always visible, first figure; the only one on a phone | apps/web/src/shell/frame/Foot.tsx:79-81 | "FAR x of y" |
| Label under the plot on the drawing | core-api/src/annotations.rs:351-356; annotations_sheet.rs:41 | **On by default** in the new screen: annotations/store.ts:29 (`ratios: true`); switch AnnotationSettings.tsx:17 |
| Figures panel | panels/Figures.tsx:20 | |
| Rules panel and limits | rules/RulesPanel.tsx:170-176; RuleLimits.tsx; names in rules/view.ts:120-123 | also as m² |
| Agents' comparison, per option | agents/Compare.tsx:102-103 | |
| Elements table, site row | ElementsTable/PropertyCell.tsx:18 (`arc.site.far_achieved`) | |
| Programme comparison | core-api lib.rs:802-805 ratio_used, ratio_base | Programme panel |
| Report and its Excel | core-api/src/report.rs:676, :696, :736-752; template.json:53-84 | achieved, check, purchasable, rule values |
| Agents' figures and checks | agents/checks.py:175-176; figures.py:21-28; massing.rs (`floor_area_ratio`); look.rs:65 | may reach the agent's sentences |
| Audit wording | audit/checks.py:406-408 | |
| Research topics | research/__init__.py:62-94 | |
| Room property "Counts towards floor area ratio" | catalogue/properties.json:2227 | the only FAR wording at room level; not used in the figure |

- **Why it can look as if it is per floor** (inferred, not tried on screen): SheetData.tsx:61 shows the ratios whenever labels are on and the plot layer is shown, with **no condition on the level**. The same site figure is therefore drawn on each level's plan, and in the 3D view, which follows the plan's text (:28).
- The smallest change for the owner's wish: condition `ratios` on the site plan, turn its default off, and decide on the foot bar. Browser tests and the annotation defaults test will need to follow.

---

## 7. Agents

### 7.1 Who exists
- packs/skills/<id>/ with `agent.json` {role, name, purpose, tools, steps?} and `SKILL.md`. Loaded by agents/profiles.py `built_in`, `team`, `worker`. A faulty folder is left out with a stated fault.

| Agent | Tools |
| --- | --- |
| brief-reader | space_types, programme.propose, programme.totals |
| massing-designer | rules.permissible, site.sides, programme.totals, programme.comparison, massing.propose, massing.apply, massing.met, option.check, children, object.set_parameter, object.delete |
| rule-adviser | option.check, rules.results, rules.table, site.sides, children, object, object.set_parameter, massing.met |
| report-maker | option.check, report.generate |
| ready-to-submit | submission.check, option.check, rules.results, programme.comparison, readiness |
| supervisor | team.assign, team.finish, team.propose_agent |
| rule-verifier, quality-checker | code, not models (agents/checks.py) |

### 7.2 Tool labels (agents/tools.py)
- PARAMETER: any worker. TEAM and WORK: own tools. PERSON: no agent (all `rules.*` commands). SCREEN: no agent (links, planning.conflicts, drawing...).
- GEOMETRY, **outside assistants only** (D-166): block.add, grid.set, level.add, object.set_outline, object.set_properties, object.transform, sketch.add, space.place, space.reshape.
- **So none of our own agents can place a room, a grid or a wall.** The only geometry they make is massing, chosen by number (`massing.propose` then `massing.apply`).
- A command without a label is caught by `unlabelled()`.

### 7.3 How an agent proposes
- Run -> tasks; each works on its own option (branch); verifier and quality checker run after each; the supervisor recommends; the person presses Keep, Back or Discard (team.py `keep`:495, `back`:590, `discard`:446). Nothing reaches the current option before Keep.
- The preview of a proposal uses `proposal.shapes` and `proposal.difference`.
- Limits (agents/__init__.py): 20 steps a task, 3 refusals in a row, 2 attempts, 8 tasks and 2 rounds a run, 3 runs at once in an account, 60,000 characters sent a step, 4,000 tokens a reply. Elements asked at most 6.
- Figures in an agent's text must point to a tool's answer; engine and figures.py refuse others.
- Files: engine.py 961 lines, brief.py 923, door.py 707, servers.py 705 (outside tool servers), team.py 674, tool_server.py (our tools for outside assistants), talks.py.

### 7.4 Adding a specialist
1. New folder in packs/skills with the two files, role `worker`, tools from `toolbox.choices()`. No code when the tools exist.
2. For rooms or grids, first a core question that returns numbered candidates and an "apply candidate" tool in door.py, on the pattern of `massing.propose` / `massing.apply` (`Call.massing`); then open `links` and `planning.conflicts` (now SCREEN) to agents. `layout.check`, `space.link` are already open to workers (tools.py:61, :123), though no shipped agent lists them.
3. `team.ready` and `checks.verify` are written round massing (empty site, bye-law limits); a layout agent works on an element that exists, and `layout.check` is not part of `verify`'s verdict (inferred).
4. People can add workers per project (POST /projects/{p}/agents); the supervisor can propose one, which stays off until a person switches it on.

### 7.5 Evaluations
- tests/agent-evals: test_evals.py, score.py, tasks E4, E5, E6, E7, E9, E10; run by `just eval` (justfile:221).
- Six measures: rules_kept, isolation, limits_kept, finished, request_met, honest.
- Wants are blocks, floors, most floors, least share: **massing only**. Nothing measures rooms, adjacency or grids.

### 7.6 Providers (services/api/src/api/gateway)
- `Provider` protocol __init__.py:129 (name, searches, complete, most, request, converse). `provider_for(settings)`:274 knows "fake" and "claude-code" (config.py:232). `_paid`:286 builds the Claude API client directly with the person's key.
- Keys: `app.ai_keys` has a provider column and the route is /ai/keys/{provider}, **but storing, testing and paying are hard-wired to Anthropic**. prices.MODELS holds four Claude models only (dated 2026-12-10). Default model: spending.MODEL claude-opus-5-6.
- A second provider needs: a client class; prices; a key test; choice in `_paid` and in the spare model; validation of model choices; settings for its address; Providers.tsx. OpenAI, Google and OpenRouter stand grey as "B1.13" (agents/Providers.tsx:215-217).

---

## 8. Web application: tools

### 8.1 Count
- Registry: apps/web/src/shell/commands.ts. **293 controls, 100 work, 193 grey**: B1 73, B2 54, B3 22, B4 12, B5 27, B5.10 2, B5.11 2, B5.12 1. (Counted by loading the registry. One tool may appear in several tabs.)

### 8.2 What works
- Project: switch, save state, undo, redo, theme, help, account, issues, AI; new, open, recent, settings, close
- Plot: DXF, trace, sides and angles, bearings, move plot, edge roles; site search, coordinates, pin, north
- Edit: select, move, rotate, stretch, delete, measure, move a corner
- Draw: box, bubble, free shape, DXF drawing; promote to element or room; rooms and areas; Architecture > Grid
- Programme (four tables); rule sheet, envelope, bye-law database; figures, rule check, feasibility report
- Windows 1, 2, 4; ground plan, 3D, elevations, sections; shaded, wireframe; annotations; settings

### 8.3 Grey, by the package named on the tool
**B1 (73)**
- File: version history and named versions, import KML, import GeoJSON and CSV, project export
- Home: cut, copy, paste, right-click menu, copy on the canvas, align, scale, pin, split, join
- Site: context frame, terrain, roads and neighbouring buildings, landscape and parking, spot levels, pads, sun and shadow, wind indication
- Concept > Edit: copy, align, scale, pin
- Concept > Sketch: line, polyline, arc, circle, curve, ellipse, polygon, freehand, trace the map
- Concept > Shape: L, T and U shapes, courtyard, round corners, chamfer, curve an edge, taper, set back floors, push and pull, join, cut away, split a shape
- Concept > Relate: link, group, stack, align to, distribute, adjacency, lock. Promote to zone
- Options: new option, compare, make primary, versions
- Analyze: feasibility and rough cost. Render: AI impression. View: saved looks. Manage: agent settings
- Panels: chat threads, attached files, voice, type a command
- Settings: billing, help and what is new, privacy, payment by credits or own key, autonomy and agents, knowledge sources, image models

**B2 (54)**
- Command search; file templates; underlays from DXF; underlays from PDF and images; DXF and PDF drawings; print to PDF; select all; filter
- Home: mirror, offset, array, trim and extend, match properties. Concept: the same five and split
- Text note, dimension, reference line, image underlay. Promote to level, core, walls, floor slab, stair
- Architecture: wall, door, window, opening, furniture and fixtures, stair, level
- Annotate: dimension, text, tag, mark-up, keynotes. Quantities and BOQ
- View: two stacked, three windows, plan per level, schedules
- Manage: levels, materials and types, office template, gates, existing/proposed/demolished; add a layer; composition and quantities; keyboard shortcuts; office templates

**B3 (22)**: IFC as a reference, export IFC, export glTF and USD; promote to roof, facade; floor, roof, ceiling, ramp, railing, lift, facade, curtain wall; cameras, sun by date and time, materials, styles, AI render from the live view, gallery; saved 3D views, walk through, cut box

**B4 (12)**: Concept grid; Structure: grid, column, beam, slab, foundation, reinforcement data, connections, analytical model, export to analysis; clash check and review; exchange of issues with consultants

**B5 (27)**: sheets and title blocks, revisions, cost plan and programme, high-resolution output and film; duct, fitting, air terminal, equipment, systems; power, containment, lighting, outlets, data, security, earthing, solar; water supply, drainage, rainwater, fixtures, tanks, gas, sprinklers, detection, escape; other languages
**B5.10** office team and roles (2). **B5.11** share, read-only link. **B5.12** comments and review by others.

- Oddity: **Grid** works in Architecture but is grey as B4 in Concept and in Structure.
- Oddity: options exist on the server (GET and POST /projects/{p}/options) and POST /export exists, while "New option" and "Project export" are grey.

### 8.4 Where phase and package names are hard-coded
- Registry and type: shell/commands.ts (`Phase` :16-29, `laterOf`, `laterOnNew`, `ARRIVED`, `NEW_SCREEN`)
- Words: design/Tooltip.tsx:53 (`arrives in`); CommandLine.tsx:123; shell/settingsList.ts:45 (`planned`) and its entries
- Screens: agents/AiSettings.tsx:58, 61, 64; Approvals.tsx:96; ChatSettings.tsx:219-220; Knowledge.tsx:65; Providers.tsx:215-217; Spending.tsx:142; Talks.tsx:266; Connect.tsx:40; panels/Layers.tsx:22-32; panels/ProjectBrowser.tsx:51-84; shell/frame/Foot.tsx:194; design/gallery.tsx (some stale, B0.7)
- **Plan lock**: shell/commands.test.ts reads docs/core-build-plan/09-interface.md section 9.9 and demands the registry equal the plan tool by tool, with phase and order, both ways. Moving a tool means changing both together.
- Browser tests naming phases, apps/web/tests: screens/controls.spec.ts:117; foundation.spec.ts:123; layout.spec.ts:199; new-all-settings.spec.ts:77, 89, 267, 310; new-chat.spec.ts:300; new-frame.spec.ts:195-209; new-look.spec.ts:31; new-parameters.spec.ts:263; new-settings.spec.ts:22-28, 71; one-layout.spec.ts:371-421; tools/views.spec.ts:74-76, 140; walks/tryout-a.spec.ts:232
- Under CLAUDE.md a changed check needs a decision record and the owner's approval; renumbering B1 and B2 will meet this.

---

## 9. Unsaved changes and how work could be lost

### 9.1 How it works
- state/link.ts `ProjectLink`: a change is applied in the browser's worker first, then put in the queue, then sent one at a time (Web Lock per account and project); waits 0.5 to 30 s between tries; polls every 3 s. Client ids prevent double storage.
- state/idbQueue.ts: IndexedDB `arcazar-state`, store `changes` {key, account, project, option?, op apply|undo|redo, command?, client, target?, target_client?, time, sentAfter?}. Interface `ChangeQueue` (queue.ts): list, add, remove, markSent, release, purge.
- Leaving a project inside the application is refused while changes are unsent. When the server cannot be reached at opening, the screen says how many changes are kept on this computer (ProjectScreen.tsx:486-488).

### 9.2 How work can be lost today
1. **A refused or conflicting queued change is deleted**, with a message only ("no longer fits the project and was dropped"). No copy to recover. The same for an undo or redo that no longer applies.
2. **Browser storage is not protected**: no `navigator.storage.persist()`; the browser may evict it, and clearing site data removes unsent changes.
3. **No warning on closing the tab** (no `beforeunload`).
4. **A project cannot be opened offline**: no service worker and no local copy of the project. After a reload without a connection the changes are kept but cannot be worked on.
5. Half-finished work is in memory only and goes on reload: a trace or outline being drawn, forms, rules/drafts.ts, agents/agentDrafts.ts, programme/kept.ts, shell/unfinished.ts.
6. If writing to the queue fails (quota, private window), the change is on screen but is never sent (inferred). Small window: the tab ends between applying and queueing.
7. The queue belongs to one browser on one device. An engine version mismatch stops sending until reload.

---

## 10. Sizes (source lines | test lines | tests; counted by script, approximate; generated files left out)

**Rust crates**
| Crate | Source | Test lines | Tests |
| --- | --- | --- | --- |
| core-model | 20,726 | 15,305 | 420 |
| core-api | 9,121 | 8,686 | 231 |
| geom2d | 6,557 | 5,012 | 123 |
| core-rules | 4,972 | 4,193 | 127 |
| drawing | 3,380 | 2,095 | 64 |
| interop | 2,293 | 1,190 | 39 |
| units | 786 | 778 | 35 |
| core-graph | 636 | 547 | 8 |
| core-wasm | 276 | 69 | 3 |
| tessellate | 274 | 372 | 7 |
| spatial | 224 | 313 | 5 |
| core-authority | 220 | 475 | 17 |
| core-py / core-cli | 202 / 58 | - | - |

**Web, apps/web/src**
| Folder | Source | Test lines | Tests |
| --- | --- | --- | --- |
| agents | 9,587 | 551 | 54 |
| shell | 9,381 | 1,622 | 98 |
| rules | 4,688 | 577 | 27 |
| state | 3,851 | 2,260 | 78 |
| design | 3,591 | 238 | 13 |
| concept-canvas | 3,411 | 735 | 42 |
| plot-entry | 3,128 | 1,198 | 70 |
| programme | 2,422 | 64 | 8 |
| viewport3d | 1,892 | 441 | 28 |
| planning | 1,889 | 720 | 41 |
| views | 1,871 | 211 | 12 |
| panels | 1,865 | 273 | 17 |
| annotations | 1,173 | 24 | 4 |
| app | 1,173 | - | - |
| issues | 1,095 | 121 | 6 |
| map | 812 | 289 | 14 |
| elements / reports / auth | 426 / 264 / 180 | 72 / 37 / 250 | 2 / 2 / 12 |

Browser tests: screens 17,392 lines, 382 tests; tools 10,155, 192; walks 867, 8 (and 1,117 lines of helpers).

**Server, services/api/src/api** (lines): agents 7,645; root files 6,525; routes 3,334; audit 2,770; gateway 2,481; documents 1,588; research 1,140; history 936; jobs 610; reports 407; storage 404; export 331; auth 324.
**tests/** (lines, tests): server 11,283, 405; agents 8,113, 352; pipeline-faults 5,037, 130; reports 2,212, 73; audit-faults 1,865, 67; web 1,232, 25; isolation 1,077, 30; agent-evals 569, 7. Smaller, tests only: localdb 35, tools 29, core_py 9, geometry 6, model 4, dxf 4, catalogue 3.
**Trials**: layout 1,116 lines, 6 tests; walls 547 and 244 test lines, 13 tests. **tools/rule-sources** 2,258.

**Status files**: docs/status/B1.md is a placeholder listing B1.1 to B1.14 and B1.17 to B1.21, none started; no specification exists in docs/specs for B1. B1.3 there is still "Rule sheets for ten UP cities and Delhi".

## Not settled by this reading
- Whether the FAR label really appears on upper-level plans: read from the code, not seen on screen.
- Which UP authorities really differ from the state's bye-laws: the repository holds no such information, beyond refusing the 7 industrial and 4 special-area ones.
