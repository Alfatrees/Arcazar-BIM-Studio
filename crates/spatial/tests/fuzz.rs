//! V10 for the spatial index (review finding A5, B0.2 verification): no function panics on
//! any input, including non-finite numbers. Random shapes are inserted and removed, and
//! 100,000 queries are made with points, radii and boxes drawn from ordinary values and
//! from NaN, infinities, zero and extremes.

use geom2d::Point2;
use geom2d::testkit::{self, Rng, random_shape};
use spatial::SpatialIndex;

fn value(rng: &mut Rng) -> f64 {
    match rng.int(0, 9) {
        0 => f64::NAN,
        1 => f64::INFINITY,
        2 => f64::NEG_INFINITY,
        3 => 0.0,
        4 => f64::MAX,
        5 => -f64::MIN_POSITIVE,
        _ => rng.range(-200.0, 200.0),
    }
}

#[test]
fn fuzz_spatial_index_queries_do_not_panic() {
    let seed = testkit::seed("fuzz_spatial_index_queries_do_not_panic", 0xB02_0019);
    let mut rng = Rng::new(seed);
    let mut index = SpatialIndex::new();
    for item in 0..200u64 {
        let centre = Point2::new(rng.range(-100.0, 100.0), rng.range(-100.0, 100.0));
        index.insert(item, &random_shape(&mut rng, centre));
    }
    for _ in 0..100_000 {
        match rng.int(0, 9) {
            0 => {
                let _ = index.remove(rng.int(0, 250) as u64);
            }
            1 => {
                let centre = Point2::new(rng.range(-100.0, 100.0), rng.range(-100.0, 100.0));
                index.insert(rng.int(0, 250) as u64, &random_shape(&mut rng, centre));
            }
            2..=5 => {
                let p = Point2::new(value(&mut rng), value(&mut rng));
                let _ = index.nearest(p, value(&mut rng));
            }
            _ => {
                let a = Point2::new(value(&mut rng), value(&mut rng));
                let b = Point2::new(value(&mut rng), value(&mut rng));
                let _ = index.within(a, b);
            }
        }
    }
}
