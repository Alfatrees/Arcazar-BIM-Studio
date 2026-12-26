//! The question `annotations.plan` (B0.21): the labels of the plan on the screen, each with
//! its name, its figures in the project's units, and its place in the view, so that no label
//! lies over another (`core.drawings`). The rule figures name no clause, sheet or source
//! (D-156 item 5); an unverified one says that it is.

use std::collections::{BTreeMap, BTreeSet};

use drawing::{AnnotatedItem, Options, Place, annotate};
use model::{Body, ModelError, ObjectId, Session, SketchShape};
use serde::{Deserialize, Serialize};
use units::{Context, Quantity, UnitChoice};

use crate::report::said;

/// Millimetres in a pixel of the screen, at 96 a inch: the placer works in millimetres.
const MM: f64 = 25.4 / 96.0;
/// The widest or highest view answered for, px.
const MAX_VIEW: f64 = 20_000.0;

/// Which labels a person wants.
#[derive(Debug, Clone, Copy, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
#[allow(clippy::struct_excessive_bools)]
pub struct PlanLabelsShown {
    /// The names of elements and rooms.
    pub names: bool,
    /// The areas of elements and rooms.
    pub areas: bool,
    /// The heights of elements.
    pub heights: bool,
    /// The lengths of the plot's sides.
    pub sides: bool,
    /// The plot's area.
    pub plot: bool,
    /// The envelope's area.
    pub envelope: bool,
    /// The setback of each side.
    pub setbacks: bool,
    /// The floor area ratio and the ground coverage.
    pub ratios: bool,
}

/// `annotations.plan`'s arguments: the view on the screen, in pixels, and what to label.
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PlanLabelsArgs {
    /// The view's width and height, px.
    pub frame: [f64; 2],
    /// The point of the site in the view's middle, m.
    pub centre: [f64; 2],
    /// The view's scale, px a metre.
    pub px_per_m: f64,
    /// The height of a line of text, px.
    pub line: f64,
    /// The width of each text as drawn, px. A name is drawn in capitals and measured so, by
    /// its text in capitals.
    pub widths: BTreeMap<String, f64>,
    /// The boxes no label may cover: left, top, right, bottom, px.
    pub taken: Vec<[f64; 4]>,
    /// The elements and rooms on the screen that may be labelled.
    pub items: Vec<ObjectId>,
    /// Which labels are wanted.
    pub show: PlanLabelsShown,
}

/// A label of the plan.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PlanLabel {
    /// Whose it is: an element's or a room's identity, `plot`, `envelope`, `far`, `coverage`,
    /// `plot.edge.<n>` or `setback.<n>`.
    pub item: String,
    /// Its name.
    pub name: Option<String>,
    /// Its figures; may be empty.
    pub figure: String,
    /// The number drawn in its place, when it had no room.
    pub marker: Option<u32>,
    /// Its room on the screen: left, top, right, bottom, px.
    #[serde(rename = "box")]
    pub room: [f64; 4],
}

/// A line of the key: a label that stands as a number.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PlanLabelKey {
    /// The number on the plan.
    pub marker: u32,
    /// Whose it is.
    pub item: String,
    /// Its name.
    pub name: Option<String>,
    /// Its figures.
    pub figure: String,
}

/// `annotations.plan`'s answer.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct PlanLabels {
    /// The texts `widths` did not give. While there are any, no label is placed: measure
    /// them and ask again.
    pub unmeasured: Vec<String>,
    /// The labels.
    pub labels: Vec<PlanLabel>,
    /// The key to the numbers.
    pub key: Vec<PlanLabelKey>,
    /// Items in view with no room even for a number at this scale.
    pub left_out: u32,
}

/// An item before it is put on the drawing: metres.
pub(crate) struct Item {
    pub(crate) id: String,
    pub(crate) place: Place,
    pub(crate) outline: Vec<[f64; 2]>,
    /// For a curved side: the line along its chord through its own middle, as long as the chord.
    pub(crate) along: Option<[[f64; 2]; 2]>,
    pub(crate) name: Option<&'static str>,
    pub(crate) own_name: Option<String>,
    /// A line each on the sheet; one line, with commas, on the plan of the screen.
    pub(crate) figures: Vec<String>,
}

pub(crate) struct Reader<'a> {
    session: &'a Session,
    units: UnitChoice,
    show: PlanLabelsShown,
    /// The width and depth of rooms.
    sizes: bool,
    /// The bye-law's results, worked out once.
    rules: Option<model::rules::RuleResults>,
}

impl<'a> Reader<'a> {
    pub(crate) fn new(session: &'a Session, show: PlanLabelsShown, sizes: bool) -> Self {
        Self {
            session,
            units: session.unit_choice(),
            show,
            sizes,
            rules: model::rules::results(session.model()).ok(),
        }
    }
}

impl Reader<'_> {
    pub(crate) fn text(&self, v: f64, q: Quantity) -> String {
        units::format(v, q, &self.units, Context::Drawing).unwrap_or_else(|e| e.message)
    }

    fn value(&self, of: &str, key: &str) -> Option<f64> {
        self.session
            .values(of)
            .into_iter()
            .find(|(k, _)| k == key)
            .map(|(_, v)| v)
    }

    /// What to label, in the order of placing, and the outlines of the rooms, which are drawn,
    /// so no label crosses their sides.
    pub(crate) fn in_order(&self, items: &[ObjectId]) -> (Vec<Item>, Vec<Vec<[f64; 2]>>) {
        let ids: BTreeSet<&ObjectId> = items.iter().collect();
        // Elements first, just below themselves; then the rooms; then the site's own figures.
        let (mut items, rooms): (Vec<Item>, Vec<Item>) = ids
            .into_iter()
            .filter_map(|id| self.object(id))
            .partition(|i| matches!(i.place, Place::Below));
        let walls = rooms.iter().map(|i| i.outline.clone()).collect();
        items.extend(rooms);
        let mut site = self.site();
        // The sides' lengths have one place each, so they go before the elements.
        let rest = site
            .iter()
            .position(|i| !matches!(i.place, Place::Side { .. }))
            .unwrap_or(site.len());
        let after = site.split_off(rest);
        site.append(&mut items);
        site.extend(after);
        (site, walls)
    }

    /// The lines of the plot and of the envelope.
    pub(crate) fn site_lines(&self) -> Vec<Vec<[f64; 2]>> {
        let plot = self.session.model().site.plot.iter().map(|p| &p.outline);
        let envelope = self
            .rules
            .iter()
            .filter_map(|r| r.envelope.as_ref())
            .flat_map(|e| e.outlines.iter());
        plot.chain(envelope).filter_map(|o| flat(o)).collect()
    }

    /// An element or a room: its name and figures.
    pub(crate) fn object(&self, id: &ObjectId) -> Option<Item> {
        let body = &self.session.model().objects.get(id)?.body;
        let outline = match body {
            Body::Sketch {
                shape: SketchShape::Bubble { centre, area },
                ..
            } => circle(*centre, model::bubble_radius(*area)),
            _ => drawing::flat_outline(&model::object_shape(body)?.ok()?)?,
        };
        let mut figures = Vec::new();
        let (name, place) = match body {
            Body::Space { name, .. } => {
                let across = self.sizes.then(|| across(&outline)).flatten();
                if let Some([w, d]) = across {
                    let of = |v| self.text(v, Quantity::Length);
                    figures.push(format!("{} × {}", of(w), of(d)));
                }
                if self.show.areas || (self.sizes && across.is_none()) {
                    let info = self.session.model().space_info(id).ok()?;
                    figures.push(self.text(info.area, Quantity::Area));
                }
                (name, Place::Inside)
            }
            Body::Block { name, .. } | Body::Sketch { label: name, .. } => {
                let area = self
                    .value(id.as_str(), "area")
                    .or_else(|| self.value(id.as_str(), "footprint_area"));
                if self.show.areas
                    && let Some(a) = area
                {
                    figures.push(self.text(a, Quantity::Area));
                }
                if self.show.heights
                    && let Some(h) = self.value(id.as_str(), "height")
                {
                    figures.push(format!("height {}", self.text(h, Quantity::Length)));
                }
                (name, Place::Below)
            }
            _ => return None,
        };
        Some(Item {
            along: None,
            id: id.as_str().to_string(),
            place,
            outline,
            name: None,
            own_name: self.show.names.then(|| said(name)),
            figures,
        })
    }

    /// The plot's sides and area, the envelope, the setbacks and the ratios.
    pub(crate) fn site(&self) -> Vec<Item> {
        let m = self.session.model();
        let Some(plot) = m.site.plot.as_ref() else {
            return Vec::new();
        };
        let Some((outline, inward)) = flat(&plot.outline).zip(inwards(&plot.outline)) else {
            return Vec::new();
        };
        let rules = self.rules.as_ref();
        let envelope = rules.and_then(|r| r.envelope.as_ref());
        let mut sides = Vec::new();
        let mut strips = Vec::new();
        let n = plot.outline.len();
        for (i, way) in inward.iter().enumerate() {
            let (v, w) = (plot.outline[i], plot.outline[(i + 1) % n]);
            let side = geom2d::Edge::new(
                geom2d::Point2::new(v[0], v[1]),
                geom2d::Point2::new(w[0], w[1]),
                v[2],
            );
            if self.show.sides {
                // A curve is named at its own middle, where it runs along its chord.
                let mid = side.midpoint();
                let half = [(w[0] - v[0]) / 2.0, (w[1] - v[1]) / 2.0];
                let along = [
                    [mid.x - half[0], mid.y - half[1]],
                    [mid.x + half[0], mid.y + half[1]],
                ];
                sides.push(Item {
                    id: format!("plot.edge.{}", i + 1),
                    place: Place::Side { inward: *way },
                    outline: if side.is_arc() {
                        vec![[mid.x, mid.y]; 2]
                    } else {
                        vec![[v[0], v[1]], [w[0], w[1]]]
                    },
                    name: None,
                    own_name: None,
                    along: side.is_arc().then_some(along),
                    figures: vec![self.text(side.length(), Quantity::Length)],
                });
            }
            let setback = envelope.and_then(|e| e.setbacks.get(i)).copied();
            if self.show.setbacks
                && let (Some(d), Some(r)) = (setback, rules)
                && d > geom2d::tolerance::LENGTH
            {
                let own = model::rules::in_force(m)
                    .map(|sheet| core_rules::edge_setback(&sheet, &r.site, &r.site.edges[i]));
                strips.push(Item {
                    along: None,
                    id: format!("setback.{}", i + 1),
                    place: Place::Inside,
                    outline: strip(&side, d, *way),
                    name: Some("Setback"),
                    own_name: None,
                    figures: vec![marked(
                        self.text(d, Quantity::Length),
                        own.as_ref().map(|o| &o.trace),
                    )],
                });
            }
        }
        sides.append(&mut strips);
        if self.show.envelope
            && let Some(e) = envelope
            && let Some(o) = e.outlines.first().and_then(|o| flat(o))
        {
            sides.push(Item {
                along: None,
                id: "envelope".into(),
                place: Place::Clear,
                outline: o,
                name: Some("Envelope"),
                own_name: None,
                figures: vec![marked(self.text(e.area, Quantity::Area), Some(&e.trace))],
            });
        }
        let area = self.value(model::SITE, "plot_area");
        let mut under = |id: &str, name, figure| {
            sides.push(Item {
                along: None,
                id: id.into(),
                place: Place::Under,
                outline: outline.clone(),
                name: Some(name),
                own_name: None,
                figures: vec![figure],
            });
        };
        if self.show.plot
            && let Some(a) = area
        {
            under("plot", "Plot", self.text(a, Quantity::PlotArea));
        }
        if self.show.ratios
            && let Some(a) = area.filter(|a| *a > geom2d::tolerance::AREA)
        {
            for (id, name, key, q, limit) in [
                (
                    "far",
                    "Floor area ratio",
                    "far_achieved",
                    Quantity::Ratio,
                    // The base ratio's own mark: the check also rests on what may be bought.
                    rules.map(|r| (r.check.far.base, &r.permissible.base_floor_area.trace)),
                ),
                (
                    "coverage",
                    "Ground coverage",
                    "ground_coverage",
                    Quantity::Percent,
                    rules.map(|r| (r.check.coverage.limit, &r.check.coverage.trace)),
                ),
            ] {
                let Some(now) = self.value(model::SITE, key) else {
                    continue;
                };
                let now = self.text(now, q);
                let figure = match limit {
                    Some((Some(most), trace)) => {
                        marked(format!("{now} of {}", self.text(most / a, q)), Some(trace))
                    }
                    _ => now,
                };
                under(id, name, figure);
            }
        }
        sides
    }
}

/// The width and the depth of a room whose outline is a rectangle, the side nearer to level
/// first, as it is read on the drawing.
fn across(outline: &[[f64; 2]]) -> Option<[f64; 2]> {
    let [a, b, c, d] = outline else {
        return None;
    };
    let way = |p: &[f64; 2], q: &[f64; 2]| [q[0] - p[0], q[1] - p[1]];
    let (u, v, w) = (way(a, b), way(b, c), way(d, c));
    let long = |v: [f64; 2]| geom2d::math::norm(geom2d::Point2 { x: v[0], y: v[1] });
    let (lu, lv) = (long(u), long(v));
    let least = geom2d::tolerance::LENGTH;
    let square = (u[0] * v[0] + u[1] * v[1]).abs() <= least * lu.max(lv)
        && long([u[0] - w[0], u[1] - w[1]]) <= least;
    if !square {
        return None;
    }
    Some(if u[0].abs() * lv >= v[0].abs() * lu {
        [lu, lv]
    } else {
        [lv, lu]
    })
}

/// A figure with what it rests on: values nobody has checked, a person's answer, or both. One
/// whose values are not known counts as not checked.
fn marked(mut text: String, trace: Option<&core_rules::Trace>) -> String {
    if trace.is_none_or(|t| t.unverified) {
        text.push_str(", unverified");
    }
    if trace.is_some_and(core_rules::Trace::answered) {
        text.push_str(", by your answer");
    }
    text
}

/// The ground a setback of `d` metres takes along a side: from the side, straight or curved,
/// to the line `d` inside it. `way` is the way in at the side's middle.
fn strip(side: &geom2d::Edge, d: f64, way: [f64; 2]) -> Vec<[f64; 2]> {
    let n = if side.is_arc() { 32 } else { 1 };
    let centre = side.arc().map(|a| a.centre);
    let mid = side.midpoint();
    let along = |i: u32| side.point_at(f64::from(i) / f64::from(n));
    let inside = |p: geom2d::Point2| match centre {
        Some(c) => {
            // Towards the circle's centre, or away from it for a side that curves inwards.
            let out = (mid.x - c.x) * way[0] + (mid.y - c.y) * way[1];
            let sign = if out < 0.0 { -1.0 } else { 1.0 };
            let r = geom2d::math::dist(p, c);
            let k = (r + sign * d).max(0.0) / r;
            [c.x + (p.x - c.x) * k, c.y + (p.y - c.y) * k]
        }
        None => [p.x + d * way[0], p.y + d * way[1]],
    };
    let mut o: Vec<[f64; 2]> = (0..=n).map(|i| [along(i).x, along(i).y]).collect();
    o.extend((0..=n).rev().map(|i| inside(along(i))));
    o
}

/// A circle as the outline of a bubble, for its label's place.
fn circle(centre: [f64; 2], radius: f64) -> Vec<[f64; 2]> {
    (0..32)
        .map(|i| {
            let a = f64::from(i) * geom2d::math::TAU / 32.0;
            [
                centre[0] + radius * geom2d::math::cos(a),
                centre[1] + radius * geom2d::math::sin(a),
            ]
        })
        .collect()
}

pub(crate) fn flat(outline: &[[f64; 3]]) -> Option<Vec<[f64; 2]>> {
    drawing::flat_outline(&model::outline_shape(outline).ok()?)
}

/// The way into the plot from each side, of length 1: to the left of a side drawn
/// counter-clockwise, to the right of one drawn clockwise.
fn inwards(outline: &[[f64; 3]]) -> Option<Vec<[f64; 2]>> {
    let n = outline.len();
    let side = |i: usize| (outline[i], outline[(i + 1) % n]);
    let o = outline.first()?;
    let twice: f64 = (0..n)
        .map(|i| {
            let (a, b) = side(i);
            (a[0] - o[0]) * (b[1] - o[1]) - (b[0] - o[0]) * (a[1] - o[1])
        })
        .sum();
    let turn = if twice < 0.0 { -1.0 } else { 1.0 };
    (0..n)
        .map(|i| {
            let (a, b) = side(i);
            let (dx, dy) = (b[0] - a[0], b[1] - a[1]);
            let len = geom2d::math::norm(geom2d::Point2 { x: dx, y: dy });
            (len > geom2d::tolerance::LENGTH).then(|| [-turn * dy / len, turn * dx / len])
        })
        .collect()
}

/// The labels of the view.
///
/// # Errors
///
/// `core.api.bad_request` when the view, its scale, the height of a line or a text's width is not a size.
pub(crate) fn plan(session: &Session, args: &PlanLabelsArgs) -> Result<PlanLabels, ModelError> {
    let size = |v: f64, most: f64| v.is_finite() && v > 0.0 && v <= most;
    let sane = args.frame.iter().all(|v| size(*v, MAX_VIEW))
        && args.centre.iter().all(|v| v.is_finite())
        && size(args.px_per_m, 1e6)
        && size(args.line, 200.0)
        && args.widths.values().all(|w| size(*w, MAX_VIEW));
    if !sane {
        return Err(ModelError::new(
            model::ErrorCode::InvalidArgument,
            "annotations.plan: the view's width, height, scale, line height and text widths must be sizes greater than 0",
        )
        .with_module_code(crate::BAD_REQUEST));
    }
    let r = Reader::new(session, args.show, false);
    let (site, walls) = r.in_order(&args.items);

    let k = args.px_per_m * MM;
    let frame = args.frame.map(|v| v * MM);
    let on = |p: &[f64; 2]| {
        [
            frame[0] / 2.0 + (p[0] - args.centre[0]) * k,
            frame[1] / 2.0 + (p[1] - args.centre[1]) * k,
        ]
    };
    // The placer measures by the text itself, so a name goes to it in capitals, as it is drawn,
    // and comes back as the person wrote it.
    let mut names = BTreeMap::new();
    let mut widths = BTreeMap::new();
    let mut unmeasured = BTreeSet::new();
    let items: Vec<AnnotatedItem> = site
        .into_iter()
        .map(|i| {
            let name = i.own_name.or_else(|| i.name.map(str::to_string));
            let drawn = name.as_ref().map(|n| n.to_uppercase());
            let figure = i.figures.join(", ");
            for text in drawn.iter().chain([&figure]).filter(|t| !t.is_empty()) {
                match args.widths.get(text) {
                    Some(w) => {
                        widths.insert(text.clone(), w * MM);
                    }
                    None => {
                        unmeasured.insert(text.clone());
                    }
                }
            }
            if let Some(n) = name {
                names.insert(i.id.clone(), n);
            }
            AnnotatedItem {
                id: i.id,
                place: i.place,
                outline: i.outline.iter().map(on).collect(),
                name: drawn,
                figure,
            }
        })
        .collect();
    if !unmeasured.is_empty() {
        return Ok(PlanLabels {
            unmeasured: unmeasured.into_iter().collect(),
            labels: Vec::new(),
            key: Vec::new(),
            left_out: 0,
        });
    }
    let taken: Vec<[f64; 4]> = args
        .taken
        .iter()
        .filter(|t| t.iter().all(|v| v.is_finite()))
        .map(|[l, t, r, b]| [l * MM, r * MM, frame[1] - b * MM, frame[1] - t * MM])
        .collect();
    let mut lines = Vec::new();
    for o in r.site_lines().into_iter().chain(walls) {
        lines.extend((0..o.len()).map(|i| [on(&o[i]), on(&o[(i + 1) % o.len()])]));
    }
    let options = Options {
        line_mm: args.line * MM,
        widths,
        ..Options::default()
    };
    let made = annotate(&items, &lines, &taken, frame, &options);
    Ok(PlanLabels {
        unmeasured: Vec::new(),
        labels: made
            .labels
            .into_iter()
            .map(|l| {
                let [x0, x1, y0, y1] = l.room;
                PlanLabel {
                    name: names.get(&l.item).cloned(),
                    item: l.item,
                    figure: l.figure,
                    marker: l.marker,
                    room: [x0 / MM, (frame[1] - y1) / MM, x1 / MM, (frame[1] - y0) / MM],
                }
            })
            .collect(),
        key: made
            .key
            .into_iter()
            .map(|k| PlanLabelKey {
                marker: k.marker,
                name: names.get(&k.item).cloned(),
                item: k.item,
                figure: k.figure,
            })
            .collect(),
        left_out: made.left_out,
    })
}
