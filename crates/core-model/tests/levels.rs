//! B0.18 checks V1 and V2 (R1, R2), and the core part of V5 (R5): a block made by
//! `block.add` or by promotion of a sketch at version 2 has one level per floor, made in
//! the same change; its levels follow its floors, floor height and base level; removing a
//! floor that holds a room is refused in plain words; an impossible floor height is
//! refused in plain words. Expected values are worked by hand beside each check.

mod common;

use common::{apply, author, empty, raw};
use core_model::{Body, Entry, ObjectId, Parent, Session};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};

const BLOCK: &str = "0193d000000070008000000000000b01";
const SKETCH: &str = "0193d000000070008000000000000b02";
const ROOM: &str = "0193d000000070008000000000000b03";
const OLD: &str = "0193d000000070008000000000000b04";

/// The identity a level of floor `i` of `block` must have: the first 32 hex digits of
/// SHA-256 of "<block>/level/<i>" (B0.18 log, section 3), worked here without the model.
fn level_id(block: &str, i: u32) -> String {
    let digest = Sha256::digest(format!("{block}/level/{i}").as_bytes());
    digest
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>()[..32]
        .to_string()
}

/// The levels under `block`, lowest first: (identity, name, elevation).
fn levels(s: &Session, block: &str) -> Vec<(String, String, f64)> {
    let parent = Parent::Object(ObjectId::parse(block).unwrap());
    let mut out: Vec<(String, String, f64)> = s
        .model()
        .objects
        .iter()
        .filter(|(_, o)| o.parent == parent)
        .filter_map(|(id, o)| match &o.body {
            Body::Level {
                name, elevation, ..
            } => Some((id.as_str().to_string(), name.clone(), *elevation)),
            _ => None,
        })
        .collect();
    out.sort_by(|a, b| a.2.total_cmp(&b.2));
    out
}

fn block_add(version: u32) -> Value {
    json!({"name": "block.add", "version": version, "args": {
        "id": BLOCK, "parent": "site", "name": "House",
        "footprint": {"box": {"centre": [10.0, 10.0], "width": 12.0, "depth": 10.0, "rotation": 0.0}},
        "floors": 4, "floor_height": 3.2, "base_level": 0.5}})
}

fn set_parameter(name: &str, value: Value) -> Value {
    json!({"name": "object.set_parameter", "version": 1, "args": {
        "id": BLOCK, "name": name, "value": value}})
}

/// Checks the levels' names and elevations, each elevation within 1 mm.
fn assert_levels(s: &Session, block: &str, expected: &[(&str, f64)]) {
    let got = levels(s, block);
    assert_eq!(got.len(), expected.len(), "levels: {got:?}");
    for (i, ((id, name, z), (want_name, want_z))) in got.iter().zip(expected).enumerate() {
        let i = u32::try_from(i).unwrap();
        assert_eq!(id, &level_id(block, i), "identity of floor {i}");
        assert_eq!(name, want_name, "name of floor {i}");
        assert!(
            (z - want_z).abs() <= 0.001,
            "floor {i}: expected {want_z} m, got {z} m, tolerance 1 mm"
        );
    }
}

#[test]
fn v1_a_block_comes_with_one_level_per_floor_and_one_undo_takes_them_all() {
    let mut s = empty();
    apply(&mut s, &block_add(2), 1);
    // 0.5 + i × 3.2: 0.5, 3.7, 6.9, 10.1 m.
    assert_levels(
        &s,
        BLOCK,
        &[
            ("Ground", 0.5),
            ("Level 1", 3.7),
            ("Level 2", 6.9),
            ("Level 3", 10.1),
        ],
    );
    s.undo(&core_model::Context::new(author(), 2)).unwrap();
    assert!(s.model().objects.is_empty(), "the block and its levels go");

    // A box sketch with 2 floors of 3 m, promoted: 0 + i × 3: 0 and 3 m.
    apply(
        &mut s,
        &json!({"name": "sketch.add", "version": 1, "args": {
            "id": SKETCH, "parent": "site", "label": "Studio", "target_area": null,
            "shape": {"box": {"centre": [30.0, 30.0], "width": 8.0, "depth": 6.0, "rotation": 0.0,
                              "floors": 2, "floor_height": 3.0}}}}),
        3,
    );
    apply(
        &mut s,
        &json!({"name": "sketch.promote", "version": 2, "args": {"id": SKETCH, "kind": "block"}}),
        4,
    );
    assert_levels(&s, SKETCH, &[("Ground", 0.0), ("Level 1", 3.0)]);
    s.undo(&core_model::Context::new(author(), 5)).unwrap();
    assert!(levels(&s, SKETCH).is_empty(), "the levels go with the undo");
    assert!(matches!(
        s.model().objects[&ObjectId::parse(SKETCH).unwrap()].body,
        Body::Sketch { .. }
    ));
}

#[test]
fn v1_version_1_commands_make_no_levels_as_before() {
    let mut s = empty();
    let mut v1 = block_add(1);
    v1["args"]["id"] = json!(OLD);
    apply(&mut s, &v1, 1);
    assert!(levels(&s, OLD).is_empty());
    // A block without levels gets none when its floors change.
    apply(
        &mut s,
        &json!({"name": "object.set_parameter", "version": 1, "args": {
            "id": OLD, "name": "floors", "value": 6}}),
        2,
    );
    assert!(levels(&s, OLD).is_empty());
}

#[test]
fn v2_levels_follow_the_floors_and_a_floor_with_a_room_stays() {
    let mut s = empty();
    apply(&mut s, &block_add(2), 1);
    apply(&mut s, &set_parameter("floors", json!(6)), 2);
    assert_eq!(levels(&s, BLOCK).len(), 6);
    apply(&mut s, &set_parameter("floor_height", json!(3.0)), 3);
    // 0.5 + i × 3.0: 0.5, 3.5, 6.5, 9.5, 12.5, 15.5 m.
    assert_levels(
        &s,
        BLOCK,
        &[
            ("Ground", 0.5),
            ("Level 1", 3.5),
            ("Level 2", 6.5),
            ("Level 3", 9.5),
            ("Level 4", 12.5),
            ("Level 5", 15.5),
        ],
    );
    // A room on Level 3 (floor 3).
    apply(
        &mut s,
        &json!({"name": "space.place", "version": 1, "args": {
            "id": ROOM, "level": level_id(BLOCK, 3), "type": "bedroom", "name": "Bedroom",
            "outline": [[5.0, 6.0, 0.0], [9.0, 6.0, 0.0], [9.0, 9.0, 0.0], [5.0, 9.0, 0.0]]}}),
        4,
    );
    let hash = s.state_hash();
    let e = s
        .apply(
            raw(&set_parameter("floors", json!(2))),
            &core_model::Context::new(author(), 5),
        )
        .unwrap_err();
    for part in ["Level 3", "House", "1 room"] {
        assert!(e.message.contains(part), "{part:?} not in {:?}", e.message);
    }
    assert!(
        !e.message.contains("1 rooms"),
        "the refusal says \"1 rooms\""
    );
    assert_eq!(s.state_hash(), hash, "the model is unchanged");

    apply(
        &mut s,
        &json!({"name": "object.delete", "version": 1, "args": {"id": ROOM}}),
        6,
    );
    apply(&mut s, &set_parameter("floors", json!(2)), 7);
    assert_levels(&s, BLOCK, &[("Ground", 0.5), ("Level 1", 3.5)]);

    // The base level moves every level: 1.0 + i × 3.0: 1.0 and 4.0 m.
    let seen = s.sequence();
    apply(
        &mut s,
        &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": BLOCK, "property": "arc.block.base_level", "value": 1.0, "seen_at": seen}]}}),
        8,
    );
    assert_levels(&s, BLOCK, &[("Ground", 1.0), ("Level 1", 4.0)]);
    // Floors through the property panel too: 3 floors, 1.0 + 2 × 3.0 = 7.0 m.
    let seen = s.sequence();
    apply(
        &mut s,
        &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": BLOCK, "property": "arc.block.floors", "value": 3, "seen_at": seen}]}}),
        9,
    );
    assert_levels(
        &s,
        BLOCK,
        &[("Ground", 1.0), ("Level 1", 4.0), ("Level 2", 7.0)],
    );

    // Replaying the whole history gives the same identities and the same state hash.
    let entries: Vec<Entry> = s.history().to_vec();
    let (replayed, upgrades) = Session::open(core_model::Opening {
        project: common::project(),
        branch: common::option(),
        bundle: core_model::Bundle::standard(),
        saved: None,
        entries,
        stacks: core_model::Stacks::default(),
        texts: s.texts().clone(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(upgrades.is_empty());
    assert_eq!(replayed.state_hash(), s.state_hash());
    assert_eq!(levels(&replayed, BLOCK), levels(&s, BLOCK));
}

#[test]
fn v2_the_refusal_counts_rooms_in_plural() {
    let mut s = empty();
    apply(&mut s, &block_add(2), 1);
    for (i, id) in [
        "0193d000000070008000000000000c01",
        "0193d000000070008000000000000c02",
    ]
    .iter()
    .enumerate()
    {
        let x = 5.0 * i as f64;
        apply(
            &mut s,
            &json!({"name": "space.place", "version": 1, "args": {
                "id": id, "level": level_id(BLOCK, 3), "type": "bedroom", "name": "Bedroom",
                "outline": [[x, 0.0, 0.0], [x + 4.0, 0.0, 0.0], [x + 4.0, 3.0, 0.0], [x, 3.0, 0.0]]}}),
            2,
        );
    }
    let e = s
        .apply(
            raw(&set_parameter("floors", json!(3))),
            &core_model::Context::new(author(), 3),
        )
        .unwrap_err();
    assert!(
        e.message.contains(
            "Level 3 of House holds 2 rooms; move or delete them before removing the floor"
        ),
        "the refusal does not name level 3, House and its 2 rooms"
    );
}

/// The words a plain refusal must not contain (V5).
const CODE_WORDS: &[&str] = &["floor_height", "invalid", "must be from", "{", "}", "_"];

fn assert_plain(message: &str, typed: &str) {
    // The refusal text is not printed: the code scan treats every refusal as possibly
    // holding a typed latitude or longitude (D-130).
    assert!(message.contains("more than 0"), "\"more than 0\" missing");
    assert!(
        message.contains("at most 100 m"),
        "\"at most 100 m\" missing"
    );
    assert!(message.contains(&format!("{typed} m")), "{typed} m missing");
    for w in CODE_WORDS {
        assert!(!message.contains(w), "{w:?} in the refusal");
    }
}

#[test]
fn v5_an_impossible_floor_height_is_refused_in_plain_words() {
    for (value, typed) in [
        (json!(0.0), "0"),
        (json!(-1.0), "-1"),
        (json!(100.01), "100.01"),
        (json!(120.0), "120"),
    ] {
        // Through block.add.
        let mut s = empty();
        let mut c = block_add(1);
        c["args"]["floor_height"] = value.clone();
        let e = s
            .apply(raw(&c), &core_model::Context::new(author(), 1))
            .unwrap_err();
        assert_plain(&e.message, typed);
        assert!(s.model().objects.is_empty());
        // Through a change of the block's floor height: refused, the height unchanged.
        apply(&mut s, &block_add(1), 2);
        let hash = s.state_hash();
        let e = s
            .apply(
                raw(&set_parameter("floor_height", value.clone())),
                &core_model::Context::new(author(), 3),
            )
            .unwrap_err();
        assert_plain(&e.message, typed);
        // The limit and the value cross as numbers, so a screen can write them in feet.
        let d = e.detail.as_ref().expect("the refusal carries its numbers");
        assert_eq!(d["quantity"], "length");
        assert_eq!(d["above"], 0.0);
        assert_eq!(d["at_most"], 100.0);
        assert_eq!(d["value"], value);
        assert_eq!(s.state_hash(), hash);
    }
    // Through the property panel: every value of 0 m or less, and above 100 m, gets the same
    // plain refusal with its numbers (review of PR 88, finding 1).
    for (value, typed) in [
        (json!(0.0), "0"),
        (json!(-1.0), "-1"),
        (json!(100.01), "100.01"),
        (json!(120.0), "120"),
    ] {
        let mut s = empty();
        apply(&mut s, &block_add(1), 1);
        let hash = s.state_hash();
        let seen = s.sequence();
        let e = s
            .apply(
                raw(
                    &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
                    {"element": BLOCK, "property": "arc.block.floor_height", "value": value,
                     "seen_at": seen}]}}),
                ),
                &core_model::Context::new(author(), 2),
            )
            .unwrap_err();
        assert_plain(&e.message, typed);
        let d = e.detail.as_ref().expect("the refusal carries its numbers");
        assert_eq!(
            (d["above"].clone(), d["at_most"].clone()),
            (json!(0.0), json!(100.0))
        );
        assert_eq!(d["value"], value);
        assert_eq!(s.state_hash(), hash);
    }
}

// Review of PR 88 ---------------------------------------------------------------------

fn refused(s: &mut Session, c: &Value) -> String {
    let hash = s.state_hash();
    let e = s
        .apply(raw(c), &core_model::Context::new(author(), 99))
        .unwrap_err();
    assert_eq!(s.state_hash(), hash, "the model is unchanged");
    e.message
}

#[test]
fn review_2_a_level_made_with_its_block_follows_the_floors_only() {
    let mut s = empty();
    apply(&mut s, &block_add(2), 1);
    let level1 = level_id(BLOCK, 1);
    let says = "Level 1 of House comes from the element's floors; change the floors instead";
    // It cannot be deleted on its own.
    let m = refused(
        &mut s,
        &json!({"name": "object.delete", "version": 1, "args": {"id": level1}}),
    );
    assert!(m.contains(says), "{m}");
    // Nor can its elevation be set, by parameter or by property.
    let m = refused(
        &mut s,
        &json!({"name": "object.set_parameter", "version": 1, "args": {
            "id": level1, "name": "elevation", "value": 2.0}}),
    );
    assert!(m.contains(says), "{m}");
    let seen = s.sequence();
    let m = refused(
        &mut s,
        &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": level1, "property": "arc.level.elevation", "value": 2.0, "seen_at": seen}]}}),
    );
    assert!(m.contains(says), "{m}");
    // Its name can change, and deleting the block takes its levels with it.
    apply(
        &mut s,
        &json!({"name": "object.set_parameter", "version": 1, "args": {
            "id": level1, "name": "name", "value": "First floor"}}),
        2,
    );
    apply(
        &mut s,
        &json!({"name": "object.delete", "version": 1, "args": {"id": BLOCK}}),
        3,
    );
    assert!(s.model().objects.is_empty());
}

#[test]
fn review_2_a_floor_whose_level_holds_anything_stays() {
    let mut s = empty();
    apply(&mut s, &block_add(2), 1);
    // Two sketch objects on Level 3, no rooms.
    for (i, id) in [
        "0193d000000070008000000000000d01",
        "0193d000000070008000000000000d02",
    ]
    .iter()
    .enumerate()
    {
        apply(
            &mut s,
            &json!({"name": "sketch.add", "version": 1, "args": {
                "id": id, "parent": level_id(BLOCK, 3), "label": "s", "target_area": null,
                "shape": {"bubble": {"centre": [5.0 * i as f64, 0.0], "area": 10.0}}}}),
            2,
        );
    }
    let m = refused(&mut s, &set_parameter("floors", json!(3)));
    assert!(
        m.contains(
            "Level 3 of House holds 2 other objects; move or delete them before removing the floor"
        ),
        "{m}"
    );
    assert_eq!(levels(&s, BLOCK).len(), 4);
}

#[test]
fn review_4_planning_orders_levels_by_their_height_above_the_datum() {
    // A block at base level 0.5 m with 4 floors of 3.2 m: made levels at 0.5, 3.7, 6.9 and
    // 10.1 m above the datum. A level added by level.add at 0.2 m stands 0.2 m above the
    // base level, at 0.5 + 0.2 = 0.7 m: just above Ground, so Ground is the level below it.
    let mut s = empty();
    apply(&mut s, &block_add(2), 1);
    let mezzanine = "0193d000000070008000000000000e01";
    apply(
        &mut s,
        &json!({"name": "level.add", "version": 1, "args": {
            "id": mezzanine, "parent": BLOCK, "name": "Mezzanine", "elevation": 0.2}}),
        2,
    );
    apply(
        &mut s,
        &json!({"name": "space.place", "version": 1, "args": {
            "id": ROOM, "level": level_id(BLOCK, 0), "type": "bedroom", "name": "Bedroom",
            "outline": [[5.0, 6.0, 0.0], [9.0, 6.0, 0.0], [9.0, 9.0, 0.0], [5.0, 9.0, 0.0]]}}),
        3,
    );
    let at =
        core_model::planning::LayoutIn::from_model(s.model(), &ObjectId::parse(mezzanine).unwrap())
            .unwrap();
    assert_eq!(at.below.len(), 1, "Ground is below the mezzanine");
    assert_eq!(at.below[0].id, ROOM);
    assert!(at.upper, "the mezzanine is above the lowest level");
    let ground = core_model::planning::LayoutIn::from_model(
        s.model(),
        &ObjectId::parse(&level_id(BLOCK, 0)).unwrap(),
    )
    .unwrap();
    assert!(!ground.upper, "Ground is the lowest level");
}

/// B0.17, the rehearsal of E5: a refusal names the thing as the screen does, never "block".
#[test]
fn a_refused_promotion_says_element() {
    let mut s = empty();
    apply(&mut s, &block_add(2), 1);
    let m = refused(
        &mut s,
        &json!({"name": "sketch.promote", "version": 2, "args": {"id": BLOCK, "kind": "block"}}),
    );
    assert!(m.contains("this is an element"), "{m}");
    apply(
        &mut s,
        &json!({"name": "sketch.add", "version": 1, "args": {
            "id": SKETCH, "parent": "site", "label": "Studio", "target_area": null,
            "shape": {"box": {"centre": [30.0, 30.0], "width": 8.0, "depth": 6.0, "rotation": 0.0,
                              "floors": null, "floor_height": 3.0}}}}),
        2,
    );
    let m = refused(
        &mut s,
        &json!({"name": "sketch.promote", "version": 2, "args": {"id": SKETCH, "kind": "block"}}),
    );
    assert!(m.contains("before promoting it to an element"), "{m}");
    // B0.26 F45: it names what is missing alone, and where it is typed.
    assert!(
        m.contains("Type the floors of \"Studio\" in its Parameters"),
        "{m}"
    );
}
