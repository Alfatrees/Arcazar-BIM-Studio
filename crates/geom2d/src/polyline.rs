//! Polylines and their offset engine (D-027), used by [`offset_polyline`] only (D-029).
//!
//! Verified scope (D-029): one distance on every segment, as for wall lines. With different
//! distances on a jagged outline its order of events was found to differ from an independent
//! step-by-step simulation; setbacks and the uniform offset use the moved-line method of
//! `offset` and `offset_per_edge` instead.
//!
//! An offset moves each segment parallel by its own distance: a line stays a line, an arc a
//! concentric arc. At each vertex the two moved segments are cut back or extended until they
//! meet, as a CAD program's offset does with its default "extend" gap type. Moving inward
//! shortens segments, moving outward lengthens them.
//!
//! The move is followed in time, as a weighted straight skeleton is built: every segment
//! starts on the original outline at time 0 and reaches its full distance at time 1, each at
//! its own speed. Two kinds of event change which segments meet, and are taken in the order
//! they happen:
//! - a segment shrinks to nothing: it is gone, and its two neighbours meet instead;
//! - a corner runs into another segment: the outline splits in two there, or, when the
//!   segment belongs to another outline (a hole, or another region), the two join into one.
//!
//! Between events nothing crosses, so the outlines at time 1 are the offset. Slivers thinner
//! than the length tolerance, and outlines that turn inside out as they vanish, are removed
//! as they appear. Nothing is flattened: the work and memory grow with the number of segments
//! and events only. Callers check what they return (D-028).
use crate::arc::Edge;
use crate::error::{ErrorCode, GeomError};
use crate::intersect;
use crate::math::{self, add, cross, dist, dot, norm, right, scale, sub};
use crate::tolerance::{AREA, LENGTH, MAX_COORDINATE};
use crate::types::{Outline, Point2, Region, Vertex};
use crate::validate;
use std::collections::BTreeMap;

/// Vertices joined in order by straight or arc segments, open or closed. Segment `i` runs
/// from vertex `i` to vertex `i + 1` with vertex `i`'s bulge; a closed polyline has one more
/// segment, from the last vertex back to the first, and is an outline. The last vertex of an
/// open polyline has no segment after it, so its bulge is not used.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct Polyline {
    vertices: Vec<Vertex>,
    closed: bool,
}

impl Polyline {
    /// A polyline through these vertices, in order. Not checked: [`offset_polyline`] checks.
    #[must_use]
    pub fn new(vertices: Vec<Vertex>, closed: bool) -> Self {
        Self { vertices, closed }
    }

    /// The vertices, in order.
    #[must_use]
    pub fn vertices(&self) -> &[Vertex] {
        &self.vertices
    }

    /// True when the last vertex joins the first.
    #[must_use]
    pub fn is_closed(&self) -> bool {
        self.closed
    }

    /// Number of segments: the number of vertices when closed, one fewer when open.
    #[must_use]
    pub fn segment_count(&self) -> usize {
        let n = self.vertices.len();
        if self.closed { n } else { n.saturating_sub(1) }
    }

    /// The segments, in order.
    pub fn segments(&self) -> impl Iterator<Item = Edge> + '_ {
        let n = self.vertices.len();
        (0..self.segment_count()).map(move |i| {
            let (a, b) = (self.vertices[i], self.vertices[(i + 1) % n]);
            Edge::new(a.point(), b.point(), a.bulge)
        })
    }

    /// Length in metres. Arcs count exactly: radius times included angle.
    #[must_use]
    pub fn length(&self) -> f64 {
        self.segments().map(|e| e.length()).sum()
    }

    /// Signed area in square metres when closed, positive counter-clockwise, with arcs
    /// counted exactly. `None` when open.
    #[must_use]
    pub fn area(&self) -> Option<f64> {
        self.closed
            .then(|| self.segments().map(|e| e.area_term()).sum())
    }
}

impl From<&Outline> for Polyline {
    fn from(o: &Outline) -> Self {
        Self::new(o.vertices().to_vec(), true)
    }
}

/// The polyline with segment `i` moved parallel by `distances[i]` metres: positive to the
/// right of travel, which is outward for a counter-clockwise closed polyline, negative to the
/// left. Lines stay lines and arcs stay concentric arcs. At each vertex the moved segments
/// are cut back or extended until they meet. A moved segment that shrinks to nothing on the
/// way is dropped and its neighbours meet; where a corner runs into another segment the
/// polyline splits there. So the result may be several polylines, or none.
///
/// # Errors
///
/// `NotFinite` for a coordinate, bulge or distance that is not finite. `Unsupported` for a
/// coordinate, arc or distance beyond [`MAX_COORDINATE`], for an open polyline whose end
/// runs into a moved segment, or a result that cannot be built.
/// `TooFewVertices` for fewer than two vertices (closed: three, or two with an arc).
/// `Unsupported` also for more than [`MAX_ARCS`] arc segments (D-029).
/// `ZeroLengthEdge` for two successive vertices at the same point. `SelfIntersecting` for a
/// polyline, open or closed, that crosses or touches itself. `EdgeCountMismatch` when the number of
/// distances is not the number of segments.
pub fn offset_polyline(p: &Polyline, distances: &[f64]) -> Result<Vec<Polyline>, GeomError> {
    check(p)?;
    check_distances(p.segment_count(), distances)?;
    let chains = [Chain {
        edges: p.segments().collect(),
        d: distances.to_vec(),
        closed: p.closed,
    }];
    let out = engine(&chains, None)?;
    Ok(out
        .into_iter()
        .map(|(edges, closed)| Polyline::new(to_vertices(&edges, closed), closed))
        .collect())
}

fn check(p: &Polyline) -> Result<(), GeomError> {
    if p.closed {
        return validate::validate(&Region::new(Outline::new(p.vertices.clone()), vec![]));
    }
    for (i, v) in p.vertices.iter().enumerate() {
        if !(v.x.is_finite() && v.y.is_finite() && v.bulge.is_finite()) {
            return Err(GeomError::new(
                ErrorCode::NotFinite,
                format!("vertex {i}: a coordinate or bulge is not a finite number"),
            ));
        }
        if v.x.abs() > MAX_COORDINATE || v.y.abs() > MAX_COORDINATE {
            return Err(GeomError::new(
                ErrorCode::Unsupported,
                format!("vertex {i}: a coordinate is beyond {MAX_COORDINATE} m"),
            ));
        }
    }
    if p.vertices.len() < 2 {
        return Err(GeomError::new(
            ErrorCode::TooFewVertices,
            format!(
                "an open polyline needs two vertices, it has {}",
                p.vertices.len()
            ),
        ));
    }
    for (i, e) in p.segments().enumerate() {
        if dist(e.start, e.end) <= LENGTH {
            return Err(GeomError::new(
                ErrorCode::ZeroLengthEdge,
                format!("segment {i}: its two vertices are the same point"),
            ));
        }
        let b = e.bounds();
        let within = |v: f64| v.is_finite() && v.abs() <= MAX_COORDINATE;
        let circle = !e.is_arc() || e.arc().is_some();
        if !(circle && within(b.min.x) && within(b.min.y) && within(b.max.x) && within(b.max.y)) {
            return Err(GeomError::new(
                ErrorCode::Unsupported,
                format!("segment {i}: the arc reaches beyond {MAX_COORDINATE} m"),
            ));
        }
    }
    let segs: Vec<Edge> = p.segments().collect();
    for i in 0..segs.len() {
        for j in i + 1..segs.len() {
            let m = intersect::edges(&segs[i], &segs[j]);
            // Neighbours share their vertex; anything else they share is a crossing.
            let shared = |q: &Point2| j == i + 1 && dist(*q, segs[i].end) <= LENGTH;
            if m.overlap || m.points.iter().any(|q| !shared(q)) {
                return Err(GeomError::new(
                    ErrorCode::SelfIntersecting,
                    format!("segments {i} and {j} cross or touch"),
                ));
            }
        }
    }
    Ok(())
}

pub(crate) fn check_distances(segments: usize, distances: &[f64]) -> Result<(), GeomError> {
    if distances.len() != segments {
        return Err(GeomError::new(
            ErrorCode::EdgeCountMismatch,
            format!(
                "{} distances were given for {segments} segments",
                distances.len()
            ),
        ));
    }
    if let Some(i) = distances.iter().position(|d| !d.is_finite()) {
        return Err(GeomError::new(
            ErrorCode::NotFinite,
            format!("the distance of segment {i} is not a finite number"),
        ));
    }
    Ok(())
}

/// Vertices for a list of joined edges.
pub(crate) fn to_vertices(edges: &[Edge], closed: bool) -> Vec<Vertex> {
    let mut v: Vec<Vertex> = edges
        .iter()
        .map(|e| Vertex::new(e.start.x, e.start.y, e.bulge))
        .collect();
    if !closed && let Some(last) = edges.last() {
        v.push(Vertex::line(last.end.x, last.end.y));
    }
    v
}

/// One polyline to offset: its segments, one distance each, and whether it is closed.
pub(crate) struct Chain {
    pub edges: Vec<Edge>,
    pub d: Vec<f64>,
    pub closed: bool,
}

#[derive(Debug, Clone, Copy)]
enum Carrier {
    /// The line through `p` along the unit direction `u`.
    Line { p: Point2, u: Point2 },
    /// The circle about `c` of radius `r`.
    Circle { c: Point2, r: f64 },
}

/// A moved segment: its line or circle, its ends, and for an arc its signed sweep.
#[derive(Debug, Clone, Copy)]
struct Seg {
    carrier: Carrier,
    start: Point2,
    end: Point2,
    sweep: f64,
}

fn unit(v: Point2) -> Option<Point2> {
    let n = norm(v);
    (n > 0.0).then(|| scale(v, 1.0 / n))
}

fn angle(c: Point2, p: Point2) -> f64 {
    math::atan2(p.y - c.y, p.x - c.x)
}

/// Segment `e` moved by `d` to the right of travel; `None` when an arc shrinks to nothing.
fn moved(e: &Edge, d: f64) -> Option<Seg> {
    match e.arc() {
        None => {
            let u = unit(sub(e.end, e.start))?;
            let n = scale(right(u), d);
            let s = add(e.start, n);
            Some(Seg {
                carrier: Carrier::Line { p: s, u },
                start: s,
                end: add(e.end, n),
                sweep: 0.0,
            })
        }
        Some(a) => {
            // Right of a counter-clockwise arc is away from its centre.
            let r = if a.sweep > 0.0 {
                a.radius + d
            } else {
                a.radius - d
            };
            if r.is_nan() || r <= LENGTH {
                return None;
            }
            let at = |ang: f64| {
                add(
                    a.centre,
                    Point2::new(r * math::cos(ang), r * math::sin(ang)),
                )
            };
            Some(Seg {
                carrier: Carrier::Circle { c: a.centre, r },
                start: at(a.start_angle),
                end: at(a.start_angle + a.sweep),
                sweep: a.sweep,
            })
        }
    }
}

/// Unit direction of travel at a point of the segment.
fn tangent(s: &Seg, at: Point2) -> Point2 {
    match s.carrier {
        Carrier::Line { u, .. } => u,
        Carrier::Circle { c, r } => {
            let k = s.sweep.signum() / r;
            Point2::new(-(at.y - c.y) * k, (at.x - c.x) * k)
        }
    }
}

/// The signed sweep round centre `c` from `from` to `to`, turning the way `sign` says, for a
/// piece of an arc that sweeps `old` before it is cut back or extended. Of the two ways the
/// result could go, it is taken positive (the same way as the arc) unless `to` lies in the
/// half of the rest of the circle next to `from`: then the piece has turned inside out, and
/// the sweep is negative. Any amount of cutting back is followed.
fn sweep_between(c: Point2, sign: f64, from: Point2, to: Point2, old: f64) -> f64 {
    let ahead = math::wrap_tau((angle(c, to) - angle(c, from)) * sign);
    let rest = math::TAU - old.abs().min(math::TAU);
    let turned = if ahead > old.abs() + rest / 2.0 {
        ahead - math::TAU
    } else {
        ahead
    };
    turned * sign
}

fn set_end(s: &mut Seg, p: Point2) {
    if let Carrier::Circle { c, .. } = s.carrier {
        s.sweep = sweep_between(c, s.sweep.signum(), s.start, p, s.sweep);
    }
    s.end = p;
}

fn set_start(s: &mut Seg, p: Point2) {
    if let Carrier::Circle { c, .. } = s.carrier {
        s.sweep = sweep_between(c, s.sweep.signum(), p, s.end, s.sweep);
    }
    s.start = p;
}

/// Where two carriers meet.
fn crossings(x: Carrier, y: Carrier) -> Vec<Point2> {
    match (x, y) {
        (Carrier::Line { p: p1, u: u1 }, Carrier::Line { p: p2, u: u2 }) => {
            let denom = cross(u1, u2);
            if denom.abs() <= 1e-12 {
                return Vec::new();
            }
            vec![add(p1, scale(u1, cross(sub(p2, p1), u2) / denom))]
        }
        (Carrier::Line { p, u }, Carrier::Circle { c, r })
        | (Carrier::Circle { c, r }, Carrier::Line { p, u }) => {
            let foot = add(p, scale(u, dot(sub(c, p), u)));
            let off = dist(c, foot);
            if off > r + LENGTH {
                return Vec::new();
            }
            let h2 = (r - off) * (r + off);
            if h2 <= 0.0 {
                return vec![foot];
            }
            let h = math::sqrt(h2);
            vec![sub(foot, scale(u, h)), add(foot, scale(u, h))]
        }
        (Carrier::Circle { c: c1, r: r1 }, Carrier::Circle { c: c2, r: r2 }) => {
            let between = sub(c2, c1);
            let d = norm(between);
            if d <= LENGTH || d > r1 + r2 + LENGTH || d < (r1 - r2).abs() - LENGTH {
                return Vec::new();
            }
            let a = (r1 * r1 - r2 * r2 + d * d) / (2.0 * d);
            let base = add(c1, scale(between, a / d));
            let h2 = r1 * r1 - a * a;
            if h2 <= 0.0 {
                return vec![base];
            }
            let h = math::sqrt(h2);
            let perp = Point2::new(-between.y / d, between.x / d);
            vec![sub(base, scale(perp, h)), add(base, scale(perp, h))]
        }
    }
}

/// The point where two carriers meet nearest the two ends to be joined.
fn nearest_meeting(x: Carrier, y: Carrier, a: Point2, b: Point2) -> Option<Point2> {
    crossings(x, y)
        .into_iter()
        .min_by(|p, q| (dist(*p, a) + dist(*p, b)).total_cmp(&(dist(*q, a) + dist(*q, b))))
}

/// The nearest two points of a line and a circle, or of two circles, that do not meet: the
/// first on `x`, the second on `y`. `None` for two lines, or two circles about one centre.
fn closest_pair(x: Carrier, y: Carrier) -> Option<(Point2, Point2)> {
    let on_circle =
        |c: Point2, r: f64, toward: Point2| unit(sub(toward, c)).map(|u| add(c, scale(u, r)));
    match (x, y) {
        (Carrier::Line { .. }, Carrier::Line { .. }) => None,
        (Carrier::Line { p, u }, Carrier::Circle { c, r }) => {
            let foot = add(p, scale(u, dot(sub(c, p), u)));
            Some((foot, on_circle(c, r, foot)?))
        }
        (Carrier::Circle { c, r }, Carrier::Line { p, u }) => {
            let foot = add(p, scale(u, dot(sub(c, p), u)));
            Some((on_circle(c, r, foot)?, foot))
        }
        (Carrier::Circle { c: c1, r: r1 }, Carrier::Circle { c: c2, r: r2 }) => {
            let u = unit(sub(c2, c1))?;
            // Each circle's two points on the line of centres; the nearest pair.
            let xs = [add(c1, scale(u, r1)), sub(c1, scale(u, r1))];
            let ys = [add(c2, scale(u, r2)), sub(c2, scale(u, r2))];
            let mut best: Option<(Point2, Point2)> = None;
            for px in xs {
                for py in ys {
                    if best.is_none_or(|(bx, by)| dist(px, py) < dist(bx, by)) {
                        best = Some((px, py));
                    }
                }
            }
            best
        }
    }
}

fn line_seg(a: Point2, b: Point2) -> Seg {
    let u = unit(sub(b, a)).unwrap_or(Point2::new(1.0, 0.0));
    Seg {
        carrier: Carrier::Line { p: a, u },
        start: a,
        end: b,
        sweep: 0.0,
    }
}

/// Joins `a`'s end to `b`'s start at original vertex `v`: both cut back or extended to their
/// meeting point. With a mitre `limit` (uniform offsets only), a meeting point that extends
/// the segments (an outward corner) and lies further than
/// `limit · |d|` from `v` is replaced by a square cut across the bisector, `|d|` from `v`.
/// Returns a connecting segment when one is needed: the square cut, or a step when the moved
/// segments never meet (parallel lines at different distances, or a line that misses a moved
/// arc's circle). The step runs along the normal at `v` of the segment moved further: that
/// one keeps its end on the normal, and the other is cut back or extended to the normal, as
/// where a setback changes along a straight wall.
fn join(
    a: &mut Seg,
    b: &mut Seg,
    v: Point2,
    d: f64,
    limit: Option<f64>,
    near: Option<Point2>,
) -> Option<Seg> {
    let (ea, sb) = (a.end, b.start);
    if dist(ea, sb) <= LENGTH {
        let m = math::mid(ea, sb);
        set_end(a, m);
        set_start(b, m);
        return None;
    }
    let (na, nb) = near.map_or((ea, sb), |q| (q, q));
    let Some(mut p) = nearest_meeting(a.carrier, b.carrier, na, nb) else {
        // A line and a circle, or two circles, that have drawn apart: joined by the shortest
        // link between them, which grows from nothing at the moment they part.
        if let Some((pa, pb)) = closest_pair(a.carrier, b.carrier) {
            set_end(a, pa);
            set_start(b, pb);
            return (dist(pa, pb) > LENGTH).then(|| line_seg(pa, pb));
        }
        let normal = |to: Point2| unit(sub(to, v)).map(|u| Carrier::Line { p: v, u });
        if dist(ea, v) >= dist(sb, v) {
            if let Some(x) = normal(ea).and_then(|n| nearest_meeting(b.carrier, n, sb, sb)) {
                set_start(b, x);
            }
        } else if let Some(x) = normal(sb).and_then(|n| nearest_meeting(a.carrier, n, ea, ea)) {
            set_end(a, x);
        }
        return (dist(a.end, b.start) > LENGTH).then(|| line_seg(a.end, b.start));
    };

    // Two arcs, or a line and an arc, meet twice. If the other meeting point lies close by,
    // on both kept parts, the two would cross there just beside the corner: the corner is
    // that point.
    let reach = 0.5 * dist(a.start, a.end).max(dist(b.start, b.end));
    for q in crossings(a.carrier, b.carrier) {
        let on_a = |x: Point2| along(a, a.start, x);
        let on_b = |x: Point2| along(b, x, b.end);
        if dist(p, q) < reach
            && on_a(q) > LENGTH
            && on_a(q) < on_a(p) - LENGTH
            && on_b(q) > LENGTH
            && on_b(q) < on_b(p) - LENGTH
        {
            p = q;
        }
    }
    let (ta, tb) = (tangent(a, ea), tangent(b, sb));
    let extends = dot(sub(p, ea), ta) > 0.0 || dot(sub(p, sb), tb) < 0.0;
    if extends
        && let Some(lim) = limit
        && dist(p, v) > lim * d.abs()
    {
        let sum = add(scale(right(ta), d), scale(right(tb), d));
        let u = unit(sum).unwrap_or(ta);
        let cut = Carrier::Line {
            p: add(v, scale(u, d.abs())),
            u: Point2::new(-u.y, u.x),
        };
        if let (Some(pa), Some(pb)) = (
            nearest_meeting(a.carrier, cut, ea, ea),
            nearest_meeting(b.carrier, cut, sb, sb),
        ) {
            set_end(a, pa);
            set_start(b, pb);
            return Some(line_seg(pa, pb));
        }
    }
    set_end(a, p);
    set_start(b, p);
    None
}

/// Joins `a`'s end to `b`'s start by a step along a fixed line through `at`: each is cut back
/// or extended to where it meets the line nearest `at`. Returns the step, unless it is
/// shorter than the length tolerance.
fn step_on(a: &mut Seg, b: &mut Seg, line: Carrier, at: Point2) -> Option<Seg> {
    if let Some(x) = nearest_meeting(a.carrier, line, at, at) {
        set_end(a, x);
    }
    if let Some(x) = nearest_meeting(b.carrier, line, at, at) {
        set_start(b, x);
    }
    (dist(a.end, b.start) > LENGTH).then(|| line_seg(a.end, b.start))
}

/// How far along a moved segment's line or circle, in its direction of travel, point `to`
/// lies from point `from`: for a circle, from 0 up to a full turn.
fn along(s: &Seg, from: Point2, to: Point2) -> f64 {
    match s.carrier {
        Carrier::Line { u, .. } => dot(sub(to, from), u),
        Carrier::Circle { c, r } => {
            math::wrap_tau((angle(c, to) - angle(c, from)) * s.sweep.signum()) * r
        }
    }
}

/// The length of a moved segment between two points on or near its carrier, measured the
/// way it runs: negative when they are in the wrong order. For an arc, the raw sweep adjusted
/// by how far each end has moved round the centre.
fn length_between(raw: &Seg, s: Point2, e: Point2) -> f64 {
    match raw.carrier {
        Carrier::Line { u, .. } => dot(sub(e, s), u),
        Carrier::Circle { c, r } => {
            sweep_between(c, raw.sweep.signum(), s, e, raw.sweep) * raw.sweep.signum() * r
        }
    }
}

/// The edge a moved segment makes; `None` when it is shorter than the length tolerance.
fn edge_of(s: &Seg) -> Result<Option<Edge>, GeomError> {
    if s.sweep.abs() >= math::TAU - 1e-9 {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            "an offset arc would close on itself",
        ));
    }
    if dist(s.start, s.end) <= LENGTH {
        return Ok(None);
    }
    let bulge = match s.carrier {
        Carrier::Line { .. } => 0.0,
        Carrier::Circle { .. } => math::tan(s.sweep / 4.0),
    };
    Ok(Some(Edge::new(s.start, s.end, bulge)))
}

/// The moving outlines: for each, which original segments it is made of, in order.
#[derive(Debug, Clone)]
struct Front {
    ids: Vec<usize>,
    closed: bool,
}

/// One edge of the moving outlines at some time.
#[derive(Debug, Clone, Copy)]
struct Piece {
    edge: Edge,
    front: usize,
    /// Position in its front: the segment, or for a step or square cut the corner after it.
    pos: usize,
    step: bool,
    /// The original segment it is part of.
    id: usize,
}

/// The moving outlines at one time: their edges, and the segments that have shrunk to
/// nothing, as (front, position).
struct State {
    pieces: Vec<Piece>,
    collapsed: Vec<(usize, usize)>,
}

/// Every original segment, its distance, and the moving outlines.
struct Wave {
    edges: Vec<Edge>,
    d: Vec<f64>,
    /// The segment that originally followed each one, so a corner can tell whether it is
    /// still an original vertex.
    next: Vec<Option<usize>>,
    limit: Option<f64>,
    fronts: Vec<Front>,
    /// Corners made by events, between segments that were not neighbours at first.
    corners: BTreeMap<(usize, usize), Corner>,
    /// Where each corner was at the last time the outlines were checked clean: of two points
    /// where its segments meet, it keeps to the one nearer, so it moves without jumping.
    last: BTreeMap<(usize, usize), Point2>,
    /// Which way each closed outline turned at that time (+1 or −1, 0 when too small to
    /// tell); empty after any change to the outlines.
    signs: Vec<f64>,
}

/// The signed area each outline encloses (closed ones; 0 for open ones).
fn front_areas(pieces: &[Piece], count: usize) -> Vec<f64> {
    let mut area = vec![0.0; count];
    for p in pieces {
        area[p.front] += p.edge.area_term();
    }
    area
}

/// A corner made by an event at point `at`. Where the two moved segments meet there, it
/// follows their meeting point (`step` is `None`). Where they do not, it is a step along the
/// line through `at` in direction `step`, fixed in place, to which both are cut or extended:
/// so the corner carries on from where the event left it.
#[derive(Debug, Clone, Copy)]
struct Corner {
    at: Point2,
    step: Option<Point2>,
}

fn unresolved() -> GeomError {
    GeomError::new(
        ErrorCode::Unsupported,
        "the offset could not be followed to its end: too many events",
    )
}

/// The edge a moved segment makes, of any length.
fn edge_any(s: &Seg) -> Edge {
    let bulge = match s.carrier {
        Carrier::Line { .. } => 0.0,
        Carrier::Circle { .. } => math::tan(s.sweep / 4.0),
    };
    Edge::new(s.start, s.end, bulge)
}

/// The elements of a cyclic list from position `from` forward to position `to`, both kept.
fn cyclic(ids: &[usize], from: usize, to: usize) -> Vec<usize> {
    let m = ids.len();
    let count = (to + m - from) % m + 1;
    (0..count).map(|k| ids[(from + k) % m]).collect()
}

impl Wave {
    /// One front's segments at time `t`, joined, with any steps or square cuts after them,
    /// and the positions of those that have shrunk to nothing.
    fn segments(&self, f: &Front, t: f64) -> (Vec<(Seg, Option<Seg>)>, Vec<usize>) {
        let m = f.ids.len();
        let mut raw = Vec::with_capacity(m);
        let mut gone = Vec::new();
        for (j, &i) in f.ids.iter().enumerate() {
            match moved(&self.edges[i], t * self.d[i]) {
                Some(s) => raw.push(s),
                None => gone.push(j),
            }
        }
        if !gone.is_empty() {
            return (Vec::new(), gone);
        }
        let mut segs = raw.clone();
        let mut extra: Vec<Option<Seg>> = vec![None; m];
        let corners = if f.closed { m } else { m.saturating_sub(1) };
        for j in 0..corners {
            let k = (j + 1) % m;
            let (a_id, b_id) = (f.ids[j], f.ids[k]);
            let original = self.next[a_id] == Some(b_id);
            let made = (!original)
                .then(|| self.corners.get(&(a_id, b_id)))
                .flatten();
            let v = if original {
                self.edges[b_id].start
            } else if let Some(c) = made {
                c.at
            } else {
                math::mid(self.edges[a_id].end, self.edges[b_id].start)
            };
            let limit = if original { self.limit } else { None };
            let (mut a, mut b) = (segs[j], segs[k]);
            extra[j] = match made.and_then(|c| c.step) {
                Some(u) => step_on(&mut a, &mut b, Carrier::Line { p: v, u }, v),
                None => {
                    let near = self.last.get(&(a_id, b_id)).copied().or(made.map(|c| c.at));
                    join(&mut a, &mut b, v, t * self.d[b_id], limit, near)
                }
            };
            segs[j] = a;
            segs[k] = b;
        }
        for j in 0..m {
            if length_between(&raw[j], segs[j].start, segs[j].end) <= 0.0 {
                gone.push(j);
            }
        }
        (segs.into_iter().zip(extra).collect(), gone)
    }

    fn state(&self, t: f64) -> Result<State, GeomError> {
        let mut pieces = Vec::new();
        let mut collapsed = Vec::new();
        for (c, f) in self.fronts.iter().enumerate() {
            let (segs, gone) = self.segments(f, t);
            collapsed.extend(gone.into_iter().map(|j| (c, j)));
            for (j, (s, x)) in segs.iter().enumerate() {
                pieces.push(Piece {
                    edge: edge_any(s),
                    front: c,
                    pos: j,
                    step: false,
                    id: f.ids[j],
                });
                if let Some(x) = x {
                    pieces.push(Piece {
                        edge: edge_any(x),
                        front: c,
                        pos: j,
                        step: true,
                        id: usize::MAX,
                    });
                }
            }
        }
        let finite = |p: Point2| p.x.is_finite() && p.y.is_finite();
        if pieces
            .iter()
            .any(|p| !(finite(p.edge.start) && finite(p.edge.end) && p.edge.bulge.is_finite()))
        {
            return Err(GeomError::new(
                ErrorCode::Unsupported,
                "the offset reaches beyond the numbers that can be computed",
            ));
        }
        Ok(State { pieces, collapsed })
    }

    /// True when nothing has shrunk to nothing, no edges cross and no outline has turned
    /// inside out at time `t`.
    fn valid(&self, t: f64) -> Result<bool, GeomError> {
        let s = self.state(t)?;
        Ok(s.collapsed.is_empty() && crossing(&s.pieces).is_none() && self.turned(&s).is_empty())
    }

    /// The closed outlines that now turn the other way from when last seen clean.
    fn turned(&self, s: &State) -> Vec<usize> {
        if self.signs.len() != self.fronts.len() {
            return Vec::new();
        }
        let area = front_areas(&s.pieces, self.fronts.len());
        (0..self.fronts.len())
            .filter(|&c| {
                self.fronts[c].closed && self.signs[c] != 0.0 && area[c] * self.signs[c] <= 0.0
            })
            .collect()
    }

    /// The first time after `t` at which the outlines stop being valid, found by sampling
    /// and then halving the interval to 1e-12; `None` when they stay valid to time 1.
    fn next_event(&self, t: f64) -> Result<Option<f64>, GeomError> {
        let mut lo = t;
        let mut hi = None;
        for k in 1..=8 {
            let s = t + (1.0 - t) * f64::from(k) / 8.0;
            if self.valid(s)? {
                lo = s;
            } else {
                hi = Some(s);
                break;
            }
        }
        let Some(mut hi) = hi else {
            return Ok(None);
        };
        for _ in 0..64 {
            if hi - lo <= 1e-12 {
                break;
            }
            let mid = 0.5 * (lo + hi);
            if self.valid(mid)? {
                lo = mid;
            } else {
                hi = mid;
            }
        }
        Ok(Some(hi))
    }

    /// Removes repeated neighbours (two parts of one segment that met again) and outlines
    /// left with too few segments.
    fn tidy(&mut self) {
        self.signs.clear();
        for f in &mut self.fronts {
            f.ids.dedup();
            while f.closed && f.ids.len() > 1 && f.ids.first() == f.ids.last() {
                f.ids.pop();
            }
        }
        // A closed outline of two straight segments encloses nothing.
        let edges = &self.edges;
        self.fronts.retain(|f| {
            if !f.closed {
                return !f.ids.is_empty();
            }
            f.ids.len() >= 3 || (f.ids.len() == 2 && f.ids.iter().any(|&i| edges[i].is_arc()))
        });
    }

    /// Drops closed outlines thinner than a few times the length tolerance: at an event, one
    /// such is the gap that has just closed, as the neck between two parts splitting apart.
    fn drop_slivers(&mut self, t: f64) -> Result<(), GeomError> {
        let s = self.state(t)?;
        let mut area = vec![0.0; self.fronts.len()];
        let mut length = vec![0.0; self.fronts.len()];
        for p in &s.pieces {
            area[p.front] += p.edge.area_term();
            length[p.front] += p.edge.length();
        }
        self.signs.clear();
        let mut c = 0;
        self.fronts.retain(|f| {
            let keep = !f.closed || area[c].abs() > 4.0 * LENGTH * length[c];
            c += 1;
            keep
        });
        Ok(())
    }

    /// Records the corner made at time `t` at point `at` between segments `a` and `b`: a
    /// meeting point if their moved lines or circles meet at `at`, else, where the event
    /// involved a step, a step through `at` along that step's line `along_step`.
    fn register(&mut self, (a, b): (usize, usize), at: Point2, along_step: Option<Point2>, t: f64) {
        if self.next[a] == Some(b) || a == b {
            return;
        }
        let (Some(sa), Some(sb)) = (
            moved(&self.edges[a], t * self.d[a]),
            moved(&self.edges[b], t * self.d[b]),
        ) else {
            return;
        };
        let meets = crossings(sa.carrier, sb.carrier)
            .into_iter()
            .any(|p| dist(p, at) <= MEET);
        let step = if meets { None } else { along_step };
        self.corners.insert((a, b), Corner { at, step });
    }

    /// Notes where every corner is at time `t`, when the outlines are clean.
    fn remember(&mut self, t: f64) -> Result<(), GeomError> {
        let s = self.state(t)?;
        self.signs = front_areas(&s.pieces, self.fronts.len())
            .into_iter()
            .map(|a| if a == 0.0 { 0.0 } else { a.signum() })
            .collect();
        self.last.clear();
        for f in &self.fronts {
            let (segs, _) = self.segments(f, t);
            let m = f.ids.len();
            for (j, (s, _)) in segs.iter().enumerate() {
                if f.closed || j + 1 < m {
                    self.last.insert((f.ids[j], f.ids[(j + 1) % m]), s.end);
                }
            }
        }
        Ok(())
    }

    fn remove(&mut self, collapsed: &[(usize, usize)], t: f64) {
        let mut sorted = collapsed.to_vec();
        sorted.sort_unstable();
        sorted.dedup();
        // The corners each run of vanished segments leaves, with where it vanished.
        let mut made = Vec::new();
        for (c, f) in self.fronts.iter().enumerate() {
            let gone: Vec<usize> = sorted.iter().filter(|x| x.0 == c).map(|x| x.1).collect();
            let m = f.ids.len();
            if gone.is_empty() || gone.len() >= m {
                continue;
            }
            let (segs, _) = self.segments(f, t);
            let is_gone = |p: usize| gone.contains(&p);
            for &j in &gone {
                let before = (j + m - 1) % m;
                if is_gone(before) || (!f.closed && j == 0) {
                    continue;
                }
                let mut after = j;
                while is_gone(after) && (f.closed || after + 1 < m) {
                    after = (after + 1) % m;
                }
                if is_gone(after) {
                    continue;
                }
                let at = match segs.get(j) {
                    Some((s, _)) => s.start,
                    None => match self.edges[f.ids[j]].arc() {
                        Some(arc) => arc.centre,
                        None => continue,
                    },
                };
                // A step beside the vanished run carries on, along its line.
                let last = (after + m - 1) % m;
                let step = [before, last]
                    .iter()
                    .find_map(|&p| segs.get(p).and_then(|(_, x)| *x))
                    .and_then(|x| unit(sub(x.end, x.start)));
                made.push(((f.ids[before], f.ids[after]), at, step));
            }
        }
        for &(c, j) in sorted.iter().rev() {
            self.fronts[c].ids.remove(j);
        }
        self.tidy();
        for (pair, at, step) in made {
            self.register(pair, at, step, t);
        }
    }

    /// A corner ran into a segment: split the outline, or join two outlines.
    fn event(
        &mut self,
        pieces: &[Piece],
        (i, j, x): (usize, usize, Point2),
        t: f64,
    ) -> Result<(), GeomError> {
        let end_dist = |e: &Edge| dist(x, e.start).min(dist(x, e.end));
        let (vp, hp) = if end_dist(&pieces[i].edge) <= end_dist(&pieces[j].edge) {
            (pieces[i], pieces[j])
        } else {
            (pieces[j], pieces[i])
        };
        let (vf, hf) = (vp.front, hp.front);
        let (vm, hm) = (self.fronts[vf].ids.len(), self.fronts[hf].ids.len());
        let at_end = dist(x, vp.edge.end) <= dist(x, vp.edge.start);
        let corner = if vp.step || at_end {
            (self.fronts[vf].closed || vp.pos + 1 < vm).then_some(vp.pos)
        } else if vp.pos > 0 {
            Some(vp.pos - 1)
        } else {
            self.fronts[vf].closed.then_some(vm - 1)
        };
        let Some(j) = corner else {
            return Err(GeomError::new(
                ErrorCode::Unsupported,
                "an end of an open polyline runs into a moved segment",
            ));
        };
        let k = if hp.step && dist(x, hp.edge.end) < dist(x, hp.edge.start) {
            (hp.pos + 1) % hm
        } else {
            hp.pos
        };
        // The two corners made: the segment before the corner meets the one hit, and the one
        // hit meets the segment after.
        let after = (j + 1) % vm;
        let (a_id, b_id, k_id) = (
            self.fronts[vf].ids[j],
            self.fronts[vf].ids[after],
            self.fronts[hf].ids[k],
        );

        let (x_ids, x_closed) = (self.fronts[vf].ids.clone(), self.fronts[vf].closed);
        let (y_ids, y_closed) = (self.fronts[hf].ids.clone(), self.fronts[hf].closed);
        let mut new: Vec<Front> = Vec::new();
        if vf == hf {
            let m = vm;
            if k == j || k == (j + 1) % m {
                // A corner ran into its own neighbour: what lies between the two crossing
                // pieces is a loop with nothing inside. An outline of two segments is all
                // loop, and goes. Otherwise the segments enclosed between them, the shorter
                // way round, are gone.
                if m <= 2 {
                    self.fronts.remove(vf);
                    self.tidy();
                    return Ok(());
                }
                let key = |p: &Piece| 2 * p.pos + usize::from(p.step);
                let (ka, kb) = (key(&vp).min(key(&hp)), key(&vp).max(key(&hp)));
                let inner: Vec<usize> =
                    (ka + 1..kb).filter(|k| k % 2 == 0).map(|k| k / 2).collect();
                let outer: Vec<usize> = (kb + 1..ka + 2 * m)
                    .filter(|k| k % 2 == 0)
                    .map(|k| (k / 2) % m)
                    .collect();
                let mut gone = if kb - ka <= m { inner } else { outer };
                // A segment and its own step crossing: the step has run back over it.
                if gone.is_empty() && vp.step != hp.step {
                    let seg = if vp.step { hp } else { vp };
                    gone.push(seg.pos);
                }
                if !gone.is_empty() && gone.len() < m && x_closed {
                    let collapsed: Vec<(usize, usize)> = gone.iter().map(|&p| (vf, p)).collect();
                    self.remove(&collapsed, t);
                    return Ok(());
                }
                // The corner's own two segments cross, beside a step between them: from here
                // they meet, at their crossing.
                // Or the two cross a second time beside their corner: the corner moves there.
                let pair = (x_ids[j], x_ids[(j + 1) % m]);
                if pair.0 == pair.1 || self.last.get(&pair).is_some_and(|p| dist(*p, x) <= LENGTH) {
                    return Err(unresolved());
                }
                if self.next[pair.0] != Some(pair.1) {
                    self.corners.insert(pair, Corner { at: x, step: None });
                }
                self.last.insert(pair, x);
                return Ok(());
            }
            if x_closed {
                new.push(Front {
                    ids: cyclic(&x_ids, (j + 1) % m, k),
                    closed: true,
                });
                new.push(Front {
                    ids: cyclic(&x_ids, k, j),
                    closed: true,
                });
            } else if k > j {
                new.push(Front {
                    ids: x_ids[j + 1..=k].to_vec(),
                    closed: true,
                });
                new.push(Front {
                    ids: [&x_ids[..=j], &x_ids[k..]].concat(),
                    closed: false,
                });
            } else {
                new.push(Front {
                    ids: x_ids[k..=j].to_vec(),
                    closed: true,
                });
                new.push(Front {
                    ids: [&x_ids[..=k], &x_ids[j + 1..]].concat(),
                    closed: false,
                });
            }
        } else {
            // The whole of the other outline, from the segment hit round to itself again.
            let y_round = || {
                let mut v = cyclic(&y_ids, k, (k + hm - 1) % hm);
                v.push(y_ids[k]);
                v
            };
            match (x_closed, y_closed) {
                (true, true) => {
                    let mut ids = cyclic(&x_ids, (j + 1) % vm, j);
                    ids.extend(y_round());
                    new.push(Front { ids, closed: true });
                }
                (true, false) => {
                    let mut ids = y_ids[..=k].to_vec();
                    ids.extend(cyclic(&x_ids, (j + 1) % vm, j));
                    ids.extend_from_slice(&y_ids[k..]);
                    new.push(Front { ids, closed: false });
                }
                (false, true) => {
                    let mut ids = x_ids[..=j].to_vec();
                    ids.extend(y_round());
                    ids.extend_from_slice(&x_ids[j + 1..]);
                    new.push(Front { ids, closed: false });
                }
                (false, false) => {
                    new.push(Front {
                        ids: [&x_ids[..=j], &y_ids[k..]].concat(),
                        closed: false,
                    });
                    new.push(Front {
                        ids: [&y_ids[..=k], &x_ids[j + 1..]].concat(),
                        closed: false,
                    });
                }
            }
        }
        let (a, b) = (vf.max(hf), vf.min(hf));
        self.fronts.remove(a);
        if b != a {
            self.fronts.remove(b);
        }
        self.fronts.extend(new);
        self.tidy();
        // Where a step took part, a new corner whose segments do not meet keeps its line.
        let step_line = [hp, vp]
            .iter()
            .find(|p| p.step)
            .and_then(|p| unit(sub(p.edge.end, p.edge.start)));
        self.register((a_id, k_id), x, step_line, t);
        self.register((k_id, b_id), x, step_line, t);
        Ok(())
    }
}

/// How far from every corner of both edges a crossing must lie to count: a corner that only
/// touches another edge, as just after a split or a join, is not a crossing.
const CLEAR: f64 = 2.0 * LENGTH;

/// How near the point of an event two moved segments must meet for the corner made there
/// to be a meeting point rather than a step.
const MEET: f64 = 10.0 * LENGTH;

/// For two edges on one line or one circle: `Some(true)` when they run the same way,
/// `Some(false)` when they run opposite ways. `None` when they are on different ones.
fn same_carrier(e: &Edge, f: &Edge) -> Option<bool> {
    match (e.arc(), f.arc()) {
        (None, None) => {
            let (u, w) = (sub(e.end, e.start), sub(f.end, f.start));
            let (lu, lw) = (norm(u), norm(w));
            ((cross(u, w) / (lu * lw)).abs() <= 1e-12
                && (cross(u, sub(f.start, e.start)) / lu).abs() <= LENGTH)
                .then_some(dot(u, w) > 0.0)
        }
        (Some(a), Some(b)) => (dist(a.centre, b.centre) <= LENGTH
            && (a.radius - b.radius).abs() <= LENGTH)
            .then_some(a.sweep * b.sweep > 0.0),
        _ => None,
    }
}

/// For two edges on one line or circle running the same way: the first end of either that
/// lies inside the other, clear of its ends; `None` when they do not overlap.
fn overlap(e: &Edge, f: &Edge) -> Option<Point2> {
    let inside = |g: &Edge, q: Point2| {
        g.distance(q) <= LENGTH && dist(q, g.start) > CLEAR && dist(q, g.end) > CLEAR
    };
    [e.start, e.end]
        .into_iter()
        .find(|q| inside(f, *q))
        .or_else(|| [f.start, f.end].into_iter().find(|q| inside(e, *q)))
}

/// The first two edges that cross, and where. A crossing counts only clear of every corner
/// of both edges, so neighbours meeting at their joint, and a corner just touching another
/// edge, do not count. Two edges on one line or circle that overlap running the same way
/// count, at the end of one lying inside the other: so two outlines meet face on, as across
/// a closing neck.
fn crossing(pieces: &[Piece]) -> Option<(usize, usize, Point2)> {
    let boxes: Vec<(f64, f64, f64, f64)> = pieces
        .iter()
        .map(|p| {
            let b = p.edge.bounds();
            (
                b.min.x - LENGTH,
                b.max.x + LENGTH,
                b.min.y - LENGTH,
                b.max.y + LENGTH,
            )
        })
        .collect();
    let short = |e: &Edge| dist(e.start, e.end) <= 2.0 * CLEAR;
    let near_corner = |e: &Edge, q: Point2| dist(q, e.start) <= CLEAR || dist(q, e.end) <= CLEAR;
    let mut pairs = validate::candidate_pairs(&boxes, |b| *b);
    pairs.sort_unstable();
    for (i, j) in pairs {
        let (e, f) = (pieces[i].edge, pieces[j].edge);
        if short(&e) || short(&f) {
            continue;
        }
        match same_carrier(&e, &f) {
            // Two parts of one segment, split apart earlier, lie on its line or circle.
            Some(true) if pieces[i].id == pieces[j].id => continue,
            Some(true) => {
                if let Some(q) = overlap(&e, &f) {
                    return Some((i, j, q));
                }
                continue;
            }
            Some(false) => continue,
            None => {}
        }
        for q in intersect::edges(&e, &f).points {
            if !(near_corner(&e, q) || near_corner(&f, q)) {
                return Some((i, j, q));
            }
        }
    }
    None
}
/// The most arc segments an outline or polyline may have to be offset (D-029). With more,
/// on jagged outlines the engine was seen to keep land it should remove, in a result that
/// is otherwise valid, so it cannot be caught afterwards.
pub const MAX_ARCS: usize = 3;

/// The offset engine: every chain moved and followed in time to its full distance, through
/// each event in order. Returns each resulting outline as its edges and whether it is closed.
/// `limit` is the mitre limit of uniform offsets, applied at original vertices only.
pub(crate) fn engine(
    chains: &[Chain],
    limit: Option<f64>,
) -> Result<Vec<(Vec<Edge>, bool)>, GeomError> {
    for c in chains {
        let arcs = c.edges.iter().filter(|e| e.is_arc()).count();
        if arcs > MAX_ARCS {
            return Err(GeomError::new(
                ErrorCode::Unsupported,
                format!(
                    "an outline with {arcs} curved edges cannot be offset: at most \
                     {MAX_ARCS} are supported (D-029); replace some arcs with straight edges"
                ),
            ));
        }
    }
    let mut wave = Wave {
        edges: Vec::new(),
        d: Vec::new(),
        next: Vec::new(),
        limit,
        fronts: Vec::new(),
        corners: BTreeMap::new(),
        last: BTreeMap::new(),
        signs: Vec::new(),
    };
    for ch in chains {
        let base = wave.edges.len();
        let m = ch.edges.len();
        if let Some(d) = ch.d.iter().find(|d| d.abs() > MAX_COORDINATE) {
            return Err(GeomError::new(
                ErrorCode::Unsupported,
                format!("an offset distance of {d} m is beyond {MAX_COORDINATE} m"),
            ));
        }
        wave.edges.extend_from_slice(&ch.edges);
        wave.d.extend_from_slice(&ch.d);
        wave.next.extend((0..m).map(|k| {
            if k + 1 < m {
                Some(base + k + 1)
            } else {
                ch.closed.then_some(base)
            }
        }));
        wave.fronts.push(Front {
            ids: (base..base + m).collect(),
            closed: ch.closed,
        });
    }
    wave.tidy();
    let mut t = 0.0;
    let budget = 16 * wave.edges.len() + 64;
    for _ in 0..budget {
        let s = wave.state(t)?;
        if !s.collapsed.is_empty() {
            wave.remove(&s.collapsed, t);
            wave.drop_slivers(t)?;
            continue;
        }
        if let Some(x) = crossing(&s.pieces) {
            wave.event(&s.pieces, x, t)?;
            wave.drop_slivers(t)?;
            continue;
        }
        // An outline that has turned inside out since last seen has shrunk away.
        let turned = wave.turned(&s);
        if !turned.is_empty() {
            for &c in turned.iter().rev() {
                wave.fronts.remove(c);
            }
            wave.tidy();
            continue;
        }
        wave.remember(t)?;
        if t >= 1.0 {
            return finish(&wave);
        }
        t = wave.next_event(t)?.unwrap_or(1.0);
    }
    Err(unresolved())
}

/// The outlines at time 1, as edges.
fn finish(wave: &Wave) -> Result<Vec<(Vec<Edge>, bool)>, GeomError> {
    let mut out = Vec::new();
    for f in &wave.fronts {
        let (segs, _) = wave.segments(f, 1.0);
        let mut edges = Vec::new();
        for (s, x) in &segs {
            edges.extend(edge_of(s)?);
            if let Some(x) = x {
                edges.extend(edge_of(x)?);
            }
        }
        let keep = if f.closed {
            edges.len() >= 2 && Outline::new(to_vertices(&edges, true)).signed_area().abs() > AREA
        } else {
            !edges.is_empty()
        };
        if keep {
            out.push((edges, f.closed));
        }
    }
    Ok(out)
}
