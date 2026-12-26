//! Where one side of a plot ends and the next begins (B0.27 R1, R5, R7, D-197 item 3).
//!
//! A plot is drawn in edges, a person sees sides. The straight edges are the sides, the
//! longest first; each takes in what bends away from it by less than the limit in all, however
//! many short edges draw the bend. What is left between them is a curve drawn as short edges:
//! one side when it turns by the limit or more, as a true arc is; else its two halves join the
//! sides beside it. A few centimetres of edge make no side: the corner they cut is read as if
//! they were not there.

use crate::arc::Edge;
use crate::boolean;
use crate::error::{ErrorCode, GeomError};
use crate::math::{PI, TAU, add, atan, atan2, cross, dist, scale, sub};
use crate::offset_per_edge::offset_per_edge;
use crate::tolerance::DIRECTION;
use crate::types::{Outline, Region, Shape, Vertex};
use crate::validate;

/// The bend from which a side is a new one: 5 degrees, in radians (D-197 item 3).
pub const SIDE_LIMIT: f64 = PI / 36.0;

/// Edges that measure less than this together, m, make no side of their own.
const SHORT: f64 = 0.1;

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

/// The edges that count: all but the runs that are [`SHORT`] in all.
fn pieces(edges: &[Edge]) -> Vec<Piece> {
    let n = edges.len();
    let length: Vec<f64> = edges.iter().map(Edge::length).collect();
    let small = |i: usize| length[i % n] < SHORT;
    let mut counts = vec![true; n];
    if let Some(start) = (0..n).find(|&i| !small(i)) {
        let mut k = 1;
        while k < n {
            let run = (k..n).take_while(|&j| small(start + j)).count();
            if (k..k + run).map(|j| length[(start + j) % n]).sum::<f64>() < SHORT {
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
/// is the bend, in radians, from which a side is a new one ([`SIDE_LIMIT`] for a plot).
#[must_use]
pub fn sides(outline: &Outline, limit: f64) -> Vec<Side> {
    let edges: Vec<Edge> = outline.edges().collect();
    let n = edges.len();
    let p = pieces(&edges);
    let m = p.len();
    if m == 0 {
        return Vec::new();
    }
    let limit = limit - DIRECTION;
    // The turn at the joint from piece `i` to the next one.
    let joint: Vec<f64> = (0..m)
        .map(|i| turn(p[(i + 1) % m].heading - p[i].heading - p[i].sweep))
        .collect();
    let own = side_of_each(&p, &joint, limit);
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
    let starts: Vec<usize> = (0..n).filter(|&i| of[i] != of[(i + n - 1) % n]).collect();
    if starts.is_empty() {
        let length = edges.iter().map(Edge::length).sum();
        return vec![Side {
            first: 0,
            count: n,
            length,
        }];
    }
    (0..starts.len())
        .map(|k| {
            let first = starts[k];
            let count = (starts[(k + 1) % starts.len()] + n - first - 1) % n + 1;
            let length = (0..count).map(|j| edges[(first + j) % n].length()).sum();
            Side {
                first,
                count,
                length,
            }
        })
        .collect()
}

/// The side of each piece, as the number of a piece in it.
fn side_of_each(p: &[Piece], joint: &[f64], limit: f64) -> Vec<usize> {
    let m = p.len();
    let mut own: Vec<Option<usize>> = vec![None; m];
    // A piece within a drawn curve: it turns gently the same way at both ends, beside its like.
    let like = |i: usize, j: usize| p[j].length * 2.0 >= p[i].length;
    let gentle = |a: f64| a.abs() > DIRECTION && a.abs() < limit;
    let (prev, next) = (|i: usize| (i + m - 1) % m, |i: usize| (i + 1) % m);
    let within = |i: usize| {
        let (a, b) = (joint[prev(i)], joint[i]);
        a * b > 0.0 && gentle(a) && gentle(b) && (like(i, prev(i)) || like(i, next(i)))
    };
    // Its first or last piece ends at a corner, and is no longer than the rest. Three long
    // edges in a row are no curve: two pieces must lie within it.
    let of_curve = |i: usize| {
        within(i)
            || (gentle(joint[i]) && like(i, next(i)) && within(next(i)) && within(next(next(i))))
            || (gentle(joint[prev(i)])
                && like(i, prev(i))
                && within(prev(i))
                && within(prev(prev(i))))
    };
    // How far an anchor reaches: the pieces whose whole turn from it stays under the limit.
    let reach = |own: &[Option<usize>], a: usize, on: bool| {
        let mut found = Vec::new();
        if p[a].sweep.abs() >= limit {
            return found;
        }
        let (mut at, mut bend) = (a, p[a].sweep.abs() / 2.0 * p[a].sweep.signum());
        for _ in 1..m {
            let to = if on { (at + 1) % m } else { (at + m - 1) % m };
            bend += if on { joint[at] } else { joint[to] };
            let through = bend + p[to].sweep;
            if own[to].is_some() || bend.abs().max(through.abs()) >= limit {
                break;
            }
            found.push(to);
            (at, bend) = (to, through);
        }
        found
    };
    let mut anchors: Vec<usize> = (0..m).filter(|&i| !of_curve(i)).collect();
    // The longest first; of two as long, the one that takes in more, whichever way it is read.
    let gain = |a: usize| -> f64 {
        [true, false]
            .iter()
            .flat_map(|&on| reach(&own, a, on))
            .map(|i| p[i].length)
            .sum()
    };
    let gains: Vec<f64> = (0..m).map(gain).collect();
    let key = |v: f64| (v * 1e6).round();
    anchors.sort_by(|&a, &b| {
        key(p[b].length)
            .total_cmp(&key(p[a].length))
            .then(key(gains[b]).total_cmp(&key(gains[a])))
            .then(a.cmp(&b))
    });
    for a in anchors {
        if own[a].is_some() {
            continue;
        }
        let taken: Vec<usize> = [true, false]
            .iter()
            .flat_map(|&on| reach(&own, a, on))
            .collect();
        own[a] = Some(a);
        taken.into_iter().for_each(|i| own[i] = Some(a));
    }
    // What is left over is curves between the anchors.
    let Some(start) = (0..m).find(|&i| own[i].is_some()) else {
        return vec![0; m];
    };
    let mut k = 1;
    while k < m {
        let run: Vec<usize> = (k..m)
            .map(|j| (start + j) % m)
            .take_while(|&i| own[i].is_none())
            .collect();
        k += run.len() + 1;
        let (Some(&from), Some(&to)) = (run.first(), run.last()) else {
            continue;
        };
        let before = joint[(from + m - 1) % m].abs();
        let bends: Vec<f64> = run
            .iter()
            .scan(before, |at, &i| {
                let here = *at;
                *at += p[i].sweep.abs() + joint[i].abs();
                Some(here)
            })
            .collect();
        let whole = bends[run.len() - 1] - before;
        let across = bends[run.len() - 1] + joint[to].abs();
        let (left, right) = (own[(from + m - 1) % m], own[(to + 1) % m]);
        for (&i, bend) in run.iter().zip(&bends) {
            own[i] = if whole >= limit {
                Some(from)
            } else if *bend <= across / 2.0 {
                left
            } else {
                right
            };
        }
    }
    own.into_iter().map(|o| o.unwrap_or(0)).collect()
}

/// One distance for each edge, such that a side has one setback: the deepest asked for on its
/// edges (R7). An edge too short to count takes the deepest of the sides it lies between too.
/// `distances` has one for each edge, as [`crate::offset_per_edge`] wants them.
#[must_use]
pub fn side_distances(outline: &Outline, sides: &[Side], distances: &[f64]) -> Vec<f64> {
    let edges: Vec<Edge> = outline.edges().collect();
    let n = edges.len();
    if distances.len() != n {
        return distances.to_vec();
    }
    let counts = pieces(&edges);
    let mut out = distances.to_vec();
    for s in sides {
        // An edge that does not count asks for nothing by itself.
        let deepest = s
            .edges(n)
            .filter(|e| counts.iter().any(|q| q.edge == *e))
            .map(|e| distances[e])
            .fold(0.0, f64::max);
        s.edges(n).for_each(|e| out[e] = out[e].max(deepest));
    }
    let m = counts.len();
    for (i, q) in counts.iter().enumerate() {
        let next = counts[(i + 1) % m].edge;
        let deepest = out[q.edge].max(out[next]);
        for k in 1..=(next + n - q.edge - 1) % n {
            let e = (q.edge + k) % n;
            out[e] = out[e].max(deepest);
        }
    }
    out
}

/// The land left when each side of a plot is set back by the deepest of its edges' distances
/// ([`side_distances`]): [`offset_per_edge`] by sides. Edges too short to count are taken out
/// first, the lines beside them running on until they meet, or a centimetre at a corner would
/// stand between two setbacks; what then lies outside the plot is cut away.
///
/// # Errors
///
/// Those of [`offset_per_edge`].
pub fn setback(region: &Region, distances: &[f64], limit: f64) -> Result<Shape, GeomError> {
    validate::validate(region)?;
    let outer = region.outer();
    if distances.len() != outer.len() {
        return Err(GeomError::new(
            ErrorCode::EdgeCountMismatch,
            format!(
                "{} distances were given for {} edges",
                distances.len(),
                outer.len()
            ),
        ));
    }
    let deep = side_distances(outer, &sides(outer, limit), distances);
    let edges: Vec<Edge> = outer.edges().collect();
    let p = pieces(&edges);
    let m = p.len();
    if m == edges.len() || m < 3 {
        return offset_per_edge(region, &deep);
    }
    let corners = (0..m)
        .map(|i| {
            let (a, b) = (&edges[p[(i + m - 1) % m].edge], &edges[p[i].edge]);
            let (u, v) = (sub(a.end, a.start), sub(b.end, b.start));
            let across = cross(u, v);
            let mut at = b.start;
            if !a.is_arc() && !b.is_arc() && across != 0.0 {
                let meet = add(b.start, scale(v, cross(u, sub(a.end, b.start)) / -across));
                if dist(meet, b.start) < 2.0 * SHORT {
                    at = meet;
                }
            }
            Vertex::new(at.x, at.y, b.bulge)
        })
        .collect();
    let plain = Region::new(Outline::new(corners), region.holes().to_vec());
    let kept: Vec<f64> = p.iter().map(|q| deep[q.edge]).collect();
    let moved = offset_per_edge(&plain, &kept)?;
    boolean::intersection(&moved, &Shape::from_region(region.clone())?)
}
