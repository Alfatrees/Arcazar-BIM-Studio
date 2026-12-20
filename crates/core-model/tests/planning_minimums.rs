//! B0.6 check V24 (R22), `core.planning`: the minimums check takes the attached sheet's room
//! minimums, falls back to the B0.11 reference minimum, labelled, where the sheet has none,
//! and says so when the authority's minimums cannot be read, the other checks going on.
//!
//! Sheet `TEST-D` (values invented, specification table 8.6): `room.min.habitable_other`
//! 10 m² and 3 m wide, verified; `room.min.bathroom` 2 m² and 1.2 m wide, unverified; no
//! kitchen value. A bedroom's minimum identifier in the catalogue is `habitable_other`
//! (log, 2026-12-20); no space type of the catalogue maps to `bathroom`, so M2 is read by
//! its identifier. The kitchen's reference minimum is 5.0 m² and 1.8 m wide, "NBC 2016
//! Part 3, 12.3.1 and 12.3.2" (`catalogue/spaces/minimums.json`).
#![allow(clippy::disallowed_methods)]

mod common;

use common::{apply, empty};
use core_model::planning::{self, Finding, LayoutIn, MinimumSource, Minimums, SpaceIn};
use core_model::programme::relations;
use core_rules::Status;
use serde_json::json;

fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

fn test_d() -> core_rules::Sheet {
    let path = format!(
        "{}/../../tests/rules/sheets/TEST-D.json",
        env!("CARGO_MANIFEST_DIR")
    );
    core_rules::load(&std::fs::read_to_string(path).unwrap()).unwrap()
}

fn rect(x0: f64, y0: f64, w: f64, d: f64) -> Vec<[f64; 3]> {
    vec![
        [x0, y0, 0.0],
        [x0 + w, y0, 0.0],
        [x0 + w, y0 + d, 0.0],
        [x0, y0 + d, 0.0],
    ]
}

fn space(id: &str, name: &str, kind: &str, outline: Vec<[f64; 3]>) -> SpaceIn {
    SpaceIn {
        id: id.to_string(),
        name: name.to_string(),
        space_type: kind.to_string(),
        outline,
    }
}

/// A level: a 3 × 4 = 12 m² bedroom, a 3 × 3 = 9 m² bedroom and a 2 × 2 = 4 m² kitchen,
/// apart from one another. Not recorded for `core.graph`'s V14: these layouts are not
/// B0.12's.
fn level() -> LayoutIn {
    LayoutIn {
        spaces: vec![
            space("b12", "Bedroom 1", "bedroom", rect(0.0, 0.0, 3.0, 4.0)),
            space("b9", "Bedroom 2", "bedroom", rect(10.0, 0.0, 3.0, 3.0)),
            space("k4", "Kitchen", "kitchen", rect(20.0, 0.0, 2.0, 2.0)),
        ],
        below: vec![],
        above: vec![],
        footprint: None,
        upper: false,
    }
}

fn check(m: &Minimums<'_>) -> Vec<Finding> {
    planning::layout_check_with(
        catalogue(),
        &level(),
        &relations(&core_model::Model::default()),
        m,
    )
    .unwrap()
}

fn minimums(f: &[Finding]) -> Vec<&Finding> {
    f.iter().filter(|x| x.check == "minimums").collect()
}

#[test]
fn planning_minimums_m1_the_sheet_minimum_with_its_clause_and_status() {
    let d = test_d();
    let m = planning::minimum_for(catalogue(), &Minimums::Sheet(&d), "habitable_other").unwrap();
    assert_eq!(m.area, Some(10.0));
    assert_eq!(m.width, Some(3.0));
    match &m.source {
        MinimumSource::Sheet {
            sheet,
            clause,
            status,
        } => {
            assert_eq!(sheet, "TEST-D");
            assert!(
                clause.contains("T-room.min.habitable_other.area"),
                "{clause}"
            );
            assert_eq!(*status, Status::Verified);
        }
        other => panic!("expected the sheet's minimum, got {other:?}"),
    }
}

#[test]
fn planning_minimums_m2_an_unverified_sheet_minimum_is_marked() {
    let d = test_d();
    let m = planning::minimum_for(catalogue(), &Minimums::Sheet(&d), "bathroom").unwrap();
    assert_eq!((m.area, m.width), (Some(2.0), Some(1.2)));
    assert!(matches!(
        m.source,
        MinimumSource::Sheet {
            status: Status::Unverified,
            ..
        }
    ));
}

#[test]
fn planning_minimums_m3_no_rule_on_the_sheet_uses_the_reference_labelled() {
    let d = test_d();
    let m = planning::minimum_for(catalogue(), &Minimums::Sheet(&d), "kitchen").unwrap();
    assert_eq!((m.area, m.width), (Some(5.0), Some(1.8)));
    match &m.source {
        MinimumSource::Reference { source, note } => {
            assert_eq!(source, "NBC 2016 Part 3, 12.3.1 and 12.3.2");
            assert!(note.contains("No rule found"), "{note}");
        }
        other => panic!("expected the reference minimum, got {other:?}"),
    }
    // The 4 m² kitchen is under the reference 5 m²: a reference finding.
    let f = check(&Minimums::Sheet(&d));
    let k: Vec<&Finding> = f
        .iter()
        .filter(|x| x.check == "minimums" && x.spaces == ["k4"])
        .collect();
    assert_eq!(k.len(), 1);
    assert!(k[0].reference);
    assert!(
        k[0].message.contains("reference minimum"),
        "{}",
        k[0].message
    );
}

#[test]
fn planning_minimums_m4_a_9_m2_bedroom_is_under_the_sheets_10_m2_naming_its_clause() {
    let d = test_d();
    let f = check(&Minimums::Sheet(&d));
    let under: Vec<&Finding> = f
        .iter()
        .filter(|x| x.check == "minimums" && x.spaces == ["b9"])
        .collect();
    assert_eq!(under.len(), 1, "{f:?}");
    let u = under[0];
    assert_eq!(u.code, "core.planning.under_minimum");
    assert!(!u.reference, "the authority's rule, not a reference");
    assert!(
        u.message.contains("9.00 m² against 10.00 m²"),
        "{}",
        u.message
    );
    assert!(
        u.message.contains("T-room.min.habitable_other.area"),
        "{}",
        u.message
    );
    assert!(u.message.contains(", verified)"), "{}", u.message);
    // The 12 m², 3 m wide bedroom meets 10 m² and 3 m.
    assert!(minimums(&f).iter().all(|x| x.spaces != ["b12"]));
}

#[test]
fn planning_minimums_without_a_sheet_give_the_b012_results() {
    let rel = relations(&core_model::Model::default());
    let plain = planning::layout_check(catalogue(), &level(), &rel).unwrap();
    assert_eq!(plain, check(&Minimums::Reference));
    // The reference minimum of a further habitable room is 7.5 m²: the 9 m² bedroom meets it.
    assert!(minimums(&plain).iter().all(|x| x.spaces != ["b9"]));
    assert!(minimums(&plain).iter().all(|x| x.reference));
}

#[test]
fn planning_minimums_engine_failing_says_so_and_the_other_checks_go_on() {
    let reason = "the rule engine is set to fail in this test";
    let f = check(&Minimums::Unavailable(reason.to_string()));
    let gone: Vec<&Finding> = f
        .iter()
        .filter(|x| x.code == "core.planning.minimums_unavailable")
        .collect();
    assert_eq!(gone.len(), 1);
    assert_eq!(gone[0].check, "minimums");
    assert_eq!(
        gone[0].message,
        format!(
            "The authority's room minimums could not be read: {reason}. Reference minimums are shown."
        )
    );
    // The reference minimums are shown, and the other checks report as without a sheet.
    let reference = check(&Minimums::Reference);
    let rest = |x: &[Finding]| -> Vec<Finding> {
        x.iter()
            .filter(|f| f.code != "core.planning.minimums_unavailable")
            .cloned()
            .collect()
    };
    assert_eq!(rest(&f), reference);
}

#[test]
fn planning_minimums_follow_the_sheet_attached_to_the_model() {
    let mut s = empty();
    assert!(matches!(
        planning::minimums_of(s.model()),
        Minimums::Reference
    ));
    let text = std::fs::read_to_string(format!(
        "{}/../../tests/rules/sheets/TEST-D.json",
        env!("CARGO_MANIFEST_DIR")
    ))
    .unwrap();
    let sheet: serde_json::Value = serde_json::from_str(&text).unwrap();
    apply(
        &mut s,
        &json!({"name": "rules.attach", "version": 1, "args": {"sheet": sheet, "authority": null}}),
        1,
    );
    match planning::minimums_of(s.model()) {
        Minimums::Sheet(d) => assert_eq!(d.header.id, "TEST-D"),
        _ => panic!("the attached sheet's minimums are used"),
    }
}

#[test]
fn planning_minimums_a_stored_sheet_that_fails_its_check_makes_them_unavailable() {
    // A state saved by another engine may hold a sheet this engine refuses: a negative area.
    let mut faulty = test_d();
    let i = faulty
        .values
        .iter()
        .position(|v| v.key == "room.min.habitable_other.area")
        .unwrap();
    faulty.values[i].value = Some(core_rules::Amount::Number(-10.0));
    assert!(!core_rules::faults(&faulty).is_empty());
    let mut m = core_model::Model::default();
    m.project.rules = Some(Box::new(core_model::rules::Rules {
        attached: Some(core_model::rules::Attached {
            sheet: faulty,
            authority: None,
            corrections: Vec::new(),
        }),
        facts: core_model::rules::Facts::default(),
    }));
    let from = planning::minimums_of(&m);
    let Minimums::Unavailable(why) = &from else {
        panic!("a faulty stored sheet makes the authority's minimums unavailable");
    };
    assert!(why.contains("room.min.habitable_other.area"), "{why}");
    let f = check(&from);
    assert_eq!(
        f.iter()
            .filter(|x| x.code == "core.planning.minimums_unavailable")
            .count(),
        1
    );
}
