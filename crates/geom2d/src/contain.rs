//! Containment and distance. Exact for arcs: no flattening.

use crate::arc::Edge;
use crate::intersect;
use crate::math::{self, add, scale, sub};
use crate::tolerance::LENGTH;
use crate::types::{Containment, Outline, Point2, Region, Shape};

/// Where `p` lies with respect to the area an outline encloses, whatever its orientation.
pub(crate) fn locate_in_outline(o: &Outline, p: Point2) -> Containment {
    if o.edges().any(|e| e.distance(p) <= LENGTH) {
        return Containment::Boundary;
    }
    if o.edges().filter(|e| crosses_ray(e, p)).count() % 2 == 1 {
        Containment::Inside
    } else {
        Containment::Outside
    }
}

/// True when the edge crosses the ray from `p` towards +x. Each edge counts its crossings
/// by the half-open rule on height, so a crossing at a shared vertex is counted once.
fn crosses_ray(e: &Edge, p: Point2) -> bool {
    let Some(a) = e.arc() else {
        return crosses_ray_straight(e.start, e.end, p);
    };
    // Split the arc where it is highest and lowest, so each piece rises or falls only. A
    // piece lies wholly on the left or right half of the circle, which gives its crossing.
    let sweep = a.sweep.abs();
    let mut cuts: Vec<(f64, Point2)> = Vec::with_capacity(4);
    cuts.push((0.0, e.start));
    for (angle, y) in [
        (math::PI / 2.0, a.centre.y + a.radius),
        (-math::PI / 2.0, a.centre.y - a.radius),
    ] {
        let delta = if a.sweep >= 0.0 {
            math::wrap_tau(angle - a.start_angle)
        } else {
            math::wrap_tau(a.start_angle - angle)
        };
        if delta > 0.0 && delta < sweep {
            cuts.push((delta / sweep, Point2::new(a.centre.x, y)));
        }
    }
    cuts.push((1.0, e.end));
    cuts.sort_by(|x, y| x.0.total_cmp(&y.0));
    let mut odd = false;
    for w in cuts.windows(2) {
        let ((t0, q0), (t1, q1)) = (w[0], w[1]);
        if (q0.y > p.y) == (q1.y > p.y) {
            continue;
        }
        let middle = a.start_angle + a.sweep * (t0 + t1) / 2.0;
        let right_half = math::cos(middle) >= 0.0;
        let dy = p.y - a.centre.y;
        let half = math::sqrt((a.radius * a.radius - dy * dy).max(0.0));
        let x = if right_half {
            a.centre.x + half
        } else {
            a.centre.x - half
        };
        if x > p.x {
            odd = !odd;
        }
    }
    odd
}

fn crosses_ray_straight(s: Point2, t: Point2, p: Point2) -> bool {
    if (s.y > p.y) == (t.y > p.y) {
        return false;
    }
    let x = s.x + (p.y - s.y) * (t.x - s.x) / (t.y - s.y);
    x > p.x
}

/// Where `p` lies among regions.
pub(crate) fn locate_in_regions(regions: &[Region], p: Point2) -> Containment {
    for r in regions {
        match locate_in_outline(r.outer(), p) {
            Containment::Boundary => return Containment::Boundary,
            Containment::Outside => continue,
            Containment::Inside => {}
        }
        let mut in_hole = false;
        for h in r.holes() {
            match locate_in_outline(h, p) {
                Containment::Boundary => return Containment::Boundary,
                Containment::Inside => in_hole = true,
                Containment::Outside => {}
            }
        }
        if !in_hole {
            return Containment::Inside;
        }
    }
    Containment::Outside
}

/// Where the point `p` lies with respect to the shape: inside, on the boundary within the
/// length tolerance, or outside. A point inside a hole is outside. A point that is not
/// finite is outside.
#[must_use]
pub fn contains_point(shape: &Shape, p: Point2) -> Containment {
    if !(p.x.is_finite() && p.y.is_finite()) {
        return Containment::Outside;
    }
    locate_in_regions(shape.regions(), p)
}

/// Distance in metres from `p` to the nearest point of the shape's boundary, holes included.
/// Infinity for an empty shape. Not a number when `p` is not finite.
#[must_use]
pub fn distance(p: Point2, shape: &Shape) -> f64 {
    if !(p.x.is_finite() && p.y.is_finite()) {
        return f64::NAN;
    }
    shape
        .edges()
        .map(|e| e.distance(p))
        .fold(f64::INFINITY, f64::min)
}

/// The midpoints of the pieces `e` is cut into by the edges `others`.
fn piece_midpoints(e: &Edge, others: &[Edge]) -> Vec<Point2> {
    let eb = e.bounds();
    let mut ts = vec![0.0, 1.0];
    for f in others {
        let fb = f.bounds();
        if fb.min.x > eb.max.x + LENGTH
            || fb.max.x < eb.min.x - LENGTH
            || fb.min.y > eb.max.y + LENGTH
            || fb.max.y < eb.min.y - LENGTH
        {
            continue;
        }
        for p in intersect::edges(e, f).points {
            ts.push(fraction_along(e, p));
        }
    }
    ts.sort_by(f64::total_cmp);
    ts.dedup();
    ts.windows(2)
        .filter(|w| w[1] > w[0])
        .map(|w| e.point_at((w[0] + w[1]) / 2.0))
        .collect()
}

/// The fraction of the way along `e` of a point on it.
fn fraction_along(e: &Edge, p: Point2) -> f64 {
    match e.arc() {
        Some(a) => {
            let angle = math::atan2(p.y - a.centre.y, p.x - a.centre.x);
            let delta = if a.sweep >= 0.0 {
                math::wrap_tau(angle - a.start_angle)
            } else {
                math::wrap_tau(a.start_angle - angle)
            };
            let t = delta / a.sweep.abs();
            if t > 1.0 {
                if delta > math::PI { 0.0 } else { 1.0 }
            } else {
                t
            }
        }
        None => {
            let d = sub(e.end, e.start);
            let len2 = math::dot(d, d);
            if len2 == 0.0 {
                0.0
            } else {
                (math::dot(sub(p, e.start), d) / len2).clamp(0.0, 1.0)
            }
        }
    }
}

/// A point just off the middle of the outline's longest edge, on its right-hand side.
fn probe_right(o: &Outline) -> Option<Point2> {
    let e = o.edges().max_by(|a, b| a.length().total_cmp(&b.length()))?;
    let d = sub(e.end, e.start);
    let n = math::norm(d);
    if n == 0.0 {
        return None;
    }
    let step = 100.0 * LENGTH;
    Some(add(e.midpoint(), scale(math::right(d), step / n)))
}

/// True when `b` lies wholly inside `a`. A boundary of `b` touching the boundary of `a` from
/// inside counts as inside, so a block that touches its envelope fits. Exact for arcs.
/// An empty `b` lies inside any shape.
#[must_use]
pub fn contains_shape(a: &Shape, b: &Shape) -> bool {
    if b.is_empty() {
        return true;
    }
    if a.is_empty() {
        return false;
    }
    let a_edges: Vec<Edge> = a.edges().collect();
    let b_edges: Vec<Edge> = b.edges().collect();
    for e in &b_edges {
        if contains_point(a, e.start) == Containment::Outside {
            return false;
        }
        for m in piece_midpoints(e, &a_edges) {
            if contains_point(a, m) == Containment::Outside {
                return false;
            }
        }
    }
    for e in &a_edges {
        for m in piece_midpoints(e, &b_edges) {
            if contains_point(b, m) == Containment::Inside {
                return false;
            }
        }
    }
    // A hole of `a` whose whole boundary lies on the boundary of `b` may be filled by `b`.
    for region in a.regions() {
        for hole in region.holes() {
            let on_b = hole.edges().all(|e| {
                piece_midpoints(&e, &b_edges)
                    .iter()
                    .all(|m| contains_point(b, *m) == Containment::Boundary)
            });
            // Holes run clockwise, so their inside is on the right.
            if on_b
                && probe_right(hole).is_some_and(|p| contains_point(b, p) == Containment::Inside)
            {
                return false;
            }
        }
    }
    true
}

/// True when two normalised regions share any area.
pub(crate) fn regions_overlap(r1: &Region, r2: &Region) -> bool {
    let e1: Vec<Edge> = r1.edges().collect();
    let e2: Vec<Edge> = r2.edges().collect();
    let s1 = std::slice::from_ref(r1);
    let s2 = std::slice::from_ref(r2);
    for e in &e1 {
        if piece_midpoints(e, &e2)
            .iter()
            .any(|m| locate_in_regions(s2, *m) == Containment::Inside)
        {
            return true;
        }
    }
    for e in &e2 {
        if piece_midpoints(e, &e1)
            .iter()
            .any(|m| locate_in_regions(s1, *m) == Containment::Inside)
        {
            return true;
        }
    }
    // The same outline twice: an outer outline runs counter-clockwise, its inside on the left.
    let same = r1.outer().edges().all(|e| {
        piece_midpoints(&e, &e2)
            .iter()
            .all(|m| locate_in_regions(s2, *m) == Containment::Boundary)
    });
    if same {
        let reversed = Outline::new(crate::normalise::reversed(r1.outer().vertices()));
        if let Some(p) = probe_right(&reversed) {
            return locate_in_regions(s2, p) == Containment::Inside;
        }
    }
    false
}
