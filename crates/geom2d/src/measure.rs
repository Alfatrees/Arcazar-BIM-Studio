//! Area, perimeter, centroid and bounds. Closed forms: exact for straight edges, and for
//! arcs through the circular segment between chord and arc.

use crate::arc::Edge;
use crate::math::{self, dot, norm, scale, sub};
use crate::tolerance::LENGTH;
use crate::types::{Bounds, Point2, Shape};

/// Area of the shape in square metres. Exact for straight edges, closed-form for arcs.
/// Holes subtract. 0 for an empty shape.
#[must_use]
pub fn area(shape: &Shape) -> f64 {
    // Outer outlines run counter-clockwise and holes clockwise, so the signed sum of every
    // outline is the area.
    shape.edges().map(|e| e.area_term()).sum()
}

/// Length of every outline of the shape, holes included, in metres. Arc lengths are exact.
#[must_use]
pub fn perimeter(shape: &Shape) -> f64 {
    shape.edges().map(|e| e.length()).sum()
}

/// The centre of area of the shape. `None` for an empty shape.
#[must_use]
pub fn centroid(shape: &Shape) -> Option<Point2> {
    let a = area(shape);
    if shape.is_empty() || a == 0.0 {
        return None;
    }
    let (mut mx, mut my) = (0.0, 0.0);
    for e in shape.edges() {
        let (x, y) = e.moment_terms();
        mx += x;
        my += y;
    }
    Some(Point2::new(mx / a, my / a))
}

/// The smallest box holding the shape, arc bulges included. `None` for an empty shape.
#[must_use]
pub fn bounds(shape: &Shape) -> Option<Bounds> {
    shape.edges().map(|e| e.bounds()).reduce(Bounds::union)
}

/// Length in metres of the boundary two shapes share: the stretches where an edge of one runs
/// along an edge of the other, within the length tolerance. Straight edges and arcs on the
/// same circle count; a touch at a single point does not (B0.12: rooms that share a wall).
#[must_use]
pub fn shared_boundary(a: &Shape, b: &Shape) -> f64 {
    let theirs: Vec<Edge> = b.edges().collect();
    a.edges()
        .map(|e| theirs.iter().map(|f| shared_length(&e, f)).sum::<f64>())
        .sum()
}

/// The length two edges run together.
fn shared_length(e: &Edge, f: &Edge) -> f64 {
    match (e.arc(), f.arc()) {
        (None, None) => {
            let d = sub(e.end, e.start);
            let len = norm(d);
            if len <= LENGTH {
                return 0.0;
            }
            let u = scale(d, 1.0 / len);
            // Both ends of f must lie on e's line.
            let off = |p: Point2| {
                let v = sub(p, e.start);
                (v.x * u.y - v.y * u.x).abs()
            };
            if off(f.start) > LENGTH || off(f.end) > LENGTH {
                return 0.0;
            }
            let (t0, t1) = (dot(sub(f.start, e.start), u), dot(sub(f.end, e.start), u));
            let (lo, hi) = (t0.min(t1).max(0.0), t0.max(t1).min(len));
            if hi - lo > LENGTH { hi - lo } else { 0.0 }
        }
        (Some(x), Some(y))
            if math::dist(x.centre, y.centre) <= LENGTH
                && (x.radius - y.radius).abs() <= LENGTH =>
        {
            let l = crate::intersect::shared_arc_length(&x, &y);
            if l > LENGTH { l } else { 0.0 }
        }
        _ => 0.0,
    }
}
