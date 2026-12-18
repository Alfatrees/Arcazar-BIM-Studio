//! B0.11 module A5, checks V17 and V18, and R17's codes: the catalogue's three layers (D-074).
//!
//! The office and project layers below are written by hand in the test. Their sizes are test
//! values, not researched minimums.

use core_model::catalogue::{Resolved, resolve};
use serde_json::json;

/// The standard bundle's catalogue (B0.14: the catalogue is data, not a global).
fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

const OFFICE: &str = r##"{
  "layer": "office",
  "layer_version": 1,
  "space_types": {
    "kitchen": { "presets": { "M": [3.0, 3.9] }, "colour": "#A0D0A0" }
  },
  "new_space_types": [
    {
      "id": "office_pantry", "label": "Pantry", "use": "residential", "zone": "service",
      "colour": "#C0E0C0", "wet": true, "daylight": "preferred", "column_free": "allowed",
      "area_category": "carpet", "far_counted": true,
      "presets": { "S": [1.8, 2.4], "M": [2.1, 2.7], "L": [2.4, 3.0] }
    }
  ],
  "adjacency": [ { "a": "office_pantry", "b": "kitchen", "relation": "adjacent" } ],
  "required_from": [ { "kind": "wall", "property": "arc.fire_rating", "stage": "lod200" } ]
}"##;

const PROJECT: &str = r##"{
  "layer": "project",
  "layer_version": 1,
  "catalogue_version": "2.0.0",
  "space_types": {
    "kitchen": { "presets": { "M": [3.3, 4.2] } }
  }
}"##;

fn kitchen_m(r: &Resolved) -> [f64; 2] {
    r.catalogue.space_type("kitchen").expect("kitchen").presets["M"]
}

fn wall_fire_stage(r: &Resolved) -> Option<String> {
    r.catalogue
        .kind("wall")
        .expect("wall")
        .properties
        .iter()
        .find(|u| u.id == "arc.fire_rating")
        .and_then(|u| u.required_from.clone())
}

#[test]
fn v17_the_standard_alone_is_the_built_in_catalogue() {
    let r = resolve(catalogue(), None, None);
    assert!(r.refused.is_empty());
    assert_eq!(kitchen_m(&r), [2.7, 3.6]);
    assert_eq!(r.catalogue.catalogue_version, "2.4.1");
    assert_eq!(r.recorded_version, "2.4.1");
}

#[test]
fn v17_an_office_size_wins_over_the_standard() {
    let r = resolve(catalogue(), Some(("office.json", OFFICE)), None);
    assert!(r.refused.is_empty(), "{:?}", r.refused);
    assert_eq!(kitchen_m(&r), [3.0, 3.9]);
    let k = r.catalogue.space_type("kitchen").expect("kitchen");
    assert_eq!(k.colour, "#A0D0A0");
    // What the office did not change stays the standard's.
    assert_eq!(k.presets["S"], [2.4, 3.0]);
    assert_eq!(k.minimum.as_deref(), Some("kitchen"));
    // Its own type, its relationship and its stage are in use.
    assert!(r.catalogue.space_type("office_pantry").is_some());
    assert!(
        r.catalogue
            .spaces
            .adjacency
            .iter()
            .any(|a| a.a == "office_pantry" && a.b == "kitchen" && a.relation == "adjacent")
    );
    assert_eq!(wall_fire_stage(&r).as_deref(), Some("lod200"));
    assert!(
        r.catalogue.problems().is_empty(),
        "{:?}",
        r.catalogue.problems()
    );
}

#[test]
fn v17_a_project_size_wins_over_the_office_and_the_standard() {
    let r = resolve(
        catalogue(),
        Some(("office.json", OFFICE)),
        Some(("project.json", PROJECT)),
    );
    assert!(r.refused.is_empty(), "{:?}", r.refused);
    assert_eq!(kitchen_m(&r), [3.3, 4.2]);
    // The office's colour, which the project did not change, still holds.
    assert_eq!(
        r.catalogue.space_type("kitchen").expect("k").colour,
        "#A0D0A0"
    );
    let r = resolve(catalogue(), None, Some(("project.json", PROJECT)));
    assert_eq!(kitchen_m(&r), [3.3, 4.2]);
}

#[test]
fn v17_a_project_keeps_its_recorded_version() {
    let r = resolve(catalogue(), None, Some(("project.json", PROJECT)));
    assert_eq!(r.recorded_version, "2.0.0");
    assert_eq!(r.catalogue.catalogue_version, "2.0.0");
    assert_eq!(r.standard_version, "2.4.1");
}

/// The office layer with a fault planted on a known line: line 5 names a space type that does
/// not exist.
const OFFICE_BROKEN: &str = r#"{
  "layer": "office",
  "layer_version": 1,
  "space_types": {
    "kitchenn": { "presets": { "M": [3.0, 3.9] } }
  }
}"#;

#[test]
fn v18_a_broken_office_layer_is_refused_alone_with_its_file_and_line() {
    let r = resolve(
        catalogue(),
        Some(("office.json", OFFICE_BROKEN)),
        Some(("project.json", PROJECT)),
    );
    assert_eq!(r.refused.len(), 1, "{:?}", r.refused);
    let e = &r.refused[0];
    assert_eq!(e.code(), "core.catalogue.unreadable_file");
    assert!(
        e.message.starts_with("office.json, line 5: "),
        "{}",
        e.message
    );
    assert!(e.message.contains("kitchenn"), "{}", e.message);
    // The project and standard layers still resolve.
    assert_eq!(kitchen_m(&r), [3.3, 4.2]);
    assert_eq!(
        r.catalogue.space_type("kitchen").expect("k").colour,
        "#9BD3A3"
    );
    assert_eq!(r.recorded_version, "2.0.0");
}

#[test]
fn v18_text_that_is_not_json_is_refused_with_its_line() {
    let text = "{\n  \"layer\": \"office\",\n  \"layer_version\": 1,\n  oops\n}";
    let r = resolve(catalogue(), Some(("office.json", text)), None);
    assert_eq!(r.refused.len(), 1);
    assert_eq!(r.refused[0].code(), "core.catalogue.unreadable_file");
    assert!(
        r.refused[0].message.starts_with("office.json, line 4: "),
        "{}",
        r.refused[0].message
    );
    assert_eq!(kitchen_m(&r), [2.7, 3.6]);
}

#[test]
fn v18_a_broken_project_layer_is_refused_alone_and_the_office_holds() {
    let broken = r#"{
  "layer": "project",
  "layer_version": 1,
  "catalogue_version": "2.0.0",
  "required_from": [ { "kind": "wall", "property": "arc.fire_rating", "stage": "lod900" } ]
}"#;
    let r = resolve(
        catalogue(),
        Some(("office.json", OFFICE)),
        Some(("project.json", broken)),
    );
    assert_eq!(r.refused.len(), 1);
    assert!(
        r.refused[0].message.starts_with("project.json, line 5: "),
        "{}",
        r.refused[0].message
    );
    assert!(r.refused[0].message.contains("lod900"));
    assert_eq!(kitchen_m(&r), [3.0, 3.9]);
    assert_eq!(wall_fire_stage(&r).as_deref(), Some("lod200"));
    // Without a readable project layer, the version is the standard's.
    assert_eq!(r.recorded_version, "2.4.1");
}

#[test]
fn v18_each_kind_of_layer_fault_is_refused() {
    let cases = [
        // A layer in the wrong place.
        (
            r#"{"layer": "project", "layer_version": 1, "catalogue_version": "2.2.0"}"#,
            "office",
        ),
        // A colour that is not #RRGGBB.
        (
            r#"{"layer": "office", "layer_version": 1, "space_types": {"kitchen": {"colour": "green"}}}"#,
            "green",
        ),
        // A size that is not positive.
        (
            r#"{"layer": "office", "layer_version": 1, "space_types": {"kitchen": {"presets": {"M": [0, 3]}}}}"#,
            "kitchen",
        ),
        // A size other than S, M and L.
        (
            r#"{"layer": "office", "layer_version": 1, "space_types": {"kitchen": {"presets": {"XL": [4, 5]}}}}"#,
            "XL",
        ),
        // A new type with the identity of an existing one.
        (
            r##"{"layer": "office", "layer_version": 1, "new_space_types": [{"id": "kitchen", "label": "K", "use": "residential", "zone": "service", "colour": "#000000", "wet": true, "daylight": "none", "column_free": "allowed", "area_category": "carpet", "far_counted": true, "presets": {"S": [2, 2], "M": [2, 3], "L": [3, 3]}}]}"##,
            "kitchen",
        ),
        // A relationship with an unknown type, or an unknown relation.
        (
            r#"{"layer": "office", "layer_version": 1, "adjacency": [{"a": "kitchen", "b": "moon", "relation": "near"}]}"#,
            "moon",
        ),
        (
            r#"{"layer": "office", "layer_version": 1, "adjacency": [{"a": "kitchen", "b": "dining", "relation": "hugs"}]}"#,
            "hugs",
        ),
        // A stage for a property the kind does not use, and for an unknown kind.
        (
            r#"{"layer": "office", "layer_version": 1, "required_from": [{"kind": "door", "property": "arc.block.floors", "stage": "lod200"}]}"#,
            "arc.block.floors",
        ),
        (
            r#"{"layer": "office", "layer_version": 1, "required_from": [{"kind": "spaceship", "property": "arc.name", "stage": "lod200"}]}"#,
            "spaceship",
        ),
        // A field the layer format does not have.
        (
            r#"{"layer": "office", "layer_version": 1, "kinds": []}"#,
            "kinds",
        ),
        // A layer version this core does not read.
        (r#"{"layer": "office", "layer_version": 9}"#, "9"),
    ];
    for (text, named) in cases {
        let r = resolve(catalogue(), Some(("office.json", text)), None);
        assert_eq!(r.refused.len(), 1, "not refused: {text}");
        let e = &r.refused[0];
        assert_eq!(e.code(), "core.catalogue.unreadable_file");
        assert!(
            e.message.starts_with("office.json, line 1: "),
            "{}",
            e.message
        );
        assert!(
            e.message.contains(named),
            "{} should name {named}",
            e.message
        );
        assert_eq!(kitchen_m(&r), [2.7, 3.6]);
    }
}

#[test]
fn r17_value_checks_carry_their_module_codes() {
    let c = catalogue();
    let code = |kind: &str, id: &str, v: serde_json::Value| {
        c.check_value(kind, id, &v)
            .expect_err("refused")
            .module_code
            .expect("a module code")
    };
    assert_eq!(
        code("block", "arc.block.colour", json!("red")),
        "core.catalogue.unknown_property"
    );
    assert_eq!(
        code("level", "arc.block.floors", json!(3)),
        "core.catalogue.not_applicable"
    );
    assert_eq!(
        code("block", "arc.footprint_area", json!(120.0)),
        "core.catalogue.computed"
    );
    assert_eq!(
        code("block", "arc.block.floors", json!("three")),
        "core.catalogue.wrong_type"
    );
    assert_eq!(
        code("block", "arc.fire_rating", json!(-600)),
        "core.catalogue.out_of_range"
    );
}

#[test]
fn d100_a_layer_size_under_its_reference_minimum_is_kept_with_a_note() {
    // The kitchen's reference minimum is 5.0 m² and 1.8 m wide (minimums.json, NBC 2016).
    // An office's 1.5 m by 3.0 m kitchen is narrower: kept, with a note (D-100).
    let office = r#"{"layer": "office", "layer_version": 1, "space_types": {"kitchen": {"presets": {"M": [1.5, 3.0]}}}}"#;
    let r = resolve(catalogue(), Some(("office.json", office)), None);
    assert!(r.refused.is_empty(), "{:?}", r.refused);
    assert_eq!(kitchen_m(&r), [1.5, 3.0]);
    assert_eq!(
        r.notes,
        [
            "office.json: space type kitchen M: 1.5 m by 3 m is under its reference minimum kitchen (a reference, not a limit)"
        ]
    );
}

#[test]
fn d100_the_standard_sizes_meet_their_reference_minimums() {
    assert!(catalogue().notes().is_empty(), "{:?}", catalogue().notes());
}
