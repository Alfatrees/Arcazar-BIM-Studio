//! V16: every row of table 8.8, the polyline offsets (D-027). Each segment moved parallel by
//! its own distance, positive to the right of travel; lines stay lines, arcs stay concentric
//! arcs; the moved segments are cut back (inward) or extended (outward) until they meet.

mod common;

use common::{close, fixtures, id, num, rows, shape};
use geom2d::tolerance::{AREA, LENGTH};
use geom2d::{Polyline, Vertex};
use serde_json::Value;

fn vertices(v: &Value) -> Vec<Vertex> {
    v.as_array()
        .unwrap()
        .iter()
        .map(|p| {
            let p = p.as_array().unwrap();
            let n = |i: usize| p[i].as_f64().unwrap();
            Vertex::new(n(0), n(1), n(2))
        })
        .collect()
}

fn input(f: &Value, row: &Value) -> Polyline {
    if let Some(name) = row["shape"].as_str() {
        return Polyline::from(shape(f, name).regions()[0].outer());
    }
    let p = &row["polyline"];
    Polyline::new(vertices(&p["vertices"]), p["closed"].as_bool().unwrap())
}

/// Compares vertices; a closed result may start at any of its vertices.
fn same_vertices(what: &str, want: &[Vertex], got: &[Vertex], closed: bool) {
    assert_eq!(got.len(), want.len(), "{what}: vertex count, got {got:?}");
    let n = want.len();
    let shifts: Vec<usize> = if closed { (0..n).collect() } else { vec![0] };
    let near = |a: &Vertex, b: &Vertex| {
        (a.x - b.x).abs() <= LENGTH
            && (a.y - b.y).abs() <= LENGTH
            && (a.bulge - b.bulge).abs() <= 1e-6
    };
    let ok = shifts
        .iter()
        .any(|&s| (0..n).all(|i| near(&want[i], &got[(i + s) % n])));
    assert!(ok, "{what}: expected {want:?}, got {got:?}");
}

#[test]
fn offset_polyline_every_row_of_table_8_8() {
    let f = fixtures();
    for row in rows(&f, "polylines") {
        let p = input(&f, row);
        let distances: Vec<f64> = row["distances"]
            .as_array()
            .unwrap()
            .iter()
            .map(|d| d.as_f64().unwrap())
            .collect();
        let result = geom2d::offset_polyline(&p, &distances);
        if let Some(code) = row["error"].as_str() {
            let err = result.expect_err(id(row));
            assert_eq!(format!("{:?}", err.code), code, "{}", id(row));
            continue;
        }
        let mut got = result.unwrap_or_else(|e| panic!("{}: {e}", id(row)));
        let want = row["results"].as_array().unwrap();
        assert_eq!(
            got.len(),
            want.len(),
            "{}: number of results, got {got:?}",
            id(row)
        );
        for (k, w) in want.iter().enumerate() {
            let what = format!("{} result {k}", id(row));
            // The results may come in any order: take the one nearest in length.
            let target = num(w, "length");
            let pick = (0..got.len())
                .min_by(|&a, &b| {
                    (got[a].length() - target)
                        .abs()
                        .total_cmp(&(got[b].length() - target).abs())
                })
                .unwrap();
            let g = got.remove(pick);
            assert_eq!(
                g.is_closed(),
                w["closed"].as_bool().unwrap(),
                "{what}: closed"
            );
            close(&format!("{what} length"), target, g.length(), LENGTH);
            if w.get("area").is_some() {
                let a = g
                    .area()
                    .unwrap_or_else(|| panic!("{what}: a closed result has an area"));
                close(&format!("{what} area"), num(w, "area"), a, AREA);
            }
            if w.get("vertices").is_some() {
                same_vertices(
                    &what,
                    &vertices(&w["vertices"]),
                    g.vertices(),
                    g.is_closed(),
                );
            }
        }
    }
}

#[test]
fn offset_polyline_length_and_area_of_a_polyline() {
    // F7 as a closed polyline: 20 + 10 + 20 + π 5 long, 200 + π 25 / 2 in area. The same
    // vertices open: the closing edge (0,10) to (0,0) is left out, 10 m shorter, no area.
    let f = fixtures();
    let closed = Polyline::from(shape(&f, "F7").regions()[0].outer());
    let pi = std::f64::consts::PI;
    close("F7 length", 50.0 + pi * 5.0, closed.length(), LENGTH);
    close(
        "F7 area",
        200.0 + pi * 25.0 / 2.0,
        closed.area().unwrap(),
        AREA,
    );
    let open = Polyline::new(closed.vertices().to_vec(), false);
    close("F7 open length", 40.0 + pi * 5.0, open.length(), LENGTH);
    assert_eq!(open.area(), None);
}

#[test]
fn offset_polyline_bad_input_is_refused() {
    use geom2d::ErrorCode;
    let l = Polyline::new(
        vec![
            Vertex::line(0.0, 0.0),
            Vertex::line(10.0, 0.0),
            Vertex::line(10.0, 10.0),
        ],
        false,
    );
    let code = |p: &Polyline, d: &[f64]| geom2d::offset_polyline(p, d).unwrap_err().code;
    assert_eq!(code(&l, &[1.0]), ErrorCode::EdgeCountMismatch);
    assert_eq!(code(&l, &[1.0, f64::NAN]), ErrorCode::NotFinite);
    let one = Polyline::new(vec![Vertex::line(0.0, 0.0)], false);
    assert_eq!(code(&one, &[]), ErrorCode::TooFewVertices);
    let repeated = Polyline::new(
        vec![
            Vertex::line(0.0, 0.0),
            Vertex::line(0.0, 0.0),
            Vertex::line(5.0, 0.0),
        ],
        false,
    );
    assert_eq!(code(&repeated, &[1.0, 1.0]), ErrorCode::ZeroLengthEdge);
    let bow_tie = Polyline::new(
        vec![
            Vertex::line(0.0, 0.0),
            Vertex::line(10.0, 10.0),
            Vertex::line(10.0, 0.0),
            Vertex::line(0.0, 10.0),
        ],
        true,
    );
    assert_eq!(code(&bow_tie, &[1.0; 4]), ErrorCode::SelfIntersecting);
    let far = Polyline::new(vec![Vertex::line(0.0, 0.0), Vertex::line(2e7, 0.0)], false);
    assert_eq!(code(&far, &[1.0]), ErrorCode::Unsupported);
}

#[test]
fn offset_polyline_more_than_three_arcs_is_refused() {
    // D-029: at most MAX_ARCS = 3 arc segments. A 10 m square, counter-clockwise, its edges
    // bent outward (bulge -0.2): with all four bent it is refused, naming the limit; with
    // three bent it is offset.
    let square = |bent: usize| {
        let c = [(0.0, 0.0), (10.0, 0.0), (10.0, 10.0), (0.0, 10.0)];
        let v = c
            .iter()
            .enumerate()
            .map(|(i, &(x, y))| Vertex::new(x, y, if i < bent { -0.2 } else { 0.0 }))
            .collect();
        Polyline::new(v, true)
    };
    let e = geom2d::offset_polyline(&square(4), &[-1.0; 4]).unwrap_err();
    assert_eq!(e.code, geom2d::ErrorCode::Unsupported, "{e}");
    assert!(e.message.contains("at most 3"), "{e}");
    assert!(geom2d::offset_polyline(&square(3), &[-1.0; 4]).is_ok());
}

#[test]
fn offset_polyline_round_trip_on_random_closed_outlines() {
    // Growing a convex outline by d and then shrinking the result by d gives the outline
    // back: every moved corner of a convex outline grown outward is a mitre point, and
    // moving those edges back by d meets again at the original corners. Checked on random
    // convex polygons by area, within 1e-6 m² relative to 1,000 m².
    let seed = geom2d::testkit::seed(
        "offset_polyline_round_trip_on_random_closed_outlines",
        0xB02_0016,
    );
    let mut rng = geom2d::testkit::Rng::new(seed);
    for case in 0..500 {
        let n = rng.int(3, 24);
        let r = rng.range(5.0, 100.0);
        let mut angles: Vec<f64> = (0..n)
            .map(|_| rng.range(0.0, std::f64::consts::TAU))
            .collect();
        angles.sort_by(f64::total_cmp);
        angles.dedup_by(|a, b| (*a - *b).abs() < 0.05);
        if angles.len() < 3 || std::f64::consts::TAU - (angles[angles.len() - 1] - angles[0]) < 0.05
        {
            continue;
        }
        let pts: Vec<Vertex> = angles
            .iter()
            .map(|a| Vertex::line(r * a.cos(), r * a.sin()))
            .collect();
        let p = Polyline::new(pts, true);
        let a0 = p.area().unwrap();
        let d = rng.range(0.1, 10.0);
        let m = p.vertices().len();
        let grown = geom2d::offset_polyline(&p, &vec![d; m]).unwrap();
        assert_eq!(grown.len(), 1, "seed {seed}, case {case}");
        let back =
            geom2d::offset_polyline(&grown[0], &vec![-d; grown[0].vertices().len()]).unwrap();
        assert_eq!(back.len(), 1, "seed {seed}, case {case}");
        let a1 = back[0].area().unwrap();
        assert!(
            (a1 - a0).abs() <= 1e-6 * (a0 / 1000.0).max(1.0),
            "seed {seed}, case {case}: area {a0} grown and shrunk by {d} gives {a1}"
        );
    }
}

#[test]
fn offset_polyline_tiny_closed_outline_is_kept() {
    // Review finding, 2026-12-08: an outline under 1e-6 m² was dropped as if it had turned
    // inside out. The triangle (0,0) (0.001,0) (0,0.001) has area 5e-7 m², passes `validate`,
    // and grown by 1 m it must give one closed outline, not nothing.
    let p = Polyline::new(
        vec![
            Vertex::line(0.0, 0.0),
            Vertex::line(0.001, 0.0),
            Vertex::line(0.0, 0.001),
        ],
        true,
    );
    let out = geom2d::offset_polyline(&p, &[1.0; 3]).unwrap();
    assert_eq!(out.len(), 1, "got {out:?}");
}

#[test]
fn offset_polyline_open_polyline_that_crosses_itself_is_refused() {
    // Review finding, 2026-12-08: the open Z (0,0) (10,10) (10,0) (0,10) crosses itself at
    // (5,5); it was offset, and a segment was lost. It must be refused, as a closed one is.
    let z = Polyline::new(
        vec![
            Vertex::line(0.0, 0.0),
            Vertex::line(10.0, 10.0),
            Vertex::line(10.0, 0.0),
            Vertex::line(0.0, 10.0),
        ],
        false,
    );
    let e = geom2d::offset_polyline(&z, &[0.5; 3]).unwrap_err();
    assert_eq!(e.code, geom2d::ErrorCode::SelfIntersecting, "{e}");
}
