//! Where two edges meet. Exact closed forms for lines and circles, with the length tolerance
//! deciding when a point lies on an edge.

use crate::arc::{Arc, Edge};
use crate::math::{self, add, cross, dist, dot, norm, scale, sub};
use crate::tolerance::{ANGLE, LENGTH};
use crate::types::Point2;

/// The points two edges share.
#[derive(Debug, Clone, Default, PartialEq)]
pub(crate) struct Meeting {
    /// Single points where the edges cross or touch, and the ends of any shared stretch.
    pub points: Vec<Point2>,
    /// True when the edges run along each other for longer than the length tolerance.
    pub overlap: bool,
}

/// Every point the two edges share.
pub(crate) fn edges(e: &Edge, f: &Edge) -> Meeting {
    match (e.arc(), f.arc()) {
        (None, None) => segment_segment(e, f),
        (Some(a), None) => segment_arc(f, &a),
        (None, Some(b)) => segment_arc(e, &b),
        (Some(a), Some(b)) => arc_arc(e, &a, f, &b),
    }
}

fn segment_segment(e: &Edge, f: &Edge) -> Meeting {
    let (p, r) = (e.start, sub(e.end, e.start));
    let (q, s) = (f.start, sub(f.end, f.start));
    let (lr, ls) = (norm(r), norm(s));
    let mut out = Meeting::default();
    if lr == 0.0 || ls == 0.0 {
        return out;
    }
    let denom = cross(r, s);
    let qp = sub(q, p);
    // Parallel when the sine of the angle between them is tiny.
    if denom.abs() <= ANGLE * lr * ls {
        // Collinear when f's start lies on e's line.
        if (cross(qp, r) / lr).abs() > LENGTH {
            return out;
        }
        let t0 = dot(qp, r) / (lr * lr);
        let t1 = dot(sub(f.end, p), r) / (lr * lr);
        let (lo, hi) = (t0.min(t1).max(0.0), t0.max(t1).min(1.0));
        let slack = LENGTH / lr;
        if lo > hi + slack {
            return out;
        }
        out.overlap = (hi - lo) * lr > LENGTH;
        out.points.push(add(p, scale(r, lo.clamp(0.0, 1.0))));
        if out.overlap {
            out.points.push(add(p, scale(r, hi.clamp(0.0, 1.0))));
        }
        return out;
    }
    let t = cross(qp, s) / denom;
    let u = cross(qp, r) / denom;
    let (st, su) = (LENGTH / lr, LENGTH / ls);
    if t >= -st && t <= 1.0 + st && u >= -su && u <= 1.0 + su {
        out.points.push(add(p, scale(r, t.clamp(0.0, 1.0))));
    }
    out
}

/// Points where the straight edge `e` meets the circle of `a`, kept when on both.
fn segment_arc(e: &Edge, a: &Arc) -> Meeting {
    let mut out = Meeting::default();
    let d = sub(e.end, e.start);
    let len2 = dot(d, d);
    if len2 == 0.0 {
        return out;
    }
    let len = math::sqrt(len2);
    // Foot of the perpendicular from the centre to the line.
    let t0 = dot(sub(a.centre, e.start), d) / len2;
    let foot = add(e.start, scale(d, t0));
    let h = dist(foot, a.centre);
    if h > a.radius + LENGTH {
        return out;
    }
    let half = if h >= a.radius - LENGTH {
        0.0
    } else {
        math::sqrt(a.radius * a.radius - h * h) / len
    };
    let slack = LENGTH / len;
    let candidates: &[f64] = if half == 0.0 {
        &[t0]
    } else {
        &[t0 - half, t0 + half]
    };
    for &t in candidates {
        if t >= -slack && t <= 1.0 + slack {
            let p = add(e.start, scale(d, t.clamp(0.0, 1.0)));
            if a.covers_point(p) {
                out.points.push(p);
            }
        }
    }
    out
}

fn arc_arc(e: &Edge, a: &Arc, f: &Edge, b: &Arc) -> Meeting {
    let mut out = Meeting::default();
    let d = dist(a.centre, b.centre);
    if d <= LENGTH && (a.radius - b.radius).abs() <= LENGTH {
        // The same circle: the edges share the stretch where both cover it.
        for p in [e.start, e.end] {
            if b.covers_point(p) {
                out.points.push(p);
            }
        }
        for p in [f.start, f.end] {
            if a.covers_point(p) && !out.points.iter().any(|q| dist(*q, p) <= LENGTH) {
                out.points.push(p);
            }
        }
        if out.points.len() >= 2 {
            // The shared stretch is longer than the tolerance when some point between two of
            // the shared ends lies on both arcs and away from those ends.
            out.overlap = shared_arc_length(a, b) > LENGTH;
        }
        return out;
    }
    if d > a.radius + b.radius + LENGTH || d < (a.radius - b.radius).abs() - LENGTH || d == 0.0 {
        return out;
    }
    let along = (d * d + a.radius * a.radius - b.radius * b.radius) / (2.0 * d);
    let h2 = a.radius * a.radius - along * along;
    let u = scale(sub(b.centre, a.centre), 1.0 / d);
    let base = add(a.centre, scale(u, along));
    let normal = Point2::new(-u.y, u.x);
    let candidates = if h2 <= (LENGTH * LENGTH) {
        vec![base]
    } else {
        let h = math::sqrt(h2);
        vec![add(base, scale(normal, h)), add(base, scale(normal, -h))]
    };
    for p in candidates {
        if a.covers_point(p) && b.covers_point(p) {
            out.points.push(p);
        }
    }
    out
}

/// Length in metres of the part of the circle covered by both arcs, which share a circle.
pub(crate) fn shared_arc_length(a: &Arc, b: &Arc) -> f64 {
    // Work in counter-clockwise intervals [start, start + |sweep|].
    let ccw = |x: &Arc| {
        if x.sweep >= 0.0 {
            (math::wrap_tau(x.start_angle), x.sweep)
        } else {
            (math::wrap_tau(x.start_angle + x.sweep), -x.sweep)
        }
    };
    let (s1, w1) = ccw(a);
    let (s2, w2) = ccw(b);
    let mut total = 0.0;
    for shift in [-math::TAU, 0.0, math::TAU] {
        let lo = s1.max(s2 + shift);
        let hi = (s1 + w1).min(s2 + shift + w2);
        if hi > lo {
            total += hi - lo;
        }
    }
    total * a.radius
}
