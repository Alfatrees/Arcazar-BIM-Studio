//! Validation of a region.

use crate::arc::Edge;
use crate::contain;
use crate::error::{ErrorCode, GeomError};
use crate::intersect;
use crate::math::dist;
use crate::tolerance::{LENGTH, MAX_COORDINATE};
use crate::types::{Containment, Outline, Region};

fn name(ring: usize) -> String {
    if ring == 0 {
        "outer outline".to_owned()
    } else {
        format!("hole {}", ring - 1)
    }
}

/// Checks a region and returns the first error found, in this order: a number that is not
/// finite, a coordinate or an arc reaching beyond [`MAX_COORDINATE`], too few vertices, an edge shorter than the
/// length tolerance, an outline crossing or touching itself, a hole crossing, touching or
/// lying outside the outer outline, and holes overlapping. Orientation is not checked:
/// [`crate::normalise`] sets it.
///
/// # Errors
///
/// `NotFinite`, `Unsupported`, `TooFewVertices`, `ZeroLengthEdge`, `SelfIntersecting`,
/// `HoleOutside` or `HolesOverlap`, with a message naming the outline and vertex or edge.
/// Never panics.
pub fn validate(region: &Region) -> Result<(), GeomError> {
    let rings: Vec<&Outline> = region.outlines().collect();
    for (k, o) in rings.iter().enumerate() {
        for (i, v) in o.vertices().iter().enumerate() {
            if !(v.x.is_finite() && v.y.is_finite() && v.bulge.is_finite()) {
                return Err(GeomError::new(
                    ErrorCode::NotFinite,
                    format!(
                        "{}, vertex {i}: a coordinate or bulge is not a finite number",
                        name(k)
                    ),
                ));
            }
            if v.x.abs() > MAX_COORDINATE || v.y.abs() > MAX_COORDINATE {
                return Err(GeomError::new(
                    ErrorCode::Unsupported,
                    format!(
                        "{}, vertex {i}: a coordinate is beyond {MAX_COORDINATE} m",
                        name(k)
                    ),
                ));
            }
        }
    }
    // An arc between two vertices inside the limit can still swing far beyond it: its
    // radius is c (1 + b²) / (4 |b|) for a chord c and bulge b.
    for (k, o) in rings.iter().enumerate() {
        for (i, e) in o.edges().enumerate() {
            let b = e.bounds();
            let within = |v: f64| v.is_finite() && v.abs() <= MAX_COORDINATE;
            // A bulge so large that the circle overflows has no computable circle at all.
            let circle = !e.is_arc() || e.arc().is_some();
            if !(circle && within(b.min.x) && within(b.min.y) && within(b.max.x) && within(b.max.y))
            {
                return Err(GeomError::new(
                    ErrorCode::Unsupported,
                    format!(
                        "{}, edge {i}: the arc reaches beyond {MAX_COORDINATE} m",
                        name(k)
                    ),
                ));
            }
        }
    }
    for (k, o) in rings.iter().enumerate() {
        let enough = o.len() >= 3 || (o.len() == 2 && o.edges().any(|e| e.is_arc()));
        if !enough {
            return Err(GeomError::new(
                ErrorCode::TooFewVertices,
                format!(
                    "{} has {} vertices: it needs three, or two with an arc",
                    name(k),
                    o.len()
                ),
            ));
        }
    }
    for (k, o) in rings.iter().enumerate() {
        for (i, e) in o.edges().enumerate() {
            if dist(e.start, e.end) <= LENGTH {
                return Err(GeomError::new(
                    ErrorCode::ZeroLengthEdge,
                    format!("{}, edge {i}: its two vertices are the same point", name(k)),
                ));
            }
        }
    }
    if let Some(err) = crossings(&rings) {
        return Err(err);
    }
    let outer = rings[0];
    for (k, hole) in rings.iter().enumerate().skip(1) {
        let p = hole.vertices()[0].point();
        if contain::locate_in_outline(outer, p) != Containment::Inside {
            return Err(GeomError::new(
                ErrorCode::HoleOutside,
                format!("{} lies outside the outer outline", name(k)),
            ));
        }
    }
    for (k, a) in rings.iter().enumerate().skip(1) {
        for (j, b) in rings.iter().enumerate().skip(1) {
            if k != j
                && contain::locate_in_outline(b, a.vertices()[0].point()) != Containment::Outside
            {
                return Err(GeomError::new(
                    ErrorCode::HolesOverlap,
                    format!("{} lies inside {}", name(k), name(j)),
                ));
            }
        }
    }
    Ok(())
}

struct Item {
    ring: usize,
    index: usize,
    edge: Edge,
    min_x: f64,
    max_x: f64,
    min_y: f64,
    max_y: f64,
}

/// Every pair of edges whose boxes overlap, found by sweeping along x.
pub(crate) fn candidate_pairs<T>(
    items: &[T],
    bounds: impl Fn(&T) -> (f64, f64, f64, f64),
) -> Vec<(usize, usize)> {
    let mut order: Vec<usize> = (0..items.len()).collect();
    order.sort_by(|&a, &b| {
        bounds(&items[a])
            .0
            .total_cmp(&bounds(&items[b]).0)
            .then(a.cmp(&b))
    });
    let mut pairs = Vec::new();
    for (pos, &i) in order.iter().enumerate() {
        let (_, max_x, min_y, max_y) = bounds(&items[i]);
        for &j in &order[pos + 1..] {
            let (jmin_x, _, jmin_y, jmax_y) = bounds(&items[j]);
            if jmin_x > max_x {
                break;
            }
            if jmin_y <= max_y && jmax_y >= min_y {
                pairs.push((i.min(j), i.max(j)));
            }
        }
    }
    pairs.sort_unstable();
    pairs
}

fn crossings(rings: &[&Outline]) -> Option<GeomError> {
    let mut items = Vec::new();
    for (ring, o) in rings.iter().enumerate() {
        for (index, edge) in o.edges().enumerate() {
            let b = edge.bounds();
            items.push(Item {
                ring,
                index,
                edge,
                min_x: b.min.x - LENGTH,
                max_x: b.max.x + LENGTH,
                min_y: b.min.y - LENGTH,
                max_y: b.max.y + LENGTH,
            });
        }
    }
    for (i, j) in candidate_pairs(&items, |t| (t.min_x, t.max_x, t.min_y, t.max_y)) {
        let (a, b) = (&items[i], &items[j]);
        let meeting = intersect::edges(&a.edge, &b.edge);
        if meeting.points.is_empty() && !meeting.overlap {
            continue;
        }
        if a.ring == b.ring {
            let n = rings[a.ring].len();
            let mut shared = Vec::new();
            if (a.index + 1) % n == b.index {
                shared.push(b.edge.start);
            }
            if (b.index + 1) % n == a.index {
                shared.push(a.edge.start);
            }
            let stray = meeting
                .points
                .iter()
                .any(|p| !shared.iter().any(|s| dist(*s, *p) <= LENGTH));
            if meeting.overlap || stray {
                return Some(GeomError::new(
                    ErrorCode::SelfIntersecting,
                    format!(
                        "{}: edges {} and {} cross or touch",
                        name(a.ring),
                        a.index,
                        b.index
                    ),
                ));
            }
        } else if a.ring == 0 || b.ring == 0 {
            let hole = a.ring.max(b.ring);
            return Some(GeomError::new(
                ErrorCode::HoleOutside,
                format!("{} crosses or touches the outer outline", name(hole)),
            ));
        } else {
            return Some(GeomError::new(
                ErrorCode::HolesOverlap,
                format!("{} and {} cross or touch", name(a.ring), name(b.ring)),
            ));
        }
    }
    None
}
