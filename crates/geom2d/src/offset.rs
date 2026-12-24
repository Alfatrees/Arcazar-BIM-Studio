//! Uniform offset: one distance for the whole shape.
//!
//! - Round join: cavalier_contours, which keeps every arc and makes round corners true arcs.
//! - Mitre join, straight edges: our own construction after Clipper2's published method.
//!   Each edge is moved, each corner that opens gets its mitre point or square cut, each
//!   corner that closes goes back through the original vertex, and the loops this makes are
//!   removed by keeping only area of positive winding.
//! - Mitre join, with arcs: the round offset, with each round corner replaced by its mitre
//!   point or square cut. If that makes the shape cross itself, the shape is flattened at
//!   [`tolerance::FALLBACK_SAGITTA`] and offset as straight edges (D-029).
//!
//! Every result is checked before it is returned.

use crate::arc::Edge;
use crate::boolean;
use crate::contain;
use crate::error::{ErrorCode, GeomError};
use crate::flatten;
use crate::lib_cavalier;
use crate::lib_overlay::Ring;
use crate::math::{add, cross, dist, dot, norm, right, scale, sub};
use crate::tolerance::{self, MITRE_LIMIT};
use crate::types::{Join, Outline, Point2, Shape, Vertex};

/// The shape offset by `d` metres: positive grows, negative shrinks. With round corners arcs
/// stay arcs, the offset of an arc concentric with it. With mitre corners they do too, unless
/// the mitres make the shape cross itself; the shape is then flattened at
/// [`tolerance::FALLBACK_SAGITTA`], 1e-5 m, first. May return several regions, when a
/// shrinking shape splits, or none, when it vanishes. Neither is an error. Holes are offset
/// too: a growing shape's holes shrink.
///
/// # Errors
///
/// `NotFinite` when `d` is not finite. `Unsupported` when the result reaches beyond the
/// coordinate limit, or is not a valid shape: every result is checked before it is returned.
pub fn offset(shape: &Shape, d: f64, join: Join) -> Result<Shape, GeomError> {
    if !d.is_finite() {
        return Err(GeomError::new(
            ErrorCode::NotFinite,
            "the offset distance is not a finite number",
        ));
    }
    if d == 0.0 || shape.is_empty() {
        return Ok(shape.clone());
    }
    let out = match join {
        Join::Round => round(shape, d)?,
        Join::Mitre if !shape.has_arcs() => mitre_straight(shape, d)?,
        Join::Mitre => match mitre_with_arcs(shape, d) {
            Some(out) => out,
            None => mitre_straight(&flatten_with_tips(shape)?, d)?,
        },
    };
    // A result reaching beyond the coordinate limit, at a vertex or along an arc, is refused
    // naming the limit.
    let beyond = out.edges().any(|e| {
        let b = e.bounds();
        [b.min.x, b.min.y, b.max.x, b.max.y]
            .iter()
            .any(|v| !v.is_finite() || v.abs() > tolerance::MAX_COORDINATE)
    });
    if beyond {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            format!(
                "the offset reaches beyond the coordinate limit of {} m",
                tolerance::MAX_COORDINATE
            ),
        ));
    }
    if !is_valid(&out) {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            format!("the {join:?} offset gave a shape that is not valid"),
        ));
    }
    Ok(out)
}

/// The shape with each arc as chords within [`tolerance::FALLBACK_SAGITTA`], with a very
/// short chord at each arc end so a mitre there follows the tangent
/// ([`flatten::outline_with_tips`]).
fn flatten_with_tips(shape: &Shape) -> Result<Shape, GeomError> {
    let mut regions = Vec::new();
    for r in shape.regions() {
        let mut outlines = Vec::new();
        for o in r.outlines() {
            outlines.push(flatten::outline_with_tips(o, &|_, _| tolerance::FALLBACK_SAGITTA)?.0);
        }
        let mut it = outlines.into_iter();
        if let Some(outer) = it.next() {
            regions.push(crate::types::Region::new(outer, it.collect()));
        }
    }
    Shape::new(regions)
}
fn is_valid(s: &Shape) -> bool {
    let regions = s.regions();
    regions.iter().all(|r| crate::validate::validate(r).is_ok())
        && (0..regions.len()).all(|i| {
            (i + 1..regions.len()).all(|j| !contain::regions_overlap(&regions[i], &regions[j]))
        })
}

fn round(shape: &Shape, d: f64) -> Result<Shape, GeomError> {
    let loops = lib_cavalier::round_offset(shape, d);
    let (mut outers, mut holes) = (Vec::new(), Vec::new());
    for l in loops {
        let o = Outline::new(l.vertices);
        if l.ccw { outers.push(o) } else { holes.push(o) }
    }
    Ok(boolean::assemble_loops(outers, holes))
}
/// Unit direction of travel along `e` where it leaves `e.start` (`at_end` false) or reaches
/// `e.end` (`at_end` true).
fn tangent(e: &Edge, at_end: bool) -> Option<Point2> {
    let t = match e.arc() {
        Some(a) => {
            let p = if at_end { e.end } else { e.start };
            let r = sub(p, a.centre);
            // Travel on a counter-clockwise arc turns the radius a quarter turn left.
            if a.sweep > 0.0 {
                Point2::new(-r.y, r.x)
            } else {
                Point2::new(r.y, -r.x)
            }
        }
        None => sub(e.end, e.start),
    };
    let n = norm(t);
    (n > 0.0).then(|| scale(t, 1.0 / n))
}

/// The points that fill a corner at `p` that opens, between the edge arriving along `t_in`
/// and the edge leaving along `t_out`, offset by `d` along the right-hand normals: the mitre
/// point, or two points of the square cut when the mitre point lies beyond the limit.
fn corner(p: Point2, t_in: Point2, t_out: Point2, d: f64) -> Vec<Point2> {
    let (n_in, n_out) = (scale(right(t_in), d), scale(right(t_out), d));
    let c = dot(right(t_in), right(t_out));
    // The mitre point lies |d| √(2 / (1 + c)) from the corner: within the limit when
    // 1 + c ≥ 2 / limit².
    if 1.0 + c >= 2.0 / (MITRE_LIMIT * MITRE_LIMIT) {
        return vec![add(p, scale(add(n_in, n_out), 1.0 / (1.0 + c)))];
    }
    // Square: cut across the bisector, |d| from the corner.
    let sum = add(n_in, n_out);
    let len = norm(sum);
    let u = if len > 0.0 {
        scale(sum, 1.0 / len)
    } else {
        t_in
    };
    let (ein, eout) = (dot(t_in, u), dot(t_out, u));
    if ein.abs() < tolerance::ANGLE || eout.abs() < tolerance::ANGLE {
        return vec![add(p, n_in), add(p, n_out)];
    }
    let a = add(add(p, n_in), scale(t_in, (d.abs() - dot(n_in, u)) / ein));
    let b = add(
        add(p, n_out),
        scale(t_out, (d.abs() - dot(n_out, u)) / eout),
    );
    vec![a, b]
}

/// The raw offset loop of one straight-edged outline, before its loops are removed.
fn raw_loop(o: &Outline, d: f64) -> Ring {
    let v: Vec<Point2> = o.vertices().iter().map(|v| v.point()).collect();
    let n = v.len();
    let mut out: Ring = Vec::with_capacity(2 * n);
    for i in 0..n {
        let (prev, p, next) = (v[(i + n - 1) % n], v[i], v[(i + 1) % n]);
        let (Some(t_in), Some(t_out)) = (unit(sub(p, prev)), unit(sub(next, p))) else {
            continue;
        };
        let turn = cross(t_in, t_out);
        // Corners within about 2.6° of straight take the mitre point whichever way they
        // turn, as in Clipper2: a closing corner that gentle needs no loop back through the
        // vertex, and a flattened arc would otherwise make one at every chord.
        let almost_straight = dot(t_in, t_out) > 0.999;
        let straight_on = turn.abs() <= tolerance::ANGLE && dot(t_in, t_out) > 0.0;
        let mut push = |q: Point2| out.push([q.x, q.y]);
        if straight_on {
            push(add(p, scale(right(t_in), d)));
        } else if almost_straight || turn * d > 0.0 || dot(t_in, t_out) < -1.0 + tolerance::ANGLE {
            for q in corner(p, t_in, t_out, d) {
                push(q);
            }
        } else {
            push(add(p, scale(right(t_in), d)));
            push(p);
            push(add(p, scale(right(t_out), d)));
        }
    }
    out
}

fn unit(v: Point2) -> Option<Point2> {
    let n = norm(v);
    (n > 0.0).then(|| scale(v, 1.0 / n))
}

fn mitre_straight(shape: &Shape, d: f64) -> Result<Shape, GeomError> {
    let loops: Vec<Ring> = shape
        .regions()
        .iter()
        .flat_map(|r| r.outlines().map(|o| raw_loop(o, d)))
        .collect();
    boolean::resolve_positive(&loops)
}

/// A corner of the input: its position and the unit tangents arriving and leaving.
struct Corner {
    p: Point2,
    t_in: Point2,
    t_out: Point2,
}

/// The round offset with each round corner replaced by its mitre. `None` when that cannot
/// be done cleanly: a round corner was cut by the offset, or the result is not valid.
fn mitre_with_arcs(shape: &Shape, d: f64) -> Option<Shape> {
    let mut corners = Vec::new();
    for o in shape.regions().iter().flat_map(|r| r.outlines()) {
        let edges: Vec<Edge> = o.edges().collect();
        for i in 0..edges.len() {
            let (a, b) = (&edges[(i + edges.len() - 1) % edges.len()], &edges[i]);
            if let (Some(t_in), Some(t_out)) = (tangent(a, true), tangent(b, false)) {
                corners.push(Corner {
                    p: b.start,
                    t_in,
                    t_out,
                });
            }
        }
    }
    let near = |a: Point2, b: Point2| dist(a, b) <= tolerance::LENGTH;
    let loops = lib_cavalier::round_offset(shape, d);
    let (mut outers, mut holes) = (Vec::new(), Vec::new());
    for l in loops {
        let n = l.vertices.len();
        let mut out: Vec<Vertex> = Vec::with_capacity(n + 4);
        for i in 0..n {
            let v = l.vertices[i];
            let next = l.vertices[(i + 1) % n];
            let e = Edge::new(v.point(), next.point(), v.bulge);
            let join = e.arc().and_then(|a| {
                if (a.radius - d.abs()).abs() > tolerance::LENGTH {
                    return None;
                }
                corners.iter().find(|c| near(a.centre, c.p))
            });
            let Some(c) = join else {
                out.push(v);
                continue;
            };
            // A round corner about an input vertex: it must run whole, from one moved edge
            // to the other, or the offset cut it and the mitre cannot simply replace it.
            let start = add(c.p, scale(right(c.t_in), d));
            let end = add(c.p, scale(right(c.t_out), d));
            if !(near(e.start, start) && near(e.end, end)) {
                return None;
            }
            out.push(Vertex::line(v.x, v.y));
            for q in corner(c.p, c.t_in, c.t_out, d) {
                out.push(Vertex::line(q.x, q.y));
            }
        }
        let o = Outline::new(out);
        if l.ccw { outers.push(o) } else { holes.push(o) }
    }
    let result = boolean::assemble_loops(outers, holes);
    is_valid(&result).then_some(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn corner_mitre_of_a_right_angle_is_the_diagonal_point() {
        // Corner (10,0), arriving along +x, leaving along +y, grown by 1: (11, -1).
        let q = corner(
            Point2::new(10.0, 0.0),
            Point2::new(1.0, 0.0),
            Point2::new(0.0, 1.0),
            1.0,
        );
        assert_eq!(q, vec![Point2::new(11.0, -1.0)]);
    }
}
