//! V2: every row of table 8.2, uniform offsets with mitre and round joins, growing and
//! shrinking. Expected areas are the formulas of the specification, from the fixture file.

mod common;

use common::{close, fixtures, id, joins, num, rows, shape};
use geom2d::tolerance::AREA;

#[test]
fn offset_uniform_every_row_of_table_8_2() {
    let f = fixtures();
    for row in rows(&f, "offsets") {
        let s = shape(&f, row["shape"].as_str().unwrap());
        for join in joins(row) {
            let what = format!("{} {join:?}", id(row));
            let out = geom2d::offset(&s, num(row, "distance"), join)
                .unwrap_or_else(|e| panic!("{what}: {e}"));
            close(
                &format!("{what} area"),
                num(row, "area"),
                geom2d::area(&out),
                AREA,
            );
            assert_eq!(
                out.regions().len() as f64,
                num(row, "regions"),
                "{what}: regions"
            );
            for region in out.regions() {
                assert_eq!(geom2d::validate(region), Ok(()), "{what}: result is valid");
            }
        }
    }
}

#[test]
fn offset_uniform_by_zero_is_the_same_shape() {
    let f = fixtures();
    for name in ["F1", "F4", "F7"] {
        let s = shape(&f, name);
        for join in [geom2d::Join::Mitre, geom2d::Join::Round] {
            let out = geom2d::offset(&s, 0.0, join).unwrap();
            assert_eq!(out, s, "{name} {join:?}");
        }
    }
}

#[test]
fn offset_uniform_distance_not_finite_is_refused() {
    let f = fixtures();
    let s = shape(&f, "F1");
    for d in [f64::NAN, f64::INFINITY] {
        let err = geom2d::offset(&s, d, geom2d::Join::Mitre).unwrap_err();
        assert_eq!(err.code, geom2d::ErrorCode::NotFinite);
    }
}

#[test]
fn offset_uniform_mitre_beyond_the_limit_is_cut_square() {
    // A thin triangle whose tip angle is 2·atan(1/20) ≈ 5.7°. The mitre at the tip would reach
    // 1/sin(2.86°) ≈ 20 times the distance, beyond the limit of 4, so the tip is cut square:
    // at the distance d from the tip, across the bisector. Tip at (40,0), base x = 0, half
    // height 2. Grown by d = 1: the cut lies on x = 41, between the moved sides
    // y = ±(2 − x/20 + 1/cos(atan(1/20))), so its half length is 2 − 41/20 + √(1 + 1/400).
    let tri = geom2d::Shape::from_region(geom2d::Region::new(
        geom2d::Outline::new(vec![
            geom2d::Vertex::line(0.0, -2.0),
            geom2d::Vertex::line(40.0, 0.0),
            geom2d::Vertex::line(0.0, 2.0),
        ]),
        vec![],
    ))
    .unwrap();
    let out = geom2d::offset(&tri, 1.0, geom2d::Join::Mitre).unwrap();
    let b = geom2d::bounds(&out).unwrap();
    close("tip cut at x", 41.0, b.max.x, 1e-9);
    let half = 2.0 - 41.0 / 20.0 + (1.0f64 + 1.0 / 400.0).sqrt();
    let cut: Vec<_> = out.regions()[0]
        .outer()
        .vertices()
        .iter()
        .filter(|v| (v.x - 41.0).abs() < 1e-9)
        .map(|v| v.y)
        .collect();
    assert_eq!(cut.len(), 2, "two vertices on the cut: {cut:?}");
    close("cut half length", half, cut[0].abs(), 1e-9);
    close("cut half length", half, cut[1].abs(), 1e-9);
}

#[test]
fn offset_uniform_mitre_of_a_far_reaching_arc_shape_finishes() {
    // Defect found by the random run (seed 0xB02_0010, case 995): a shape reaching
    // x = 1e7 m, with arcs of radius about 5e6 m, flattened at 1e-5 m for the mitre fallback
    // into 1.38 million chords. Every chord corner of the concave arc made a loop back through
    // its vertex, and removing 700,000 loops took minutes. Now it finishes in about a second.
    // Growing a shape must keep every one of its vertices inside the result. This shape's far
    // corner lies at the coordinate limit, 1e7 m, so its grown corner lies 44 m beyond it:
    // since every result is checked (D-028), that is refused with `Unsupported`, naming the
    // limit. The shape nudged 100 m back from the limit is grown, vertices inside.
    let v = [
        (47.2670473571267, -24.678654339727824, 0.8713320866548646),
        (10000000.0, 9.804740602261766, -0.7602459596076306),
        (42.0373084095515, 36.36780109062825, 0.2793754265828956),
        (-29.092600972642323, 15.763446178587344, 0.0),
        (-7.858251187046029, -10.062317721859479, 0.0),
    ];
    let s = geom2d::Shape::from_region(geom2d::Region::new(
        geom2d::Outline::new(
            v.iter()
                .map(|&(x, y, b)| geom2d::Vertex::new(x, y, b))
                .collect(),
        ),
        vec![],
    ))
    .unwrap();
    let start = std::time::Instant::now();
    let e = geom2d::offset(&s, 39.741383780955886, geom2d::Join::Mitre).unwrap_err();
    println!("took {:.2} s", start.elapsed().as_secs_f64());
    assert_eq!(e.code, geom2d::ErrorCode::Unsupported, "{e}");
    assert!(e.message.contains("coordinate limit"), "{e}");
    let v = v.map(|(x, y, b)| (if x > 1e6 { x - 100.0 } else { x }, y, b));
    let s = geom2d::Shape::from_region(geom2d::Region::new(
        geom2d::Outline::new(
            v.iter()
                .map(|&(x, y, b)| geom2d::Vertex::new(x, y, b))
                .collect(),
        ),
        vec![],
    ))
    .unwrap();
    let start = std::time::Instant::now();
    let out = geom2d::offset(&s, 39.741383780955886, geom2d::Join::Mitre).unwrap();
    println!("took {:.2} s", start.elapsed().as_secs_f64());
    for &(x, y, _) in &v {
        assert_eq!(
            geom2d::contains_point(&out, geom2d::Point2::new(x, y)),
            geom2d::Containment::Inside,
            "vertex ({x}, {y}) must lie inside the grown shape"
        );
    }
}

#[test]
fn offset_uniform_mitre_results_are_valid_or_refused() {
    // Review finding, 2026-12-08: on random jagged shapes with arcs, shrinking by a tenth of
    // the width gave self-crossing results (seed 12345: cases 362, 548, 816 and 826) and one
    // region inside another (case 585). Every mitre result must be valid, or be refused with
    // `Unsupported`.
    let seed = geom2d::testkit::seed("offset_uniform_mitre_results_are_valid_or_refused", 12345);
    let mut rng = geom2d::testkit::Rng::new(seed);
    for case in 0..1_000 {
        let s = geom2d::testkit::random_shape(&mut rng, geom2d::Point2::new(0.0, 0.0));
        let b = geom2d::bounds(&s).unwrap();
        let across = (b.max.x - b.min.x).min(b.max.y - b.min.y);
        match geom2d::offset(&s, -0.1 * across, geom2d::Join::Mitre) {
            Ok(out) => {
                for r in out.regions() {
                    assert_eq!(geom2d::validate(r), Ok(()), "seed {seed}, case {case}");
                }
                let rs = out.regions();
                for i in 0..rs.len() {
                    for j in i + 1..rs.len() {
                        let (a, c) = (
                            geom2d::Shape::from_region(rs[i].clone()).unwrap(),
                            geom2d::Shape::from_region(rs[j].clone()).unwrap(),
                        );
                        let common = geom2d::area(&geom2d::intersection(&a, &c).unwrap());
                        assert!(
                            common <= AREA,
                            "seed {seed}, case {case}: regions {i} and {j} overlap"
                        );
                    }
                }
            }
            Err(e) => assert_eq!(
                e.code,
                geom2d::ErrorCode::Unsupported,
                "seed {seed}, case {case}: {e}"
            ),
        }
    }
}

#[test]
fn offset_uniform_round_shrink_to_a_sliver_does_not_panic() {
    // Defect found by `just check` (cross-check seed 0xB02_0008, case 1270): this straight
    // 24-sided shape shrunk by 2.433 m with round corners tripped an internal debug assertion
    // of cavalier_contours (pline_view.rs:353), a panic in test builds only. The optimised
    // build agreed with Clipper2 on this case. The result must be valid, or refused.
    let v = [
        (1.1550396691763039, -3.36958195095435),
        (1.1763333830689298, -1.5524100852628375),
        (1.5206633105932639, -1.2462277392859349),
        (3.907705403061974, -1.6024015106187643),
        (3.4022092516456373, -0.450355860154743),
        (1.8418552563706692, 0.182553787545182),
        (3.6691878513168317, 1.511913353659),
        (2.5847133968018947, 1.9327617184436212),
        (1.8610401548345776, 2.5020206892741057),
        (1.3300708928308973, 2.808545426105563),
        (0.5742713683304612, 3.0918575795534773),
        (-0.25804384932951285, 2.439271627151246),
        (-1.0642465168573891, 2.630204874614101),
        (-2.4396199739530693, 3.2861014411180305),
        (-1.9089819378806725, 1.6474703384874376),
        (-3.168792433138308, 1.2237650828609627),
        (-3.318850911322095, 0.39405775992593295),
        (-2.1150809792491496, -0.16962726489840033),
        (-1.9875033686512265, -0.7862134338240149),
        (-1.3975761156544355, -1.1362482534720866),
        (-2.648038892730074, -3.353044894351974),
        (-1.1854851528785388, -2.5958648566389937),
        (-0.4979500317608646, -2.642406504750156),
        (0.40516216538797184, -2.6323071765707517),
    ];
    let s = geom2d::Shape::from_region(geom2d::Region::new(
        geom2d::Outline::new(v.iter().map(|&(x, y)| geom2d::Vertex::line(x, y)).collect()),
        vec![],
    ))
    .unwrap();
    match geom2d::offset(&s, -2.433334287006593, geom2d::Join::Round) {
        Ok(out) => {
            for r in out.regions() {
                assert_eq!(geom2d::validate(r), Ok(()));
            }
        }
        Err(e) => assert_eq!(e.code, geom2d::ErrorCode::Unsupported, "{e}"),
    }
}
