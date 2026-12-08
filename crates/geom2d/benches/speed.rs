//! Check V15 of B0.2, the geometry part: requirement R14's speed budgets, measured natively.
//! Exits with 1 when a median is over its budget, so the pipeline's Speed job fails.
//!
//! - Setback of a 50-vertex plot: under 1 ms.
//! - Union of two 1,000-vertex shapes: under 50 ms.
//!
//! Run with `just bench` (or `cargo bench -p geom2d`).

use std::hint::black_box;
use std::process::ExitCode;
use std::time::Instant;

use geom2d::testkit::Rng;
use geom2d::{Outline, Point2, Region, Shape, Vertex};

/// A star-shaped outline of `n` vertices about `centre`: angles evenly spaced, radii between
/// 0.8 and 1 times `r`. Star-shaped about its centre, so it never crosses itself.
fn star(rng: &mut Rng, centre: Point2, n: usize, r: f64) -> Region {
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
    Region::new(Outline::new(vertices), vec![])
}

/// The median time of `runs` calls, in milliseconds.
fn median_ms(runs: usize, mut f: impl FnMut()) -> f64 {
    f();
    let mut times: Vec<f64> = (0..runs)
        .map(|_| {
            let t = Instant::now();
            f();
            t.elapsed().as_secs_f64() * 1e3
        })
        .collect();
    times.sort_by(f64::total_cmp);
    times[runs / 2]
}

fn report(what: &str, ms: f64, budget: f64) -> bool {
    let ok = ms < budget;
    println!(
        "{what}: median {ms:.4} ms, budget {budget} ms: {}",
        if ok { "inside" } else { "OVER" }
    );
    ok
}

fn main() -> ExitCode {
    let mut rng = Rng::new(0xB02_0015);
    let plot = star(&mut rng, Point2::new(0.0, 0.0), 50, 40.0);
    let distances: Vec<f64> = (0..50).map(|_| rng.range(3.0, 6.0)).collect();
    let setback = median_ms(201, || {
        black_box(geom2d::offset_per_edge(black_box(&plot), black_box(&distances)).unwrap());
    });

    let a = Shape::from_region(star(&mut rng, Point2::new(0.0, 0.0), 1_000, 50.0)).unwrap();
    let b = Shape::from_region(star(&mut rng, Point2::new(30.0, 10.0), 1_000, 50.0)).unwrap();
    let union = median_ms(31, || {
        black_box(geom2d::union(black_box(&a), black_box(&b)).unwrap());
    });

    let inside = [
        report("setback of a 50-vertex plot", setback, 1.0),
        report("union of two 1,000-vertex shapes", union, 50.0),
    ];
    if inside.iter().all(|ok| *ok) {
        ExitCode::SUCCESS
    } else {
        ExitCode::FAILURE
    }
}
