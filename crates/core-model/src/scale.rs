//! The project's drawing scale (B0.24 R26): text and symbols on the drawing are so many
//! millimetres high on a sheet at this scale, so they have a height in metres on the site.

use crate::Model;

/// The scales proposed, the largest drawing first.
const SCALES: [u32; 6] = [100, 200, 500, 1000, 2000, 5000];
/// The scales a person may choose, 10 for 1:10.
pub const RANGE: std::ops::RangeInclusive<u32> = 10..=50_000;
/// The longest side a plot may take on paper, mm: the depth of an A2 sheet within its margins.
/// On a screen that shows the whole plot, text of 2.5 mm is then high enough to be read.
const PAPER_MM: f64 = 400.0;

impl Model {
    /// The scale to draw at, 100 for 1:100, and whether it is only proposed. It is proposed
    /// from the longer side of the plot's box; without a plot it is 1:100.
    #[must_use]
    pub fn drawing_scale(&self) -> (u32, bool) {
        if let Some(s) = self.project.drawing_scale {
            return (s, false);
        }
        let outline = self.site.plot.as_ref().map_or(&[][..], |p| &p.outline);
        // Curved sides with their curves.
        let (mut lo, mut hi) = ([f64::INFINITY; 2], [f64::NEG_INFINITY; 2]);
        for (v, w) in outline.iter().zip(outline.iter().cycle().skip(1)) {
            let at = |p: &[f64; 3]| geom2d::Point2::new(p[0], p[1]);
            let b = geom2d::Edge::new(at(v), at(w), v[2]).bounds();
            lo = [lo[0].min(b.min.x), lo[1].min(b.min.y)];
            hi = [hi[0].max(b.max.x), hi[1].max(b.max.y)];
        }
        let long = (hi[0] - lo[0]).max(hi[1] - lo[1]).max(0.0);
        let fits = |s: &u32| long * 1000.0 / f64::from(*s) <= PAPER_MM;
        let least = SCALES[SCALES.len() - 1];
        (SCALES.into_iter().find(fits).unwrap_or(least), true)
    }
}
