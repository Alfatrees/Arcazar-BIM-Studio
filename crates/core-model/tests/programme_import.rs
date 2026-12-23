//! B0.15 checks of `core.model`: a project saved before the package opens as it was (V13,
//! V14); the row's new fields and their refusals (V6); typed words stay out of the log (V13).

mod common;
#[path = "common/host.rs"]
mod host;

use common::{author, empty, fixture, raw};
use core_model::{Bundle, Context, Opening, Session};
use host::Host;
use serde_json::{Value, json};

fn set(rows: Value) -> Value {
    json!({"name": "programme.set", "version": 2, "args": {"programme":
        {"circulation": 0.1, "rows": rows}}})
}

fn refused(rows: Value) -> String {
    let mut s = empty();
    let e = s
        .apply(raw(&set(rows)), &Context::new(author(), 1))
        .unwrap_err();
    assert_eq!(e.module_code, Some("core.model.invalid_programme"), "{e}");
    e.message
}

#[test]
fn v13_v14_a_project_of_before_with_its_own_catalogue_opens_as_it_was() {
    let f = fixture("project-before-b015.json");
    let read = |k: &str| f[k].clone();
    let files: Vec<(String, String)> = serde_json::from_value(read("bundle")).unwrap();
    let bundle = Bundle::from_files(files).unwrap();
    assert_eq!(bundle.fingerprint(), f["bundle_fingerprint"]);
    let saved: core_model::SavedState = serde_json::from_value(read("saved")).unwrap();
    let entries: Vec<core_model::Entry> = serde_json::from_value(read("entries")).unwrap();
    let after = saved.sequence();
    let s = Session::open(Opening {
        project: common::project(),
        branch: common::option(),
        bundle,
        saved: Some(saved),
        entries: entries.into_iter().filter(|e| e.sequence > after).collect(),
        stacks: serde_json::from_value(read("stacks")).unwrap(),
        texts: serde_json::from_value(read("texts")).unwrap(),
    })
    .unwrap();
    assert_eq!(s.stored_fingerprint(), f["stored_fingerprint"]);
    assert_eq!(s.state_hash(), f["state_hash"]);
    assert_eq!(
        serde_json::to_value(&s.model().project.programme).unwrap(),
        f["programme"]
    );
}

#[test]
fn v6_a_row_holds_the_new_fields_and_reads_back_as_it_was_given() {
    let rows = json!([
        {"name": "Consulting", "type": "consultation_room", "count": 3, "size": {"area": 14.0},
         "level": "ground", "unit": "Clinical / OPD", "notes": "Near the lift", "height": 3.0,
         "area_type": "net",
         "tags": [{"category": "Phase", "value": "1"}, {"category": "Building", "value": "A"}]},
        {"type": "staircase", "count": 1, "size": "M", "area_type": "excluded"}]);
    let mut s = empty();
    common::apply(&mut s, &set(rows.clone()), 1);
    let kept = serde_json::to_value(&s.model().project.programme).unwrap();
    assert_eq!(kept["rows"], rows);
}

#[test]
fn v6_a_row_is_told_apart_by_name_type_department_and_storey() {
    let toilet = |unit: &str, level: &str| {
        json!({"name": "Toilet", "type": "common_toilet",
        "count": 1, "size": {"area": 4.0}, "unit": unit, "level": level})
    };
    let mut s = empty();
    let rows = json!([
        toilet("OPD", "ground"),
        toilet("Ward", "ground"),
        toilet("OPD", "first")
    ]);
    common::apply(&mut s, &set(rows), 1);
    let why = refused(json!([toilet("OPD", "ground"), toilet("OPD", "ground")]));
    assert!(
        why.contains("row 2: There is already a room named Toilet"),
        "{why}"
    );
}

#[test]
fn v6_what_cannot_be_is_refused_with_its_row() {
    let with = |k: &str, v: Value| {
        let mut r = json!({"type": "bedroom", "count": 1, "size": "M"});
        r[k] = v;
        json!([r])
    };
    let tag = |c: &str, v: &str| json!({"category": c, "value": v});
    let long = "x".repeat(81);
    for (rows, words) in [
        (
            with("height", json!(0.0)),
            "a clear height of 0 m cannot be",
        ),
        (
            with("notes", json!("x".repeat(1001))),
            "at most 1,000 characters",
        ),
        (with("unit", json!(long)), "at most 80 characters"),
        (
            with("unit", json!("Clinical /  / OPD")),
            "a department without a name",
        ),
        (
            with("tags", json!([tag("Phase", "1"), tag("Phase", "2")])),
            "one value for Phase",
        ),
        (
            with("tags", json!([tag(" ", "1")])),
            "a tag needs a category and a value",
        ),
        (
            with("tags", json!([tag("Phase", "")])),
            "a tag needs a category and a value",
        ),
    ] {
        let why = refused(rows);
        assert!(why.starts_with("row 1: ") && why.contains(words), "{why}");
    }
}

#[test]
fn v13_no_typed_word_of_a_row_is_in_the_log() {
    let mut h = Host::new(Bundle::standard());
    let rows = json!([{"name": "SECRET-a", "type": "bedroom", "count": 1, "size": {"area": 9.0},
        "level": "SECRET-b", "unit": "SECRET-c", "notes": "SECRET-d",
        "tags": [{"category": "SECRET-e", "value": "SECRET-f"}]},
        {"name": "Guest", "type": "bedroom", "count": 1, "size": "M", "level": "ground"}]);
    h.apply(&author(), &set(rows.clone())).unwrap();
    h.save();
    h.undo(&author()).unwrap();
    h.redo(&author()).unwrap();
    for (what, text) in [
        ("the log", serde_json::to_string(&h.entries).unwrap()),
        ("the saved state", serde_json::to_string(&h.saved).unwrap()),
        ("the undo steps", serde_json::to_string(&h.stacks).unwrap()),
    ] {
        assert!(!text.contains("SECRET"), "{what}: {text}");
        // A storey the application knows is a word of its own, not a person's.
        if what != "the undo steps" {
            assert!(text.contains("\"ground\""), "{what}: {text}");
        }
    }
    let before = h.s.stored_fingerprint();
    h.reopen();
    assert_eq!(h.s.stored_fingerprint(), before);
    let kept = serde_json::to_value(&h.s.model().project.programme).unwrap();
    assert_eq!(kept["rows"], rows);
}

/// The place of the row the test room is linked to.
fn linked(s: &Session, room: &str) -> Option<u32> {
    let id = core_model::ObjectId::parse(room).unwrap();
    match &s.model().objects[&id].body {
        core_model::Body::Space { fulfils, .. } => fulfils.as_ref().map(|l| l.row),
        _ => panic!("a room"),
    }
}

#[test]
fn v5_the_rooms_of_a_row_follow_it_and_one_undo_brings_all_back() {
    let f = fixture("project-before-b015.json");
    const ROOM: &str = "0193c000000070008000000100000003";
    let mut h = Host::new(Bundle::standard());
    let who = author();
    // The house of the saved project, made again: a bedroom linked to row 0.
    for e in f["entries"].as_array().unwrap().iter().take(3) {
        let c = &e["command"];
        let mut args = c["args"].clone();
        args["name"] = json!("A name");
        h.apply(
            &who,
            &json!({"name": c["name"], "version": c["version"], "args": args}),
        )
        .unwrap();
    }
    let bed = json!({"name": "Bed", "type": "bedroom", "count": 1, "size": "M"});
    let guest = json!({"name": "Guest", "type": "bedroom", "count": 1, "size": "L"});
    let store = json!({"name": "Bed", "type": "store", "count": 1, "size": "M"});
    h.apply(&who, &set(json!([bed, guest]))).unwrap();
    h.apply(
        &who,
        &json!({"name": "space.link", "version": 1, "args": {"id": ROOM,
            "fulfils": {"row": 0, "type": "bedroom"}}}),
    )
    .unwrap();
    let next = |rows: Value, continues: Value| {
        let mut c = set(rows);
        c["args"]["continues"] = continues;
        c
    };
    // The two rows change places: the room stays with its own.
    h.apply(&who, &next(json!([guest, bed]), json!([1, 0])))
        .unwrap();
    assert_eq!(linked(&h.s, ROOM), Some(1));
    // The row goes, or becomes another type: the room is linked no more.
    for (rows, continues) in [
        (json!([guest]), json!([0])),
        (json!([guest, store]), json!([0, 1])),
    ] {
        h.apply(&who, &next(rows, continues)).unwrap();
        assert_eq!(linked(&h.s, ROOM), None);
        h.undo(&who).unwrap();
        assert_eq!(linked(&h.s, ROOM), Some(1));
    }
    h.undo(&who).unwrap();
    assert_eq!(linked(&h.s, ROOM), Some(0));
    // Without it no link is touched, as before.
    h.apply(&who, &set(json!([guest, bed]))).unwrap();
    assert_eq!(linked(&h.s, ROOM), Some(0));
    for bad in [json!([0]), json!([0, 0]), json!([0, 2])] {
        let e = h.apply(&who, &next(json!([guest, bed]), bad)).unwrap_err();
        assert_eq!(e.module_code, Some("core.model.invalid_programme"), "{e}");
    }
}

/// Without field names a typed word would pass the hiding of the log, and a height the check
/// of an agent's arguments (security review of 2026-12-23).
#[test]
fn v13_a_record_given_without_its_field_names_is_refused() {
    let mut h = Host::new(Bundle::standard());
    let row = json!({"name": "Bed", "type": "bedroom", "count": 1, "size": "M"});
    let listed = json!([
        "PLANTED",
        "bedroom",
        1,
        "M",
        null,
        null,
        null,
        9.0,
        null,
        []
    ]);
    let mut tagged = row.clone();
    tagged["tags"] = json!([["PLANTED", "1"]]);
    let whole = |programme: Value| json!({"name": "programme.set", "version": 2, "args": {"programme": programme}});
    let zone = "0193c000000070008000000100000009";
    for c in [
        set(json!([listed])),
        set(json!([tagged])),
        whole(json!([null, 0.2, [row]])),
        json!({"name": "programme.set", "version": 2, "args": [{"circulation": 0.2, "rows": [row]}]}),
        json!({"name": "zone.add", "version": 1, "args": [zone, "site", "PLANTED", "x"]}),
    ] {
        let e = h.apply(&author(), &c).unwrap_err();
        assert!(e.message.contains("field names"), "{c}: {e}");
    }
    h.apply(&author(), &set(json!([row]))).unwrap();
}

#[test]
fn v13_another_commands_unit_is_no_free_text() {
    let mut h = Host::new(Bundle::standard());
    let define = json!({"name": "property.define", "version": 1, "args": {
        "id": "prj.frontage", "label": "Frontage", "type": "number", "unit": "m",
        "kinds": ["block"]}});
    h.apply(&author(), &define).unwrap();
    h.save();
    let log = serde_json::to_value(&h.entries).unwrap();
    assert_eq!(log[0]["command"]["args"]["unit"], "m", "{log}");
    h.reopen();
    let model = serde_json::to_string(h.s.model()).unwrap();
    assert!(model.contains(r#""unit":"m""#), "{model}");
}
