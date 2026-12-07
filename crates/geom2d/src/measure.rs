//! Area, perimeter, centroid and bounds. Closed forms: exact for straight edges, and for
//! arcs through the circular segment between chord and arc.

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
