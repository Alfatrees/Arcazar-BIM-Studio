//! Defects found by the fresh review of module A1 (log, 2026-12-20), each reproduced here
//! before its fix (`.claude/rules/tests.md`).

mod common;
use common::*;
use core_rules::{Block, Outcome};
use serde_json::{Value, json};

/// TEST-T with one change, loaded through the loader's checks.
fn changed(f: impl Fn(&mut Value)) -> Result<core_rules::Sheet, Vec<core_rules::RuleError>> {
    let mut v: Value = serde_json::from_str(&text("TEST-T")).unwrap();
    f(&mut v);
    core_rules::load(&v.to_string())
}

fn index(v: &Value, key: &str) -> usize {
    v["values"]
        .as_array()
        .unwrap()
        .iter()
        .position(|x| x["key"] == key)
        .unwrap()
}

#[test]
fn review_b1_telescopic_base_far_exactly_on_a_slab_boundary() {
    // TEST-T base FAR, telescopic: [35,150) 2.0, [150,300) 1.8, [300,∞) 1.75. R3: a plot exactly
    // on a boundary takes the upper row as its slab, and its slices stop at its own area.
    // 150 m² (10 × 15): 150 × 2.0 = 300 m².
    // 300 m² (15 × 20): 150 × 2.0 + 150 × 1.8 = 570 m².
    for (w, d, want) in [(10.0, 15.0, 300.0), (15.0, 20.0, 570.0)] {
        let p = core_rules::permissible(&sheet("TEST-T"), &rect(w, d, Some(9.0)));
        let got = p
            .base_floor_area
            .value
            .as_ref()
            .map(|_| num(&p.base_floor_area.value));
        assert!(got.is_some(), "{w} × {d}: {:?}", p.base_floor_area.reason);
        close(
            &format!("base floor area of {}", w * d),
            want,
            got.unwrap(),
            1e-6,
        );
    }
}

#[test]
fn review_n4_telescopic_rows_with_a_gap_or_overlap_are_refused() {
    for (what, from) in [("a gap", 160.0), ("an overlap", 140.0)] {
        let e = changed(|v| {
            let i = index(v, "far.base");
            v["values"][i]["rows"][1]["plot_area"][0] = json!(from);
        })
        .expect_err(what);
        assert!(
            e.iter().any(|e| e.message.contains("far.base")),
            "{what}: {e:?}"
        );
    }
}

#[test]
fn review_n1_maximum_unknown_for_a_missing_fact_is_not_computable() {
    // far.max by road width; the front's road width is not entered. 450 m² on 200 m² is above
    // the base of 390 m², so the maximum is needed: the result is not computable, naming the
    // road width, never a bare fail.
    let s = changed(|v| {
        let i = index(v, "far.max");
        v["values"][i]["rows"] = json!([{"road_width": [0, null], "value": 2.5}]);
    })
    .unwrap();
    let mut site = rect(10.0, 20.0, None);
    site.circle_rate = Some(38_500.0);
    site.area_class = Some(core_rules::AreaClass::NonBuiltUp);
    let b = Block {
        footprint: boxed(5.0, 10.0, 6.0, 10.0),
        height: 12.0,
        floor_area: 450.0,
    };
    let far = core_rules::check(&s, &site, &[b]).far;
    assert_eq!(far.outcome, Outcome::NotComputable);
    assert_eq!(far.reason.unwrap().code, "core.rules.road_width_needed");
}

fn on_test_t(blocks: &[Block]) -> core_rules::SiteCheck {
    let mut site = rect(10.0, 20.0, Some(9.0));
    site.circle_rate = Some(38_500.0);
    site.area_class = Some(core_rules::AreaClass::NonBuiltUp);
    core_rules::check(&sheet("TEST-T"), &site, blocks)
}

#[test]
fn review_n2_a_block_with_a_bad_number_is_not_computable() {
    let good = || Block {
        footprint: boxed(5.0, 10.0, 6.0, 10.0),
        height: 12.0,
        floor_area: 300.0,
    };
    for (what, b) in [
        (
            "floor area not a number",
            Block {
                floor_area: f64::NAN,
                ..good()
            },
        ),
        (
            "floor area below zero",
            Block {
                floor_area: -10.0,
                ..good()
            },
        ),
    ] {
        let far = on_test_t(&[b]).far;
        assert_eq!(far.outcome, Outcome::NotComputable, "{what}");
        assert_eq!(far.charge, None, "{what}");
        assert_eq!(
            far.reason.unwrap().code,
            "core.rules.block_invalid",
            "{what}"
        );
    }
    let h = on_test_t(&[Block {
        height: f64::NAN,
        ..good()
    }])
    .height;
    assert_eq!(h.outcome, Outcome::NotComputable);
    assert_eq!(h.reason.unwrap().code, "core.rules.block_invalid");
}

#[test]
fn review_n3_a_footprint_that_cannot_be_read_makes_coverage_not_computable() {
    let good = Block {
        footprint: boxed(5.0, 10.0, 6.0, 10.0),
        height: 12.0,
        floor_area: 60.0,
    };
    let bad = Block {
        footprint: vec![[1.0, 1.0, 0.0], [2.0, 1.0, 0.0]],
        height: 3.0,
        floor_area: 1.0,
    };
    let c = on_test_t(&[good, bad]);
    assert_eq!(c.blocks[1].outcome, Outcome::NotComputable);
    assert_eq!(c.coverage.outcome, Outcome::NotComputable);
    assert_eq!(c.coverage.reason.unwrap().code, "core.rules.block_invalid");
}
