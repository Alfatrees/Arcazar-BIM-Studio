//! Plot traverses (B0.5): an outline from a start point and a list of legs, typed as sides
//! and interior angles or as bearings and distances; the misclosure; and the two ways of
//! closing (specification section 5, "Plot entry").
//!
//! Angles are in radians. A bearing is measured clockwise from north (the y axis): 0 is
//! north, π/2 east. Sides and angles describe the outline counter-clockwise: the interior
//! angle at the end of each side is on the left, so each corner turns left by π minus the
//! interior angle.

use crate::error::{ErrorCode, GeomError};
use crate::math;
use crate::tolerance::LENGTH;
use crate::types::{Outline, Point2, Vertex};

/// How a traverse that does not return to its start is made into an outline.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Closing {
    /// No correction: the last leg is taken to end at the start point. The misclosure is
    /// still reported; use when it is negligible.
    None,
    /// A straight edge is added from where the last leg ends back to the start point.
    StraightEdge,
    /// The compass (Bowditch) rule: each point moves against the misclosure in proportion
    /// to the length travelled to reach it, so the last leg ends at the start point.
    Compass,
}

/// How far a traverse ends from its start: the vector from the start point to where the
/// last leg ends, in metres, and its length.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Misclosure {
    /// East component, metres.
    pub dx: f64,
    /// North component, metres.
    pub dy: f64,
    /// Length, metres.
    pub length: f64,
}

/// An open traverse: the start point and the point reached after each leg.
#[derive(Debug, Clone, PartialEq)]
pub struct Traverse {
    points: Vec<Point2>,
    angular_misclosure: Option<f64>,
}

fn finite(values: &[f64], what: &str) -> Result<(), GeomError> {
    match values.iter().position(|v| !v.is_finite()) {
        Some(i) => Err(GeomError::new(
            ErrorCode::NotFinite,
            format!("{what} {} is not a finite number", i + 1),
        )),
        None => Ok(()),
    }
}

fn lengths_ok(lengths: &[f64]) -> Result<(), GeomError> {
    finite(lengths, "side")?;
    match lengths.iter().position(|&d| d < LENGTH) {
        Some(i) => Err(GeomError::new(
            ErrorCode::ZeroLengthEdge,
            format!(
                "side {} is {} m; each side must be at least {LENGTH} m long",
                i + 1,
                lengths[i]
            ),
        )),
        None => Ok(()),
    }
}

fn counts_ok(a: usize, b: usize, what: &str) -> Result<(), GeomError> {
    if a < 3 {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            format!("a plot needs at least 3 sides; {a} were given"),
        ));
    }
    if a != b {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            format!("{a} sides were given but {b} {what}; give one for each side"),
        ));
    }
    Ok(())
}

/// The points reached walking each leg from `start`: bearing and distance.
fn walk(start: Point2, legs: impl Iterator<Item = (f64, f64)>) -> Vec<Point2> {
    let mut points = vec![start];
    let mut p = start;
    for (bearing, distance) in legs {
        p = Point2::new(
            p.x + distance * math::sin(bearing),
            p.y + distance * math::cos(bearing),
        );
        points.push(p);
    }
    points
}

impl Traverse {
    /// A traverse through these points: the start, then the end of each leg. At least four
    /// points (three legs).
    ///
    /// # Errors
    ///
    /// `TooFewVertices` for fewer than four points, `NotFinite` for a coordinate that is not
    /// finite, `ZeroLengthEdge` for a leg shorter than the length tolerance.
    pub fn from_points(points: Vec<Point2>) -> Result<Self, GeomError> {
        if points.len() < 4 {
            return Err(GeomError::new(
                ErrorCode::TooFewVertices,
                format!(
                    "a traverse needs its start and at least 3 more points; {} were given",
                    points.len()
                ),
            ));
        }
        let coords: Vec<f64> = points.iter().flat_map(|p| [p.x, p.y]).collect();
        finite(&coords, "coordinate")?;
        let legs: Vec<f64> = points.windows(2).map(|w| math::dist(w[0], w[1])).collect();
        lengths_ok(&legs)?;
        Ok(Self {
            points,
            angular_misclosure: None,
        })
    }

    /// The start point, then the end of each leg.
    #[must_use]
    pub fn points(&self) -> &[Point2] {
        &self.points
    }

    /// From the start point to where the last leg ends.
    #[must_use]
    pub fn misclosure(&self) -> Misclosure {
        let (first, last) = (self.points[0], self.points[self.points.len() - 1]);
        let d = math::sub(last, first);
        Misclosure {
            dx: d.x,
            dy: d.y,
            length: math::norm(d),
        }
    }

    /// For a traverse typed as sides and interior angles: the sum of the interior angles
    /// less (n − 2)π, in radians. `None` for other traverses.
    #[must_use]
    pub fn angular_misclosure(&self) -> Option<f64> {
        self.angular_misclosure
    }

    /// The outline, closed as chosen. Counter-clockwise when the legs were. With
    /// [`Closing::StraightEdge`] it has one vertex more than there are legs, unless the
    /// misclosure is within the length tolerance.
    #[must_use]
    pub fn close(&self, closing: Closing) -> Outline {
        let legs = self.points.len() - 1;
        let m = self.misclosure();
        let corners: Vec<Point2> = match closing {
            Closing::None => self.points[..legs].to_vec(),
            Closing::StraightEdge if m.length <= LENGTH => self.points[..legs].to_vec(),
            Closing::StraightEdge => self.points.clone(),
            Closing::Compass => {
                let total: f64 = self.points.windows(2).map(|w| math::dist(w[0], w[1])).sum();
                let mut run = 0.0;
                let mut out = Vec::with_capacity(legs);
                for i in 0..legs {
                    if i > 0 {
                        run += math::dist(self.points[i - 1], self.points[i]);
                    }
                    let k = run / total;
                    let p = self.points[i];
                    out.push(Point2::new(p.x - m.dx * k, p.y - m.dy * k));
                }
                out
            }
        };
        Outline::new(corners.iter().map(|p| Vertex::line(p.x, p.y)).collect())
    }
}

/// A traverse from a start point, the bearing of the first side, each side's length and the
/// interior angle at the end of each side. The last angle lies at the start point: it places
/// no point and gives the angular misclosure.
///
/// # Errors
///
/// `NotFinite` for a number that is not finite; `Unsupported` when there are fewer than
/// three sides, when the counts differ, or for an angle outside (0, 2π);
/// `ZeroLengthEdge` for a side shorter than the length tolerance.
pub fn from_sides_and_angles(
    start: Point2,
    first_bearing: f64,
    sides: &[f64],
    interior_angles: &[f64],
) -> Result<Traverse, GeomError> {
    counts_ok(sides.len(), interior_angles.len(), "interior angles")?;
    finite(&[start.x, start.y, first_bearing], "start value")?;
    finite(interior_angles, "interior angle")?;
    lengths_ok(sides)?;
    if let Some(i) = interior_angles
        .iter()
        .position(|&a| a <= 0.0 || a >= math::TAU)
    {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            format!(
                "interior angle {} must lie between 0 and 360 degrees, not at either",
                i + 1
            ),
        ));
    }
    let mut bearing = first_bearing;
    let mut legs = Vec::with_capacity(sides.len());
    for (&d, &a) in sides.iter().zip(interior_angles) {
        legs.push((bearing, d));
        bearing -= math::PI - a;
    }
    let n = sides.len() as f64;
    Ok(Traverse {
        points: walk(start, legs.into_iter()),
        angular_misclosure: Some(interior_angles.iter().sum::<f64>() - (n - 2.0) * math::PI),
    })
}

/// A traverse from a start point and, for each side, its bearing clockwise from north and
/// its length.
///
/// # Errors
///
/// `NotFinite` for a number that is not finite; `Unsupported` when there are fewer than
/// three sides or the counts differ; `ZeroLengthEdge` for a side shorter than the length
/// tolerance.
pub fn from_bearings(
    start: Point2,
    bearings: &[f64],
    distances: &[f64],
) -> Result<Traverse, GeomError> {
    counts_ok(distances.len(), bearings.len(), "bearings")?;
    finite(&[start.x, start.y], "start coordinate")?;
    finite(bearings, "bearing")?;
    lengths_ok(distances)?;
    Ok(Traverse {
        points: walk(
            start,
            bearings.iter().copied().zip(distances.iter().copied()),
        ),
        angular_misclosure: None,
    })
}
