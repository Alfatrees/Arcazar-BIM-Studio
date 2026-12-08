//! Check V15 of B0.2, the index part: requirement R14's budget for a nearest-point query
//! among 10,000 items, under 0.1 ms, measured natively. Exits with 1 when over budget.
//!
//! Run with `just bench` (or `cargo bench -p spatial`).

use std::hint::black_box;
use std::process::ExitCode;
use std::time::Instant;

use geom2d::testkit::Rng;
use geom2d::{Outline, Point2, Region, Shape, Vertex};
use spatial::SpatialIndex;

/// A star-shaped outline of `n` vertices about `centre`, radii between 0.8 and 1 times `r`.
fn star(rng: &mut Rng, centre: Point2, n: usize, r: f64) -> Shape {
    let vertices = (0..n)
        .map(|k| {
            let a = geom2d::math::TAU * k as f64 / n as f64;
            let radius = r * rng.range(0.8, 1.0);
            Vertex::line(
                centre.x + radius * geom2d::math::cos(a),
                centre.y + radius * geom2d::math::sin(a),
            )
        })
        .collect();
    Shape::from_region(Region::new(Outline::new(vertices), vec![])).unwrap()
}

fn main() -> ExitCode {
    let mut rng = Rng::new(0xB02_0016);
    // 10,000 items of 8 vertices, 2 to 5 m across, spread over 1 km square: a large site.
    let mut index = SpatialIndex::new();
    for item in 0..10_000u64 {
        let centre = Point2::new(rng.range(0.0, 1_000.0), rng.range(0.0, 1_000.0));
        let r = rng.range(1.0, 2.5);
        index.insert(item, &star(&mut rng, centre, 8, r));
    }
    let queries: Vec<Point2> = (0..10_000)
        .map(|_| Point2::new(rng.range(0.0, 1_000.0), rng.range(0.0, 1_000.0)))
        .collect();
    // Snapping radius of 5 m, wider than a typical on-screen snap.
    let mut batches: Vec<f64> = (0..11)
        .map(|_| {
            let t = Instant::now();
            for p in &queries {
                black_box(index.nearest(black_box(*p), 5.0));
            }
            t.elapsed().as_secs_f64() * 1e3 / queries.len() as f64
        })
        .collect();
    batches.sort_by(f64::total_cmp);
    let ms = batches[batches.len() / 2];
    let ok = ms < 0.1;
    println!(
        "nearest point among 10,000 items: median {ms:.5} ms per query, budget 0.1 ms: {}",
        if ok { "inside" } else { "OVER" }
    );
    if ok {
        ExitCode::SUCCESS
    } else {
        ExitCode::FAILURE
    }
}
