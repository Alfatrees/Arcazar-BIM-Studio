//! V2 (R2): the engine on the synthetic sheets, table 8.2 of the specification, within 1e-6.
//! Expected values are worked by hand beside each test.

mod common;
use common::*;
use core_rules::{Amount, Role};

const TOL: f64 = 1e-6;

#[test]
fn engine_g1_test_a_on_f2() {
    // Envelope 24 × 31 = 744 m², corners (3,6) (27,6) (27,37) (3,37). FAR 1.5 × 1200 = 1800.
    // Coverage 0.40 × 1200 = 480. Height 15 m.
    let (s, site) = (sheet("TEST-A"), f2(None));
    let e = core_rules::envelope(&s, &site).unwrap();
    close("G1 envelope", 744.0, e.area, TOL);
    assert_eq!(e.setbacks, vec![6.0, 3.0, 3.0, 3.0]);
    let mut xs: Vec<(f64, f64)> = e.outlines[0].iter().map(|v| (v[0], v[1])).collect();
    xs.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let want = [(3.0, 6.0), (3.0, 37.0), (27.0, 6.0), (27.0, 37.0)];
    for (got, w) in xs.iter().zip(want) {
        close("G1 corner x", w.0, got.0, TOL);
        close("G1 corner y", w.1, got.1, TOL);
    }
    let p = core_rules::permissible(&s, &site);
    close("G1 built-up", 1800.0, num(&p.base_floor_area.value), TOL);
    close("G1 coverage", 480.0, num(&p.coverage_area.value), TOL);
    close("G1 height", 15.0, num(&p.height.value), TOL);
}

#[test]
fn engine_g2_test_a_on_f5() {
    // Envelope 502.492649 m² (E3 of B0.2). Built-up 1.5 × 891 = 1336.5. Coverage 0.40 × 891
    // = 356.4.
    let (s, site) = (sheet("TEST-A"), f5());
    close(
        "G2 envelope",
        502.492649,
        core_rules::envelope(&s, &site).unwrap().area,
        TOL,
    );
    let p = core_rules::permissible(&s, &site);
    close("G2 built-up", 1336.5, num(&p.base_floor_area.value), TOL);
    close("G2 coverage", 356.4, num(&p.coverage_area.value), TOL);
}

#[test]
fn engine_g3_to_g5_test_b_road_and_plot_tables() {
    let s = sheet("TEST-B");
    // G3: road 12 m, second row: front 6 m, envelope 744 m²; plot 1200 m²: FAR 1.5.
    let site = f2(Some(12.0));
    close(
        "G3 front",
        6.0,
        num(&core_rules::resolve(&s, &site, "setback.front").value),
        TOL,
    );
    close(
        "G3 envelope",
        744.0,
        core_rules::envelope(&s, &site).unwrap().area,
        TOL,
    );
    close(
        "G3 FAR",
        1.5,
        num(&core_rules::resolve(&s, &site, "far.base").value),
        TOL,
    );
    // G4: road 18 m, third row on its boundary: front 9 m, envelope 24 × 28 = 672 m².
    let site = f2(Some(18.0));
    close(
        "G4 front",
        9.0,
        num(&core_rules::resolve(&s, &site, "setback.front").value),
        TOL,
    );
    close(
        "G4 envelope",
        672.0,
        core_rules::envelope(&s, &site).unwrap().area,
        TOL,
    );
    // G5: road 6 m, first row: front 3 m, envelope 24 × 34 = 816 m².
    let site = f2(Some(6.0));
    close(
        "G5 front",
        3.0,
        num(&core_rules::resolve(&s, &site, "setback.front").value),
        TOL,
    );
    close(
        "G5 envelope",
        816.0,
        core_rules::envelope(&s, &site).unwrap().area,
        TOL,
    );
}

#[test]
fn engine_g6_test_c_marks_only_what_used_coverage() {
    let (s, site) = (sheet("TEST-C"), f2(None));
    let p = core_rules::permissible(&s, &site);
    close("G6 coverage", 480.0, num(&p.coverage_area.value), TOL);
    assert!(
        p.coverage_area.trace.unverified,
        "coverage used the unverified value"
    );
    assert!(!p.base_floor_area.trace.unverified);
    assert!(!p.height.trace.unverified);
    assert!(!core_rules::envelope(&s, &site).unwrap().trace.unverified);
    let c = core_rules::check(&s, &site, &[]);
    assert!(
        c.coverage.trace.unverified,
        "the site check of coverage is unverified"
    );
    assert!(!c.height.trace.unverified);
}

#[test]
fn engine_g7_corner_plot_two_fronts() {
    // Edges 0 and 1 fronts: (30 − 3 − 6) × (40 − 6 − 3) = 21 × 31 = 651 m².
    let s = sheet("TEST-A");
    let mut site = f2(None);
    site.edges[1].role = Role::Front;
    close(
        "G7 envelope",
        651.0,
        core_rules::envelope(&s, &site).unwrap().area,
        TOL,
    );
}

#[test]
fn engine_telescopic_far_and_maximum_on_test_t() {
    // TEST-T base FAR: [35,150) 2.0, [150,300) 1.8, [300,∞) 1.75, telescopic.
    // 280 m²: 150 × 2.0 + 130 × 1.8 = 300 + 234 = 534 m² (UP bye-laws 2025 § 3.2.2 example).
    // 200 m²: 150 × 2.0 + 50 × 1.8 = 390 m²; maximum 200 × 2.5 = 500 m² (not telescopic).
    // 400 m²: 300 + 150 × 1.8 + 100 × 1.75 = 300 + 270 + 175 = 745 m².
    // 30 m²: below the first row's lower bound: no rule.
    let s = sheet("TEST-T");
    let base =
        |a: f64| core_rules::permissible(&s, &rect(a / 20.0, 20.0, Some(9.0))).base_floor_area;
    close("280", 534.0, num(&base(280.0).value), TOL);
    close("200", 390.0, num(&base(200.0).value), TOL);
    close("400", 745.0, num(&base(400.0).value), TOL);
    let small = base(30.0);
    assert!(small.value.is_none());
    assert_eq!(small.reason.unwrap().code, "core.rules.no_rule");
    let p = core_rules::permissible(&s, &rect(10.0, 20.0, Some(9.0)));
    close("200 max", 500.0, num(&p.max_floor_area.value), TOL);
    assert_eq!(
        p.coverage_area.value,
        Some(Amount::Word("after_setbacks".into()))
    );
}

#[test]
fn engine_area_class_and_height_word() {
    // TEST-T height: 12 m in built-up areas, 15 m in non-built-up; unknown class: fact needed.
    let s = sheet("TEST-T");
    let mut site = rect(10.0, 20.0, Some(9.0));
    let h = core_rules::resolve(&s, &site, "height.max");
    assert_eq!(h.reason.unwrap().code, "core.rules.fact_needed");
    site.area_class = Some(core_rules::AreaClass::BuiltUp);
    close(
        "built-up",
        12.0,
        num(&core_rules::resolve(&s, &site, "height.max").value),
        TOL,
    );
    site.area_class = Some(core_rules::AreaClass::NonBuiltUp);
    close(
        "non-built-up",
        15.0,
        num(&core_rules::resolve(&s, &site, "height.max").value),
        TOL,
    );
}

/// B0.27 R8, the notice's two figures by hand. The front of 30 m is two edges of 15 m that turn
/// by t = 4.5 degrees; a project of before B0.27 has the role front on the first of them only.
/// Front 6 m, sides and rear 3 m. The land left runs from x = 3 to 15 + 15 cos t - 3 and up to
/// y = 37. Before, the second edge took 3 m, which nowhere reaches above the line y = 6: a
/// rectangle. Now it takes 6 m, on the line y = (x - 15) tan t + 6 / cos t, which cuts a
/// triangle off that rectangle from where it crosses y = 6.
#[test]
fn b027_v4_the_area_before_and_now_by_hand() {
    let t = 4.5_f64.to_radians();
    let right = 15.0 + 15.0 * t.cos();
    let mut site = f2(Some(12.0));
    site.outline = vec![
        [0.0, 0.0, 0.0],
        [15.0, 0.0, 0.0],
        [right, 15.0 * t.sin(), 0.0],
        [right, 40.0, 0.0],
        [0.0, 40.0, 0.0],
    ];
    site.edges.insert(1, edge(Role::Side, None));
    let before = (right - 3.0 - 3.0) * (37.0 - 6.0);
    let crosses = 15.0 + (6.0 - 6.0 / t.cos()) / t.tan();
    let base = right - 3.0 - crosses;
    let now = before - base * base * t.tan() / 2.0;
    let s = sheet("TEST-B");
    close(
        "now",
        now,
        core_rules::envelope(&s, &site).unwrap().area,
        0.01,
    );
    close(
        "before",
        before,
        core_rules::area_by_edge(&s, &site).unwrap(),
        0.01,
    );
    // A plot without a bend has nothing to tell.
    assert_eq!(core_rules::area_by_edge(&s, &f2(Some(12.0))), None);
}
