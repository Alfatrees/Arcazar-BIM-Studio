//! The project's drawing scale (B0.24 R26): text and symbols on the drawing are so many
//! millimetres high on a sheet at this scale, so they have a height in metres on the site.

use crate::Model;

/// The scales proposed, the largest drawing first.
const SCALES: [u32; 6] = [100, 200, 500, 1000, 2000, 5000];
/// The longest side a plot may take on paper, mm: the drawing area of an A1 sheet.
const PAPER_MM: f64 = 800.0;

impl Model {
    /// The scale to draw at, 100 for 1:100, and whether it is only proposed. It is proposed
    /// from the longer side of the plot's box; without a plot it is 1:100.
    #[must_use]
    pub fn drawing_scale(&self) -> (u32, bool) {
        if let Some(s) = self.project.drawing_scale {
            return (s, false);
        }
        let outline = self.site.plot.as_ref().map_or(&[][..], |p| &p.outline);
        let long = [0, 1]
            .map(|k| {
                let (lo, hi) = outline
                    .iter()
                    .fold((f64::INFINITY, f64::NEG_INFINITY), |(lo, hi), v| {
                        (lo.min(v[k]), hi.max(v[k]))
                    });
                hi - lo
            })
            .into_iter()
            .fold(0.0, f64::max);
        let fits = |s: &u32| long * 1000.0 / f64::from(*s) <= PAPER_MM;
        let least = SCALES[SCALES.len() - 1];
        (SCALES.into_iter().find(fits).unwrap_or(least), true)
    }
}
