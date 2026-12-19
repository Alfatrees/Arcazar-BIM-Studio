//! B0.18 R26 (fault 5, D-130): Move plot. `translate_outline` moves every corner of an outline
//! by typed distances east and north, keeps its arcs, and leaves the model alone; the screen
//! stores the answer with `site.set_plot`. Expected values come from the formulas written
//! beside each test, never from the code under test.

use core_api_next::translate_outline;
use serde_json::{Value, json};

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

fn ok(text: &str) -> Value {
    let v = parse(text);
    assert!(v.get("ok").is_some(), "{v}");
    v["ok"].clone()
}

fn corners(v: &Value) -> Vec<[f64; 3]> {
    v["outline"]
        .as_array()
        .unwrap()
        .iter()
        .map(|c| {
            [
                c[0].as_f64().unwrap(),
                c[1].as_f64().unwrap(),
                c[2].as_f64().unwrap(),
            ]
        })
        .collect()
}

/// Each corner of `moved` is the corner of `old` plus (dx, dy) within 1 mm, and its bulge is
/// the old one unchanged.
fn assert_moved(old: &[[f64; 3]], moved: &[[f64; 3]], dx: f64, dy: f64) {
    assert_eq!(moved.len(), old.len(), "the number of corners");
    for (i, (o, m)) in old.iter().zip(moved).enumerate() {
        assert!(
            (m[0] - (o[0] + dx)).abs() <= 1e-3,
            "corner {i} x {}, expected {} ± 1 mm",
            m[0],
            o[0] + dx
        );
        assert!(
            (m[1] - (o[1] + dy)).abs() <= 1e-3,
            "corner {i} y {}, expected {} ± 1 mm",
            m[1],
            o[1] + dy
        );
        assert_eq!(m[2].to_bits(), o[2].to_bits(), "corner {i} bulge");
    }
}

fn refusal(request: &Value) -> (String, String) {
    let v = parse(&translate_outline(&request.to_string()));
    let e = &v["error"];
    assert!(e.is_object(), "expected a refusal, got {v}");
    (
        e["code"].as_str().unwrap().to_string(),
        e["message"].as_str().unwrap().to_string(),
    )
}

#[test]
fn r26_a_plot_moved_12_m_east_and_minus_5_m_north() {
    // A 30 by 40 m rectangle about the pin: area 30 × 40 = 1200 m².
    let old = [
        [-15.0, -20.0, 0.0],
        [15.0, -20.0, 0.0],
        [15.0, 20.0, 0.0],
        [-15.0, 20.0, 0.0],
    ];
    let a = ok(&translate_outline(
        &json!({"outline": old, "dx": 12.0, "dy": -5.0}).to_string(),
    ));
    assert_moved(&old, &corners(&a), 12.0, -5.0);
    let area = a["area"].as_f64().unwrap();
    assert!(
        (area - 1200.0).abs() <= 0.01,
        "area {area}, expected 30 × 40 = 1200 ± 0.01 m²"
    );
}

#[test]
fn r26_a_plot_with_an_arc_keeps_its_arc_and_area() {
    // A 20 by 10 m rectangle whose north edge is a half circle bulging outward (bulge 1,
    // radius 10 m): area 20 × 10 + π × 10² / 2 = 200 + 50π m².
    let old = [
        [0.0, 0.0, 0.0],
        [20.0, 0.0, 0.0],
        [20.0, 10.0, 1.0],
        [0.0, 10.0, 0.0],
    ];
    let (dx, dy) = (-3.5, 250.25);
    let a = ok(&translate_outline(
        &json!({"outline": old, "dx": dx, "dy": dy}).to_string(),
    ));
    assert_moved(&old, &corners(&a), dx, dy);
    let expected = 200.0 + 50.0 * std::f64::consts::PI;
    let area = a["area"].as_f64().unwrap();
    assert!(
        (area - expected).abs() <= 0.01,
        "area {area}, expected 200 + 50π = {expected} ± 0.01 m²"
    );
}

#[test]
fn r26_a_move_of_nothing_leaves_every_corner() {
    let old = [[0.0, 0.0, 0.0], [10.0, 0.0, 0.0], [0.0, 10.0, 0.0]];
    let a = ok(&translate_outline(
        &json!({"outline": old, "dx": 0.0, "dy": 0.0}).to_string(),
    ));
    assert_moved(&old, &corners(&a), 0.0, 0.0);
    // A right triangle with legs of 10 m: 10 × 10 / 2 = 50 m².
    assert!((a["area"].as_f64().unwrap() - 50.0).abs() <= 0.01);
}

#[test]
fn r26_bad_input_is_refused_in_plain_words() {
    let square = [
        [0.0, 0.0, 0.0],
        [10.0, 0.0, 0.0],
        [10.0, 10.0, 0.0],
        [0.0, 10.0, 0.0],
    ];

    // No corners.
    let (code, message) = refusal(&json!({"outline": [], "dx": 1.0, "dy": 1.0}));
    assert_eq!(code, "InvalidArgument");
    assert_eq!(message, "There is no plot outline to move.");

    // A distance that is not a finite number: 1e400 is beyond what a 64-bit number holds.
    let text = format!(r#"{{"outline": {}, "dx": 1e400, "dy": 0}}"#, json!(square));
    let v = parse(&translate_outline(&text));
    assert_eq!(v["error"]["code"], "InvalidArgument", "{v}");

    // A distance missing.
    let (code, _) = refusal(&json!({"outline": square, "dx": 1.0}));
    assert_eq!(code, "InvalidArgument");

    // A move that takes the plot past the coordinate limit (100 km from the pin).
    let (code, message) = refusal(&json!({"outline": square, "dx": 2.0e5, "dy": 0.0}));
    assert_eq!(code, "InvalidArgument");
    // The limit is 100,000 m = 100 km from the pin; a corner at x = 200,010 m is beyond it.
    assert_eq!(
        message,
        "The move would take the plot more than 100 km from the site pin."
    );
    // To the south: the corner at y = 0 goes to y = -100,000.5 m, 0.5 m beyond the limit.
    let (code, message) = refusal(&json!({"outline": square, "dx": 0.0, "dy": -100_000.5}));
    assert_eq!(code, "InvalidArgument");
    assert_eq!(
        message,
        "The move would take the plot more than 100 km from the site pin."
    );

    // An outline that is not a valid plot: its sides cross.
    let crossed = [
        [0.0, 0.0, 0.0],
        [10.0, 10.0, 0.0],
        [10.0, 0.0, 0.0],
        [0.0, 10.0, 0.0],
    ];
    let (code, _) = refusal(&json!({"outline": crossed, "dx": 1.0, "dy": 1.0}));
    assert_eq!(code, "InvalidGeometry");
}
