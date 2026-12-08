//! Edges, straight or circular, and their closed forms.

use crate::math::{self, add, cross, dist, dot, mid, norm, scale, sub};
use crate::tolerance;
use crate::types::{Bounds, Point2};

/// One edge of an outline: from `start` to `end`, straight when `bulge` is 0, otherwise a
/// circular arc. See [`crate::Vertex`] for the meaning of bulge.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Edge {
    /// First point, in metres.
    pub start: Point2,
    /// Last point, in metres.
    pub end: Point2,
    /// Bulge. No unit.
    pub bulge: f64,
}

/// The circle an arc edge lies on, and the part of it the edge covers.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Arc {
    /// Centre, in metres.
    pub centre: Point2,
    /// Radius, in metres.
    pub radius: f64,
    /// Angle of the start point seen from the centre, in radians.
    pub start_angle: f64,
    /// Signed included angle, in radians: positive counter-clockwise.
    pub sweep: f64,
}

impl Arc {
    /// True when the direction `angle`, in radians from the centre, lies on the arc, with an
    /// allowance of `slack` radians at each end.
    #[must_use]
    pub fn covers_angle(&self, angle: f64, slack: f64) -> bool {
        let delta = if self.sweep >= 0.0 {
            math::wrap_tau(angle - self.start_angle)
        } else {
            math::wrap_tau(self.start_angle - angle)
        };
        let sweep = self.sweep.abs();
        delta <= sweep + slack || delta >= math::TAU - slack
    }

    /// True when the point, assumed on the circle, lies on the arc within the length tolerance.
    #[must_use]
    pub fn covers_point(&self, p: Point2) -> bool {
        let angle = math::atan2(p.y - self.centre.y, p.x - self.centre.x);
        self.covers_angle(angle, tolerance::LENGTH / self.radius)
    }

    /// The point at `angle` radians on the circle.
    #[must_use]
    pub fn point_at_angle(&self, angle: f64) -> Point2 {
        Point2::new(
            self.centre.x + self.radius * math::cos(angle),
            self.centre.y + self.radius * math::sin(angle),
        )
    }
}

impl Edge {
    /// An edge from `start` to `end` with this bulge.
    #[must_use]
    pub const fn new(start: Point2, end: Point2, bulge: f64) -> Self {
        Self { start, end, bulge }
    }

    /// A straight edge.
    #[must_use]
    pub const fn line(start: Point2, end: Point2) -> Self {
        Self::new(start, end, 0.0)
    }

    /// Length of the chord from start to end, in metres.
    #[must_use]
    pub fn chord(&self) -> f64 {
        dist(self.start, self.end)
    }

    /// True when the edge is a circular arc. An arc whose sagitta is below
    /// [`tolerance::STRAIGHT_SAGITTA`] counts as straight.
    #[must_use]
    pub fn is_arc(&self) -> bool {
        self.bulge != 0.0 && (self.bulge.abs() * self.chord() / 2.0) >= tolerance::STRAIGHT_SAGITTA
    }

    /// The circle of an arc edge, or `None` when the edge is straight or has no length.
    #[must_use]
    pub fn arc(&self) -> Option<Arc> {
        if !self.is_arc() {
            return None;
        }
        let c = self.chord();
        let b = self.bulge;
        let d = sub(self.end, self.start);
        let left = Point2::new(-d.y / c, d.x / c);
        let centre = add(
            mid(self.start, self.end),
            scale(left, (c / 2.0) * (1.0 - b * b) / (2.0 * b)),
        );
        let radius = c * (1.0 + b * b) / (4.0 * b.abs());
        if !radius.is_finite() || !centre.x.is_finite() || !centre.y.is_finite() {
            return None;
        }
        Some(Arc {
            centre,
            radius,
            start_angle: math::atan2(self.start.y - centre.y, self.start.x - centre.x),
            sweep: 4.0 * math::atan(b),
        })
    }

    /// Length of the edge in metres. Exact for arcs: radius times included angle.
    #[must_use]
    pub fn length(&self) -> f64 {
        match self.arc() {
            Some(a) => a.radius * a.sweep.abs(),
            None => self.chord(),
        }
    }

    /// The point halfway along the edge.
    #[must_use]
    pub fn midpoint(&self) -> Point2 {
        let m = mid(self.start, self.end);
        if !self.is_arc() {
            return m;
        }
        // The arc's midpoint lies off the chord's midpoint by the sagitta, to the right of the
        // chord for a positive bulge: bulge × chord / 2.
        let d = sub(self.end, self.start);
        add(m, scale(Point2::new(d.y, -d.x), self.bulge / 2.0))
    }

    /// The point at fraction `t` of the way along the edge, from 0 at the start to 1 at the
    /// end. The ends are returned exactly.
    #[must_use]
    pub fn point_at(&self, t: f64) -> Point2 {
        if t <= 0.0 {
            return self.start;
        }
        if t >= 1.0 {
            return self.end;
        }
        match self.arc() {
            Some(a) => a.point_at_angle(a.start_angle + t * a.sweep),
            None => add(self.start, scale(sub(self.end, self.start), t)),
        }
    }

    /// This edge's term of the signed area of its outline, in square metres: the shoelace
    /// term of the chord, plus the circular segment between chord and arc, which adds when
    /// the arc bulges to the right of the direction of travel.
    #[must_use]
    pub fn area_term(&self) -> f64 {
        let shoelace = cross(self.start, self.end) / 2.0;
        shoelace + self.segment_area()
    }

    /// Signed area of the circular segment between chord and arc, in square metres:
    /// `r² (θ − sin θ) / 2`, positive for a positive bulge.
    #[must_use]
    pub fn segment_area(&self) -> f64 {
        match self.arc() {
            Some(a) => {
                let t = a.sweep.abs();
                a.radius * a.radius * (t - math::sin(t)) / 2.0 * a.sweep.signum()
            }
            None => 0.0,
        }
    }

    /// This edge's terms of the first moments of its outline's area, `(∫x dA, ∫y dA)`.
    /// The chord contributes the shoelace moment, and the segment its area times its
    /// centroid. The segment's centroid lies on the bisector, `4 r sin³α / (3 (2α − sin 2α))`
    /// from the centre, where α is half the included angle.
    #[must_use]
    pub fn moment_terms(&self) -> (f64, f64) {
        let (p, q) = (self.start, self.end);
        let c = cross(p, q);
        let mut mx = (p.x + q.x) * c / 6.0;
        let mut my = (p.y + q.y) * c / 6.0;
        if let Some(a) = self.arc() {
            let alpha = a.sweep.abs() / 2.0;
            let s = math::sin(alpha);
            let denominator = 3.0 * (2.0 * alpha - math::sin(2.0 * alpha));
            if denominator > 0.0 {
                let g = 4.0 * a.radius * s * s * s / denominator;
                let m = self.midpoint();
                let towards = sub(m, a.centre);
                let n = norm(towards);
                if n > 0.0 {
                    let centroid = add(a.centre, scale(towards, g / n));
                    let area = self.segment_area();
                    mx += area * centroid.x;
                    my += area * centroid.y;
                }
            }
        }
        (mx, my)
    }

    /// The smallest box holding the edge. For an arc it includes each point where the arc
    /// reaches furthest along an axis.
    #[must_use]
    pub fn bounds(&self) -> Bounds {
        let mut b = Bounds {
            min: Point2::new(self.start.x.min(self.end.x), self.start.y.min(self.end.y)),
            max: Point2::new(self.start.x.max(self.end.x), self.start.y.max(self.end.y)),
        };
        if let Some(a) = self.arc() {
            let quarter = [
                (0.0, Point2::new(a.centre.x + a.radius, a.centre.y)),
                (
                    math::PI / 2.0,
                    Point2::new(a.centre.x, a.centre.y + a.radius),
                ),
                (math::PI, Point2::new(a.centre.x - a.radius, a.centre.y)),
                (
                    -math::PI / 2.0,
                    Point2::new(a.centre.x, a.centre.y - a.radius),
                ),
            ];
            for (angle, p) in quarter {
                if a.covers_angle(angle, 0.0) {
                    b = b.union(Bounds { min: p, max: p });
                }
            }
        }
        b
    }

    /// The point of the edge nearest to `p`.
    #[must_use]
    pub fn closest_point(&self, p: Point2) -> Point2 {
        match self.arc() {
            Some(a) => {
                let v = sub(p, a.centre);
                let n = norm(v);
                if n > 0.0 {
                    let angle = math::atan2(v.y, v.x);
                    if a.covers_angle(angle, 0.0) {
                        return add(a.centre, scale(v, a.radius / n));
                    }
                }
                if dist(p, self.start) <= dist(p, self.end) {
                    self.start
                } else {
                    self.end
                }
            }
            None => {
                let d = sub(self.end, self.start);
                let len2 = dot(d, d);
                if len2 == 0.0 {
                    return self.start;
                }
                let t = (dot(sub(p, self.start), d) / len2).clamp(0.0, 1.0);
                if t == 0.0 {
                    self.start
                } else if t == 1.0 {
                    self.end
                } else {
                    add(self.start, scale(d, t))
                }
            }
        }
    }

    /// Distance in metres from `p` to the nearest point of the edge.
    #[must_use]
    pub fn distance(&self, p: Point2) -> f64 {
        dist(p, self.closest_point(p))
    }

    /// The same edge travelled the other way.
    #[must_use]
    pub fn reversed(&self) -> Self {
        Self::new(self.end, self.start, -self.bulge)
    }
}
