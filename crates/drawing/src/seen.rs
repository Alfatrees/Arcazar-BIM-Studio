//! What is seen level from one side, or cut by an upright plane (B0.28 R4, R5): elevations and
//! sections as lines and areas in metres.
//!
//! Everything in the model stands upright: a footprint with a base and floors above it. Seen
//! level, each side of a footprint is a rectangle: as wide as the side looks from there, as high
//! as the element. A side is hidden where another stands nearer. That is worked out strip by
//! strip between the places where a side begins or ends or two sides pass through each other,
//! since between two such places the order of the sides does not change.
//!
//! Points of the view are `[across, up]`: across from the view's point to the right, up from the
//! site's datum.

use geom2d::tolerance::LENGTH;
use serde::{Deserialize, Serialize};

use crate::{DrawingError, SAGITTA};

/// An upright element: a footprint, its base and the top of each floor.
#[derive(Debug, Clone, PartialEq)]
pub struct Mass {
    /// Its identity, given back with each line and area.
    pub id: String,
    /// The footprint `[x, y, bulge]`, metres, in either direction.
    pub footprint: Vec<[f64; 3]>,
    /// The level of its base, metres.
    pub base: f64,
    /// The level of the top of each floor, metres, upwards; the last is the top.
    pub floors: Vec<f64>,
}

/// Where a view is taken from.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ViewFrom {
    /// The point counted from: for a section, the start of its line.
    pub at: [f64; 2],
    /// The direction to the right of the view, of any length. The view looks to its left: right
    /// is east when it looks north.
    pub along: [f64; 2],
    /// For a section, the length of its line and the depth seen behind it, metres. An elevation
    /// has none and sees everything.
    pub cut: Option<[f64; 2]>,
}

/// How a line or an area stands in the view.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[cfg_attr(feature = "schema", schemars(rename = "SeenState"))]
#[serde(rename_all = "snake_case")]
pub enum State {
    /// The section's line goes through it.
    Cut,
    /// Seen.
    Seen,
    /// Something nearer stands before it.
    Hidden,
}

/// A line of the view.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SeenLine {
    /// The element it belongs to.
    pub of: String,
    /// Start, `[across, up]`, metres.
    pub from: [f64; 2],
    /// End.
    pub to: [f64; 2],
    /// Cut, seen or hidden.
    pub state: State,
}

/// An upright rectangle of the view: a part of an element that is cut or seen. No two areas
/// that are seen lie over each other.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SeenArea {
    /// The element it belongs to.
    pub of: String,
    /// Its lower left corner, `[across, up]`, metres.
    pub from: [f64; 2],
    /// Its upper right corner.
    pub to: [f64; 2],
    /// Cut or seen.
    pub state: State,
}

/// What a view shows of the elements.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Seen {
    /// The lines.
    pub lines: Vec<SeenLine>,
    /// The areas.
    pub areas: Vec<SeenArea>,
}

type Span = [f64; 2];

/// The view's own directions: a point as `[across, away]`.
struct Frame {
    at: [f64; 2],
    along: [f64; 2],
}

impl Frame {
    fn new(view: &ViewFrom) -> Result<Self, DrawingError> {
        let long = libm::hypot(view.along[0], view.along[1]);
        if !long.is_finite() || long <= LENGTH || !view.at.iter().all(|v| v.is_finite()) {
            return Err(DrawingError {
                code: "core.drawings.no_direction",
                message: "The view needs a direction to look in.".into(),
            });
        }
        if let Some([length, depth]) = view.cut
            && !(length.is_finite() && depth.is_finite() && length > LENGTH && depth > LENGTH)
        {
            return Err(DrawingError {
                code: "core.drawings.no_line",
                message: "The section needs a line with a length, and a depth behind it.".into(),
            });
        }
        Ok(Self {
            at: view.at,
            along: view.along.map(|v| v / long),
        })
    }

    fn place(&self, p: [f64; 2]) -> [f64; 2] {
        let (x, y) = (p[0] - self.at[0], p[1] - self.at[1]);
        let [c, s] = self.along;
        [x * c + y * s, y * c - x * s]
    }
}

/// How far across a footprint reaches in the view, metres.
///
/// # Errors
///
/// As [`seen`].
pub fn reach(view: &ViewFrom, footprint: &[[f64; 3]]) -> Result<Span, DrawingError> {
    let frame = Frame::new(view)?;
    let all = corners(&frame, footprint, view.cut);
    let across = || all.iter().map(|c| c.p[0]);
    Ok([
        across().fold(f64::INFINITY, f64::min),
        across().fold(f64::NEG_INFINITY, f64::max),
    ])
}

/// A corner of a footprint in the view; `real` is false for one that only divides a curve or a
/// straight side, or where a curve runs on smoothly.
struct Corner {
    p: [f64; 2],
    real: bool,
    /// The circle that the side from here to the next corner lies on, if it is curved.
    arc: Option<Circle>,
}

/// A circle in the view: its centre and its radius.
#[derive(Clone, Copy)]
struct Circle {
    centre: [f64; 2],
    radius: f64,
}

/// The footprint in the view, anticlockwise, its curves cut into chords. A corner on the line of
/// a section, at its depth or at an end of it lies there exactly, so that rounding never decides
/// what is cut or seen.
fn corners(frame: &Frame, footprint: &[[f64; 3]], cut: Option<Span>) -> Vec<Corner> {
    let exact = |v: f64, end: f64| {
        let ends = [0.0, end];
        ends.into_iter()
            .find(|e| (v - e).abs() <= LENGTH)
            .unwrap_or(v)
    };
    let on_line = |[x, y]: [f64; 2]| match cut {
        Some([length, depth]) => [exact(x, length), exact(y, depth)],
        None => [x, y],
    };
    let n = footprint.len();
    // The sides with a length: start, end, bulge.
    let sides: Vec<([f64; 2], [f64; 2], f64)> = (0..n)
        .map(|i| {
            let (v, w) = (footprint[i], footprint[(i + 1) % n]);
            (frame.place([v[0], v[1]]), frame.place([w[0], w[1]]), v[2])
        })
        .filter(|(a, b, _)| libm::hypot(b[0] - a[0], b[1] - a[1]) > LENGTH)
        .collect();
    let mut out = Vec::with_capacity(sides.len());
    for (i, &(a, b, bulge)) in sides.iter().enumerate() {
        let before = sides[(i + sides.len() - 1) % sides.len()];
        let (into, on) = (heading(before)[1], heading((a, b, bulge))[0]);
        let long = |(a, b, _): ([f64; 2], [f64; 2], f64)| libm::hypot(b[0] - a[0], b[1] - a[1]);
        // A turn too small to move the end of the shorter side is none.
        let short = long(before).min(long((a, b, bulge)));
        let turns = (into[0] * on[1] - into[1] * on[0]).abs() * short > LENGTH;
        let (points, arc) = chords(a, b, bulge, cut);
        out.push(Corner {
            arc,
            p: on_line(a),
            real: turns || into[0] * on[0] + into[1] * on[1] < 0.0,
        });
        out.extend(points.into_iter().map(|p| Corner {
            p: on_line(p),
            real: false,
            arc,
        }));
    }
    let twice: f64 = (0..out.len())
        .map(|i| {
            let (p, q) = (out[i].p, out[(i + 1) % out.len()].p);
            p[0] * q[1] - q[0] * p[1]
        })
        .sum();
    if twice < 0.0 {
        out.reverse();
        // Each side now begins where it ended, so its circle moves with it.
        let arcs: Vec<_> = out.iter().map(|c| c.arc).collect();
        for (i, c) in out.iter_mut().enumerate() {
            c.arc = arcs[(i + 1) % arcs.len()];
        }
    }
    out
}

/// The direction of a side where it begins and where it ends.
fn heading((a, b, bulge): ([f64; 2], [f64; 2], f64)) -> [[f64; 2]; 2] {
    let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
    let long = libm::hypot(dx, dy);
    let half = 2.0 * libm::atan(bulge);
    let (s, c) = (libm::sin(half) / long, libm::cos(half) / long);
    [
        [dx * c + dy * s, dy * c - dx * s],
        [dx * c - dy * s, dy * c + dx * s],
    ]
}

/// The points that divide the arc from `a` to `b`: as far apart as the drawing's curves are, and
/// exactly where it turns in the view and where it meets the line and the depth of a section.
/// With them the circle of the arc; a straight side has neither.
fn chords(
    a: [f64; 2],
    b: [f64; 2],
    bulge: f64,
    cut: Option<Span>,
) -> (Vec<[f64; 2]>, Option<Circle>) {
    let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
    let chord = libm::hypot(dx, dy);
    // As flat as the tolerance: a straight side.
    if chord * bulge.abs() / 2.0 <= LENGTH {
        return (Vec::new(), None);
    }
    let sweep = 4.0 * libm::atan(bulge);
    let radius = chord * (1.0 + bulge * bulge) / (4.0 * bulge.abs());
    let step = 2.0 * libm::acos((1.0 - SAGITTA / radius).clamp(0.0, 1.0));
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let parts = libm::ceil((sweep.abs() / step).clamp(1.0, 720.0)) as u32;
    // The centre lies beside the middle of the chord.
    let off = (1.0 - bulge * bulge) / (4.0 * bulge);
    let centre = [
        f64::midpoint(a[0], b[0]) - dy * off,
        f64::midpoint(a[1], b[1]) + dx * off,
    ];
    let from = libm::atan2(a[1] - centre[1], a[0] - centre[0]);
    let mut at: Vec<f64> = (1..parts)
        .map(|k| sweep * f64::from(k) / f64::from(parts))
        .collect();
    let quarter = std::f64::consts::FRAC_PI_2;
    let mut turns = vec![0.0, quarter, 2.0 * quarter, 3.0 * quarter];
    for level in cut.iter().flat_map(|c| [0.0, c[1]]) {
        let up = (level - centre[1]) / radius;
        if up.abs() < 1.0 {
            let t = libm::asin(up);
            turns.extend([t, 2.0 * quarter - t]);
        }
    }
    // Counted along the arc from its start, in its own direction.
    let sign = sweep.signum();
    at.extend(
        turns
            .into_iter()
            .map(|t| sign * (sign * (t - from)).rem_euclid(4.0 * quarter)),
    );
    at.retain(|t| {
        let along = t.abs() * radius;
        along > LENGTH && along < sweep.abs() * radius - LENGTH
    });
    at.sort_by(|p, q| p.abs().total_cmp(&q.abs()));
    at.dedup_by(|p, q| (*p - *q).abs() * radius <= LENGTH);
    let points = at
        .into_iter()
        .map(|t| {
            let (s, c) = (libm::sin(from + t), libm::cos(from + t));
            [centre[0] + radius * c, centre[1] + radius * s]
        })
        .collect();
    (points, Some(Circle { centre, radius }))
}

/// The parts of the line of the view that lie inside a footprint, as spans across; the flags say
/// whether an end is a side of the footprint, and not the end of the section's line.
///
/// It is inside where the footprint lies on both sides of the line: a side that only runs along
/// the line, or a corner that touches it, is not cut.
fn inside(outline: &[Corner], length: f64) -> Vec<(Span, [bool; 2])> {
    let n = outline.len();
    // Just before the line, or just behind it.
    let along = |front: fn(f64) -> bool| -> Vec<Span> {
        let mut meets: Vec<f64> = (0..n)
            .filter_map(|i| {
                let (a, b) = (outline[i].p, outline[(i + 1) % n].p);
                (front(a[1]) != front(b[1])).then(|| a[0] + (b[0] - a[0]) * a[1] / (a[1] - b[1]))
            })
            .collect();
        meets.sort_by(f64::total_cmp);
        joined(meets.as_chunks::<2>().0.to_vec())
    };
    let (before, behind) = (along(|y| y < 0.0), along(|y| y <= 0.0));
    let mut out = Vec::new();
    for b in &before {
        for a in &behind {
            let [from, to] = [a[0].max(b[0]), a[1].min(b[1])];
            let span = [from.max(0.0), to.min(length)];
            if span[1] - span[0] > LENGTH {
                out.push((span, [from >= -LENGTH, to <= length + LENGTH]));
            }
        }
    }
    out
}

/// The parts of a section's line that lie inside a footprint, as spans across, metres: where a
/// room is cut.
///
/// # Errors
///
/// As [`seen`]; an elevation, which cuts nothing, gives none.
pub fn cut_spans(view: &ViewFrom, footprint: &[[f64; 3]]) -> Result<Vec<Span>, DrawingError> {
    let frame = Frame::new(view)?;
    let Some([length, _]) = view.cut else {
        return Ok(Vec::new());
    };
    let spans = inside(&corners(&frame, footprint, view.cut), length);
    Ok(spans.into_iter().map(|(s, _)| s).collect())
}

/// One side of an element that faces the viewer, or a part of it that is cut.
struct Side {
    mass: usize,
    across: Span,
    /// How far away its left and its right end stand.
    away: Span,
    /// Whether its ends are corners, where an upright line stands.
    ends: [bool; 2],
    /// The circle it lies on, if it is curved.
    arc: Option<Circle>,
    cut: bool,
}

impl Side {
    fn away_at(&self, x: f64) -> f64 {
        // A curve has a point at each quarter turn, so a part of it is all nearer than the centre
        // of its circle, or all further.
        if let Some(Circle { centre, radius }) = self.arc {
            let half = libm::sqrt((radius * radius - (x - centre[0]) * (x - centre[0])).max(0.0));
            let nearer = f64::midpoint(self.away[0], self.away[1]) < centre[1];
            return centre[1] + if nearer { -half } else { half };
        }
        let t = (x - self.across[0]) / (self.across[1] - self.across[0]);
        self.away[0] + (self.away[1] - self.away[0]) * t
    }
}

/// The part of a side from `a` to `b` that a section shows: behind the line, not deeper than the
/// view, and between the ends of the line.
fn within(mut a: [f64; 2], mut b: [f64; 2], cut: Option<Span>) -> Option<([f64; 2], [f64; 2])> {
    if let Some([length, depth]) = cut {
        for (axis, low, high) in [(1, 0.0, depth), (0, 0.0, length)] {
            let (p, q) = (a, b);
            let at = |v: f64| {
                let t = (v - p[axis]) / (q[axis] - p[axis]);
                [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
            };
            let (least, most) = (p[axis].min(q[axis]), p[axis].max(q[axis]));
            // A side that runs along the section's line stands behind it.
            let on_line = axis == 1 && least == low && most == low;
            if (most <= low && !on_line) || least >= high {
                return None;
            }
            for (end, value) in [(&mut a, p[axis]), (&mut b, q[axis])] {
                if value < low {
                    *end = at(low);
                } else if value > high {
                    *end = at(high);
                }
            }
        }
    }
    (b[0] - a[0] > LENGTH).then_some((a, b))
}

fn sides_of(mass: usize, outline: &[Corner], cut: Option<Span>) -> Vec<Side> {
    let n = outline.len();
    // Going round anticlockwise, a side that runs to the right faces the viewer.
    let faces = |i: usize| outline[(i + 1) % n].p[0] - outline[i % n].p[0] > LENGTH;
    let mut out: Vec<Side> = (0..n)
        .filter(|&i| faces(i))
        .filter_map(|i| {
            let (from, to) = (&outline[i], &outline[(i + 1) % n]);
            let (a, b) = within(from.p, to.p, cut)?;
            Some(Side {
                mass,
                across: [a[0], b[0]],
                away: [a[1], b[1]],
                // On a curve a line stands only where the curve turns away.
                ends: [
                    a == from.p && (from.real || !faces(i + n - 1)),
                    b == to.p && (to.real || !faces(i + 1)),
                ],
                arc: from.arc,
                cut: false,
            })
        })
        .collect();
    if let Some([length, _]) = cut {
        out.extend(
            inside(outline, length)
                .into_iter()
                .map(|(across, ends)| Side {
                    mass,
                    across,
                    away: [0.0, 0.0],
                    ends,
                    arc: None,
                    cut: true,
                }),
        );
    }
    out
}

/// The spans joined where they touch or overlap, in order.
fn joined(mut spans: Vec<Span>) -> Vec<Span> {
    spans.sort_by(|a, b| a[0].total_cmp(&b[0]));
    let mut out: Vec<Span> = Vec::new();
    for s in spans {
        match out.last_mut() {
            Some(last) if s[0] <= last[1] + LENGTH => last[1] = last[1].max(s[1]),
            _ => out.push(s),
        }
    }
    out
}

/// `spans` less `taken`, both joined.
fn less(spans: &[Span], taken: &[Span]) -> Vec<Span> {
    let mut out = Vec::new();
    for &[from, to] in spans {
        let mut at = from;
        for t in taken.iter().filter(|t| t[1] > from && t[0] < to) {
            if t[0] - at > LENGTH {
                out.push([at, t[0]]);
            }
            at = at.max(t[1]);
        }
        if to - at > LENGTH {
            out.push([at, to]);
        }
    }
    out
}

/// A part of a side between two places where the order may change, and what of its height is seen.
struct Strip {
    across: Span,
    seen: Vec<Span>,
}

/// What an element takes of the view, to leave out at once those that cannot hide a side.
struct Reach {
    /// Its sides, as places in the list of all.
    sides: std::ops::Range<usize>,
    across: Span,
    /// How far away its nearest point stands.
    nearest: f64,
}

impl Reach {
    fn new(sides: std::ops::Range<usize>, all: &[Side]) -> Self {
        let own = &all[sides.clone()];
        let least = |of: fn(&Side) -> f64| own.iter().map(of).fold(f64::INFINITY, f64::min);
        Self {
            across: [least(|s| s.across[0]), -least(|s| -s.across[1])],
            nearest: least(|s| s.away[0].min(s.away[1])),
            sides,
        }
    }
}

fn strips(k: usize, sides: &[Side], heights: &[Span], reaches: &[Reach]) -> Vec<Strip> {
    let s = &sides[k];
    let own = heights[s.mass];
    if s.cut {
        return vec![Strip {
            across: s.across,
            seen: vec![own],
        }];
    }
    // A curve goes beyond its ends by the sagitta of its chord, and so may the other.
    let furthest = s.away[0].max(s.away[1]) + LENGTH + 2.0 * SAGITTA;
    let others: Vec<(usize, &Side)> = reaches
        .iter()
        .filter(|r| r.across[0] < s.across[1] && r.across[1] > s.across[0] && r.nearest <= furthest)
        .flat_map(|r| r.sides.clone().map(|j| (j, &sides[j])))
        .filter(|&(j, o)| {
            let h = heights[o.mass];
            j != k
                && o.across[0] < s.across[1]
                && o.across[1] > s.across[0]
                && h[0] < own[1]
                && h[1] > own[0]
                && (o.cut || o.away[0].min(o.away[1]) <= furthest)
        })
        .collect();
    let mut places = vec![s.across[0], s.across[1]];
    for (_, o) in &others {
        places.extend(o.across);
        // Where the two pass through each other.
        let (lo, hi) = (o.across[0].max(s.across[0]), o.across[1].min(s.across[1]));
        let gap = |x: f64| o.away_at(x) - s.away_at(x);
        let (a, b) = (gap(lo), gap(hi));
        if (a < 0.0) != (b < 0.0) {
            places.push(if s.arc.is_none() && o.arc.is_none() {
                lo + (hi - lo) * a / (a - b)
            } else {
                // Halved until it is exact: 60 times reaches the last digit of any length.
                let (mut p, mut q) = (lo, hi);
                for _ in 0..60 {
                    let mid = f64::midpoint(p, q);
                    if (gap(mid) < 0.0) == (a < 0.0) {
                        p = mid;
                    } else {
                        q = mid;
                    }
                }
                p
            });
        }
    }
    places.retain(|x| (s.across[0]..=s.across[1]).contains(x));
    places.sort_by(f64::total_cmp);
    let mut out: Vec<Strip> = Vec::new();
    let mut from = s.across[0];
    for to in places {
        if to - from <= LENGTH {
            continue;
        }
        let mid = f64::midpoint(from, to);
        let away = s.away_at(mid);
        let mut before: Vec<Span> = others
            .iter()
            .filter(|(j, o)| {
                if !(o.across[0] < mid && mid < o.across[1]) {
                    return false;
                }
                let nearer = away - o.away_at(mid);
                // Two sides in one plane: the first one is drawn.
                o.cut || nearer > LENGTH || (nearer >= -LENGTH && *j < k)
            })
            .map(|(_, o)| heights[o.mass])
            .collect();
        // What stands in the ground is not seen.
        if own[0] < 0.0 {
            before.push([own[0], 0.0]);
        }
        let seen = less(&[own], &joined(before));
        match out.last_mut() {
            Some(last) if last.seen == seen => last.across[1] = to,
            _ => out.push(Strip {
                across: [from, to],
                seen,
            }),
        }
        from = to;
    }
    // A last sliver, thinner than the tolerance, belongs to the strip beside it.
    if let Some(last) = out.last_mut() {
        last.across[1] = s.across[1];
    }
    out
}

/// What is seen of the elements from one side, or cut by a section's line and seen behind it.
///
/// Each element gives its outline, its floor lines and its upright corners; a curve gives an
/// upright line only where it turns away from the viewer.
///
/// # Errors
///
/// `core.drawings.no_direction`; `core.drawings.no_line` for a section whose line has no length
/// or no depth; `core.drawings.bad_block` naming an element that has no footprint or no height.
pub fn seen(masses: &[Mass], view: &ViewFrom) -> Result<Seen, DrawingError> {
    let frame = Frame::new(view)?;
    let mut sides = Vec::new();
    let mut heights = Vec::with_capacity(masses.len());
    let mut reaches = Vec::with_capacity(masses.len());
    for (i, m) in masses.iter().enumerate() {
        let sound = m.footprint.len() >= 2
            && m.footprint.iter().flatten().all(|v| v.is_finite())
            && m.base.is_finite()
            && m.floors.iter().all(|z| z.is_finite());
        let top = m.floors.last().copied().unwrap_or(m.base);
        if !sound || top - m.base <= LENGTH {
            return Err(crate::bad_block(&m.id));
        }
        heights.push([m.base, top]);
        let first = sides.len();
        sides.extend(sides_of(
            i,
            &corners(&frame, &m.footprint, view.cut),
            view.cut,
        ));
        reaches.push(Reach::new(first..sides.len(), &sides));
    }
    let mut of: Vec<Vec<(usize, Vec<Strip>)>> = masses.iter().map(|_| Vec::new()).collect();
    for (k, s) in sides.iter().enumerate() {
        of[s.mass].push((k, strips(k, &sides, &heights, &reaches)));
    }
    let mut out = Seen::default();
    for ((m, own), height) in masses.iter().zip(&of).zip(&heights) {
        let mut draw = Pen {
            of: &m.id,
            out: &mut out,
        };
        for (cut, state) in [(true, State::Cut), (false, State::Seen)] {
            let of = own.iter().filter(|(k, _)| sides[*k].cut == cut);
            draw.areas(of.flat_map(|(_, strips)| strips), state);
        }
        let cut: Vec<Span> = parts(&sides, own, true, |_| true);
        for &up in std::iter::once(&m.base).chain(&m.floors) {
            let at = |s: &Strip| {
                s.seen
                    .iter()
                    .any(|h| h[0] - LENGTH <= up && up <= h[1] + LENGTH)
            };
            let seen = less(&parts(&sides, own, false, at), &cut);
            let hidden = parts(&sides, own, false, |s| !at(s));
            let hidden = less(&less(&hidden, &seen), &cut);
            for (spans, state) in [
                (&cut, State::Cut),
                (&seen, State::Seen),
                (&hidden, State::Hidden),
            ] {
                for &[a, b] in spans {
                    draw.line([a, up], [b, up], state);
                }
            }
        }
        for (x, state, seen) in uprights(&sides, own) {
            for &[a, b] in &seen {
                draw.line([x, a], [x, b], state);
            }
            for [a, b] in less(&[*height], &seen) {
                draw.line([x, a], [x, b], State::Hidden);
            }
        }
    }
    Ok(out)
}

/// The strips of an element's cut parts, or of its sides, that pass `which`, as spans across.
fn parts(
    sides: &[Side],
    own: &[(usize, Vec<Strip>)],
    cut: bool,
    which: impl Fn(&Strip) -> bool,
) -> Vec<Span> {
    joined(
        own.iter()
            .filter(|(k, _)| sides[*k].cut == cut)
            .flat_map(|(_, strips)| strips.iter().filter(|s| which(s)).map(|s| s.across))
            .collect(),
    )
}

/// The upright lines of an element: where each stands and what of its height is seen. Two at one
/// place are one.
fn uprights(sides: &[Side], own: &[(usize, Vec<Strip>)]) -> Vec<(f64, State, Vec<Span>)> {
    let mut all: Vec<(f64, bool, Vec<Span>)> = Vec::new();
    for (k, strips) in own {
        let s = &sides[*k];
        for (end, strip) in [strips.first(), strips.last()].into_iter().enumerate() {
            if let (true, Some(strip)) = (s.ends[end], strip) {
                all.push((s.across[end], s.cut, strip.seen.clone()));
            }
        }
    }
    all.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut out: Vec<(f64, State, Vec<Span>)> = Vec::new();
    for (x, cut, seen) in all {
        let state = if cut { State::Cut } else { State::Seen };
        match out.last_mut() {
            Some(last) if x - last.0 <= LENGTH => {
                last.2 = joined([std::mem::take(&mut last.2), seen].concat());
                if cut {
                    last.1 = state;
                }
            }
            _ => out.push((x, state, seen)),
        }
    }
    out
}

struct Pen<'a> {
    of: &'a str,
    out: &'a mut Seen,
}

impl Pen<'_> {
    fn line(&mut self, from: [f64; 2], to: [f64; 2], state: State) {
        self.out.lines.push(SeenLine {
            of: self.of.to_string(),
            from,
            to,
            state,
        });
    }

    /// The areas of these strips; those of one height that touch are one.
    fn areas<'s>(&mut self, strips: impl Iterator<Item = &'s Strip>, state: State) {
        let mut all: Vec<(Span, Span)> = strips
            .flat_map(|s| s.seen.iter().map(|h| (*h, s.across)))
            .collect();
        all.sort_by(|(h, a), (k, b)| {
            let by = |x: &Span, y: &Span| x[0].total_cmp(&y[0]).then(x[1].total_cmp(&y[1]));
            by(h, k).then(by(a, b))
        });
        let mut one: Vec<(Span, Span)> = Vec::new();
        for (h, a) in all {
            match one.last_mut() {
                Some((k, b)) if *k == h && a[0] <= b[1] + LENGTH => b[1] = b[1].max(a[1]),
                _ => one.push((h, a)),
            }
        }
        self.out
            .areas
            .extend(one.into_iter().map(|(h, a)| SeenArea {
                of: self.of.to_string(),
                from: [a[0], h[0]],
                to: [a[1], h[1]],
                state,
            }));
    }
}
