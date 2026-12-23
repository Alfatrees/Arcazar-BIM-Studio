//! B0.11 module B1 (`core.model`): property values on the model and their commands (R2, R3,
//! R4, R9, R20; V22), decided in D-088. Expected values are written out by hand beside each
//! test; areas from the formula width × depth.

mod common;

use common::{apply, author, empty, option, project, raw};
use core_model::{Author, GivenBy, ModelError, SavedState, Session};
use serde_json::{Value, json};

const ZONE: &str = "0193c000000070008000000000000001";
const BLOCK: &str = "0193c000000070008000000000000002";
const LEVEL: &str = "0193c000000070008000000000000003";
const SKETCH: &str = "0193c000000070008000000000000004";

fn person() -> Author {
    author()
}

fn agent() -> Author {
    Author::agent_run(
        core_model::AgentRunId::parse("0193d0000000700080000000000000aa").unwrap(),
        core_model::PersonId::parse("0193d000000070008000000000000003").unwrap(),
    )
}

/// A plot 30 × 40 m, a zone, a box block 10 × 12.5 m of 2 floors at 3 m, one level.
fn model() -> Session {
    let mut s = empty();
    for c in [
        json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front", "road_width": null}, {"role": "side", "road_width": null},
                      {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}}),
        json!({"name": "zone.add", "version": 1, "args": {
            "id": ZONE, "parent": "site", "name": "Z", "use": "residential"}}),
        json!({"name": "block.add", "version": 1, "args": {
            "id": BLOCK, "parent": ZONE, "name": "Block A",
            "footprint": {"box": {"centre": [10.0, 10.0], "width": 10.0, "depth": 12.5, "rotation": 0.0}},
            "floors": 2, "floor_height": 3.0, "base_level": 0.0}}),
        json!({"name": "level.add", "version": 1, "args": {
            "id": LEVEL, "parent": BLOCK, "name": "Ground", "elevation": 0.0}}),
    ] {
        apply(&mut s, &c, 0);
    }
    s
}

fn set(lines: Value) -> Value {
    json!({"name": "object.set_properties", "version": 1, "args": {"lines": lines}})
}

fn line(element: &str, property: &str, value: Value, seen_at: u64) -> Value {
    json!({"element": element, "property": property, "value": value, "seen_at": seen_at})
}

fn run(s: &mut Session, who: Author, c: &Value) -> Result<core_model::Applied, ModelError> {
    s.apply(raw(c), &core_model::Context::new(who, 1))
}

fn value(s: &Session, element: &str, property: &str) -> Value {
    s.property(element, property)
        .unwrap_or_else(|| panic!("{element} has no readable property {property}"))
        .value
}

/// Refused with the module code, and nothing changed: the hash and the history.
fn refused(s: &mut Session, who: Author, c: &Value, module_code: &str) -> ModelError {
    let (hash, len) = (s.state_hash(), s.history().len());
    let e = run(s, who, c).expect_err("the command must be refused");
    assert_eq!(e.module_code, Some(module_code), "{e}");
    assert!(!e.message.is_empty());
    assert_eq!(s.state_hash(), hash, "the model changed");
    assert_eq!(s.history().len(), len, "the history changed");
    e
}

// R2 -------------------------------------------------------------------------------------

#[test]
fn a_stored_value_is_set_and_read_with_who_gave_it() {
    let mut s = model();
    let seen = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.fire_rating", json!(120), seen)])),
    )
    .unwrap();
    assert_eq!(value(&s, BLOCK, "arc.fire_rating"), json!(120));
    let given = s.property(BLOCK, "arc.fire_rating").unwrap().given.unwrap();
    assert_eq!(given.by, GivenBy::Person);
    assert!(!given.proposed);
    assert_eq!(given.person, person().person);
}

#[test]
fn a_value_that_drives_geometry_goes_to_the_cores_own_field() {
    // Footprint area: 10 × 12.5 = 125 m²; after width 12: 12 × 12.5 = 150 m².
    let mut s = model();
    assert_eq!(s.value(BLOCK, "footprint_area"), Some(125.0));
    let seen = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.width", json!(12.0), seen)])),
    )
    .unwrap();
    assert_eq!(s.value(BLOCK, "footprint_area"), Some(150.0));
    assert_eq!(value(&s, BLOCK, "arc.width"), json!(12.0));
    // Floors 2 → 3: built-up area 150 × 3 = 450 m².
    let seen = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.block.floors", json!(3), seen)])),
    )
    .unwrap();
    assert_eq!(s.value(BLOCK, "built_up_area"), Some(450.0));
    // Undo brings floors back: 150 × 2 = 300 m².
    s.undo(&core_model::Context::new(person(), 2)).unwrap();
    assert_eq!(s.value(BLOCK, "built_up_area"), Some(300.0));
    assert_eq!(value(&s, BLOCK, "arc.block.floors"), json!(2));
}

#[test]
fn every_property_of_a_modelled_element_is_readable() {
    let s = model();
    let block: Vec<String> = s
        .properties(BLOCK)
        .unwrap()
        .into_iter()
        .map(|r| r.id)
        .collect();
    // The block's properties in kinds/model.json, written out by hand.
    for id in [
        "arc.name",
        "arc.block.floors",
        "arc.block.floor_height",
        "arc.block.base_level",
        "arc.width",
        "arc.depth",
        "arc.block.occupancy_group",
        "arc.block.structural_system",
        "arc.block.basements",
        "arc.block.sprinklered",
        "arc.fire_rating",
        "arc.footprint_area",
        "arc.built_up_area",
        "arc.overall_height",
        "arc.reference",
        "arc.status",
        "arc.description",
        "arc.layer",
        "arc.classification",
        "arc.comments",
        "arc.target_lod",
    ] {
        assert!(block.contains(&id.to_string()), "block lacks {id}");
    }
    assert_eq!(value(&s, BLOCK, "arc.name"), json!("Block A"));
    // Computed: footprint 125 m², built-up 125 × 2 = 250 m², height 2 × 3 = 6 m.
    assert_eq!(value(&s, BLOCK, "arc.footprint_area"), json!(125.0));
    assert_eq!(value(&s, BLOCK, "arc.built_up_area"), json!(250.0));
    assert_eq!(value(&s, BLOCK, "arc.overall_height"), json!(6.0));
    assert!(s.property(BLOCK, "arc.footprint_area").unwrap().computed);
    assert_eq!(value(&s, BLOCK, "arc.fire_rating"), Value::Null);
    // Site: plot 30 × 40 = 1200 m², perimeter 2 × (30 + 40) = 140 m.
    assert_eq!(value(&s, "site", "arc.site.plot_area"), json!(1200.0));
    assert_eq!(value(&s, "site", "arc.perimeter"), json!(140.0));
    assert_eq!(value(&s, LEVEL, "arc.level.elevation"), json!(0.0));
    assert!(s.properties("0193c0000000700080000000000000ff").is_err());
}

#[test]
fn the_project_and_the_site_take_values_too() {
    let mut s = model();
    let seen = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([
            line("project", "arc.name", json!("Housing at Noida"), seen),
            line("project", "arc.project.client", json!("A client"), seen),
            line("site", "arc.site.authority", json!("Noida Authority"), seen),
        ])),
    )
    .unwrap();
    assert_eq!(s.model().project.name, "Housing at Noida");
    assert_eq!(
        value(&s, "project", "arc.project.client"),
        json!("A client")
    );
    assert_eq!(
        value(&s, "site", "arc.site.authority"),
        json!("Noida Authority")
    );
    // The site has no location yet, so its latitude cannot be typed alone.
    let seen = s.sequence();
    refused(
        &mut s,
        person(),
        &set(json!([line(
            "site",
            "arc.site.latitude",
            json!(28.5),
            seen
        )])),
        "core.model.no_location",
    );
}

#[test]
fn a_null_clears_a_value() {
    let mut s = model();
    let seen = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.comments", json!("check"), seen)])),
    )
    .unwrap();
    let seen = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.comments", Value::Null, seen)])),
    )
    .unwrap();
    assert_eq!(value(&s, BLOCK, "arc.comments"), Value::Null);
    assert!(s.property(BLOCK, "arc.comments").unwrap().given.is_none());
}

// R3, R20, V22 ---------------------------------------------------------------------------

#[test]
fn v22_three_lines_the_second_out_of_range_refused_whole() {
    let mut s = model();
    let seen = s.sequence();
    // Fire rating cannot be negative (properties.json, D-100); -999 is impossible.
    let c = set(json!([
        line(BLOCK, "arc.comments", json!("first"), seen),
        line(BLOCK, "arc.fire_rating", json!(-999), seen),
        line(BLOCK, "arc.description", json!("third"), seen),
    ]));
    let e = refused(&mut s, person(), &c, "core.catalogue.out_of_range");
    assert!(
        e.message.starts_with("line 2:"),
        "the refusal does not name the line it should"
    );
    assert_eq!(value(&s, BLOCK, "arc.comments"), Value::Null);
}

#[test]
fn r3_each_kind_of_fault_is_refused_with_its_code() {
    let mut s = model();
    let seen = s.sequence();
    for (prop, v, code) in [
        (
            "arc.no_such_thing",
            json!(1),
            "core.catalogue.unknown_property",
        ),
        (
            "arc.space.type",
            json!("kitchen"),
            "core.catalogue.not_applicable",
        ),
        ("arc.footprint_area", json!(10.0), "core.catalogue.computed"),
        (
            "arc.block.floors",
            json!("two"),
            "core.catalogue.wrong_type",
        ),
        ("arc.fire_rating", json!(-5), "core.catalogue.out_of_range"),
    ] {
        let e = refused(
            &mut s,
            person(),
            &set(json!([line(BLOCK, prop, v, seen)])),
            code,
        );
        assert!(
            e.message.starts_with("line 1:"),
            "the refusal does not name the line it should"
        );
    }
    // A width on a block whose footprint is free has no number to set (B0.3 keeps outlines).
    let free = "0193c000000070008000000000000010";
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {
        "id": free, "parent": "site", "name": "Free",
        "footprint": {"free": {"outline": [[0.0, 20.0, 0.0], [5.0, 20.0, 0.0], [5.0, 25.0, 0.0]]}},
        "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
        0,
    );
    let seen = s.sequence();
    refused(
        &mut s,
        person(),
        &set(json!([line(free, "arc.width", json!(4.0), seen)])),
        "core.catalogue.not_applicable",
    );
    // An element that does not exist, and a geometry the core refuses (width 0).
    refused(
        &mut s,
        person(),
        &set(json!([line(
            "0193c0000000700080000000000000ff",
            "arc.comments",
            json!("x"),
            seen
        )])),
        "core.model.unknown_element",
    );
    let e = s
        .apply(
            raw(&set(json!([line(BLOCK, "arc.width", json!(0.0), seen)]))),
            &core_model::Context::new(person(), 1),
        )
        .expect_err("a zero width is refused");
    assert!(
        e.message.starts_with("line 1:"),
        "the refusal does not name the line it should"
    );
    // An empty command, and a property named twice.
    refused(&mut s, person(), &set(json!([])), "core.model.no_lines");
    refused(
        &mut s,
        person(),
        &set(json!([
            line(BLOCK, "arc.comments", json!("a"), seen),
            line(BLOCK, "arc.comments", json!("b"), seen),
        ])),
        "core.model.repeated_line",
    );
}

// R4 -------------------------------------------------------------------------------------

#[test]
fn r4_an_agents_value_is_proposed_until_a_person_confirms_it() {
    let mut s = model();
    let seen = s.sequence();
    run(
        &mut s,
        agent(),
        &set(json!([line(BLOCK, "arc.fire_rating", json!(90), seen)])),
    )
    .unwrap();
    let g = s.property(BLOCK, "arc.fire_rating").unwrap().given.unwrap();
    assert_eq!(g.by, GivenBy::Agent);
    assert!(g.proposed);
    assert_eq!(g.agent_run, agent().agent_run);

    let confirm = json!({"name": "property.confirm", "version": 1, "args": {
        "lines": [{"element": BLOCK, "property": "arc.fire_rating"}]}});
    let e = refused(&mut s, agent(), &confirm, "core.model.confirm_not_allowed");
    // The whole command is refused, in the specification's words (section 5).
    assert_eq!(e.message, "Only a person can confirm a value.");

    run(&mut s, person(), &confirm).unwrap();
    let g = s.property(BLOCK, "arc.fire_rating").unwrap().given.unwrap();
    assert!(!g.proposed);
    assert_eq!(g.confirmed_by, Some(person().person));
    assert_eq!(
        g.by,
        GivenBy::Agent,
        "it stays the agent's value, now confirmed"
    );
    // Nothing left to confirm.
    refused(&mut s, person(), &confirm, "core.model.not_proposed");
    // Undo takes the confirmation back: proposed again.
    s.undo(&core_model::Context::new(person(), 2)).unwrap();
    assert!(
        s.property(BLOCK, "arc.fire_rating")
            .unwrap()
            .given
            .unwrap()
            .proposed
    );
}

#[test]
fn r4_a_persons_value_replaces_a_proposal_and_only_a_person_may_import() {
    let mut s = model();
    let seen = s.sequence();
    run(
        &mut s,
        agent(),
        &set(json!([line(BLOCK, "arc.fire_rating", json!(90), seen)])),
    )
    .unwrap();
    let seen = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.fire_rating", json!(120), seen)])),
    )
    .unwrap();
    let g = s.property(BLOCK, "arc.fire_rating").unwrap().given.unwrap();
    assert_eq!((g.by, g.proposed), (GivenBy::Person, false));

    let seen = s.sequence();
    let mut imported = line(BLOCK, "arc.reference", json!("B-01"), seen);
    imported["by"] = json!("import");
    refused(
        &mut s,
        agent(),
        &set(json!([imported.clone()])),
        "core.model.import_not_allowed",
    );
    run(&mut s, person(), &set(json!([imported]))).unwrap();
    let g = s.property(BLOCK, "arc.reference").unwrap().given.unwrap();
    assert_eq!((g.by, g.proposed), (GivenBy::Import, false));
}

#[test]
fn a_design_command_drops_the_note_of_who_gave_a_geometry_value() {
    let mut s = model();
    let seen = s.sequence();
    run(
        &mut s,
        agent(),
        &set(json!([line(BLOCK, "arc.width", json!(11.0), seen)])),
    )
    .unwrap();
    assert!(
        s.property(BLOCK, "arc.width")
            .unwrap()
            .given
            .unwrap()
            .proposed
    );
    apply(
        &mut s,
        &json!({"name": "object.transform", "version": 1, "args": {
        "id": BLOCK, "size": {"width": 14.0, "depth": 12.5}}}),
        0,
    );
    let r = s.property(BLOCK, "arc.width").unwrap();
    assert_eq!(r.value, json!(14.0));
    assert!(r.given.is_none(), "the agent did not give 14 m");
}

// Out-of-date edits (D-088 item 5) -------------------------------------------------------

#[test]
fn an_edit_made_on_an_old_reading_is_refused_with_the_present_value() {
    let mut s = model();
    let read_at = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.fire_rating", json!(60), read_at)])),
    )
    .unwrap();
    // Someone else read before that change and now writes.
    let e = refused(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.fire_rating", json!(90), read_at)])),
        "core.model.stale_value",
    );
    assert_eq!(
        e.message,
        "line 1: arc.fire_rating was changed since you read it; it is now 60."
    );
    // Another property of the same block is not out of date.
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.comments", json!("ok"), read_at)])),
    )
    .unwrap();
    // An undo is a change too.
    let now = s.sequence();
    s.undo(&core_model::Context::new(person(), 2)).unwrap();
    refused(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.comments", json!("again"), now)])),
        "core.model.stale_value",
    );
    // A geometry value changed by a design command is out of date as well.
    let before = s.sequence();
    apply(
        &mut s,
        &json!({"name": "object.transform", "version": 1, "args": {
        "id": BLOCK, "size": {"width": 14.0, "depth": 12.5}}}),
        0,
    );
    refused(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.width", json!(9.0), before)])),
        "core.model.stale_value",
    );
    assert_eq!(s.property_changed_at(BLOCK, "arc.width"), s.sequence());
}

#[test]
fn a_stored_command_always_replays_even_if_it_would_now_be_out_of_date() {
    // Entry 2 was read at 0 but stored after entry 1. It was accepted when it was applied;
    // replaying must accept it again. Since B0.14 an entry carries its change set, so the
    // late entry is made as it was really made: applied where it was accepted, on the state
    // before entry 1, then stored after it.
    let mut s = model();
    let base = s.sequence();
    let mut elsewhere = s.clone();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.comments", json!("one"), base)])),
    )
    .unwrap();
    let mut entries = s.history().to_vec();
    let made = run(
        &mut elsewhere,
        person(),
        &set(json!([line(BLOCK, "arc.comments", json!("two"), base)])),
    )
    .unwrap();
    let mut late = made.entry;
    late.sequence = entries.last().unwrap().sequence + 1;
    entries.push(late);
    // The host keeps the texts each change wrote, in the order it stores the changes (R14).
    let mut texts = s.texts().clone();
    texts.absorb(&made.texts);
    let (opened, _) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: None,
        entries,
        stacks: core_model::Stacks::default(),
        texts,
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert_eq!(value(&opened, BLOCK, "arc.comments"), json!("two"));
}

// R9 -------------------------------------------------------------------------------------

fn define_fire_zone() -> Value {
    json!({"name": "property.define", "version": 1, "args": {
        "id": "prj.fire_zone", "label": "Fire zone", "type": "choice",
        "values": ["A", "B"], "kinds": ["block"], "required_from": "lod200"}})
}

#[test]
fn r9_a_project_defines_uses_and_retires_its_own_property() {
    let mut s = model();
    run(&mut s, person(), &define_fire_zone()).unwrap();
    assert!(
        s.properties(BLOCK)
            .unwrap()
            .iter()
            .any(|r| r.id == "prj.fire_zone")
    );
    let seen = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "prj.fire_zone", json!("A"), seen)])),
    )
    .unwrap();
    assert_eq!(value(&s, BLOCK, "prj.fire_zone"), json!("A"));
    // Checked like a catalogue property: a value not in the list, and a kind it does not
    // apply to.
    let seen = s.sequence();
    refused(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "prj.fire_zone", json!("C"), seen)])),
        "core.catalogue.wrong_type",
    );
    refused(
        &mut s,
        person(),
        &set(json!([line(LEVEL, "prj.fire_zone", json!("A"), seen)])),
        "core.catalogue.not_applicable",
    );
    // Defined twice: refused.
    refused(
        &mut s,
        person(),
        &define_fire_zone(),
        "core.model.already_defined",
    );

    let retire = json!({"name": "property.retire", "version": 1, "args": {"id": "prj.fire_zone"}});
    run(&mut s, person(), &retire).unwrap();
    assert!(
        !s.properties(BLOCK)
            .unwrap()
            .iter()
            .any(|r| r.id == "prj.fire_zone")
    );
    let seen = s.sequence();
    refused(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "prj.fire_zone", json!("B"), seen)])),
        "core.catalogue.unknown_property",
    );
    // A retired name is never used again.
    refused(
        &mut s,
        person(),
        &define_fire_zone(),
        "core.model.already_defined",
    );
    // Undoing the retirement brings the value back.
    s.undo(&core_model::Context::new(person(), 2)).unwrap();
    assert_eq!(value(&s, BLOCK, "prj.fire_zone"), json!("A"));
}

#[test]
fn r9_another_project_never_sees_it() {
    let mut a = model();
    run(&mut a, person(), &define_fire_zone()).unwrap();
    let mut b = model();
    assert!(
        !b.properties(BLOCK)
            .unwrap()
            .iter()
            .any(|r| r.id == "prj.fire_zone")
    );
    let seen = b.sequence();
    refused(
        &mut b,
        person(),
        &set(json!([line(BLOCK, "prj.fire_zone", json!("A"), seen)])),
        "core.catalogue.unknown_property",
    );
}

#[test]
fn r9_a_definition_is_checked() {
    let mut s = model();
    for (args, code) in [
        (
            json!({"id": "arc.mine", "label": "Mine", "type": "text", "kinds": ["block"]}),
            "core.model.bad_definition",
        ),
        (
            json!({"id": "prj.Bad Name", "label": "x", "type": "text", "kinds": ["block"]}),
            "core.model.bad_definition",
        ),
        (
            json!({"id": "prj.x", "label": "", "type": "text", "kinds": ["block"]}),
            "core.model.bad_definition",
        ),
        (
            json!({"id": "prj.x", "label": "X", "type": "family", "kinds": ["block"]}),
            "core.model.bad_definition",
        ),
        (
            json!({"id": "prj.x", "label": "X", "type": "choice", "kinds": ["block"]}),
            "core.model.bad_definition",
        ),
        (
            json!({"id": "prj.x", "label": "X", "type": "number", "unit": "furlong", "kinds": ["block"]}),
            "core.model.bad_definition",
        ),
        (
            json!({"id": "prj.x", "label": "X", "type": "number", "min": 5, "max": 1, "kinds": ["block"]}),
            "core.model.bad_definition",
        ),
        (
            json!({"id": "prj.x", "label": "X", "type": "text", "kinds": []}),
            "core.model.bad_definition",
        ),
        (
            json!({"id": "prj.x", "label": "X", "type": "text", "kinds": ["spaceship"]}),
            "core.model.bad_definition",
        ),
        (
            json!({"id": "prj.x", "label": "X", "type": "text", "kinds": ["block"], "required_from": "lod999"}),
            "core.model.bad_definition",
        ),
    ] {
        refused(
            &mut s,
            person(),
            &json!({"name": "property.define", "version": 1, "args": args}),
            code,
        );
    }
    refused(
        &mut s,
        person(),
        &json!({"name": "property.retire", "version": 1, "args": {"id": "prj.never"}}),
        "core.model.not_defined",
    );
}

// Levels ---------------------------------------------------------------------------------

#[test]
fn lod_set_target_sets_the_phase_or_an_elements_own_target() {
    let mut s = model();
    let a = run(
        &mut s,
        person(),
        &json!({"name": "lod.set_target", "version": 1,
        "args": {"scope": "project", "level": "D3"}}),
    )
    .unwrap();
    assert_eq!(value(&s, "project", "arc.project.milestone"), json!("D3"));
    // Every element's target may change with the phase.
    for e in ["project", "site", ZONE, BLOCK, LEVEL] {
        assert!(
            a.elements.contains(&e.to_string()),
            "{e} missing from {:?}",
            a.elements
        );
    }
    run(
        &mut s,
        person(),
        &json!({"name": "lod.set_target", "version": 1,
        "args": {"scope": BLOCK, "level": "lod300"}}),
    )
    .unwrap();
    assert_eq!(value(&s, BLOCK, "arc.target_lod"), json!("lod300"));
    run(
        &mut s,
        person(),
        &json!({"name": "lod.set_target", "version": 1,
        "args": {"scope": BLOCK, "level": null}}),
    )
    .unwrap();
    assert_eq!(value(&s, BLOCK, "arc.target_lod"), Value::Null);
    refused(
        &mut s,
        person(),
        &json!({"name": "lod.set_target", "version": 1,
        "args": {"scope": "project", "level": "lod300"}}),
        "core.catalogue.wrong_type",
    );
    refused(
        &mut s,
        person(),
        &json!({"name": "lod.set_target", "version": 1,
        "args": {"scope": BLOCK, "level": "D3"}}),
        "core.catalogue.wrong_type",
    );
}

// Changed elements (D-088 item 9) --------------------------------------------------------

#[test]
fn a_width_change_lists_the_block_and_the_elements_that_follow() {
    let mut s = model();
    let seen = s.sequence();
    let a = run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.width", json!(12.0), seen)])),
    )
    .unwrap();
    // The block; its zone's total area; the site's totals. Not the level, which does not change.
    for e in [BLOCK, ZONE, "site"] {
        assert!(
            a.elements.contains(&e.to_string()),
            "{e} missing from {:?}",
            a.elements
        );
    }
    assert!(!a.elements.contains(&LEVEL.to_string()));
    assert_eq!(s.changed_at(BLOCK), s.sequence());
    assert_eq!(s.changed_at(ZONE), s.sequence());
    let u = s.undo(&core_model::Context::new(person(), 2)).unwrap();
    for e in [BLOCK, ZONE, "site"] {
        assert!(
            u.elements.contains(&e.to_string()),
            "undo: {e} missing from {:?}",
            u.elements
        );
    }
    assert_eq!(s.changed_at(BLOCK), s.sequence());
    assert_eq!(
        s.changed_at(LEVEL),
        4,
        "the level was last changed when it was added"
    );
}

#[test]
fn a_definition_lists_every_element() {
    let mut s = model();
    let a = run(&mut s, person(), &define_fire_zone()).unwrap();
    for e in ["project", "site", ZONE, BLOCK, LEVEL] {
        assert!(
            a.elements.contains(&e.to_string()),
            "{e} missing from {:?}",
            a.elements
        );
    }
}

// Saved form (D-088 items 1 and 10) ------------------------------------------------------

#[test]
fn a_model_without_values_saves_as_before() {
    let s = model();
    let text = s.canonical();
    assert!(!text.contains("\"properties\""), "{text}");
    assert!(!text.contains("\"definitions\""), "{text}");
}

#[test]
fn a_saved_state_keeps_values_definitions_and_change_positions() {
    let mut s = model();
    run(&mut s, person(), &define_fire_zone()).unwrap();
    let seen = s.sequence();
    run(
        &mut s,
        agent(),
        &set(json!([
            line(BLOCK, "prj.fire_zone", json!("B"), seen),
            line(BLOCK, "arc.fire_rating", json!(60), seen),
        ])),
    )
    .unwrap();
    let saved = s.save_state();
    let text = serde_json::to_string(&saved).unwrap();
    let back: SavedState = serde_json::from_str(&text).unwrap();
    let (opened, _) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: Some(back),
        entries: Vec::new(),
        stacks: core_model::Stacks::default(),
        texts: s.texts().clone(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert_eq!(opened.state_hash(), s.state_hash());
    assert!(
        opened
            .property(BLOCK, "arc.fire_rating")
            .unwrap()
            .given
            .unwrap()
            .proposed
    );
    assert_eq!(
        opened.property_changed_at(BLOCK, "arc.fire_rating"),
        s.sequence()
    );
    assert_eq!(opened.changed_at(BLOCK), s.changed_at(BLOCK));
    // Opened from scratch, the history gives the same.
    let (replayed, _) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: None,
        entries: s.history().to_vec(),
        stacks: core_model::Stacks::default(),
        texts: s.texts().clone(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert_eq!(replayed.state_hash(), s.state_hash());
    assert_eq!(
        replayed.property_changed_at(BLOCK, "arc.fire_rating"),
        s.sequence()
    );
}

#[test]
fn a_format_1_saved_state_is_refused() {
    // Replaces `a_format_1_saved_state_still_opens` (D-115): from B0.14 a project saved in
    // format 1, 2 or 3 is refused with a clear message.
    let s = model();
    let mut v = serde_json::to_value(s.save_state()).unwrap();
    assert_eq!(v["format"], json!(5)); // The current format: 5 from B0.9 (D-186).
    let o = v.as_object_mut().unwrap();
    o.insert("format".into(), json!(1));
    o.retain(|k, _| ["format", "project", "option", "sequence", "model"].contains(&k.as_str()));
    let old: SavedState = serde_json::from_value(v).unwrap();
    refused_as_old(old, 1);
}

fn refused_as_old(saved: SavedState, format: u32) {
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
        format!(
            "This project was saved in an older format ({format}) and cannot be opened. \
             Make it again in this version"
        )
    );
}

// A sketch promoted to a block keeps what a block uses ------------------------------------

#[test]
fn promoting_a_sketch_keeps_the_values_a_block_uses() {
    let mut s = model();
    apply(
        &mut s,
        &json!({"name": "sketch.add", "version": 1, "args": {
        "id": SKETCH, "parent": "site", "label": "S", "target_area": null,
        "shape": {"box": {"centre": [20.0, 30.0], "width": 6.0, "depth": 6.0, "rotation": 0.0,
                          "floors": 1, "floor_height": 3.0}}}}),
        0,
    );
    let seen = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([
            line(SKETCH, "arc.description", json!("kept"), seen),
            line(SKETCH, "arc.space.type", json!("kitchen"), seen),
        ])),
    )
    .unwrap();
    apply(
        &mut s,
        &json!({"name": "sketch.promote", "version": 1, "args": {
        "id": SKETCH, "kind": "block"}}),
        0,
    );
    assert_eq!(value(&s, SKETCH, "arc.description"), json!("kept"));
    assert!(
        !s.properties(SKETCH)
            .unwrap()
            .iter()
            .any(|r| r.id == "arc.space.type")
    );
}

// Review of module B1, 2026-12-11 -------------------------------------------------------

#[test]
fn review_1_a_geometry_refusal_carries_a_module_code_and_its_line() {
    // The catalogue allows a floor-to-floor height from 0 m; the core needs it above 0.
    let mut s = model();
    let seen = s.sequence();
    let e = refused(
        &mut s,
        person(),
        &set(json!([
            line(BLOCK, "arc.comments", json!("first"), seen),
            line(BLOCK, "arc.block.floor_height", json!(0.0), seen),
        ])),
        "core.model.invalid_geometry",
    );
    assert!(
        e.message.starts_with("line 2:"),
        "the refusal does not name the line it should"
    );
}

#[test]
fn review_3_the_first_faulty_line_is_reported_even_when_a_later_one_is_out_of_date() {
    let mut s = model();
    let read_at = s.sequence();
    run(
        &mut s,
        person(),
        &set(json!([line(BLOCK, "arc.fire_rating", json!(60), read_at)])),
    )
    .unwrap();
    let e = refused(
        &mut s,
        person(),
        &set(json!([
            line(BLOCK, "arc.block.floors", json!("two"), read_at),
            line(BLOCK, "arc.fire_rating", json!(90), read_at),
        ])),
        "core.catalogue.wrong_type",
    );
    assert!(
        e.message.starts_with("line 1:"),
        "the refusal does not name the line it should"
    );
}

#[test]
fn review_5_a_level_refusal_does_not_name_a_line_nobody_wrote() {
    let mut s = model();
    let e = refused(
        &mut s,
        person(),
        &json!({"name": "lod.set_target", "version": 1,
        "args": {"scope": "project", "level": "lod300"}}),
        "core.catalogue.wrong_type",
    );
    assert!(
        !e.message.starts_with("line"),
        "a refusal of the whole command names no line"
    );
}

#[test]
fn review_6_a_label_is_counted_in_characters() {
    // 70 Devanagari letters: 70 characters, 210 bytes in UTF-8.
    let label: String = std::iter::repeat_n('\u{0905}', 70).collect();
    assert_eq!((label.chars().count(), label.len()), (70, 210));
    let mut s = model();
    run(
        &mut s,
        person(),
        &json!({"name": "property.define", "version": 1, "args": {
        "id": "prj.hindi", "label": label, "type": "text", "kinds": ["block"]}}),
    )
    .unwrap();
}
