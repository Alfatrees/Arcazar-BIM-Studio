//! B0.5 T17 and T18: the two small calls the plan window needs, so that the screen computes
//! no length and converts no angle (rule: all calculation lives in the core).
//!
//! - `measure`: the lengths between points clicked with the Measure tool, and their total.
//! - `angle`: an angle typed in degrees as the radians `object.transform` takes, and a stored
//!   rotation in radians as the degrees Properties shows.
//!
//! Expected values are worked out by hand beside each case.

use core_api_next::{angle, measure};
use serde_json::{Value, json};

fn ok(text: &str) -> Value {
    let v: Value = serde_json::from_str(text).unwrap();
    assert!(v.get("ok").is_some(), "expected ok, got {v}");
    v["ok"].clone()
}

fn code(text: &str) -> String {
    let v: Value = serde_json::from_str(text).unwrap();
    v["error"]["code"].as_str().unwrap_or("").to_string()
}

#[test]
fn measure_gives_each_length_and_the_total() {
    // (0,0) to (3,4): √(9 + 16) = 5. (3,4) to (3,10): 6. Total 11.
    let a = ok(&measure(
        &json!({"points": [[0.0, 0.0], [3.0, 4.0], [3.0, 10.0]]}).to_string(),
    ));
    let lengths: Vec<f64> = a["lengths"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_f64().unwrap())
        .collect();
    assert_eq!(lengths.len(), 2);
    assert!((lengths[0] - 5.0).abs() < 1e-12, "{}", lengths[0]);
    assert!((lengths[1] - 6.0).abs() < 1e-12, "{}", lengths[1]);
    let total = a["total"].as_f64().unwrap();
    assert!((total - 11.0).abs() < 1e-12, "{total}");
}

#[test]
fn measure_refuses_fewer_than_two_points_and_bad_numbers() {
    assert_eq!(
        code(&measure(&json!({"points": [[0.0, 0.0]]}).to_string())),
        "InvalidArgument"
    );
    assert_eq!(code(&measure("{\"points\": 3}")), "InvalidArgument");
    assert_eq!(
        code(&measure(
            &json!({"points": [[0.0, 0.0]], "x": 1}).to_string()
        )),
        "InvalidArgument"
    );
}

#[test]
fn angle_turns_degrees_into_radians_and_back() {
    // 30 × π / 180 = π / 6.
    let a = ok(&angle(&json!({"degrees": 30.0}).to_string()));
    let r = a["radians"].as_f64().unwrap();
    assert!((r - std::f64::consts::FRAC_PI_6).abs() < 1e-12, "{r}");
    assert_eq!(a["degrees"].as_f64().unwrap(), 30.0);
    // π / 2 × 180 / π = 90.
    let a = ok(&angle(
        &json!({"radians": std::f64::consts::FRAC_PI_2}).to_string(),
    ));
    let d = a["degrees"].as_f64().unwrap();
    assert!((d - 90.0).abs() < 1e-12, "{d}");
    assert_eq!(a["radians"].as_f64().unwrap(), std::f64::consts::FRAC_PI_2);
}

/// The Figures panel shows the footprint: the area the counted objects cover on the plot,
/// the same union whose share of the plot is the ground coverage (D-030 item 9). Table 8.4
/// step 4: on F2 (30 × 40 = 1200 m²), a box of 12 × 20 = 240 m² with 4 floors covers 240 m²,
/// coverage 240 / 1200 = 0.2, built-up 240 × 4 = 960 m², floor area ratio 960 / 1200 = 0.8.
#[test]
fn site_totals_give_the_footprint_with_the_coverage() {
    use core_api_next::Project;
    let mut p = Project::open(
        &json!({"project": "0193d000000070008000000000000001",
            "option": "0193d000000070008000000000000002"})
        .to_string(),
    )
    .unwrap();
    let apply = |p: &mut Project, c: Value| {
        ok(&p.apply(
            &json!({"command": c, "author": {"person": "0193d000000070008000000000000003"},
                "time": 0})
            .to_string(),
        ));
    };
    apply(
        &mut p,
        json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front"}, {"role": "side"}, {"role": "rear"}, {"role": "side"}]}}),
    );
    apply(
        &mut p,
        json!({"name": "sketch.add", "version": 1, "args": {
            "id": "0193b500000070008000000000000001", "parent": "site", "label": "Box",
            "shape": {"box": {"centre": [15.0, 20.0], "width": 12.0, "depth": 20.0,
                "rotation": std::f64::consts::FRAC_PI_6, "floors": 4, "floor_height": 3.0}}}}),
    );
    let t = ok(&p.query(&json!({"name": "site_totals"}).to_string()));
    // Tolerance 1e-6, as `docs/process/quality-gates.md` gives for areas against a formula.
    let near = |name: &str, expected: f64| {
        let v = t[name].as_f64().unwrap_or(f64::NAN);
        assert!(
            (v - expected).abs() <= 1e-6,
            "{name}: {v}, expected {expected}, tolerance 1e-6"
        );
    };
    near("footprint_area", 240.0);
    near("ground_coverage", 0.2);
    near("built_up_area", 960.0);
    near("far_achieved", 0.8);
    near("greatest_height", 12.0);
}

#[test]
fn angle_needs_exactly_one_finite_value() {
    assert_eq!(code(&angle("{}")), "InvalidArgument");
    assert_eq!(
        code(&angle(&json!({"degrees": 1.0, "radians": 1.0}).to_string())),
        "InvalidArgument"
    );
    assert_eq!(code(&angle("{\"degrees\": 1e400}")), "InvalidArgument");
}
