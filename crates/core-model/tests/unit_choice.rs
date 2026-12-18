//! B0.11 module F, the model's side (D-090): the project's length unit has one home, the
//! core's own field, and the project's unit choice is read from the model for
//! `core.units`. Closes the early review's finding 2 on module B1.

mod common;

use common::{apply, author, empty, raw};
use core_model::Units;
use serde_json::json;
use units::{AreaUnit, Grouping, LengthUnit};

fn set(s: &mut core_model::Session, property: &str, value: serde_json::Value) {
    let seen = s.sequence();
    apply(
        s,
        &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": "project", "property": property, "value": value, "seen_at": seen}]}}),
        0,
    );
}

#[test]
fn the_length_unit_lives_in_the_cores_own_field() {
    let mut s = empty();
    set(&mut s, "arc.project.length_unit", json!("ft_in"));
    assert_eq!(s.model().project.units, Units::FeetInches);
    // Changed by project.set_info, the property follows: there is one value, not two.
    apply(
        &mut s,
        &json!({"name": "project.set_info", "version": 1, "args": {"name": "P", "units": "cm",
            "number_format": {"decimals": 2, "grouping": "indian"}}}),
        0,
    );
    let r = s.property("project", "arc.project.length_unit").unwrap();
    assert_eq!(r.value, json!("cm"));
    // Older commands keep reading: m, mm and ft are as they were.
    for u in ["m", "mm", "ft"] {
        s.apply(
            raw(
                &json!({"name": "project.set_info", "version": 1, "args": {"name": "P", "units": u,
                "number_format": {"decimals": 2, "grouping": "international"}}}),
            ),
            &core_model::Context::new(author(), 1),
        )
        .unwrap();
        assert_eq!(
            s.property("project", "arc.project.length_unit")
                .unwrap()
                .value,
            json!(u)
        );
    }
}

#[test]
fn the_unit_choice_comes_from_the_project() {
    let mut s = empty();
    // Nothing chosen yet: metres; areas follow the length unit's system; the plot area
    // follows the area unit; 1/8 inch (D-071); grouping from the number format.
    let u = s.unit_choice();
    assert_eq!(
        (u.length, u.area, u.plot_area, u.inch_fraction, u.grouping),
        (
            LengthUnit::M,
            AreaUnit::M2,
            AreaUnit::M2,
            8,
            Grouping::International
        )
    );
    set(&mut s, "arc.project.length_unit", json!("ft_in"));
    let u = s.unit_choice();
    assert_eq!(
        (u.length, u.area, u.plot_area),
        (LengthUnit::FtIn, AreaUnit::Ft2, AreaUnit::Ft2)
    );
    set(&mut s, "arc.project.plot_area_unit", json!("yd2"));
    set(&mut s, "arc.project.inch_fraction", json!("1/16"));
    apply(
        &mut s,
        &json!({"name": "project.set_info", "version": 1, "args": {"name": "P", "units": "ft_in",
            "number_format": {"decimals": 2, "grouping": "indian"}}}),
        0,
    );
    let u = s.unit_choice();
    // D-127 item 3: areas follow the length system, whatever area unit was saved, so the
    // saved square yards are shown in square feet (B0.18; before, Yd2).
    assert_eq!(
        (u.length, u.area, u.plot_area, u.inch_fraction, u.grouping),
        (
            LengthUnit::FtIn,
            AreaUnit::Ft2,
            AreaUnit::Ft2,
            16,
            Grouping::Indian
        )
    );
    // D-127 item 3: a saved area unit of square metres in a feet project is not used
    // (B0.18; before, M2).
    set(&mut s, "arc.project.area_unit", json!("m2"));
    assert_eq!(s.unit_choice().area, AreaUnit::Ft2);
}

#[test]
fn d127_areas_follow_the_length_system_and_decimal_feet_show_as_feet_and_inches() {
    let mut s = empty();
    // A metric project with square feet saved for both areas: shown in square metres.
    set(&mut s, "arc.project.area_unit", json!("ft2"));
    set(&mut s, "arc.project.plot_area_unit", json!("acre"));
    let u = s.unit_choice();
    assert_eq!(
        (u.length, u.area, u.plot_area),
        (LengthUnit::M, AreaUnit::M2, AreaUnit::M2)
    );
    // A saved length unit of decimal feet is shown as feet and inches; nothing saved changes.
    let hash = s.state_hash();
    apply(
        &mut s,
        &json!({"name": "project.set_info", "version": 1, "args": {"name": "P", "units": "ft",
            "number_format": {"decimals": 2, "grouping": "international"}}}),
        0,
    );
    assert_ne!(s.state_hash(), hash);
    let hash = s.state_hash();
    let u = s.unit_choice();
    assert_eq!(
        (u.length, u.area, u.plot_area),
        (LengthUnit::FtIn, AreaUnit::Ft2, AreaUnit::Ft2)
    );
    assert_eq!(s.model().project.units, Units::Feet);
    assert_eq!(s.state_hash(), hash);
}

#[test]
fn review_9_an_agents_unconfirmed_unit_is_not_used_until_a_person_confirms_it() {
    // A proposal changes how every area is shown and read, so it waits for a person.
    let mut s = empty();
    let seen = s.sequence();
    s.apply(
        raw(
            &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": "project", "property": "arc.project.area_unit", "value": "ft2",
             "seen_at": seen}]}}),
        ),
        &core_model::Context::new(common::agent(), 1),
    )
    .unwrap();
    assert_eq!(s.unit_choice().area, AreaUnit::M2);
    apply(
        &mut s,
        &json!({"name": "property.confirm", "version": 1, "args": {"lines": [
            {"element": "project", "property": "arc.project.area_unit"}]}}),
        2,
    );
    // D-127 item 3: areas follow the length system, so even the confirmed square feet are
    // not used in a metric project (B0.18; before, Ft2).
    assert_eq!(s.unit_choice().area, AreaUnit::M2);
    // The unit choice still read from a property, the inch fraction, waits for a person in
    // the same way (keeps this review's point after D-127 item 3).
    let seen = s.sequence();
    s.apply(
        raw(
            &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": "project", "property": "arc.project.inch_fraction", "value": "1/16",
             "seen_at": seen}]}}),
        ),
        &core_model::Context::new(common::agent(), 3),
    )
    .unwrap();
    assert_eq!(s.unit_choice().inch_fraction, 8);
    apply(
        &mut s,
        &json!({"name": "property.confirm", "version": 1, "args": {"lines": [
            {"element": "project", "property": "arc.project.inch_fraction"}]}}),
        4,
    );
    assert_eq!(s.unit_choice().inch_fraction, 16);
}

#[test]
fn review_close_an_agent_cannot_change_the_projects_length_unit() {
    // Review of the close: the length unit is the core's own field, so an agent's value took
    // effect at once and every value was shown and read in it before a person saw it (the
    // reason of D-090 item 7). An agent is refused; a person still changes it.
    let mut s = empty();
    let seen = s.sequence();
    let line = |value: &str| {
        json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": "project", "property": "arc.project.length_unit", "value": value,
             "seen_at": seen}]}})
    };
    let e = s
        .apply(
            raw(&line("ft_in")),
            &core_model::Context::new(common::agent(), 1),
        )
        .unwrap_err();
    assert_eq!(e.module_code, Some("core.model.unit_needs_a_person"));
    assert!(
        e.message.starts_with("line 1:"),
        "the refusal does not name the line it should"
    );
    assert_eq!(s.unit_choice().length, LengthUnit::M);
    apply(&mut s, &line("ft_in"), 2);
    assert_eq!(s.unit_choice().length, LengthUnit::FtIn);
}
