//! B0.11 module B2 (`core.lod`): target, reached and missing, with one question each (R5,
//! R18; V7, V19; D-089). Expected levels and questions are written out by hand from the
//! required-from table (`catalogue/kinds/model.json`) and the milestones
//! (`catalogue/catalogue.json`), never read from the catalogue.

mod common;

use common::{agent, apply, author, empty};
use core_model::lod::{Readiness, TargetFrom, readiness};
use core_model::{ModelError, Session};
use serde_json::{Value, json};

/// The standard bundle's catalogue (B0.14: the catalogue is data, not a global).
fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

const ZONE: &str = "0193c000000070008000000000000001";
const BLOCK: &str = "0193c000000070008000000000000002";
const LEVEL: &str = "0193c000000070008000000000000003";
const SKETCH: &str = "0193c000000070008000000000000004";

/// A plot, a zone, a box block "Block A" 10 × 12.5 m of 2 floors at 3 m, a level, a sketch.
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
        json!({"name": "sketch.add", "version": 1, "args": {
            "id": SKETCH, "parent": "site", "label": "S", "target_area": null,
            "shape": {"bubble": {"centre": [25.0, 30.0], "area": 20.0}}}}),
    ] {
        apply(&mut s, &c, 0);
    }
    s
}

fn phase(s: &mut Session, m: &str) {
    apply(
        s,
        &json!({"name": "lod.set_target", "version": 1, "args": {"scope": "project", "level": m}}),
        0,
    );
}

fn set(s: &mut Session, element: &str, property: &str, value: Value) {
    let seen = s.sequence();
    apply(
        s,
        &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": element, "property": property, "value": value, "seen_at": seen}]}}),
        0,
    );
}

fn one(s: &Session, element: &str) -> Readiness {
    let mut r = readiness(s, catalogue(), Some(element)).unwrap();
    assert_eq!(r.len(), 1);
    r.remove(0)
}

fn missing(r: &Readiness) -> Vec<(&str, &str)> {
    r.missing
        .iter()
        .map(|m| (m.property.as_str(), m.stage.as_str()))
        .collect()
}

// V7 -------------------------------------------------------------------------------------

#[test]
fn v7_a_block_at_d1_rises_only_when_a_stage_is_complete() {
    let mut s = model();
    phase(&mut s, "D1");
    // D1 targets a block at lod100. Block, lod100: name, floors, floor height (the core
    // holds them) and the occupancy group (empty). Nothing is required at the brief.
    let r = one(&s, BLOCK);
    assert!(r.assessed);
    assert_eq!(r.target.as_deref(), Some("lod100"));
    assert_eq!(r.target_from, Some(TargetFrom::Phase));
    assert_eq!(r.reached.as_deref(), Some("brief"));
    assert_eq!(missing(&r), vec![("arc.block.occupancy_group", "lod100")]);
    assert_eq!(
        r.missing[0].question,
        "What is the occupancy (NBC group) of Block A? (needed for LOD 100)"
    );

    set(&mut s, BLOCK, "arc.block.occupancy_group", json!("A"));
    let r = one(&s, BLOCK);
    assert_eq!(r.reached.as_deref(), Some("lod100"));
    assert!(r.missing.is_empty());
}

#[test]
fn v7_switching_to_d3_asks_for_lod200_and_lod300_and_fills_one_by_one() {
    let mut s = model();
    phase(&mut s, "D1");
    set(&mut s, BLOCK, "arc.block.occupancy_group", json!("A"));
    phase(&mut s, "D3");
    // D3 targets a block at lod300. lod200 adds base level (held, 0 m), structural system,
    // basements; lod300 adds sprinkler protection, reference, status. In table order.
    let r = one(&s, BLOCK);
    assert_eq!(r.target.as_deref(), Some("lod300"));
    assert_eq!(r.reached.as_deref(), Some("lod100"));
    assert_eq!(
        missing(&r),
        vec![
            ("arc.block.structural_system", "lod200"),
            ("arc.block.basements", "lod200"),
            ("arc.block.sprinklered", "lod300"),
            ("arc.reference", "lod300"),
            ("arc.status", "lod300"),
        ]
    );
    // One of two lod200 values: still lod100.
    set(
        &mut s,
        BLOCK,
        "arc.block.structural_system",
        json!("rcc_frame"),
    );
    assert_eq!(one(&s, BLOCK).reached.as_deref(), Some("lod100"));
    set(&mut s, BLOCK, "arc.block.basements", json!(0));
    assert_eq!(one(&s, BLOCK).reached.as_deref(), Some("lod200"));
    // A lod300 value alone does not lift it past a stage still incomplete.
    set(&mut s, BLOCK, "arc.status", json!("new"));
    set(&mut s, BLOCK, "arc.reference", json!("B-A"));
    let r = one(&s, BLOCK);
    assert_eq!(r.reached.as_deref(), Some("lod200"));
    assert_eq!(missing(&r), vec![("arc.block.sprinklered", "lod300")]);
    set(&mut s, BLOCK, "arc.block.sprinklered", json!(false));
    let r = one(&s, BLOCK);
    assert_eq!(r.reached.as_deref(), Some("lod300"));
    assert!(r.missing.is_empty());
}

#[test]
fn v7_design_commands_are_never_refused_for_a_level() {
    let mut s = model();
    phase(&mut s, "D5");
    assert!(!one(&s, BLOCK).missing.is_empty());
    for c in [
        json!({"name": "object.transform", "version": 1, "args": {"id": BLOCK, "move": [1.0, 1.0], "rotate": null, "size": null}}),
        json!({"name": "object.set_parameter", "version": 1, "args": {"id": BLOCK, "name": "floors", "value": 3}}),
        json!({"name": "block.add", "version": 1, "args": {"id": "0193c000000070008000000000000009", "parent": "site", "name": "B",
            "footprint": {"box": {"centre": [20.0, 30.0], "width": 5.0, "depth": 5.0, "rotation": 0.0}},
            "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
        json!({"name": "object.delete", "version": 1, "args": {"id": LEVEL}}),
    ] {
        s.apply(common::raw(&c), &core_model::Context::new(author(), 1))
            .unwrap_or_else(|e| panic!("refused: {e}"));
    }
}

#[test]
fn a_question_names_the_unit_when_it_is_not_a_length() {
    let mut s = model();
    phase(&mut s, "D5");
    // D5 targets a block at lod350, which adds the fire resistance, in minutes.
    let r = one(&s, BLOCK);
    let q = r
        .missing
        .iter()
        .find(|m| m.property == "arc.fire_rating")
        .unwrap();
    assert_eq!(q.stage, "lod350");
    assert_eq!(
        q.question,
        "What is the fire resistance of Block A, in minutes? (needed for LOD 350)"
    );
    // A yes-or-no property is asked as such.
    let q = r
        .missing
        .iter()
        .find(|m| m.property == "arc.block.sprinklered")
        .unwrap();
    assert_eq!(
        q.question,
        "Sprinkler protection for Block A: yes or no? (needed for LOD 300)"
    );
    // A suggestion is offered, never filled in: status suggests "new".
    let q = r
        .missing
        .iter()
        .find(|m| m.property == "arc.status")
        .unwrap();
    assert_eq!(q.suggestion, Some(json!("new")));
}

#[test]
fn an_elements_own_target_wins_over_the_phase() {
    let mut s = model();
    phase(&mut s, "D3");
    apply(
        &mut s,
        &json!({"name": "lod.set_target", "version": 1, "args": {"scope": BLOCK, "level": "lod200"}}),
        0,
    );
    let r = one(&s, BLOCK);
    assert_eq!(r.target.as_deref(), Some("lod200"));
    assert_eq!(r.target_from, Some(TargetFrom::Own));
    assert_eq!(
        missing(&r),
        vec![
            ("arc.block.occupancy_group", "lod100"),
            ("arc.block.structural_system", "lod200"),
            ("arc.block.basements", "lod200"),
        ]
    );
}

#[test]
fn without_a_phase_d1_is_assumed_and_said() {
    let s = model();
    let r = one(&s, BLOCK);
    assert_eq!(r.target.as_deref(), Some("lod100"));
    assert_eq!(r.target_from, Some(TargetFrom::AssumedPhase));
}

#[test]
fn an_agents_value_counts_and_is_listed_as_proposed() {
    let mut s = model();
    phase(&mut s, "D1");
    let seen = s.sequence();
    s.apply(common::raw(&json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": BLOCK, "property": "arc.block.occupancy_group", "value": "B", "seen_at": seen}]}})), &core_model::Context::new(agent(), 1))
    .unwrap();
    let r = one(&s, BLOCK);
    assert_eq!(r.reached.as_deref(), Some("lod100"));
    assert_eq!(r.proposed, vec!["arc.block.occupancy_group".to_string()]);
}

#[test]
fn a_kind_with_no_target_at_this_phase_asks_nothing() {
    let mut s = model();
    phase(&mut s, "D1");
    // D1 names no target for a level: it is assessed, but nothing is expected yet.
    let r = one(&s, LEVEL);
    assert!(r.assessed);
    assert_eq!(r.target, None);
    assert!(r.missing.is_empty());
    // A sketch has no levels of development at all.
    let r = one(&s, SKETCH);
    assert!(!r.assessed);
    assert_eq!((r.target.clone(), r.reached.clone()), (None, None));
    assert!(r.missing.is_empty());
    assert!(r.problem.is_none());
}

#[test]
fn the_project_is_asked_for_its_brief() {
    let s = model();
    // The project at D1 targets the brief: name (empty), unit system, design phase and
    // principal use, in table order. The length unit is not asked: it lives in the core's
    // own field, which always holds one (metres from the start, set by the project form and
    // the new-project dialog), D-090 item 3. The area and plot area units are not asked
    // either: they follow the system and are never chosen (D-127 item 3, B0.18 R46, T22).
    let r = one(&s, "project");
    assert_eq!(r.target.as_deref(), Some("brief"));
    assert_eq!(r.reached, None, "below the brief");
    assert_eq!(
        missing(&r).iter().map(|m| m.0).collect::<Vec<_>>(),
        vec![
            "arc.name",
            "arc.project.unit_system",
            "arc.project.milestone",
            "arc.project.principal_use",
        ]
    );
    assert_eq!(
        r.missing[0].question,
        "What is the name of the project? (needed for the brief)"
    );
}

#[test]
fn b018_f5_area_units_follow_the_system_and_are_never_asked() {
    // B0.18 T22, fault F5: areas follow the unit system and are never chosen (D-127 item 3,
    // B0.18 R46), so a project whose system is set lacks no area unit. With the name, the
    // system, the design phase and the principal use given, the project reaches the brief:
    // the length unit is the core's own field (D-090 item 3), and nothing else is required
    // at the brief in the table of `catalogue/kinds/model.json`.
    let mut s = model();
    phase(&mut s, "D1");
    set(
        &mut s,
        "project",
        "arc.project.unit_system",
        json!("metric"),
    );
    let r = one(&s, "project");
    for id in ["arc.project.area_unit", "arc.project.plot_area_unit"] {
        assert!(
            r.missing.iter().all(|m| m.property != id),
            "{id} is asked: {:?}",
            missing(&r)
        );
    }
    set(&mut s, "project", "arc.name", json!("Housing at Noida"));
    set(&mut s, "project", "arc.project.principal_use", json!("A"));
    let r = one(&s, "project");
    assert_eq!(r.target.as_deref(), Some("brief"));
    assert_eq!(r.reached.as_deref(), Some("brief"), "{:?}", missing(&r));
    assert!(r.missing.is_empty(), "{:?}", missing(&r));
}

#[test]
fn a_project_property_required_from_a_stage_is_asked_for() {
    let mut s = model();
    phase(&mut s, "D3");
    apply(
        &mut s,
        &json!({"name": "property.define", "version": 1, "args": {
            "id": "prj.fire_zone", "label": "Fire zone", "type": "choice",
            "values": ["A", "B"], "kinds": ["block"], "required_from": "lod200"}}),
        0,
    );
    let r = one(&s, BLOCK);
    let q = r
        .missing
        .iter()
        .find(|m| m.property == "prj.fire_zone")
        .unwrap();
    assert_eq!(q.stage, "lod200");
    assert_eq!(
        q.question,
        "What is the fire zone of Block A? (needed for LOD 200)"
    );
}

#[test]
fn every_element_is_assessed_in_order() {
    let s = model();
    let all = readiness(&s, catalogue(), None).unwrap();
    let ids: Vec<&str> = all.iter().map(|r| r.element.as_str()).collect();
    assert_eq!(ids, vec!["project", "site", ZONE, BLOCK, LEVEL, SKETCH]);
    let e: ModelError = readiness(&s, catalogue(), Some("0193c0000000700080000000000000ff"))
        .expect_err("no such element");
    assert_eq!(e.module_code, Some("core.model.unknown_element"));
}

/// B0.18 R29 (fault 12): an element with no name is named by its kind and its number among the
/// elements of that kind, in identity order, never by a piece of its identity ("the grid
/// 093a96d3"). A grid has no name; two blocks each get one, the second block added after the
/// first, with an identity after the first's.
#[test]
fn an_element_without_a_name_is_named_by_its_kind_and_number() {
    let mut s = model();
    let (second, g1, g2) = (
        "0193c000000070008000000000000005",
        "0193c000000070008000000000000006",
        "0193c000000070008000000000000007",
    );
    for c in [
        json!({"name": "block.add", "version": 1, "args": {
            "id": second, "parent": ZONE, "name": "Block B",
            "footprint": {"box": {"centre": [10.0, 30.0], "width": 8.0, "depth": 8.0, "rotation": 0.0}},
            "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
        json!({"name": "grid.set", "version": 1, "args": {"id": g1, "block": BLOCK,
            "origin": [5.0, 3.75], "across": [5.0], "along": [6.25]}}),
        json!({"name": "grid.set", "version": 1, "args": {"id": g2, "block": second,
            "origin": [6.0, 26.0], "across": [4.0], "along": [4.0]}}),
    ] {
        apply(&mut s, &c, 0);
    }
    assert_eq!(one(&s, g1).name, "Grid 1");
    assert_eq!(one(&s, g2).name, "Grid 2");
    // A named element keeps its name.
    assert_eq!(one(&s, BLOCK).name, "Block A");
}

// V19 ------------------------------------------------------------------------------------

#[test]
fn v19_an_unknown_kind_is_reported_and_the_others_are_unchanged() {
    let mut s = model();
    phase(&mut s, "D3");
    let full = readiness(&s, catalogue(), None).unwrap();
    let mut partial = catalogue().clone();
    partial.kinds.retain(|k| k.kind != "level");
    let got = readiness(&s, &partial, None).unwrap();
    for (a, b) in full.iter().zip(&got) {
        if a.element == LEVEL {
            let p = b.problem.as_ref().expect("the level is reported");
            assert_eq!(p.code, "core.lod.unknown_kind");
            assert_eq!(
                p.message,
                "Ground's kind is not in this catalogue, so its level is unknown."
            );
            assert!(!b.assessed);
            assert!(b.missing.is_empty());
        } else {
            assert_eq!(a, b, "{} changed", a.element);
        }
    }
}
