//! B0.27 V1 and V3 (R1, R5, R7): where one side of a plot ends and the next begins. The runs
//! of each plot are written down by hand beside it, and hold on 24 headings, both ways round.

mod common;

use common::close;
use geom2d::{
    ByHand, Outline, Region, SIDE_LIMIT, Side, Vertex, near_bends, side_distances, sides,
    sides_by_hand,
};

type Pt = (f64, f64);

fn outline(p: &[Pt]) -> Outline {
    Outline::new(p.iter().map(|&(x, y)| Vertex::line(x, y)).collect())
}

fn turned(p: &[Pt], step: u32) -> Vec<Pt> {
    let (s, c) = (f64::from(step) * 15.0).to_radians().sin_cos();
    p.iter()
        .map(|&(x, y)| (x * c - y * s + 500.0, x * s + y * c - 300.0))
        .collect()
}

/// The edges of each side, sorted, so that two ways round can be compared.
fn runs(found: &[Side], n: usize) -> Vec<Vec<usize>> {
    let mut all: Vec<Vec<usize>> = found
        .iter()
        .map(|s| {
            let mut e: Vec<usize> = s.edges(n).collect();
            e.sort_unstable();
            e
        })
        .collect();
    all.sort();
    all
}

/// The plot has these sides on 24 headings, clockwise and anticlockwise.
fn has(name: &str, p: &[Pt], want: &[&[usize]]) {
    let n = p.len();
    for step in 0..24 {
        let q = turned(p, step);
        assert_eq!(
            runs(&sides(&outline(&q), SIDE_LIMIT), n),
            want,
            "{name}, turned {step}"
        );
        // Clockwise: edge i becomes edge n - 1 - i when the corners are read from the last.
        let back: Vec<Pt> = q.iter().rev().copied().collect();
        let mut mirror: Vec<Vec<usize>> = runs(&sides(&outline(&back), SIDE_LIMIT), n)
            .into_iter()
            .map(|r| {
                let mut e: Vec<usize> = r.iter().map(|&i| (2 * n - 2 - i) % n).collect();
                e.sort_unstable();
                e
            })
            .collect();
        mirror.sort();
        assert_eq!(mirror, want, "{name}, the other way round, turned {step}");
    }
}

/// A plot 40 m deep whose front runs 20 m, bends inward by `degrees` over `joints` equal turns
/// on edges of 0.5 m, and runs 20 m on. Edges 0 to `joints` are the front.
fn bent(degrees: f64, joints: usize) -> Vec<Pt> {
    let mut p = vec![(0.0, 0.0), (20.0, 0.0)];
    let step = (degrees / joints as f64).to_radians();
    for j in 1..=joints {
        let l = if j == joints { 20.0 } else { 0.5 };
        let (s, c) = (step * j as f64).sin_cos();
        let (x, y) = p[p.len() - 1];
        p.push((x + l * c, y + l * s));
    }
    let x = p[p.len() - 1].0;
    p.extend([(x, 40.0), (0.0, 40.0)]);
    p
}

#[test]
fn b027_v1_straight_plots() {
    has(
        "four",
        &[(0.0, 0.0), (30.0, 0.0), (30.0, 40.0), (0.0, 40.0)],
        &[&[0], &[1], &[2], &[3]],
    );
    has(
        "five",
        &[
            (0.0, 0.0),
            (20.0, 0.0),
            (24.0, 15.0),
            (18.0, 30.0),
            (0.0, 27.0),
        ],
        &[&[0], &[1], &[2], &[3], &[4]],
    );
    // An L: the hollow corner is a corner like any other.
    has(
        "hollow",
        &[
            (0.0, 0.0),
            (30.0, 0.0),
            (30.0, 10.0),
            (12.0, 10.0),
            (12.0, 25.0),
            (0.0, 25.0),
        ],
        &[&[0], &[1], &[2], &[3], &[4], &[5]],
    );
    // Nine corners; the one at (15, 0) lies on a straight line, so eight sides.
    has(
        "nine",
        &[
            (0.0, 0.0),
            (15.0, 0.0),
            (30.0, 0.0),
            (36.0, 8.0),
            (36.0, 22.0),
            (28.0, 30.0),
            (12.0, 31.0),
            (0.0, 26.0),
            (-5.0, 12.0),
        ],
        &[&[0, 1], &[2], &[3], &[4], &[5], &[6], &[7], &[8]],
    );
}

#[test]
fn b027_v1_curves_drawn_as_short_edges() {
    // A road curve of radius 100 m in 10 edges of 3 degrees, between two square corners. Its
    // edges turn 30 degrees in all, and none of them is a straight side: one side, as an arc is.
    let mut p: Vec<Pt> = (0..=10)
        .map(|k| {
            let a = (255.0 + 3.0 * f64::from(k)).to_radians();
            (100.0 * a.cos(), 100.0 + 100.0 * a.sin())
        })
        .collect();
    p.extend([(26.0, 40.0), (-26.0, 40.0)]);
    let front: Vec<usize> = (0..10).collect();
    has("curve", &p, &[&front, &[10], &[11], &[12]]);
    // A true arc is one edge, and one side.
    let arc = Outline::new(vec![
        Vertex::new(-20.0, 0.0, (7.5_f64).to_radians().tan()),
        Vertex::line(20.0, 0.0),
        Vertex::line(20.0, 30.0),
        Vertex::line(-20.0, 30.0),
    ]);
    assert_eq!(sides(&arc, SIDE_LIMIT).len(), 4);
    // A circle has no corner: one side.
    let ring: Vec<Pt> = (0..120)
        .map(|k| (f64::from(k) * 3.0).to_radians())
        .map(|a| (20.0 * a.cos(), 20.0 * a.sin()))
        .collect();
    assert_eq!(sides(&outline(&ring), SIDE_LIMIT).len(), 1);
    // A round plot drawn as two half circles has the two sides it was drawn with.
    let round = Outline::new(vec![
        Vertex::new(0.0, 0.0, 1.0),
        Vertex::new(30.0, 0.0, 1.0),
    ]);
    assert_eq!(sides(&round, SIDE_LIMIT).len(), 2);
}

#[test]
fn b027_v3_a_bend_is_a_side_from_five_degrees_however_it_is_drawn() {
    for joints in [1, 2, 5, 20] {
        for (degrees, count) in [(4.9, 1), (5.0, 2), (5.1, 2)] {
            let p = bent(degrees, joints);
            for step in 0..24 {
                let found = sides(&outline(&turned(&p, step)), SIDE_LIMIT);
                assert_eq!(
                    found.len(),
                    count + 3,
                    "{degrees} degrees over {joints} turns, turned {step}: {found:?}"
                );
            }
        }
    }
}

#[test]
fn b027_v3_one_side_has_one_setback_and_the_deepest() {
    // 4.9 degrees, 3 m asked for on the first part alone: both parts are set back by 3 m. By
    // hand: the front's two lines moved in by 3 m, each trimmed at the line that halves the bend.
    let p = bent(4.9, 1);
    let o = outline(&p);
    let d = side_distances(&o, &sides(&o, SIDE_LIMIT), &[3.0, 0.0, 0.0, 0.0, 0.0]);
    assert_eq!(d, [3.0, 3.0, 0.0, 0.0, 0.0]);
    let a = 4.9_f64.to_radians();
    let half = 3.0 * (a / 2.0).tan();
    // The bend is hollow to the plot's outside, so each strip loses the half corner; at the far
    // side the strip ends on an upright line, which adds the triangle 3 × 3 tan(a) / 2.
    let cut = 3.0 * (20.0 - half / 2.0) + 3.0 * (20.0 - half / 2.0) + 4.5 * a.tan();
    let region = Region::new(o, vec![]);
    let left = geom2d::offset_per_edge(&region, &d).unwrap();
    let whole = geom2d::area(&geom2d::Shape::from_region(region).unwrap());
    close("cut at 4.9 degrees", cut, whole - geom2d::area(&left), 0.01);
}

#[test]
fn b027_v3_a_very_short_edge_never_makes_a_setback_smaller() {
    // Backlog 145: front 9, others 3. With the last corner at the origin, by hand:
    // x from -12 to 17, y from 9 to 22 is 377, less nothing: the slanted side stays below y = 9.
    for gap in [0.01, 0.001, 0.05] {
        let p = [
            (0.0, 0.0),
            (20.0, 0.0),
            (20.0, 25.0),
            (-15.0, 25.0),
            (-15.0, 5.0),
            (-gap, 0.0),
        ];
        let o = outline(&p);
        let d = [9.0, 3.0, 3.0, 3.0, 3.0, 3.0];
        let own = sides(&o, SIDE_LIMIT);
        let left = geom2d::setback(&Region::new(o, vec![]), &d, &own).unwrap();
        close(
            &format!("last side of {gap}"),
            377.0,
            geom2d::area(&left),
            0.1,
        );
    }
    // The same with a notch of 1 mm halfway the slanted side.
    let p = [
        (0.0, 0.0),
        (20.0, 0.0),
        (20.0, 25.0),
        (-15.0, 25.0),
        (-15.0, 5.0),
        (-7.5, 2.5),
        (-7.5, 2.499),
    ];
    let o = outline(&p);
    let found = sides(&o, SIDE_LIMIT);
    assert_eq!(found.len(), 5, "{found:?}");
    let d = [9.0, 3.0, 3.0, 3.0, 3.0, 0.0, 3.0];
    let own = sides(&o, SIDE_LIMIT);
    let left = geom2d::setback(&Region::new(o, vec![]), &d, &own).unwrap();
    close("a notch of 1 mm", 377.0, geom2d::area(&left), 0.1);
}

#[test]
fn b027_v3_near_the_limit_the_reading_is_shown_and_a_person_can_change_it() {
    // (degrees, turns, shown, one side). Below 4 and above 6 degrees nothing is shown.
    for (degrees, joints, shown, joined) in [
        (3.9, 1, false, true),
        (4.1, 1, true, true),
        (4.9, 5, true, true),
        (5.1, 1, true, false),
        (5.1, 5, true, false),
        (6.1, 1, false, false),
    ] {
        let o = outline(&bent(degrees, joints));
        let found = near_bends(&o, &sides(&o, SIDE_LIMIT));
        assert_eq!(
            found.len(),
            usize::from(shown),
            "{degrees} over {joints}: {found:?}"
        );
        if let Some(b) = found.first() {
            assert_eq!(b.joined, joined, "{degrees} over {joints}");
            assert!((b.turn.to_degrees() - degrees).abs() < 1e-9, "{b:?}");
            // The other reading, by hand, at the corner shown, gives one side more or less.
            let other = [ByHand {
                vertex: b.vertex,
                joined: !b.joined,
            }];
            let count = if b.joined { 5 } else { 4 };
            assert_eq!(
                sides_by_hand(&o, SIDE_LIMIT, &other).len(),
                count,
                "{degrees}"
            );
        }
    }
    // Four square corners: splitting a straight run changes nothing where a side starts.
    let o = outline(&[
        (0.0, 0.0),
        (15.0, 0.0),
        (30.0, 0.0),
        (30.0, 40.0),
        (0.0, 40.0),
    ]);
    let split = |v| {
        sides_by_hand(
            &o,
            SIDE_LIMIT,
            &[ByHand {
                vertex: v,
                joined: false,
            }],
        )
        .len()
    };
    assert_eq!((split(1), split(2)), (5, 4));
}

/// The land left on a plot, from every start of the outline and both ways round: one figure.
fn land(name: &str, p: &[Pt], d: &[f64]) -> f64 {
    let n = p.len();
    let mut all = Vec::new();
    for start in 0..n {
        let q: Vec<Pt> = (0..n).map(|i| p[(start + i) % n]).collect();
        let e: Vec<f64> = (0..n).map(|i| d[(start + i) % n]).collect();
        let back: Vec<Pt> = q.iter().rev().copied().collect();
        let e_back: Vec<f64> = (0..n).map(|i| e[(2 * n - 2 - i) % n]).collect();
        for (q, e) in [(q, e), (back, e_back)] {
            let o = outline(&q);
            let own = sides(&o, SIDE_LIMIT);
            let left = geom2d::setback(&Region::new(o, vec![]), &e, &own)
                .unwrap_or_else(|x| panic!("{name} from {start}: {x}"));
            all.push(geom2d::area(&left));
        }
    }
    for a in &all {
        close(
            &format!("{name}: the same from every start"),
            all[0],
            *a,
            0.01,
        );
    }
    all[0]
}

#[test]
fn b027_v3_corners_cut_and_steps_of_centimetres() {
    // From the fresh review of 2026-12-26; each worked by hand beside it.
    let l = [
        (0.0, 0.0),
        (99.94, 0.0),
        (100.0, 0.06),
        (100.0, 40.0),
        (0.0, 40.0),
    ];
    close(
        "a corner cut by 6 cm",
        94.0 * 34.0,
        land("cut", &l, &[3.0; 5]),
        0.02,
    );
    let l = [
        (0.0, 0.0),
        (100.0, 0.0),
        (100.0, 20.0),
        (60.06, 20.0),
        (60.0, 20.06),
        (60.0, 40.0),
        (0.0, 40.0),
    ];
    let whole = 94.0 * 14.0 + 54.0 * 20.0;
    close(
        "a hollow corner cut by 6 cm",
        whole,
        land("hollow", &l, &[3.0; 7]),
        0.02,
    );
    // A step of 9.9 cm in a front of 3 m, out and in: the long lines stay where they are. Past
    // the step the deeper of the two lines holds for 3 m more: 3 × 0.099.
    for (step, right) in [
        (-0.099, 3700.0 + 20.0 * 37.099),
        (0.099, 3700.0 + 20.0 * 36.901),
    ] {
        let l = [
            (0.0, 0.0),
            (100.0, 0.0),
            (100.0, step),
            (120.0, step),
            (120.0, 40.0),
            (0.0, 40.0),
        ];
        let got = land("step", &l, &[3.0, 3.0, 3.0, 0.0, 0.0, 0.0]);
        close("a step", right - 3.0 * 0.099 / 2.0, got, 0.16);
    }
    // Backlog 145, its last corner drawn as a few edges of centimetres, some bending inward.
    for ends in [
        vec![(-0.10, 0.04), (-0.02, 0.0), (0.0, 0.0)],
        vec![(-0.09, 0.03), (-0.05, -0.03), (0.0, 0.0)],
        vec![(-0.08, 0.0267), (-0.08, -0.03), (0.0, 0.0)],
    ] {
        let mut l = vec![(20.0, 0.0), (20.0, 25.0), (-15.0, 25.0), (-15.0, 5.0)];
        l.extend(ends);
        let mut d = vec![3.0; l.len()];
        d[l.len() - 1] = 9.0;
        close("a jagged corner", 377.0, land("jagged", &l, &d), 0.1);
    }
    // Plots that were refused, or slow.
    let l = [
        (0.0, 0.0),
        (20.0, 0.0),
        (20.02, 0.045),
        (20.127, 0.018),
        (30.0, -17.08),
        (30.0, 30.0),
        (0.0, 30.0),
    ];
    assert!(land("two short edges", &l, &[3.0; 7]) > 400.0);
}

#[test]
fn b027_v1_the_same_sides_from_every_start() {
    // Three edges that bend by 4 degrees twice, 8 in all: never one side.
    let bow = |a: f64, b: f64, c: f64| {
        let (s, t) = (4.0_f64.to_radians(), 8.0_f64.to_radians());
        let (x, y) = (a + b * s.cos(), b * s.sin());
        let (x2, y2) = (x + c * t.cos(), y + c * t.sin());
        [
            (0.0, 0.0),
            (a, 0.0),
            (x, y),
            (x2, y2),
            (x2, 50.0),
            (0.0, 50.0),
        ]
    };
    for (a, b, c) in [
        (20.0, 20.0, 20.0),
        (19.0, 20.0, 19.0),
        (10.0, 25.0, 10.0),
        (20.0, 8.0, 20.0),
    ] {
        let p = bow(a, b, c);
        assert_eq!(sides(&outline(&p), SIDE_LIMIT).len(), 5, "{a} {b} {c}");
        land("bow", &p, &[9.0, 3.0, 3.0, 3.0, 3.0, 3.0]);
    }
    // A front that bows by 4.5 degrees in ten short edges between square corners: one side.
    let mut p: Vec<Pt> = (0..=10)
        .map(|k| {
            let a = (267.75 + 0.45 * f64::from(k)).to_radians();
            (300.0 * a.cos(), 300.0 + 300.0 * a.sin())
        })
        .collect();
    p.extend([(12.0, 40.0), (-12.0, 40.0)]);
    let front: Vec<usize> = (0..10).collect();
    has("a bowed front", &p, &[&front, &[10], &[11], &[12]]);
}

#[test]
fn b027_v1_a_curve_is_one_side_however_it_is_drawn() {
    // 20 m, a smooth curve of 8 degrees and radius 300 m, 20 m; then square to the back.
    let (r, whole) = (300.0, 8.0_f64.to_radians());
    let end = (20.0 + r * whole.sin(), r * (1.0 - whole.cos()));
    let far = (end.0 + 20.0 * whole.cos(), end.1 + 20.0 * whole.sin());
    let back = [
        Vertex::line(far.0, far.1),
        Vertex::line(far.0, 90.0),
        Vertex::line(0.0, 90.0),
    ];
    let arcs = |k: u32| {
        let mut v = vec![Vertex::line(0.0, 0.0)];
        for j in 0..k {
            let a = whole * f64::from(j) / f64::from(k);
            let (x, y) = (20.0 + r * a.sin(), r * (1.0 - a.cos()));
            v.push(Vertex::new(x, y, (whole / f64::from(k) / 4.0).tan()));
        }
        v.push(Vertex::line(end.0, end.1));
        v.extend(back);
        Outline::new(v)
    };
    let left = |o: Outline, own: Vec<Side>, curve: std::ops::Range<usize>| {
        let d: Vec<f64> = (0..o.len())
            .map(|i| if curve.contains(&i) { 6.0 } else { 1.5 })
            .collect();
        geom2d::area(&geom2d::setback(&Region::new(o, vec![]), &d, &own).unwrap())
    };
    let one = arcs(1);
    let own = sides(&one, SIDE_LIMIT);
    assert_eq!(own.len(), 6);
    let right = left(one, own, 1..2);
    for k in [2, 3, 6] {
        let o = arcs(k);
        let own = sides(&o, SIDE_LIMIT);
        assert_eq!(own.len(), 6, "{k} arcs: {own:?}");
        close("tangent arcs", right, left(o, own, 1..2), 0.05);
    }
    for k in [5, 20, 200] {
        let straight = Outline::new(
            arcs(k)
                .vertices()
                .iter()
                .map(|v| Vertex::line(v.x, v.y))
                .collect(),
        );
        let own = sides(&straight, SIDE_LIMIT);
        assert_eq!(own.len(), 6, "{k} chords: {own:?}");
        // One deep chord deepens the whole curve, and it takes no time to speak of.
        let start = std::time::Instant::now();
        close("chords", right, left(straight, own, 2..3), 3.0);
        assert!(
            start.elapsed().as_secs() < 5,
            "{k} chords: {:?}",
            start.elapsed()
        );
    }
}

/// A small generator with a fixed seed, so that a failure can be repeated.
struct Seed(u64);
impl Seed {
    fn next(&mut self) -> f64 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        (self.0 >> 33) as f64 / (1u64 << 31) as f64
    }
}

#[test]
fn b027_v3_ten_thousand_plots_keep_the_deepest_setback() {
    let mut r = Seed(27);
    for plot in 0..10_000 {
        let n = 4 + (r.next() * 12.0) as usize;
        // Corners all round a middle point, no gap over half the circle: a plot that never
        // crosses itself.
        let steps: Vec<f64> = (0..n).map(|_| 0.5 + r.next()).collect();
        let whole: f64 = steps.iter().sum();
        let mut a = 0.0;
        let mut p: Vec<Pt> = Vec::new();
        for step in steps {
            a += step / whole * std::f64::consts::TAU;
            let k = 15.0 + 10.0 * r.next();
            p.push((k * f64::cos(a), k * f64::sin(a)));
        }
        let given: Vec<f64> = (0..n).map(|_| (r.next() * 4.0).floor() * 1.5).collect();
        let o = outline(&p);
        let found = sides(&o, SIDE_LIMIT);
        let mut seen = vec![0; n];
        for s in &found {
            s.edges(n).for_each(|e| seen[e] += 1);
        }
        assert!(seen.iter().all(|&k| k == 1), "plot {plot}: {found:?}");
        let d = side_distances(&o, &found, &given);
        for s in &found {
            let deepest = s.edges(n).map(|e| given[e]).fold(0.0, f64::max);
            assert!(s.edges(n).all(|e| d[e] >= deepest), "plot {plot}");
        }
        assert_eq!(
            runs(&found, n),
            runs(&sides(&outline(&turned(&p, 7)), SIDE_LIMIT), n),
            "plot {plot} turned"
        );
        // No corner of the land left stands within the setback of an edge, square to it.
        let region = Region::new(o, vec![]);
        let left = geom2d::setback(&region, &given, &found).unwrap();
        for v in left.regions().iter().flat_map(|r| r.outer().vertices()) {
            for (e, edge) in region.outer().edges().enumerate() {
                let (ux, uy) = (edge.end.x - edge.start.x, edge.end.y - edge.start.y);
                let l = ux.hypot(uy);
                let (qx, qy) = (v.x - edge.start.x, v.y - edge.start.y);
                let along = (qx * ux + qy * uy) / l;
                let off = ((ux * qy - uy * qx) / l).abs();
                assert!(
                    along < 0.001 || along > l - 0.001 || off > d[e] - 0.001,
                    "plot {plot}, edge {e}: {off} m where {} is asked",
                    d[e]
                );
            }
        }
    }
}

#[test]
fn b027_v3_a_plot_with_marks_of_centimetres_keeps_the_land_of_the_clean_plot() {
    let mut r = Seed(145);
    for plot in 0..2_000 {
        // Four to seven sides, all convex, none under 5 m, no corner sharper than a right one
        // or so: what a tiny mark may move is then under its size times the outline.
        let n = 4 + (r.next() * 4.0) as usize;
        let p: Vec<Pt> = (0..n)
            .map(|i| {
                let a = (i as f64 + 0.3 * r.next()) / n as f64 * std::f64::consts::TAU;
                (25.0 * a.cos(), 25.0 * a.sin())
            })
            .collect();
        let d: Vec<f64> = (0..n)
            .map(|_| [1.5, 3.0, 6.0][(r.next() * 3.0) as usize])
            .collect();
        // One corner cut, or one step in the middle of a side, of 1 mm to 5 cm.
        let (k, size) = ((r.next() * n as f64) as usize % n, 0.001 + 0.049 * r.next());
        let (a, b, c) = (p[(k + n - 1) % n], p[k], p[(k + 1) % n]);
        let toward = |from: Pt, to: Pt, by: f64| {
            let l = (to.0 - from.0).hypot(to.1 - from.1);
            (
                from.0 + (to.0 - from.0) / l * by,
                from.1 + (to.1 - from.1) / l * by,
            )
        };
        let (mut q, mut e) = (Vec::new(), Vec::new());
        for i in 0..n {
            if i != k {
                q.push(p[i]);
                e.push(d[i]);
            } else if r.next() < 0.5 {
                q.extend([toward(b, a, size), toward(b, c, size)]);
                e.extend([0.0, d[i]]);
            } else {
                let half = toward(b, c, (c.0 - b.0).hypot(c.1 - b.1) / 2.0);
                let step = toward(half, (0.0, 0.0), size);
                q.extend([b, half, step]);
                e.extend([d[i], 0.0, d[i]]);
            }
        }
        let area = |p: &[Pt], d: &[f64]| {
            let o = outline(p);
            let own = sides(&o, SIDE_LIMIT);
            assert_eq!(own.len(), n, "plot {plot}: {p:?}");
            geom2d::area(&geom2d::setback(&Region::new(o, vec![]), d, &own).unwrap())
        };
        let (clean, marked) = (area(&p, &d), area(&q, &e));
        assert!(
            (clean - marked).abs() <= size * 60.0,
            "plot {plot}, a mark of {size}: {clean} and {marked}\n{q:?}\n{e:?}"
        );
    }
}

/// The outline's own sides, each set back by the deepest of its edges.
fn left(p: &[Pt], d: &[f64]) -> f64 {
    let o = outline(p);
    let own = sides(&o, SIDE_LIMIT);
    geom2d::area(&geom2d::setback(&Region::new(o, vec![]), d, &own).unwrap())
}

#[test]
fn b027_v3_the_front_of_a_bend_cuts_as_far_however_the_bend_is_drawn() {
    // From the second fresh review. The front's line y = 9 runs on over the whole width: the
    // next side, 3 m deep and rising by 5 degrees, meets it only far outside the plot.
    for degrees in [5.0, 5.1] {
        for joints in [1, 2, 3, 5, 20] {
            let p = bent(degrees, joints);
            let mut d = vec![3.0; p.len()];
            d[0] = 9.0;
            let width = p[joints + 1].0;
            let got = land("a bend", &p, &d);
            let right = (width - 6.0) * (37.0 - 9.0);
            // Many turns raise the last short edges of the front, and their own 9 m with them.
            let raised = if joints == 20 { 1.5 } else { 0.05 };
            assert!(
                got <= right + 0.01 && got >= right - raised,
                "{degrees} over {joints}: {got}, by hand {right}"
            );
        }
    }
}

#[test]
fn b027_v3_a_straight_side_beside_a_rounded_corner_is_no_part_of_the_curve() {
    // The side from (6, 6) to (6, 70) has a point 1 mm off its line, to either side.
    for off in [-0.001, 0.0, 0.001] {
        for chords in [20_u32, 40] {
            let mut p = vec![(-20.0, 0.0)];
            p.extend((0..=chords).map(|k| {
                let a = std::f64::consts::FRAC_PI_2 * f64::from(k) / f64::from(chords);
                (6.0 * a.sin(), 6.0 - 6.0 * a.cos())
            }));
            let long = p.len() - 1;
            p.extend([(6.0 + off, 26.0), (6.0, 70.0), (-20.0, 70.0)]);
            let found = sides(&outline(&p), SIDE_LIMIT);
            assert!(
                found.iter().any(|s| s.first == long && s.count == 2),
                "{off} m over {chords}: {found:?}"
            );
            let mut d = vec![1.5; p.len()];
            d[long] = 6.0;
            close("beside a corner", 1239.5, left(&p, &d), 0.3);
        }
    }
}

/// A plot whose front is drawn in long edges, with a bend after each but the last (degrees); its
/// back is at y = 45.
fn gentle(lengths: &[f64], bends: &[f64]) -> Vec<Pt> {
    let mut p = vec![(0.0, 0.0)];
    let mut heading: f64 = 0.0;
    for (i, l) in lengths.iter().enumerate() {
        let (s, c) = heading.to_radians().sin_cos();
        let (x, y) = p[p.len() - 1];
        p.push((x + l * c, y + l * s));
        heading += bends.get(i).copied().unwrap_or(0.0);
    }
    let x = p[p.len() - 1].0;
    p.extend([(x, 45.0), (0.0, 45.0)]);
    p
}

#[test]
fn b027_v3_two_gentle_bends_in_a_row_are_both_shown() {
    // From the check of 2026-12-26. Each corner between long edges that bends by 4 to 6 degrees
    // is shown (R6), also where the front goes on bending after it. (lengths, bends)
    let plots: [(&[f64], &[f64]); 10] = [
        (&[20.0, 20.0, 20.0], &[4.5, 4.5]),
        (&[20.0, 20.0, 20.0], &[4.5, 3.0]),
        (&[22.0, 21.0, 20.0], &[4.5, 3.0]),
        (&[25.0, 10.0, 20.0], &[4.5, 2.0]),
        (&[21.0, 20.0, 20.0], &[4.5, 4.5]),
        (&[20.0, 20.0, 20.0], &[4.5, -4.5]),
        (&[20.0, 20.0, 20.0], &[5.5, 5.5]),
        // From the fresh review of 2026-12-27: another bend is shown over the same corners.
        (&[20.0, 20.0, 20.0, 20.0], &[4.5, -4.5, 4.5]),
        (&[38.0, 23.0, 38.0, 17.0], &[0.75, 4.5, -1.75]),
        (&[26.0, 11.0, 17.0], &[4.25, 0.75]),
    ];
    for (lengths, bends) in plots {
        let p = gentle(lengths, bends);
        let n = p.len();
        let want: Vec<Pt> = (0..bends.len())
            .filter(|&i| (4.0..=6.0).contains(&bends[i].abs()))
            .map(|i| p[i + 1])
            .collect();
        for back in [false, true] {
            for start in 0..n {
                let mut q = p.clone();
                q.rotate_left(start);
                if back {
                    q.reverse();
                }
                let o = outline(&q);
                let own = sides(&o, SIDE_LIMIT);
                let found = near_bends(&o, &own);
                for w in &want {
                    let b = found.iter().find(|b| q[b.vertex] == *w);
                    let b = b.unwrap_or_else(|| {
                        panic!("{lengths:?} {bends:?} from {start}, back {back}: {w:?} is silent")
                    });
                    // What is said is what was done: a side starts there, or none does.
                    let starts = own.iter().any(|s| s.first == b.vertex);
                    assert_eq!(b.joined, !starts, "{lengths:?} {bends:?} from {start}");
                }
                let mut seen: Vec<usize> = found.iter().map(|b| b.vertex).collect();
                seen.dedup();
                assert_eq!(seen.len(), found.len(), "a corner is shown once: {found:?}");
            }
        }
    }
    // One bend of 9 degrees in two steps half a metre apart is no choice between two readings.
    let o = outline(&bent(9.0, 2));
    assert_eq!(near_bends(&o, &sides(&o, SIDE_LIMIT)), vec![]);
}

#[test]
fn b027_v3_the_land_behind_a_bend_by_hand_to_a_hundredth() {
    // By hand: the land runs from 3 m inside the straight sides (x) up to y = 40 - 3, and is
    // left of nothing the front asks for: 9 m square to each of its edges, over the length of
    // that edge. The next side asks for 3 m, which never reaches as far as the front's 9 m here.
    for degrees in [4.9, 5.0, 5.1] {
        for joints in [1, 2, 5, 20] {
            let p = bent(degrees, joints);
            let o = outline(&p);
            let own = sides(&o, SIDE_LIMIT);
            assert_eq!(own.len(), if degrees < 5.0 { 4 } else { 5 });
            let front = own
                .iter()
                .find(|s| s.edges(p.len()).any(|e| e == 0))
                .unwrap();
            let edges: Vec<usize> = front.edges(p.len()).collect();
            let deep = |x: f64| {
                edges.iter().fold(9.0_f64, |top, &e| {
                    let (a, b) = (p[e], p[e + 1]);
                    let l = (b.0 - a.0).hypot(b.1 - a.1);
                    let (c, s) = ((b.0 - a.0) / l, (b.1 - a.1) / l);
                    // Along the edge's line moved 9 m in: x = a.x - 9 s + t c.
                    let t = (x - a.0 + 9.0 * s) / c;
                    if (0.0..=l).contains(&t) {
                        top.max(a.1 + 9.0 * c + t * s)
                    } else {
                        top
                    }
                })
            };
            let (from, to) = (3.0, p[joints + 1].0 - 3.0);
            let steps = 40_000;
            let dx = (to - from) / f64::from(steps);
            let right: f64 = (0..steps)
                .map(|i| (37.0 - deep(from + (f64::from(i) + 0.5) * dx)) * dx)
                .sum();
            let mut d = vec![3.0; p.len()];
            edges.iter().for_each(|&e| d[e] = 9.0);
            let got = land("a bend by hand", &p, &d);
            assert!(
                (got - right).abs() <= 0.01,
                "{degrees} over {joints}: {got}, by hand {right}"
            );
        }
    }
}

#[test]
fn b027_v3_every_gentle_bend_of_a_random_front_is_shown_both_ways_round() {
    // Fronts of three and four edges of 10 to 38 m, which bend by up to 7 degrees either way.
    let mut state = 20_261_227_u64;
    let mut draw = |from: f64, to: f64| {
        state = state
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        from + (to - from) * ((state >> 33) as f64 / f64::from(1_u32 << 31))
    };
    for round in 0..4000 {
        let k = 3 + round % 2;
        let lengths: Vec<f64> = (0..k).map(|_| draw(10.0, 38.0)).collect();
        let bends: Vec<f64> = (1..k).map(|_| draw(-7.0, 7.0)).collect();
        let mut p = gentle(&lengths, &bends);
        let end = p.len();
        p[end - 1].1 = 90.0;
        p[end - 2].1 = 90.0;
        for back in [false, true] {
            let mut q = p.clone();
            if back {
                q.reverse();
            }
            let o = outline(&q);
            let found = near_bends(&o, &sides(&o, SIDE_LIMIT));
            for (i, b) in bends.iter().enumerate() {
                assert!(
                    !(4.0..=6.0).contains(&b.abs())
                        || found.iter().any(|f| q[f.vertex] == p[i + 1]),
                    "round {round}, seed 20261227, back {back}: {lengths:?} {bends:?}, corner {}",
                    i + 1
                );
            }
        }
    }
}

#[test]
fn b027_v3_a_round_plot_of_many_corners_costs_as_its_corners() {
    // Eight times the corners may cost some eight times as much, not sixty-four: the walk round
    // the outline from each edge took 0.7 s for 8,000 corners.
    let cost = |n: u32| {
        let ring: Vec<Pt> = (0..n)
            .map(|k| (f64::from(k) * 360.0 / f64::from(n)).to_radians())
            .map(|a| (200.0 * a.cos(), 200.0 * a.sin()))
            .collect();
        let o = outline(&ring);
        let own = sides(&o, SIDE_LIMIT);
        (0..5)
            .map(|_| {
                let t = std::time::Instant::now();
                assert_eq!(near_bends(&o, &own), vec![]);
                t.elapsed().as_secs_f64()
            })
            .fold(f64::INFINITY, f64::min)
    };
    let (small, large) = (cost(4000), cost(32_000));
    assert!(large < small * 24.0, "{small} s, then {large} s");
}

/// The bends of a plot as places, in one order, whichever corner it starts at.
fn shown(q: &[Pt]) -> Vec<(Pt, i64, bool)> {
    let o = outline(q);
    let mut all: Vec<_> = near_bends(&o, &sides(&o, SIDE_LIMIT))
        .iter()
        .map(|b| (q[b.vertex], (b.turn * 1e6).round() as i64, b.joined))
        .collect();
    all.sort_by(|a, b| a.0.0.total_cmp(&b.0.0).then(a.0.1.total_cmp(&b.0.1)));
    all
}

/// The plot from every start, both ways round.
fn every_way(p: &[Pt]) -> Vec<Vec<Pt>> {
    let mut out = Vec::new();
    for start in 0..p.len() {
        let mut q = p.to_vec();
        q.rotate_left(start);
        out.push(q.clone());
        q.reverse();
        out.push(q);
    }
    out
}

#[test]
fn b027_v3_a_bend_with_a_short_edge_in_it_is_shown_once() {
    // From the second review of 2026-12-27: 2.75 and 2.75 degrees with a short edge between are
    // one bend of 5.5 degrees, two sides. It is one choice, not "two sides" and "one side".
    for short in [0.05, 0.001] {
        let mut p = gentle(&[20.0, short, 25.0], &[2.75, 2.75]);
        let n = p.len();
        p[n - 1].1 = 90.0;
        p[n - 2].1 = 90.0;
        for q in every_way(&p) {
            let found = shown(&q);
            assert_eq!(found.len(), 1, "{short}: {found:?}");
            assert_eq!(found[0].1, (5.5_f64.to_radians() * 1e6).round() as i64);
            assert!(!found[0].2);
        }
    }
}

#[test]
fn b027_v3_what_is_shown_does_not_depend_on_the_start_or_the_direction() {
    // The plot of the second review of 2026-12-27: nothing one way round, a bend the other way.
    let mut plots = vec![vec![
        (0.0, 0.0),
        (30.60, 0.0),
        (56.65, 1.03),
        (70.49, 2.43),
        (103.15, 7.29),
        (103.15, 120.0),
        (0.0, 120.0),
    ]];
    // And fronts of three to six edges of 10 to 38 m, one of them of centimetres now and then.
    let mut r = Seed(2712);
    for round in 0..1500 {
        let k = 3 + round % 4;
        let mut lengths: Vec<f64> = (0..k).map(|_| 10.0 + 28.0 * r.next()).collect();
        if round % 3 == 0 {
            lengths[1] = 0.002 + 0.09 * r.next();
        }
        let bends: Vec<f64> = (1..k).map(|_| 14.0 * r.next() - 7.0).collect();
        let mut p = gentle(&lengths, &bends);
        let n = p.len();
        p[n - 1].1 = 120.0;
        p[n - 2].1 = 120.0;
        plots.push(p);
    }
    for (i, p) in plots.iter().enumerate() {
        let first = shown(p);
        for q in every_way(p) {
            let now = shown(&q);
            // A bend with a short edge in it stands at one end of that edge or the other, which
            // is no longer than 92 mm.
            let same = now.len() == first.len()
                && now.iter().zip(&first).all(|(a, b)| {
                    let apart = (a.0.0 - b.0.0).hypot(a.0.1 - b.0.1);
                    apart < 0.1 && (a.1 - b.1).abs() <= 1 && a.2 == b.2
                });
            assert!(same, "plot {i}, seed 2712: {first:?}, then {now:?}, {p:?}");
        }
    }
}
