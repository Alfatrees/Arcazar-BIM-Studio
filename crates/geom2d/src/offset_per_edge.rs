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
use crate::math::{add, cos, cross, dot, norm, scale, sub};
use crate::sides::SIDE_LIMIT;
use crate::tolerance::{ANGLE, BOOLEAN_SAGITTA, LEVEL, MITRE_LIMIT};
use crate::types::{Outline, Point2, Region, Shape, Vertex};
use crate::validate;

/// The most straight pieces an outline may become when its arcs are flattened for a
/// setback. An arc of radius 100 m over a half circle needs about 1,100; the limit stops a
/// giant arc (radius thousands of kilometres) from asking for gigabytes (D-029).
pub const MAX_PIECES: usize = 100_000;

/// The cosine of 15°: a curve drawn as straight sides turns by less from one to the next.
const GENTLE: f64 = 0.966;

/// The cosine of 2.56°: edges turning by less from one to the next are nearly in line.
const IN_LINE: f64 = 0.999;

/// The most times the pinches of a setback's result are opened.
const MAX_OPENINGS: u32 = 12;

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
    let own: Vec<usize> = (0..region.outer().len()).collect();
    offset_by_side(
        region,
        distances,
        (&own, &vec![false; own.len()], &vec![false; own.len()]),
        &vec![false; own.len()],
    )
}

/// [`offset_per_edge`] for edges gathered into sides (B0.27): `side` gives the side of each
/// edge, and `short` the edges too short to count. A strip does not run on past a corner within
/// its own side, where the next moved line takes over from it, unless the second list marks
/// the edge as the line of its whole side. The third marks the edges of a side that is a curve,
/// which count as the arc they draw (backlog 144a). A short edge has no strip, and a strip that runs on past a corner goes over it as if it were not there, so that a
/// centimetre never stands between two setbacks (backlog 145).
pub(crate) fn offset_by_side(
    region: &Region,
    distances: &[f64],
    side: (&[usize], &[bool], &[bool]),
    short: &[bool],
) -> Result<Shape, GeomError> {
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
    let enclosed = boolean::resolve_positive(&[moved_loop(&points, &dist, &edge, short)])?;
    // Two guarantees the moved line alone does not give on a jagged plot, where two nearly
    // parallel edges with very different setbacks are extended until they meet far away:
    // nothing outside the plot is kept, and nothing in an edge's own strip, the rectangle
    // along the edge as deep as its setback. On an ordinary plot both remove nothing.
    let strips = strips(&points, &dist, &edge, side, short);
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
    let mut shape = tidy(out);
    // A hole that touches its outer outline, or another hole, at a point leaves land pinched
    // to that point, which no valid shape can hold. Open each such pinch by removing a
    // square of side twice the boolean tolerance around it, under 1e-7 m², and tidy again.
    // Where two outlines meet at a very small angle the opened land can pinch again beside
    // the square: the next squares are larger, and the last, 2.4 mm wide, under 1e-5 m².
    for step in 1..=MAX_OPENINGS {
        let h = BOOLEAN_SAGITTA * f64::from(step);
        let squares: Vec<Ring> = shape
            .regions()
            .iter()
            .flat_map(pinches)
            .map(|q| {
                vec![
                    [q.x - h, q.y - h],
                    [q.x + h, q.y - h],
                    [q.x + h, q.y + h],
                    [q.x - h, q.y + h],
                ]
            })
            .collect();
        if squares.is_empty() {
            break;
        }
        shape = tidy(lib_overlay::overlay(
            &boolean::rings(&shape)?,
            &squares,
            Op::Difference,
            Fill::NonZero,
        )?);
    }
    Ok(shape)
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
    while r.len() >= 3 {
        let n = r.len();
        // The mark that carries the least land goes first, or the result would depend on where
        // the loop starts.
        let mut least: Option<(f64, usize)> = None;
        for i in 0..n {
            let (p, v, q) = (pt(r[(i + n - 1) % n]), pt(r[i]), pt(r[(i + 1) % n]));
            let (a, b) = (sub(v, p), sub(q, v));
            let span = sub(q, p);
            // When the corners either side coincide, a fold back is a needle of no width.
            let off_line = if norm(span) > BOOLEAN_SAGITTA {
                cross(span, a).abs() / norm(span)
            } else {
                0.0
            };
            let needle = dot(a, b) < 0.0 && off_line <= BOOLEAN_SAGITTA;
            let land = cross(a, b).abs();
            if (norm(a).min(norm(b)) <= BOOLEAN_SAGITTA || needle)
                && least.is_none_or(|(l, _)| land < l)
            {
                least = Some((land, i));
            }
        }
        let Some((_, i)) = least else { break };
        r.remove(i);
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

/// The ring turning counter-clockwise.
fn ccw(mut r: Ring) -> Ring {
    if ring_area(&r) < 0.0 {
        r.reverse();
    }
    r
}

/// The strip of each original edge with a distance above zero: the band between the edge
/// and its copy moved inward by its distance, one loop per edge, so that an arc's pieces
/// make one strip. The moved copy of an arc's inner corner goes along the bisector of its
/// two pieces' normals by the distance, so the strip stays within the setback. Where the
/// setback is deeper than the radius of an arc that bows out, the moved copy turns over past
/// the arc's centre: that strip is two loops meeting at the centre, both counter-clockwise,
/// or its turned part would take away the strips it lies on (backlog 118).
fn strips(
    p: &[Point2],
    d: &[f64],
    edge: &[usize],
    (side, line, curve): (&[usize], &[bool], &[bool]),
    short: &[bool],
) -> Vec<Ring> {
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
        if d[s] <= 0.0 || short[edge[s]] {
            continue;
        }
        let idx: Vec<usize> = (0..=len).map(|j| (s + j) % n).collect();
        let mut moved: Ring = Vec::with_capacity(len + 1);
        for (j, &i) in idx.iter().enumerate() {
            let normal = if j == 0 {
                left(t[i])
            } else if j == len {
                left(t[(i + n - 1) % n])
            } else {
                unit(add(left(t[(i + n - 1) % n]), left(t[i])))
            };
            let q = add(p[i], scale(normal, d[s]));
            moved.push([q.x, q.y]);
        }
        let mut ring: Ring = idx.iter().map(|&i| [p[i].x, p[i].y]).collect();
        // The middle piece and its moved copy, seen from the arc's centre.
        let (a, b) = (pt(ring[len / 2]), pt(moved[len / 2]));
        let was = sub(pt(ring[(len / 2 + 1).min(len)]), a);
        let now = sub(pt(moved[(len / 2 + 1).min(len)]), b);
        if dot(was, now) < 0.0 {
            let c = add(a, scale(sub(b, a), norm(was) / (norm(was) + norm(now))));
            ring.push([c.x, c.y]);
            moved.push([c.x, c.y]);
            out.extend([ccw(ring), ccw(moved)]);
        } else {
            ring.extend(moved.into_iter().rev());
            out.push(ring);
        }
        // At each end of the edge, the strip runs on to the neighbour's line.
        let e = (s + len) % n;
        let own = side[edge[s]];
        let over = line[edge[s]];
        let next = (0..n).map(|k| edge[(e + k) % n]).find(|&i| !short[i]);
        let before = (1..=n).map(|k| edge[(s + n - k) % n]).find(|&i| !short[i]);
        if over || edge[s] == edge[e] || before.is_some_and(|i| side[i] != own || i == edge[s]) {
            out.extend(beyond(p, &t, (edge, short, curve, side), d, s, false));
        }
        if over || edge[s] == edge[e] || next.is_some_and(|i| side[i] != own || i == edge[s]) {
            out.extend(beyond(p, &t, (edge, short, curve, side), d, e, true));
        }
    }
    out
}

/// The land in an edge's setback beyond its end at an outward corner, in triangles. The moved
/// lines are trimmed where they meet (D-029), so the moved line runs on to the first point
/// where the outline past the corner reaches its height, and the land under it is in the
/// setback; but the positive fill keeps that land when the neighbour has a smaller setback
/// and the corner is not square (B0.6 reference site 3, backlog 119).
///
/// `forward` looks past the edge's end at `corner`, else past its start. The outline is
/// followed while it rises and lies beyond the corner: at an acute corner it runs back over the
/// edge, where the edge's own strip is, and is left there. It is followed round outward corners,
/// along an arc and past corners nearly in line, but not round an inward bend: there the cut
/// stops, so it never reaches land past a short neighbour. What lies between the stop and the
/// end of the moved edge could be kept or cut: the smaller land is taken, and the cut runs
/// straight from the followed point furthest out.
///
/// An inward bend is measured from the steepest direction followed so far, not from the piece
/// before: a curve, or a jog of short sides, bends back in steps too small to see one by one.
/// It counts from [`IN_LINE`] on, as a corner does in `moved_loop`. A side level with the edge
/// neither rises nor falls but for rounding, so the walk goes on along it until the outline has
/// left the line ([`IN_LINE`]), and after that ends where it no longer rises by [`LEVEL`]: the
/// result is the same on every heading.
///
/// Where the neighbour is nearly in line with the edge the moved line steps square instead
/// (`moved_loop`), and nothing is cut. The rounding of a corner is followed all the same: an
/// arc tangent to a straight edge, a side that is a curve (`curve`), or else a run nearly in
/// line no longer than the setback that leaves the line by a turn of [`GENTLE`] at most. But
/// where such a run falls below the edge's line with a setback as deep as the edge's, its own
/// moved line bounds the land there, and what lies over it is not this edge's to cut (pull
/// request 244). The triangles only grow as the setback grows.
fn beyond(
    p: &[Point2],
    t: &[Point2],
    (edge, short, curve, side): (&[usize], &[bool], &[bool], &[usize]),
    d: &[f64],
    corner: usize,
    forward: bool,
) -> Vec<Ring> {
    let n = p.len();
    let c = p[corner];
    let before = (corner + n - 1) % n;
    // The edge's own piece, its inward normal and its direction out past the corner.
    let (mut last, mut i) = if forward {
        (before, corner)
    } else {
        (corner, before)
    };
    let bows = |i: usize| {
        curve[edge[i]] || edge[i] == edge[(i + 1) % n] || edge[i] == edge[(i + n - 1) % n]
    };
    let own_arc = bows(last);
    let (dist, normal) = (d[last], left(t[last]));
    let ahead = scale(t[last], if forward { 1.0 } else { -1.0 });
    let out_by = |q: Point2| dot(sub(q, c), ahead);
    let mut out = Vec::new();
    let mut push = |q: Point2, r: Point2| {
        out.push(ccw(vec![[c.x, c.y], [q.x, q.y], [r.x, r.y]]));
    };
    let (mut from, mut furthest) = (c, c);
    let (mut reached, mut turned, mut flat) = (false, false, 0.0);
    let mut steep = last;
    // Whether the walk came into a curve at its steepest edge and has followed it since: a curve
    // that bends inward from there on is like one arc. Where a curve has turned outward first,
    // the inward bend after it is another arc's.
    let mut entered = false;
    let smooth = |i: usize, j: usize| dot(t[i], t[j]) > cos(SIDE_LIMIT);
    while !reached {
        let (bend, away, end, next) = if forward {
            (cross(t[steep], t[i]), t[i], p[(i + 1) % n], (i + 1) % n)
        } else {
            let back = scale(t[i], -1.0);
            (cross(t[i], t[steep]), back, p[i], (i + n - 1) % n)
        };
        let rise = dot(away, normal);
        let length = norm(sub(end, from));
        // An edge too short to count is gone over, whichever way it points.
        let quiet = short[edge[i]];
        if !quiet {
            entered &= curve[edge[i]] && side[edge[i]] == side[edge[steep]] && smooth(last, i);
            let inward =
                bend <= 0.0 && dot(t[steep], t[i]) <= IN_LINE && edge[i] != edge[steep] && !entered;
            let leaves = dot(away, ahead) <= IN_LINE;
            if (turned && inward) || (rise <= LEVEL && (turned || leaves)) {
                break;
            }
            if !leaves && !turned && rise < -LEVEL && d[i] >= dist {
                return Vec::new();
            }
            if bend > LEVEL {
                steep = i;
                entered = curve[edge[i]] && !(curve[edge[last]] && smooth(last, i));
            }
            let was_turned = turned;
            turned |= leaves;
            let straight = !bows(i);
            if flat > 0.0 && !was_turned && dot(t[last], t[i]) < GENTLE {
                return Vec::new();
            }
            if !turned && straight {
                flat += length;
                if flat > dist || own_arc {
                    return Vec::new();
                }
            }
        }
        let mut run = if rise > LEVEL {
            (dist - dot(sub(from, c), normal)) / rise
        } else {
            f64::INFINITY
        };
        // Where the outline comes back over the edge's end.
        let over = dot(away, ahead);
        if over < -LEVEL {
            run = run.min(out_by(from) / -over);
        }
        reached = run <= length;
        let q = if reached {
            add(from, scale(away, run))
        } else {
            end
        };
        if from != c {
            push(from, q);
        }
        from = q;
        if out_by(q) > out_by(furthest) {
            furthest = q;
        }
        if !quiet {
            last = i;
        }
        i = next;
    }
    if from == c || !(turned || reached) {
        return Vec::new();
    }
    let b = add(c, scale(normal, dist));
    push(b, from);
    if !reached {
        push(b, furthest);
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
/// square to them, as their moved lines would meet far away. An edge too short to count has no
/// line of its own: those beside it meet as if it were not there.
fn moved_loop(p: &[Point2], d: &[f64], edge: &[usize], short: &[bool]) -> Ring {
    let n = p.len();
    let t: Vec<Point2> = (0..n).map(|i| unit(sub(p[(i + 1) % n], p[i]))).collect();
    let mut out: Ring = Vec::with_capacity(3 * n);
    let counts: Vec<usize> = (0..n).filter(|&i| !short[edge[i]]).collect();
    for (k, &i) in counts.iter().enumerate() {
        let j = counts[(k + counts.len() - 1) % counts.len()];
        let (ta, tb) = (t[j], t[i]);
        // Where edge j ends: corner i, but for the short edges between the two.
        let (end, apart) = (p[(j + 1) % n], (j + 1) % n != i);
        // End of moved edge j and start of moved edge i.
        let a = add(end, scale(left(ta), d[j]));
        let b = add(p[i], scale(left(tb), d[i]));
        let turn = cross(ta, tb);
        let in_line = dot(ta, tb) > IN_LINE;
        let meet = || add(a, scale(ta, cross(sub(b, a), tb) / turn));
        let mut push = |q: Point2| out.push([q.x, q.y]);
        if in_line && (apart || d[i] != d[j] || turn.abs() <= ANGLE) {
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
            if apart {
                push(end);
            }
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
