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

/// How far to the right of the view's point `p` stands, metres.
///
/// # Errors
///
/// As [`seen`].
pub fn across(view: &ViewFrom, p: [f64; 2]) -> Result<f64, DrawingError> {
    Ok(Frame::new(view)?.place(p)[0])
}

/// A corner of a footprint in the view; `real` is false for one that only divides a curve.
struct Corner {
    p: [f64; 2],
    real: bool,
}

/// The footprint in the view, anticlockwise, its curves cut into chords.
fn corners(frame: &Frame, footprint: &[[f64; 3]]) -> Vec<Corner> {
    let n = footprint.len();
    let mut out = Vec::with_capacity(n);
    for (i, v) in footprint.iter().enumerate() {
        out.push(Corner {
            p: frame.place([v[0], v[1]]),
            real: true,
        });
        let next = footprint[(i + 1) % n];
        if v[2] != 0.0 {
            out.extend(chords(*v, next).into_iter().map(|p| Corner {
                p: frame.place(p),
                real: false,
            }));
        }
    }
    let twice: f64 = (0..out.len())
        .map(|i| {
            let (p, q) = (out[i].p, out[(i + 1) % out.len()].p);
            p[0] * q[1] - q[0] * p[1]
        })
        .sum();
    if twice < 0.0 {
        out.reverse();
    }
    out
}

/// The points that divide the arc from `a` to `b`, as far apart as the drawing's curves are.
fn chords(a: [f64; 3], b: [f64; 3]) -> Vec<[f64; 2]> {
    let (dx, dy, bulge) = (b[0] - a[0], b[1] - a[1], a[2]);
    let chord = libm::hypot(dx, dy);
    if chord <= LENGTH {
        return Vec::new();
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
    let (x, y) = (a[0] - centre[0], a[1] - centre[1]);
    (1..parts)
        .map(|k| {
            let t = sweep * f64::from(k) / f64::from(parts);
            let (s, c) = (libm::sin(t), libm::cos(t));
            [centre[0] + x * c - y * s, centre[1] + x * s + y * c]
        })
        .collect()
}

/// The parts of the line of the view that lie inside a footprint, as spans across; the flags say
/// whether an end is a side of the footprint, and not the end of the section's line.
fn inside(outline: &[Corner], length: f64) -> Vec<(Span, [bool; 2])> {
    let n = outline.len();
    let mut meets: Vec<f64> = (0..n)
        .filter_map(|i| {
            let (a, b) = (outline[i].p, outline[(i + 1) % n].p);
            ((a[1] < 0.0) != (b[1] < 0.0)).then(|| a[0] + (b[0] - a[0]) * a[1] / (a[1] - b[1]))
        })
        .collect();
    meets.sort_by(f64::total_cmp);
    meets
        .as_chunks::<2>()
        .0
        .iter()
        .filter_map(|m| {
            let span = [m[0].max(0.0), m[1].min(length)];
            (span[1] - span[0] > LENGTH)
                .then_some((span, [m[0] >= -LENGTH, m[1] <= length + LENGTH]))
        })
        .collect()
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
    let spans = inside(&corners(&frame, footprint), length);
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
    cut: bool,
}

impl Side {
    fn away_at(&self, x: f64) -> f64 {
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
            if p[axis].max(q[axis]) <= low || p[axis].min(q[axis]) >= high {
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

fn strips(k: usize, sides: &[Side], heights: &[Span]) -> Vec<Strip> {
    let s = &sides[k];
    let own = heights[s.mass];
    if s.cut {
        return vec![Strip {
            across: s.across,
            seen: vec![own],
        }];
    }
    let others: Vec<(usize, &Side)> = sides
        .iter()
        .enumerate()
        .filter(|&(j, o)| {
            let h = heights[o.mass];
            j != k
                && o.across[0] < s.across[1]
                && o.across[1] > s.across[0]
                && h[0] < own[1]
                && h[1] > own[0]
                && (o.cut || o.away[0].min(o.away[1]) <= s.away[0].max(s.away[1]) + LENGTH)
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
            places.push(lo + (hi - lo) * a / (a - b));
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
        let before: Vec<Span> = others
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
        sides.extend(sides_of(i, &corners(&frame, &m.footprint), view.cut));
    }
    let mut of: Vec<Vec<(usize, Vec<Strip>)>> = masses.iter().map(|_| Vec::new()).collect();
    for (k, s) in sides.iter().enumerate() {
        of[s.mass].push((k, strips(k, &sides, &heights)));
    }
    let mut out = Seen::default();
    for ((m, own), height) in masses.iter().zip(&of).zip(&heights) {
        let mut draw = Pen {
            of: &m.id,
            out: &mut out,
        };
        for (k, strips) in own {
            let state = if sides[*k].cut {
                State::Cut
            } else {
                State::Seen
            };
            for s in strips {
                draw.areas(s, state);
            }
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

    fn areas(&mut self, s: &Strip, state: State) {
        self.out.areas.extend(s.seen.iter().map(|h| SeenArea {
            of: self.of.to_string(),
            from: [s.across[0], h[0]],
            to: [s.across[1], h[1]],
            state,
        }));
    }
}
