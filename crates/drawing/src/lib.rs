//! Report drawings as line data on paper (B0.8 module B, `core.drawings`): the plot plan and
//! the axonometric massing, in millimetres, for the report's PDF. Starts small; grows in B2.
//! Line data format 1.

use serde::{Deserialize, Serialize};

/// The line data's format version.
pub const FORMAT: u32 = 1;

/// The scales a drawing is drawn at, largest first; the first at which it fits is used.
pub const SCALES: [u32; 5] = [100, 200, 500, 1000, 2000];

/// What is drawn: the plot, the envelope and the blocks, metres, outlines `[x, y, bulge]`
/// counter-clockwise.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[cfg_attr(feature = "schema", schemars(rename = "DrawingScene"))]
#[serde(deny_unknown_fields)]
pub struct Scene {
    /// The plot's outline.
    pub plot: Vec<[f64; 3]>,
    /// The buildable envelope's outlines, if a rule sheet gives one.
    #[serde(default)]
    pub envelope: Vec<Vec<[f64; 3]>>,
    /// The blocks.
    #[serde(default)]
    pub blocks: Vec<BlockShape>,
}

/// A block as drawn: its footprint, the level of its base and its height, metres.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BlockShape {
    /// The block's identity, named in an error.
    pub id: String,
    /// The footprint's outline.
    pub footprint: Vec<[f64; 3]>,
    /// The base's level above the ground, m.
    pub base: f64,
    /// The height above the base, m.
    pub height: f64,
}

/// What a line or face shows.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[cfg_attr(feature = "schema", schemars(rename = "DrawingLayer"))]
#[serde(rename_all = "snake_case")]
pub enum Layer {
    /// The plot boundary.
    Plot,
    /// The buildable envelope.
    Envelope,
    /// A block.
    Block,
}

/// A straight line on paper, mm, origin at the frame's lower left.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Line {
    /// Start, mm.
    pub from: [f64; 2],
    /// End, mm.
    pub to: [f64; 2],
    /// What it shows.
    pub layer: Layer,
}

/// A closed polygon on paper, mm, filled white and outlined; faces are listed back to front,
/// so a later face covers what lies behind it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Face {
    /// Corners, mm.
    pub points: Vec<[f64; 2]>,
    /// What it shows.
    pub layer: Layer,
}

/// A place for a figure's printed text: the label names a report-data figure, never a number.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Label {
    /// Where, mm.
    pub at: [f64; 2],
    /// The report-data figure whose text is printed there.
    pub figure: String,
}

/// A drawing on paper.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Drawing {
    /// The line data's format, [`FORMAT`].
    pub format: u32,
    /// The scale's denominator: 500 for 1:500.
    pub scale: u32,
    /// Lines, drawn first.
    pub lines: Vec<Line>,
    /// Faces, back to front, drawn after the lines.
    pub faces: Vec<Face>,
    /// Places for figures.
    pub labels: Vec<Label>,
    /// Blocks left out because they could not be drawn, by identity.
    pub skipped: Vec<String>,
}

/// A refusal: the module's code and a message a person can act on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DrawingError {
    /// `core.drawings.no_plot`, `core.drawings.bad_block` or `core.drawings.too_large`.
    pub code: &'static str,
    /// What went wrong, naming the plot or the block.
    pub message: String,
}

/// A curve on paper is within this of the true arc, m: 5 mm of ground, 0.05 mm at 1:100.
const SAGITTA: f64 = 0.005;

fn no_plot() -> DrawingError {
    DrawingError {
        code: "core.drawings.no_plot",
        message: "There is no plot to draw.".into(),
    }
}

/// Twice the signed area of a straight-sided outline, m²: positive counter-clockwise.
fn twice_area(pts: &[[f64; 2]]) -> f64 {
    let n = pts.len();
    (0..n)
        .map(|i| {
            let (p, q) = (pts[i], pts[(i + 1) % n]);
            p[0] * q[1] - q[0] * p[1]
        })
        .sum()
}

fn bad_block(id: &str) -> DrawingError {
    DrawingError {
        code: "core.drawings.bad_block",
        message: format!("Block {id} has no footprint or height to draw."),
    }
}

/// An outline as straight-sided points, arcs cut into chords; `None` when it is not a drawable
/// outline (under three corners, or a value that is not a number).
fn points(outline: &[[f64; 3]]) -> Option<Vec<[f64; 2]>> {
    if outline.len() < 3 || outline.iter().flatten().any(|v| !v.is_finite()) {
        return None;
    }
    if outline.iter().all(|v| v[2] == 0.0) {
        return Some(outline.iter().map(|v| [v[0], v[1]]).collect());
    }
    let vertices = outline
        .iter()
        .map(|v| geom2d::Vertex::new(v[0], v[1], v[2]))
        .collect();
    let region = geom2d::Region::new(geom2d::Outline::new(vertices), vec![]);
    let shape = geom2d::Shape::from_region(region).ok()?;
    let flat = geom2d::flatten(&shape, SAGITTA).ok()?;
    let outer = flat.regions().first()?.outer();
    Some(outer.vertices().iter().map(|v| [v.x, v.y]).collect())
}

/// The largest of [`SCALES`] at which `size` metres fits `frame` mm.
fn scale_for(size: [f64; 2], frame: [f64; 2]) -> Result<u32, DrawingError> {
    SCALES
        .iter()
        .copied()
        .find(|&s| {
            let k = 1000.0 / f64::from(s);
            size[0] * k <= frame[0] && size[1] * k <= frame[1]
        })
        .ok_or_else(|| DrawingError {
            code: "core.drawings.too_large",
            message: "The plot does not fit the frame at 1:2000.".into(),
        })
}

/// Paper placement: metres to mm at a scale, centred in the frame.
struct Paper {
    k: f64,
    offset: [f64; 2],
}

impl Paper {
    fn fit(all: &[[f64; 2]], frame: [f64; 2]) -> Result<(Self, u32), DrawingError> {
        let (mut lo, mut hi) = ([f64::INFINITY; 2], [f64::NEG_INFINITY; 2]);
        for p in all {
            for i in 0..2 {
                lo[i] = lo[i].min(p[i]);
                hi[i] = hi[i].max(p[i]);
            }
        }
        let scale = scale_for([hi[0] - lo[0], hi[1] - lo[1]], frame)?;
        let k = 1000.0 / f64::from(scale);
        let offset = [
            (frame[0] - (hi[0] - lo[0]) * k) / 2.0 - lo[0] * k,
            (frame[1] - (hi[1] - lo[1]) * k) / 2.0 - lo[1] * k,
        ];
        Ok((Self { k, offset }, scale))
    }

    fn at(&self, p: [f64; 2]) -> [f64; 2] {
        [
            self.offset[0] + p[0] * self.k,
            self.offset[1] + p[1] * self.k,
        ]
    }
}

fn ring(lines: &mut Vec<Line>, pts: &[[f64; 2]], layer: Layer) {
    for (i, a) in pts.iter().enumerate() {
        let b = pts[(i + 1) % pts.len()];
        lines.push(Line {
            from: *a,
            to: b,
            layer,
        });
    }
}

/// The plot plan, with the envelope and the blocks, in `frame_mm`: the largest of
/// [`SCALES`] at which it fits, centred. A block whose footprint cannot be drawn is left out
/// and named in `skipped`; its height is not needed here.
///
/// # Errors
///
/// `core.drawings.no_plot` when there is no drawable plot; `core.drawings.too_large` when it
/// does not fit the frame at 1:2000.
pub fn plan(scene: &Scene, frame_mm: [f64; 2]) -> Result<Drawing, DrawingError> {
    let plot = points(&scene.plot).ok_or_else(no_plot)?;
    let envelope: Vec<Vec<[f64; 2]>> = scene.envelope.iter().filter_map(|o| points(o)).collect();
    let mut skipped = Vec::new();
    let mut blocks = Vec::new();
    for b in &scene.blocks {
        match points(&b.footprint) {
            Some(p) => blocks.push(p),
            None => skipped.push(b.id.clone()),
        }
    }
    let all: Vec<[f64; 2]> = plot
        .iter()
        .chain(envelope.iter().flatten())
        .chain(blocks.iter().flatten())
        .copied()
        .collect();
    let (paper, scale) = Paper::fit(&all, frame_mm)?;
    let on = |pts: &[[f64; 2]]| pts.iter().map(|p| paper.at(*p)).collect::<Vec<_>>();
    let mut lines = Vec::new();
    ring(&mut lines, &on(&plot), Layer::Plot);
    for e in &envelope {
        ring(&mut lines, &on(e), Layer::Envelope);
    }
    for b in &blocks {
        ring(&mut lines, &on(b), Layer::Block);
    }
    // Each side's length at its middle, set 4 mm outside the plot; the envelope's area at the
    // mean of its corners.
    let mut labels = Vec::new();
    let n = scene.plot.len();
    // Outside is to the right of a counter-clockwise side, to the left of a clockwise one.
    let out = if twice_area(&plot) < 0.0 { -4.0 } else { 4.0 };
    for (i, v) in scene.plot.iter().enumerate() {
        let w = scene.plot[(i + 1) % n];
        let (a, b) = (paper.at([v[0], v[1]]), paper.at([w[0], w[1]]));
        let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
        let len = dx.hypot(dy).max(f64::MIN_POSITIVE);
        let at = [
            ((a[0] + b[0]) / 2.0 + out * dy / len).clamp(0.0, frame_mm[0]),
            ((a[1] + b[1]) / 2.0 - out * dx / len).clamp(0.0, frame_mm[1]),
        ];
        labels.push(Label {
            at,
            figure: format!("plot.edge.{}.length", i + 1),
        });
    }
    if let Some(e) = envelope.first() {
        #[allow(clippy::cast_precision_loss)]
        let count = e.len() as f64;
        let mean = [
            e.iter().map(|p| p[0]).sum::<f64>() / count,
            e.iter().map(|p| p[1]).sum::<f64>() / count,
        ];
        labels.push(Label {
            at: paper.at(mean),
            figure: "envelope.area".into(),
        });
    }
    Ok(Drawing {
        format: FORMAT,
        scale,
        lines,
        faces: Vec::new(),
        labels,
        skipped,
    })
}

/// A drawable block: footprint counter-clockwise, base and top levels.
struct Solid {
    footprint: Vec<[f64; 2]>,
    base: f64,
    top: f64,
}

/// The convex hull of points, counter-clockwise (monotone chain).
fn hull(pts: &[[f64; 2]]) -> Vec<[f64; 2]> {
    let mut p = pts.to_vec();
    p.sort_by(|a, b| a[0].total_cmp(&b[0]).then(a[1].total_cmp(&b[1])));
    let turn = |o: [f64; 2], a: [f64; 2], b: [f64; 2]| {
        (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    };
    let mut h: Vec<[f64; 2]> = Vec::with_capacity(p.len() * 2);
    for pass in 0..2 {
        let start = h.len();
        for &q in &p {
            while h.len() >= start + 2 && turn(h[h.len() - 2], h[h.len() - 1], q) <= 0.0 {
                h.pop();
            }
            h.push(q);
        }
        h.pop();
        if pass == 0 {
            p.reverse();
        }
    }
    h
}

/// Whether `a` must be drawn before `b` (`Some(true)`), after it (`Some(false)`), or either
/// way (`None`). Seen along (1, 1, −1) in plan, a block is hidden only by one nearer to the
/// south-west. Footprints apart in plan: a line separates their hulls, and the block on its
/// north-east side is farther. Footprints that overlap in plan: the block with the lower base
/// is below and drawn first (second review of module B).
fn before(a: &Solid, b: &Solid, ha: &[[f64; 2]], hb: &[[f64; 2]]) -> Option<bool> {
    let eps = geom2d::tolerance::LENGTH;
    for h in [ha, hb] {
        for i in 0..h.len() {
            let (p, q) = (h[i], h[(i + 1) % h.len()]);
            let n = [q[1] - p[1], p[0] - q[0]];
            let len = n[0].hypot(n[1]);
            if len <= eps {
                continue;
            }
            let n = [n[0] / len, n[1] / len];
            let span = |pts: &[[f64; 2]]| {
                pts.iter()
                    .map(|v| v[0] * n[0] + v[1] * n[1])
                    .fold((f64::INFINITY, f64::NEG_INFINITY), |(lo, hi), x| {
                        (lo.min(x), hi.max(x))
                    })
            };
            let (alo, ahi) = (span(ha).0, span(ha).1);
            let (blo, bhi) = (span(hb).0, span(hb).1);
            // Which way the line's normal looks along the view: towards the north-east is
            // farther. A normal across the view means the two do not overlap on paper.
            let ahead = n[0] + n[1];
            if ahead.abs() <= eps {
                if ahi < blo - eps || bhi < alo - eps {
                    return None;
                }
                continue;
            }
            if ahi < blo - eps {
                // `b` lies on the normal's side of `a`: farther when the normal looks ahead,
                // and then drawn first.
                return Some(ahead < 0.0);
            }
            if bhi < alo - eps {
                return Some(ahead > 0.0);
            }
        }
    }
    if (a.base - b.base).abs() > eps {
        return Some(a.base < b.base);
    }
    None
}

/// The blocks in drawing order, farthest first, from [`before`] taken pair by pair. Where it
/// leaves blocks unordered, or the pairs form a loop (footprints that interlock in plan),
/// the block whose farthest corner less its base is greater goes first.
fn back_to_front(solids: Vec<Solid>) -> Vec<Solid> {
    let far = |s: &Solid| {
        s.footprint
            .iter()
            .map(|p| p[0] + p[1])
            .fold(f64::NEG_INFINITY, f64::max)
            - s.base
    };
    let hulls: Vec<Vec<[f64; 2]>> = solids.iter().map(|s| hull(&s.footprint)).collect();
    let n = solids.len();
    // must[i][j]: i is drawn before j.
    let mut must = vec![vec![false; n]; n];
    for i in 0..n {
        for j in (i + 1)..n {
            match before(&solids[i], &solids[j], &hulls[i], &hulls[j]) {
                Some(true) => must[i][j] = true,
                Some(false) => must[j][i] = true,
                None => {}
            }
        }
    }
    let mut done = vec![false; n];
    let mut order = Vec::with_capacity(n);
    while order.len() < n {
        let free: Vec<usize> = (0..n)
            .filter(|&j| !done[j] && !(0..n).any(|i| !done[i] && must[i][j]))
            .collect();
        let pool: Vec<usize> = if free.is_empty() {
            (0..n).filter(|&j| !done[j]).collect()
        } else {
            free
        };
        let pick = pool
            .into_iter()
            .max_by(|&x, &y| far(&solids[x]).total_cmp(&far(&solids[y])).then(y.cmp(&x)))
            .unwrap_or(0);
        done[pick] = true;
        order.push(pick);
    }
    let mut slots: Vec<Option<Solid>> = solids.into_iter().map(Some).collect();
    order.into_iter().filter_map(|i| slots[i].take()).collect()
}

/// The axonometric massing from the south-west, in `frame_mm`: a point (x, y, z) is drawn at
/// ((x − y)·cos 30°, (x + y)·sin 30° + z), at the largest of [`SCALES`] at which it fits.
/// The plot's outline is drawn as lines; each block as its faces seen from the south-west
/// (its top and the sides facing south or west), farthest block first and its top last, so
/// hidden edges are covered.
///
/// # Errors
///
/// `core.drawings.no_plot`; `core.drawings.bad_block` naming a block with no drawable
/// footprint or no height; `core.drawings.too_large`.
pub fn axonometric(scene: &Scene, frame_mm: [f64; 2]) -> Result<Drawing, DrawingError> {
    let plot = points(&scene.plot).ok_or_else(no_plot)?;
    let mut solids = Vec::new();
    for b in &scene.blocks {
        let mut footprint = points(&b.footprint).ok_or_else(|| bad_block(&b.id))?;
        let ok = b.base.is_finite() && b.height.is_finite() && b.height > 0.0;
        if !ok {
            return Err(bad_block(&b.id));
        }
        let twice = twice_area(&footprint);
        if twice.abs() <= 2.0 * geom2d::tolerance::AREA {
            return Err(bad_block(&b.id));
        }
        if twice < 0.0 {
            footprint.reverse();
        }
        solids.push(Solid {
            footprint,
            base: b.base,
            top: b.base + b.height,
        });
    }
    let half_root3 = libm::sqrt(3.0) / 2.0;
    let project = |p: [f64; 2], z: f64| [(p[0] - p[1]) * half_root3, (p[0] + p[1]) * 0.5 + z];
    let mut all: Vec<[f64; 2]> = plot.iter().map(|p| project(*p, 0.0)).collect();
    for s in &solids {
        for p in &s.footprint {
            all.push(project(*p, s.base));
            all.push(project(*p, s.top));
        }
    }
    let (paper, scale) = Paper::fit(&all, frame_mm)?;
    let at = |p: [f64; 2], z: f64| paper.at(project(p, z));
    let mut lines = Vec::new();
    ring(
        &mut lines,
        &plot.iter().map(|p| at(*p, 0.0)).collect::<Vec<_>>(),
        Layer::Plot,
    );
    let solids = back_to_front(solids);
    let depth = |pts: &[[f64; 2]]| {
        #[allow(clippy::cast_precision_loss)]
        let count = pts.len() as f64;
        pts.iter().map(|p| p[0] + p[1]).sum::<f64>() / count
    };
    let mut faces = Vec::new();
    for s in &solids {
        let n = s.footprint.len();
        let mut sides: Vec<(f64, Face)> = Vec::new();
        for i in 0..n {
            let (a, b) = (s.footprint[i], s.footprint[(i + 1) % n]);
            // Its outward side faces the viewer at the south-west when dx − dy > 0.
            if (b[0] - a[0]) - (b[1] - a[1]) <= geom2d::tolerance::LENGTH {
                continue;
            }
            sides.push((
                depth(&[a, b]),
                Face {
                    points: vec![at(a, s.base), at(b, s.base), at(b, s.top), at(a, s.top)],
                    layer: Layer::Block,
                },
            ));
        }
        sides.sort_by(|x, y| y.0.total_cmp(&x.0));
        faces.extend(sides.into_iter().map(|(_, f)| f));
        faces.push(Face {
            points: s.footprint.iter().map(|p| at(*p, s.top)).collect(),
            layer: Layer::Block,
        });
    }
    Ok(Drawing {
        format: FORMAT,
        scale,
        lines,
        faces,
        labels: Vec::new(),
        skipped: Vec::new(),
    })
}
