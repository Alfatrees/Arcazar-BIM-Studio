//! B0.27 V1 and V3 (R1, R5, R7): where one side of a plot ends and the next begins. The runs
//! of each plot are written down by hand beside it, and hold on 24 headings, both ways round.

mod common;

use common::close;
use geom2d::{Outline, Region, SIDE_LIMIT, Side, Vertex, side_distances, sides};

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
        let left = geom2d::setback(&Region::new(o, vec![]), &d, SIDE_LIMIT).unwrap();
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
    let left = geom2d::setback(&Region::new(o, vec![]), &d, SIDE_LIMIT).unwrap();
    close("a notch of 1 mm", 377.0, geom2d::area(&left), 0.1);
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
        let left = geom2d::setback(&region, &given, SIDE_LIMIT).unwrap();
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
