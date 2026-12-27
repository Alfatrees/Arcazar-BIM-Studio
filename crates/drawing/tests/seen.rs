//! B0.28 T1 (R4, R5, R6; V3): what is seen from one side or cut by one plane, against figures
//! worked out by hand. The view looks north unless said: across is east, up is the height,
//! and an element with a smaller y stands nearer.

use drawing::{Mass, Seen, SeenLine, State, ViewFrom, seen};

const EPS: f64 = 1e-3;

fn mass(id: &str, corners: &[[f64; 2]], base: f64, floors: &[f64]) -> Mass {
    Mass {
        id: id.into(),
        footprint: corners.iter().map(|p| [p[0], p[1], 0.0]).collect(),
        base,
        floors: floors.to_vec(),
    }
}

fn square(id: &str, x: [f64; 2], y: [f64; 2], base: f64, floors: &[f64]) -> Mass {
    mass(
        id,
        &[[x[0], y[0]], [x[1], y[0]], [x[1], y[1]], [x[0], y[1]]],
        base,
        floors,
    )
}

/// Looking north from far in the south.
fn north() -> ViewFrom {
    ViewFrom {
        at: [0.0, 0.0],
        along: [1.0, 0.0],
        cut: None,
    }
}

fn area(s: &Seen, id: &str, state: State) -> f64 {
    s.areas
        .iter()
        .filter(|a| a.of == id && a.state == state)
        .map(|a| (a.to[0] - a.from[0]) * (a.to[1] - a.from[1]))
        .sum()
}

/// Whether the lines of `id` in `state` cover the whole of from-to.
fn drawn(s: &Seen, id: &str, state: State, from: [f64; 2], to: [f64; 2]) -> bool {
    let upright = (from[0] - to[0]).abs() < EPS;
    let (fixed, run) = if upright { (0, 1) } else { (1, 0) };
    let mut on: Vec<[f64; 2]> = s
        .lines
        .iter()
        .filter(|l: &&SeenLine| l.of == id && l.state == state)
        .filter(|l| {
            (l.from[fixed] - from[fixed]).abs() < EPS && (l.to[fixed] - from[fixed]).abs() < EPS
        })
        .map(|l| [l.from[run].min(l.to[run]), l.from[run].max(l.to[run])])
        .collect();
    on.sort_by(|a, b| a[0].total_cmp(&b[0]));
    let (lo, hi) = (from[run].min(to[run]), from[run].max(to[run]));
    let mut reached = lo;
    for [a, b] in on {
        if a <= reached + EPS {
            reached = reached.max(b);
        }
    }
    reached >= hi - EPS
}

#[test]
fn a_nearer_element_covers_the_one_behind_it() {
    // Near: 0 to 10 across, 6 high. Behind: 5 to 20 across, 9 high, its lower left part covered:
    // 15 x 9 - 5 x 6 = 105 m2 are seen of it.
    let s = seen(
        &[
            square("far", [5.0, 20.0], [20.0, 30.0], 0.0, &[3.0, 6.0, 9.0]),
            square("near", [0.0, 10.0], [0.0, 10.0], 0.0, &[3.0, 6.0]),
        ],
        &north(),
    )
    .unwrap();
    assert!((area(&s, "near", State::Seen) - 60.0).abs() < EPS);
    assert!((area(&s, "far", State::Seen) - 105.0).abs() < EPS);
    // Its left edge shows above 6 m only; below that it is hidden.
    assert!(drawn(&s, "far", State::Seen, [5.0, 6.0], [5.0, 9.0]));
    assert!(!drawn(&s, "far", State::Seen, [5.0, 5.0], [5.0, 6.0]));
    assert!(drawn(&s, "far", State::Hidden, [5.0, 0.0], [5.0, 6.0]));
    // The floor line at 3 m shows from 10 on.
    assert!(drawn(&s, "far", State::Seen, [10.0, 3.0], [20.0, 3.0]));
    assert!(!drawn(&s, "far", State::Seen, [9.0, 3.0], [10.0, 3.0]));
    assert!(drawn(&s, "near", State::Seen, [0.0, 3.0], [10.0, 3.0]));
}

#[test]
fn a_turned_element_shows_its_corner() {
    // 10 by 10 m turned by 45 degrees about (0, 0): its half diagonal is 5 root 2 = 7.0711 m.
    // It shows two sides, with the near corner in the middle.
    let h = 50.0_f64.sqrt();
    let s = seen(
        &[mass(
            "a",
            &[[0.0, -h], [h, 0.0], [0.0, h], [-h, 0.0]],
            0.0,
            &[3.0],
        )],
        &north(),
    )
    .unwrap();
    assert!((area(&s, "a", State::Seen) - 2.0 * h * 3.0).abs() < EPS);
    for x in [-h, 0.0, h] {
        assert!(
            drawn(&s, "a", State::Seen, [x, 0.0], [x, 3.0]),
            "corner at {x}"
        );
    }
    assert!(drawn(&s, "a", State::Seen, [-h, 3.0], [h, 3.0]));
}

#[test]
fn from_each_of_24_headings_the_same_view() {
    // The scene of the first test and the view turned together: the same areas each time.
    for k in 0..24 {
        let (sin, cos) = (f64::from(k) * std::f64::consts::TAU / 24.0).sin_cos();
        let turn = |p: [f64; 2]| [p[0] * cos - p[1] * sin, p[0] * sin + p[1] * cos];
        let part = |id: &str, x: [f64; 2], y: [f64; 2], floors: &[f64]| {
            mass(
                id,
                &[[x[0], y[0]], [x[1], y[0]], [x[1], y[1]], [x[0], y[1]]].map(turn),
                0.0,
                floors,
            )
        };
        let s = seen(
            &[
                part("near", [0.0, 10.0], [0.0, 10.0], &[6.0]),
                part("far", [5.0, 20.0], [20.0, 30.0], &[9.0]),
            ],
            &ViewFrom {
                at: [0.0, 0.0],
                along: [cos, sin],
                cut: None,
            },
        )
        .unwrap();
        assert!(
            (area(&s, "near", State::Seen) - 60.0).abs() < EPS,
            "heading {k}"
        );
        assert!(
            (area(&s, "far", State::Seen) - 105.0).abs() < EPS,
            "heading {k}"
        );
    }
}

#[test]
fn a_hollow_footprint_shows_what_stands_in_the_hollow() {
    // A U open to the south, arms 0 to 4 and 16 to 20 across, its back at y 12; a small element
    // in the hollow at 8 to 12, 3 m high, before the back wall.
    let u = mass(
        "u",
        &[
            [0.0, 0.0],
            [4.0, 0.0],
            [4.0, 12.0],
            [16.0, 12.0],
            [16.0, 0.0],
            [20.0, 0.0],
            [20.0, 16.0],
            [0.0, 16.0],
        ],
        0.0,
        &[6.0],
    );
    let s = seen(
        &[u, square("in", [8.0, 12.0], [4.0, 8.0], 0.0, &[3.0])],
        &north(),
    )
    .unwrap();
    assert!((area(&s, "in", State::Seen) - 12.0).abs() < EPS);
    assert!((area(&s, "u", State::Seen) - (120.0 - 12.0)).abs() < EPS);
    assert!(drawn(&s, "u", State::Seen, [4.0, 0.0], [4.0, 6.0]));
}

#[test]
fn a_round_element_has_lines_at_its_ends_only() {
    // A circle of radius 5 m as two half circles (bulge 1).
    let round = Mass {
        id: "o".into(),
        footprint: vec![[-5.0, 0.0, 1.0], [5.0, 0.0, 1.0]],
        base: 0.0,
        floors: vec![3.0],
    };
    let s = seen(&[round], &north()).unwrap();
    // Within the drawing's own flattening (B0.8), 10 by 3 m.
    assert!((area(&s, "o", State::Seen) - 30.0).abs() < 0.05);
    let upright = s
        .lines
        .iter()
        .filter(|l| l.state == State::Seen && (l.from[0] - l.to[0]).abs() < EPS);
    assert!(upright.count() <= 2);
}

#[test]
fn two_sides_that_pass_through_each_other_change_places_where_they_meet() {
    // "a" stands from y 0 to 10; "b", turned by 45 degrees, has its near corner at (10, -2) and its
    // left side runs from there to (0, 8): it goes behind a's front (y 0) at x = 8.
    let a = square("a", [0.0, 9.0], [0.0, 10.0], 0.0, &[3.0]);
    let b = mass(
        "b",
        &[[10.0, -2.0], [20.0, 8.0], [10.0, 18.0], [0.0, 8.0]],
        0.0,
        &[3.0],
    );
    let s = seen(&[a, b], &north()).unwrap();
    assert!((area(&s, "a", State::Seen) - 24.0).abs() < EPS);
    assert!((area(&s, "b", State::Seen) - 36.0).abs() < EPS);
}

#[test]
fn a_section_cuts_what_its_line_meets_and_shows_what_is_behind() {
    // The line runs east from (-5, 5) to (25, 5) and looks north, 20 m deep. "cut" (0 to 10,
    // y 0 to 10) is cut; "behind" (12 to 18, y 10 to 14) is seen; "before" (y -10 to 0) and "deep"
    // (y 30 to 40) are not in it. Counted from the start of the line: 5 m more.
    let s = seen(
        &[
            square("cut", [0.0, 10.0], [0.0, 10.0], 0.0, &[3.0, 6.0]),
            square("behind", [12.0, 18.0], [10.0, 14.0], 0.0, &[4.0]),
            square("before", [0.0, 10.0], [-10.0, -1.0], 0.0, &[9.0]),
            square("deep", [0.0, 10.0], [30.0, 40.0], 0.0, &[30.0]),
        ],
        &ViewFrom {
            at: [-5.0, 5.0],
            along: [1.0, 0.0],
            cut: Some([30.0, 20.0]),
        },
    )
    .unwrap();
    assert!((area(&s, "cut", State::Cut) - 60.0).abs() < EPS);
    assert!(area(&s, "cut", State::Seen) < EPS);
    assert!((area(&s, "behind", State::Seen) - 24.0).abs() < EPS);
    assert!(drawn(&s, "cut", State::Cut, [5.0, 3.0], [15.0, 3.0]));
    assert!(drawn(&s, "cut", State::Cut, [5.0, 0.0], [5.0, 6.0]));
    assert!(s.areas.iter().all(|a| a.of != "before" && a.of != "deep"));
    assert!(s.lines.iter().all(|l| l.of != "before" && l.of != "deep"));
}

#[test]
fn a_section_ends_where_its_line_ends() {
    // The line runs from 4 to 8 across an element of 0 to 10: 4 m of it are cut, and the ends are
    // no walls, so no upright line stands there.
    let s = seen(
        &[square("a", [0.0, 10.0], [0.0, 10.0], 0.0, &[3.0])],
        &ViewFrom {
            at: [4.0, 5.0],
            along: [1.0, 0.0],
            cut: Some([4.0, 20.0]),
        },
    )
    .unwrap();
    assert!((area(&s, "a", State::Cut) - 12.0).abs() < EPS);
    assert!(!drawn(&s, "a", State::Cut, [0.0, 0.0], [0.0, 3.0]));
}

#[test]
fn a_line_that_meets_nothing_gives_an_empty_view_and_one_without_length_is_refused() {
    let one = [square("a", [0.0, 10.0], [0.0, 10.0], 0.0, &[3.0])];
    let away = ViewFrom {
        at: [100.0, 100.0],
        along: [1.0, 0.0],
        cut: Some([10.0, 5.0]),
    };
    let s = seen(&one, &away).unwrap();
    assert!(s.areas.is_empty() && s.lines.is_empty());
    let none = ViewFrom {
        at: [0.0, 0.0],
        along: [0.0, 0.0],
        cut: None,
    };
    assert_eq!(
        seen(&one, &none).unwrap_err().code,
        "core.drawings.no_direction"
    );
    let short = ViewFrom {
        at: [0.0, 0.0],
        along: [1.0, 0.0],
        cut: Some([0.0, 5.0]),
    };
    assert_eq!(
        seen(&one, &short).unwrap_err().code,
        "core.drawings.no_line"
    );
}

#[test]
fn areas_never_lie_over_each_other_on_random_scenes() {
    // Seed 28, a linear congruential generator: 60 scenes of 12 turned elements. What is seen of
    // all of them together equals the outline of the row: for each strip between two corners, the
    // highest element in it. That sum is worked out here on its own.
    let mut n: u64 = 28;
    let mut next = || {
        n = n
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        #[allow(clippy::cast_precision_loss)]
        let x = (n >> 33) as f64 / f64::from(1_u32 << 31);
        x
    };
    for scene in 0..60 {
        let parts: Vec<Mass> = (0..12)
            .map(|i| {
                let (cx, cy, w, d, t) = (
                    next() * 60.0,
                    next() * 60.0,
                    3.0 + next() * 12.0,
                    3.0 + next() * 12.0,
                    next() * 3.0,
                );
                let (sin, cos) = t.sin_cos();
                let at = |x: f64, y: f64| [cx + x * cos - y * sin, cy + x * sin + y * cos];
                let corners = [at(-w, -d), at(w, -d), at(w, d), at(-w, d)];
                mass(
                    &i.to_string(),
                    &corners,
                    0.0,
                    &[3.0 + (next() * 20.0).floor()],
                )
            })
            .collect();
        let ends: Vec<([f64; 2], f64)> = parts
            .iter()
            .map(|m| {
                let xs = m.footprint.iter().map(|p| p[0]);
                (
                    [
                        xs.clone().fold(f64::INFINITY, f64::min),
                        xs.fold(f64::NEG_INFINITY, f64::max),
                    ],
                    m.floors[0],
                )
            })
            .collect();
        let mut xs: Vec<f64> = ends.iter().flat_map(|e| e.0).collect();
        xs.sort_by(f64::total_cmp);
        let whole: f64 = xs
            .windows(2)
            .map(|w| {
                let mid = f64::midpoint(w[0], w[1]);
                let high = ends
                    .iter()
                    .filter(|e| e.0[0] < mid && mid < e.0[1])
                    .map(|e| e.1)
                    .fold(0.0, f64::max);
                (w[1] - w[0]) * high
            })
            .sum();
        let s = seen(&parts, &north()).unwrap();
        let got: f64 = parts.iter().map(|m| area(&s, &m.id, State::Seen)).sum();
        assert!(
            (got - whole).abs() < 0.01,
            "seed 28, scene {scene}: {got} against {whole}"
        );
    }
}

#[test]
fn two_hundred_elements_are_quick() {
    // V10 allows 200 ms for the whole view; the drawing is given a quarter of it, in a release
    // build. In a debug build only the answer is checked.
    let parts: Vec<Mass> = (0..200)
        .map(|i| {
            let (x, y) = (f64::from(i % 20) * 12.0, f64::from(i / 20) * 15.0);
            square(
                &i.to_string(),
                [x, x + 10.0],
                [y, y + 10.0],
                0.0,
                &[3.0, 6.0, 9.0, 12.0 + f64::from(i % 7)],
            )
        })
        .collect();
    let start = std::time::Instant::now();
    let s = seen(&parts, &north()).unwrap();
    let took = start.elapsed();
    println!(
        "200 elements: {} lines, {} areas, {took:?}",
        s.lines.len(),
        s.areas.len()
    );
    assert!(!s.lines.is_empty());
    if !cfg!(debug_assertions) {
        assert!(took.as_millis() < 50, "{took:?}");
    }
}
