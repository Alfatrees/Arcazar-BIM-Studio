//! The question `annotations.sheet` (B0.24 R26, R27, R29): the text of the drawing, placed on
//! a sheet at the project's drawing scale and answered in metres on the site. Neither the
//! window nor the zoom is asked for, so neither can change what a label says or where it is.

use std::collections::{BTreeMap, BTreeSet};

use drawing::{SheetItem, Type, letter};
use model::sides::PlotSide;
use model::{Body, ModelError, ObjectId, Role, Session};
use serde::{Deserialize, Serialize};

use crate::annotations::{Item, PlanLabelsShown, Reader};

/// The heights of capitals on a sheet, mm, after ISO 3098.
const HEIGHTS_MM: [f64; 4] = [2.5, 3.5, 5.0, 7.0];
/// The radius of a grid line's bubble, in text heights.
const BUBBLE: f64 = 1.5;

/// Which texts a person wants.
#[derive(Debug, Clone, Copy, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
#[allow(clippy::struct_excessive_bools)]
pub struct SheetTextShown {
    /// The names of elements and rooms.
    pub names: bool,
    /// The width and depth of rooms; the area of a room that is no rectangle.
    pub sizes: bool,
    /// The areas of elements and rooms.
    pub areas: bool,
    /// The heights of elements.
    pub heights: bool,
    /// The sides of the plot: letter, front, length.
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

/// `annotations.sheet`'s arguments.
#[derive(Debug, Clone, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SheetTextArgs {
    /// The height of capitals on the sheet, mm: 2.5, 3.5, 5 or 7.
    pub text_mm: f64,
    /// The width of each word of a name as drawn, for capitals 1 high.
    pub name_widths: BTreeMap<String, f64>,
    /// The width of each line of figures as drawn, for capitals 1 high.
    pub figure_widths: BTreeMap<String, f64>,
    /// The elements and rooms to label.
    pub items: Vec<ObjectId>,
    /// The grids drawn, whose bubbles no label covers.
    pub grids: Vec<ObjectId>,
    /// Which texts are wanted.
    pub show: SheetTextShown,
    /// The scale of the view, when it has one of its own (B0.28 R9); else the project's.
    #[serde(default)]
    pub scale: Option<u32>,
}

/// A text of the drawing.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SheetTextLabel {
    /// Whose it is: an element's or a room's identity, `plot`, `envelope`, `far`, `coverage`,
    /// `plot.edge.<n>` or `setback.<n>`.
    pub item: String,
    /// The lines of its name, in capitals; the whole name for one that stands as a number.
    pub name: Vec<String>,
    /// The lines of its figures. A side's stand on the line of its name.
    pub figures: Vec<String>,
    /// The number drawn in its place, when it had no room.
    pub marker: Option<u32>,
    /// Its middle on the site, m.
    pub at: [f64; 2],
    /// Its box along its lines and across them, m.
    pub size: [f64; 2],
    /// The height of its capitals, m.
    pub height: f64,
    /// The way its lines run, degrees counter-clockwise from the site's x axis.
    pub angle: f64,
}

/// The place of a grid line's bubble.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SheetBubble {
    /// The grid.
    pub grid: ObjectId,
    /// The line's label.
    pub label: String,
    /// Which set of lines it belongs to: both may be numbered from 1.
    pub axis: model::grid::Axis,
    /// Its middle, m.
    pub at: [f64; 2],
}

/// `annotations.sheet`'s answer.
#[derive(Debug, Clone, Serialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SheetText {
    /// The drawing scale: 100 for 1:100.
    pub scale: u32,
    /// Whether the scale is only proposed, from the size of the plot.
    pub proposed: bool,
    /// The scale of the project, which every view without its own has.
    pub project_scale: u32,
    /// Whether that one is only proposed.
    pub project_proposed: bool,
    /// The height of capitals on the site as asked for, m. A label with little room is lower.
    pub height: f64,
    /// The words `name_widths` did not give. While there are any, or any in
    /// `unmeasured_figures`, no label is placed: measure them and ask again.
    pub unmeasured_names: Vec<String>,
    /// The lines `figure_widths` did not give.
    pub unmeasured_figures: Vec<String>,
    /// The labels; those with a number are the key's lines.
    pub labels: Vec<SheetTextLabel>,
    /// Items with no room even for a number.
    pub left_out: u32,
    /// The bubbles of the grids.
    pub bubbles: Vec<SheetBubble>,
    /// The radius of a bubble, m.
    pub bubble_radius: f64,
}

/// The bubbles of a grid: each touches the end of its line from outside.
fn bubbles(session: &Session, id: &ObjectId, radius: f64) -> Vec<SheetBubble> {
    let lines = session.model().grid_lines(id).unwrap_or_default();
    lines
        .into_iter()
        .flat_map(|l| {
            let way = |from: [f64; 2], to: [f64; 2]| {
                let (x, y) = (to[0] - from[0], to[1] - from[1]);
                let long = geom2d::math::norm(geom2d::Point2 { x, y });
                if long > geom2d::tolerance::LENGTH {
                    [x / long, y / long]
                } else {
                    [0.0, 0.0]
                }
            };
            let out = way(l.start, l.end);
            l.bubbles
                .into_iter()
                .map(|b| {
                    let k = if b == l.start { -radius } else { radius };
                    SheetBubble {
                        grid: id.clone(),
                        label: l.label.clone(),
                        axis: l.axis,
                        at: [b[0] + k * out[0], b[1] + k * out[1]],
                    }
                })
                .collect::<Vec<_>>()
        })
        .collect()
}

/// An item of the site as the sheet writes it. A side of the plot stands once, under its first
/// edge's name, with its letter and "front" (B0.27 R1), along its whole length; so does its
/// setback. `None` for what another edge of the side already says.
fn written(sides: &[PlotSide], long: &dyn Fn(f64) -> String, i: Item) -> Option<SheetItem> {
    let edge = |of: &str| {
        let n = i.id.strip_prefix(of)?.parse::<usize>().ok()?;
        sides
            .iter()
            .find(|s| s.edges.contains(&(n - 1)))
            .map(|s| (s, n - 1))
    };
    let whole = |(s, e): (&PlotSide, usize)| s.edges.first() == Some(&e);
    if edge("setback.").is_some_and(|x| !whole(x)) {
        return None;
    }
    let side = edge("plot.edge.");
    if side.is_some_and(|x| !whole(x)) {
        return None;
    }
    let mut outline = i.along.map_or(i.outline, |a| a.to_vec());
    let mut figures = i.figures;
    let name = match side {
        Some((s, _)) => {
            if s.edges.len() > 1 {
                let h = s.length / 2.0;
                let end = |k: f64| [s.at[0] + k * s.along[0], s.at[1] + k * s.along[1]];
                outline = vec![end(-h), end(h)];
                figures = vec![long(s.length)];
            }
            let front = s.role == Some(Role::Front);
            Some(format!("{}{}", s.letter, if front { " FRONT" } else { "" }))
        }
        None => i
            .own_name
            .or_else(|| i.name.map(str::to_string))
            .map(|n| n.to_uppercase()),
    };
    Some(SheetItem {
        id: i.id,
        place: i.place,
        outline,
        name,
        figures,
    })
}

/// A text wider than this many text heights has room on no sheet: it counts as so wide.
const WIDEST: f64 = 10_000.0;

/// The text of the drawing.
///
/// # Errors
///
/// `core.api.bad_request` when the height is no height of a sheet or a width is not a size.
pub(crate) fn sheet(session: &Session, args: &SheetTextArgs) -> Result<SheetText, ModelError> {
    let wide = |w: &f64| w.is_finite() && *w >= 0.0;
    let known = HEIGHTS_MM
        .iter()
        .position(|h| (h - args.text_mm).abs() < geom2d::tolerance::LENGTH);
    let widths = args.name_widths.values().chain(args.figure_widths.values());
    let Some(most) = known.filter(|_| widths.into_iter().all(wide)) else {
        return Err(ModelError::new(
            model::ErrorCode::InvalidArgument,
            "annotations.sheet: the text height must be 2.5, 3.5, 5 or 7 mm, and text widths sizes of 0 or more",
        )
        .with_module_code(crate::BAD_REQUEST));
    };
    let heights: Vec<f64> = HEIGHTS_MM[..=most].iter().rev().copied().collect();
    let (project_scale, project_proposed) = session.model().drawing_scale();
    let (scale, proposed) = match args.scale {
        None => (project_scale, project_proposed),
        Some(own) if model::scale::RANGE.contains(&own) => (own, false),
        Some(own) => {
            return Err(ModelError::new(
                model::ErrorCode::InvalidArgument,
                format!("annotations.sheet: 1:{own} is no drawing scale"),
            )
            .with_module_code(crate::BAD_REQUEST));
        }
    };
    // Metres on the site in a millimetre of the sheet.
    let metres = f64::from(scale) / 1000.0;
    let height = args.text_mm * metres;
    let bubble_radius = BUBBLE * height;

    let s = args.show;
    let shown = PlanLabelsShown {
        names: s.names,
        areas: s.areas,
        heights: s.heights,
        sides: s.sides,
        plot: s.plot,
        envelope: s.envelope,
        setbacks: s.setbacks,
        ratios: s.ratios,
    };
    let r = Reader::new(session, shown, s.sizes);
    let (items, walls) = r.in_order(&args.items);
    let sides = model::sides::sides(session.model()).sides;
    let long = |l: f64| r.text(l, units::Quantity::Length);
    let items: Vec<SheetItem> = items
        .into_iter()
        .filter_map(|i| written(&sides, &long, i))
        .collect();
    let mut out = SheetText {
        scale,
        proposed,
        project_scale,
        project_proposed,
        height,
        unmeasured_names: Vec::new(),
        unmeasured_figures: Vec::new(),
        labels: Vec::new(),
        left_out: 0,
        bubbles: args
            .grids
            .iter()
            .filter(|id| {
                let o = session.model().objects.get(*id);
                o.is_some_and(|o| matches!(o.body, Body::Grid { .. }))
            })
            .flat_map(|id| bubbles(session, id, bubble_radius))
            .collect(),
        bubble_radius,
    };

    // Numbers stand for labels without room, so their digits are asked for with the rest.
    let words: BTreeSet<String> = items
        .iter()
        .flat_map(|i| i.name.iter().flat_map(|n| n.split_whitespace()))
        .map(str::to_string)
        .chain((0..10).map(|d| d.to_string()))
        .collect();
    let lines: BTreeSet<String> = items.iter().flat_map(|i| i.figures.clone()).collect();
    let missing = |all: BTreeSet<String>, given: &BTreeMap<String, f64>| -> Vec<String> {
        all.into_iter().filter(|t| !given.contains_key(t)).collect()
    };
    if !items.is_empty() {
        out.unmeasured_names = missing(words, &args.name_widths);
        out.unmeasured_figures = missing(lines, &args.figure_widths);
    }
    if !(out.unmeasured_names.is_empty() && out.unmeasured_figures.is_empty()) {
        return Ok(out);
    }

    let on = |p: &[f64; 2]| [p[0] / metres, p[1] / metres];
    let items: Vec<SheetItem> = items
        .into_iter()
        .map(|i| SheetItem {
            outline: i.outline.iter().map(on).collect(),
            ..i
        })
        .collect();
    let drawn: Vec<[[f64; 2]; 2]> = r
        .site_lines()
        .into_iter()
        .chain(walls)
        .flat_map(|o| {
            let n = o.len();
            (0..n)
                .map(|k| [on(&o[k]), on(&o[(k + 1) % n])])
                .collect::<Vec<_>>()
        })
        .collect();
    let taken: Vec<([f64; 2], f64)> = out
        .bubbles
        .iter()
        .map(|b| (on(&b.at), bubble_radius / metres))
        .collect();
    let of_digits = |w: &str| -> f64 {
        w.chars()
            .filter_map(|c| args.name_widths.get(c.to_string().as_str()))
            .sum::<f64>()
    };
    let text = Type {
        name: &|w| {
            let known = args.name_widths.get(w).copied();
            known.unwrap_or_else(|| of_digits(w)).min(WIDEST)
        },
        figure: &|f| args.figure_widths.get(f).map_or(0.0, |w| w.min(WIDEST)),
        heights: &heights,
    };
    let made = letter(&items, &drawn, &taken, &text);
    out.left_out = made.left_out;
    out.labels = made
        .labels
        .into_iter()
        .map(|l| SheetTextLabel {
            item: l.item,
            name: l.name,
            figures: l.figures,
            marker: l.marker,
            at: l.at.map(|v| v * metres),
            size: l.size.map(|v| v * metres),
            height: l.height * metres,
            angle: l.angle.to_degrees(),
        })
        .collect();
    Ok(out)
}
