//! B0.18 check V4 (R4): a programme row may be the architect's own room, with a name and an
//! area; a programme of own rows alone, with no template, is accepted; a faulty own row is
//! refused and the programme is unchanged; a programme saved before the repair reads back
//! unchanged.

mod common;

use common::{apply, author, empty, fixture, raw};
use core_model::programme::Programme;
use core_model::{SavedState, Session};
use serde_json::{Value, json};

fn set(programme: &Value) -> Value {
    json!({"name": "programme.set", "version": 1, "args": {"programme": programme}})
}

fn own_rows() -> Value {
    json!({"circulation": 0.3, "rows": [
        {"name": "Puja room", "type": "puja_room", "count": 1, "size": {"area": 6.5}},
        {"name": "Study", "type": "study", "count": 2, "size": {"area": 12.0}},
        {"name": "Store", "type": "store", "count": 1, "size": {"area": 4.0}}]})
}

#[test]
fn v4_own_rows_are_accepted_and_read_back_equal() {
    let mut s = empty();
    apply(&mut s, &set(&own_rows()), 1);
    let expected: Programme = serde_json::from_value(own_rows()).unwrap();
    assert_eq!(s.model().project.programme.as_ref(), Some(&expected));
    assert_eq!(expected.template, None);
    // It writes back as it was given.
    assert_eq!(
        serde_json::to_value(s.model().project.programme.as_ref().unwrap()).unwrap(),
        own_rows()
    );
}

#[test]
fn v4_a_faulty_own_row_is_refused_and_the_programme_stays() {
    let mut s = empty();
    apply(&mut s, &set(&own_rows()), 1);
    let before = s.model().project.programme.clone();
    let hash = s.state_hash();
    let long: String = "a".repeat(81);
    for (row, says) in [
        (
            json!({"name": "Puja room", "type": "puja_room", "count": 1, "size": {"area": 0.0}}),
            "An own room needs a name and an area above 0 m²",
        ),
        (
            json!({"type": "puja_room", "count": 1, "size": {"area": 6.5}}),
            "An own room needs a name and an area above 0 m²",
        ),
        (
            json!({"name": long, "type": "puja_room", "count": 1, "size": {"area": 6.5}}),
            "at most 80 characters",
        ),
    ] {
        let p = json!({"circulation": 0.3, "rows": [row]});
        let e = s
            .apply(raw(&set(&p)), &core_model::Context::new(author(), 2))
            .unwrap_err();
        assert!(e.message.contains(says), "{says:?} not in {:?}", e.message);
        assert_eq!(s.model().project.programme, before);
        assert_eq!(s.state_hash(), hash);
    }
    // 80 characters is accepted.
    let p = json!({"circulation": 0.3, "rows": [
        {"name": "a".repeat(80), "type": "puja_room", "count": 1, "size": {"area": 6.5}}]});
    apply(&mut s, &set(&p), 3);
}

#[test]
fn v4_a_programme_saved_before_the_repair_is_refused() {
    // Replaces `v4_a_programme_saved_before_the_repair_reads_back_unchanged` (D-115): the
    // project saved in format 3 before B0.18 is now refused with the old-format message.
    let f = fixture("programme-before-b018.json");
    let saved: SavedState = serde_json::from_value(f["saved"].clone()).unwrap();
    assert_eq!(saved.format(), 3);
    let e = Session::open(core_model::Opening {
        project: common::project(),
        branch: common::option(),
        bundle: core_model::Bundle::standard(),
        saved: Some(saved),
        entries: vec![],
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .unwrap_err();
    assert_eq!(e.module_code, Some("core.model.old_format"), "{e}");
    assert_eq!(
        e.message,
        "This project was saved in an older format (3) and cannot be opened. Make it again \
         in this version"
    );
}

#[test]
fn d130_a_second_own_row_of_the_same_name_and_type_is_refused() {
    let mut s = empty();
    apply(&mut s, &set(&own_rows()), 1);
    let before = s.model().project.programme.clone();
    let hash = s.state_hash();
    let p = json!({"circulation": 0.3, "rows": [
        {"name": "Study", "type": "study", "count": 2, "size": {"area": 12.0}},
        {"name": "Store", "type": "store", "count": 1, "size": {"area": 4.0}},
        {"name": "Study", "type": "study", "count": 1, "size": {"area": 9.0}}]});
    let e = s
        .apply(raw(&set(&p)), &core_model::Context::new(author(), 2))
        .unwrap_err();
    assert_eq!(e.module_code, Some("core.model.invalid_programme"));
    assert!(
        e.message
            .contains("row 3: There is already a room named Study of type Study or home office in the programme"),
        "{:?}",
        e.message
    );
    assert_eq!(s.model().project.programme, before);
    assert_eq!(s.state_hash(), hash);
    // "Study or home office" is the label of `study` in the space-type library.
    // The same name with another type, and the same type with another name, are accepted.
    let p = json!({"circulation": 0.3, "rows": [
        {"name": "Study", "type": "study", "count": 2, "size": {"area": 12.0}},
        {"name": "Study", "type": "store", "count": 1, "size": {"area": 4.0}},
        {"name": "Study 2", "type": "study", "count": 1, "size": {"area": 9.0}}]});
    apply(&mut s, &set(&p), 3);
}
