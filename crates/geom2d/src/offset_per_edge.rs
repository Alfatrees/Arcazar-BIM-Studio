//! Per-edge offset: a different inward distance for each edge of the outer outline, as for
//! setbacks.
//!
//! The method cuts a band along each edge and removes all bands from the plot at once.
//! - Mitre: the band of edge `i` is the strip of width `dᵢ` inside the edge, bounded at each
//!   end by the line through the end vertex and the point where the two neighbouring moved
//!   edges meet. On a convex plot this gives exactly the intersection of the moved edges,
//!   the textbook construction, and it stays correct for concave plots and for an edge that
//!   vanishes.
//! - Round: the band is every point within `dᵢ` of the edge, so a corner that opens inward
//!   becomes a circular arc, flattened at the boolean tolerance.
//!
//! Arc edges are flattened at the boolean tolerance first, each piece keeping its edge's
//! distance, so the result has straight edges within 1e-4 m of the true curve. Holes are not
//! offset: they stay holes where they still lie inside the result.

use crate::boolean;
use crate::error::{ErrorCode, GeomError};
use crate::flatten;
use crate::lib_overlay::{self, Fill, Op, Ring};
use crate::math::{self, add, cross, norm, scale, sub};
use crate::tolerance::BOOLEAN_SAGITTA;
use crate::types::{Join, Point2, Region, Shape};
use crate::validate;

/// The region with each edge of its outer outline moved inward by its own distance, in
/// vertex order: `distances[i]` is for the edge from vertex `i` to vertex `i + 1`. The order
/// is the region's own, as given, not a normalised one.
///
/// # Errors
///
/// The first error [`crate::validate`] finds in the region. `EdgeCountMismatch` when the
/// number of distances differs from the number of edges. `NotFinite` when a distance is not
/// finite. `Unsupported` when a distance is negative: setbacks move inward.
pub fn offset_per_edge(region: &Region, distances: &[f64], join: Join) -> Result<Shape, GeomError> {
    validate::validate(region)?;
    let outer = region.outer();
    if distances.len() != outer.len() {
        return Err(GeomError::new(
            ErrorCode::EdgeCountMismatch,
            format!(
                "{} distances were given for {} edges",
                distances.len(),
                outer.len()
            ),
        ));
    }
    for (i, d) in distances.iter().enumerate() {
        if !d.is_finite() {
            return Err(GeomError::new(
                ErrorCode::NotFinite,
                format!("the distance of edge {i} is not a finite number"),
            ));
        }
        if *d < 0.0 {
            return Err(GeomError::new(
                ErrorCode::Unsupported,
                format!("the distance of edge {i} is negative: setbacks move inward"),
            ));
        }
    }
    // Flatten, giving each piece its edge's distance.
    let pieces = flatten::pieces_per_edge(outer, BOOLEAN_SAGITTA)?;
    let flat = flatten::outline(outer, BOOLEAN_SAGITTA)?;
    let mut points: Vec<Point2> = flat.vertices().iter().map(|v| v.point()).collect();
    let mut dist: Vec<f64> = distances
        .iter()
        .zip(&pieces)
        .flat_map(|(d, k)| std::iter::repeat_n(*d, *k))
        .collect();
    // Work counter-clockwise, so the inside is on the left of every edge.
    if outer.signed_area() < 0.0 {
        let n = points.len();
        points = (0..n).map(|j| points[(n - j) % n]).collect();
        dist = (0..n).map(|j| dist[(n + n - j - 1) % n]).collect();
    }
    let bands = bands(&points, &dist, join);
    let mut subject: Vec<Ring> = vec![points.iter().map(|p| [p.x, p.y]).collect()];
    for h in region.holes() {
        let flat_hole = flatten::outline(h, BOOLEAN_SAGITTA)?;
        subject.push(flat_hole.vertices().iter().map(|v| [v.x, v.y]).collect());
    }
    // The holes, whatever their orientation, must cut: make them clockwise.
    for ring in subject.iter_mut().skip(1) {
        if ring_area(ring) > 0.0 {
            ring.reverse();
        }
    }
    let out = lib_overlay::overlay(&subject, &bands, Op::Difference, Fill::NonZero)?;
    Ok(boolean::assemble(out))
}

fn ring_area(r: &Ring) -> f64 {
    let n = r.len();
    (0..n)
        .map(|i| r[i][0] * r[(i + 1) % n][1] - r[(i + 1) % n][0] * r[i][1])
        .sum::<f64>()
        / 2.0
}

fn left(t: Point2) -> Point2 {
    Point2::new(-t.y, t.x)
}

fn unit(v: Point2) -> Point2 {
    let n = norm(v);
    if n > 0.0 { scale(v, 1.0 / n) } else { v }
}

/// Keeps the part of a convex polygon on the side of the line through `q` along `m` where
/// `keep` lies.
fn clip(poly: &[Point2], q: Point2, m: Point2, keep: Point2) -> Vec<Point2> {
    let side = |x: Point2| cross(m, sub(x, q));
    let want = side(keep);
    if want == 0.0 {
        return poly.to_vec();
    }
    let inside = |x: Point2| side(x) * want >= 0.0;
    let mut out = Vec::with_capacity(poly.len() + 1);
    for i in 0..poly.len() {
        let (a, b) = (poly[i], poly[(i + 1) % poly.len()]);
        let (ia, ib) = (inside(a), inside(b));
        if ia {
            out.push(a);
        }
        if ia != ib {
            let (sa, sb) = (side(a), side(b));
            out.push(add(a, scale(sub(b, a), sa / (sa - sb))));
        }
    }
    out
}

/// The band of every edge with a distance above zero, each a counter-clockwise loop.
fn bands(p: &[Point2], d: &[f64], join: Join) -> Vec<Ring> {
    let n = p.len();
    let t: Vec<Point2> = (0..n).map(|i| unit(sub(p[(i + 1) % n], p[i]))).collect();
    let big = {
        let (mut lo, mut hi) = (p[0], p[0]);
        for q in p {
            lo = Point2::new(lo.x.min(q.x), lo.y.min(q.y));
            hi = Point2::new(hi.x.max(q.x), hi.y.max(q.y));
        }
        norm(sub(hi, lo)) + d.iter().fold(0.0f64, |a, b| a.max(*b)) + 1.0
    };
    // Where the moved edges i − 1 and i meet, for each vertex i.
    let meet: Vec<Point2> = (0..n)
        .map(|i| {
            let j = (i + n - 1) % n;
            let (ta, tb) = (t[j], t[i]);
            let denom = cross(ta, tb);
            if denom.abs() <= 1e-12 {
                // Edges in line: the end is square to them.
                return add(p[i], left(tb));
            }
            // Point on moved line j: p[j] + left(ta)·d[j] + s·ta, which also lies on moved line i.
            let a0 = add(p[j], scale(left(ta), d[j]));
            let b0 = add(p[i], scale(left(tb), d[i]));
            let s = cross(sub(b0, a0), tb) / denom;
            add(a0, scale(ta, s))
        })
        .collect();
    let mut out = Vec::new();
    for i in 0..n {
        if d[i] <= 0.0 {
            continue;
        }
        let (a, b) = (p[i], p[(i + 1) % n]);
        let l = left(t[i]);
        let poly: Vec<Point2> = match join {
            Join::Mitre => {
                let ext = scale(t[i], big);
                let strip = vec![
                    sub(a, ext),
                    add(b, ext),
                    add(add(b, ext), scale(l, d[i])),
                    add(sub(a, ext), scale(l, d[i])),
                ];
                let m_a = sub(meet[i], a);
                let m_b = sub(meet[(i + 1) % n], b);
                let s = if norm(m_a) > 0.0 {
                    clip(&strip, a, m_a, b)
                } else {
                    strip
                };
                if norm(m_b) > 0.0 {
                    clip(&s, b, m_b, a)
                } else {
                    s
                }
            }
            Join::Round => capsule(a, b, l, d[i]),
        };
        if poly.len() >= 3 {
            let mut ring: Ring = poly.iter().map(|q| [q.x, q.y]).collect();
            if ring_area(&ring) < 0.0 {
                ring.reverse();
            }
            out.push(ring);
        }
    }
    out
}

/// Every point within `r` of the segment from `a` to `b`, whose left normal is `l`: a
/// rectangle with a half disc at each end, the arcs flattened at the boolean tolerance
/// with their vertices on the circle.
fn capsule(a: Point2, b: Point2, l: Point2, r: f64) -> Vec<Point2> {
    let step = if r <= BOOLEAN_SAGITTA {
        math::PI / 2.0
    } else {
        2.0 * math::acos(1.0 - BOOLEAN_SAGITTA / r)
    };
    let k = ((math::PI / step).ceil() as usize).clamp(2, 100_000);
    let base = math::atan2(l.y, l.x);
    let mut out = Vec::with_capacity(2 * k + 2);
    // Half disc about b, from −l round to +l, counter-clockwise through the far side; then
    // about a, from +l round to −l.
    for j in 0..=k {
        let ang = base + math::PI + math::PI * (j as f64) / (k as f64);
        out.push(add(b, Point2::new(r * math::cos(ang), r * math::sin(ang))));
    }
    for j in 0..=k {
        let ang = base + math::PI * (j as f64) / (k as f64);
        out.push(add(a, Point2::new(r * math::cos(ang), r * math::sin(ang))));
    }
    out
}
