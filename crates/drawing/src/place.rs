//! Where labels go on paper (B0.8 revision 2, D-159; R33, R34): each label is put where its
//! box shares no area with another label or an element, crosses no drawn line and stays in
//! the frame; a label with no such place becomes a number at its item, listed in the key.

use geom2d::tolerance::{AREA, LENGTH};

use crate::{Align, KeyEntry, LABEL_ROOM_MM, Label, Options};

/// A box on paper, mm: `[x0, x1, y0, y1]`.
pub(crate) type Bx = [f64; 4];

/// How far below its item a name's box starts, mm.
const GAP: f64 = 1.0;
/// How far, at most, a name moves down from just below its item, mm, in 1 mm steps.
const DROP: u32 = 12;
/// How far a number may be put from its item's box, mm.
const NEAR: f64 = 6.0;
/// The width of a digit of a number, mm.
const DIGIT: f64 = 2.0;
/// The most points a placement search tries in one region, about.
const GRID_POINTS: f64 = 40_000.0;
/// The same for the plan on the screen, placed again each time the view rests (B0.21 R10): a
/// large area is searched more coarsely, a room still at each millimetre.
const SCREEN_POINTS: f64 = 4_000.0;

/// The width of the text `key` names: measured by the caller (`Options::widths`), or
/// [`LABEL_ROOM_MM`]'s width when it was not measured.
fn width(o: &Options, key: &str) -> f64 {
    o.widths
        .get(key)
        .copied()
        .filter(|w| w.is_finite() && *w > 0.0)
        .unwrap_or(LABEL_ROOM_MM[0])
}

/// A label's width and lines: a number is 2 mm a digit and 1 mm more, on one line; a name
/// stands above its figure, two lines as wide as the wider; a figure alone, or a name with an
/// empty figure, is one line.
pub(crate) fn size(
    o: &Options,
    name: Option<&str>,
    figure: &str,
    marker: Option<u32>,
) -> (f64, f64) {
    match (marker, name) {
        (Some(m), _) => {
            let digits = m.checked_ilog10().unwrap_or(0) + 1;
            (DIGIT * f64::from(digits) + 1.0, 1.0)
        }
        (None, Some(n)) if figure.is_empty() => (width(o, n), 1.0),
        (None, Some(n)) => (width(o, n).max(width(o, figure)), 2.0),
        (None, None) => (width(o, figure), 1.0),
    }
}

/// The box of a label `w` wide and `lines` high from its first baseline `at`, as `align` says:
/// from 1 mm below the first baseline, less the lines beneath it, to `line_mm` − 1 mm above.
pub(crate) fn room(at: [f64; 2], align: Align, w: f64, lines: f64, line_mm: f64) -> Bx {
    let x0 = match align {
        Align::Start => at[0],
        Align::Middle => at[0] - w / 2.0,
        Align::End => at[0] - w,
    };
    [
        x0,
        x0 + w,
        at[1] - 1.0 - (lines - 1.0) * line_mm,
        at[1] - 1.0 + line_mm,
    ]
}

/// The box of a placed label, as [`room`] gives it for the label's size.
#[must_use]
pub fn label_box(label: &Label, o: &Options) -> [f64; 4] {
    let (w, lines) = size(o, label.name.as_deref(), &label.figure, label.marker);
    room(label.at, label.align, w, lines, o.line_mm)
}

/// The space kept between two labels, mm, so each reads as its own (try-out of revision 2:
/// the plot's name stood flush against a side's length and read as one text).
const SPACE: f64 = 1.5;

/// The space kept between a label and a drawn line, mm, under [`GAP`] so a name still
/// stands just below its item (V14: a height read as touching the next element's side).
const LINE_SPACE: f64 = 0.5;

/// A box grown by `by` on every side.
fn grown(b: Bx, by: f64) -> Bx {
    [b[0] - by, b[1] + by, b[2] - by, b[3] + by]
}

pub(crate) fn overlap(a: Bx, b: Bx) -> bool {
    a[0] < b[1] - LENGTH && b[0] < a[1] - LENGTH && a[2] < b[3] - LENGTH && b[2] < a[3] - LENGTH
}

/// True when the segment `p`–`q` passes through the inside of `b` (its edges excepted):
/// the segment clipped to the box, Liang and Barsky's way, keeps a length.
pub(crate) fn crosses(b: Bx, p: [f64; 2], q: [f64; 2]) -> bool {
    // Wholly to one side of the box, as most lines are.
    if (p[0] <= b[0] && q[0] <= b[0])
        || (p[0] >= b[1] && q[0] >= b[1])
        || (p[1] <= b[2] && q[1] <= b[2])
        || (p[1] >= b[3] && q[1] >= b[3])
    {
        return false;
    }
    let (x0, x1, y0, y1) = (b[0] + LENGTH, b[1] - LENGTH, b[2] + LENGTH, b[3] - LENGTH);
    let (dx, dy) = (q[0] - p[0], q[1] - p[1]);
    let (mut lo, mut hi) = (0.0_f64, 1.0_f64);
    for (dir, room) in [
        (-dx, p[0] - x0),
        (dx, x1 - p[0]),
        (-dy, p[1] - y0),
        (dy, y1 - p[1]),
    ] {
        if dir == 0.0 {
            if room < 0.0 {
                return false;
            }
        } else {
            let t = room / dir;
            if dir < 0.0 {
                lo = lo.max(t);
            } else {
                hi = hi.min(t);
            }
        }
    }
    let len = libm::hypot(dx, dy);
    (hi - lo) * len > LENGTH
}

/// Where a number stands.
#[derive(Clone, Copy, PartialEq, Eq)]
pub(crate) enum Stand {
    /// Near its item, on no element.
    Near,
    /// On its own element, and on no other.
    Own,
    /// Inside its area, on whatever element that lies on: a room's.
    Inside,
}

/// An element no label may cover.
struct Solid {
    around: Bx,
    shape: Option<geom2d::Shape>,
    /// Its outline, when each of its sides is also a line no label crosses: a box clear of the
    /// lines is then in or out as its middle is, with no areas to compare.
    ring: Option<Vec<[f64; 2]>>,
}

/// What lies near a region: see [`Placer::near`].
struct Near<'a> {
    boxes: Vec<Bx>,
    edges: Vec<[[f64; 2]; 2]>,
    solids: Vec<&'a Solid>,
}

impl Near<'_> {
    fn open(&self, b: Bx) -> bool {
        free(b, &self.boxes, &self.edges)
    }

    fn clear(&self, b: Bx) -> bool {
        self.open(b) && !self.solids.iter().any(|s| covers(s, b))
    }
}

/// True when the box shares area with the element.
fn covers(s: &Solid, b: Bx) -> bool {
    if !overlap(b, s.around) {
        return false;
    }
    if let Some(ring) = &s.ring {
        return middle_in(ring, b);
    }
    match (&s.shape, box_shape(b)) {
        (Some(s), Some(r)) => {
            geom2d::intersection(&r, s).is_ok_and(|both| geom2d::area(&both) > AREA)
        }
        _ => true,
    }
}

/// True when `b` keeps [`SPACE`] from each box and [`LINE_SPACE`] from each line.
fn free(b: Bx, boxes: &[Bx], edges: &[[[f64; 2]; 2]]) -> bool {
    !boxes.iter().any(|&o| overlap(grown(b, SPACE), o))
        && !edges
            .iter()
            .any(|e| crosses(grown(b, LINE_SPACE), e[0], e[1]))
}

/// True when `b` lies inside the outline: no side passes through it, and its middle is in.
fn holds(outline: &[[f64; 2]], b: Bx) -> bool {
    let n = outline.len();
    let sides = || (0..n).map(|i| (outline[i], outline[(i + 1) % n]));
    if sides().any(|(p, q)| crosses(b, p, q)) {
        return false;
    }
    middle_in(outline, b)
}

/// True when the middle of `b` lies inside the outline, by even and odd: the sides a ray from
/// the middle to the right goes through.
pub(crate) fn middle_in(outline: &[[f64; 2]], b: Bx) -> bool {
    let (x, y) = ((b[0] + b[1]) / 2.0, (b[2] + b[3]) / 2.0);
    let n = outline.len();
    (0..n)
        .map(|i| (outline[i], outline[(i + 1) % n]))
        .filter(|(p, q)| {
            (p[1] > y) != (q[1] > y) && x < p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])
        })
        .count()
        % 2
        == 1
}

/// A shape of paper points, for the area tests of `geom2d`.
pub(crate) fn paper_shape(pts: &[[f64; 2]]) -> Option<geom2d::Shape> {
    let vertices = pts
        .iter()
        .map(|p| geom2d::Vertex::new(p[0], p[1], 0.0))
        .collect();
    let region = geom2d::Region::new(geom2d::Outline::new(vertices), vec![]);
    geom2d::Shape::from_region(region).ok()
}

/// The box around points.
pub(crate) fn bounds(pts: &[[f64; 2]]) -> Bx {
    pts.iter().fold(
        [
            f64::INFINITY,
            f64::NEG_INFINITY,
            f64::INFINITY,
            f64::NEG_INFINITY,
        ],
        |b, p| {
            [
                b[0].min(p[0]),
                b[1].max(p[0]),
                b[2].min(p[1]),
                b[3].max(p[1]),
            ]
        },
    )
}

fn box_shape(b: Bx) -> Option<geom2d::Shape> {
    paper_shape(&[[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]])
}

/// Points of a 1 mm grid over `region`, nearest to `centre` first; on a tie, lower rows first,
/// then left to right, so the order never varies. The grid starts at a whole millimetre, or
/// `through` its centre, so that a narrow region has its middle column wherever it lies.
pub(crate) fn grid(region: Bx, centre: [f64; 2], most: f64, through: bool) -> Vec<[f64; 2]> {
    // At most about `most` points: a region larger than that is searched on a coarser
    // grid, so a large frame cannot make the search run long (review of revision 2).
    let area = (region[1] - region[0]) * (region[3] - region[2]);
    if !area.is_finite() {
        return Vec::new();
    }
    let step = libm::sqrt(area / most).max(1.0);
    let first = |low: f64, middle: f64| {
        if through {
            middle - ((middle - low) / step).floor() * step
        } else {
            low.floor()
        }
    };
    let mut pts = Vec::new();
    let mut y = first(region[2], centre[1]);
    while y <= region[3] {
        let mut x = first(region[0], centre[0]);
        while x <= region[1] {
            pts.push((libm::hypot(x - centre[0], y - centre[1]), [x, y]));
            x += step;
        }
        y += step;
    }
    pts.sort_unstable_by(|(d, a), (e, b)| {
        d.total_cmp(e)
            .then(a[1].total_cmp(&b[1]))
            .then(a[0].total_cmp(&b[0]))
    });
    pts.into_iter().map(|(_, p)| p).collect()
}

/// The labels of one drawing as they are placed, with what they must keep clear of.
pub(crate) struct Placer<'a> {
    o: &'a Options,
    frame: [f64; 2],
    edges: Vec<[[f64; 2]; 2]>,
    solids: Vec<Solid>,
    boxes: Vec<Bx>,
    /// The width of a digit of a number, mm.
    pub(crate) digit: f64,
    /// How far, at most, a name moves down from just below its item, mm.
    pub(crate) drop: u32,
    pub(crate) labels: Vec<Label>,
    pub(crate) key: Vec<KeyEntry>,
}

impl<'a> Placer<'a> {
    pub(crate) fn new(o: &'a Options, frame: [f64; 2]) -> Self {
        Self {
            o,
            frame,
            edges: Vec::new(),
            solids: Vec::new(),
            boxes: Vec::new(),
            digit: DIGIT,
            drop: DROP,
            labels: Vec::new(),
            key: Vec::new(),
        }
    }

    /// A drawn line no label may cross.
    pub(crate) fn edge(&mut self, a: [f64; 2], b: [f64; 2]) {
        self.edges.push([a, b]);
    }

    /// An element's outline on paper, which no label may cover.
    pub(crate) fn solid(&mut self, pts: &[[f64; 2]]) {
        self.solids.push(Solid {
            around: bounds(pts),
            shape: paper_shape(pts),
            ring: None,
        });
    }

    /// An element with each side of its outline a line no label may cross.
    pub(crate) fn outlined(&mut self, pts: &[[f64; 2]]) {
        for (k, p) in pts.iter().enumerate() {
            self.edge(*p, pts[(k + 1) % pts.len()]);
        }
        self.solids.push(Solid {
            around: bounds(pts),
            shape: None,
            ring: Some(pts.to_vec()),
        });
    }

    /// True when a box stays in the frame, shares no area with a label or an element, and
    /// keeps [`LINE_SPACE`] from every line.
    pub(crate) fn clear(&self, b: Bx) -> bool {
        self.open(b) && self.off_elements(b)
    }

    /// True when the box shares no area with an element.
    fn off_elements(&self, b: Bx) -> bool {
        !self.solids.iter().any(|s| covers(s, b))
    }

    /// As [`Self::clear`], but the box may stand on an element, as a room's name does.
    fn open(&self, b: Bx) -> bool {
        self.framed(b) && free(b, &self.boxes, &self.edges)
    }

    /// What can be in the way of a label anywhere in `region`: looked up once for a search,
    /// not at each place tried.
    fn near(&self, region: Bx) -> Near<'_> {
        let reach = grown(region, SPACE);
        Near {
            boxes: self
                .boxes
                .iter()
                .filter(|o| overlap(reach, **o))
                .copied()
                .collect(),
            edges: self
                .edges
                .iter()
                .filter(|e| crosses(reach, e[0], e[1]))
                .copied()
                .collect(),
            solids: self
                .solids
                .iter()
                .filter(|s| overlap(reach, s.around))
                .collect(),
        }
    }

    fn framed(&self, b: Bx) -> bool {
        b[0] >= -LENGTH
            && b[1] <= self.frame[0] + LENGTH
            && b[2] >= -LENGTH
            && b[3] <= self.frame[1] + LENGTH
    }

    /// Room something else on the drawing has taken: no label goes there.
    pub(crate) fn taken(&mut self, b: Bx) {
        self.boxes.push(b);
    }

    /// The last label put, with its box.
    pub(crate) fn last(&self) -> Option<(&Label, Bx)> {
        self.labels.last().zip(self.boxes.last().copied())
    }

    /// A name with its figure inside `area`, `on` an element or only clear of them all: as near
    /// the area's middle as is clear; true when it was put.
    pub(crate) fn within(
        &mut self,
        area: &[[f64; 2]],
        on: bool,
        name: Option<&str>,
        figure: &str,
    ) -> bool {
        let (w, lines) = size(self.o, name, figure, None);
        let Some(at) = self.place_within(area, |_| on, w, lines) else {
            return false;
        };
        let b = room(at, Align::Middle, w, lines, self.o.line_mm);
        let (name, figure) = (name.map(str::to_string), figure.to_string());
        self.keep(
            b,
            Label {
                at,
                align: Align::Middle,
                figure,
                name,
                marker: None,
            },
        );
        true
    }

    fn place_within(
        &self,
        area: &[[f64; 2]],
        on: impl Fn(&Solid) -> bool,
        w: f64,
        lines: f64,
    ) -> Option<[f64; 2]> {
        let line = self.o.line_mm;
        let b = bounds(area);
        if b[1] - b[0] < w - LENGTH || b[3] - b[2] < lines * line - LENGTH {
            return None;
        }
        // The first baseline that puts the label's own middle at the area's middle.
        let from = [
            (b[0] + b[1]) / 2.0,
            (b[2] + b[3]) / 2.0 + 1.0 + (lines / 2.0 - 1.0) * line,
        ];
        let near = self.near(b);
        let fits = |at: [f64; 2]| {
            let b = room(at, Align::Middle, w, lines, line);
            self.framed(b)
                && near.open(b)
                && holds(area, b)
                && !near.solids.iter().any(|s| !on(s) && covers(s, b))
        };
        if fits(from) {
            return Some(from);
        }
        // The baselines whose label stays within the area's own box.
        let [dx0, dx1, dy0, dy1] = room([0.0, 0.0], Align::Middle, w, lines, line);
        let region = [b[0] - dx0, b[1] - dx1, b[2] - dy0, b[3] - dy1];
        grid(region, from, SCREEN_POINTS, true)
            .into_iter()
            .find(|&p| fits(p))
    }

    /// The label as a number, where `stand` says,
    /// only where it is clear; false when there is no such place, and nothing is listed.
    pub(crate) fn mark_clear(
        &mut self,
        item: &[[f64; 2]],
        stand: Stand,
        name: Option<&str>,
        figure: &str,
    ) -> bool {
        let marker = u32::try_from(self.key.len() + 1).unwrap_or(u32::MAX);
        let (w, lines) = size(self.o, None, figure, Some(marker));
        let w = (w - 1.0) / DIGIT * self.digit + 1.0;
        let line = self.o.line_mm;
        let own = |s: &Solid| stand == Stand::Inside || s.ring.as_deref() == Some(item);
        let found = if stand != Stand::Near {
            self.place_within(item, own, w, lines)
        } else {
            let b = bounds(item);
            let from = [(b[0] + b[1]) / 2.0, (b[2] + b[3]) / 2.0 + 1.0 - line / 2.0];
            let region = grown(b, NEAR);
            let near = self.near(grown(region, w + line));
            grid(region, from, SCREEN_POINTS, true)
                .into_iter()
                .find(|&at| {
                    let b = room(at, Align::Middle, w, lines, line);
                    self.framed(b) && near.clear(b)
                })
        };
        let Some(at) = found else {
            return false;
        };
        let (name, figure) = (name.map(str::to_string), figure.to_string());
        self.key.push(KeyEntry {
            marker,
            name: name.clone(),
            figure: figure.clone(),
        });
        self.keep(
            room(at, Align::Middle, w, lines, line),
            Label {
                at,
                align: Align::Middle,
                figure,
                name,
                marker: Some(marker),
            },
        );
        true
    }

    fn keep(&mut self, b: Bx, label: Label) {
        self.boxes.push(b);
        self.labels.push(label);
    }

    /// Puts the label at `at` when its box there is clear; true when it was put.
    pub(crate) fn put(
        &mut self,
        at: [f64; 2],
        align: Align,
        name: Option<&str>,
        figure: &str,
    ) -> bool {
        let (w, lines) = size(self.o, name, figure, None);
        let b = room(at, align, w, lines, self.o.line_mm);
        if !self.clear(b) {
            return false;
        }
        self.keep(
            b,
            Label {
                at,
                align,
                figure: figure.to_string(),
                name: name.map(str::to_string),
                marker: None,
            },
        );
        true
    }

    /// A name with its figure, centred just below `item` (a box on paper), or moved along
    /// under it and further down, 1 mm at a time, until it is clear; true when it was put.
    /// The nearest clear place wins, a millimetre down counting as two along, so a label
    /// steps under a neighbour rather than running far beside it (try-out of revision 2).
    pub(crate) fn below(&mut self, item: Bx, name: Option<&str>, figure: &str) -> bool {
        let (w, lines) = size(self.o, name, figure, None);
        let centre = (item[0] + item[1]) / 2.0;
        // No label stands further along than the frame is wide.
        let reach = ((item[1] - item[0] + w) / 2.0).min(self.frame[0]);
        if w > self.frame[0] + 2.0 * LENGTH {
            return false;
        }
        let mut tries: Vec<(f64, u32, f64)> = Vec::new();
        for drop in 0..=self.drop {
            let mut step = 0.0;
            while step < reach - LENGTH {
                for along in [step, -step] {
                    if step == 0.0 && along < 0.0 {
                        continue;
                    }
                    tries.push((step + 2.0 * f64::from(drop), drop, along));
                }
                step += 1.0;
            }
        }
        // Ties: less drop first, then the right before the left, so the order never varies.
        tries.sort_by(|a, b| {
            a.0.total_cmp(&b.0)
                .then(a.1.cmp(&b.1))
                .then(b.2.total_cmp(&a.2))
        });
        let line = self.o.line_mm;
        let near = self.near([
            centre - reach - w / 2.0,
            centre + reach + w / 2.0,
            item[2] - GAP - f64::from(self.drop) - lines * line,
            item[2],
        ]);
        let found = tries.into_iter().find_map(|(_, drop, along)| {
            let top = item[2] - GAP - f64::from(drop);
            let at = [centre + along, top + 1.0 - line];
            let b = room(at, Align::Middle, w, lines, line);
            (self.framed(b) && near.clear(b)).then_some(at)
        });
        found.is_some_and(|at| self.put(at, Align::Middle, name, figure))
    }

    /// A name with its figure inside `area` (paper points), as near its corners' mean as is
    /// clear; true when it was put.
    pub(crate) fn inside(&mut self, area: &[[f64; 2]], name: Option<&str>, figure: &str) -> bool {
        let Some(shape) = paper_shape(area) else {
            return false;
        };
        #[allow(clippy::cast_precision_loss)]
        let count = area.len() as f64;
        let mean = [
            area.iter().map(|p| p[0]).sum::<f64>() / count,
            area.iter().map(|p| p[1]).sum::<f64>() / count,
        ];
        let (w, lines) = size(self.o, name, figure, None);
        let line = self.o.line_mm;
        let fits = |at: [f64; 2]| {
            let b = room(at, Align::Middle, w, lines, line);
            box_shape(b).is_some_and(|r| geom2d::contains_shape(&shape, &r)) && self.clear(b)
        };
        let mut at = fits(mean).then_some(mean);
        if at.is_none() {
            at = grid(bounds(area), mean, GRID_POINTS, false)
                .into_iter()
                .find(|&p| fits(p));
        }
        at.is_some_and(|at| self.put(at, Align::Middle, name, figure))
    }

    /// The label as a number near `item` (a box on paper), listed in the key with its name
    /// and figure: the nearest clear place to the item's middle within [`NEAR`] of it, or
    /// anywhere in the frame when none is. When the frame has no clear place at all, the
    /// number stands at the item's middle all the same, kept in the frame: a number in the
    /// key always has its place on the drawing (review of revision 2).
    pub(crate) fn mark(&mut self, item: Bx, name: Option<&str>, figure: &str) {
        let marker = u32::try_from(self.key.len() + 1).unwrap_or(u32::MAX);
        self.key.push(KeyEntry {
            marker,
            name: name.map(str::to_string),
            figure: figure.to_string(),
        });
        let (w, lines) = size(self.o, None, figure, Some(marker));
        let line = self.o.line_mm;
        let centre = [(item[0] + item[1]) / 2.0, (item[2] + item[3]) / 2.0];
        // The baseline that puts the number's own middle at the item's middle, so a place above
        // and one below are measured alike (V14: a number went over the envelope's line).
        let from = [centre[0], centre[1] + 1.0 - line / 2.0];
        let near = [
            item[0] - NEAR,
            item[1] + NEAR,
            item[2] - NEAR,
            item[3] + NEAR,
        ];
        let whole = [0.0, self.frame[0], 0.0, self.frame[1]];
        for region in [near, whole] {
            let found = grid(region, from, GRID_POINTS, false)
                .into_iter()
                .map(|at| (at, room(at, Align::Middle, w, lines, line)))
                .find(|&(_, b)| self.clear(b));
            if let Some((at, b)) = found {
                self.keep(
                    b,
                    Label {
                        at,
                        align: Align::Middle,
                        figure: figure.to_string(),
                        name: name.map(str::to_string),
                        marker: Some(marker),
                    },
                );
                return;
            }
        }
        let at = [
            centre[0].clamp(w / 2.0, (self.frame[0] - w / 2.0).max(w / 2.0)),
            centre[1].clamp(1.0, (self.frame[1] - line + 1.0).max(1.0)),
        ];
        let b = room(at, Align::Middle, w, lines, line);
        self.keep(
            b,
            Label {
                at,
                align: Align::Middle,
                figure: figure.to_string(),
                name: name.map(str::to_string),
                marker: Some(marker),
            },
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_segment_through_a_box_crosses_it_and_one_along_its_edge_does_not() {
        let b = [0.0, 10.0, 0.0, 4.0];
        assert!(crosses(b, [-5.0, 2.0], [15.0, 2.0]));
        assert!(crosses(b, [5.0, 2.0], [5.0, 20.0]), "from inside out");
        assert!(!crosses(b, [-5.0, 4.0], [15.0, 4.0]), "along the top edge");
        assert!(!crosses(b, [-5.0, 5.0], [15.0, 5.0]), "above");
        assert!(!crosses(b, [11.0, -1.0], [11.0, 9.0]), "beside");
    }

    #[test]
    fn v14_a_label_keeps_a_space_from_a_line() {
        // Found running V14: "3.00 m" stood 0.3 mm from the next element's side.
        let o = Options::default();
        let mut p = Placer::new(&o, [100.0, 100.0]);
        p.edge([50.0, 0.0], [50.0, 100.0]);
        assert!(!p.clear([30.0, 49.7, 40.0, 43.0]), "0.3 mm is too near");
        assert!(p.clear([30.0, 49.0, 40.0, 43.0]), "1 mm is clear");
    }

    #[test]
    fn a_number_is_two_mm_a_digit_and_one_more() {
        let o = Options::default();
        assert!((size(&o, None, "f", Some(7)).0 - 3.0).abs() < 1e-12);
        assert!((size(&o, None, "f", Some(12)).0 - 5.0).abs() < 1e-12);
    }
}
