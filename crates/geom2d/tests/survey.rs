//! B0.5 checks V4 (R4, R5) and V5 (R6): plot traverses.
//!
//! V4: the five-sided plot F5 of B0.2, typed as in table 8.1 of the B0.5 specification, by
//! sides and interior angles and by bearings and distances. Expected (table 8.1): vertices
//! (0,0) (30,0) (36,18) (15,32) (0,24) within 1 mm, area 891 m² within 0.01 m², perimeter
//! 115.2125 m, misclosure under 1 mm.
//!
//! V5: the rectangle F2 (30 by 40 m) typed with its last side 39.90 m (table 8.2).
//! Expected: misclosure 0.100 m; the straight-edge closure has area 1200 m² because the
//! added edge lies along the last side; the compass-rule vertices are those derived
//! independently by `tests/web/derive_misclosure.py` into `tests/core/misclosure.json`.

use geom2d::survey::{Closing, Traverse, from_bearings, from_sides_and_angles};
use geom2d::{ErrorCode, Outline, Point2, Region, Shape, area, perimeter};
use serde_json::Value;

/// 1 mm: table 8.1's tolerance for vertices and the misclosure.
const MM: f64 = 1e-3;
/// Areas against a hand calculation (quality gates).
const HAND_AREA: f64 = 0.01;

const F5: [(f64, f64); 5] = [
    (0.0, 0.0),
    (30.0, 0.0),
    (36.0, 18.0),
    (15.0, 32.0),
    (0.0, 24.0),
];
/// Table 8.1, as printed.
const SIDES: [f64; 5] = [30.0, 18.9737, 25.2389, 17.0, 24.0];
const ANGLES: [f64; 5] = [108.4349, 105.2551, 118.2374, 118.0725, 90.0];
const BEARINGS: [f64; 5] = [90.0, 18.4349, 303.6901, 241.9275, 180.0];

fn read(path: &str) -> Value {
    let full = format!("{}/../../{path}", env!("CARGO_MANIFEST_DIR"));
    serde_json::from_str(&std::fs::read_to_string(full).unwrap()).unwrap()
}

fn rad(d: &[f64]) -> Vec<f64> {
    d.iter().map(|a| a.to_radians()).collect()
}

fn shape(o: &Outline) -> Shape {
    Shape::from_region(Region::new(o.clone(), vec![])).unwrap()
}

fn assert_vertices(o: &Outline, expected: &[(f64, f64)], tol: f64, what: &str) {
    assert_eq!(o.len(), expected.len(), "{what}: {o:?}");
    for (i, (v, e)) in o.vertices().iter().zip(expected).enumerate() {
        let d = (v.x - e.0).hypot(v.y - e.1);
        assert!(
            d <= tol,
            "{what}: vertex {i} expected {e:?}, got ({}, {}), {d} m off, tolerance {tol} m",
            v.x,
            v.y
        );
        assert_eq!(v.bulge, 0.0);
    }
}

fn check_f5(t: &Traverse, what: &str) {
    let m = t.misclosure();
    println!("V4 {what}: misclosure {} m", m.length);
    assert!(
        m.length < MM,
        "{what}: misclosure {} m, limit 1 mm",
        m.length
    );
    assert!((m.dx.hypot(m.dy) - m.length).abs() < 1e-12);
    for closing in [Closing::None, Closing::Compass] {
        let o = t.close(closing);
        assert_vertices(&o, &F5, MM, what);
        let s = shape(&o);
        let (a, p) = (area(&s), perimeter(&s));
        println!("V4 {what} {closing:?}: area {a} m², perimeter {p} m");
        assert!(
            (a - 891.0).abs() <= HAND_AREA,
            "{what}: area {a}, expected 891 ± 0.01"
        );
        // Table 8.1 prints 115.2125 m. The typed sides are rounded to 0.1 mm and sum to
        // 115.2126 m, and each vertex may lie up to 1 mm off, so the perimeter is checked
        // within 1 mm.
        assert!(
            (p - 115.2125).abs() <= MM,
            "{what}: perimeter {p}, expected 115.2125 ± 0.001"
        );
    }
}

#[test]
fn survey_f5_by_sides_and_angles() {
    let t = from_sides_and_angles(
        Point2::new(0.0, 0.0),
        90f64.to_radians(),
        &SIDES,
        &rad(&ANGLES),
    )
    .unwrap();
    check_f5(&t, "sides and angles");
    // By hand: 108.4349 + 105.2551 + 118.2374 + 118.0725 + 90 = 539.9999°, against
    // (5 − 2) × 180 = 540°: an angular misclosure of −0.0001°, from the printed rounding.
    let am = t.angular_misclosure().unwrap();
    assert!(
        (am - (-1e-4f64).to_radians()).abs() < 1e-12,
        "angular misclosure {am} rad"
    );
}

#[test]
fn survey_f5_by_bearings_and_distances() {
    let t = from_bearings(Point2::new(0.0, 0.0), &rad(&BEARINGS), &SIDES).unwrap();
    check_f5(&t, "bearings");
    assert_eq!(t.angular_misclosure(), None);
}

#[test]
fn survey_f5_exact_values_close_exactly() {
    // The unrounded sides and angles of F5 from B0.2's fixtures (derived there by formula):
    // the traverse closes within the length tolerance and gives the exact area and perimeter.
    let f = read("tests/geometry/fixtures.json");
    let nums = |k: &str| -> Vec<f64> {
        f[k].as_array()
            .unwrap()
            .iter()
            .map(|v| v.as_f64().unwrap())
            .collect()
    };
    let t = from_sides_and_angles(
        Point2::new(0.0, 0.0),
        90f64.to_radians(),
        &nums("f5_sides"),
        &rad(&nums("f5_angles_from_vertex_1")),
    )
    .unwrap();
    assert!(t.misclosure().length < geom2d::tolerance::LENGTH);
    let o = t.close(Closing::None);
    assert_vertices(&o, &F5, geom2d::tolerance::LENGTH, "exact F5");
    let s = shape(&o);
    assert!((area(&s) - 891.0).abs() < 1e-6, "{}", area(&s));
    let p = 30.0 + 18.0f64.hypot(6.0) + 21.0f64.hypot(14.0) + 15.0f64.hypot(8.0) + 24.0;
    assert!((perimeter(&s) - p).abs() < 1e-6, "{} vs {p}", perimeter(&s));
}

/// F2 typed with its last side 39.90 m: due east 30, north 40, west 30, south 39.90.
fn f2_short() -> (Traverse, Traverse) {
    let start = Point2::new(0.0, 0.0);
    let sides = [30.0, 40.0, 30.0, 39.9];
    let by_angles =
        from_sides_and_angles(start, 90f64.to_radians(), &sides, &rad(&[90.0; 4])).unwrap();
    let by_bearings = from_bearings(start, &rad(&[90.0, 0.0, 270.0, 180.0]), &sides).unwrap();
    (by_angles, by_bearings)
}

fn pairs(v: &Value) -> Vec<(f64, f64)> {
    v.as_array()
        .unwrap()
        .iter()
        .map(|p| (p[0].as_f64().unwrap(), p[1].as_f64().unwrap()))
        .collect()
}

#[test]
fn survey_f2_misclosure_and_both_closures() {
    let expected = read("tests/core/misclosure.json");
    let mis = expected["misclosure"].as_f64().unwrap();
    for (t, what) in [
        (f2_short().0, "sides and angles"),
        (f2_short().1, "bearings"),
    ] {
        let m = t.misclosure();
        println!(
            "V5 {what}: misclosure ({}, {}) = {} m",
            m.dx, m.dy, m.length
        );
        assert!(
            (m.length - 0.100).abs() < MM / 10.0,
            "{what}: {} m, expected 0.100",
            m.length
        );
        assert!((m.length - mis).abs() < 1e-9);

        let straight = t.close(Closing::StraightEdge);
        assert_vertices(&straight, &pairs(&expected["straight_edge"]), 1e-6, what);
        let a = area(&shape(&straight));
        println!("V5 {what}: straight edge area {a} m²");
        assert!(
            (a - 1200.0).abs() < 1e-6,
            "{what}: {a}, expected 1200 ± 1e-6"
        );

        // Table 8.2 asks for 1 mm; the independent derivation agrees to the length tolerance.
        let compass = t.close(Closing::Compass);
        assert_vertices(&compass, &pairs(&expected["compass"]), 1e-6, what);
        println!("V5 {what}: compass {:?}", compass.vertices());
    }
}

#[test]
fn survey_from_points_recomputes_the_same() {
    let (t, _) = f2_short();
    let again = Traverse::from_points(t.points().to_vec()).unwrap();
    assert_eq!(again.misclosure(), t.misclosure());
    assert_eq!(again.close(Closing::Compass), t.close(Closing::Compass));
    assert_eq!(t.points().len(), 5);
}

#[test]
fn survey_closed_traverse_needs_no_extra_vertex() {
    // A traverse that closes within the length tolerance: the straight edge adds nothing.
    let t = from_bearings(
        Point2::new(0.0, 0.0),
        &rad(&[90.0, 0.0, 270.0, 180.0]),
        &[30.0, 40.0, 30.0, 40.0],
    )
    .unwrap();
    // sin and cos of whole quarter turns leave a few 1e-15 m.
    assert!(t.misclosure().length < geom2d::tolerance::LENGTH);
    let o = t.close(Closing::StraightEdge);
    let f2 = [(0.0, 0.0), (30.0, 0.0), (30.0, 40.0), (0.0, 40.0)];
    assert_vertices(&o, &f2, geom2d::tolerance::LENGTH, "closed, straight edge");
    assert_vertices(
        &t.close(Closing::Compass),
        &f2,
        geom2d::tolerance::LENGTH,
        "closed, compass",
    );
}

#[test]
fn survey_refuses_bad_input() {
    let o = Point2::new(0.0, 0.0);
    let code = |r: Result<Traverse, geom2d::GeomError>| r.unwrap_err().code;
    assert_eq!(
        code(from_bearings(o, &[0.0, 1.0], &[1.0, 1.0])),
        ErrorCode::Unsupported
    );
    assert_eq!(
        code(from_bearings(o, &[0.0, 1.0, 2.0], &[1.0, 1.0])),
        ErrorCode::Unsupported
    );
    assert_eq!(
        code(from_bearings(o, &[0.0, 1.0, f64::NAN], &[1.0, 1.0, 1.0])),
        ErrorCode::NotFinite
    );
    assert_eq!(
        code(from_bearings(o, &[0.0, 1.0, 2.0], &[1.0, 0.0, 1.0])),
        ErrorCode::ZeroLengthEdge
    );
    assert_eq!(
        code(from_bearings(o, &[0.0, 1.0, 2.0], &[1.0, -1.0, 1.0])),
        ErrorCode::ZeroLengthEdge
    );
    assert_eq!(
        code(from_sides_and_angles(o, 0.0, &[1.0, 1.0, 1.0], &[1.0, 1.0])),
        ErrorCode::Unsupported
    );
    assert_eq!(
        code(from_sides_and_angles(
            o,
            0.0,
            &[1.0, 1.0, 1.0],
            &[1.0, 0.0, 1.0]
        )),
        ErrorCode::Unsupported
    );
    assert_eq!(
        code(from_sides_and_angles(
            o,
            f64::INFINITY,
            &[1.0, 1.0, 1.0],
            &[1.0, 1.0, 1.0]
        )),
        ErrorCode::NotFinite
    );
    assert_eq!(
        code(Traverse::from_points(vec![o, o, o])),
        ErrorCode::TooFewVertices
    );
}
