//! Triangulation.

use crate::error::{ErrorCode, GeomError};
use crate::flatten;
use crate::lib_earcut;
use crate::types::{Mesh2, Point2, Shape};

/// Triangles covering the shape, with arcs first flattened at `sagitta` metres. For a
/// straight-edged shape they cover it exactly: their areas add up to [`crate::area`] within
/// the area tolerance. Every triangle runs counter-clockwise, and holes are left empty.
///
/// # Errors
///
/// As [`crate::flatten`], and `Unsupported` for a shape of more than four thousand million
/// points.
pub fn triangulate(shape: &Shape, sagitta: f64) -> Result<Mesh2, GeomError> {
    let flat = flatten::flatten(shape, sagitta)?;
    let mut mesh = Mesh2::default();
    for region in flat.regions() {
        let mut points: Vec<[f64; 2]> = Vec::new();
        let mut hole_starts: Vec<u32> = Vec::new();
        for (k, o) in region.outlines().enumerate() {
            if k > 0 {
                hole_starts.push(index(points.len())?);
            }
            points.extend(o.vertices().iter().map(|v| [v.x, v.y]));
        }
        let base = index(mesh.positions.len())?;
        index(mesh.positions.len() + points.len())?;
        let tri = lib_earcut::triangles(&points, &hole_starts);
        for t in tri.as_chunks::<3>().0 {
            let [a, b, c] = t.map(|i| points[i as usize]);
            let twice = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
            if twice > 0.0 {
                mesh.triangles.push([base + t[0], base + t[1], base + t[2]]);
            } else if twice < 0.0 {
                mesh.triangles.push([base + t[0], base + t[2], base + t[1]]);
            }
        }
        mesh.positions
            .extend(points.iter().map(|p| Point2::new(p[0], p[1])));
    }
    Ok(mesh)
}

fn index(n: usize) -> Result<u32, GeomError> {
    u32::try_from(n).map_err(|_| {
        GeomError::new(
            ErrorCode::Unsupported,
            "the shape has too many points to triangulate",
        )
    })
}
