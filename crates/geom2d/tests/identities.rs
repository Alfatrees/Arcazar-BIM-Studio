//! V7: the boolean identities on 2,000 random pairs each, seed printed.
//!
//! area(a ∪ b) + area(a ∩ b) = area(a) + area(b); area(a − b) = area(a) − area(a ∩ b);
//! a ∪ b = b ∪ a; every result valid. Within 1e-6 m² relative to 1,000 m², that is
//! 1e-6 × max(1, area / 1,000). When a or b has arcs, both are first flattened at the
//! boolean tolerance and every area is taken from the flattened shapes (D-026).

mod common;

use common::close;
use geom2d::testkit::{self, Rng, random_point, random_shape};
use geom2d::tolerance::{AREA, BOOLEAN_SAGITTA};
use geom2d::{Point2, Shape};

const CASES: usize = 2_000;

fn tol(scale: f64) -> f64 {
    AREA * (scale / 1_000.0).max(1.0)
}

fn pair(rng: &mut Rng) -> (Shape, Shape) {
    let a = random_shape(rng, Point2::new(0.0, 0.0));
    let centre = random_point(rng, Point2::new(0.0, 0.0), 60.0);
    let b = random_shape(rng, centre);
    if a.has_arcs() || b.has_arcs() {
        (
            geom2d::flatten(&a, BOOLEAN_SAGITTA).unwrap(),
            geom2d::flatten(&b, BOOLEAN_SAGITTA).unwrap(),
        )
    } else {
        (a, b)
    }
}

fn valid(what: &str, s: &Shape) {
    for (i, region) in s.regions().iter().enumerate() {
        assert_eq!(
            geom2d::validate(region),
            Ok(()),
            "{what}: region {i} is valid"
        );
    }
}

#[test]
fn identities_union_plus_intersection_and_difference() {
    let seed = testkit::seed(
        "identities_union_plus_intersection_and_difference",
        0xB02_0007,
    );
    let mut rng = Rng::new(seed);
    for case in 0..CASES {
        let (a, b) = pair(&mut rng);
        let (aa, ab) = (geom2d::area(&a), geom2d::area(&b));
        let u = geom2d::union(&a, &b).unwrap_or_else(|e| panic!("case {case}: {e}"));
        let i = geom2d::intersection(&a, &b).unwrap_or_else(|e| panic!("case {case}: {e}"));
        let d = geom2d::difference(&a, &b).unwrap_or_else(|e| panic!("case {case}: {e}"));
        let (au, ai, ad) = (geom2d::area(&u), geom2d::area(&i), geom2d::area(&d));
        let t = tol(aa.max(ab));
        close(&format!("case {case}: ∪ + ∩"), aa + ab, au + ai, t);
        close(&format!("case {case}: −"), aa - ai, ad, t);
        valid(&format!("case {case} union"), &u);
        valid(&format!("case {case} intersection"), &i);
        valid(&format!("case {case} difference"), &d);
    }
}

#[test]
fn identities_union_is_symmetric() {
    let seed = testkit::seed("identities_union_is_symmetric", 0xB02_0017);
    let mut rng = Rng::new(seed);
    for case in 0..CASES {
        let (a, b) = pair(&mut rng);
        let ab = geom2d::union(&a, &b).unwrap_or_else(|e| panic!("case {case}: {e}"));
        let ba = geom2d::union(&b, &a).unwrap_or_else(|e| panic!("case {case}: {e}"));
        // The same area, and the same region in each place once normalised.
        close(
            &format!("case {case}: a ∪ b = b ∪ a"),
            geom2d::area(&ab),
            geom2d::area(&ba),
            tol(geom2d::area(&ab)),
        );
        assert_eq!(
            ab.regions().len(),
            ba.regions().len(),
            "case {case}: regions"
        );
        let sym = geom2d::difference(&ab, &ba).unwrap();
        assert!(
            geom2d::area(&sym) <= tol(geom2d::area(&ab)),
            "case {case}: (a ∪ b) − (b ∪ a) is empty"
        );
    }
}
