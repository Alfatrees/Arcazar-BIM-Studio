//! V9 of B0.16: the time of one edit, natively. One wall moves; every joint and room is worked
//! out again from nothing.

use std::time::Instant;

fn main() {
    for count in [50, 200, 1000] {
        let mut took: Vec<f64> = (0..100)
            .map(|i| {
                let walls = walls::grid(count, f64::from(i) * 0.01);
                let start = Instant::now();
                let rooms = walls::plan(&walls).map_or(0, |p| p.rooms.len());
                let ms = start.elapsed().as_secs_f64() * 1e3;
                assert!(rooms > 0);
                ms
            })
            .collect();
        took.sort_by(f64::total_cmp);
        println!(
            "{count} walls: middle {:.3} ms, 95th percentile {:.3} ms",
            took[50], took[95]
        );
    }
}
