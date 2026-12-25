//! Union, difference and intersection. Arcs are flattened at the boolean tolerance first.

use crate::contain;
use crate::error::GeomError;
use crate::flatten;
use crate::lib_overlay::{self, Fill, Op, Ring};
use crate::normalise;
use crate::tolerance::BOOLEAN_SAGITTA;
use crate::types::{Containment, Outline, Region, Shape, Vertex};

/// Every outline of the shape as a loop of points, arcs flattened at the boolean tolerance.
pub(crate) fn rings(shape: &Shape) -> Result<Vec<Ring>, GeomError> {
    let flat = flatten::flatten(shape, BOOLEAN_SAGITTA)?;
    Ok(flat
        .regions()
        .iter()
        .flat_map(|r| {
            r.outlines()
                .map(|o| o.vertices().iter().map(|v| [v.x, v.y]).collect())
                .collect::<Vec<_>>()
        })
        .collect())
}

fn ring_outline(ring: &Ring, ccw: bool) -> Option<Outline> {
    let o = normalise::outline(
        &Outline::new(ring.iter().map(|p| Vertex::line(p[0], p[1])).collect()),
        ccw,
    );
    // A loop that collapsed to a line or a point is no outline.
    (o.len() >= 3 && o.signed_area().abs() > 0.0).then_some(o)
}

/// Shapes from an overlay result, each its outer loop then its holes, made into one
/// normalised shape.
pub(crate) fn assemble(shapes: Vec<Vec<Ring>>) -> Shape {
    let mut regions = Vec::with_capacity(shapes.len());
    for s in shapes {
        let mut it = s.iter();
        let Some(outer) = it.next().and_then(|r| ring_outline(r, true)) else {
            continue;
        };
        let holes: Vec<Outline> = it.filter_map(|r| ring_outline(r, false)).collect();
        regions.push(normalise::normalise(&Region::new(outer, holes)));
    }
    Shape::from_normalised(regions)
}

/// Closed loops, some counter-clockwise outer outlines and some clockwise holes, made into
/// regions: each hole goes to the smallest outer outline it lies inside. A hole can have every
/// corner on that outline, so the middles of its edges are looked at after its corners.
pub(crate) fn assemble_loops(outers: Vec<Outline>, holes: Vec<Outline>) -> Shape {
    let mut groups: Vec<(Outline, Vec<Outline>)> =
        outers.into_iter().map(|o| (o, Vec::new())).collect();
    for h in holes {
        let owner = (0..groups.len())
            .filter(|&i| {
                h.vertices()
                    .iter()
                    .map(|v| v.point())
                    .chain(h.edges().map(|e| e.midpoint()))
                    .find_map(|q| match contain::locate_in_outline(&groups[i].0, q) {
                        Containment::Inside => Some(true),
                        Containment::Outside => Some(false),
                        Containment::Boundary => None,
                    })
                    .unwrap_or(false)
            })
            .min_by(|&a, &b| {
                groups[a]
                    .0
                    .signed_area()
                    .abs()
                    .total_cmp(&groups[b].0.signed_area().abs())
            });
        if let Some(i) = owner {
            groups[i].1.push(h);
        }
    }
    let regions = groups
        .into_iter()
        .map(|(o, hs)| normalise::normalise(&Region::new(o, hs)))
        .collect();
    Shape::from_normalised(regions)
}

fn run(a: &Shape, b: &Shape, op: Op) -> Result<Shape, GeomError> {
    let out = lib_overlay::overlay(&rings(a)?, &rings(b)?, op, Fill::NonZero)?;
    Ok(assemble(out))
}

/// Area in `a` or `b`. Arcs are flattened at the boolean tolerance, 1e-4 m.
///
/// # Errors
///
/// `Unsupported` when the shapes are too far apart for the integer grid of 2^32 units per
/// metre.
pub fn union(a: &Shape, b: &Shape) -> Result<Shape, GeomError> {
    if b.is_empty() {
        return Ok(a.clone());
    }
    if a.is_empty() {
        return Ok(b.clone());
    }
    run(a, b, Op::Union)
}

/// Area in `a` and not in `b`. Arcs are flattened at the boolean tolerance, 1e-4 m.
///
/// # Errors
///
/// As [`union`].
pub fn difference(a: &Shape, b: &Shape) -> Result<Shape, GeomError> {
    if a.is_empty() || b.is_empty() {
        return Ok(a.clone());
    }
    run(a, b, Op::Difference)
}

/// Area in both `a` and `b`. Arcs are flattened at the boolean tolerance, 1e-4 m.
///
/// # Errors
///
/// As [`union`].
pub fn intersection(a: &Shape, b: &Shape) -> Result<Shape, GeomError> {
    if a.is_empty() || b.is_empty() {
        return Ok(Shape::empty());
    }
    run(a, b, Op::Intersection)
}

/// The subject loops with their overlaps resolved: counter-clockwise loops fill, clockwise
/// ones cut. Used to clean up offsets.
pub(crate) fn resolve_positive(loops: &[Ring]) -> Result<Shape, GeomError> {
    Ok(assemble(lib_overlay::overlay(
        loops,
        &[],
        Op::Subject,
        Fill::Positive,
    )?))
}
