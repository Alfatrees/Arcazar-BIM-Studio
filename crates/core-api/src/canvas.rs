//! The plan window's two small calls (B0.5 T17, T18): `measure` gives the lengths between
//! points clicked with the Measure tool; `angle` turns an angle typed in degrees into the
//! radians `object.transform` takes, and a stored rotation into degrees for showing. The
//! screen computes no length and converts no angle itself.

use geom2d::{Edge, Point2};
use model::{ErrorCode, ModelError};

use crate::shapes::{AngleAnswer, AngleRequest, MeasureAnswer, MeasureRequest};
use crate::{read, respond};

fn invalid(message: impl Into<String>) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message)
}

/// `measure`: [`crate::shapes::MeasureRequest`] → [`crate::shapes::MeasureAnswer`]: the
/// straight length from each point to the next, metres, and their total. Errors
/// `InvalidArgument` for fewer than two points or a number that is not finite.
#[must_use]
pub fn measure(request: &str) -> String {
    respond(read::<MeasureRequest>("measure", request).and_then(|r| {
        if r.points.len() < 2 {
            return Err(invalid(format!(
                "measure needs at least 2 points; {} were given",
                r.points.len()
            )));
        }
        if r.points.iter().flatten().any(|v| !v.is_finite()) {
            return Err(invalid("measure: every coordinate must be a finite number"));
        }
        let lengths: Vec<f64> = r
            .points
            .windows(2)
            .map(|w| {
                let a = Point2::new(w[0][0], w[0][1]);
                let b = Point2::new(w[1][0], w[1][1]);
                Edge::new(a, b, 0.0).length()
            })
            .collect();
        let total = lengths.iter().sum();
        Ok(MeasureAnswer { lengths, total })
    }))
}

/// `angle`: [`crate::shapes::AngleRequest`] → [`crate::shapes::AngleAnswer`]: the angle in
/// both degrees and radians. Errors `InvalidArgument` unless exactly one of the two is given
/// and it is finite.
#[must_use]
pub fn angle(request: &str) -> String {
    respond(
        read::<AngleRequest>("angle", request).and_then(|r| match (r.degrees, r.radians) {
            (Some(d), None) if d.is_finite() => Ok(AngleAnswer {
                degrees: d,
                radians: d.to_radians(),
            }),
            (None, Some(a)) if a.is_finite() => Ok(AngleAnswer {
                degrees: a.to_degrees(),
                radians: a,
            }),
            (Some(_), Some(_)) => Err(invalid("angle: give degrees or radians, not both")),
            (None, None) => Err(invalid("angle: give degrees or radians")),
            _ => Err(invalid("angle: the angle must be a finite number")),
        }),
    )
}
