//! V3: every row of table 8.3. Areas within 1e-6 m², vertices within 1e-6 m of the
//! derivation script's full-precision output (each edge moved inward along its normal,
//! neighbours intersected).

mod common;

use common::{close, close_point, fixtures, id, num, rows, shape};
use geom2d::tolerance::{AREA, LENGTH};
use geom2d::{ErrorCode, Join, Point2};

#[test]
fn offset_per_edge_every_row_of_table_8_3() {
    let f = fixtures();
    for row in rows(&f, "per_edge") {
        let s = shape(&f, row["shape"].as_str().unwrap());
        let region = &s.regions()[0];
        let distances: Vec<f64> = row["distances"]
            .as_array()
            .unwrap()
            .iter()
            .map(|d| d.as_f64().unwrap())
            .collect();
        let result = geom2d::offset_per_edge(region, &distances, Join::Mitre);
        if let Some(code) = row["error"].as_str() {
            let err = result.expect_err(id(row));
            assert_eq!(format!("{:?}", err.code), code, "{}", id(row));
            continue;
        }
        let out = result.unwrap_or_else(|e| panic!("{}: {e}", id(row)));
        close(
            &format!("{} area", id(row)),
            num(row, "area"),
            geom2d::area(&out),
            AREA,
        );
        assert_eq!(out.regions().len(), 1, "{}", id(row));
        let got = out.regions()[0].outer().vertices();
        let want = row["vertices"].as_array().unwrap();
        assert_eq!(
            got.len(),
            want.len(),
            "{}: vertex count, got {got:?}",
            id(row)
        );
        for (k, (g, w)) in got.iter().zip(want).enumerate() {
            let w = Point2::new(w[0].as_f64().unwrap(), w[1].as_f64().unwrap());
            close_point(&format!("{} vertex {k}", id(row)), w, g.point(), LENGTH);
        }
    }
}

#[test]
fn offset_per_edge_round_join_equals_mitre_on_a_rectangle() {
    // On a rectangle every corner is a right angle, so no point within the front setback of
    // a corner lies beyond the side setback: the round and mitre results are the same, 744 m².
    let f = fixtures();
    let s = shape(&f, "F2");
    let out = geom2d::offset_per_edge(&s.regions()[0], &[6.0, 3.0, 3.0, 3.0], Join::Round).unwrap();
    close("E1 round area", 744.0, geom2d::area(&out), AREA);
}

#[test]
fn offset_per_edge_concave_plot_and_vanishing_edge() {
    // F3, the L-shape, with every setback 1 m and mitre: the same as the uniform offset O4,
    // 8 × 3 + 3 × 5 = 39 m².
    let f = fixtures();
    let s = shape(&f, "F3");
    let out = geom2d::offset_per_edge(&s.regions()[0], &[1.0; 6], Join::Mitre).unwrap();
    close("F3 at 1 m", 39.0, geom2d::area(&out), AREA);
    // F3 with the two short inner edges (5 m each) at 0 and the others at 1 m: the notch edges
    // stay, so the result is the L less a 1 m strip on its four outer sides:
    // (0..10 × 0..10 less 5..10 × 5..10) ∩ (1..9 × 1..9) = 8 × 8 − 4 × 4 = 48 m².
    let out = geom2d::offset_per_edge(
        &s.regions()[0],
        &[1.0, 1.0, 0.0, 0.0, 1.0, 1.0],
        Join::Mitre,
    )
    .unwrap();
    close("F3 notch kept", 48.0, geom2d::area(&out), AREA);
}

#[test]
fn offset_per_edge_holes_stay_where_they_still_lie_inside() {
    // F4 with every setback 1 m: 8 × 8 less the 2 × 2 hole, which is not offset: 60 m².
    let f = fixtures();
    let s = shape(&f, "F4");
    let out = geom2d::offset_per_edge(&s.regions()[0], &[1.0; 4], Join::Mitre).unwrap();
    close("F4 at 1 m", 60.0, geom2d::area(&out), AREA);
    assert_eq!(out.regions()[0].holes().len(), 1);
}

#[test]
fn offset_per_edge_arc_edges_are_flattened_within_the_boolean_tolerance() {
    // F7 with every setback 1 m: as O10, 19 × 8 + π × 16 / 2, with the arc flattened at
    // 1e-4 m sagitta. The flattened area lies below the exact one by less than the arc
    // length × sagitta = 4π × 1e-4.
    let f = fixtures();
    let s = shape(&f, "F7");
    let out = geom2d::offset_per_edge(&s.regions()[0], &[1.0; 4], Join::Mitre).unwrap();
    let exact = 19.0 * 8.0 + std::f64::consts::PI * 16.0 / 2.0;
    let a = geom2d::area(&out);
    assert!(
        a <= exact + AREA && a >= exact - 4.0 * std::f64::consts::PI * 1e-4,
        "area {a}, exact {exact}"
    );
    assert!(!out.edges().any(|e| e.is_arc()));
}

#[test]
fn offset_per_edge_bad_distances_are_refused() {
    let f = fixtures();
    let s = shape(&f, "F2");
    let r = &s.regions()[0];
    let code = |d: &[f64]| geom2d::offset_per_edge(r, d, Join::Mitre).unwrap_err().code;
    assert_eq!(code(&[1.0, f64::NAN, 1.0, 1.0]), ErrorCode::NotFinite);
    assert_eq!(code(&[1.0, -1.0, 1.0, 1.0]), ErrorCode::Unsupported);
    assert_eq!(code(&[1.0, 1.0]), ErrorCode::EdgeCountMismatch);
}
