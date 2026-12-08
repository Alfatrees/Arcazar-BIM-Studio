//! The only module that uses earcut: triangles of one region.

use earcut::Earcut;

/// Triangles of one region given as its outer loop followed by its holes, all in one list
/// of points, with the index where each hole starts. Indices are into that list.
pub(crate) fn triangles(points: &[[f64; 2]], hole_starts: &[u32]) -> Vec<u32> {
    let mut out = Vec::new();
    // earcut panics on hole indices beyond the points or out of order: ours are built in
    // order from the same list, so neither can happen.
    Earcut::new().earcut(points.iter().copied(), hole_starts, &mut out);
    out
}
