//! Flattening: arcs replaced by chords within a stated sagitta.

use crate::arc::Arc;
use crate::error::{ErrorCode, GeomError};
use crate::math;
use crate::normalise;
use crate::tolerance::{LENGTH, MAX_CHORDS_PER_ARC};
use crate::types::{Outline, Region, Shape, Vertex};

/// Checks a sagitta given by a caller.
pub(crate) fn check_sagitta(sagitta: f64) -> Result<(), GeomError> {
    if !sagitta.is_finite() {
        return Err(GeomError::new(
            ErrorCode::NotFinite,
            "the sagitta is not a finite number",
        ));
    }
    // Points closer than the length tolerance are the same point, so a finer sagitta could
    // not be kept.
    if sagitta < LENGTH {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            format!("the sagitta must be at least {LENGTH} m, the length tolerance, not {sagitta}"),
        ));
    }
    Ok(())
}

/// How many equal chords keep an arc within `sagitta` metres: each chord of angle φ lies
/// `r (1 − cos(φ / 2))` from the arc at most. At least two, so a closed outline of arcs keeps
/// its area.
pub(crate) fn chords(a: &Arc, sagitta: f64) -> Result<usize, GeomError> {
    let max_angle = if sagitta >= a.radius {
        math::PI
    } else {
        2.0 * math::acos(1.0 - sagitta / a.radius)
    };
    let n = (a.sweep.abs() / max_angle).ceil();
    // Also catches n not a number, or infinite, when the angle per chord is 0.
    if n.is_nan() || n > MAX_CHORDS_PER_ARC as f64 {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            format!(
                "an arc of radius {} m would need more than {MAX_CHORDS_PER_ARC} chords at sagitta {sagitta} m",
                a.radius
            ),
        ));
    }
    Ok((n as usize).max(2))
}

/// The outline with each arc replaced by equal chords. Its vertices stay where they are.
pub(crate) fn outline(o: &Outline, sagitta: f64) -> Result<Outline, GeomError> {
    let mut out = Vec::with_capacity(o.len());
    for e in o.edges() {
        out.push(Vertex::line(e.start.x, e.start.y));
        if let Some(a) = e.arc() {
            let n = chords(&a, sagitta)?;
            for k in 1..n {
                let p = a.point_at_angle(a.start_angle + a.sweep * (k as f64) / (n as f64));
                out.push(Vertex::line(p.x, p.y));
            }
        }
    }
    Ok(Outline::new(out))
}

/// As [`outline`], plus a very short first and last chord on each arc, so that a mitre at
/// the arc's end is built on its tangent; with, for each edge, how many straight edges it
/// becomes. An end chord of angle α leans α / 2 off the tangent; α is 1e-7 rad, or the angle
/// of a chord ten times the length tolerance long when that is larger, so a mitre point
/// 20 m out on an arc of radius 10 m or more moves by 1e-5 m at most. Without the short
/// chords the end chord leans up to half a chord's angle, and a long mitre swings with it
/// (log, cross-check case 8).
pub(crate) fn outline_with_tips(
    o: &Outline,
    sagitta: &dyn Fn(usize, &Arc) -> f64,
) -> Result<(Outline, Vec<usize>), GeomError> {
    const TIP: f64 = 1e-7;
    let (mut v, mut pieces) = (Vec::new(), Vec::new());
    for (i, e) in o.edges().enumerate() {
        v.push(Vertex::line(e.start.x, e.start.y));
        let Some(a) = e.arc() else {
            pieces.push(1);
            continue;
        };
        let n = chords(&a, sagitta(i, &a))?;
        let angle = TIP.max(10.0 * crate::tolerance::LENGTH / a.radius);
        let tip = (angle / a.sweep.abs()).min(0.25 / n as f64);
        let mut ts = vec![tip];
        ts.extend((1..n).map(|k| k as f64 / n as f64));
        ts.push(1.0 - tip);
        for t in ts {
            let q = a.point_at_angle(a.start_angle + t * a.sweep);
            v.push(Vertex::line(q.x, q.y));
        }
        pieces.push(n + 2);
    }
    Ok((Outline::new(v), pieces))
}

/// For each edge of the outline, how many straight edges it becomes in [`outline`], each
/// arc at its own sagitta.
pub(crate) fn pieces_per_edge(
    o: &Outline,
    sagitta: &dyn Fn(usize, &Arc) -> f64,
) -> Result<Vec<usize>, GeomError> {
    o.edges()
        .enumerate()
        .map(|(i, e)| match e.arc() {
            Some(a) => chords(&a, sagitta(i, &a)),
            None => Ok(1),
        })
        .collect()
}

/// The shape with every arc replaced by chords. Points are placed on the arc at equal
/// angles, so no point of a chord lies further than `sagitta` metres from the true arc.
/// A straight-edged shape comes back unchanged.
///
/// # Errors
///
/// `NotFinite` when `sagitta` is not finite. `Unsupported` when it is below the length
/// tolerance, 1e-6 m (closer points are the same point, so a finer sagitta cannot be kept),
/// or so small that an arc would need more than a million chords.
pub fn flatten(shape: &Shape, sagitta: f64) -> Result<Shape, GeomError> {
    check_sagitta(sagitta)?;
    if !shape.has_arcs() {
        return Ok(shape.clone());
    }
    let mut regions = Vec::with_capacity(shape.regions().len());
    for r in shape.regions() {
        let outer = outline(r.outer(), sagitta)?;
        let holes = r
            .holes()
            .iter()
            .map(|h| outline(h, sagitta))
            .collect::<Result<Vec<_>, _>>()?;
        regions.push(normalise::normalise(&Region::new(outer, holes)));
    }
    Ok(Shape::from_normalised(regions))
}
