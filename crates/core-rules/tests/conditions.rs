//! V3 (R3): condition tables pick the right row, including exactly on a boundary, and report
//! "no rule found" when no row applies. Table 8.3, sheet TEST-B.

mod common;
use common::*;
use serde_json::{Value, json};

fn front(road: f64) -> f64 {
    num(&core_rules::resolve(&sheet("TEST-B"), &f2(Some(road)), "setback.front").value)
}

fn far(area: f64) -> f64 {
    num(&core_rules::resolve(
        &sheet("TEST-B"),
        &rect(area / 20.0, 20.0, Some(9.0)),
        "far.base",
    )
    .value)
}

#[test]
fn conditions_rows_and_boundaries() {
    assert_eq!(front(8.999), 3.0, "C1");
    assert_eq!(front(9.0), 6.0, "C2");
    assert_eq!(front(17.999), 6.0, "C3");
    assert_eq!(far(499.999), 1.2, "C4");
    assert_eq!(far(500.0), 1.5, "C5");
    assert_eq!(far(2000.0), 2.0, "C6");
}

#[test]
fn conditions_c7_no_row_applies() {
    // Rows only for roads of 9 m and over, and a road of 6 m.
    let mut v: Value = serde_json::from_str(&text("TEST-B")).unwrap();
    v["values"][0]["rows"] =
        json!([{ "road_width": [9, 18], "value": 6 }, { "road_width": [18, null], "value": 9 }]);
    let s = core_rules::load(&v.to_string()).unwrap();
    let site = f2(Some(6.0));
    let r = core_rules::resolve(&s, &site, "setback.front");
    assert!(r.value.is_none());
    assert_eq!(r.reason.unwrap().code, "core.rules.no_rule");
    let e = core_rules::envelope(&s, &site).expect_err("no envelope without the front setback");
    assert_eq!(e.code, "core.rules.no_rule");
    assert!(
        e.message.contains("setback.front"),
        "the reason is shown: {}",
        e.message
    );
    let c = core_rules::check(&s, &site, &[]);
    assert_eq!(c.envelope_reason.unwrap().code, "core.rules.no_rule");
}

#[test]
fn conditions_c8_road_width_needed() {
    let r = core_rules::resolve(&sheet("TEST-B"), &f2(None), "setback.front");
    assert!(r.value.is_none());
    let e = r.reason.unwrap();
    assert_eq!(e.code, "core.rules.road_width_needed");
    assert!(e.message.contains("setback.front"));
}

#[test]
fn conditions_the_widest_front_governs_a_corner_plot() {
    // Fronts on roads of 6 m and 12 m: the 12 m road gives the front row of 9 m to under 18 m.
    let s = sheet("TEST-B");
    let mut site = f2(Some(6.0));
    site.edges[1] = edge(core_rules::Role::Front, Some(12.0));
    assert_eq!(
        num(&core_rules::resolve(&s, &site, "setback.front").value),
        6.0
    );
}
