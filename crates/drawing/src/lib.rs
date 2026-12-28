//! Report drawings as line data on paper (B0.8 module B, `core.drawings`): the plot plan and
//! the axonometric massing, in millimetres, for the report's PDF. Starts small; grows in B2.
//! Line data format 2 (B0.8 revision 2, D-159): every item named with its figure, no label
//! over another or over a line, a key for labels with no room, the plan's north point and
//! scale bar.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

mod annotate;
mod place;
mod seen;
mod sheet;

pub use annotate::{Annotated, AnnotatedItem, AnnotatedKey, AnnotatedLabel, Place, annotate};
pub use place::label_box;
pub use seen::{Mass, Seen, SeenArea, SeenLine, State, ViewFrom, cut_spans, reach, seen};
pub use sheet::{Lettered, SheetItem, SheetLabel, Type, letter};

/// The line data's format version.
pub const FORMAT: u32 = 2;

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
    /// The north point and the scale bar.
    Symbol,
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

/// How a label's text sits along its line from `at`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[cfg_attr(feature = "schema", schemars(rename = "DrawingAlign"))]
#[serde(rename_all = "snake_case")]
pub enum Align {
    /// The text starts at `at` and runs to the right.
    Start,
    /// The text is centred on `at`.
    Middle,
    /// The text ends at `at`.
    End,
}

/// The room a label's text is given on paper, mm: this wide, centred on its place, and this
/// high, from 1 mm below its baseline. Wide enough for "12,34,567.89 m²" in the report's small
/// type.
pub const LABEL_ROOM_MM: [f64; 2] = [22.0, 4.0];

/// A place for a figure's printed text: the label names a report-data figure, never a number.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Label {
    /// Where, mm: the start, middle or end of the text's baseline, as `align` says.
    pub at: [f64; 2],
    /// How the text sits along its baseline from `at`.
    pub align: Align,
    /// The report-data figure whose text is printed there: beneath the name when there is
    /// one.
    pub figure: String,
    /// The text that names the item, printed in capitals above the figure: `drawing.plot`,
    /// `drawing.envelope` (the template's words), or `block.<id>.name` (the report-data item).
    /// None for a side's length.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// When the label had no room: this number is printed at `at` in its place, and the key
    /// lists it with the name and figure.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub marker: Option<u32>,
}

/// A line of the key beneath a drawing: a label that had no room on the drawing.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct KeyEntry {
    /// The number printed at the item: 1, 2, 3 in order.
    pub marker: u32,
    /// The name's text, as [`Label::name`].
    pub name: Option<String>,
    /// The figure, as [`Label::figure`].
    pub figure: String,
}

/// The north point, in its own box of [`NORTH_BOX_MM`] from its lower left, set beside the
/// drawing by the report.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct North {
    /// The arrow: its shaft and its head, mm.
    pub lines: Vec<Line>,
    /// The arrow's tip, mm.
    pub tip: [f64; 2],
    /// Where the letter N is centred on its baseline, beyond the tip, mm.
    pub letter_at: [f64; 2],
}

/// The size of the north point's box, mm.
pub const NORTH_BOX_MM: [f64; 2] = [12.0, 16.0];

/// The scale bar, from its lower left, set beside the drawing by the report: a bar of a round
/// length with ticks at its ends, half and quarters.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ScaleBar {
    /// The bar and its ticks, mm.
    pub lines: Vec<Line>,
    /// The length it stands for, m.
    pub length_m: f64,
    /// Its length on paper, mm.
    pub width_mm: f64,
}

/// The longest a scale bar may be on paper, mm.
pub const SCALE_BAR_MAX_MM: f64 = 40.0;

/// How a drawing's labels are measured and its symbols set.
#[derive(Debug, Clone, PartialEq)]
pub struct Options {
    /// The height of a line of label text, mm.
    pub line_mm: f64,
    /// The width of each text, mm, by its name or figure key, measured in the report's font;
    /// a text not listed is taken as [`LABEL_ROOM_MM`]'s width.
    pub widths: BTreeMap<String, f64>,
    /// North on the site, radians counter-clockwise from the model's y axis.
    pub north_angle: f64,
    /// The round lengths a scale bar may stand for, m, shortest first.
    pub bar_lengths_m: Vec<f64>,
}

impl Default for Options {
    fn default() -> Self {
        Self {
            line_mm: LABEL_ROOM_MM[1],
            widths: BTreeMap::new(),
            north_angle: 0.0,
            bar_lengths_m: vec![1.0, 2.0, 5.0, 10.0, 20.0, 50.0, 100.0, 200.0],
        }
    }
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
    /// The labels that had no room, by their numbers.
    #[serde(default)]
    pub key: Vec<KeyEntry>,
    /// The plan's north point.
    #[serde(default)]
    pub north: Option<North>,
    /// The plan's scale bar.
    #[serde(default)]
    pub scale_bar: Option<ScaleBar>,
    /// Texts the core formats for the drawing itself, by key: `drawing.scale_bar.length`.
    /// Filled by the entry point, which knows the project's units.
    #[serde(default)]
    pub texts: BTreeMap<String, String>,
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
    flat_outline(&geom2d::Shape::from_region(region).ok()?)
}

/// The straight-sided outline of a shape, its curves flattened as a drawing's are, metres;
/// none when the shape is empty.
#[must_use]
pub fn flat_outline(shape: &geom2d::Shape) -> Option<Vec<[f64; 2]>> {
    let flat = geom2d::flatten(shape, SAGITTA).ok()?;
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

/// The plot plan, with the envelope and the blocks, in `frame_mm`, labelled as
/// [`Options::default`] measures: see [`plan_with`].
///
/// # Errors
///
/// As [`plan_with`].
pub fn plan(scene: &Scene, frame_mm: [f64; 2]) -> Result<Drawing, DrawingError> {
    plan_with(scene, frame_mm, &Options::default())
}

/// The plot plan, with the envelope and the blocks, in `frame_mm`: the largest of [`SCALES`]
/// at which it fits, centred. A block whose footprint cannot be drawn is left out and named in
/// `skipped`; its height is not needed here.
///
/// Labels, measured as `options` says, never over another label, an element or a line: each
/// side's length outside it (or just inside where the frame leaves no room), further out
/// when that place is taken; each element named just below it with its built-up area; the
/// envelope named inside it with its area, clear of every element; the plot named below it
/// with its area. A label with no place is a number at its item, listed in `key`. With the
/// north point (`options.north_angle`) and a scale bar of a round length.
///
/// # Errors
///
/// `core.drawings.no_plot` when there is no drawable plot; `core.drawings.too_large` when it
/// does not fit the frame at 1:2000.
pub fn plan_with(
    scene: &Scene,
    frame_mm: [f64; 2],
    options: &Options,
) -> Result<Drawing, DrawingError> {
    let plot = points(&scene.plot).ok_or_else(no_plot)?;
    let envelope: Vec<Vec<[f64; 2]>> = scene.envelope.iter().filter_map(|o| points(o)).collect();
    let mut skipped = Vec::new();
    let mut blocks = Vec::new();
    for b in &scene.blocks {
        match points(&b.footprint) {
            Some(p) => blocks.push((b.id.as_str(), p)),
            None => skipped.push(b.id.clone()),
        }
    }
    let all: Vec<[f64; 2]> = plot
        .iter()
        .chain(envelope.iter().flatten())
        .chain(blocks.iter().flat_map(|(_, p)| p))
        .copied()
        .collect();
    let (paper, scale) = Paper::fit(&all, frame_mm)?;
    let on = |pts: &[[f64; 2]]| pts.iter().map(|p| paper.at(*p)).collect::<Vec<_>>();
    let mut lines = Vec::new();
    ring(&mut lines, &on(&plot), Layer::Plot);
    for e in &envelope {
        ring(&mut lines, &on(e), Layer::Envelope);
    }
    let blocks_on: Vec<(&str, Vec<[f64; 2]>)> = blocks.iter().map(|(id, p)| (*id, on(p))).collect();
    for (_, b) in &blocks_on {
        ring(&mut lines, b, Layer::Block);
    }
    let mut place = place::Placer::new(options, frame_mm);
    for l in &lines {
        place.edge(l.from, l.to);
    }
    for (_, b) in &blocks_on {
        place.solid(b);
    }
    // Each side's length at its middle, outside the plot and reading away from it: a side
    // facing east or west has its text start or end there, others are centred (try-out of
    // 2026-12-21: a west side's length ran over the line). It sits SIDE_GAP out, or further
    // when a corner of its text's room would come nearer than CLEAR to the side's line (a
    // slanted side, review of the label fix), inside the frame; where that place is taken, a
    // millimetre further out at a time, then the same just inside (revision 2, R34).
    let n = scene.plot.len();
    // Outside is to the right of a counter-clockwise side, to the left of a clockwise one.
    let out = if twice_area(&plot) < 0.0 { -1.0 } else { 1.0 };
    // A side's text at the first clear place, at most `far` mm further out, and as many lines
    // along the side as `along` names; false when none is.
    let beside = |place: &mut place::Placer, i: usize, figure: &str, far: u32, along: &[f64]| {
        let (v, w) = (scene.plot[i], scene.plot[(i + 1) % n]);
        let (a, b) = (paper.at([v[0], v[1]]), paper.at([w[0], w[1]]));
        let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
        let len = libm::hypot(dx, dy).max(f64::MIN_POSITIVE);
        let normal = [out * dy / len, -out * dx / len];
        let mids = along.iter().map(|k| {
            let d = k * options.line_mm / len;
            [(a[0] + b[0]) / 2.0 + d * dx, (a[1] + b[1]) / 2.0 + d * dy]
        });
        let mids: Vec<[f64; 2]> = mids.collect();
        let each = || (0..=far).flat_map(|extra| mids.iter().map(move |m| (f64::from(extra), *m)));
        let (width, _) = place::size(options, None, figure, None);
        let room = |at, align| place::room(at, align, width, 1.0, options.line_mm);
        let mut candidates = Vec::new();
        for (extra, mid) in each() {
            let outside = side_place(mid, normal, extra, &room);
            if fits_frame(room(outside.0, outside.1), frame_mm) {
                candidates.push(outside);
            }
        }
        // Where its text has no room outside (the plot fills the frame), just inside, reading
        // inward (second review: room kept for labels shrank the scale).
        for (extra, mid) in each() {
            let (at, align) = side_place(mid, [-normal[0], -normal[1]], extra, &room);
            candidates.push((inside_frame(at, room(at, align), frame_mm), align));
        }
        candidates
            .into_iter()
            .any(|(at, align)| place.put(at, align, None, figure))
    };
    let ends = |i: usize| {
        let (v, w) = (scene.plot[i], scene.plot[(i + 1) % n]);
        place::bounds(&[paper.at([v[0], v[1]]), paper.at([w[0], w[1]])])
    };
    for i in 0..n {
        let figure = format!("plot.edge.{}.length", i + 1);
        if !beside(&mut place, i, &figure, 8, &[0.0]) {
            place.mark(ends(i), None, &figure);
        }
    }
    for (id, b) in &blocks_on {
        let (name, figure) = (format!("block.{id}.name"), format!("block.{id}.built_up"));
        let item = place::bounds(b);
        if !place.below(item, Some(&name), &figure) {
            place.mark(item, Some(&name), &figure);
        }
    }
    // The envelope, an area, named inside its first outline, clear of every element and
    // label (try-out of 2026-12-21: its area sat inside block A1 and read as the block's).
    if let Some(e) = envelope.first() {
        let e = on(e);
        if !place.inside(&e, Some("drawing.envelope"), "envelope.area") {
            place.mark(place::bounds(&e), Some("drawing.envelope"), "envelope.area");
        }
    }
    let plot_on = place::bounds(&on(&plot));
    if !place.below(plot_on, Some("drawing.plot"), "plot.area") {
        place.mark(plot_on, Some("drawing.plot"), "plot.area");
    }
    // What each side is, where the caller measured such a text: last, so that no other label
    // gives way to it, and in the key with its length where it has no room (B0.26 F19).
    for i in 0..n {
        let name = format!("plot.edge.{}.name", i + 1);
        let along = [0.0, 1.0, -1.0, 2.0, -2.0];
        if options.widths.contains_key(&name) && !beside(&mut place, i, &name, 12, &along) {
            let figure = format!("plot.edge.{}.length", i + 1);
            place.mark(ends(i), Some(&name), &figure);
        }
    }
    let place::Placer { labels, key, .. } = place;
    Ok(Drawing {
        format: FORMAT,
        scale,
        lines,
        faces: Vec::new(),
        labels,
        skipped,
        key,
        north: Some(north_point(options.north_angle)),
        scale_bar: scale_bar(scale, &options.bar_lengths_m),
        texts: BTreeMap::new(),
    })
}

/// The north point: an arrow 10 mm long through the middle of its box, pointing along north
/// (`angle` radians counter-clockwise from the model's y axis, which is up the page), with a
/// head of two strokes 3 mm long at 25° to the shaft; the letter N 2.5 mm beyond the tip.
fn north_point(angle: f64) -> North {
    let c = [NORTH_BOX_MM[0] / 2.0, NORTH_BOX_MM[1] / 2.0];
    let dir = [-libm::sin(angle), libm::cos(angle)];
    let at = |d: f64| [c[0] + d * dir[0], c[1] + d * dir[1]];
    let (tail, tip) = (at(-5.0), at(5.0));
    let stroke = |turn: f64| {
        let (s, k) = (libm::sin(turn), libm::cos(turn));
        let back = [-(dir[0] * k - dir[1] * s), -(dir[0] * s + dir[1] * k)];
        Line {
            from: tip,
            to: [tip[0] + 3.0 * back[0], tip[1] + 3.0 * back[1]],
            layer: Layer::Symbol,
        }
    };
    let head = 25.0_f64.to_radians();
    North {
        lines: vec![
            Line {
                from: tail,
                to: tip,
                layer: Layer::Symbol,
            },
            stroke(head),
            stroke(-head),
        ],
        tip,
        letter_at: at(7.5),
    }
}

/// The scale bar: the longest of `lengths` (m) that is at most [`SCALE_BAR_MAX_MM`] on paper
/// at 1:`scale`, as a bar with ticks 2 mm high at its ends and half, 1 mm at its quarters.
/// None when even the shortest is longer.
fn scale_bar(scale: u32, lengths: &[f64]) -> Option<ScaleBar> {
    let k = 1000.0 / f64::from(scale);
    let length_m = lengths
        .iter()
        .copied()
        .filter(|l| {
            l.is_finite() && *l > 0.0 && l * k <= SCALE_BAR_MAX_MM + geom2d::tolerance::LENGTH
        })
        .fold(None, |best: Option<f64>, l| {
            Some(best.map_or(l, |b| b.max(l)))
        })?;
    let w = length_m * k;
    let line = |from, to| Line {
        from,
        to,
        layer: Layer::Symbol,
    };
    let mut lines = vec![line([0.0, 0.0], [w, 0.0])];
    for (t, h) in [(0.0, 2.0), (0.25, 1.0), (0.5, 2.0), (0.75, 1.0), (1.0, 2.0)] {
        lines.push(line([w * t, 0.0], [w * t, h]));
    }
    Some(ScaleBar {
        lines,
        length_m,
        width_mm: w,
    })
}

/// How far a side's length sits outside its side at least, mm.
const SIDE_GAP: f64 = 4.0;
/// How near a corner of a side length's text may come to its side's line, mm.
const CLEAR: f64 = 1.0;
/// A side faces east or west when its outward normal's across part is more than this.
const ACROSS: f64 = 0.25;

/// A side length's place and alignment, on the side of its line that `normal` (unit, on paper)
/// points to: start or end aligned when `normal` points more than [`ACROSS`] east or west,
/// centred otherwise; [`SIDE_GAP`] from the side's middle `mid`, or further, until every corner
/// of its text's room (`room`) is [`CLEAR`] from the side's line; then `extra` mm further.
fn side_place(
    mid: [f64; 2],
    normal: [f64; 2],
    extra: f64,
    room: &dyn Fn([f64; 2], Align) -> [f64; 4],
) -> ([f64; 2], Align) {
    let align = if normal[0] > ACROSS {
        Align::Start
    } else if normal[0] < -ACROSS {
        Align::End
    } else {
        Align::Middle
    };
    let [x0, x1, y0, y1] = room([0.0, 0.0], align);
    let nearest = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]
        .iter()
        .map(|c| c[0] * normal[0] + c[1] * normal[1])
        .fold(f64::INFINITY, f64::min);
    let gap = SIDE_GAP.max(CLEAR - nearest) + extra;
    ([mid[0] + gap * normal[0], mid[1] + gap * normal[1]], align)
}

/// True when a box lies inside the frame.
fn fits_frame(b: [f64; 4], frame: [f64; 2]) -> bool {
    b[0] >= 0.0 && b[1] <= frame[0] && b[2] >= 0.0 && b[3] <= frame[1]
}

/// `at` moved the least so that its label's box `b` lies inside the frame.
fn inside_frame(at: [f64; 2], b: [f64; 4], frame: [f64; 2]) -> [f64; 2] {
    let [x0, x1, y0, y1] = b;
    let shift = |lo: f64, hi: f64, top: f64| {
        if lo < 0.0 {
            -lo
        } else if hi > top {
            top - hi
        } else {
            0.0
        }
    };
    [
        at[0] + shift(x0, x1, frame[0]),
        at[1] + shift(y0, y1, frame[1]),
    ]
}

/// A drawable block: footprint counter-clockwise, base and top levels.
struct Solid {
    id: String,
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
            let len = geom2d::math::norm(geom2d::Point2::new(n[0], n[1]));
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
    axonometric_with(scene, frame_mm, &Options::default())
}

/// The massing from the south-west, as [`axonometric`], with labels measured as `options`
/// says (revision 2, R33, R34): each element named just below its lowest drawn point with its
/// height, the plot named below it with its area, never over another label, a face or a line;
/// a label with no place is a number listed in `key`. No north point or scale bar: the view
/// is not a plan.
///
/// # Errors
///
/// As [`axonometric`].
pub fn axonometric_with(
    scene: &Scene,
    frame_mm: [f64; 2],
    options: &Options,
) -> Result<Drawing, DrawingError> {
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
            id: b.id.clone(),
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
    let mut drawn: BTreeMap<&str, place::Bx> = BTreeMap::new();
    for s in &solids {
        let first = faces.len();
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
        let corners: Vec<[f64; 2]> = faces[first..]
            .iter()
            .flat_map(|f| f.points.iter().copied())
            .collect();
        drawn.insert(s.id.as_str(), place::bounds(&corners));
    }
    let mut place = place::Placer::new(options, frame_mm);
    for l in &lines {
        place.edge(l.from, l.to);
    }
    for f in &faces {
        place.solid(&f.points);
        for (k, p) in f.points.iter().enumerate() {
            place.edge(*p, f.points[(k + 1) % f.points.len()]);
        }
    }
    for b in &scene.blocks {
        if let Some(item) = drawn.get(b.id.as_str()) {
            let (name, figure) = (
                format!("block.{}.name", b.id),
                format!("block.{}.height", b.id),
            );
            if !place.below(*item, Some(&name), &figure) {
                place.mark(*item, Some(&name), &figure);
            }
        }
    }
    let plot_on = place::bounds(&plot.iter().map(|p| at(*p, 0.0)).collect::<Vec<_>>());
    if !place.below(plot_on, Some("drawing.plot"), "plot.area") {
        place.mark(plot_on, Some("drawing.plot"), "plot.area");
    }
    let place::Placer { labels, key, .. } = place;
    Ok(Drawing {
        format: FORMAT,
        scale,
        lines,
        faces,
        labels,
        skipped: Vec::new(),
        key,
        north: None,
        scale_bar: None,
        texts: BTreeMap::new(),
    })
}
