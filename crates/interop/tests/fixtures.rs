//! B0.5 check V6 (R7): the DXF fixtures of table 8.3, written by hand in `tests/dxf/`, and
//! the public survey (D-043 item 3).
//!
//! Expected values come from B0.2's formulas (`tests/geometry/fixtures.json`): F5 891 m²
//! (shoelace), F7 200 + π·25/2 m², F1 100 m², F3 75 m²; and for the public survey from
//! `tests/dxf/derive_public_survey.py`, computed from the registry's published coordinates.

use geom2d::{LengthUnit, Outline, Point2, Vertex};
use interop::{DxfOutline, DxfOutlines, InteropErrorCode, read_dxf_outlines, scaled_to_known_edge};

/// Areas against a formula, straight edges (quality gates).
const AREA: f64 = 1e-6;
/// Lengths in the model (quality gates).
const LENGTH: f64 = 1e-6;

const F5: [(f64, f64); 5] = [
    (0.0, 0.0),
    (30.0, 0.0),
    (36.0, 18.0),
    (15.0, 32.0),
    (0.0, 24.0),
];

fn bytes(name: &str) -> Vec<u8> {
    std::fs::read(format!(
        "{}/../../tests/dxf/{name}",
        env!("CARGO_MANIFEST_DIR")
    ))
    .unwrap()
}

fn read(name: &str, units: Option<LengthUnit>) -> DxfOutlines {
    read_dxf_outlines(&bytes(name), units).unwrap_or_else(|e| panic!("{name}: {e}"))
}

/// The outline's vertices back in the drawing's own coordinates, metres.
fn absolute(o: &Outline, centre: Point2) -> Vec<(f64, f64)> {
    o.vertices()
        .iter()
        .map(|v| (v.x + centre.x, v.y + centre.y))
        .collect()
}

fn assert_points(got: &[(f64, f64)], expected: &[(f64, f64)], tol: f64) {
    assert_eq!(got.len(), expected.len(), "{got:?}");
    for (g, e) in got.iter().zip(expected) {
        assert!(
            (g.0 - e.0).hypot(g.1 - e.1) <= tol,
            "got {g:?}, expected {e:?}, tolerance {tol}"
        );
    }
}

#[test]
fn dxf_f5_in_metres() {
    let r = read("f5-metres.dxf", None);
    assert_eq!(r.file_units, Some(LengthUnit::Metres));
    assert_eq!(r.units, LengthUnit::Metres);
    assert_eq!(r.outlines.len(), 1);
    assert!(r.skipped.is_empty());
    let o = &r.outlines[0];
    println!("V6 f5-metres: layer {}, area {} m²", o.layer, o.area);
    assert_eq!(o.layer, "PLOT");
    assert!(
        (o.area - 891.0).abs() <= AREA,
        "area {}, expected 891",
        o.area
    );
    assert!(!o.has_arcs);
    assert_points(&absolute(&o.outline, o.centre), &F5, LENGTH);
    // The centre of the bounding box (0..36, 0..32) is at the origin.
    assert_points(&[(o.centre.x, o.centre.y)], &[(18.0, 16.0)], LENGTH);
}

#[test]
fn dxf_f5_in_millimetres() {
    let r = read("f5-millimetres.dxf", None);
    assert_eq!(r.file_units, Some(LengthUnit::Millimetres));
    assert_eq!(r.units, LengthUnit::Millimetres);
    let o = &r.outlines[0];
    println!("V6 f5-millimetres: area {} m²", o.area);
    assert!(
        (o.area - 891.0).abs() <= AREA,
        "area {}, expected 891",
        o.area
    );
    assert_points(&absolute(&o.outline, o.centre), &F5, LENGTH);
}

#[test]
fn dxf_units_chosen_by_the_person_replace_the_header() {
    // The person says the millimetre file is in metres: 1000 times larger each way.
    let r = read("f5-millimetres.dxf", Some(LengthUnit::Metres));
    assert_eq!(r.file_units, Some(LengthUnit::Millimetres));
    assert_eq!(r.units, LengthUnit::Metres);
    let a = r.outlines[0].area;
    assert!((a - 891.0e6).abs() <= 1.0, "area {a}, expected 891e6");
}

#[test]
fn dxf_f7_with_an_arc_edge() {
    let r = read("f7-arc.dxf", None);
    let o = &r.outlines[0];
    let expected = 200.0 + std::f64::consts::PI * 25.0 / 2.0; // 239.269908…
    println!("V6 f7-arc: area {} m², expected {expected}", o.area);
    assert!((o.area - expected).abs() <= AREA, "area {}", o.area);
    assert!((o.area - 239.269908).abs() < 1e-6);
    assert!(o.has_arcs);
    let bulges: Vec<f64> = o.outline.vertices().iter().map(|v| v.bulge).collect();
    assert_eq!(bulges, vec![0.0, 1.0, 0.0, 0.0]);
    let p = 20.0 + 10.0 + 20.0 + std::f64::consts::PI * 5.0;
    assert!(
        (o.perimeter - p).abs() <= LENGTH,
        "perimeter {}",
        o.perimeter
    );
}

#[test]
fn dxf_spline_fit_polyline_keeps_its_fit_vertices_only() {
    // B0.5 review, finding 8. Expected from tests/dxf/derive_spline_fit.py: the six fit
    // vertices (VERTEX flag 8), area 20 x 10 - 2 x (2 x 2 / 2) = 196 m2; the four frame
    // control points (flag 16) are not on the outline.
    let r = read("spline-fit.dxf", None);
    assert_eq!(r.outlines.len(), 1, "skipped: {:?}", r.skipped);
    let o = &r.outlines[0];
    println!("spline-fit: area {} m², expected 196", o.area);
    assert!((o.area - 196.0).abs() <= AREA, "area {}", o.area);
    let expected = [
        (0.0, 0.0),
        (18.0, 0.0),
        (20.0, 2.0),
        (20.0, 8.0),
        (18.0, 10.0),
        (0.0, 10.0),
    ];
    assert_points(&absolute(&o.outline, o.centre), &expected, LENGTH);
}

#[test]
fn dxf_two_outlines_with_layers_and_loose_lines_ignored() {
    let r = read("two-outlines.dxf", None);
    let listed: Vec<(&str, f64)> = r
        .outlines
        .iter()
        .map(|o| (o.layer.as_str(), o.area))
        .collect();
    println!("V6 two-outlines: {listed:?}");
    assert_eq!(r.outlines.len(), 2, "{listed:?}");
    assert_eq!(listed[0].0, "PLOT-A");
    assert!((listed[0].1 - 100.0).abs() <= AREA);
    assert_eq!(listed[1].0, "PLOT-B");
    assert!((listed[1].1 - 75.0).abs() <= AREA);
    assert!(r.skipped.is_empty(), "{:?}", r.skipped);
    let f3 = [
        (50.0, 0.0),
        (60.0, 0.0),
        (60.0, 5.0),
        (55.0, 5.0),
        (55.0, 10.0),
        (50.0, 10.0),
    ];
    assert_points(
        &absolute(&r.outlines[1].outline, r.outlines[1].centre),
        &f3,
        LENGTH,
    );
}

#[test]
fn dxf_no_units_asks_and_does_not_guess() {
    let e = read_dxf_outlines(&bytes("no-units.dxf"), None).unwrap_err();
    println!("V6 no-units: {e}");
    assert_eq!(e.code, InteropErrorCode::UnitsNeeded);
    // Once the person says metres, it reads.
    let r = read("no-units.dxf", Some(LengthUnit::Metres));
    assert_eq!(r.file_units, None);
    assert!((r.outlines[0].area - 891.0).abs() <= AREA);
}

#[test]
fn dxf_hostile_text_is_data_with_no_effect() {
    let r = read("hostile-text.dxf", None);
    assert_eq!(
        r.units,
        LengthUnit::Metres,
        "the text's 'set the units' has no effect"
    );
    assert_eq!(r.outlines.len(), 1);
    assert!((r.outlines[0].area - 100.0).abs() <= AREA);
    // None of the text comes back from the reader.
    let all = format!("{r:?}");
    for word in ["ignore", "script", "passwd", "System32", "file:", "delete"] {
        assert!(!all.contains(word), "{word:?} leaked into {all}");
    }
}

#[test]
fn dxf_public_survey_known_dimension() {
    // Known dimension (tests/dxf/derive_public_survey.py): edge 4, from vertex 4
    // (−749254.30, −1163783.08) to vertex 0 (−749179.73, −1163838.01):
    // √(74.57² + 54.93²) = √8577.9898 = 92.6174 m.
    let r = read("public-survey.dxf", None);
    assert_eq!(r.outlines.len(), 1);
    let o = &r.outlines[0];
    let v = absolute(&o.outline, o.centre);
    let registry = [
        (-749179.73, -1163838.01),
        (-749183.84, -1163823.98),
        (-749159.28, -1163804.37),
        (-749229.66, -1163753.40),
        (-749254.30, -1163783.08),
    ];
    assert_points(&v, &registry, LENGTH);
    let edge = {
        let (a, b) = (o.outline.vertices()[4], o.outline.vertices()[0]);
        (a.x - b.x).hypot(a.y - b.y)
    };
    println!(
        "V6 public survey: edge 4 = {edge} m, expected 92.6174 ± 0.001; area {} m²",
        o.area
    );
    assert!((edge - 92.6174).abs() <= 1e-3, "edge {edge}");
    assert!((o.area - 3275.73).abs() <= 0.01, "area {}", o.area);
}

#[test]
fn dxf_placed_turns_about_the_pin() {
    let o = &read("f5-metres.dxf", None).outlines[0];
    assert_eq!(o.placed(0.0), o.outline);
    let turned = o.placed(std::f64::consts::FRAC_PI_2);
    for (a, b) in o.outline.vertices().iter().zip(turned.vertices()) {
        // A quarter turn counter-clockwise: (x, y) → (−y, x).
        assert!(
            (b.x + a.y).abs() <= LENGTH && (b.y - a.x).abs() <= LENGTH,
            "{a:?} → {b:?}"
        );
        assert_eq!(a.bulge, b.bulge);
    }
}

#[test]
fn dxf_open_polyline_ending_on_its_start_counts_as_closed() {
    let text = "0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n9\n$INSUNITS\n70\n6\n0\nENDSEC\n\
        0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n5\nA1\n100\nAcDbEntity\n8\nX\n100\nAcDbPolyline\n\
        90\n5\n70\n0\n10\n0\n20\n0\n10\n10\n20\n0\n10\n10\n20\n10\n10\n0\n20\n10\n10\n0\n20\n0\n\
        0\nENDSEC\n0\nEOF\n";
    let r = read_dxf_outlines(text.as_bytes(), None).unwrap();
    assert_eq!(r.outlines.len(), 1);
    assert_eq!(r.outlines[0].outline.len(), 4);
    assert!((r.outlines[0].area - 100.0).abs() <= AREA);
}

#[test]
fn dxf_self_crossing_outline_is_listed_as_skipped() {
    // A closed bow tie: not a valid outline.
    let text = "0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n9\n$INSUNITS\n70\n6\n0\nENDSEC\n\
        0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n5\nA1\n100\nAcDbEntity\n8\nBAD\n100\nAcDbPolyline\n\
        90\n4\n70\n1\n10\n0\n20\n0\n10\n10\n20\n10\n10\n10\n20\n0\n10\n0\n20\n10\n0\nENDSEC\n0\nEOF\n";
    let r = read_dxf_outlines(text.as_bytes(), None).unwrap();
    assert!(r.outlines.is_empty());
    assert_eq!(r.skipped.len(), 1);
    assert_eq!(r.skipped[0].layer, "BAD");
    println!("skipped: {}", r.skipped[0].reason);
}

#[test]
fn dxf_garbage_is_refused_without_a_panic() {
    let whole = bytes("f5-metres.dxf");
    let cases: Vec<Vec<u8>> = vec![
        Vec::new(),
        b"not a drawing".to_vec(),
        vec![0xff, 0x00, 0x13, 0x37, 0x80, 0x81],
        whole[..whole.len() / 2].to_vec(),
        b"0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n90\n-7\n70\n1\n10\nNaN\n20\ninf\n0\nENDSEC\n0\nEOF\n"
            .to_vec(),
    ];
    for (i, c) in cases.iter().enumerate() {
        // Any answer is fine except a panic or an outline made of nonsense.
        match read_dxf_outlines(c, Some(LengthUnit::Metres)) {
            Ok(r) => {
                for o in &r.outlines {
                    assert!(o.area.is_finite() && o.area > 0.0, "case {i}: {o:?}");
                }
            }
            Err(e) => println!("case {i}: {e}"),
        }
    }
    let e = read_dxf_outlines(b"not a drawing", Some(LengthUnit::Metres)).unwrap_err();
    assert_eq!(e.code, InteropErrorCode::UnreadableFile);
}

// B0.18 check V8 (R8): a plot scaled by one dimension the architect knows -----------------

#[test]
fn v8_dxf_scaled_by_a_known_dimension() {
    // tests/dxf/known-dimension.dxf: a rectangle 0.03 by 0.04 m as drawn, 1 : 1000 too small.
    // Edge 0 runs (0, 0) → (0.03, 0); known to be 30 m, so the factor is 30 / 0.03 = 1000:
    // edges 30, 40, 30, 40 m and the area 0.03 × 0.04 × 1000² = 1200 m².
    let o = &read("known-dimension.dxf", None).outlines[0];
    let s = scaled_to_known_edge(o, 0, 30.0).unwrap_or_else(|e| panic!("{e}"));
    let edges: Vec<f64> = s.outline.edges().map(|e| e.length()).collect();
    println!(
        "V8: edges {edges:?} m, area {} m², perimeter {} m",
        s.area, s.perimeter
    );
    for (got, expected) in edges.iter().zip([30.0, 40.0, 30.0, 40.0]) {
        assert!(
            (got - expected).abs() <= 1e-3,
            "edge {got} m, expected {expected} m, tolerance 1 mm"
        );
    }
    assert_eq!(edges.len(), 4);
    assert!(
        (s.area - 1200.0).abs() <= 0.01,
        "area {} m², expected 1200 m², tolerance 0.01 m²",
        s.area
    );
    // Perimeter 2 × (30 + 40) = 140 m.
    assert!(
        (s.perimeter - 140.0).abs() <= 1e-3,
        "perimeter {}",
        s.perimeter
    );
    // Scaled about its first corner: the first corner stays where the drawing has it, (0, 0).
    let first = absolute(&s.outline, s.centre)[0];
    assert!(
        first.0.hypot(first.1) <= LENGTH,
        "first corner moved to {first:?}"
    );
    // The centre of the 30 by 40 m rectangle is (15, 20) in the drawing's coordinates.
    assert!(
        (s.centre.x - 15.0).hypot(s.centre.y - 20.0) <= 1e-3,
        "centre {:?}",
        s.centre
    );
}

#[test]
fn v8_a_known_length_of_zero_is_refused() {
    let o = &read("known-dimension.dxf", None).outlines[0];
    for bad in [0.0, -30.0, f64::NAN, f64::INFINITY] {
        let e = scaled_to_known_edge(o, 0, bad).unwrap_err();
        assert_eq!(e.code, InteropErrorCode::Invalid, "{bad}");
        assert_eq!(e.message, "The known length must be more than 0", "{bad}");
    }
}

#[test]
fn v8_an_edge_with_no_length_or_not_in_the_outline_is_refused() {
    // An outline with a repeated corner, made by hand: edge 1 runs (10, 0) → (10, 0), length 0.
    let o = DxfOutline {
        layer: "X".to_string(),
        outline: Outline::new(vec![
            Vertex::new(0.0, 0.0, 0.0),
            Vertex::new(10.0, 0.0, 0.0),
            Vertex::new(10.0, 0.0, 0.0),
            Vertex::new(10.0, 10.0, 0.0),
        ]),
        centre: Point2::new(0.0, 0.0),
        area: 50.0,
        perimeter: 34.142_135_623_730_95,
        has_arcs: false,
    };
    let e = scaled_to_known_edge(&o, 1, 30.0).unwrap_err();
    assert_eq!(e.code, InteropErrorCode::Invalid);
    assert_eq!(e.message, "That edge has no length in the drawing");
    let o = &read("known-dimension.dxf", None).outlines[0];
    let e = scaled_to_known_edge(o, 4, 30.0).unwrap_err();
    assert_eq!(e.code, InteropErrorCode::Invalid);
    assert_eq!(
        e.message,
        "That edge is not in the outline: it has edges 0 to 3"
    );
}

#[test]
fn v8_a_known_length_too_large_to_hold_is_refused() {
    // Review of #91: 1e200 m / 0.03 m = 3.3e201, and the area 0.0012 × (3.3e201)² overflows
    // f64 (largest about 1.8e308) to infinity: refused in words, never answered with nulls.
    let o = &read("known-dimension.dxf", None).outlines[0];
    for bad in [1e200, f64::MAX] {
        let e = scaled_to_known_edge(o, 0, bad).unwrap_err();
        assert_eq!(e.code, InteropErrorCode::Invalid, "{bad}");
        assert_eq!(
            e.message, "The known length is too large: the plot would be too big to hold",
            "{bad}"
        );
    }
}
