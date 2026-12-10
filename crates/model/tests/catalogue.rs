//! B0.11 check V1, and the value checks of R3: the property catalogue (D-070).
//!
//! The expected lists below are written out by hand from the plan (5.1 and 5.2) and from the
//! specification, not read from the catalogue under test.

use std::collections::BTreeSet;

use model::catalogue::{Catalogue, catalogue};
use model::{ErrorCode, ModelError};
use serde_json::json;

/// Every kind of plan 5.1 (the model's levels) and 5.2 (the element library), plus sketch
/// objects, which plan 5.1 lists among the objects that cut across the hierarchy.
const PLAN_KINDS: [&str; 25] = [
    "project",
    "site",
    "zone",
    "block",
    "level",
    "space",
    "sketch",
    "wall",
    "slab",
    "roof",
    "door",
    "window",
    "column",
    "beam",
    "foundation",
    "stair",
    "ramp",
    "lift",
    "railing",
    "curtain_wall",
    "covering",
    "furniture",
    "opening",
    "service",
    "site_work",
];

/// The kinds the B0 core models today.
const MODELLED: [&str; 7] = [
    "project", "site", "zone", "block", "level", "space", "sketch",
];

fn c() -> &'static Catalogue {
    catalogue()
}

#[test]
fn v1_every_kind_of_the_plan_is_defined_and_only_those() {
    let kinds: BTreeSet<&str> = c().kinds.iter().map(|k| k.kind.as_str()).collect();
    assert_eq!(kinds, PLAN_KINDS.into_iter().collect());
    let modelled: BTreeSet<&str> = c()
        .kinds
        .iter()
        .filter(|k| k.modelled)
        .map(|k| k.kind.as_str())
        .collect();
    assert_eq!(modelled, MODELLED.into_iter().collect());
}

#[test]
fn v1_the_catalogue_checks_itself_and_finds_nothing() {
    assert_eq!(c().problems(), Vec::<String>::new());
}

#[test]
fn v1_every_property_is_defined_once() {
    let mut seen = BTreeSet::new();
    for p in &c().properties {
        assert!(seen.insert(p.id.as_str()), "{} is defined twice", p.id);
    }
}

#[test]
fn v1_the_stages_are_the_five_of_d070_in_order() {
    assert_eq!(
        c().stages,
        ["brief", "lod100", "lod200", "lod300", "lod350"]
    );
}

#[test]
fn v1_units_are_si_only() {
    let si: BTreeSet<&str> = [
        "m", "m2", "m3", "deg", "min", "W/m2K", "dB", "kN/m2", "kg", "m/s",
    ]
    .into_iter()
    .collect();
    for p in &c().properties {
        if let Some(u) = &p.unit {
            assert!(si.contains(u.as_str()), "{} has unit {u}", p.id);
        }
    }
}

#[test]
fn v1_our_own_sets_never_take_the_reserved_ifc_prefixes() {
    for p in &c().properties {
        if let Some(ifc) = &p.ifc {
            let set = ifc.set.as_str();
            let standard = set.starts_with("Pset_") || set.starts_with("Qto_");
            let ours = set.starts_with("Arcazar_");
            let relative = ["common", "attribute", "quantity", "type"].contains(&set);
            assert!(standard || ours || relative, "{}: set {set}", p.id);
        }
    }
}

#[test]
fn v1_every_modelled_kind_maps_computed_properties_to_core_measures() {
    for k in c().kinds.iter().filter(|k| k.modelled) {
        for use_ in &k.properties {
            let def = c().property(&use_.id).expect("defined");
            if def.source == "computed" {
                let maps = use_.maps_to.as_deref().unwrap_or_default();
                assert!(
                    maps.starts_with("measure:"),
                    "{}.{} is computed but maps to {maps:?}",
                    k.kind,
                    use_.id
                );
            }
        }
    }
}

#[test]
fn v1_milestones_d1_to_d6_set_targets_for_the_project() {
    let names: Vec<&str> = c().milestones.keys().map(String::as_str).collect();
    assert_eq!(names, ["D1", "D2", "D3", "D4", "D5", "D6"]);
    for (name, m) in &c().milestones {
        assert!(m.targets.contains_key("project"), "{name}");
    }
    // D3 holds India's approval drawings: site, blocks, levels and spaces at lod300 (D-070).
    let d3 = &c().milestones["D3"].targets;
    for k in ["site", "block", "level", "space"] {
        assert_eq!(d3[k], "lod300", "{k}");
    }
}

#[test]
fn v1_every_kind_with_a_layer_names_a_discipline_of_the_plan() {
    // Plan 7.1's disciplines, written out by hand.
    let disciplines = [
        "Architecture",
        "Structure",
        "Services: Mechanical",
        "Services: Electrical",
        "Services: Plumbing",
        "Services: Fire",
        "Site and landscape",
        "Context",
        "Annotation and sketches",
    ];
    for k in &c().kinds {
        if let Some(layer) = &k.layer {
            let top = layer.split('/').next().unwrap_or_default();
            assert!(disciplines.contains(&top), "{}: {layer}", k.kind);
        }
    }
}

// --- The block's stages, written out by hand from the specification (V7 uses the same). ---

#[test]
fn v1_a_block_needs_name_floors_floor_height_and_occupancy_at_lod100() {
    let mut at_100: Vec<&str> = c().required("block", "lod100").collect();
    at_100.sort_unstable();
    assert_eq!(
        at_100,
        [
            "arc.block.floor_height",
            "arc.block.floors",
            "arc.block.occupancy_group",
            "arc.name"
        ]
    );
}

#[test]
fn v1_stages_are_cumulative() {
    let at_100: BTreeSet<&str> = c().required("block", "lod100").collect();
    let at_200: BTreeSet<&str> = c().required("block", "lod200").collect();
    assert!(at_100.is_subset(&at_200));
    for extra in [
        "arc.block.base_level",
        "arc.block.structural_system",
        "arc.block.basements",
    ] {
        assert!(at_200.contains(extra), "{extra}");
    }
}

// --- R3: values are checked; nothing is ignored. ---

fn refused(r: Result<(), ModelError>) -> String {
    let e = r.expect_err("refused");
    assert_eq!(e.code, ErrorCode::InvalidArgument);
    e.message
}

#[test]
fn r3_an_unknown_property_is_refused() {
    let m = refused(c().check_value("block", "arc.block.colour", &json!("red")));
    assert!(m.contains("arc.block.colour"), "{m}");
}

#[test]
fn r3_a_property_that_does_not_apply_to_the_kind_is_refused() {
    let m = refused(c().check_value("level", "arc.block.floors", &json!(3)));
    assert!(m.contains("level"), "{m}");
}

#[test]
fn r3_a_computed_property_cannot_be_typed() {
    let m = refused(c().check_value("block", "arc.footprint_area", &json!(120.0)));
    assert!(m.to_lowercase().contains("computed"), "{m}");
}

#[test]
fn r3_wrong_types_are_refused() {
    refused(c().check_value("block", "arc.block.floors", &json!("three")));
    refused(c().check_value("block", "arc.block.floors", &json!(2.5)));
    refused(c().check_value("block", "arc.block.sprinklered", &json!("yes")));
    refused(c().check_value("block", "arc.name", &json!(7)));
}

#[test]
fn r3_values_out_of_range_or_not_in_the_list_are_refused() {
    refused(c().check_value("block", "arc.fire_rating", &json!(-30)));
    refused(c().check_value("block", "arc.fire_rating", &json!(600)));
    refused(c().check_value("block", "arc.block.occupancy_group", &json!("R-3")));
    refused(c().check_value("block", "arc.block.floors", &json!(0)));
}

#[test]
fn r3_good_values_pass() {
    for (k, id, v) in [
        ("block", "arc.block.floors", json!(4)),
        ("block", "arc.fire_rating", json!(120)),
        ("block", "arc.block.occupancy_group", json!("A")),
        ("block", "arc.block.sprinklered", json!(true)),
        ("space", "arc.space.floor_finish", json!("Vitrified tiles")),
        ("project", "arc.project.milestone", json!("D3")),
    ] {
        c().check_value(k, id, &v)
            .unwrap_or_else(|e| panic!("{k} {id}: {e}"));
    }
}

#[test]
fn r3_a_value_may_be_cleared_with_null() {
    c().check_value("block", "arc.fire_rating", &json!(null))
        .expect("clearing is allowed");
}

// --- The self-check catches each fault, shown on deliberately broken copies. ---

fn broken(change: impl FnOnce(&mut Catalogue)) -> Vec<String> {
    let mut copy = c().clone();
    change(&mut copy);
    copy.problems()
}

#[test]
fn v1_the_self_check_finds_a_property_defined_twice() {
    let p = broken(|k| {
        let first = k.properties[0].clone();
        k.properties.push(first);
    });
    assert!(p.iter().any(|m| m.contains("defined twice")), "{p:?}");
}

#[test]
fn v1_the_self_check_finds_a_kind_using_an_undefined_property() {
    let p = broken(|k| k.properties.retain(|d| d.id != "arc.block.floors"));
    assert!(
        p.iter()
            .any(|m| m.contains("arc.block.floors, which is not defined")),
        "{p:?}"
    );
}

#[test]
fn v1_the_self_check_finds_a_unit_that_is_not_si() {
    let p = broken(|k| {
        if let Some(d) = k.properties.iter_mut().find(|d| d.id == "arc.width") {
            d.unit = Some("ft".to_string());
        }
    });
    assert!(
        p.iter().any(|m| m.contains("ft is not an SI unit")),
        "{p:?}"
    );
}

#[test]
fn v1_the_self_check_finds_an_unknown_stage_and_a_reserved_prefix() {
    let p = broken(|k| {
        k.kinds[3].properties[0].required_from = Some("lod250".to_string());
        if let Some(d) = k.properties.iter_mut().find(|d| d.id == "arc.layer")
            && let Some(ifc) = d.ifc.as_mut()
        {
            ifc.set = "Ours_Presentation".to_string();
        }
    });
    assert!(
        p.iter().any(|m| m.contains("unknown stage lod250")),
        "{p:?}"
    );
    assert!(p.iter().any(|m| m.contains("Ours_Presentation")), "{p:?}");
}
