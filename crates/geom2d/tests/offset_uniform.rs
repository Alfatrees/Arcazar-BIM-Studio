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
                geom2d::area(&out.shape),
                AREA,
            );
            assert_eq!(
                out.shape.regions().len() as f64,
                num(row, "regions"),
                "{what}: regions"
            );
            for region in out.shape.regions() {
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
            assert_eq!(out.shape, s, "{name} {join:?}");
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
    let b = geom2d::bounds(&out.shape).unwrap();
    close("tip cut at x", 41.0, b.max.x, 1e-9);
    let half = 2.0 - 41.0 / 20.0 + (1.0f64 + 1.0 / 400.0).sqrt();
    let cut: Vec<_> = out.shape.regions()[0]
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
    // Growing a shape must keep every one of its vertices inside the result.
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
    let out = geom2d::offset(&s, 39.741383780955886, geom2d::Join::Mitre).unwrap();
    println!(
        "took {:.2} s, fallback {}",
        start.elapsed().as_secs_f64(),
        out.fallback
    );
    for &(x, y, _) in &v {
        assert_eq!(
            geom2d::contains_point(&out.shape, geom2d::Point2::new(x, y)),
            geom2d::Containment::Inside,
            "vertex ({x}, {y}) must lie inside the grown shape"
        );
    }
}
