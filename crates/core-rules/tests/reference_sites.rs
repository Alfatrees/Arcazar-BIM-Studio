//! V4 and V36: the five reference sites of `tests/reference-sites/` (B0.6 § 8.5, R4, R34).
//! Each site's figures are worked by hand in its own file, from the bye-law tables; the core
//! must agree within 0.01 m² on every area and exactly on every setback and the height limit.
//! A site is a fixture only once the owner has confirmed it (`confirmed_by_owner`); before that
//! its comparison is printed by the first test and not asserted (owner check, D-153). Since D-205
//! a fresh reader stands in for him, and `b026_v5_the_five_sites_hold_the_core` asserts all five.

mod common;
use common::*;
use serde_json::Value;

fn sites() -> Vec<(String, Value)> {
    let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../tests/reference-sites");
    let mut out = Vec::new();
    for entry in std::fs::read_dir(&dir).expect("the reference sites folder") {
        let path = entry.expect("a folder entry").path();
        let name = path.file_name().unwrap().to_string_lossy().to_string();
        if !name.starts_with("site-") {
            continue;
        }
        let text = std::fs::read_to_string(&path).expect("a site file");
        let start = text.find("```json").expect("a data block") + "```json".len();
        let end = start + text[start..].find("```").expect("the data block's end");
        out.push((
            name,
            serde_json::from_str(&text[start..end]).expect("valid json"),
        ));
    }
    out.sort_by(|a, b| a.0.cmp(&b.0));
    out
}

fn f(v: &Value, k: &str) -> f64 {
    v[k].as_f64().unwrap_or_else(|| panic!("{k} is a number"))
}

#[test]
fn reference_sites() {
    let all = sites();
    let kinds: Vec<&str> = all.iter().map(|(n, _)| n.as_str()).collect();
    assert_eq!(all.len(), 5, "five reference sites (§ 8.5): {kinds:?}");
    for kind in ["regular", "corner", "irregular", "narrow", "large"] {
        assert!(kinds.iter().any(|n| n.contains(kind)), "a {kind} site");
    }
    for (name, data) in &all {
        let sheet = up(data["sheet"].as_str().expect("the sheet"));
        let site: core_rules::Site =
            serde_json::from_value(data["site"].clone()).expect("the core's site format");
        let exp = &data["expected"];
        let env = core_rules::envelope(&sheet, &site).expect("an envelope");
        let p = core_rules::permissible(&sheet, &site);
        // The coverage limit with no block drawn: a share of the plot, or the envelope itself
        // when the sheet says "after setbacks" (§ 3.2.2.1).
        let coverage = core_rules::check(&sheet, &site, &[]).coverage.limit;
        let setbacks: Vec<f64> = exp["setbacks"]
            .as_array()
            .expect("setbacks")
            .iter()
            .map(|s| s.as_f64().expect("a setback"))
            .collect();
        let pairs = [
            ("envelope area", f(exp, "envelope_area"), env.area),
            (
                "base built-up area",
                f(exp, "base_floor_area"),
                num(&p.base_floor_area.value),
            ),
            (
                "maximum built-up area",
                f(exp, "max_floor_area"),
                num(&p.max_floor_area.value),
            ),
            (
                "ground coverage",
                f(exp, "coverage_area"),
                coverage.unwrap_or(f64::NAN),
            ),
        ];
        let height = num(&p.height.value);
        println!("{name}: envelope corners {:?}", env.outlines);
        println!(
            "{name}: setbacks expected {setbacks:?}, core {:?}",
            env.setbacks
        );
        for (what, e, a) in pairs {
            println!(
                "{name}: {what} expected {e:.4}, core {a:.4}, difference {:.4}",
                a - e
            );
        }
        println!(
            "{name}: height expected {}, core {height}",
            f(exp, "height")
        );
        if data["confirmed_by_owner"].is_null() {
            println!("{name}: not yet confirmed by the owner, so not asserted");
            continue;
        }
        assert_eq!(env.setbacks, setbacks, "{name}: setbacks");
        for (what, e, a) in pairs {
            close(&format!("{name}: {what}"), e, a, 0.01);
        }
        assert_eq!(height, f(exp, "height"), "{name}: height limit");
    }
}

/// B0.26 V5, R8: the workings of the five sites hold the core, whoever has confirmed them. A
/// fresh reader of the bye-law, who saw neither the core's figures nor these workings, found the
/// same setbacks, areas inside them, coverage and heights (28 December 2026, D-205). The base
/// areas above 300 m² are those of the reading chosen in D-207; its other reading gives the
/// reader's own 802.50, 758.75 and 2,800.00 m². Site 4's largest area, 297 m², is the table's
/// ratio alone: on its road of 6 m no floor area can be bought (9.2.1(ii)), so 264 m² may be
/// built, which `check` says.
#[test]
fn b026_v5_the_five_sites_hold_the_core() {
    for (name, data) in &sites() {
        let sheet = up(data["sheet"].as_str().expect("the sheet"));
        let site: core_rules::Site =
            serde_json::from_value(data["site"].clone()).expect("the core's site format");
        let exp = &data["expected"];
        let env = core_rules::envelope(&sheet, &site).expect("an envelope");
        let p = core_rules::permissible(&sheet, &site);
        let coverage = core_rules::check(&sheet, &site, &[]).coverage.limit;
        let setbacks: Vec<f64> = exp["setbacks"]
            .as_array()
            .expect("setbacks")
            .iter()
            .map(|s| s.as_f64().expect("a setback"))
            .collect();
        assert_eq!(env.setbacks, setbacks, "{name}: setbacks");
        for (what, a) in [
            ("envelope_area", env.area),
            ("base_floor_area", num(&p.base_floor_area.value)),
            ("max_floor_area", num(&p.max_floor_area.value)),
            ("coverage_area", coverage.expect("a coverage limit")),
        ] {
            close(&format!("{name}: {what}"), f(exp, what), a, 0.01);
        }
        assert_eq!(num(&p.height.value), f(exp, "height"), "{name}: height");
    }
}
