//! V9: triangles cover the shape. Their areas add up to the shape's area within the area
//! tolerance (to the flattened shape's area when it has arcs), no triangle is inverted, and
//! no triangle's centre lies in a hole. Fixtures and 2,000 random shapes, seed printed.

mod common;

use common::{close, fixtures, rows, shape};
use geom2d::testkit::{self, Rng, random_shape};
use geom2d::tolerance::{AREA, DISPLAY_SAGITTA};
use geom2d::{Containment, Mesh2, Point2, Shape};

fn check(what: &str, s: &Shape, mesh: &Mesh2) {
    let flat = geom2d::flatten(s, DISPLAY_SAGITTA).unwrap();
    let expected = geom2d::area(&flat);
    let mut sum = 0.0;
    for (k, t) in mesh.triangles.iter().enumerate() {
        let [a, b, c] = t.map(|i| mesh.positions[i as usize]);
        let twice = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
        assert!(
            twice > 0.0,
            "{what}: triangle {k} is inverted or flat: {a:?} {b:?} {c:?}"
        );
        sum += twice / 2.0;
        let centre = Point2::new((a.x + b.x + c.x) / 3.0, (a.y + b.y + c.y) / 3.0);
        assert_ne!(
            geom2d::contains_point(&flat, centre),
            Containment::Outside,
            "{what}: triangle {k} centre outside or in a hole"
        );
    }
    close(
        &format!("{what}: sum of triangles"),
        expected,
        sum,
        AREA * (expected / 1_000.0).max(1.0),
    );
}

#[test]
fn triangulate_every_fixture_shape() {
    let f = fixtures();
    for row in rows(&f, "measures") {
        let name = row["id"].as_str().unwrap();
        let s = shape(&f, name);
        let mesh =
            geom2d::triangulate(&s, DISPLAY_SAGITTA).unwrap_or_else(|e| panic!("{name}: {e}"));
        check(name, &s, &mesh);
        if !s.has_arcs() {
            close(
                &format!("{name}: equals area"),
                geom2d::area(&s),
                geom2d::area(&geom2d::flatten(&s, DISPLAY_SAGITTA).unwrap()),
                AREA,
            );
        }
    }
}

#[test]
fn triangulate_random_shapes() {
    let seed = testkit::seed("triangulate_random_shapes", 0xB02_0009);
    let mut rng = Rng::new(seed);
    for case in 0..2_000 {
        let s = random_shape(&mut rng, Point2::new(0.0, 0.0));
        let mesh =
            geom2d::triangulate(&s, DISPLAY_SAGITTA).unwrap_or_else(|e| panic!("case {case}: {e}"));
        check(&format!("case {case}"), &s, &mesh);
    }
}

#[test]
fn triangulate_flatten_keeps_every_point_within_the_sagitta() {
    // F6, radius 5, flattened at 1e-3 m: every chord's middle is within 1e-3 m of the circle,
    // and every vertex lies on it.
    let f = fixtures();
    let flat = geom2d::flatten(&shape(&f, "F6"), DISPLAY_SAGITTA).unwrap();
    for e in flat.edges() {
        assert!(!e.is_arc());
        for p in [e.start, e.midpoint()] {
            let r = geom2d::math::dist(p, Point2::new(0.0, 0.0));
            assert!(
                (5.0 - DISPLAY_SAGITTA - 1e-9..=5.0 + 1e-9).contains(&r),
                "point at radius {r}"
            );
        }
    }
}

#[test]
fn triangulate_bad_sagitta_is_refused() {
    let f = fixtures();
    let s = shape(&f, "F6");
    assert_eq!(
        geom2d::triangulate(&s, f64::NAN).unwrap_err().code,
        geom2d::ErrorCode::NotFinite
    );
    assert_eq!(
        geom2d::triangulate(&s, 0.0).unwrap_err().code,
        geom2d::ErrorCode::Unsupported
    );
    assert_eq!(
        geom2d::flatten(&s, -1.0).unwrap_err().code,
        geom2d::ErrorCode::Unsupported
    );
}

#[test]
fn flatten_refuses_a_sagitta_it_cannot_keep() {
    // Review finding A2 (B0.2 verification). Points closer than the length tolerance,
    // 1e-6 m, are the same point, so a sagitta below it cannot be kept: a circle of radius
    // 1000 m flattened at 1e-8 m came back with a chord 6.76e-6 m from the arc. Such a
    // sagitta is refused with `Unsupported`; at the length tolerance itself it is kept.
    let circle = geom2d::Shape::from_region(geom2d::Region::new(
        geom2d::Outline::new(vec![
            geom2d::Vertex::new(1000.0, 0.0, 1.0),
            geom2d::Vertex::new(-1000.0, 0.0, 1.0),
        ]),
        vec![],
    ))
    .unwrap();
    assert_eq!(
        geom2d::flatten(&circle, 1e-8).unwrap_err().code,
        geom2d::ErrorCode::Unsupported
    );
    assert!(geom2d::flatten(&circle, geom2d::tolerance::LENGTH).is_ok());
}
