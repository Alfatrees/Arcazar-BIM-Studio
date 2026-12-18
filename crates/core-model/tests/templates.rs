//! B0.12 module B, `data.templates`: one programme template per project type, resolved
//! through the standard, office and project layers (checks V12, V13, and V1's counts).
#![allow(clippy::disallowed_methods)]

use std::collections::BTreeMap;

use core_model::templates::{GridRange, STANDARD, TemplateSet};

/// The standard bundle's catalogue (B0.14: the catalogue is data, not a global).
fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

/// The standard bundle's templates (B0.14).
fn standard() -> &'static TemplateSet {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).templates()
}

/// The project types of the specification's scope item 1, written out by hand.
const SCOPE: &[&str] = &[
    "house-2bed",
    "house-3bed",
    "house-4bed",
    "apartment-1bed",
    "apartment-2bed",
    "apartment-3bed",
    "apartment-4bed",
    "office-floor",
    "school-block",
    "clinic",
];

fn text_of(id: &str) -> &'static str {
    STANDARD
        .iter()
        .find(|(name, _)| *name == format!("templates/{id}.json"))
        .map(|(_, t)| *t)
        .unwrap_or_else(|| panic!("{id} is built in"))
}

/// The 1-based line of the first occurrence of `needle` in `text`, counted here.
fn line_in(text: &str, needle: &str) -> usize {
    let at = text.find(needle).expect("present");
    text[..at].matches('\n').count() + 1
}

// V12 ----------------------------------------------------------------------------------

#[test]
fn v12_every_template_loads_with_its_format_version_one_per_scope_type() {
    let set = standard();
    assert!(set.refused.is_empty(), "{:?}", set.refused);
    let mut ids: Vec<&str> = set.ids().collect();
    ids.sort_unstable();
    let mut want = SCOPE.to_vec();
    want.sort_unstable();
    assert_eq!(ids, want);
    for id in SCOPE {
        let t = set.get(id).unwrap();
        assert_eq!(t.format_version, 1, "{id}");
        assert_eq!(t.template, *id);
        assert!(!t.spaces.is_empty(), "{id}");
    }
    assert_eq!(
        set.get("office-floor").unwrap().grid_range,
        GridRange::Office
    );
    assert_eq!(
        set.get("house-3bed").unwrap().grid_range,
        GridRange::Residential
    );
}

#[test]
fn v12_an_office_template_beats_the_standard_and_a_project_one_beats_the_office() {
    let std3 = text_of("house-3bed");
    let office = std3.replace("\"circulation\": 0.1", "\"circulation\": 0.2");
    let project = std3.replace("\"circulation\": 0.1", "\"circulation\": 0.15");
    assert_ne!(office, std3, "the test's office copy differs");
    let none = BTreeMap::new();
    let set = TemplateSet::load(
        catalogue(),
        STANDARD,
        &[("house-3bed.json", office.as_str())],
        &[],
        &none,
    );
    assert!(set.refused.is_empty(), "{:?}", set.refused);
    assert!((set.get("house-3bed").unwrap().circulation - 0.2).abs() < 1e-12);
    let set = TemplateSet::load(
        catalogue(),
        STANDARD,
        &[("house-3bed.json", office.as_str())],
        &[("house-3bed.json", project.as_str())],
        &none,
    );
    assert!((set.get("house-3bed").unwrap().circulation - 0.15).abs() < 1e-12);
    // The other templates are the standard's.
    assert!((set.get("house-2bed").unwrap().circulation - 0.1).abs() < 1e-12);
}

// V13 ----------------------------------------------------------------------------------

#[test]
fn v13_a_faulty_template_is_refused_alone_and_its_last_good_version_stays() {
    let std3 = text_of("house-3bed");
    let good = std3.replace("\"circulation\": 0.1", "\"circulation\": 0.2");
    let first = TemplateSet::load(
        catalogue(),
        STANDARD,
        &[("house-3bed.json", good.as_str())],
        &[],
        &BTreeMap::new(),
    );
    assert!(first.refused.is_empty());
    // The office's next version names a space type that does not exist.
    let broken = good.replacen("\"type\": \"kitchen\"", "\"type\": \"ballroom\"", 1);
    let line = line_in(&broken, "ballroom");
    let next = TemplateSet::load(
        catalogue(),
        STANDARD,
        &[
            ("house-3bed.json", broken.as_str()),
            ("house-2bed.json", text_of("house-2bed")),
        ],
        &[],
        &first.last_good,
    );
    assert_eq!(next.refused.len(), 1, "{:?}", next.refused);
    let e = &next.refused[0];
    assert_eq!(e.code(), "data.templates.invalid_file");
    assert!(
        e.message
            .starts_with(&format!("house-3bed.json, line {line}: ")),
        "{}",
        e.message
    );
    assert!(e.message.contains("ballroom"), "{}", e.message);
    // The office's last good version stays in use; every other template loads.
    assert!((next.get("house-3bed").unwrap().circulation - 0.2).abs() < 1e-12);
    assert_eq!(next.ids().count(), SCOPE.len());
}

#[test]
fn v13_a_faulty_template_with_no_last_good_version_falls_back_to_the_layer_below() {
    let broken =
        text_of("house-3bed").replacen("\"format_version\": 1", "\"format_version\": 9", 1);
    let set = TemplateSet::load(
        catalogue(),
        STANDARD,
        &[("house-3bed.json", broken.as_str())],
        &[],
        &BTreeMap::new(),
    );
    assert_eq!(set.refused.len(), 1);
    assert!(set.refused[0].message.starts_with("house-3bed.json, line "));
    assert!((set.get("house-3bed").unwrap().circulation - 0.1).abs() < 1e-12);
}

#[test]
fn v13_other_faults_are_each_refused_with_file_and_line() {
    let std3 = text_of("house-3bed");
    let cases = [
        ("not json", "{ nope".to_string()),
        (
            "zero count",
            std3.replacen("\"count\": 1", "\"count\": 0", 1),
        ),
        (
            "bad size",
            std3.replacen("\"size\": \"M\"", "\"size\": \"XL\"", 1),
        ),
        (
            "unknown field",
            std3.replacen("\"label\"", "\"colour\": \"red\",\n \"label\"", 1),
        ),
        (
            "negative circulation",
            std3.replace("\"circulation\": 0.1", "\"circulation\": -0.1"),
        ),
        (
            "wrong file name",
            std3.replacen(
                "\"template\": \"house-3bed\"",
                "\"template\": \"house-9bed\"",
                1,
            ),
        ),
    ];
    for (what, text) in cases {
        let set = TemplateSet::load(
            catalogue(),
            STANDARD,
            &[("house-3bed.json", text.as_str())],
            &[],
            &BTreeMap::new(),
        );
        assert_eq!(set.refused.len(), 1, "{what}");
        assert!(
            set.refused[0].message.starts_with("house-3bed.json, line "),
            "{what}: {}",
            set.refused[0].message
        );
        assert_eq!(set.get("house-3bed").unwrap().circulation, 0.1, "{what}");
    }
}

// V1, the counts -----------------------------------------------------------------------

#[test]
fn v1_the_three_bedroom_house_has_the_counts_worked_by_hand() {
    // By hand from the B0.12 log: ground 9 spaces, first 9 (two attached toilets in one
    // row); bedrooms: one on the ground floor, one master and one more above.
    let t = standard().get("house-3bed").unwrap();
    let total: u32 = t.spaces.iter().map(|r| r.count).sum();
    assert_eq!(total, 18);
    let bedrooms: u32 = t
        .spaces
        .iter()
        .filter(|r| r.space_type == "bedroom" || r.space_type == "master_bedroom")
        .map(|r| r.count)
        .sum();
    assert_eq!(bedrooms, 3);
    let ground: u32 = t
        .spaces
        .iter()
        .filter(|r| r.level.as_deref() == Some("ground"))
        .map(|r| r.count)
        .sum();
    assert_eq!(ground, 9);
    assert!((t.circulation - 0.1).abs() < 1e-12);
}
