//! Per-edge offset: a different inward distance for each edge of the outer outline, as for
//! setbacks.
//!
//! An offset is a line operation (owner, D-029): each edge of the boundary line moves
//! parallel to itself, inward, by its own distance, and each moved edge is trimmed or
//! extended where it meets the next. The result is the area that moved line encloses. This
//! is the method of the uniform mitre offset with one distance per edge; with one distance
//! on every edge it is Clipper2's mitre offset. Two guarantees are added: nothing outside
//! the plot is kept, and nothing within an edge's own setback strip.
//!
//! Arc edges are flattened at the boolean tolerance first, each piece keeping its edge's
//! distance, so the result has straight edges within 1e-4 m of the true curve. An outline
//! whose arcs would need more than [`MAX_PIECES`] pieces is refused. Holes are not offset:
//! they are cut from the result where they still lie inside it.

use crate::boolean;
use crate::error::{ErrorCode, GeomError};
use crate::flatten;
use crate::lib_overlay::{self, Fill, Op, Ring};
use crate::math::{add, cross, dot, norm, scale, sub};
use crate::tolerance::{ANGLE, BOOLEAN_SAGITTA, MITRE_LIMIT};
use crate::types::{Outline, Point2, Region, Shape, Vertex};
use crate::validate;

/// The most straight pieces an outline may become when its arcs are flattened for a
/// setback. An arc of radius 100 m over a half circle needs about 1,100; the limit stops a
/// giant arc (radius thousands of kilometres) from asking for gigabytes (D-029).
pub const MAX_PIECES: usize = 100_000;

/// The region with each edge of its outer outline moved inward by its own distance, in
/// vertex order: `distances[i]` is for the edge from vertex `i` to vertex `i + 1`. The order
/// is the region's own, as given, not a normalised one. Corners are cut back or extended
/// until the moved edges meet, up to [`crate::tolerance::MITRE_LIMIT`] times the larger
/// distance, beyond which they are cut square. The result is what the moved line encloses,
/// never outside the plot nor within an edge's own setback strip. Arc edges come back as
/// straight pieces within 1e-4 m of the moved arc, each arc cut finer as its setback grows
/// against its radius. May return several regions, or none,
/// when the setbacks leave nothing.
///
/// # Errors
///
/// The first error [`crate::validate`] finds in the region. `EdgeCountMismatch` when the
/// number of distances differs from the number of edges. `NotFinite` when a distance is not
/// finite. `Unsupported` when a distance is negative (setbacks move inward), or when the
/// arcs would need more than [`MAX_PIECES`] straight pieces.
pub fn offset_per_edge(region: &Region, distances: &[f64]) -> Result<Shape, GeomError> {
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
    for (i, d) in distances.iter().enumerate() {
        if !d.is_finite() {
            return Err(GeomError::new(
                ErrorCode::NotFinite,
                format!("the distance of edge {i} is not a finite number"),
            ));
        }
        if *d < 0.0 {
            return Err(GeomError::new(
                ErrorCode::Unsupported,
                format!("the distance of edge {i} is negative: setbacks move inward"),
            ));
        }
    }
    // Each arc's chords are moved with it, and a moved chord lies off the moved arc by its
    // sagitta times (r + d) / r at most, for an arc of radius r curving into the plot. So
    // each arc is cut at the boolean tolerance times r / (r + d): the moved arc then stays
    // within the boolean tolerance (R5).
    let sagitta =
        |i: usize, a: &crate::arc::Arc| BOOLEAN_SAGITTA * a.radius / (a.radius + distances[i]);
    // Count the pieces first, so a giant arc is refused before any memory is used.
    let pieces = flatten::pieces_per_edge(outer, &sagitta)?;
    let total: usize = pieces.iter().sum();
    if total > MAX_PIECES {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            format!(
                "the plot's arcs are too large to set back: they would need {total} straight \
                 pieces, more than {MAX_PIECES}"
            ),
        ));
    }
    // Flatten with a short chord at each arc end, so a mitre there follows the tangent, and
    // give each piece its edge's distance.
    let (flat, pieces) = flatten::outline_with_tips(outer, &sagitta)?;
    let mut points: Vec<Point2> = flat.vertices().iter().map(|v| v.point()).collect();
    let mut dist: Vec<f64> = distances
        .iter()
        .zip(&pieces)
        .flat_map(|(d, k)| std::iter::repeat_n(*d, *k))
        .collect();
    // The original edge each piece comes from.
    let mut edge: Vec<usize> = pieces
        .iter()
        .enumerate()
        .flat_map(|(e, k)| std::iter::repeat_n(e, *k))
        .collect();
    // Work counter-clockwise, so the inside is on the left of every edge.
    if outer.signed_area() < 0.0 {
        let n = points.len();
        points = (0..n).map(|j| points[(n - j) % n]).collect();
        dist = (0..n).map(|j| dist[(n + n - j - 1) % n]).collect();
        edge = (0..n).map(|j| edge[(n + n - j - 1) % n]).collect();
    }
    let enclosed = boolean::resolve_positive(&[moved_loop(&points, &dist)])?;
    // Two guarantees the moved line alone does not give on a jagged plot, where two nearly
    // parallel edges with very different setbacks are extended until they meet far away:
    // nothing outside the plot is kept, and nothing in an edge's own strip, the rectangle
    // along the edge as deep as its setback. On an ordinary plot both remove nothing.
    let strips = strips(&points, &dist, &edge);
    let mut land: Vec<Ring> = vec![points.iter().map(|q| [q.x, q.y]).collect()];
    for h in region.holes() {
        let flat_hole = flatten::outline(h, BOOLEAN_SAGITTA)?;
        let mut ring: Ring = flat_hole.vertices().iter().map(|v| [v.x, v.y]).collect();
        // Clockwise, so the hole cuts.
        if flat_hole.signed_area() > 0.0 {
            ring.reverse();
        }
        land.push(ring);
    }
    let inside = lib_overlay::overlay(
        &boolean::rings(&enclosed)?,
        &land,
        Op::Intersection,
        Fill::NonZero,
    )?;
    let out = lib_overlay::overlay(
        &boolean::rings(&boolean::assemble(inside))?,
        &strips,
        Op::Difference,
        Fill::NonZero,
    )?;
    // A strip's inner side lies on its edge's moved line, so the cuts can leave marks
    // narrower than the boolean tolerance on that line: tidy them away.
    let shape = tidy(out);
    // A hole that touches its outer outline, or another hole, at a point leaves land pinched
    // to that point, which no valid shape can hold. Open each such pinch by removing a
    // square of side twice the boolean tolerance around it, under 1e-7 m², and tidy again.
    let squares: Vec<Ring> = shape
        .regions()
        .iter()
        .flat_map(pinches)
        .map(|q| {
            let h = BOOLEAN_SAGITTA;
            vec![
                [q.x - h, q.y - h],
                [q.x + h, q.y - h],
                [q.x + h, q.y + h],
                [q.x - h, q.y + h],
            ]
        })
        .collect();
    if squares.is_empty() {
        return Ok(shape);
    }
    let opened = lib_overlay::overlay(
        &boolean::rings(&shape)?,
        &squares,
        Op::Difference,
        Fill::NonZero,
    )?;
    Ok(tidy(opened))
}

/// Overlay output made into a shape: each loop cleaned, split where it touches itself, and
/// sorted, those turning as their shape's outer loop does being outer outlines, the others
/// holes.
fn tidy(out: Vec<Vec<Ring>>) -> Shape {
    let (mut outers, mut holes) = (Vec::new(), Vec::new());
    for shape in out {
        let Some(sign) = shape.first().map(|r| ring_area(r).signum()) else {
            continue;
        };
        for (k, ring) in shape.into_iter().enumerate() {
            for piece in clean(ring).map(|r| split(snap(r))).unwrap_or_default() {
                let outer = k == 0 && ring_area(&piece).signum() == sign;
                let mut v: Vec<Vertex> = piece.iter().map(|q| Vertex::line(q[0], q[1])).collect();
                // Outer outlines counter-clockwise, holes clockwise.
                if (ring_area(&piece) > 0.0) != outer {
                    v.reverse();
                }
                if outer {
                    outers.push(Outline::new(v))
                } else {
                    holes.push(Outline::new(v))
                }
            }
        }
    }
    boolean::assemble_loops(outers, holes)
}

/// The points where two different outlines of the region come within the boolean tolerance
/// of each other: a corner of one near an edge of the other.
fn pinches(r: &Region) -> Vec<Point2> {
    let outlines: Vec<Vec<Point2>> = r
        .outlines()
        .map(|o| o.vertices().iter().map(|v| v.point()).collect())
        .collect();
    let mut found = Vec::new();
    for (i, a) in outlines.iter().enumerate() {
        for (j, b) in outlines.iter().enumerate() {
            if i == j {
                continue;
            }
            for &v in a {
                for k in 0..b.len() {
                    let (p, q) = (b[k], b[(k + 1) % b.len()]);
                    let pq = sub(q, p);
                    let len2 = dot(pq, pq);
                    let s = if len2 > 0.0 {
                        (dot(sub(v, p), pq) / len2).clamp(0.0, 1.0)
                    } else {
                        0.0
                    };
                    if norm(sub(v, add(p, scale(pq, s)))) <= BOOLEAN_SAGITTA {
                        found.push(v);
                    }
                }
            }
        }
    }
    found
}
/// The ring with a corner added on an edge wherever another of its corners lies on that
/// edge, within the boolean tolerance, so that [`split`] finds the touch.
fn snap(r: Ring) -> Ring {
    let n = r.len();
    // Corners sorted by x, so each edge looks only at those within its own x range.
    let mut by_x: Vec<Point2> = r.iter().map(|&q| pt(q)).collect();
    by_x.sort_by(|p, q| p.x.total_cmp(&q.x));
    let mut out = Vec::with_capacity(n);
    for i in 0..n {
        let (a, b) = (pt(r[i]), pt(r[(i + 1) % n]));
        out.push(r[i]);
        let ab = sub(b, a);
        let len2 = dot(ab, ab);
        if len2 == 0.0 {
            continue;
        }
        let lo = a.x.min(b.x) - BOOLEAN_SAGITTA;
        let hi = a.x.max(b.x) + BOOLEAN_SAGITTA;
        let start = by_x.partition_point(|p| p.x < lo);
        let mut on: Vec<(f64, Point2)> = by_x[start..]
            .iter()
            .take_while(|p| p.x <= hi)
            .filter_map(|&v| {
                let s = dot(sub(v, a), ab) / len2;
                let foot = add(a, scale(ab, s));
                let near = norm(sub(v, foot)) <= BOOLEAN_SAGITTA;
                let inner =
                    norm(sub(foot, a)) > BOOLEAN_SAGITTA && norm(sub(foot, b)) > BOOLEAN_SAGITTA;
                (near && inner && s > 0.0 && s < 1.0).then_some((s, foot))
            })
            .collect();
        on.sort_by(|x, y| x.0.total_cmp(&y.0));
        out.extend(on.into_iter().map(|(_, f)| [f.x, f.y]));
    }
    out
}
/// A loop that passes twice through one point, within the boolean tolerance, split there
/// into two loops, and so on until none does: two pieces of land touching at a corner.
fn split(r: Ring) -> Vec<Ring> {
    let n = r.len();
    for i in 0..n {
        for j in i + 2..n {
            if (i == 0 && j == n - 1) || norm(sub(pt(r[i]), pt(r[j]))) > BOOLEAN_SAGITTA {
                continue;
            }
            let (a, b): (Ring, Ring) = (
                r[i..j].to_vec(),
                r[j..].iter().chain(&r[..i]).copied().collect(),
            );
            return [a, b]
                .into_iter()
                .filter_map(clean)
                .flat_map(split)
                .collect();
        }
    }
    vec![r]
}

fn pt(q: [f64; 2]) -> Point2 {
    Point2::new(q[0], q[1])
}

/// A ring with marks narrower than the boolean tolerance removed: a corner closer than that
/// to the next is merged with it, and the tip of a needle, where the outline folds straight
/// back within that tolerance, is removed. `None` when what is left has under three corners
/// or its mean width, area over half its perimeter, is below that tolerance: a sliver.
fn clean(mut r: Ring) -> Option<Ring> {
    let mut changed = true;
    while changed && r.len() >= 3 {
        changed = false;
        let n = r.len();
        for i in 0..n {
            let (p, v, q) = (pt(r[(i + n - 1) % n]), pt(r[i]), pt(r[(i + 1) % n]));
            let (a, b) = (sub(v, p), sub(q, v));
            let span = sub(q, p);
            // When the corners either side coincide, a fold back is a needle of no width.
            let off_line = if norm(span) > BOOLEAN_SAGITTA {
                cross(span, sub(v, p)).abs() / norm(span)
            } else {
                0.0
            };
            let needle = dot(a, b) < 0.0 && off_line <= BOOLEAN_SAGITTA;
            if norm(a) <= BOOLEAN_SAGITTA || needle {
                r.remove(i);
                changed = true;
                break;
            }
        }
    }
    let n = r.len();
    let perimeter: f64 = (0..n)
        .map(|i| norm(sub(pt(r[(i + 1) % n]), pt(r[i]))))
        .sum();
    (n >= 3 && ring_area(&r).abs() >= BOOLEAN_SAGITTA * perimeter / 2.0).then_some(r)
}

fn ring_area(r: &Ring) -> f64 {
    let n = r.len();
    (0..n)
        .map(|i| r[i][0] * r[(i + 1) % n][1] - r[(i + 1) % n][0] * r[i][1])
        .sum::<f64>()
        / 2.0
}
/// The strip of each original edge with a distance above zero: the band between the edge
/// and its copy moved inward by its distance, one loop per edge, so that an arc's pieces
/// make one strip. The moved copy of an arc's inner corner goes along the bisector of its
/// two pieces' normals by the distance, so the strip stays within the setback.
fn strips(p: &[Point2], d: &[f64], edge: &[usize]) -> Vec<Ring> {
    let n = p.len();
    let t: Vec<Point2> = (0..n).map(|i| unit(sub(p[(i + 1) % n], p[i]))).collect();
    // Start at a piece that begins an edge, so no edge's pieces wrap around the end.
    let first = (0..n)
        .find(|&i| edge[i] != edge[(i + n - 1) % n])
        .unwrap_or(0);
    let mut out = Vec::new();
    let mut k = 0;
    while k < n {
        let s = (first + k) % n;
        let mut len = 1;
        while k + len < n && edge[(s + len) % n] == edge[s] {
            len += 1;
        }
        k += len;
        if d[s] <= 0.0 {
            continue;
        }
        let idx: Vec<usize> = (0..=len).map(|j| (s + j) % n).collect();
        let mut ring: Ring = idx.iter().map(|&i| [p[i].x, p[i].y]).collect();
        for (j, &i) in idx.iter().enumerate().rev() {
            let normal = if j == 0 {
                left(t[i])
            } else if j == len {
                left(t[(i + n - 1) % n])
            } else {
                unit(add(left(t[(i + n - 1) % n]), left(t[i])))
            };
            let q = add(p[i], scale(normal, d[s]));
            ring.push([q.x, q.y]);
        }
        out.push(ring);
        // At each convex end of the edge, the strip runs on to the neighbour's line: the
        // triangle between the corner, the end of the moved edge and the point where the
        // moved line meets the neighbour's line. The moved lines are trimmed where they meet
        // (D-029), so this land is in the setback, but the positive fill keeps it when the
        // neighbour has a smaller setback and the corner is not square (B0.6 reference site 3).
        // The triangle stops at the neighbour's far end, so it never reaches land past a short
        // neighbour; where the edges are nearly in line the moved line steps square instead
        // (`moved_loop`), and no triangle is added. It only grows as the setback grows.
        let e = (s + len) % n;
        let before = (s + n - 1) % n;
        // Straight edges only: an arc's short end pieces would leave slivers, and the fault
        // this mends is between straight edges.
        let straight_before = edge[before] != edge[(before + n - 1) % n];
        let straight_after = edge[e] != edge[(e + 1) % n];
        for (corner, along, edge_dir, sign, reach, straight) in [
            (
                s,
                t[before],
                t[s],
                -1.0,
                norm(sub(p[s], p[before])),
                straight_before,
            ),
            (
                e,
                t[e],
                t[(e + n - 1) % n],
                1.0,
                norm(sub(p[(e + 1) % n], p[e])),
                straight_after,
            ),
        ] {
            if len != 1 || !straight {
                continue;
            }
            let c = if sign < 0.0 {
                cross(along, edge_dir)
            } else {
                cross(edge_dir, along)
            };
            if c <= 0.0 || dot(along, edge_dir) > 0.999 {
                continue;
            }
            let b = add(p[corner], scale(left(edge_dir), d[s]));
            let q = add(p[corner], scale(along, sign * (d[s] / c).min(reach)));
            let mut wedge: Ring = vec![[p[corner].x, p[corner].y], [b.x, b.y], [q.x, q.y]];
            if ring_area(&wedge) < 0.0 {
                wedge.reverse();
            }
            out.push(wedge);
        }
    }
    out
}

fn left(t: Point2) -> Point2 {
    Point2::new(-t.y, t.x)
}

fn unit(v: Point2) -> Point2 {
    let n = norm(v);
    if n > 0.0 { scale(v, 1.0 / n) } else { v }
}

/// The outline, counter-clockwise, with each edge moved left (inward) by its own distance,
/// each moved edge trimmed or extended to meet the next (owner's definition, D-029). At an
/// inward-pointing corner the moved edges are extended until they meet, up to
/// [`MITRE_LIMIT`] times the larger distance; beyond that the corner is cut square there. At an outward
/// corner they cross before its end: there the line runs to the end of the moved edge,
/// back through the corner and out to the start of the next, as in Clipper2. The small
/// reversed loop this makes, and every other part of the line that runs backward where a
/// short edge has vanished, is removed by the positive fill, which keeps exactly what the
/// moved line encloses. Edges nearly in line with different distances are joined by a step
/// square to them, as their moved lines would meet far away.
fn moved_loop(p: &[Point2], d: &[f64]) -> Ring {
    let n = p.len();
    let t: Vec<Point2> = (0..n).map(|i| unit(sub(p[(i + 1) % n], p[i]))).collect();
    let mut out: Ring = Vec::with_capacity(3 * n);
    for i in 0..n {
        let j = (i + n - 1) % n;
        let (ta, tb) = (t[j], t[i]);
        // End of moved edge j and start of moved edge i, both at corner i.
        let a = add(p[i], scale(left(ta), d[j]));
        let b = add(p[i], scale(left(tb), d[i]));
        let turn = cross(ta, tb);
        let in_line = dot(ta, tb) > 0.999;
        let meet = || add(a, scale(ta, cross(sub(b, a), tb) / turn));
        let mut push = |q: Point2| out.push([q.x, q.y]);
        if in_line && (d[i] != d[j] || turn.abs() <= ANGLE) {
            push(a);
            push(b);
        } else if in_line {
            push(meet());
        } else if turn < 0.0 && turn.abs() > ANGLE {
            // Extended to meet, unless the meeting point is more than MITRE_LIMIT times the
            // larger distance from the corner: then cut square across the bisector of the
            // normals at that larger distance, as the uniform mitre offset does.
            let m = meet();
            let h = d[i].max(d[j]);
            let u = unit(add(left(ta), left(tb)));
            let (ua, ub) = (dot(ta, u), dot(tb, u));
            if norm(sub(m, p[i])) <= MITRE_LIMIT * h || ua.abs() < ANGLE || ub.abs() < ANGLE {
                push(m);
            } else {
                push(add(a, scale(ta, (h - dot(sub(a, p[i]), u)) / ua)));
                push(add(b, scale(tb, (h - dot(sub(b, p[i]), u)) / ub)));
            }
        } else if turn > 0.0 {
            push(a);
            push(p[i]);
            push(b);
        } else {
            // A notch folding straight back: the moved edges never meet.
            push(a);
            push(b);
        }
    }
    out
}
