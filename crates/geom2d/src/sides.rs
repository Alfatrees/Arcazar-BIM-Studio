//! Where one side of a plot ends and the next begins (B0.27 R1, R5, R7, D-197 item 3).
//!
//! A plot is drawn in edges, a person sees sides. A curve, as arcs or as short edges, that turns
//! by the limit or more is one side. Of the rest the longest edge comes first and takes in
//! what lies beside it, as long as no two directions in the side differ by the limit or more,
//! however many short edges draw the bend. A few centimetres of edge make no side: they belong
//! to the longer of the edges beside them.

use crate::arc::Edge;
use crate::error::{ErrorCode, GeomError};
use crate::math::{PI, TAU, atan, atan2, sub};
use crate::offset_per_edge::offset_by_side;
use crate::tolerance::{DIRECTION, LENGTH};
use crate::types::{Outline, Region, Shape};

/// The bend from which a side is a new one: 5 degrees, in radians (D-197 item 3).
pub const SIDE_LIMIT: f64 = PI / 36.0;

/// An edge below this, m, makes no side of its own,
const SHORT: f64 = 0.1;

/// unless it stands in a row of such edges that measures this, m: a curve in tiny steps.
const ROW: f64 = 1.0;

/// One side of an outline: a run of its edges, in the outline's own order.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Side {
    /// The first edge; edge `i` runs from vertex `i` to vertex `i + 1`.
    pub first: usize,
    /// How many edges follow one another in it.
    pub count: usize,
    /// The length along its edges, m.
    pub length: f64,
}

impl Side {
    /// The side's edges, for an outline of `n` edges.
    pub fn edges(&self, n: usize) -> impl Iterator<Item = usize> + use<> {
        let first = self.first;
        (0..self.count).map(move |k| (first + k) % n)
    }
}

/// An edge that counts: its place, its length, where it heads at its start, and its own turn.
struct Piece {
    edge: usize,
    length: f64,
    heading: f64,
    sweep: f64,
}

/// An angle between -180 and 180 degrees.
fn turn(a: f64) -> f64 {
    let a = a % TAU;
    if a > PI {
        a - TAU
    } else if a <= -PI {
        a + TAU
    } else {
        a
    }
}

/// The edges that count: all but the [`SHORT`] ones, unless a [`ROW`] of them.
fn pieces(edges: &[Edge]) -> Vec<Piece> {
    let n = edges.len();
    let length: Vec<f64> = edges.iter().map(Edge::length).collect();
    let small = |i: usize| length[i % n] < SHORT;
    let mut counts = vec![true; n];
    if let Some(start) = (0..n).find(|&i| !small(i)) {
        let mut k = 1;
        while k < n {
            let run = (k..n).take_while(|&j| small(start + j)).count();
            if (k..k + run).map(|j| length[(start + j) % n]).sum::<f64>() < ROW {
                (k..k + run).for_each(|j| counts[(start + j) % n] = false);
            }
            k += run + 1;
        }
    }
    (0..n)
        .filter(|&i| counts[i])
        .map(|i| {
            let e = &edges[i];
            let sweep = 4.0 * atan(e.bulge);
            let chord = sub(e.end, e.start);
            Piece {
                edge: i,
                length: length[i],
                heading: atan2(chord.y, chord.x) - sweep / 2.0,
                sweep,
            }
        })
        .collect()
}

/// The sides of an outline, in order of their first edge: every edge is in exactly one. `limit`
/// is the bend, in radians, from which a side is a new one ([`SIDE_LIMIT`] for a plot). The
/// same sides are found from whichever corner the outline starts, and either way round.
#[must_use]
pub fn sides(outline: &Outline, limit: f64) -> Vec<Side> {
    let mut edges: Vec<Edge> = outline.edges().collect();
    let n = edges.len();
    // Work counter-clockwise, so that a tie is settled alike whichever way the outline is given.
    let back = outline.signed_area() < 0.0;
    if back {
        edges = edges.iter().rev().map(Edge::reversed).collect();
    }
    let p = pieces(&edges);
    let m = p.len();
    if m == 0 {
        return Vec::new();
    }
    let own = side_of_each(&p, limit - DIRECTION);
    // The short edges go with the longer of the two that count beside them.
    let mut of = vec![usize::MAX; n];
    for (i, q) in p.iter().enumerate() {
        of[q.edge] = own[i];
        let next = &p[(i + 1) % m];
        let with = if next.length > q.length {
            own[(i + 1) % m]
        } else {
            own[i]
        };
        let between = (next.edge + n - q.edge - 1) % n;
        (1..=between).for_each(|k| of[(q.edge + k) % n] = with);
    }
    if back {
        of.reverse();
    }
    let starts = (0..n).filter(|&i| of[i] != of[(i + n - 1) % n]).collect();
    from_starts(outline, starts)
}

/// The sides that start at these edges; one side of the whole outline without any.
fn from_starts(outline: &Outline, mut starts: Vec<usize>) -> Vec<Side> {
    if starts.is_empty() {
        starts.push(0);
    }
    let length: Vec<f64> = outline.edges().map(|e| e.length()).collect();
    let n = length.len();
    (0..starts.len())
        .map(|k| {
            let first = starts[k];
            let count = (starts[(k + 1) % starts.len()] + n - first - 1) % n + 1;
            let length = (0..count).map(|j| length[(first + j) % n]).sum();
            Side {
                first,
                count,
                length,
            }
        })
        .collect()
}

/// The bends a person is shown, since the limit is near: from 4 to 6 degrees (B0.27 R6).
const NEAR: (f64, f64) = (PI / 45.0, PI / 30.0);

/// How a person reads one corner of an outline, against [`sides`]: joined into one side, or
/// split into two.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ByHand {
    /// The corner: the first of the edge that starts there.
    pub vertex: usize,
    /// One side there, or a new one.
    pub joined: bool,
}

/// [`sides`], with a person's own readings put over them. A corner to join where no side ends
/// changes nothing, nor does one to split where one ends already.
#[must_use]
pub fn sides_by_hand(outline: &Outline, limit: f64, hand: &[ByHand]) -> Vec<Side> {
    let found = sides(outline, limit);
    let n = outline.len();
    let mut starts: Vec<usize> = found.iter().map(|s| s.first).collect();
    if found.len() == 1 {
        starts.clear();
    }
    for h in hand.iter().filter(|h| h.vertex < n) {
        starts.retain(|&v| v != h.vertex);
        if !h.joined {
            starts.push(h.vertex);
        }
    }
    starts.sort_unstable();
    from_starts(outline, starts)
}

/// A bend so near the limit that a person should see how it was read.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Bend {
    /// The corner where the bend is sharpest, or where the new side starts.
    pub vertex: usize,
    /// The whole bend, radians, always positive.
    pub turn: f64,
    /// Read as one side, or as two.
    pub joined: bool,
}

/// The bends from 4 to 6 degrees within a side or between two, in the outline's order.
#[must_use]
pub fn near_bends(outline: &Outline, sides: &[Side]) -> Vec<Bend> {
    let edges: Vec<Edge> = outline.edges().collect();
    let n = edges.len();
    let p = pieces(&edges);
    let m = p.len();
    let near = |t: f64| t >= NEAR.0 - DIRECTION && t <= NEAR.1 + DIRECTION;
    let mut piece = vec![None; n];
    p.iter()
        .enumerate()
        .for_each(|(i, q)| piece[q.edge] = Some(i));
    // The pieces of each side, and the longest of them, which gives the side its direction.
    let of: Vec<Vec<usize>> = sides
        .iter()
        .map(|s| s.edges(n).filter_map(|e| piece[e]).collect())
        .collect();
    let main = |own: &[usize]| {
        own.iter()
            .copied()
            .max_by(|&a, &b| p[a].length.total_cmp(&p[b].length).then(b.cmp(&a)))
            // A side drawn as a curve has no direction of its own.
            .filter(|&a| p[a].length * 4.0 >= own.iter().map(|&i| p[i].length).sum::<f64>())
    };
    let middle = |i: usize| p[i].heading + p[i].sweep / 2.0;
    let mut out = Vec::new();
    for (k, own) in of.iter().enumerate() {
        let Some(a) = main(own) else { continue };
        let at = own.iter().position(|&i| i == a).unwrap_or(0);
        for (part, onward) in [(&own[at..], true), (&own[..=at], false)] {
            let (Some(&from), Some(&to)) = (part.first(), part.last()) else {
                continue;
            };
            let whole = turn(middle(to) - middle(from)).abs();
            let sharpest = part.windows(2).max_by(|x, y| {
                let of = |w: &[usize]| turn(middle(w[1]) - middle(w[0])).abs();
                of(x).total_cmp(&of(y)).then(y[0].cmp(&x[0]))
            });
            // A bend that goes on into the next side is shown there, as a new side.
            let on = |a: f64| a.abs() > DIRECTION && a.abs() < NEAR.1;
            let further = if onward {
                let e = (to + 1) % m;
                on(turn(middle(e) - middle(to)))
            } else {
                let e = (own[0] + m - 1) % m;
                on(turn(middle(from) - middle(e)))
            };
            if let Some(w) = sharpest
                && near(whole)
                && !further
            {
                out.push(Bend {
                    vertex: p[w[1]].edge,
                    turn: whole,
                    joined: true,
                });
            }
        }
        let next = (k + 1) % of.len();
        if let Some(b) = main(&of[next])
            && next != k
            && m > 1
        {
            let whole = turn(middle(b) - middle(a)).abs();
            if near(whole) {
                out.push(Bend {
                    vertex: sides[next].first,
                    turn: whole,
                    joined: false,
                });
            }
        }
    }
    // A bend between two long edges that is only a part of what a side bends, or of what lies
    // between two: it is a choice of its own, and is shown as well.
    let mut curve = vec![false; m];
    for own in of.iter().filter(|s| main(s).is_none()) {
        own.iter().for_each(|&i| curve[i] = true);
    }
    // One is the same bend as another when it is shown at one of its corners.
    let mut told = vec![false; n];
    out.iter().for_each(|b: &Bend| told[b.vertex] = true);
    for (from, to) in long_bends(&p) {
        let joints = || (0..(to + m - from) % m).map(|k| (from + k) % m);
        // Every corner between the two, those of the short edges as well.
        let (first, last) = (p[from].edge, p[to].edge);
        let corners = || (0..(last + n - first) % n).map(|k| (first + k + 1) % n);
        let whole = turn(p[to].heading - p[from].heading).abs();
        if !near(whole) || curve[from] || curve[to] || corners().any(|e| told[e]) {
            continue;
        }
        let split = corners().find(|&e| sides.len() > 1 && sides.iter().any(|s| s.first == e));
        let sharpest = joints().max_by(|&x, &y| {
            let of = |j: usize| turn(middle((j + 1) % m) - middle(j)).abs();
            of(x).total_cmp(&of(y)).then(y.cmp(&x))
        });
        if let Some(vertex) = split.or(sharpest.map(|j| p[(j + 1) % m].edge)) {
            out.push(Bend {
                vertex,
                turn: whole,
                joined: split.is_none(),
            });
        }
    }
    out.sort_by_key(|b| b.vertex);
    out
}

/// The straight pieces that follow one another along a gentle bend, as pairs. What lies between
/// two of them, arcs and edges under a quarter of the length of both, only draws the bend.
fn long_bends(p: &[Piece]) -> Vec<(usize, usize)> {
    let m = p.len();
    let gentle = |i: usize, j: usize| {
        turn(p[j].heading - p[i].heading - p[i].sweep).abs() <= NEAR.1 + DIRECTION
    };
    let straight = |i: usize| p[i].sweep.abs() <= DIRECTION;
    // The longest straight piece on from each, one way round, as far as the outline bends gently.
    // Twice round, so that what lies past the first piece is known as well.
    let joined: Vec<bool> = (0..m).map(|i| gentle(i, (i + 1) % m)).collect();
    let longest = |onward: bool| {
        let mut out = vec![0.0_f64; m];
        for k in 0..2 * m {
            let (i, to, open) = if onward {
                let i = (2 * m - 1 - k) % m;
                (i, (i + 1) % m, joined[i])
            } else {
                let i = k % m;
                let to = (i + m - 1) % m;
                (i, to, joined[to])
            };
            let own = if straight(to) { p[to].length } else { 0.0 };
            out[i] = if open { out[to].max(own) } else { 0.0 };
        }
        out
    };
    let (after, before) = (longest(true), longest(false));
    let long: Vec<bool> = (0..m)
        .map(|i| straight(i) && after[i].min(before[i]) <= p[i].length * 4.0)
        .collect();
    let mut out = Vec::new();
    for i in (0..m).filter(|&i| long[i]) {
        let mut at = i;
        for _ in 1..m {
            let to = (at + 1) % m;
            if !joined[at] {
                break;
            }
            if long[to] {
                out.push((i, to));
                break;
            }
            at = to;
        }
    }
    out
}

/// The turn at the joint from each piece to the next one.
fn joints(p: &[Piece]) -> Vec<f64> {
    (0..p.len())
        .map(|i| turn(p[(i + 1) % p.len()].heading - p[i].heading - p[i].sweep))
        .collect()
}

/// The side of each piece, as the number of a piece in it.
fn side_of_each(p: &[Piece], limit: f64) -> Vec<usize> {
    let m = p.len();
    let (prev, next) = (|i: usize| (i + m - 1) % m, |i: usize| (i + 1) % m);
    let joint = joints(p);
    let mut own: Vec<Option<usize>> = vec![None; m];
    for run in curves(p, &joint, limit) {
        run.iter().for_each(|&i| own[i] = Some(run[0]));
    }
    // The longest first. Edges as long are told apart by what follows them round the outline,
    // so that no answer depends on where the outline starts.
    let key = |v: f64| (v * 1e6).round();
    let after = |i: usize| (0..m).map(move |k| (i + k) % m);
    let mut anchors: Vec<usize> = (0..m).filter(|&i| own[i].is_none()).collect();
    anchors.sort_by(|&a, &b| {
        after(a)
            .zip(after(b))
            .map(|(x, y)| {
                key(p[y].length)
                    .total_cmp(&key(p[x].length))
                    .then(key(joint[x]).total_cmp(&key(joint[y])))
            })
            .find(|o| o.is_ne())
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    for a in anchors {
        if own[a].is_some() {
            continue;
        }
        own[a] = Some(a);
        // The directions in the side, from the least to the greatest turn from the anchor.
        let half = p[a].sweep / 2.0;
        let mut spread = (-half.abs(), half.abs());
        for on in [true, false] {
            let (mut at, mut bend) = (a, if on { half } else { -half });
            loop {
                let to = if on { next(at) } else { prev(at) };
                let from = if on {
                    bend + joint[at]
                } else {
                    bend - joint[to]
                };
                bend = if on {
                    from + p[to].sweep
                } else {
                    from - p[to].sweep
                };
                let wider = (spread.0.min(from).min(bend), spread.1.max(from).max(bend));
                if own[to].is_some() || wider.1 - wider.0 >= limit {
                    break;
                }
                (own[to], spread, at) = (Some(a), wider, to);
            }
        }
    }
    own.into_iter().map(|o| o.unwrap_or(0)).collect()
}

/// The curves that are sides of their own: runs of arcs, or of short edges that turn gently the
/// same way, that turn by the limit or more in all. Where a run goes over gently into a straight
/// edge, half of that joint belongs to the curve, as it does when an arc is drawn in chords.
fn curves(p: &[Piece], joint: &[f64], limit: f64) -> Vec<Vec<usize>> {
    let m = p.len();
    let (prev, next) = (|i: usize| (i + m - 1) % m, |i: usize| (i + 1) % m);
    let arc = |i: usize| p[i].sweep.abs() > DIRECTION;
    // An edge within a drawn curve: gentle joints the same way at both ends, beside its like.
    let like = |i: usize, j: usize| !arc(j) && p[j].length * 2.0 >= p[i].length;
    let gentle = |a: f64| a.abs() > DIRECTION && a.abs() < limit;
    // A curve turns alike at both ends of an edge; a point a millimetre off a line does not.
    let alike = |a: f64, b: f64| a.abs().min(b.abs()) * 8.0 >= a.abs().max(b.abs());
    let within = |i: usize| {
        let (a, b) = (joint[prev(i)], joint[i]);
        let turns = a * b > 0.0 && gentle(a) && gentle(b) && alike(a, b);
        !arc(i) && turns && (like(i, prev(i)) || like(i, next(i)))
    };
    // Its first or last edge ends at a corner, and is no longer than the rest. Three long edges
    // in a row are no curve: two edges must lie within it.
    let curved: Vec<bool> = (0..m)
        .map(|i| {
            let (a, b) = (prev(i), next(i));
            arc(i)
                || within(i)
                || (gentle(joint[i]) && like(i, b) && within(b) && within(next(b)))
                || (gentle(joint[a]) && like(i, a) && within(a) && within(prev(a)))
        })
        .collect();
    // The way a piece turns, by its own sweep or at the joint to its neighbour.
    let way = |i: usize| {
        if arc(i) {
            p[i].sweep
        } else if within(i) || gentle(joint[i]) && curved[next(i)] {
            joint[i]
        } else {
            joint[prev(i)]
        }
    };
    let joined = |i: usize| {
        let j = next(i);
        let t = joint[i];
        curved[i]
            && curved[j]
            && way(i) * way(j) > 0.0
            && t.abs() < limit
            && t * way(i) >= -DIRECTION
    };
    let whole = |run: &[usize]| {
        let (from, to) = (run[0], run[run.len() - 1]);
        let within: f64 = run.iter().map(|&i| p[i].sweep.abs()).sum::<f64>()
            + run[1..].iter().map(|&i| joint[prev(i)].abs()).sum::<f64>();
        let end = |t: f64, i: usize| {
            if !arc(i) && gentle(t) && t * way(i) > 0.0 {
                t.abs() / 2.0
            } else {
                0.0
            }
        };
        within + end(joint[prev(from)], from) + end(joint[to], to)
    };
    // Without a break the outline is a circle: one curve all round.
    let start = (0..m).find(|&i| !joined(prev(i)));
    let mut out = Vec::new();
    let mut k = 0;
    while k < m {
        let first = (start.unwrap_or(0) + k) % m;
        let mut run = vec![first];
        while k + run.len() < m && joined(run[run.len() - 1]) {
            run.push(next(run[run.len() - 1]));
        }
        k += run.len();
        // Arcs that turn by half a circle or more are no one side: a round plot would be all
        // front. Each stays a side as it was drawn.
        let turned = whole(&run);
        if turned >= PI - DIRECTION && run.iter().any(|&i| arc(i)) {
            out.extend(run.into_iter().map(|i| vec![i]));
        } else if curved[first] && turned >= limit {
            out.push(run);
        }
    }
    out
}

/// One distance for each edge, such that a side has one setback: the deepest asked for on its
/// edges (R7). `distances` has one for each edge, as [`crate::offset_per_edge`] wants them.
#[must_use]
pub fn side_distances(outline: &Outline, sides: &[Side], distances: &[f64]) -> Vec<f64> {
    let n = outline.len();
    let mut out = distances.to_vec();
    if distances.len() == n {
        for s in sides {
            let deepest = s.edges(n).map(|e| distances[e]).fold(0.0, f64::max);
            s.edges(n).for_each(|e| out[e] = deepest);
        }
    }
    out
}

/// The land left when each side of a plot is set back by the deepest of its edges' distances
/// ([`side_distances`]): [`crate::offset_per_edge`] by sides. An edge too short to count moves
/// with the deeper of the sides beside it, and a strip goes over it, so that a centimetre at a
/// corner never stands between two setbacks.
///
/// # Errors
///
/// Those of [`crate::offset_per_edge`].
pub fn setback(region: &Region, distances: &[f64], sides: &[Side]) -> Result<Shape, GeomError> {
    let outer = region.outer();
    let n = outer.len();
    if distances.len() != n {
        return Err(GeomError::new(
            ErrorCode::EdgeCountMismatch,
            format!("{} distances were given for {n} edges", distances.len()),
        ));
    }
    if let Some(d) = distances.iter().find(|d| !d.is_finite() || **d < 0.0) {
        let code = if d.is_finite() {
            ErrorCode::Unsupported
        } else {
            ErrorCode::NotFinite
        };
        return Err(GeomError::new(code, format!("{d} is no setback")));
    }
    let mut deep = side_distances(outer, sides, distances);
    let edges: Vec<Edge> = outer.edges().collect();
    let p = pieces(&edges);
    // Only the last edge of a curve runs on past its end. A side that bends by less than the
    // limit is one line to a person: that of its longest edge, which runs on over the rest.
    let mut side = vec![0; n];
    let mut line = vec![false; n];
    // The curves drawn in short edges, as `sides` finds them. An edge that a person has split off
    // stands alone in its side, and is no part of the curve beside it.
    let mut curve = vec![false; n];
    curves(&p, &joints(&p), SIDE_LIMIT - DIRECTION)
        .iter()
        .flatten()
        .for_each(|&i| curve[p[i].edge] = true);
    for (k, s) in sides.iter().enumerate() {
        s.edges(n).for_each(|e| side[e] = k);
        let own: Vec<&Piece> = p
            .iter()
            .filter(|q| (q.edge + n - s.first) % n < s.count)
            .collect();
        let Some(first) = own.first() else { continue };
        let (mut least, mut most) = (0.0_f64, 0.0_f64);
        for q in &own {
            let from = turn(q.heading - first.heading);
            least = least.min(from).min(from + q.sweep);
            most = most.max(from).max(from + q.sweep);
        }
        if most - least < SIDE_LIMIT - DIRECTION {
            let longest = own.iter().map(|q| q.length).fold(0.0, f64::max);
            for q in &own {
                line[q.edge] = q.length >= longest - LENGTH;
            }
        }
    }
    let bows = curve.clone();
    for (i, q) in p.iter().enumerate() {
        let beside = [
            p[(i + 1) % p.len()].edge,
            p[(i + p.len() - 1) % p.len()].edge,
        ];
        curve[q.edge] = bows[q.edge]
            && beside
                .iter()
                .any(|e| *e != q.edge && bows[*e] && side[*e] == side[q.edge]);
    }
    let mut short = vec![true; n];
    p.iter().for_each(|q| short[q.edge] = false);
    if p.len() < 3 {
        short.fill(false);
    }
    for (i, q) in p.iter().enumerate() {
        let next = p[(i + 1) % p.len()].edge;
        let deepest = deep[q.edge].max(deep[next]);
        (1..=(next + n - q.edge - 1) % n).for_each(|k| deep[(q.edge + k) % n] = deepest);
    }
    offset_by_side(region, &deep, (&side, &line, &curve), &short)
}
