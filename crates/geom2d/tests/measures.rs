//! V1: measures of every fixture in table 8.1, and the centroid, bounds, containment and
//! distance fixtures of section 8.6. Expected values come from `derive_expected.py`, whose
//! formulas are written beside each value in the fixture file and the specification.

mod common;

use common::{close, close_point, fixtures, id, num, pt, rows, shape};
use geom2d::tolerance::{AREA, LENGTH};
use geom2d::{Containment, Point2};

#[test]
fn measures_area_and_perimeter_of_every_fixture() {
    let f = fixtures();
    for row in rows(&f, "measures") {
        let s = shape(&f, id(row));
        close(
            &format!("{} area", id(row)),
            num(row, "area"),
            geom2d::area(&s),
            AREA,
        );
        close(
            &format!("{} perimeter", id(row)),
            num(row, "perimeter"),
            geom2d::perimeter(&s),
            LENGTH,
        );
    }
}

#[test]
fn measures_sides_and_angles_of_the_five_sided_plot() {
    let f = fixtures();
    let s = shape(&f, "F5");
    let region = &s.regions()[0];
    // Normalised, the outline starts at (0,0) and runs counter-clockwise, as in the fixture.
    let edges: Vec<_> = region.outer().edges().collect();
    for (i, side) in f["f5_sides"].as_array().unwrap().iter().enumerate() {
        close(
            &format!("F5 side {i}"),
            side.as_f64().unwrap(),
            edges[i].length(),
            LENGTH,
        );
    }
    // Interior angle at vertex k + 1, from the directions of edges k and k + 1.
    for (k, angle) in f["f5_angles_from_vertex_1"]
        .as_array()
        .unwrap()
        .iter()
        .enumerate()
    {
        let (a, b) = (edges[k], edges[(k + 1) % edges.len()]);
        let back = geom2d::math::atan2(a.start.y - a.end.y, a.start.x - a.end.x);
        let on = geom2d::math::atan2(b.end.y - b.start.y, b.end.x - b.start.x);
        let interior = geom2d::math::wrap_tau(back - on).to_degrees();
        close(
            &format!("F5 angle at vertex {}", k + 1),
            angle.as_f64().unwrap(),
            interior,
            1e-9,
        );
    }
}

#[test]
fn measures_centroid_of_the_fixtures() {
    let f = fixtures();
    for row in rows(&f, "centroids") {
        let s = shape(&f, row["shape"].as_str().unwrap());
        let c = geom2d::centroid(&s).unwrap_or_else(|| panic!("{}: no centroid", id(row)));
        close_point(id(row), pt(row, "point"), c, LENGTH);
    }
}

#[test]
fn measures_centroid_of_an_empty_shape_is_none() {
    assert_eq!(geom2d::centroid(&geom2d::Shape::empty()), None);
    assert_eq!(geom2d::bounds(&geom2d::Shape::empty()), None);
}

#[test]
fn measures_bounds_include_arc_bulges() {
    let f = fixtures();
    for row in rows(&f, "bounds") {
        let s = shape(&f, row["shape"].as_str().unwrap());
        let b = geom2d::bounds(&s).unwrap_or_else(|| panic!("{}: no bounds", id(row)));
        close_point(&format!("{} min", id(row)), pt(row, "min"), b.min, LENGTH);
        close_point(&format!("{} max", id(row)), pt(row, "max"), b.max, LENGTH);
    }
}

#[test]
fn measures_contains_point() {
    let f = fixtures();
    for row in rows(&f, "contains_point") {
        let s = shape(&f, row["shape"].as_str().unwrap());
        let expected = match row["expected"].as_str().unwrap() {
            "inside" => Containment::Inside,
            "boundary" => Containment::Boundary,
            _ => Containment::Outside,
        };
        assert_eq!(
            geom2d::contains_point(&s, pt(row, "point")),
            expected,
            "{}",
            id(row)
        );
    }
}

#[test]
fn measures_contains_shape() {
    let f = fixtures();
    for row in rows(&f, "contains_shape") {
        let a = shape(&f, row["outer"].as_str().unwrap());
        let b = shape(&f, row["inner"].as_str().unwrap());
        assert_eq!(
            geom2d::contains_shape(&a, &b),
            row["expected"].as_bool().unwrap(),
            "{}",
            id(row)
        );
    }
}

#[test]
fn measures_distance_to_the_boundary() {
    let f = fixtures();
    for row in rows(&f, "distance") {
        let s = shape(&f, row["shape"].as_str().unwrap());
        close(
            id(row),
            num(row, "expected"),
            geom2d::distance(pt(row, "point"), &s),
            LENGTH,
        );
    }
}

#[test]
fn measures_point_that_is_not_finite_is_outside() {
    let f = fixtures();
    let s = shape(&f, "F1");
    assert_eq!(
        geom2d::contains_point(&s, Point2::new(f64::NAN, 5.0)),
        Containment::Outside
    );
    assert!(geom2d::distance(Point2::new(f64::INFINITY, 5.0), &s).is_nan());
}

#[test]
fn normalise_keeps_area_within_the_area_tolerance_on_a_long_edge() {
    // Review finding A1 (B0.2 verification). A 1000 m × 10 m rectangle whose 1000 m edge has
    // a middle vertex 0.9e-6 m off the line: within the length tolerance of the line, but
    // removing it loses the triangle 1000 × 0.9e-6 / 2 = 4.5e-4 m², 450 times the area
    // tolerance. Expected area: 1000 × 10 + 4.5e-4 = 10000.00045 m², kept within 1e-6 m².
    let r = geom2d::Region::new(
        geom2d::Outline::new(vec![
            geom2d::Vertex::line(0.0, 0.0),
            geom2d::Vertex::line(500.0, -0.9e-6),
            geom2d::Vertex::line(1000.0, 0.0),
            geom2d::Vertex::line(1000.0, 10.0),
            geom2d::Vertex::line(0.0, 10.0),
        ]),
        vec![],
    );
    let n = geom2d::normalise(&r);
    let got = n.outer().signed_area().abs();
    let want = 1000.0 * 10.0 + 1000.0 * 0.9e-6 / 2.0;
    assert!((got - want).abs() <= 1e-6, "area {got}, expected {want}");
}
