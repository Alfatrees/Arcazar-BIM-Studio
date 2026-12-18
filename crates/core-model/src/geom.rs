//! The model's geometry, built from parameters through `geom2d`. Nothing is edited in
//! place: every shape is rebuilt from its record.

use geom2d::math::{PI, cos, sin, sqrt};
use geom2d::{Outline, Region, Shape, Vertex};

use crate::error::{ErrorCode, ModelError};
use crate::object::{Body, BoxShape, Footprint, SketchShape, VertexArr};

/// The largest distance of any coordinate from the origin, metres: 100 km. A site is far
/// smaller; the limit keeps every union and clip inside the integer grid of `geom2d`.
pub const COORDINATE_LIMIT: f64 = 1e5;

/// Checks a number is finite and within the coordinate limit.
fn coordinate(v: f64, what: &str) -> Result<(), ModelError> {
    if !v.is_finite() || v.abs() > COORDINATE_LIMIT {
        return Err(ModelError::new(
            ErrorCode::InvalidArgument,
            format!("{what} {v} is not a finite number within {COORDINATE_LIMIT} m of the origin"),
        ));
    }
    Ok(())
}

/// The outline of a box: its four corners, counter-clockwise.
fn box_vertices(b: &BoxShape) -> Vec<Vertex> {
    let (c, s) = (cos(b.rotation), sin(b.rotation));
    let (hw, hd) = (b.width / 2.0, b.depth / 2.0);
    [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
        .iter()
        .map(|&(dx, dy)| Vertex::line(b.centre[0] + dx * c - dy * s, b.centre[1] + dx * s + dy * c))
        .collect()
}

/// The four corners of a box as an outline, `[x, y, 0]`, counter-clockwise.
#[must_use]
pub fn box_outline(b: &BoxShape) -> Vec<VertexArr> {
    box_vertices(b).iter().map(|v| [v.x, v.y, 0.0]).collect()
}

/// Checks a box's numbers: centre within the limit, width and depth above 0, rotation finite.
pub fn check_box(b: &BoxShape) -> Result<(), ModelError> {
    coordinate(b.centre[0], "centre x")?;
    coordinate(b.centre[1], "centre y")?;
    for (v, what) in [(b.width, "width"), (b.depth, "depth")] {
        if !(v.is_finite() && v > 0.0 && v <= COORDINATE_LIMIT) {
            return Err(ModelError::new(
                ErrorCode::InvalidArgument,
                format!("{what} {v} must be above 0 m and at most {COORDINATE_LIMIT} m"),
            ));
        }
    }
    if !b.rotation.is_finite() || b.rotation.abs() > 1e3 {
        return Err(ModelError::new(
            ErrorCode::InvalidArgument,
            format!(
                "rotation {} must be a finite number of radians, at most 1000",
                b.rotation
            ),
        ));
    }
    Ok(())
}

/// The shape of a box.
///
/// # Errors
///
/// As [`check_box`], or `InvalidGeometry` if the corners do not make a valid outline.
pub fn box_shape(b: &BoxShape) -> Result<Shape, ModelError> {
    check_box(b)?;
    region_shape(box_vertices(b))
}

/// The shape of an outline given as `[x, y, bulge]` vertices.
///
/// # Errors
///
/// `InvalidArgument` for a number that is not finite or beyond the coordinate limit;
/// `InvalidGeometry` when the outline is not a valid loop (B0.2 rules).
pub fn outline_shape(outline: &[VertexArr]) -> Result<Shape, ModelError> {
    for (i, v) in outline.iter().enumerate() {
        coordinate(v[0], &format!("vertex {i} x"))?;
        coordinate(v[1], &format!("vertex {i} y"))?;
        if !v[2].is_finite() || v[2].abs() > 1.0 {
            return Err(ModelError::new(
                ErrorCode::InvalidArgument,
                format!("vertex {i} bulge {} must be between -1 and 1", v[2]),
            ));
        }
    }
    region_shape(
        outline
            .iter()
            .map(|v| Vertex::new(v[0], v[1], v[2]))
            .collect(),
    )
}

fn region_shape(vertices: Vec<Vertex>) -> Result<Shape, ModelError> {
    Shape::from_region(Region::new(Outline::new(vertices), vec![])).map_err(|e| {
        ModelError::new(
            ErrorCode::InvalidGeometry,
            format!("outline: {}", e.message),
        )
    })
}

/// The shape of an object, for blocks, sketch boxes and free shapes, and spaces with an
/// outline. `None` for other kinds and for bubbles, which have no outline.
///
/// # Errors
///
/// As [`box_shape`] and [`outline_shape`].
pub fn object_shape(body: &Body) -> Option<Result<Shape, ModelError>> {
    match body {
        Body::Block {
            footprint: Footprint::Box(b),
            ..
        }
        | Body::Sketch {
            shape: SketchShape::Box { shape: b, .. },
            ..
        } => Some(box_shape(b)),
        Body::Block {
            footprint: Footprint::Free { outline },
            ..
        }
        | Body::Sketch {
            shape: SketchShape::Free { outline, .. },
            ..
        }
        | Body::Space {
            outline: Some(outline),
            ..
        } => Some(outline_shape(outline)),
        _ => None,
    }
}

/// The radius of a circle of `area` m²: √(area / π).
#[must_use]
pub fn bubble_radius(area: f64) -> f64 {
    sqrt(area / PI)
}

/// An outline turned by `angle` radians about `(cx, cy)`. Bulges do not change.
#[must_use]
pub fn rotate_outline(outline: &[VertexArr], angle: f64, cx: f64, cy: f64) -> Vec<VertexArr> {
    let (c, s) = (cos(angle), sin(angle));
    outline
        .iter()
        .map(|v| {
            let (dx, dy) = (v[0] - cx, v[1] - cy);
            [cx + dx * c - dy * s, cy + dx * s + dy * c, v[2]]
        })
        .collect()
}
