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

#[test]
fn offset_per_edge_the_cut_goes_on_past_a_short_neighbour_ending_at_an_outward_corner() {
    // Backlog 119, case 1. Plot (1.5,0) (20,0) (20,15) (0,15) (0,1.5), setback 3 on the south
    // edge only. By hand (D-029): the moved south line y = 3 meets the west line x = 0 above
    // the chamfer, so the result is 20 × 12 = 240 m².
    let region = plot_of(&[
        (1.5, 0.0),
        (20.0, 0.0),
        (20.0, 15.0),
        (0.0, 15.0),
        (0.0, 1.5),
    ]);
    let out = geom2d::offset_per_edge(&region, &[3.0, 0.0, 0.0, 0.0, 0.0]).expect("a setback");
    close("chamfer", 240.0, geom2d::area(&out), AREA);
    // The same with two chamfers in a row, 1 × 0.5 and 0.5 × 1, on the other side:
    // the plot above y = 3 is 20 × 12 again.
    let region = plot_of(&[
        (0.0, 0.0),
        (18.5, 0.0),
        (19.5, 0.5),
        (20.0, 1.5),
        (20.0, 15.0),
        (0.0, 15.0),
    ]);
    let out = geom2d::offset_per_edge(&region, &[3.0, 0.0, 0.0, 0.0, 0.0, 0.0]).expect("a setback");
    close("two chamfers", 240.0, geom2d::area(&out), AREA);
}

/// The plot (0,0) (20,0) (20,15) (0,15) whose east edge is an arc bulging out, leaving the
/// south edge's line at `bend` degrees; the arc's radius, and half its sweep.
fn plot_with_an_arc(bend: f64) -> (geom2d::Region, f64, f64) {
    // The chord is 15 m and upright, so half the sweep is 90° less the bend, the radius is
    // 7.5 / sin(half) and the bulge is tan(sweep / 4).
    let half = (90.0 - bend).to_radians();
    let region = geom2d::Region::new(
        geom2d::Outline::new(vec![
            geom2d::Vertex::line(0.0, 0.0),
            geom2d::Vertex::new(20.0, 0.0, (half / 2.0).tan()),
            geom2d::Vertex::line(20.0, 15.0),
            geom2d::Vertex::line(0.0, 15.0),
        ]),
        vec![],
    );
    (region, 7.5 / half.sin(), half)
}

#[test]
fn offset_per_edge_a_straight_setback_beside_an_arc_is_cut_along_the_arc() {
    // Backlog 119, case 2. By hand the result is the plot above y = 3 (and below y = 12 when
    // the north edge has 3 too). With u = y − 7.5 and the arc's centre at 20 − r cos(half),
    // the plot reaches x = 20 − r cos(half) + √(r² − u²), whose integral over u is
    // (20 − r cos(half)) u + ½ (u √(r² − u²) + r² asin(u / r)).
    // The arc is flattened at 1e-4 m, so the area is under it by 1e-4 × its length at most.
    for bend in [30.0, 60.0] {
        let (region, r, half) = plot_with_an_arc(bend);
        let upto = |u: f64| {
            (20.0 - r * half.cos()) * u
                + (u * (r * r - u * u).max(0.0).sqrt() + r * r * (u / r).asin()) / 2.0
        };
        for (d, top) in [([3.0, 0.0, 0.0, 0.0], 7.5), ([3.0, 0.0, 3.0, 0.0], 4.5)] {
            let out = geom2d::offset_per_edge(&region, &d).expect("a setback");
            let (want, got) = (upto(top) - upto(-4.5), geom2d::area(&out));
            assert!(
                got <= want + AREA && got >= want - 1e-4 * 2.0 * half * r,
                "bend {bend}°, {d:?}: {got} m², by hand {want}"
            );
        }
    }
}

#[test]
fn offset_per_edge_an_arc_setback_beside_a_straight_edge_is_cut_along_the_tangent() {
    // Backlog 119, case 2 the other way round: 3 m on the arc, 0 on the straight edges. By
    // hand: the plot is 20 × 15 and the arc's segment, r² (half − sin(half) cos(half)); the
    // band of 3 m inside the arc is half × (r² − (r − 3)²); and at each end the moved arc runs
    // on along its tangent to the straight edge, which cuts a right triangle with sides 3 m
    // (corner to moved end) and 3 / tan(bend), so 4.5 / tan(bend) each.
    for bend in [30.0_f64, 60.0] {
        let (region, r, half) = plot_with_an_arc(bend);
        let want = 300.0 + r * r * (half - half.sin() * half.cos())
            - half * (r * r - (r - 3.0) * (r - 3.0))
            - 9.0 / bend.to_radians().tan();
        let got = geom2d::area(
            &geom2d::offset_per_edge(&region, &[0.0, 3.0, 0.0, 0.0]).expect("a setback"),
        );
        assert!(
            (got - want).abs() <= 1e-4 * 2.0 * half * r,
            "bend {bend}°: {got} m², by hand {want}"
        );
    }
}

/// One edge of a convex plot for the slow reference below.
struct Side {
    start: Point2,
    end: Point2,
    /// Unit directions of the edge at its start and its end.
    dirs: [Point2; 2],
    /// Centre and radius of an arc edge.
    circle: Option<(Point2, f64)>,
}

impl Side {
    fn new(e: &geom2d::Edge) -> Self {
        let l = (e.end.x - e.start.x).hypot(e.end.y - e.start.y);
        let chord = ((e.end.x - e.start.x) / l, (e.end.y - e.start.y) / l);
        // A tangent leans off the chord by half the sweep, 2 atan(bulge).
        let lean = |a: f64| {
            let (s, c) = a.sin_cos();
            Point2::new(chord.0 * c - chord.1 * s, chord.0 * s + chord.1 * c)
        };
        let half = 2.0 * e.bulge.atan();
        Side {
            start: e.start,
            end: e.end,
            dirs: [lean(-half), lean(half)],
            circle: e.arc().map(|a| (a.centre, a.radius)),
        }
    }

    /// How far `q` lies inside the moved line of this side: the lines of its two end
    /// directions, and between the two radii of an arc the smaller circle.
    fn inside(&self, q: Point2, d: f64) -> f64 {
        let over = |p: Point2, t: Point2| t.x * (q.y - p.y) - t.y * (q.x - p.x);
        let lines = over(self.start, self.dirs[0]).min(over(self.end, self.dirs[1])) - d;
        lines.min(self.inside_circle(q, d))
    }

    /// As [`Self::inside`], for an arc tangent to its neighbours: the smaller circle alone.
    fn inside_rounded(&self, q: Point2, d: f64) -> f64 {
        match self.circle {
            Some(_) => self.inside_circle(q, d),
            None => self.inside(q, d),
        }
    }

    /// How far `q` lies inside an arc's smaller circle; infinite outside the arc's two radii.
    fn inside_circle(&self, q: Point2, d: f64) -> f64 {
        let Some((c, r)) = self.circle else {
            return f64::INFINITY;
        };
        let ahead = |t: Point2| t.x * (q.x - c.x) + t.y * (q.y - c.y);
        if ahead(self.dirs[0]) > 0.0 && ahead(self.dirs[1]) < 0.0 {
            r - d - (q.x - c.x).hypot(q.y - c.y)
        } else {
            f64::INFINITY
        }
    }
}

#[test]
fn offset_per_edge_on_convex_plots_agrees_with_a_slow_reference() {
    // D-029 says each side's line moves in and is trimmed where it meets the others. On a
    // convex plot that is exact and needs no construction: a point of the plot is kept when
    // it lies on the inner side of every moved line. Here 2,500 points of each random plot
    // are asked. Plots with a corner under 3° are left out: there the line steps square.
    let seed = geom2d::testkit::seed(
        "offset_per_edge_on_convex_plots_agrees_with_a_slow_reference",
        0xB02_6119,
    );
    let mut rng = geom2d::testkit::Rng::new(seed);
    let (mut plots, mut with_arcs, mut cut, mut kept) = (0, 0, 0, 0);
    for case in 0..600 {
        // Corners at random places round an ellipse, so short sides (chamfers) are common.
        let (a, b) = (rng.range(8.0, 30.0), rng.range(8.0, 30.0));
        let mut at: Vec<f64> = (0..rng.int(3, 8))
            .map(|_| rng.range(0.0, std::f64::consts::TAU))
            .collect();
        at.sort_by(f64::total_cmp);
        let v = at
            .iter()
            .map(|t| {
                let bulge = if rng.chance(0.25) {
                    rng.range(0.02, 0.4)
                } else {
                    0.0
                };
                geom2d::Vertex::new(a * t.cos(), b * t.sin(), bulge)
            })
            .collect();
        let region = geom2d::Region::new(geom2d::Outline::new(v), vec![]);
        let d: Vec<f64> = at
            .iter()
            .map(|_| {
                if rng.chance(0.5) {
                    0.0
                } else {
                    rng.range(0.5, 6.0)
                }
            })
            .collect();
        let Ok(plot) = geom2d::Shape::from_region(region.clone()) else {
            continue;
        };
        let sides: Vec<Side> = region.outer().edges().map(|e| Side::new(&e)).collect();
        let n = sides.len();
        let turns_in = (0..n).any(|i| {
            let (t, u) = (sides[i].dirs[1], sides[(i + 1) % n].dirs[0]);
            t.x * u.y - t.y * u.x < 0.0524 && t.x * u.x + t.y * u.y > 0.0
                || t.x * u.y - t.y * u.x <= 0.0
        });
        let gone = (0..n).any(|i| sides[i].circle.is_some_and(|(_, r)| d[i] > 0.9 * r));
        if turns_in || gone || region.outer().signed_area() < 1.0 {
            continue;
        }
        plots += 1;
        with_arcs += usize::from(sides.iter().any(|s| s.circle.is_some()));
        let out = geom2d::offset_per_edge(&region, &d).expect("a setback");
        let box_ = geom2d::bounds(&plot).expect("bounds");
        for i in 0..50 {
            for j in 0..50 {
                let q = Point2::new(
                    box_.min.x + (box_.max.x - box_.min.x) * (f64::from(i) + 0.5) / 50.0,
                    box_.min.y + (box_.max.y - box_.min.y) * (f64::from(j) + 0.5) / 50.0,
                );
                let deep = sides
                    .iter()
                    .zip(&d)
                    .map(|(s, d)| s.inside(q, *d))
                    .fold(f64::INFINITY, f64::min);
                // Arcs are flattened at 1e-4 m, so points nearer than 1e-3 m say nothing.
                let within = |s| geom2d::contains_point(s, q) == geom2d::Containment::Inside;
                if !within(&plot) || deep.abs() < 1e-3 {
                    continue;
                }
                assert_eq!(
                    within(&out),
                    deep > 0.0,
                    "seed {seed}, case {case}: {q:?} is {deep} m inside the moved lines\n\
                     {region:?}\n{d:?}"
                );
                if deep > 0.0 { kept += 1 } else { cut += 1 }
            }
        }
    }
    assert!(
        plots >= 150 && with_arcs >= 50 && cut > 50_000 && kept > 50_000,
        "seed {seed}: {plots} plots, {with_arcs} with arcs, {cut} points cut, {kept} kept"
    );
}

/// Asserts that no point of `out` tried, on a grid or in the middle of its edges, lies less than an
/// edge's setback from that edge, square to it on its inner side. Arcs are flattened at 1e-4 m, so
/// a point is given 1e-3 m.
fn assert_clear(what: &str, region: &geom2d::Region, d: &[f64], out: &geom2d::Shape) {
    let Some(b) = geom2d::bounds(out) else {
        return;
    };
    let grid = (0..400).map(|k| {
        let (i, j) = (f64::from(k % 20) + 0.5, f64::from(k / 20) + 0.5);
        Point2::new(
            b.min.x + (b.max.x - b.min.x) * i / 20.0,
            b.min.y + (b.max.y - b.min.y) * j / 20.0,
        )
    });
    for q in grid.chain(out.edges().map(|e| e.midpoint())) {
        if geom2d::contains_point(out, q) == geom2d::Containment::Outside {
            continue;
        }
        for (e, d) in region.outer().edges().zip(d) {
            let foot = e.closest_point(q);
            let from = |p: Point2| (foot.x - p.x).hypot(foot.y - p.y);
            let away = (foot.x - q.x).hypot(foot.y - q.y);
            // The plot lies on the left of its edges: inside a circle turned left about.
            let inner = match e.arc() {
                Some(a) => (q.x - a.centre.x).hypot(q.y - a.centre.y) < a.radius,
                None => {
                    (e.end.x - e.start.x) * (q.y - e.start.y)
                        > (e.end.y - e.start.y) * (q.x - e.start.x)
                }
            } == (e.bulge >= 0.0);
            assert!(
                !inner || away > d - 1e-3 || from(e.start) < 1e-3 || from(e.end) < 1e-3,
                "{what}: {q:?} is {away} m from {e:?}, whose setback is {d} m"
            );
        }
    }
}

#[test]
fn offset_per_edge_keeps_nothing_within_the_setback_of_its_own_edge() {
    // Backlog 118: seed 184680471, case 460 at 1.3 kept land right against an arc whose own
    // setback is 1.6 m. The strip of the next arc, 11.2 m deep on a radius of 4.3 m, turns over
    // past its centre, and its turned part took the first arc's strip away. The kept land then
    // ran along the arc's chords, up to 0.09 mm outside the plot.
    for (seed, cases) in [(184_680_471, 500), (0xB02_6118, 200)] {
        let seed = geom2d::testkit::seed(
            "offset_per_edge_keeps_nothing_within_the_setback_of_its_own_edge",
            seed,
        );
        let mut rng = geom2d::testkit::Rng::new(seed);
        for case in 0..cases {
            let arcs = rng.int(1, 3);
            let plot = random_plot(&mut rng, arcs);
            let d: Vec<f64> = (0..60).map(|_| rng.range(0.01, 1.0)).collect();
            let Some((region, _, across)) = plot else {
                continue;
            };
            let d: Vec<f64> = d[..region.outer().len()]
                .iter()
                .map(|x| x * 1.3 * across / 4.0)
                .collect();
            let out = geom2d::offset_per_edge(&region, &d).expect("a setback");
            assert_clear(&format!("seed {seed}, case {case}"), &region, &d, &out);
        }
    }
}

fn set_back(region: &geom2d::Region, d: &[f64]) -> geom2d::Shape {
    geom2d::offset_per_edge(region, d).expect("a setback")
}

/// The plot 20 × 15 from the origin whose south-west corner is rounded at `radius`, by an arc
/// tangent to the south side and the west side: edges south, east, north, west, arc.
fn rounded_plot(radius: f64) -> geom2d::Region {
    geom2d::Region::new(
        geom2d::Outline::new(vec![
            geom2d::Vertex::line(radius, 0.0),
            geom2d::Vertex::line(20.0, 0.0),
            geom2d::Vertex::line(20.0, 15.0),
            geom2d::Vertex::line(0.0, 15.0),
            geom2d::Vertex::new(0.0, radius, 22.5_f64.to_radians().tan()),
        ]),
        vec![],
    )
}

#[test]
fn offset_per_edge_a_rounded_corner_is_cut_as_the_square_one_is() {
    // Review of backlog 119 (2026-12-25). By hand the moved south line meets the west line, or
    // the west side's own moved line, above the rounding, so only the rectangle is left:
    // 20 × 12 = 240; (20 − 1.5) × 12 = 222; (20 − 3) × (15 − 5) = 170; (20 − 6) × (15 − 9) = 84.
    for (radius, d, want) in [
        (1.5, [3.0, 0.0, 0.0, 0.0, 0.0], 240.0),
        (3.0, [3.0, 0.0, 0.0, 0.0, 0.0], 240.0),
        (1.5, [3.0, 0.0, 0.0, 1.5, 0.0], 222.0),
        (3.0, [3.0, 1.5, 2.0, 1.5, 1.5], 170.0),
        (6.0, [6.0, 3.0, 3.0, 3.0, 3.0], 84.0),
    ] {
        let region = rounded_plot(radius);
        let out = set_back(&region, &d);
        close(
            &format!("radius {radius}, {d:?}"),
            want,
            geom2d::area(&out),
            1e-3,
        );
        assert_eq!(out.regions().len(), 1, "radius {radius}, {d:?}");
        assert_clear(&format!("radius {radius}"), &region, &d, &out);
    }
}

#[test]
fn offset_per_edge_a_corner_rounded_by_short_straight_sides_is_cut_too() {
    // The same corner, of 1.5 m radius, drawn as 4, 18 and 60 straight sides: 240 m² again.
    // The first sides are nearly in line with the south side (2.5° for 18) but far shorter
    // than the setback, so they belong to the corner.
    for sides in [4, 18, 60] {
        let mut v = vec![(1.5, 0.0), (20.0, 0.0), (20.0, 15.0), (0.0, 15.0)];
        v.extend((0..sides).map(|k| {
            let a = std::f64::consts::FRAC_PI_2 * f64::from(k) / f64::from(sides);
            (1.5 - 1.5 * a.cos(), 1.5 - 1.5 * a.sin())
        }));
        let region = plot_of(&v);
        let mut d = vec![0.0; v.len()];
        d[0] = 3.0;
        let out = set_back(&region, &d);
        close(&format!("{sides} sides"), 240.0, geom2d::area(&out), AREA);
    }
}

#[test]
fn offset_per_edge_a_side_nearly_in_line_keeps_its_own_setback() {
    // D-029: where two sides are nearly in line the moved line steps square between them. The
    // south side bends 1° at (20, 0), with 3 m before the bend and none after it. By hand the
    // plot loses the strip 20 × 3 = 60 m² alone, however short the side after the bend is: it
    // ends at a true corner, so it is a side and not the rounding of one.
    for length in [20.0, 3.5, 1.0] {
        let end = 20.0 + length;
        let rise = length * 1.0_f64.to_radians().tan();
        let region = plot_of(&[
            (0.0, 0.0),
            (20.0, 0.0),
            (end, rise),
            (end, 15.0),
            (0.0, 15.0),
        ]);
        let out = set_back(&region, &[3.0, 0.0, 0.0, 0.0, 0.0]);
        let plot = region.outer().signed_area();
        close(
            &format!("{length} m after a bend of 1°"),
            plot - 60.0,
            geom2d::area(&out),
            AREA,
        );
    }
}

#[test]
fn offset_per_edge_an_acute_corner_cuts_nothing_beside_the_edge() {
    // Review of backlog 119: the outline past an acute corner runs back over the edge, and the
    // cut followed it far to the other side (135.095 m²). Setback 6 on (12,8)-(10,8) only. By
    // hand: the plot is 140 m² (twice it by the shoelace: 14 + 30 + 16 + 70 + 150 = 280); the
    // strip is x 10 to 12, y 2 to 8, and the plot
    // holds of it what lies over the side from (9,3.5) to (12,8), y = 3.5 + 1.5 (x − 9):
    // ∫ (4.5 − 1.5 (x − 9)) dx from 10 to 12 = 9 − 6 = 3 m².
    let region = plot_of(&[
        (0.0, 0.0),
        (4.0, 0.0),
        (9.0, 3.5),
        (12.0, 8.0),
        (10.0, 8.0),
        (10.0, 15.0),
        (0.0, 15.0),
    ]);
    let out = set_back(&region, &[0.0, 0.0, 0.0, 6.0, 0.0, 0.0, 0.0]);
    let plot = region.outer().signed_area();
    close("acute corner", plot - 3.0, geom2d::area(&out), AREA);
    close("acute corner, in full", 137.0, geom2d::area(&out), AREA);
}

#[test]
fn offset_per_edge_a_cut_that_stops_at_an_inward_corner_takes_the_smaller_land() {
    // Review of backlog 119. The outline past (0,0) goes out to (−2,0.5), back to (−1,1.5) and
    // there turns inward. Setback 3 on the south side. The cut takes the strip 20 × 3 = 60, the
    // land (0,0) (−2,0.5) (−1,1.5) (0,3) of 2.75 m², and what lies under the line from (−2,0.5)
    // to (0,3) above y = 1.5: the triangle (−1.2,1.5) (−1,1.5) (0,3), 0.15 m².
    let region = plot_of(&[
        (0.0, 0.0),
        (20.0, 0.0),
        (20.0, 15.0),
        (-10.0, 15.0),
        (-10.0, 1.5),
        (-1.0, 1.5),
        (-2.0, 0.5),
    ]);
    let out = set_back(&region, &[3.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
    let plot = region.outer().signed_area();
    close("inward stop", plot - 62.9, geom2d::area(&out), AREA);
    // The review's own plot: 29.317 m² before backlog 119's repair, 29.981 after it.
    let mut v: Vec<geom2d::Vertex> = [
        (16.103, 2.952),
        (10.37, 1.957),
        (-11.21, -3.429),
        (-0.931, -8.373),
        (13.926, -7.434),
        (18.173, -5.168),
        (12.778, -3.186),
    ]
    .iter()
    .map(|&(x, y)| geom2d::Vertex::line(x, y))
    .collect();
    v[5].bulge = 0.41829;
    let region = geom2d::Region::new(geom2d::Outline::new(v), vec![]);
    let out = set_back(&region, &[0.0, 7.691, 2.3288, 0.0, 0.0, 0.0, 6.7569]);
    assert!(geom2d::area(&out) <= 29.3175, "{} m²", geom2d::area(&out));
}

#[test]
fn offset_per_edge_on_rounded_convex_plots_agrees_with_a_slow_reference() {
    // As the slow reference above, on convex plots with corners rounded by tangent arcs. A
    // point is kept when it lies inside the moved line of every straight side, and, between the
    // two radii of a rounding, inside its smaller circle: along its tangents a rounding is in
    // line with its sides, so its moved line steps square there and reaches no further.
    let seed = geom2d::testkit::seed(
        "offset_per_edge_on_rounded_convex_plots_agrees_with_a_slow_reference",
        0xB02_6219,
    );
    let mut rng = geom2d::testkit::Rng::new(seed);
    let (mut plots, mut cut, mut kept) = (0, 0, 0);
    for case in 0..400 {
        let (a, b) = (rng.range(8.0, 30.0), rng.range(8.0, 30.0));
        let mut at: Vec<f64> = (0..rng.int(3, 7))
            .map(|_| rng.range(0.0, std::f64::consts::TAU))
            .collect();
        at.sort_by(f64::total_cmp);
        let n = at.len();
        let p: Vec<Point2> = at
            .iter()
            .map(|t| Point2::new(a * t.cos(), b * t.sin()))
            .collect();
        let gap = |i: usize| {
            let (p, q) = (p[i % n], p[(i + 1) % n]);
            (q.x - p.x, q.y - p.y, (q.x - p.x).hypot(q.y - p.y))
        };
        let (mut v, mut d, mut sharp) = (Vec::new(), Vec::new(), false);
        for (i, corner) in p.iter().enumerate() {
            let ((ux, uy, ul), (wx, wy, wl)) = (gap(i + n - 1), gap(i));
            let turn = (ux * wy - uy * wx).atan2(ux * wx + uy * wy);
            sharp |= turn < 0.1 || ul.min(wl) < 0.5;
            let side = if rng.chance(0.5) {
                0.0
            } else {
                rng.range(0.5, 6.0)
            };
            if rng.chance(0.7) {
                let back = rng.range(0.1, 0.4) * ul.min(wl);
                let radius = back / (turn / 2.0).tan();
                v.push(geom2d::Vertex::new(
                    corner.x - back * ux / ul,
                    corner.y - back * uy / ul,
                    (turn / 4.0).tan(),
                ));
                d.push(if rng.chance(0.5) {
                    0.0
                } else {
                    rng.range(0.1, 0.9) * radius.min(6.0)
                });
                v.push(geom2d::Vertex::line(
                    corner.x + back * wx / wl,
                    corner.y + back * wy / wl,
                ));
            } else {
                v.push(geom2d::Vertex::line(corner.x, corner.y));
            }
            d.push(side);
        }
        let region = geom2d::Region::new(geom2d::Outline::new(v), vec![]);
        let Ok(plot) = geom2d::Shape::from_region(region.clone()) else {
            continue;
        };
        if sharp {
            continue;
        }
        plots += 1;
        let sides: Vec<Side> = region.outer().edges().map(|e| Side::new(&e)).collect();
        let out = set_back(&region, &d);
        assert_clear(&format!("seed {seed}, case {case}"), &region, &d, &out);
        let box_ = geom2d::bounds(&plot).expect("bounds");
        for k in 0..1600 {
            let (i, j) = (f64::from(k % 40) + 0.5, f64::from(k / 40) + 0.5);
            let q = Point2::new(
                box_.min.x + (box_.max.x - box_.min.x) * i / 40.0,
                box_.min.y + (box_.max.y - box_.min.y) * j / 40.0,
            );
            let deep = sides
                .iter()
                .zip(&d)
                .map(|(s, d)| s.inside_rounded(q, *d))
                .fold(f64::INFINITY, f64::min);
            let within = |s| geom2d::contains_point(s, q) == geom2d::Containment::Inside;
            if !within(&plot) || deep.abs() < 1e-3 {
                continue;
            }
            assert_eq!(
                within(&out),
                deep > 0.0,
                "seed {seed}, case {case}: {q:?} is {deep} m inside the moved lines\n\
                 {region:?}\n{d:?}"
            );
            if deep > 0.0 { kept += 1 } else { cut += 1 }
        }
    }
    assert!(
        plots >= 150 && cut > 40_000 && kept > 20_000,
        "seed {seed}: {plots} plots, {cut} points cut, {kept} kept"
    );
}

/// The same plot and setbacks turned by `turn` radians about the origin, drawn the other way
/// round when `reversed`, and starting `shift` corners later.
fn seen(
    region: &geom2d::Region,
    d: &[f64],
    turn: f64,
    reversed: bool,
    shift: usize,
) -> (geom2d::Region, Vec<f64>) {
    let (v, n) = (region.outer().vertices(), d.len());
    let (s, c) = turn.sin_cos();
    let (mut out, mut dist) = (Vec::with_capacity(n), Vec::with_capacity(n));
    for j in (0..n).map(|j| (j + shift) % n) {
        // The corner, the edge that leaves it in this order, and that edge's direction.
        let (at, edge, sign) = if reversed {
            ((n - j) % n, n - 1 - j, -1.0)
        } else {
            (j, j, 1.0)
        };
        let (x, y) = (v[at].x, v[at].y);
        out.push(geom2d::Vertex::new(
            c * x - s * y,
            s * x + c * y,
            sign * v[edge].bulge,
        ));
        dist.push(d[edge]);
    }
    (geom2d::Region::new(geom2d::Outline::new(out), vec![]), dist)
}

/// The least and the greatest area over 24 headings, both windings and every start corner.
fn areas_seen(region: &geom2d::Region, d: &[f64]) -> (f64, f64) {
    let (mut least, mut most) = (f64::INFINITY, 0.0_f64);
    for k in 0..24 {
        for reversed in [false, true] {
            for shift in 0..d.len() {
                let turn = f64::from(k) * std::f64::consts::TAU / 24.0;
                let (r, d) = seen(region, d, turn, reversed, shift);
                let area = geom2d::area(&set_back(&r, &d));
                (least, most) = (least.min(area), most.max(area));
            }
        }
    }
    (least, most)
}

#[test]
fn offset_per_edge_a_rounding_after_a_short_level_side_is_cut_on_every_heading() {
    // Second review (2026-12-25). The south-east corner of 20 × 15 is rounded at 1.5 m and the
    // last 0.5 m of the south side is an edge of its own with no setback. By hand the moved line
    // y = 3 meets the east side above the rounding: 20 × 12 = 240. The same with that short
    // side falling, or the arc's end, by 4 mm.
    for low in [0.0, -0.004] {
        let bulge = 22.5_f64.to_radians().tan();
        let region = geom2d::Region::new(
            geom2d::Outline::new(vec![
                geom2d::Vertex::line(0.0, 0.0),
                geom2d::Vertex::line(18.0, 0.0),
                geom2d::Vertex::new(18.5, low, bulge),
                geom2d::Vertex::line(20.0, 1.5 + low),
                geom2d::Vertex::line(20.0, 15.0),
                geom2d::Vertex::line(0.0, 15.0),
            ]),
            vec![],
        );
        let (least, most) = areas_seen(&region, &[3.0, 0.0, 0.0, 0.0, 0.0, 0.0]);
        close(&format!("least, {low}"), 240.0, least, 1e-5);
        close(&format!("most, {low}"), 240.0, most, 1e-5);
    }
}

#[test]
fn offset_per_edge_a_jog_is_not_followed_past_its_inward_bend_on_any_heading() {
    // Second review (2026-12-25). The south side, 20 m with a setback of 3, jogs up 0.586 m by
    // two arcs of 1 m radius and 45°, then runs 40 m level, or rising 0.5°, with none.
    // By hand, level: the plot is 61.4142 × 25 − 40 × 0.585786 − 1.414214 × 0.292893 (the two
    // arcs' segments cancel) = 1511.510. The cut takes 20 × 3 = 60, and beyond the end up to
    // the middle of the S the triangle (20,0) (20.7071,0.2929) (20,3), 1.0607, and the arc's
    // segment (π/4 − sin 45°)/2 = 0.0391: 1450.410 is left. The S must turn back by more than
    // 2.56° to count as an inward bend, so the cut takes up to 0.1 m² more.
    // The jog is drawn as arcs, and as 40 straight sides turning by 2.25° each.
    let (r2, bulge) = (
        std::f64::consts::FRAC_1_SQRT_2,
        11.25_f64.to_radians().tan(),
    );
    let (mx, my) = (20.0 + r2, 1.0 - r2);
    let (ex, ey) = (20.0 + 2.0 * r2, 2.0 - 2.0 * r2);
    for degrees in [0.0, 0.5_f64] {
        let rise = 40.0 * degrees.to_radians().tan();
        let far = [(ex + 40.0, ey + rise), (ex + 40.0, 25.0), (0.0, 25.0)];
        let mut arcs = vec![
            geom2d::Vertex::line(0.0, 0.0),
            geom2d::Vertex::new(20.0, 0.0, bulge),
            geom2d::Vertex::new(mx, my, -bulge),
            geom2d::Vertex::line(ex, ey),
        ];
        let mut sides = vec![geom2d::Vertex::line(0.0, 0.0)];
        let angle = |k: i32| (2.25 * f64::from(k)).to_radians();
        sides.extend(
            (0..20).map(|k| geom2d::Vertex::line(20.0 + angle(k).sin(), 1.0 - angle(k).cos())),
        );
        sides.extend(
            (0..=20)
                .rev()
                .map(|k| geom2d::Vertex::line(ex - angle(k).sin(), ey - 1.0 + angle(k).cos())),
        );
        for v in [&mut arcs, &mut sides] {
            v.extend(far.iter().map(|&(x, y)| geom2d::Vertex::line(x, y)));
            let region = geom2d::Region::new(geom2d::Outline::new(v.clone()), vec![]);
            let mut d = vec![0.0; v.len()];
            d[0] = 3.0;
            let (least, most) = areas_seen(&region, &d);
            let what = format!("{} corners, {degrees}°: {least} to {most}", v.len());
            let want = 1450.410 - 40.0 * rise / 2.0;
            assert!(most - least < 1e-5, "{what}");
            assert!(
                least > want - 0.1 && most < want + 0.01,
                "{what}, by hand {want}"
            );
        }
    }
}

/// A plot of square and nearly square corners, with sides a hair off level: a south side in
/// steps and jogs, where a rule decided by rounding would swing.
fn stepped_plot(rng: &mut geom2d::testkit::Rng) -> geom2d::Region {
    let (mut x, mut y) = (0.0, 0.0);
    let mut v = vec![geom2d::Vertex::line(x, y)];
    for _ in 0..rng.int(2, 6) {
        let lean = if rng.chance(0.5) {
            0.0
        } else {
            rng.range(-0.04, 0.04)
        };
        let run = rng.range(0.3, 8.0);
        (x, y) = (x + run, y + run * lean);
        v.push(geom2d::Vertex::line(x, y));
        let up = rng.range(0.2, 2.0);
        match rng.int(0, 3) {
            0 => {
                (x, y) = (x + up * lean, y + up);
                v.push(geom2d::Vertex::line(x, y));
            }
            1 => {
                // A quarter circle, tangent when the side is level.
                v.last_mut().expect("a corner").bulge = 22.5_f64.to_radians().tan();
                (x, y) = (x + up, y + up);
                v.push(geom2d::Vertex::line(x, y));
            }
            2 => {
                // An S of two arcs of 45°.
                let b = 11.25_f64.to_radians().tan();
                let (h, w) = (up * 0.292_893_218_8, up * std::f64::consts::FRAC_1_SQRT_2);
                v.last_mut().expect("a corner").bulge = b;
                v.push(geom2d::Vertex::new(x + w, y + h, -b));
                (x, y) = (x + 2.0 * w, y + 2.0 * h);
                v.push(geom2d::Vertex::line(x, y));
            }
            _ => {}
        }
    }
    let (east, north) = (x + rng.range(1.0, 10.0), y + rng.range(6.0, 20.0));
    v.push(geom2d::Vertex::line(east, y));
    v.push(geom2d::Vertex::line(east, north));
    v.push(geom2d::Vertex::line(0.0, north));
    geom2d::Region::new(geom2d::Outline::new(v), vec![])
}

#[test]
fn offset_per_edge_does_not_depend_on_heading_winding_or_start_corner() {
    let seed = geom2d::testkit::seed(
        "offset_per_edge_does_not_depend_on_heading_winding_or_start_corner",
        0xB02_6225,
    );
    let mut rng = geom2d::testkit::Rng::new(seed);
    let mut plots = [0; 3];
    for case in 0..900 {
        let kind = case % 3;
        let region = match kind {
            0 => Some(stepped_plot(&mut rng)),
            _ => {
                let arcs = if kind == 1 { 0 } else { rng.int(1, 3) };
                random_plot(&mut rng, arcs).map(|(region, _, _)| region)
            }
        };
        let Some((region, plot)) = region.and_then(|r| {
            let s = geom2d::Shape::from_region(r.clone()).ok()?;
            Some((r, s))
        }) else {
            continue;
        };
        let b = geom2d::bounds(&plot).expect("bounds");
        let across = (b.max.x - b.min.x).min(b.max.y - b.min.y);
        let d: Vec<f64> = (0..region.outer().len())
            .map(|_| {
                if rng.chance(0.4) {
                    0.0
                } else {
                    rng.range(0.01, 0.3) * across
                }
            })
            .collect();
        let want = geom2d::area(&set_back(&region, &d));
        plots[kind] += 1;
        for _ in 0..4 {
            let turn = if rng.chance(0.3) {
                std::f64::consts::FRAC_PI_2
            } else {
                rng.range(0.0, std::f64::consts::TAU)
            };
            let (reversed, shift) = (rng.chance(0.5), rng.int(0, d.len() - 1));
            let (r, e) = seen(&region, &d, turn, reversed, shift);
            let got = geom2d::area(&set_back(&r, &e));
            assert!(
                (got - want).abs() <= 1e-6 * geom2d::area(&plot),
                "seed {seed}, case {case}: {want} m² as drawn, {got} m² turned by {turn}, \
                 reversed {reversed}, shifted {shift}\n{region:?}\n{d:?}"
            );
        }
    }
    assert!(
        plots.iter().all(|k| *k >= 200),
        "seed {seed}: {plots:?} plots"
    );
}

/// The distance from `q` to the nearest point of a straight-sided outline.
fn to_outline(region: &geom2d::Region, q: Point2) -> f64 {
    region
        .outer()
        .edges()
        .map(|e| {
            let (tx, ty) = (e.end.x - e.start.x, e.end.y - e.start.y);
            let (qx, qy) = (q.x - e.start.x, q.y - e.start.y);
            let s = ((qx * tx + qy * ty) / (tx * tx + ty * ty)).clamp(0.0, 1.0);
            (qx - s * tx).hypot(qy - s * ty)
        })
        .fold(f64::INFINITY, f64::min)
}

#[test]
fn offset_per_edge_a_neighbour_falling_below_the_line_with_its_own_setback_is_left_to_it() {
    // Pull request 244, crosscheck case 602: the side south of (-10.3,-12.3), and the one before
    // it, which falls 0.6° below its line and then bends 6° away, both have the setback d. The
    // land past the corner is the neighbour's to cut: the point below lies further than d from
    // the whole outline, so every inward offset by d keeps it.
    let d = 3.145_469_818_311_527_3;
    let region = plot_of(&[
        (-11.841_349_244_754_46, -7.614_373_543_263_868),
        (-11.030_205_639_195_993, -10.527_097_727_813_947),
        (-10.306_127_602_735_716, -12.346_654_183_512_03),
        (-9.237_933_212_326_55, -15.115_556_898_994_669),
        (5.0, -15.0),
        (5.0, 2.0),
        (-11.0, 2.0),
    ]);
    let q = Point2::new(-7.845, -10.0);
    assert!(
        to_outline(&region, q) > d + 1e-3,
        "{}",
        to_outline(&region, q)
    );
    let out = set_back(&region, &[d; 7]);
    assert_eq!(geom2d::contains_point(&out, q), geom2d::Containment::Inside);
}

#[test]
fn offset_per_edge_with_one_setback_all_round_is_the_uniform_mitre_offset() {
    // D-029: with one distance on every edge the setback is the mitre offset inward, whose code
    // shares only the overlay with it. Straight plots, jagged and stepped; within 1e-3 m², as
    // the slow crosscheck with Clipper2 allows.
    let seed = geom2d::testkit::seed(
        "offset_per_edge_with_one_setback_all_round_is_the_uniform_mitre_offset",
        0xB02_6302,
    );
    let mut rng = geom2d::testkit::Rng::new(seed);
    let mut plots = 0;
    for case in 0..3000 {
        let region = if case % 2 == 0 {
            let mut r = stepped_plot(&mut rng);
            let v = r.outer().vertices().iter();
            let v = v.map(|v| geom2d::Vertex::line(v.x, v.y)).collect();
            r = geom2d::Region::new(geom2d::Outline::new(v), vec![]);
            Some(r)
        } else {
            random_plot(&mut rng, 0).map(|(region, _, _)| region)
        };
        let Some(region) = region else { continue };
        let Ok(plot) = geom2d::Shape::from_region(region.clone()) else {
            continue;
        };
        let b = geom2d::bounds(&plot).expect("bounds");
        let across = (b.max.x - b.min.x).min(b.max.y - b.min.y);
        let d = rng.range(0.01, 0.3) * across;
        let got = geom2d::area(&set_back(&region, &vec![d; region.outer().len()]));
        let uniform = geom2d::offset(&plot, -d, geom2d::Join::Mitre).expect("an offset");
        let want = geom2d::area(&uniform);
        plots += 1;
        assert!(
            (got - want).abs() <= 1e-3,
            "seed {seed}, case {case}, setback {d}: {got} m², uniform {want} m²\n{region:?}"
        );
    }
    assert!(plots > 2000, "seed {seed}: {plots} plots");
}
