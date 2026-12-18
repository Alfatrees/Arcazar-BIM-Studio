//! B0.18 T22, fault O1 found by the owner in his try-out: when a block is moved or turned, its
//! grid stays where it was. A block carries its grid and the rooms on its levels with it, in
//! the same change, when the move asks for it (`with_contents`), as every move made on screen
//! does. A move recorded before this repair has no `with_contents` and replays as it did.
//!
//! Every expected number is worked by hand beside its test.
#![allow(clippy::disallowed_methods)]

mod common;

use common::{apply, author, empty};
use core_model::{ObjectId, Session};
use serde_json::{Value, json};
use std::f64::consts::FRAC_PI_2;

const BLOCK: &str = "0193b000000070008000000000000001";
const GROUND: &str = "0193b000000070008000000000000002";
const BED: &str = "0193b000000070008000000000000004";
const GRID: &str = "0193b000000070008000000000000005";

/// Within 1 mm (quality gates, lengths).
const MM: f64 = 1e-3;

fn id(s: &str) -> ObjectId {
    ObjectId::parse(s).unwrap()
}

/// A block 20 m by 15 m with its corner at the origin (centre 10, 7.5); its ground level; a
/// grid of 4 bays of 5 m across and 3 of 5 m along starting at the block's corner; and a
/// bedroom 3.6 m by 4.2 m with its corner at (2, 3) on the ground level.
fn house() -> Session {
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [10.0, 7.5], "width": 20.0,
            "depth": 15.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
        1,
    );
    apply(
        &mut s,
        &json!({"name": "level.add", "version": 1, "args": {"id": GROUND, "parent": BLOCK,
            "name": "Ground", "elevation": 0.0}}),
        2,
    );
    apply(
        &mut s,
        &json!({"name": "grid.set", "version": 1, "args": {"id": GRID, "block": BLOCK,
            "origin": [0.0, 0.0], "across": [5.0, 5.0, 5.0, 5.0], "along": [5.0, 5.0, 5.0]}}),
        3,
    );
    apply(
        &mut s,
        &json!({"name": "space.place", "version": 1, "args": {"id": BED, "level": GROUND,
            "type": "bedroom", "name": "Bedroom", "outline": [[2.0, 3.0, 0.0], [5.6, 3.0, 0.0],
            [5.6, 7.2, 0.0], [2.0, 7.2, 0.0]]}}),
        4,
    );
    s
}

fn transform(args: Value) -> Value {
    json!({"name": "object.transform", "version": 1, "args": args})
}

/// The start of grid line 1 (the first line across) and the bedroom's first corner.
fn marks(s: &Session) -> ([f64; 2], [f64; 2]) {
    let lines = s.model().grid_lines(&id(GRID)).unwrap();
    let first = lines.iter().find(|l| l.label == "1").unwrap().start;
    let bed = s.model().space_info(&id(BED)).unwrap();
    let corner = bed.outline.unwrap()[0];
    (first, [corner[0], corner[1]])
}

fn near(a: [f64; 2], b: [f64; 2], what: &str) {
    assert!(
        (a[0] - b[0]).abs() < MM && (a[1] - b[1]).abs() < MM,
        "{what}: expected {b:?}, found {a:?}, tolerance 1 mm"
    );
}

#[test]
fn before_any_move_the_marks_are_where_they_were_set() {
    let s = house();
    let (line, bed) = marks(&s);
    // Line 1 runs at the grid's origin, from 1.5 m (the default extension) below it.
    near(line, [0.0, -1.5], "line 1 start");
    near(bed, [2.0, 3.0], "bedroom corner");
}

#[test]
fn a_moved_block_carries_its_grid_and_its_rooms() {
    let mut s = house();
    apply(
        &mut s,
        &transform(json!({"id": BLOCK, "move": [10.0, -4.0], "with_contents": true})),
        5,
    );
    let (line, bed) = marks(&s);
    // Each shifts by (10, -4): (0, -1.5) to (10, -5.5); (2, 3) to (12, -1).
    near(line, [10.0, -5.5], "line 1 start");
    near(bed, [12.0, -1.0], "bedroom corner");
    // Area unchanged: 3.6 × 4.2 = 15.12 m².
    let area = s.model().space_info(&id(BED)).unwrap().area;
    assert!(
        (area - 15.12).abs() < 0.01,
        "area {area}, expected 15.12 m²"
    );
}

#[test]
fn a_turned_block_turns_its_grid_and_its_rooms_about_the_same_centre() {
    let mut s = house();
    apply(
        &mut s,
        &transform(json!({"id": BLOCK, "rotate": FRAC_PI_2, "with_contents": true})),
        5,
    );
    let (line, bed) = marks(&s);
    // A quarter turn anticlockwise about the block's centre (10, 7.5) takes a point (x, y) to
    // (10 - (y - 7.5), 7.5 + (x - 10)).
    // Grid origin (0, 0) goes to (17.5, -2.5), and the grid turns by a quarter too, so line 1
    // now runs along y from 1.5 m before the origin in its own direction: the start is
    // origin + 1.5 × (sin 90°, -cos 90°) = (17.5 + 1.5, -2.5) = (19, -2.5).
    near(line, [19.0, -2.5], "line 1 start");
    // Bedroom corner (2, 3) goes to (10 - (3 - 7.5), 7.5 + (2 - 10)) = (14.5, -0.5).
    near(bed, [14.5, -0.5], "bedroom corner");
}

#[test]
fn a_moved_and_turned_block_carries_them_about_its_new_centre() {
    let mut s = house();
    apply(
        &mut s,
        &transform(
            json!({"id": BLOCK, "move": [10.0, 0.0], "rotate": FRAC_PI_2,
            "with_contents": true}),
        ),
        5,
    );
    let (line, bed) = marks(&s);
    // The block moves first, then turns about its new centre (20, 7.5) (as the block itself
    // does). Grid origin: (0, 0) moved to (10, 0), turned to (20 - (0 - 7.5), 7.5 + (10 - 20))
    // = (27.5, -2.5); line 1 starts 1.5 m on: (29, -2.5).
    near(line, [29.0, -2.5], "line 1 start");
    // Bedroom corner (2, 3) moved to (12, 3), turned to (20 - (3 - 7.5), 7.5 + (12 - 20)) =
    // (24.5, -0.5).
    near(bed, [24.5, -0.5], "bedroom corner");
}

#[test]
fn one_undo_puts_the_block_its_grid_and_its_rooms_back() {
    let mut s = house();
    apply(
        &mut s,
        &transform(json!({"id": BLOCK, "move": [10.0, -4.0], "rotate": 0.3,
            "with_contents": true})),
        5,
    );
    s.undo(&core_model::Context::new(author(), 6)).unwrap();
    let (line, bed) = marks(&s);
    near(line, [0.0, -1.5], "line 1 start");
    near(bed, [2.0, 3.0], "bedroom corner");
}

#[test]
fn a_move_recorded_before_the_repair_replays_as_it_did() {
    // No `with_contents`: the block alone moves, as in every history saved before B0.18 T22.
    let mut s = house();
    apply(
        &mut s,
        &transform(json!({"id": BLOCK, "move": [10.0, -4.0]})),
        5,
    );
    let (line, bed) = marks(&s);
    near(line, [0.0, -1.5], "line 1 start");
    near(bed, [2.0, 3.0], "bedroom corner");
}

#[test]
fn turns_that_cancel_leave_the_grid_straight_not_a_full_turn() {
    // Review of 130: 0.1 + 0.7 - 0.8 adds up to about -1.1e-16 in floating point. Kept as a
    // turn just under zero wrapped to one full turn (6.283...), the grid would read as turned
    // and snapping to it would stop. It must read 0, within 1e-9 radians.
    let mut s = house();
    for (k, turn) in [0.1, 0.7, -0.8].into_iter().enumerate() {
        apply(
            &mut s,
            &transform(json!({"id": BLOCK, "rotate": turn, "with_contents": true})),
            5 + i64::try_from(k).unwrap(),
        );
    }
    let o = s.model().objects.get(&id(GRID)).unwrap();
    let r = o.properties["arc.grid.rotation"].value.as_f64().unwrap();
    assert!(r.abs() < 1e-9, "grid rotation {r}, expected 0 within 1e-9");
}

#[test]
fn a_pure_move_shifts_the_rooms_exactly() {
    // Review of 130: a move with no turn must not run a zero turn, which can add rounding.
    // The bedroom corner (2, 3) moved by (0.1, 0.7) is exactly 2 + 0.1 and 3 + 0.7.
    let mut s = house();
    apply(
        &mut s,
        &transform(json!({"id": BLOCK, "move": [0.1, 0.7], "with_contents": true})),
        5,
    );
    let outline = s.model().space_info(&id(BED)).unwrap().outline.unwrap();
    for (v, start) in outline
        .iter()
        .zip([[2.0, 3.0], [5.6, 3.0], [5.6, 7.2], [2.0, 7.2]])
    {
        assert_eq!(
            [v[0], v[1]],
            [start[0] + 0.1, start[1] + 0.7],
            "corner {start:?}"
        );
    }
}
