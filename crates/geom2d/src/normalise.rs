//! Normalisation: one fixed form for every region, so a result never depends on the order
//! a library returned it in.

use std::cmp::Ordering;

use crate::arc::Edge;
use crate::math::{self, dist};
use crate::tolerance::{AREA, LENGTH, STRAIGHT_SAGITTA};
use crate::types::{Outline, Region, Vertex};

/// A region in its fixed form:
/// - successive vertices closer than the length tolerance are merged;
/// - an arc whose sagitta is below [`STRAIGHT_SAGITTA`] becomes straight, and an arc of
///   more than a half circle is split in two, so every bulge lies within −1 to 1;
/// - a vertex between two straight edges that continue in a line, within the length
///   tolerance, is removed when that changes the area by no more than the area tolerance;
/// - the outer outline runs counter-clockwise and each hole clockwise;
/// - each outline starts at its lowest vertex, then its leftmost, comparing heights within
///   the length tolerance, and the holes are ordered the same way.
///
/// The area changes by no more than the area tolerance. Never panics, even on an invalid
/// region, which keeps its errors.
#[must_use]
pub fn normalise(region: &Region) -> Region {
    let outer = outline(region.outer(), true);
    let mut holes: Vec<Outline> = region.holes().iter().map(|h| outline(h, false)).collect();
    holes.sort_by(|a, b| compare(order_key(a), order_key(b)));
    Region::new(outer, holes)
}

/// The key that orders outlines: the height, then the x, of the first vertex.
pub(crate) fn order_key(o: &Outline) -> (f64, f64) {
    o.vertices()
        .first()
        .map_or((f64::INFINITY, f64::INFINITY), |v| (v.y, v.x))
}

/// Compares two order keys.
pub(crate) fn compare(a: (f64, f64), b: (f64, f64)) -> Ordering {
    a.0.total_cmp(&b.0).then(a.1.total_cmp(&b.1))
}

/// One outline in fixed form, counter-clockwise when `ccw`, otherwise clockwise.
pub(crate) fn outline(o: &Outline, ccw: bool) -> Outline {
    let mut v: Vec<Vertex> = o.vertices().to_vec();
    merge_duplicates(&mut v);
    for i in 0..v.len() {
        let next = v[(i + 1) % v.len()];
        let e = Edge::new(v[i].point(), next.point(), v[i].bulge);
        if v[i].bulge != 0.0 && e.bulge.abs() * e.chord() / 2.0 < STRAIGHT_SAGITTA {
            v[i].bulge = 0.0;
        }
    }
    split_large_arcs(&mut v);
    remove_collinear(&mut v);
    let area = Outline::new(v.clone()).signed_area();
    if (ccw && area < 0.0) || (!ccw && area > 0.0) {
        v = reversed(&v);
    }
    rotate_to_start(&mut v);
    Outline::new(v)
}

fn merge_duplicates(v: &mut Vec<Vertex>) {
    let mut i = 0;
    while v.len() > 1 && i < v.len() {
        let j = (i + 1) % v.len();
        if dist(v[i].point(), v[j].point()) <= LENGTH {
            // The edge from i to j has no length: i takes over j's outgoing edge.
            v[i].bulge = v[j].bulge;
            v.remove(j);
            if j < i {
                i -= 1;
            }
        } else {
            i += 1;
        }
    }
}

fn split_large_arcs(v: &mut Vec<Vertex>) {
    let mut out = Vec::with_capacity(v.len());
    for i in 0..v.len() {
        let a = v[i];
        if a.bulge.abs() > 1.0 {
            let b = v[(i + 1) % v.len()];
            let m = Edge::new(a.point(), b.point(), a.bulge).midpoint();
            let half = math::tan(math::atan(a.bulge) / 2.0);
            out.push(Vertex::new(a.x, a.y, half));
            out.push(Vertex::new(m.x, m.y, half));
        } else {
            out.push(a);
        }
    }
    *v = out;
}

fn remove_collinear(v: &mut Vec<Vertex>) {
    loop {
        let n = v.len();
        if n <= 3 {
            return;
        }
        let mut removed = false;
        for i in 0..n {
            let prev = v[(i + n - 1) % n];
            let here = v[i];
            let next = v[(i + 1) % n];
            if prev.bulge != 0.0 || here.bulge != 0.0 {
                continue;
            }
            let chord = Edge::line(prev.point(), next.point());
            let forward = math::dot(
                math::sub(here.point(), prev.point()),
                math::sub(next.point(), here.point()),
            );
            // Within the length tolerance of the line, and losing no more than the area
            // tolerance: on a long edge a tiny offset still holds area.
            let off = chord.distance(here.point());
            if forward > 0.0 && off <= LENGTH && off * chord.chord() / 2.0 <= AREA {
                v.remove(i);
                removed = true;
                break;
            }
        }
        if !removed {
            return;
        }
    }
}

/// The same loop travelled the other way, starting at the same vertex.
pub(crate) fn reversed(v: &[Vertex]) -> Vec<Vertex> {
    let n = v.len();
    if n == 0 {
        return Vec::new();
    }
    let order: Vec<usize> = std::iter::once(0).chain((1..n).rev()).collect();
    (0..n)
        .map(|j| {
            let here = v[order[j]];
            let from = v[order[(j + 1) % n]];
            Vertex::new(here.x, here.y, -from.bulge)
        })
        .collect()
}

fn rotate_to_start(v: &mut [Vertex]) {
    if v.is_empty() {
        return;
    }
    let low = v.iter().map(|p| p.y).fold(f64::INFINITY, f64::min);
    let mut best: Option<usize> = None;
    for (i, p) in v.iter().enumerate() {
        if p.y - low <= LENGTH && best.is_none_or(|b| p.x < v[b].x) {
            best = Some(i);
        }
    }
    if let Some(start) = best {
        v.rotate_left(start);
    }
}
