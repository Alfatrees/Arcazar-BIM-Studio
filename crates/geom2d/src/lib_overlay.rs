//! The only module that uses i_overlay: union, difference and intersection of straight-edged
//! loops, on i_overlay's 64-bit integer engine at the fixed grid of
//! [`crate::tolerance::GRID_SCALE`] units per metre.

use i_overlay::core::fill_rule::FillRule;
use i_overlay::core::overlay_rule::OverlayRule;
use i_overlay::float::scale::FixedScaleFloatOverlay;

use crate::error::{ErrorCode, GeomError};
use crate::tolerance::GRID_SCALE;

/// A closed loop of points, the last joining the first.
pub(crate) type Ring = Vec<[f64; 2]>;

/// Which area the overlay keeps.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Op {
    /// The subject alone, with its own overlaps resolved by the fill rule.
    Subject,
    /// Area in the subject or the clip.
    Union,
    /// Area in both.
    Intersection,
    /// Area in the subject and not in the clip.
    Difference,
}

/// How loops count as filled.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Fill {
    /// Where the winding number is not zero.
    NonZero,
    /// Where the winding number is positive: counter-clockwise loops fill, clockwise ones cut.
    Positive,
}

/// The result as shapes: each is its outer loop, then its holes.
pub(crate) fn overlay(
    subject: &[Ring],
    clip: &[Ring],
    op: Op,
    fill: Fill,
) -> Result<Vec<Vec<Ring>>, GeomError> {
    if subject.is_empty() && clip.is_empty() {
        return Ok(Vec::new());
    }
    let rule = match op {
        Op::Subject => OverlayRule::Subject,
        Op::Union => OverlayRule::Union,
        Op::Intersection => OverlayRule::Intersect,
        Op::Difference => OverlayRule::Difference,
    };
    let fill = match fill {
        Fill::NonZero => FillRule::NonZero,
        Fill::Positive => FillRule::Positive,
    };
    let subject: Vec<Ring> = subject.to_vec();
    let clip: Vec<Ring> = clip.to_vec();
    subject
        .overlay_with_fixed_scale_as::<i64>(&clip, rule, fill, GRID_SCALE)
        .map_err(|e| {
            GeomError::new(
                ErrorCode::Unsupported,
                format!("the shapes do not fit the integer grid of union and difference: {e:?}"),
            )
        })
}
