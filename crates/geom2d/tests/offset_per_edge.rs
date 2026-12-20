//! V3: every row of table 8.3. Areas within 1e-6 m², vertices within 1e-6 m of the
//! derivation script's full-precision output (each edge moved inward along its normal,
//! neighbours intersected). Setbacks cut a band along each edge from the plot (D-029); arc
//! edges come back as straight pieces within 1e-4 m.

mod common;

use common::{close, close_point, fixtures, id, num, rows, shape};
use geom2d::tolerance::{AREA, LENGTH};
use geom2d::{ErrorCode, Point2};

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
        let result = geom2d::offset_per_edge(region, &distances);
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
fn offset_per_edge_on_a_very_long_arc_is_refused_quickly() {
    // Defect found by the long random run (seed 184741922, case 4130): a crescent whose two
    // arcs span a 1e7 m chord. Flattened at 1e-4 m for its bands, it asked for 16 GB. Its
    // arcs would need far more than `MAX_PIECES` straight pieces, so it is refused with
    // `Unsupported` before any is made (D-029). Must finish within 10 s.
    let region = geom2d::Region::new(
        geom2d::Outline::new(vec![
            geom2d::Vertex::new(-48.312792345884695, 10_000_000.0, -0.90769658948917),
            geom2d::Vertex::new(-31.26587026428478, 31.789179138806546, 0.23273290284809506),
        ]),
        vec![],
    );
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        let _ = tx.send(geom2d::offset_per_edge(
            &region,
            &[46.60171325007268, 4.3727576221605915],
        ));
    });
    let e = rx
        .recv_timeout(std::time::Duration::from_secs(10))
        .expect("did not finish within 10 s")
        .unwrap_err();
    assert_eq!(e.code, ErrorCode::Unsupported, "{e}");
    assert!(e.message.contains("too large"), "{e}");
}

#[test]
fn offset_per_edge_arc_edges_are_flattened_within_the_boolean_tolerance() {
    // F7 with every setback 1 m: as O10, 19 × 8 + π × 16 / 2, with the arc flattened at
    // 1e-4 m sagitta (D-029). The flattened area lies below the exact one by less than the
    // arc length × sagitta = 4π × 1e-4.
    let f = fixtures();
    let s = shape(&f, "F7");
    let out = geom2d::offset_per_edge(&s.regions()[0], &[1.0; 4]).unwrap();
    let exact = 19.0 * 8.0 + std::f64::consts::PI * 16.0 / 2.0;
    let a = geom2d::area(&out);
    assert!(
        a <= exact + AREA && a >= exact - 4.0 * std::f64::consts::PI * 1e-4,
        "area {a}, exact {exact}"
    );
    assert!(!out.edges().any(|e| e.is_arc()));
}
/// A random jagged plot from the shared generator, its region, and its narrowest width. Its
/// arcs are replaced by straight edges between the same vertices, and then `arcs` edges
/// chosen at random are bent into arcs (bulge 0.05 to 0.4 either way). `None` when that
/// outline is not valid.
fn random_plot(
    rng: &mut geom2d::testkit::Rng,
    arcs: usize,
) -> Option<(geom2d::Region, geom2d::Shape, f64)> {
    let s = geom2d::testkit::random_shape(rng, Point2::new(0.0, 0.0));
    let mut v: Vec<geom2d::Vertex> = s.regions()[0]
        .outer()
        .vertices()
        .iter()
        .map(|v| geom2d::Vertex::line(v.x, v.y))
        .collect();
    for _ in 0..arcs {
        let k = rng.int(0, v.len() - 1);
        let b = rng.range(0.05, 0.4);
        v[k].bulge = if rng.chance(0.5) { b } else { -b };
    }
    let region = geom2d::Region::new(geom2d::Outline::new(v), vec![]);
    let plot = geom2d::Shape::from_region(region.clone()).ok()?;
    let b = geom2d::bounds(&plot)?;
    Some((region, plot, (b.max.x - b.min.x).min(b.max.y - b.min.y)))
}
fn assert_sound(what: &str, plot: &geom2d::Shape, out: &geom2d::Shape) {
    for r in out.regions() {
        assert_eq!(geom2d::validate(r), Ok(()), "{what}");
    }
    assert!(
        out.is_empty() || geom2d::contains_shape(plot, out),
        "{what}: inside the plot"
    );
}

#[test]
fn offset_per_edge_random_straight_setbacks_are_valid_and_shrink_as_they_grow() {
    // D-028, D-029. On random jagged straight-edged plots (the common case) with random
    // setbacks, every setback succeeds, the result is a valid shape inside the plot, and
    // raising all setbacks together (by 1.3 times, or from 0.4 times) never adds area.
    let seed = geom2d::testkit::seed(
        "offset_per_edge_random_straight_setbacks_are_valid_and_shrink_as_they_grow",
        0xB02_0017,
    );
    let mut rng = geom2d::testkit::Rng::new(seed);
    let mut tried = 0;
    for case in 0..500 {
        let plot = random_plot(&mut rng, 0);
        let d: Vec<f64> = (0..60).map(|_| rng.range(0.01, 1.0)).collect();
        let Some((region, plot, across)) = plot else {
            continue;
        };
        tried += 1;
        let n = region.outer().len();
        let what = format!("seed {seed}, case {case}");
        let area_at = |k: f64| {
            let dk: Vec<f64> = d[..n].iter().map(|x| x * k * across / 4.0).collect();
            let out = geom2d::offset_per_edge(&region, &dk)
                .unwrap_or_else(|e| panic!("{what} at {k}: {e}"));
            assert_sound(&format!("{what} at {k}"), &plot, &out);
            geom2d::area(&out)
        };
        let (a04, a1, a13) = (area_at(0.4), area_at(1.0), area_at(1.3));
        assert!(
            a1 <= a04 + AREA,
            "{what}: area {a04} at 0.4 became {a1} at 1"
        );
        assert!(
            a13 <= a1 + AREA,
            "{what}: area {a1} at 1 became {a13} at 1.3"
        );
    }
    assert!(
        tried >= 250,
        "seed {seed}: only {tried} straight plots were valid"
    );
}

#[test]
fn offset_per_edge_random_arc_setbacks_are_valid_and_shrink_as_they_grow() {
    // D-029. On random jagged plots with one to three arcs, every setback succeeds, the
    // result is a valid shape inside the plot, and raising every setback together never adds
    // area.
    let seed = geom2d::testkit::seed(
        "offset_per_edge_random_arc_setbacks_are_valid_and_shrink_as_they_grow",
        0xB02_0018,
    );
    let mut rng = geom2d::testkit::Rng::new(seed);
    let mut tried = 0;
    for case in 0..500 {
        let arcs = rng.int(1, 3);
        let plot = random_plot(&mut rng, arcs);
        let d: Vec<f64> = (0..60).map(|_| rng.range(0.01, 1.0)).collect();
        let Some((region, plot, across)) = plot else {
            continue;
        };
        tried += 1;
        let n = region.outer().len();
        let what = format!("seed {seed}, case {case}");
        let area_at = |k: f64| {
            let dk: Vec<f64> = d[..n].iter().map(|x| x * k * across / 4.0).collect();
            let out = geom2d::offset_per_edge(&region, &dk)
                .unwrap_or_else(|e| panic!("{what} at {k}: {e}"));
            assert_sound(&format!("{what} at {k}"), &plot, &out);
            geom2d::area(&out)
        };
        let (a04, a1, a13) = (area_at(0.4), area_at(1.0), area_at(1.3));
        assert!(
            a1 <= a04 + AREA,
            "{what}: area {a04} at 0.4 became {a1} at 1"
        );
        assert!(
            a13 <= a1 + AREA,
            "{what}: area {a1} at 1 became {a13} at 1.3"
        );
    }
    assert!(tried >= 250, "seed {seed}: only {tried} plots were valid");
}
#[test]
fn offset_per_edge_concave_plot_and_vanishing_edge() {
    // F3, the L-shape, with every setback 1 m and mitre: the same as the uniform offset O4,
    // 8 × 3 + 3 × 5 = 39 m².
    let f = fixtures();
    let s = shape(&f, "F3");
    let out = geom2d::offset_per_edge(&s.regions()[0], &[1.0; 6]).unwrap();
    close("F3 at 1 m", 39.0, geom2d::area(&out), AREA);
    // F3 with the two short inner edges (5 m each) at 0 and the others at 1 m: the notch edges
    // stay, so the result is the L less a 1 m strip on its four outer sides:
    // (0..10 × 0..10 less 5..10 × 5..10) ∩ (1..9 × 1..9) = 8 × 8 − 4 × 4 = 48 m².
    let out = geom2d::offset_per_edge(&s.regions()[0], &[1.0, 1.0, 0.0, 0.0, 1.0, 1.0]).unwrap();
    close("F3 notch kept", 48.0, geom2d::area(&out), AREA);
}

#[test]
fn offset_per_edge_holes_stay_where_they_still_lie_inside() {
    // F4 with every setback 1 m: 8 × 8 less the 2 × 2 hole, which is not offset: 60 m².
    let f = fixtures();
    let s = shape(&f, "F4");
    let out = geom2d::offset_per_edge(&s.regions()[0], &[1.0; 4]).unwrap();
    close("F4 at 1 m", 60.0, geom2d::area(&out), AREA);
    assert_eq!(out.regions()[0].holes().len(), 1);
}

#[test]
fn offset_per_edge_bad_distances_are_refused() {
    let f = fixtures();
    let s = shape(&f, "F2");
    let r = &s.regions()[0];
    let code = |d: &[f64]| geom2d::offset_per_edge(r, d).unwrap_err().code;
    assert_eq!(code(&[1.0, f64::NAN, 1.0, 1.0]), ErrorCode::NotFinite);
    assert_eq!(code(&[1.0, -1.0, 1.0, 1.0]), ErrorCode::Unsupported);
    assert_eq!(code(&[1.0, 1.0]), ErrorCode::EdgeCountMismatch);
}

#[test]
fn offset_per_edge_concave_arc_stays_within_the_boolean_tolerance() {
    // Review finding A3 (B0.2 verification). A 20 m square whose bottom edge has a half
    // circle of radius 1 m about (10, 0) bulging into the plot, every setback 3 m. The moved
    // arc is the circle of radius 1 + 3 = 4 m about (10, 0). Every corner and every edge
    // midpoint of the result near that circle (above the moved bottom edge, y > 3, and within
    // 0.5 m of the circle, so the other moved edges are left out) must lie
    // within 1e-4 m of it (R5, D-029). Moving chords taken at 1e-4 m from the original arc
    // put them up to (1 + 3) / 1 times further off: 2.95e-4 m.
    let region = geom2d::Region::new(
        geom2d::Outline::new(vec![
            geom2d::Vertex::line(0.0, 0.0),
            geom2d::Vertex::new(9.0, 0.0, -1.0),
            geom2d::Vertex::line(11.0, 0.0),
            geom2d::Vertex::line(20.0, 0.0),
            geom2d::Vertex::line(20.0, 20.0),
            geom2d::Vertex::line(0.0, 20.0),
        ]),
        vec![],
    );
    let out = geom2d::offset_per_edge(&region, &[3.0; 6]).unwrap();
    let mut checked = 0;
    for o in out.regions().iter().flat_map(|r| r.outlines()) {
        let v = o.vertices();
        for i in 0..v.len() {
            let (p, q) = (v[i].point(), v[(i + 1) % v.len()].point());
            let m = Point2::new((p.x + q.x) / 2.0, (p.y + q.y) / 2.0);
            for x in [p, m] {
                let r = ((x.x - 10.0).powi(2) + x.y.powi(2)).sqrt();
                if x.y > 3.0 + 1e-3 && r < 4.5 {
                    assert!(
                        (r - 4.0).abs() <= 1e-4,
                        "point {x:?} is {r} m from the centre, not 4"
                    );
                    checked += 1;
                }
            }
        }
    }
    assert!(checked > 10, "only {checked} points on the moved arc");
}

#[test]
fn offset_per_edge_a_slanted_corner_beside_a_zero_setback_is_trimmed_where_the_lines_meet() {
    // Defect found by B0.6 reference site 3 (2026-12-21): at a convex corner whose
    // neighbour has no setback, the moved edge was joined to the plot's own corner, keeping
    // two triangles inside the rear setback (3.75 m² too much). D-029: the moved lines are
    // trimmed at their intersection. Plot (0,0) (20,0) (20,15) (10,25) (0,20), 425 m²;
    // setbacks 3 on the south edge and on the edge from (10,25) to (0,20), 0 elsewhere.
    // By hand: the rear line y = 20 + x/2 moves to y = 20 + x/2 − 1.5√5; it meets x + y = 35
    // at (10 + √5, 25 − √5) and x = 0 at (0, 20 − 1.5√5). Area 240 + 121.25 − 15√5.
    let s5 = 5f64.sqrt();
    let region = geom2d::Region::new(
        geom2d::Outline::new(
            [
                (0.0, 0.0),
                (20.0, 0.0),
                (20.0, 15.0),
                (10.0, 25.0),
                (0.0, 20.0),
            ]
            .iter()
            .map(|&(x, y)| geom2d::Vertex::line(x, y))
            .collect(),
        ),
        vec![],
    );
    let out = geom2d::offset_per_edge(&region, &[3.0, 0.0, 0.0, 3.0, 0.0]).expect("a setback");
    close("area", 361.25 - 15.0 * s5, geom2d::area(&out), AREA);
    let got = out.regions()[0].outer().vertices();
    let want = [
        Point2::new(0.0, 3.0),
        Point2::new(20.0, 3.0),
        Point2::new(20.0, 15.0),
        Point2::new(10.0 + s5, 25.0 - s5),
        Point2::new(0.0, 20.0 - 1.5 * s5),
    ];
    assert_eq!(got.len(), want.len(), "vertex count, got {got:?}");
    for w in want {
        assert!(
            got.iter()
                .any(|g| (g.point().x - w.x).hypot(g.point().y - w.y) <= LENGTH),
            "corner {w:?} missing from {got:?}"
        );
    }
}

fn plot_of(points: &[(f64, f64)]) -> geom2d::Region {
    geom2d::Region::new(
        geom2d::Outline::new(
            points
                .iter()
                .map(|&(x, y)| geom2d::Vertex::line(x, y))
                .collect(),
        ),
        vec![],
    )
}

#[test]
fn offset_per_edge_a_slanted_neighbour_within_the_mitre_limit_is_trimmed_without_a_jump() {
    // Review of the fix above (2026-12-21): between 2.6° and 14.5° the corner was skipped and
    // the land in the setback came back, a jump of 17.5 m² at 14.5°. Plot (0,0) (30,0) (30,20)
    // (−20cosθ, 20) (−20cosθ, 20sinθ); setback 3 on the south edge only. By hand the result is
    // the plot above y = 3: the part below is ∫₀³ (30 + y·cotθ) dy = 90 + 4.5·cotθ.
    for deg in [10.0_f64, 14.0, 14.4, 14.6, 20.0] {
        let t = deg.to_radians();
        let region = plot_of(&[
            (0.0, 0.0),
            (30.0, 0.0),
            (30.0, 20.0),
            (-20.0 * t.cos(), 20.0),
            (-20.0 * t.cos(), 20.0 * t.sin()),
        ]);
        let plot = region.outer().signed_area();
        let out = geom2d::offset_per_edge(&region, &[3.0, 0.0, 0.0, 0.0, 0.0]).expect("a setback");
        close(
            &format!("kink {deg}°"),
            plot - 90.0 - 4.5 / t.tan(),
            geom2d::area(&out),
            AREA,
        );
    }
}

#[test]
fn offset_per_edge_the_strip_stops_at_the_end_of_a_short_neighbour() {
    // Review of the fix above: a 0.5 m bevel at 20° before the south edge, then an inward
    // corner. The strip ran 8.77 m along the bevel's line, past its end, cutting land no
    // setback covers (11 m²). Plot (0,0) (20,0) (20,15) (−20,15) (−20,0.171) (−0.470,0.171);
    // setback 3 on the south edge only. By hand: the plot less the strip 20 × 3 = 60 and the
    // triangle at (0,0) stopped at the bevel's end, ½ × |0 × 0.171 − 3 × (−0.470)| = 0.705.
    let region = plot_of(&[
        (0.0, 0.0),
        (20.0, 0.0),
        (20.0, 15.0),
        (-20.0, 15.0),
        (-20.0, 0.171),
        (-0.470, 0.171),
    ]);
    let plot = region.outer().signed_area();
    let out = geom2d::offset_per_edge(&region, &[3.0, 0.0, 0.0, 0.0, 0.0, 0.0]).expect("a setback");
    close("short bevel", plot - 60.0 - 0.705, geom2d::area(&out), AREA);
}
