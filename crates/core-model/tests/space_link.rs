//! B0.14 T7: `space.link` stores a room's `Fulfils` and `AlignedTo` links (D-133).

mod common;

use common::{apply, author, empty, raw};
use core_model::{Context, Session};
use serde_json::{Value, json};

const BLOCK: &str = "0193c000000070008000000000000001";
const GROUND: &str = "0193c000000070008000000000000002";
const GRID: &str = "0193c000000070008000000000000005";
const ROOM: &str = "0193c000000070008000000100000003";

fn house() -> Session {
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [6.0, 5.0], "width": 12.0,
            "depth": 10.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
        1,
    );
    apply(
        &mut s,
        &json!({"name": "level.add", "version": 1, "args": {"id": GROUND, "parent": BLOCK,
            "name": "L", "elevation": 0.0}}),
        2,
    );
    apply(
        &mut s,
        &json!({"name": "space.place", "version": 1, "args": {"id": ROOM, "level": GROUND,
            "type": "bedroom", "name": "Bedroom", "outline": [[3.3, 0.0, 0.0], [6.6, 0.0, 0.0],
            [6.6, 3.9, 0.0], [3.3, 3.9, 0.0]]}}),
        3,
    );
    apply(
        &mut s,
        &json!({"name": "programme.set", "version": 1, "args": {"programme": {"circulation": 0.3,
            "rows": [{"name": "Bed", "type": "bedroom", "count": 2, "size": {"area": 12.0}}]}}}),
        4,
    );
    apply(
        &mut s,
        &json!({"name": "grid.set", "version": 1, "args": {"id": GRID, "block": BLOCK,
            "origin": [0.0, 0.0], "across": [3.3, 3.3], "along": [3.9]}}),
        5,
    );
    s
}

fn link(args: Value) -> Value {
    json!({"name": "space.link", "version": 1, "args": args})
}

fn room(s: &Session) -> Value {
    serde_json::to_value(&s.model().objects[&core_model::ObjectId::parse(ROOM).unwrap()]).unwrap()
}

#[test]
fn space_link_stores_the_rooms_row_and_grid_lines_and_undo_takes_them_back() {
    let mut s = house();
    let before = room(&s);
    apply(
        &mut s,
        &link(json!({"id": ROOM, "fulfils": {"row": 0, "type": "bedroom"},
            "aligned_to": [{"grid": GRID, "axis": "across", "index": 2}]})),
        6,
    );
    let r = room(&s);
    assert_eq!(r["fulfils"], json!({"row": 0, "type": "bedroom"}));
    assert_eq!(
        r["aligned_to"],
        json!([{"grid": GRID, "axis": "across", "index": 2}])
    );
    s.undo(&Context::new(author(), 7)).unwrap();
    assert_eq!(room(&s), before);
    assert!(before.get("fulfils").is_none() && before.get("aligned_to").is_none());
}

#[test]
fn space_link_refuses_a_row_or_a_line_that_is_not_there_or_an_object_that_is_not_a_room() {
    let mut s = house();
    let hash = s.state_hash();
    for (args, says) in [
        (
            json!({"id": ROOM, "fulfils": {"row": 1, "type": "bedroom"}}),
            "row 2",
        ),
        (
            json!({"id": ROOM, "fulfils": {"row": 0, "type": "kitchen"}}),
            "Kitchen",
        ),
        // Two bays across make three lines, 0 to 2.
        (
            json!({"id": ROOM, "aligned_to": [{"grid": GRID, "axis": "across", "index": 3}]}),
            "line",
        ),
        (
            json!({"id": ROOM, "aligned_to": [{"grid": BLOCK, "axis": "across", "index": 0}]}),
            "grid",
        ),
        (json!({"id": GROUND, "fulfils": null}), "room"),
        // The largest row number a command can carry (review round 1): refused, no overflow.
        (
            json!({"id": ROOM, "fulfils": {"row": u32::MAX, "type": "bedroom"}}),
            "row 4294967296",
        ),
        // The same line twice.
        (
            json!({"id": ROOM, "aligned_to": [{"grid": GRID, "axis": "across", "index": 1},
            {"grid": GRID, "axis": "across", "index": 1}]}),
            "twice",
        ),
    ] {
        let e = s
            .apply(raw(&link(args.clone())), &Context::new(author(), 9))
            .unwrap_err();
        assert_eq!(
            e.module_code,
            Some("core.model.bad_link"),
            "the link was refused with another code"
        );
        assert!(
            e.message.contains(says),
            "the refusal does not name what is wrong: {says:?}"
        );
        assert_eq!(s.state_hash(), hash);
    }
}

#[test]
fn space_link_refuses_the_grid_of_another_block() {
    let mut s = house();
    let other = "0193c000000070008000000000000011";
    let other_grid = "0193c000000070008000000000000012";
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {"id": other, "parent": "site",
            "name": "Shed", "footprint": {"box": {"centre": [30.0, 5.0], "width": 6.0,
            "depth": 6.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
        6,
    );
    apply(
        &mut s,
        &json!({"name": "grid.set", "version": 1, "args": {"id": other_grid, "block": other,
            "origin": [27.0, 2.0], "across": [3.0], "along": [3.0]}}),
        7,
    );
    let e = s
        .apply(
            raw(&link(json!({"id": ROOM,
                "aligned_to": [{"grid": other_grid, "axis": "across", "index": 0}]}))),
            &Context::new(author(), 8),
        )
        .unwrap_err();
    assert_eq!(
        e.module_code,
        Some("core.model.bad_link"),
        "the link was refused with another code"
    );
    assert!(
        e.message.contains("another element"),
        "the refusal does not say the grid is another element's"
    );
}
