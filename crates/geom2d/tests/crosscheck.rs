//! V8: union, difference, intersection and offsets agree with Clipper2, an independent
//! library, within 1e-3 m² on every fixture and on 2,000 random cases of shapes up to 200 m
//! across. Behind the `crosscheck` feature: `cargo test -p geom2d --features crosscheck`.
//!
//! For union, difference and intersection, Clipper2 is given the shapes flattened at the
//! boolean tolerance, as our own booleans flatten them, so the two engines compare like
//! with like. For offsets, ours keep arcs exactly, and Clipper2 is given each arc as chords
//! within 1e-6 m whose end chords follow the arc's tangent. Clipper2 works on a nanometre
//! grid, uses the same mitre limit of 4, and flattens round corners at 1e-6 m. Its own
//! error is therefore far below the 1e-3 m² allowed.

#![cfg(feature = "crosscheck")]

mod common;

use clipper2::{EndType, FillRule, JoinType, Nano, Paths, inflate_with_arc_tolerance};
use common::{fixtures, id, joins, num, rows, shape};
use geom2d::testkit::{self, Rng, random_point, random_shape};
use geom2d::tolerance::{BOOLEAN_SAGITTA, MITRE_LIMIT};
use geom2d::{Join, Point2, Shape};

const ALLOWED: f64 = 1e-3;
const FINE: f64 = 1e-6;

/// For booleans: the shape flattened exactly as our booleans flatten it, at the boolean
/// tolerance, so both engines get the same straight-edged input.
fn boolean_paths(s: &Shape) -> Paths<Nano> {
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

/// For offsets: each arc as chords within 1e-6 m, plus a first and last chord only 1e-7 rad
/// long, so a mitre at the arc's end is built on its tangent, as ours is.
fn offset_paths(s: &Shape) -> Paths<Nano> {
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
                    let tip = 1e-7 / sweep;
                    let mut ts = vec![tip];
                    ts.extend((1..n).map(|k| k as f64 / n as f64));
                    ts.push(1.0 - tip);
                    for t in ts {
                        let p = a.point_at_angle(a.start_angle + t * a.sweep);
                        ring.push((p.x, p.y));
                    }
                }
            }
            list.push(ring);
        }
    }
    list.into()
}

fn clipper_boolean(op: &str, a: &Shape, b: &Shape) -> f64 {
    let c = clipper2::Clipper::<_, Nano>::new()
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
    let jt = match join {
        Join::Mitre => JoinType::Miter,
        Join::Round => JoinType::Round,
    };
    let grown =
        inflate_with_arc_tolerance(offset_paths(s), d, jt, EndType::Polygon, MITRE_LIMIT, FINE);
    // Clipper2 returns overlapping loops for some inputs: their union is the offset area.
    clipper2::Clipper::<_, Nano>::new()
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
            let ours = geom2d::area(&geom2d::offset(&s, d, join).unwrap().shape);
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
        let d = rng.range(-5.0, 5.0);
        for join in [Join::Mitre, Join::Round] {
            let ours = geom2d::area(&geom2d::offset(&a, d, join).unwrap().shape);
            agree(
                &format!("case {case} offset {d} {join:?}"),
                ours,
                clipper_offset(&a, d, join),
            );
        }
    }
}
