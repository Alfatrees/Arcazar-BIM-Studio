//! V8: union, difference, intersection and offsets agree with Clipper2, an independent
//! library, within 1e-3 m² on every fixture and on 2,000 random cases of shapes up to 200 m
//! across. Behind the `crosscheck` feature: `cargo test -p geom2d --features crosscheck`.
//!
//! For union, difference and intersection, Clipper2 is given the shapes flattened at the
//! boolean tolerance, as our own booleans flatten them, so the two engines compare like
//! with like. For offsets, ours keep arcs exactly, and Clipper2 is given each arc as chords
//! within 1e-6 m whose end chords follow the arc's tangent. Clipper2 works on a picometre
//! grid, uses the same mitre limit of 4, and flattens round corners at 1e-6 m. Its own
//! error is therefore far below the 1e-3 m² allowed. Setbacks with one distance on every
//! edge are compared with Clipper2's mitre offset inward, with the same limit of 4; on a
//! plot with arcs within 0.5 % (D-029). Mitre offsets of shapes with arcs agree within 0.5 %
//! or 0.05 m², the larger (D-029).

#![cfg(feature = "crosscheck")]

mod common;

use clipper2::{EndType, FillRule, JoinType, Paths, PointScaler, inflate_with_arc_tolerance};
use common::{fixtures, id, joins, num, rows, shape};
use geom2d::testkit::{self, Rng, random_point, random_shape};
use geom2d::tolerance::{BOOLEAN_SAGITTA, MITRE_LIMIT};
use geom2d::{Join, Point2, Shape};

const ALLOWED: f64 = 1e-3;
const FINE: f64 = 1e-6;
/// Clipper2's grid, in metres.
const GRID: f64 = 1e-12;

/// Clipper2's coordinates in picometres. Shapes here stay within 400 m, 4e14 units, far
/// inside its 64-bit range. Its own nanometre scale was tried first: see [`offset_paths`].
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq, Hash)]
struct Pico;

impl PointScaler for Pico {
    const MULTIPLIER: f64 = 1.0 / GRID;
}

/// For booleans: the shape flattened exactly as our booleans flatten it, at the boolean
/// tolerance, so both engines get the same straight-edged input.
fn boolean_paths(s: &Shape) -> Paths<Pico> {
    let flat = geom2d::flatten(s, BOOLEAN_SAGITTA).unwrap();
    let list: Vec<Vec<(f64, f64)>> = flat
        .regions()
        .iter()
        .flat_map(|r| {
            r.outlines()
                .map(|o| o.vertices().iter().map(|v| (v.x, v.y)).collect())
                .collect::<Vec<_>>()
        })
        .collect();
    list.into()
}

/// For offsets: each arc as chords within 1e-6 m, plus a short first and last chord, so a
/// mitre at the arc's end is built on its tangent, as ours is. An end chord of angle α
/// leans α/2 off the tangent, and Clipper2's grid g turns it by up to g/(rα) more. The sum
/// is least at α = √(2g/r): with g = 1e-12 m, about 3e-7 rad for r = 20 m. Tried first, on
/// seed 0xB02_0008: a fixed α = 1e-7 rad on the nanometre grid left the tangent uncertain by
/// 5e-4 rad, and an 8 m mitre made that 0.007 m² (random case 12); the best α on the
/// nanometre grid still left 1e-5 rad, and a 15 m mitre made that 0.0013 m² (case 871).
fn offset_paths(s: &Shape, d: f64) -> Paths<Pico> {
    let mut list: Vec<Vec<(f64, f64)>> = Vec::new();
    for region in s.regions() {
        for o in region.outlines() {
            let mut ring = Vec::new();
            for e in o.edges() {
                ring.push((e.start.x, e.start.y));
                if let Some(a) = e.arc() {
                    let sweep = a.sweep.abs();
                    let step = 2.0 * (1.0 - FINE / a.radius).acos();
                    let n = (sweep / step).ceil().max(1.0) as usize;
                    let tip = (2.0 * GRID / a.radius).sqrt().min(step / 2.0) / sweep;
                    let mut ts = vec![tip];
                    ts.extend((1..n).map(|k| k as f64 / n as f64));
                    ts.push(1.0 - tip);
                    for t in ts {
                        let p = a.point_at_angle(a.start_angle + t * a.sweep);
                        ring.push((p.x, p.y));
                    }
                }
            }
            list.push(blunt(&ring, d));
        }
    }
    list.into()
}

/// The ring with each spike sharper than cos θ = −0.999 that the offset by `d` removes cut
/// 1 mm back from its tip. Rings are normalised with the material on their left, so a left
/// turn is a corner of the material and a right turn a notch. A corner vanishes when the
/// shape shrinks (d < 0) and a notch when it grows (d > 0).
///
/// Clipper2 sends every corner that sharp to its square join, which builds the cut from the
/// average of two nearly opposite directions. That average is unstable: in random case 108
/// (seed 0xB02_0008) a 178.3° spike shrunk by 2.77 m put Clipper2's point off the moved edge,
/// and the edge turned by 0.0035 rad, 0.010 m² in all. The exact answer at a vanishing spike
/// is the loop back through the vertex, which ours builds. The two moved edges of a spike of
/// angle φ meet |d| / sin(φ/2) from the tip, far beyond the 1 mm cut, so the cut piece lies
/// wholly in what the offset removes and the exact offset area is unchanged. A spike the
/// offset keeps is not cut: there the cut would shorten the moved outline by about 2 mm and
/// change the area by about 2 |d| × 1 mm.
fn blunt(ring: &[(f64, f64)], d: f64) -> Vec<(f64, f64)> {
    let n = ring.len();
    let mut out = Vec::with_capacity(n + 4);
    for i in 0..n {
        let (a, p, b) = (ring[(i + n - 1) % n], ring[i], ring[(i + 1) % n]);
        let (ux, uy) = (p.0 - a.0, p.1 - a.1);
        let (vx, vy) = (b.0 - p.0, b.1 - p.1);
        let (lu, lv) = (ux.hypot(uy), vx.hypot(vy));
        let s = 1e-3f64.min(lu / 4.0).min(lv / 4.0);
        let vanishes = (ux * vy - uy * vx > 0.0) == (d < 0.0);
        if vanishes && (ux * vx + uy * vy) / (lu * lv) < -0.999 {
            out.push((p.0 - ux / lu * s, p.1 - uy / lu * s));
            out.push((p.0 + vx / lv * s, p.1 + vy / lv * s));
        } else {
            out.push(p);
        }
    }
    out
}

fn clipper_boolean(op: &str, a: &Shape, b: &Shape) -> f64 {
    let c = clipper2::Clipper::<_, Pico>::new()
        .add_subject(boolean_paths(a))
        .add_clip(boolean_paths(b));
    let out = match op {
        "union" => c.union(FillRule::NonZero),
        "intersection" => c.intersect(FillRule::NonZero),
        _ => c.difference(FillRule::NonZero),
    };
    out.unwrap().signed_area()
}

fn clipper_offset(s: &Shape, d: f64, join: Join) -> f64 {
    clipper_offset_limited(s, d, join, MITRE_LIMIT)
}

/// As [`clipper_offset`], with the given mitre limit.
fn clipper_offset_limited(s: &Shape, d: f64, join: Join, limit: f64) -> f64 {
    let jt = match join {
        Join::Mitre => JoinType::Miter,
        Join::Round => JoinType::Round,
    };
    let grown =
        inflate_with_arc_tolerance(offset_paths(s, d), d, jt, EndType::Polygon, limit, FINE);
    // Clipper2 returns overlapping loops for some inputs: their union is the offset area.
    clipper2::Clipper::<_, Pico>::new()
        .add_subject(grown)
        .union(FillRule::Positive)
        .unwrap()
        .signed_area()
}

fn ours_boolean(op: &str, a: &Shape, b: &Shape) -> f64 {
    let out = match op {
        "union" => geom2d::union(a, b),
        "intersection" => geom2d::intersection(a, b),
        _ => geom2d::difference(a, b),
    };
    geom2d::area(&out.unwrap())
}

fn agree(what: &str, ours: f64, theirs: f64) {
    assert!(
        (ours - theirs).abs() < ALLOWED,
        "{what}: ours {ours}, Clipper2 {theirs}, difference {}, allowed {ALLOWED}",
        (ours - theirs).abs()
    );
}

#[test]
fn crosscheck_fixtures() {
    let f = fixtures();
    for row in rows(&f, "booleans") {
        let a = shape(&f, row["a"].as_str().unwrap());
        let b = shape(&f, row["b"].as_str().unwrap());
        let op = row["op"].as_str().unwrap();
        agree(
            id(row),
            ours_boolean(op, &a, &b),
            clipper_boolean(op, &a, &b),
        );
    }
    for row in rows(&f, "offsets") {
        let s = shape(&f, row["shape"].as_str().unwrap());
        let d = num(row, "distance");
        for join in joins(row) {
            let ours = geom2d::area(&geom2d::offset(&s, d, join).unwrap());
            agree(
                &format!("{} {join:?}", id(row)),
                ours,
                clipper_offset(&s, d, join),
            );
        }
    }
}

#[test]
fn crosscheck_random_cases() {
    let seed = testkit::seed("crosscheck_random_cases", 0xB02_0008);
    let mut rng = Rng::new(seed);
    for case in 0..2_000 {
        let a = random_shape(&mut rng, Point2::new(0.0, 0.0));
        let centre = random_point(&mut rng, Point2::new(0.0, 0.0), 60.0);
        let b = random_shape(&mut rng, centre);
        for op in ["union", "intersection", "difference"] {
            agree(
                &format!("case {case} {op}"),
                ours_boolean(op, &a, &b),
                clipper_boolean(op, &a, &b),
            );
        }
        // A setback with one distance on every edge is the uniform mitre offset inward, as
        // Clipper2's, with the same limit of 4 (D-029). Setbacks flatten arcs at 1e-4 m, and
        // at a sharp inward corner a long mitre swings with the last piece's direction: on a
        // plot with arcs 0.5 % is allowed (owner, D-029; log, case 8: 1.16 m² of 572 m²).
        // Straight plots: 1e-3 m².
        let plot = Shape::from_region(geom2d::Region::new(a.regions()[0].outer().clone(), vec![]))
            .unwrap();
        let region = &plot.regions()[0];
        let setback = rng.range(0.01, 5.0);
        let ours = geom2d::area(
            &geom2d::offset_per_edge(region, &vec![setback; region.outer().len()]).unwrap(),
        );
        let theirs = clipper_offset(&plot, -setback, Join::Mitre);
        if plot.has_arcs() {
            assert!(
                (ours - theirs).abs() <= ALLOWED.max(0.005 * theirs),
                "case {case} setback {setback}, plot with arcs: ours {ours}, Clipper2 {theirs}, \
                 allowed 0.5 %"
            );
        } else {
            agree(&format!("case {case} setback {setback}"), ours, theirs);
        }
        let d = rng.range(-5.0, 5.0);
        for join in [Join::Mitre, Join::Round] {
            let ours = geom2d::area(&geom2d::offset(&a, d, join).unwrap());
            let theirs = clipper_offset(&a, d, join);
            // Mitre offsets of shapes with arcs: within 0.5 % or 0.05 m², the larger (owner,
            // D-029). On the small remnants of a deep shrink Clipper2, shapely and ours differ
            // from each other by about 1 % (log, seed 0xB02_0008 case 1624: ours 0.1723,
            // shapely 0.1711, Clipper2 0.1703 m²). Backlog 12.
            if join == Join::Mitre && a.has_arcs() {
                assert!(
                    (ours - theirs).abs() <= 0.05_f64.max(0.005 * theirs.abs()),
                    "case {case} offset {d} Mitre, shape with arcs: ours {ours}, Clipper2 \
                     {theirs}, allowed 0.5 % or 0.05 m²"
                );
            } else {
                agree(&format!("case {case} offset {d} {join:?}"), ours, theirs);
            }
        }
    }
}
