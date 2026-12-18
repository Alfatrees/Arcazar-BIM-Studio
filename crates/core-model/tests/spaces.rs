//! B0.11 check V15: the space-type library for planning (D-073).
//!
//! The minimums below are written out by hand from NBC 2016 Part 3 clause 12, the Harmonised
//! Guidelines 2021, CBSE norms and IPHS 2022, not read from the catalogue under test.

use core_model::catalogue::Catalogue;
use serde_json::json;

/// The standard bundle's catalogue (B0.14: the catalogue is data, not a global).
fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

fn c() -> &'static Catalogue {
    catalogue()
}

/// (rule, minimum area m², minimum width m), by hand from the sources named in the module note.
const MINIMUMS: &[(&str, Option<f64>, Option<f64>)] = &[
    ("habitable_main", Some(9.5), Some(2.4)), // NBC 2016 Part 3, 12.2.2
    ("habitable_other", Some(7.5), Some(2.1)), // 12.2.2
    ("kitchen", Some(5.0), Some(1.8)),        // 12.3.2
    ("kitchen_dining", Some(7.5), Some(2.1)), // 12.3.2
    ("bathroom", Some(1.8), Some(1.2)),       // 12.4.2
    ("wc", Some(1.1), Some(0.9)),             // 12.4.2
    ("bath_wc", Some(2.8), Some(1.2)),        // 12.4.2
    ("store", Some(3.0), None),               // 12.7
    ("garage", Some(18.0), Some(3.0)),        // 12.8: 3.0 m × 6.0 m = 18.0 m²
    ("cabin", Some(3.0), Some(1.0)),          // 12.12
    ("corridor_dwelling", None, Some(1.0)),   // MBBL 2016, 5.4.8
    ("corridor_other", None, Some(1.5)),      // MBBL 2016, 5.4.8
    ("corridor_hospital", None, Some(2.4)),   // NBC 2016 Part 4, 6.3.2
    ("accessible_toilet", Some(4.4), Some(2.0)), // HG 2021, 4.9.4: 2.2 m × 2.0 m = 4.4 m²
    ("classroom", Some(48.0), Some(6.0)),     // CBSE: 8 m × 6 m = 48 m²
    ("science_lab", Some(54.0), Some(6.0)),   // CBSE: 9 m × 6 m = 54 m²
    ("consultation", Some(12.0), None),       // IPHS 2022
];

const TOL: f64 = 1e-9;

#[test]
fn v15_the_reference_minimums_are_the_sources_values() {
    assert_eq!(c().spaces.minimums.len(), MINIMUMS.len());
    for (id, area, width) in MINIMUMS {
        let m = c()
            .spaces
            .minimums
            .iter()
            .find(|m| m.id == *id)
            .unwrap_or_else(|| panic!("{id}"));
        assert_eq!(m.area, *area, "{id} area");
        assert_eq!(m.width, *width, "{id} width");
        assert!(!m.source.is_empty(), "{id} names its source");
    }
}

#[test]
fn v15_the_owners_room_types_are_there() {
    for id in [
        "master_bedroom",
        "bedroom",
        "kids_bedroom",
        "guest_bedroom",
        "living_room",
        "dining",
        "kitchen",
        "attached_toilet",
        "common_toilet",
        "store",
        "courtyard",
        "private_open_space",
        "passage",
        "corridor",
        "private_cabin",
        "open_office",
        "meeting_room",
    ] {
        assert!(c().space_type(id).is_some(), "{id}");
    }
}

#[test]
fn v15_every_preset_meets_its_reference_minimum() {
    for t in &c().spaces.types {
        let Some(rule) = &t.minimum else { continue };
        let (_, area, width) = MINIMUMS
            .iter()
            .find(|(id, _, _)| id == rule)
            .unwrap_or_else(|| panic!("{}: rule {rule}", t.id));
        for (size, [w, d]) in &t.presets {
            let short = w.min(*d);
            if let Some(a) = area {
                assert!(w * d + TOL >= *a, "{} {size}: {w} × {d} under {a} m²", t.id);
            }
            if let Some(min_w) = width {
                assert!(
                    short + TOL >= *min_w,
                    "{} {size}: width {short} under {min_w} m",
                    t.id
                );
            }
        }
    }
}

#[test]
fn v15_presets_grow_from_small_to_large() {
    for t in &c().spaces.types {
        let area = |s: &str| t.presets[s][0] * t.presets[s][1];
        assert!(area("S") <= area("M") && area("M") <= area("L"), "{}", t.id);
    }
}

#[test]
fn v15_rooms_that_must_be_free_of_columns_say_so() {
    // The owner, 2026-12-10: no columns inside rooms, washrooms or the lobby.
    for id in [
        "master_bedroom",
        "bedroom",
        "kids_bedroom",
        "kitchen",
        "attached_toilet",
        "common_toilet",
        "entrance_lobby",
        "lift_lobby",
        "private_cabin",
        "classroom",
    ] {
        assert_eq!(
            c().space_type(id).expect(id).column_free,
            "required",
            "{id}"
        );
    }
    assert_eq!(
        c().space_type("parking_area").expect("parking").column_free,
        "allowed"
    );
}

#[test]
fn v15_wet_rooms_are_marked_so_they_can_be_stacked() {
    for id in [
        "kitchen",
        "attached_toilet",
        "common_toilet",
        "powder_room",
        "utility",
        "pantry",
    ] {
        assert!(c().space_type(id).expect(id).wet, "{id}");
    }
    for id in ["bedroom", "living_room", "store"] {
        assert!(!c().space_type(id).expect(id).wet, "{id}");
    }
}

#[test]
fn v15_the_usual_relationships_are_there() {
    let rel = |a: &str, b: &str| {
        c().spaces
            .adjacency
            .iter()
            .find(|r| (r.a == a && r.b == b) || (r.a == b && r.b == a))
            .map(|r| r.relation.as_str())
    };
    assert_eq!(rel("kitchen", "dining"), Some("adjacent"));
    assert_eq!(rel("master_bedroom", "attached_toilet"), Some("adjacent"));
    assert_eq!(rel("common_toilet", "kitchen"), Some("not_from"));
    assert_eq!(rel("puja_room", "common_toilet"), Some("apart"));
}

#[test]
fn v15_a_space_and_a_sketch_carry_their_type() {
    let at_100: Vec<&str> = c().required("space", "lod100").collect();
    assert!(at_100.contains(&"arc.space.type"));
    assert!(
        c().check_value("space", "arc.space.type", &json!("master_bedroom"))
            .is_ok()
    );
    assert!(
        c().check_value("sketch", "arc.space.type", &json!("kitchen"))
            .is_ok()
    );
    let e = c()
        .check_value("space", "arc.space.type", &json!("throne_room"))
        .expect_err("refused");
    assert!(e.message.contains("throne_room"), "{}", e.message);
}

#[test]
fn v15_the_self_check_finds_a_preset_under_its_minimum_and_an_unknown_type() {
    let mut copy = c().clone();
    let t = copy
        .spaces
        .types
        .iter_mut()
        .find(|t| t.id == "kitchen")
        .expect("kitchen");
    t.presets.insert("S".to_string(), [1.5, 2.0]); // 3.0 m², 1.5 m wide: under 5.0 m² and 1.8 m.
    copy.spaces.adjacency[0].b = "ballroom".to_string();
    // D-100: a size under its reference minimum is a note, not a fault; the unknown type is
    // still a fault.
    let notes = copy.notes();
    assert!(
        notes
            .iter()
            .any(|m| m.contains("kitchen S") && m.contains("reference minimum")),
        "{notes:?}"
    );
    let p = copy.problems();
    assert!(p.iter().all(|m| !m.contains("kitchen S")), "{p:?}");
    assert!(p.iter().any(|m| m.contains("ballroom")), "{p:?}");
}
