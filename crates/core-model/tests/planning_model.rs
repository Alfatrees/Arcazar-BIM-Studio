//! B0.12 module A, `core.model`: spaces as flat outlines, the block's grid, the programme
//! and the adjacency matrix, their commands, and the upgrade (checks V3, V4, V10, V11).
//!
//! Every expected number is worked by hand beside its test.
#![allow(clippy::disallowed_methods)]

mod common;

use common::{author, empty, fixture, option, project, raw};
use core_model::{ObjectId, SavedState, Session};
use serde_json::{Value, json};

const BLOCK: &str = "0193b000000070008000000000000001";
const GROUND: &str = "0193b000000070008000000000000002";
const FIRST: &str = "0193b000000070008000000000000003";
const BED: &str = "0193b000000070008000000000000004";
const GRID: &str = "0193b000000070008000000000000005";
const SKETCH: &str = "0193b000000070008000000000000006";
const UNKNOWN: &str = "0193b0000000700080000000000000ff";

/// A command applied, and each level that holds a room recorded for V14 (B0.14).
fn apply(s: &mut Session, v: &Value, time: i64) {
    common::apply(s, v, time);
    common::record_levels(s);
}

fn id(s: &str) -> ObjectId {
    ObjectId::parse(s).unwrap()
}

/// A block 20 m by 15 m with its corner at the origin, base level 0.6 m, and two levels.
fn house() -> Session {
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [10.0, 7.5], "width": 20.0,
            "depth": 15.0, "rotation": 0.0}}, "floors": 2, "floor_height": 3.0, "base_level": 0.6}}),
        1,
    );
    for (id, name, z) in [(GROUND, "Ground", 0.0), (FIRST, "First", 3.0)] {
        apply(
            &mut s,
            &json!({"name": "level.add", "version": 1, "args": {"id": id, "parent": BLOCK,
                "name": name, "elevation": z}}),
            2,
        );
    }
    s
}

fn rect(x0: f64, y0: f64, w: f64, d: f64) -> Value {
    json!([
        [x0, y0, 0.0],
        [x0 + w, y0, 0.0],
        [x0 + w, y0 + d, 0.0],
        [x0, y0 + d, 0.0]
    ])
}

fn place(id: &str, level: &str, kind: &str, name: &str, outline: Value) -> Value {
    json!({"name": "space.place", "version": 1, "args": {"id": id, "level": level,
        "type": kind, "name": name, "outline": outline}})
}

fn grid(id: &str, across: Value, along: Value) -> Value {
    json!({"name": "grid.set", "version": 1, "args": {"id": id, "block": BLOCK,
        "origin": [0.0, 0.0], "across": across, "along": along}})
}

fn code_of(s: &mut Session, c: &Value) -> String {
    let e = s
        .apply(raw(c), &core_model::Context::new(author(), 9))
        .expect_err("the command must be refused");
    e.module_code
        .map_or_else(|| format!("{:?}", e.code), str::to_string)
}

// V3 -----------------------------------------------------------------------------------

#[test]
fn v3_a_bedroom_has_its_area_and_sits_on_its_level() {
    let mut s = house();
    apply(
        &mut s,
        &place(BED, FIRST, "bedroom", "Bedroom 2", rect(2.0, 3.0, 3.6, 4.2)),
        3,
    );
    let info = s.model().space_info(&id(BED)).unwrap();
    // 3.6 m × 4.2 m = 15.12 m².
    assert!((info.area - 15.12).abs() < 1e-9, "area {}", info.area);
    // On the level's floor: block base 0.6 m + level elevation 3.0 m = 3.6 m.
    assert!((info.elevation - 3.6).abs() < 1e-9);
    assert_eq!(info.space_type.as_deref(), Some("bedroom"));
    // The bedroom's colour is its type's (catalogue, residential.json).
    assert_eq!(info.colour.as_deref(), Some("#B7D3EE"));
    assert_eq!(info.name, "Bedroom 2");
}

#[test]
fn v3_reshaping_a_space_changes_its_area_and_undo_restores_it() {
    let mut s = house();
    apply(
        &mut s,
        &place(
            BED,
            GROUND,
            "bedroom",
            "Bedroom 2",
            rect(0.0, 0.0, 3.6, 4.2),
        ),
        3,
    );
    let before = s.state_hash();
    apply(
        &mut s,
        &json!({"name": "space.reshape", "version": 1, "args": {"id": BED,
            "outline": rect(0.0, 0.0, 3.0, 4.2)}}),
        4,
    );
    // 3.0 m × 4.2 m = 12.6 m².
    let a = s.model().space_info(&id(BED)).unwrap().area;
    assert!((a - 12.6).abs() < 1e-9);
    s.undo(&core_model::Context::new(author(), 5)).unwrap();
    assert_eq!(s.state_hash(), before);
}

#[test]
fn v3_a_sketch_box_promoted_to_a_room_keeps_its_outline() {
    let mut s = house();
    apply(
        &mut s,
        &json!({"name": "sketch.add", "version": 1, "args": {"id": SKETCH, "parent": "site",
            "label": "Study", "target_area": null, "shape": {"box": {"centre": [5.0, 5.0],
            "width": 3.0, "depth": 3.3, "rotation": 0.0, "floors": null, "floor_height": null}}}}),
        3,
    );
    apply(
        &mut s,
        &json!({"name": "sketch.promote", "version": 1, "args": {"id": SKETCH, "kind": "room",
            "level": GROUND, "type": "study"}}),
        4,
    );
    let info = s.model().space_info(&id(SKETCH)).unwrap();
    // 3.0 m × 3.3 m = 9.9 m², the box's own size.
    assert!((info.area - 9.9).abs() < 1e-9);
    assert_eq!(info.name, "Study");
    assert_eq!(info.space_type.as_deref(), Some("study"));
}

// V4 -----------------------------------------------------------------------------------

#[test]
fn v4_grid_labels_skip_i_and_o() {
    let mut s = house();
    // 5 bays across give 6 lines; 8 bays along give 9 lines.
    apply(
        &mut s,
        &grid(
            GRID,
            json!([4.2, 4.2, 3.6, 3.6, 4.2]),
            json!([3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0, 3.0]),
        ),
        3,
    );
    let lines = s.model().grid_lines(&id(GRID)).unwrap();
    let across: Vec<&str> = lines
        .iter()
        .filter(|l| l.axis == core_model::grid::Axis::Across)
        .map(|l| l.label.as_str())
        .collect();
    let along: Vec<&str> = lines
        .iter()
        .filter(|l| l.axis == core_model::grid::Axis::Along)
        .map(|l| l.label.as_str())
        .collect();
    assert_eq!(across, ["1", "2", "3", "4", "5", "6"]);
    assert_eq!(along, ["A", "B", "C", "D", "E", "F", "G", "H", "J"]);
    // Positions from the origin, by hand: 0, 4.2, 8.4, 12.0, 15.6, 19.8.
    let xs: Vec<f64> = lines.iter().take(6).map(|l| l.offset).collect();
    for (x, want) in xs.iter().zip([0.0, 4.2, 8.4, 12.0, 15.6, 19.8]) {
        assert!((x - want).abs() < 1e-9, "{x} against {want}");
    }
    // Bubbles at both ends by default.
    assert!(lines.iter().all(|l| l.bubbles.len() == 2));
}

#[test]
fn v4_letters_go_on_past_z_and_never_use_i_or_o() {
    // 24 letters without I and O, then AA, AB.
    let l = core_model::grid::labels("A", 26, true);
    assert_eq!(l[7], "H");
    assert_eq!(l[8], "J");
    assert_eq!(l[23], "Z");
    assert_eq!(l[24], "AA");
    assert_eq!(l[25], "AB");
    assert!(!l.iter().any(|x| x.contains('I') || x.contains('O')));
    // Without the skip, I is the ninth letter.
    assert_eq!(core_model::grid::labels("A", 9, false)[8], "I");
    assert_eq!(core_model::grid::labels("1", 3, true), ["1", "2", "3"]);
}

#[test]
fn v4_bubble_ends_follow_the_grid_property() {
    let mut s = house();
    apply(&mut s, &grid(GRID, json!([4.2]), json!([3.6])), 3);
    let seen = s.sequence();
    apply(
        &mut s,
        &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": GRID, "property": "arc.grid.bubble_ends", "value": "start",
             "seen_at": seen}]}}),
        4,
    );
    let lines = s.model().grid_lines(&id(GRID)).unwrap();
    assert!(lines.iter().all(|l| l.bubbles.len() == 1));
}

// Programme and adjacency, as commands that undo ------------------------------------------

#[test]
fn programme_and_adjacency_are_set_by_commands_and_undone() {
    let mut s = house();
    let empty_hash = s.state_hash();
    apply(
        &mut s,
        &json!({"name": "programme.set", "version": 1, "args": {"programme": {
            "template": "house-3bed", "circulation": 0.1,
            "rows": [{"type": "bedroom", "count": 2, "size": "M"},
                     {"type": "kitchen", "count": 1, "size": [2.7, 3.6]}]}}}),
        3,
    );
    assert_eq!(s.model().project.programme.as_ref().unwrap().rows.len(), 2);
    apply(
        &mut s,
        &json!({"name": "adjacency.set", "version": 1, "args": {"a": "kitchen", "b": "dining",
            "relation": "near"}}),
        4,
    );
    assert_eq!(s.model().project.adjacency.len(), 1);
    s.undo(&core_model::Context::new(author(), 5)).unwrap();
    s.undo(&core_model::Context::new(author(), 6)).unwrap();
    assert_eq!(s.state_hash(), empty_hash);
}

// V10 ----------------------------------------------------------------------------------

#[test]
fn v10_planted_command_faults_change_nothing() {
    let mut s = house();
    apply(&mut s, &grid(GRID, json!([4.2]), json!([3.6])), 3);
    let before = s.state_hash();
    let c = code_of(
        &mut s,
        &place(BED, UNKNOWN, "bedroom", "Bedroom", rect(0.0, 0.0, 3.6, 4.2)),
    );
    assert!(c.starts_with("core.model."), "{c}");
    assert_eq!(s.state_hash(), before);
    let c = code_of(&mut s, &grid(GRID, json!([4.2, 0.0]), json!([3.6])));
    assert!(c.starts_with("core.model."), "{c}");
    assert_eq!(s.state_hash(), before);
    // A self-crossing outline.
    let bow = json!([
        [0.0, 0.0, 0.0],
        [4.0, 4.0, 0.0],
        [4.0, 0.0, 0.0],
        [0.0, 4.0, 0.0]
    ]);
    let c = code_of(&mut s, &place(BED, GROUND, "bedroom", "Bedroom", bow));
    assert_eq!(c, "core.model.invalid_geometry");
    assert_eq!(s.state_hash(), before);
    // A type the library does not have.
    let c = code_of(
        &mut s,
        &place(BED, GROUND, "ballroom", "B", rect(0.0, 0.0, 3.0, 3.0)),
    );
    assert!(c.starts_with("core.model."), "{c}");
    assert_eq!(s.state_hash(), before);
    // Editing goes on.
    apply(
        &mut s,
        &place(BED, GROUND, "bedroom", "Bedroom", rect(0.0, 0.0, 3.6, 4.2)),
        10,
    );
}

// V11 ----------------------------------------------------------------------------------

#[test]
fn v11_a_project_saved_before_b0_12_is_refused() {
    // Replaces `v11_a_project_saved_before_b0_12_opens_unchanged` (D-115): the project
    // saved in format 2 before B0.12 is now refused with the old-format message.
    let f = fixture("saved-format-2.json");
    let saved: SavedState = serde_json::from_value(f["saved"].clone()).unwrap();
    assert_eq!(saved.format(), 2);
    let e = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: Some(saved),
        entries: Vec::new(),
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .unwrap_err();
    assert_eq!(e.module_code, Some("core.model.old_format"), "{e}");
    assert_eq!(
        e.message,
        "This project was saved in an older format (2) and cannot be opened. Make it again \
         in this version"
    );
}
