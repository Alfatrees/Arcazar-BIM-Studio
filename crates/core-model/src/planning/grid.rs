//! Column conflicts (R5), grid proposals (R6) and snapping (R7).

use geom2d::math::{cos, dist, sin};
use geom2d::tolerance::LENGTH;
use geom2d::{Containment, Outline, Point2, Vertex};
use serde::{Deserialize, Serialize};

use super::{GridIn, LayoutIn, Severity, invalid, length_ok, place};
use crate::catalogue::Catalogue;
use crate::error::ModelError;
use crate::geom;
use crate::grid::{Axis, labels};
use crate::object::VertexArr;
use crate::programme::{Programme, Size};
use crate::templates::GridRange;

/// How far an edge may be from a place to snap to it: one 300 mm planning module.
pub const SNAP_DISTANCE: f64 = 0.3;

/// A column that would stand inside a space that keeps columns out.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Conflict {
    /// The space.
    pub space: String,
    /// The grid crossing, such as `C-3`: the line along, then the line across.
    pub grid: String,
    /// Where the crossing is, site metres.
    pub point: [f64; 2],
    /// How far inside the space's outline it stands, metres.
    pub distance: f64,
    /// From the space type's column-free need.
    pub severity: Severity,
    /// "Column at grid C-3 stands inside Bedroom 2, 1.2 m from its edge".
    pub message: String,
}

/// One proposed grid: a bay width each way and how well it fits.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Proposal {
    /// Bay width across, metres, on the 300 mm module.
    pub across: f64,
    /// Bay width along, metres.
    pub along: f64,
    /// Spaces that must be free of columns and fit one bay, walls included.
    pub fitted: u32,
    /// Spaces that must be free of columns, in all.
    pub required: u32,
    /// Bay area not used by the fitted spaces, m².
    pub area_lost: f64,
    /// What is left over when the footprint is cut into whole bays, metres; 0 without one.
    pub remainder: f64,
}

/// Where an edge goes.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Snapped {
    /// The edge's new place, site metres.
    pub at: f64,
    /// What it snapped to, or `None` when it stays.
    pub to: Option<String>,
}

/// Line positions from the origin, and the labels, checked.
struct Lines {
    xs: Vec<f64>,
    ys: Vec<f64>,
    la: Vec<String>,
    lb: Vec<String>,
}

fn lines(g: &GridIn) -> Result<Lines, ModelError> {
    let pos = |bays: &[f64], what: &str| -> Result<Vec<f64>, ModelError> {
        if bays.is_empty() {
            return Err(invalid(&format!("the grid has no bays {what}")));
        }
        let mut at = vec![0.0];
        let mut x = 0.0;
        for b in bays {
            if !(b.is_finite() && *b > LENGTH) {
                return Err(invalid(&format!("a grid bay {what} of {b} m cannot be")));
            }
            x += b;
            at.push(x);
        }
        Ok(at)
    };
    for v in g.origin.iter().chain(std::iter::once(&g.rotation)) {
        if !v.is_finite() {
            return Err(invalid("the grid's origin and turn must be numbers"));
        }
    }
    let (xs, ys) = (pos(&g.across, "across")?, pos(&g.along, "along")?);
    let pick = |given: &Vec<String>, first: &str, n: usize| {
        if given.len() == n {
            given.clone()
        } else {
            labels(first, n, true)
        }
    };
    Ok(Lines {
        la: pick(&g.labels_across, "1", xs.len()),
        lb: pick(&g.labels_along, "A", ys.len()),
        xs,
        ys,
    })
}

/// Every grid crossing more than half the wall plus half the column's narrower side inside a
/// space whose type keeps columns out (D-102 item 5). `allowed` types are not counted.
///
/// # Errors
///
/// `core.planning.invalid_input` for an outline that is not one loop, an unknown type, a bay
/// of 0 m or less, or a wall or column size that cannot be.
pub fn conflicts(
    c: &Catalogue,
    layout: &LayoutIn,
    grid: &GridIn,
    wall: f64,
    column: [f64; 2],
) -> Result<Vec<Conflict>, ModelError> {
    let placed = place(c, &layout.spaces)?;
    let l = lines(grid)?;
    length_ok(wall, "a wall of")?;
    for c in column {
        if !(c.is_finite() && c > 0.0) {
            return Err(invalid(&format!("a column side of {c} m cannot be")));
        }
    }
    let reach = wall / 2.0 + column[0].min(column[1]) / 2.0;
    let (c, s) = (cos(grid.rotation), sin(grid.rotation));
    let mut out = Vec::new();
    for p in &placed {
        let severity = match p.kind.column_free.as_str() {
            "required" => Severity::Required,
            "preferred" => Severity::Preferred,
            _ => continue,
        };
        for (y, lb) in l.ys.iter().zip(&l.lb) {
            for (x, la) in l.xs.iter().zip(&l.la) {
                let pt = Point2::new(
                    grid.origin[0] + x * c - y * s,
                    grid.origin[1] + x * s + y * c,
                );
                if geom2d::contains_point(&p.shape, pt) != Containment::Inside {
                    continue;
                }
                let d = geom2d::distance(pt, &p.shape);
                if d <= reach + LENGTH {
                    continue;
                }
                let grid = format!("{lb}-{la}");
                out.push(Conflict {
                    message: format!(
                        "Column at grid {grid} stands inside {}, {d:.1} m from its edge",
                        p.input.name
                    ),
                    space: p.input.id.clone(),
                    grid,
                    point: [pt.x, pt.y],
                    distance: d,
                    severity,
                });
            }
        }
    }
    Ok(out)
}

/// Bay widths on the 300 mm module within a range: tenths of a metre, exact in decimal.
fn spacings(range: GridRange) -> Vec<f64> {
    let (lo, hi) = match range {
        GridRange::Residential => (30, 54),
        GridRange::Office => (60, 90),
        GridRange::Parking => (75, 84),
    };
    (lo..=hi)
        .step_by(3)
        .map(|tenths| f64::from(tenths) / 10.0)
        .collect()
}

/// Ranked grids for a programme: every pair of bay widths on 300 mm in the range, ranked by
/// the spaces that must be free of columns and fit one bay (room plus one wall, either way
/// round), then the bay area they leave unused, then the footprint's remainder, then the
/// smaller widths (D-102 item 9). The same every run. The first five are returned.
///
/// # Errors
///
/// `core.planning.invalid_input` for a wall or footprint size that cannot be, or a row whose
/// type or size the library does not have.
pub fn propose(
    c: &Catalogue,
    programme: &Programme,
    range: GridRange,
    footprint: Option<[f64; 2]>,
    wall: f64,
) -> Result<Vec<Proposal>, ModelError> {
    length_ok(wall, "a wall of")?;
    if let Some([w, d]) = footprint
        && !(w.is_finite() && d.is_finite() && w > LENGTH && d > LENGTH)
    {
        return Err(invalid(&format!("a footprint of {w} by {d} m cannot be")));
    }
    let mut rooms = Vec::new();
    for r in &programme.rows {
        let kind = c
            .space_type(&r.space_type)
            .ok_or_else(|| invalid(&format!("{} is not a space type", r.space_type)))?;
        if kind.column_free != "required" {
            continue;
        }
        let (w, d) = match &r.size {
            Size::Given([w, d]) => (*w, *d),
            // Only so every size form is matched (B0.18 T1): an own room is taken as a
            // square of its area. The totals of own rows are set by core.planning (B0.18 T2).
            Size::Area { area } => (area.sqrt(), area.sqrt()),
            Size::Preset(p) => kind
                .presets
                .get(p)
                .map(|[w, d]| (*w, *d))
                .ok_or_else(|| invalid(&format!("{} has no size {p}", r.space_type)))?,
        };
        rooms.push((w + wall, d + wall, r.count));
    }
    let required = rooms.iter().map(|r| r.2).sum();
    let left = |len: f64, bay: f64| {
        let n = ((len + LENGTH) / bay).floor();
        (len - n * bay).max(0.0)
    };
    let sizes = spacings(range);
    let mut out = Vec::new();
    for &sx in &sizes {
        for &sy in &sizes {
            let (mut fitted, mut lost) = (0u32, 0.0);
            for &(w, d, n) in &rooms {
                let fits = (w <= sx + LENGTH && d <= sy + LENGTH)
                    || (d <= sx + LENGTH && w <= sy + LENGTH);
                if fits {
                    fitted += n;
                    lost += f64::from(n) * (sx * sy - w * d);
                }
            }
            let remainder = footprint.map_or(0.0, |[w, d]| left(w, sx) + left(d, sy));
            out.push(Proposal {
                across: sx,
                along: sy,
                fitted,
                required,
                area_lost: lost,
                remainder,
            });
        }
    }
    out.sort_by(|a, b| {
        b.fitted
            .cmp(&a.fitted)
            .then(a.area_lost.total_cmp(&b.area_lost))
            .then(a.remainder.total_cmp(&b.remainder))
            .then(a.across.total_cmp(&b.across))
            .then(a.along.total_cmp(&b.along))
    });
    out.truncate(5);
    Ok(out)
}

/// Which way from an edge the room it bounds lies (B0.18 T22, fault F14): towards the higher
/// x (or y), as the west or south edge of a room drawn corner to corner, or the lower, as its
/// east or north edge.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Inside {
    /// The room lies towards the higher x (or y).
    Higher,
    /// The room lies towards the lower x (or y).
    Lower,
}

/// The edge of a room being drawn corner to corner (B0.18 T22, fault F14): which way the room
/// lies from it, and its extent along the other axis (its lowest and highest y for an edge
/// across, x for an edge along), site metres.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct RoomEdge {
    /// Which way the room lies.
    pub inside: Inside,
    /// The edge's extent along the other axis.
    pub span: [f64; 2],
}

/// The places an edge running square to `axis` may snap to: half a wall off each grid line,
/// either side, and the straight edges of the spaces other than `exclude`. For the edge of a
/// room being drawn (`room`), a grid line offers only the wall face on the room's side, and
/// another space's edge is offered only where it runs beside this edge (overlapping its span
/// by more than the core's `LENGTH`), as a shared edge would.
fn snap_places(
    placed: &[super::Placed<'_>],
    l: &Lines,
    grid: &GridIn,
    axis: Axis,
    wall: f64,
    exclude: Option<&str>,
    room: Option<RoomEdge>,
) -> Vec<(f64, String)> {
    let (base, offsets, names) = match axis {
        Axis::Across => (grid.origin[0], &l.xs, &l.la),
        Axis::Along => (grid.origin[1], &l.ys, &l.lb),
    };
    let sides: &[f64] = match room.map(|r| r.inside) {
        None => &[-1.0, 1.0],
        Some(Inside::Higher) => &[1.0],
        Some(Inside::Lower) => &[-1.0],
    };
    let beside = |lo: f64, hi: f64| {
        room.is_none_or(|r| {
            let (a, b) = (r.span[0].min(r.span[1]), r.span[0].max(r.span[1]));
            hi.min(b) - lo.max(a) > LENGTH
        })
    };
    let lines_at: Vec<f64> = offsets.iter().map(|o| base + o).collect();
    // An edge across a grid line from the room, within half a wall of it, is the far face of
    // that line's wall: never a place for the drawn room's edge (review of B0.18 T22, F14).
    let across_a_wall = |e: f64| {
        room.is_some_and(|r| {
            lines_at.iter().any(|l| match r.inside {
                Inside::Higher => e < *l && *l - e <= wall / 2.0 + LENGTH,
                Inside::Lower => e > *l && e - *l <= wall / 2.0 + LENGTH,
            })
        })
    };
    let mut places: Vec<(f64, String)> = Vec::new();
    for (o, name) in offsets.iter().zip(names) {
        for side in sides {
            places.push((
                base + o + side * wall / 2.0,
                format!("half a wall off grid {name}"),
            ));
        }
    }
    for p in placed
        .iter()
        .filter(|p| Some(p.input.id.as_str()) != exclude)
    {
        for e in p.shape.edges() {
            let (a, b, c, d) = match axis {
                Axis::Across => (e.start.x, e.end.x, e.start.y, e.end.y),
                Axis::Along => (e.start.y, e.end.y, e.start.x, e.end.x),
            };
            if e.bulge == 0.0
                && (a - b).abs() <= LENGTH
                && beside(c.min(d), c.max(d))
                && !across_a_wall(a)
            {
                places.push((a, format!("the edge of {}", p.input.name)));
            }
        }
    }
    places
}

/// The place nearest `at` within 0.3 m; the lower one when two are as near.
fn nearest(places: &[(f64, String)], at: f64) -> Option<&(f64, String)> {
    places
        .iter()
        .filter(|(x, _)| (x - at).abs() <= SNAP_DISTANCE + LENGTH)
        .min_by(|a, b| {
            (a.0 - at)
                .abs()
                .total_cmp(&(b.0 - at).abs())
                .then(a.0.total_cmp(&b.0))
        })
}

/// Where an edge at `at` (an x for lines across, a y for lines along, site metres) goes: half
/// a wall off the nearest grid line, or onto another space's edge, whichever is nearer within
/// 0.3 m; otherwise it stays. Spaces named `exclude` are left out (the one being drawn). For
/// the edge of a room drawn corner to corner (`room`), a grid line offers only the wall face on
/// the room's side, and another space's edge only where it runs beside this edge, so a room
/// drawn in a bay fills the bay less half a wall at each line, however near the lines its
/// corners were clicked (B0.18 T22, fault F14).
///
/// # Errors
///
/// `core.planning.invalid_input` for bad outlines, bays or wall, or a turned grid (snapping
/// to a turned grid comes later).
#[expect(
    clippy::too_many_arguments,
    reason = "the project's catalogue joins the seven arguments of the planning contract (B0.14)"
)]
pub fn snap(
    c: &Catalogue,
    layout: &LayoutIn,
    grid: &GridIn,
    axis: Axis,
    at: f64,
    wall: f64,
    exclude: Option<&str>,
    room: Option<RoomEdge>,
) -> Result<Snapped, ModelError> {
    let placed = place(c, &layout.spaces)?;
    let l = lines(grid)?;
    length_ok(wall, "a wall of")?;
    if !at.is_finite() {
        return Err(invalid("the edge's place must be a number"));
    }
    if grid.rotation.abs() > geom2d::tolerance::ANGLE {
        return Err(invalid("snapping to a turned grid comes later"));
    }
    if room.is_some_and(|r| !(r.span[0].is_finite() && r.span[1].is_finite())) {
        return Err(invalid("the edge's extent must be a pair of numbers"));
    }
    let places = snap_places(&placed, &l, grid, axis, wall, exclude, room);
    Ok(match nearest(&places, at) {
        Some((x, why)) => Snapped {
            at: *x,
            to: Some(why.clone()),
        },
        None => Snapped { at, to: None },
    })
}

/// What a person holds when dragging a room on the plan (B0.18 T22): the room itself, one of
/// its corners, or one of its sides (from corner `i` to the next).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum DragHandle {
    /// The whole room: every corner moves both ways.
    Move,
    /// Corner `i`: it moves both ways.
    Corner(usize),
    /// The side from corner `i` to the next: both its ends move square to it.
    Side(usize),
}

/// The corners a drag of `handle` moves across (their x) and along (their y). A corner moves
/// each way in which it does not line up with a neighbour, within the core's `LENGTH`. A side
/// moves across when its ends share an x and along when they share a y, within `LENGTH`; a
/// slanting side is not snapped.
fn moved_corners(
    outline: &[VertexArr],
    handle: &DragHandle,
) -> Result<(Vec<usize>, Vec<usize>), ModelError> {
    let n = outline.len();
    let corner = |i: usize| {
        outline
            .get(i)
            .ok_or_else(|| invalid(&format!("the room has no corner {i}")))
    };
    Ok(match *handle {
        DragHandle::Move => ((0..n).collect(), (0..n).collect()),
        DragHandle::Corner(i) => {
            let c = corner(i)?;
            // An axis on which the corner still lines up with a neighbour keeps its side
            // straight: the corner does not snap that way (D-130).
            let (p, q) = (&outline[(i + n - 1) % n], &outline[(i + 1) % n]);
            let free = |k: usize| {
                if (c[k] - p[k]).abs() <= LENGTH || (c[k] - q[k]).abs() <= LENGTH {
                    vec![]
                } else {
                    vec![i]
                }
            };
            (free(0), free(1))
        }
        DragHandle::Side(i) => {
            let (a, j) = (corner(i)?, (i + 1) % n);
            let b = corner(j)?;
            let ends = vec![i, j];
            if (a[0] - b[0]).abs() <= LENGTH {
                (ends, vec![])
            } else if (a[1] - b[1]).abs() <= LENGTH {
                (vec![], ends)
            } else {
                (vec![], vec![])
            }
        }
    })
}

/// How far each arc of the room that bows out reaches past its own ends, as an x (`k` = 0) or
/// a y (`k` = 1): the arc's outermost points across or along (B0.26, backlog 66).
fn outermost(outline: &[VertexArr], k: usize) -> Vec<f64> {
    let room = Outline::new(
        outline
            .iter()
            .map(|v| Vertex::new(v[0], v[1], v[2]))
            .collect(),
    );
    let turn = room.signed_area();
    let on = |p: Point2| if k == 0 { p.x } else { p.y };
    room.edges()
        .filter(|e| e.is_arc() && e.bulge * turn > 0.0)
        .flat_map(|e| {
            let (a, b, reach) = (on(e.start), on(e.end), e.bounds());
            let (lo, hi) = (on(reach.min), on(reach.max));
            let low = (lo < a.min(b) - LENGTH).then_some(lo);
            let high = (hi > a.max(b) + LENGTH).then_some(hi);
            low.into_iter().chain(high)
        })
        .collect()
}

/// The travel along one axis of moved corners at `edges` (one value a corner): each corner is
/// offered the travel onto its nearest place within 0.3 m (as [`snap`] gives it); of those,
/// the one that seats the most corners on a place (within the core's `LENGTH`) wins; when as
/// many, the shorter travel; when as short (within `LENGTH`), the lower one. 0 with no offer.
fn travel(places: &[(f64, String)], edges: &[f64]) -> f64 {
    let seated = |by: f64| {
        edges
            .iter()
            .filter(|e| nearest(places, *e + by).is_some_and(|p| (p.0 - (*e + by)).abs() <= LENGTH))
            .count()
    };
    let mut best: Option<(usize, f64)> = None;
    for e in edges {
        let Some(p) = nearest(places, *e) else {
            continue;
        };
        let by = p.0 - e;
        let n = seated(by);
        let better = best.is_none_or(|(m, b)| {
            let (len, was) = (by.abs(), b.abs());
            n > m || (n == m && (len < was - LENGTH || (len <= was + LENGTH && by < b - LENGTH)))
        });
        if better {
            best = Some((n, by));
        }
    }
    best.map_or(0.0, |(_, by)| by)
}

/// Where a room dragged on the plan lands (B0.18 T22, fault C6): `outline` (`[x, y, bulge]`,
/// site metres) is the room as dropped, `handle` what was held. The corners the handle moves
/// travel together, so a moved room keeps its size: across (x) by one travel and along (y) by
/// another. Each moved corner is offered the travel onto its nearest place within 0.3 m — half
/// a wall off a grid line or another space's straight edge, as [`snap`] gives it, the space
/// `exclude` (the one dragged) left out. When the whole room moves, the outermost points
/// across and along of each arc that bows out are offered a travel as corners are. Of the
/// offers on an axis, the one that seats the most
/// moved corners on a place (within the core's `LENGTH`) wins; when as many, the shorter
/// travel; when as short, the lower (more negative) one. With no offer on an axis it does not
/// travel that way. A side moves only square to itself, across when its ends share an x and
/// along when they share a y (within `LENGTH`); a slanting side does not snap. A corner does
/// not snap in a way in which it still lines up with a neighbour (within `LENGTH`), so a
/// straight side it was dragged along stays straight. Without a grid, on a turned grid
/// (snapping to one comes later), or when the snapped outline would not be a valid shape (the
/// rule of `space.reshape`), the room lands as dropped.
///
/// # Errors
///
/// `core.planning.invalid_input` for an empty outline, a corner that is not a number, a handle
/// naming a corner or side the room does not have, or bad outlines, bays or wall.
pub fn snap_move(
    c: &Catalogue,
    layout: &LayoutIn,
    grid: Option<&GridIn>,
    outline: &[VertexArr],
    handle: &DragHandle,
    wall: f64,
    exclude: Option<&str>,
) -> Result<Vec<VertexArr>, ModelError> {
    if outline.is_empty() {
        return Err(invalid("the room has no corners"));
    }
    if outline
        .iter()
        .any(|v| !(v[0].is_finite() && v[1].is_finite()))
    {
        return Err(invalid("a corner's place must be a number"));
    }
    let (across, along) = moved_corners(outline, handle)?;
    let placed = place(c, &layout.spaces)?;
    length_ok(wall, "a wall of")?;
    let Some(grid) = grid.filter(|g| g.rotation.abs() <= geom2d::tolerance::ANGLE) else {
        return Ok(outline.to_vec());
    };
    let l = lines(grid)?;
    let go = |axis: Axis, corners: &[usize], k: usize| {
        let mut edges: Vec<f64> = corners.iter().map(|&i| outline[i][k]).collect();
        if *handle == DragHandle::Move {
            edges.extend(outermost(outline, k));
        }
        travel(
            &snap_places(&placed, &l, grid, axis, wall, exclude, None),
            &edges,
        )
    };
    let (dx, dy) = (go(Axis::Across, &across, 0), go(Axis::Along, &along, 1));
    let snapped: Vec<VertexArr> = outline
        .iter()
        .enumerate()
        .map(|(i, v)| {
            [
                if across.contains(&i) { v[0] + dx } else { v[0] },
                if along.contains(&i) { v[1] + dy } else { v[1] },
                v[2],
            ]
        })
        .collect();
    // A snap that would leave no shape (by the rule `space.reshape` applies) is not made.
    Ok(if crate::layout::outline_ok(&snapped).is_ok() {
        snapped
    } else {
        outline.to_vec()
    })
}

/// Where a grid starts (B0.18 R7).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct GridStart {
    /// Where the grid starts, site metres: the point clicked, or the corner or edge of the
    /// block it moved onto.
    pub at: [f64; 2],
    /// What it moved onto, "the corner of the element" or "the edge of the element", or `None`
    /// when it stays at the point clicked.
    pub to: Option<String>,
    /// The grid's origin, the crossing of its first lines, site metres: `at`, moved back by
    /// the grid's length along each of its own axes on which `at` lies past the middle of the
    /// block, so that the grid grows from `at` over the block (B0.18 T22, fault F11).
    pub origin: [f64; 2],
}

/// Where a grid clicked at `at` starts on a block whose footprint is `footprint` (`[x, y,
/// bulge]`, site metres): exactly at a corner within 0.3 m; otherwise at the nearest point
/// of an edge within 0.3 m (an arc edge too); otherwise at `at`. The nearest wins. `size` is
/// the grid's length across and along (the sums of its bays, metres) and `rotation` its turn
/// (radians): on each of the grid's own axes it grows from where it starts towards the middle
/// of the block's extent along that axis, so a grid started at any corner lies over the block;
/// at the middle, or with a length of nought, it grows towards the higher x (or y) of its axes.
///
/// # Errors
///
/// `core.planning.invalid_input` for a footprint that is not one simple loop, or a point
/// that is not a pair of numbers.
pub fn grid_start(
    footprint: &[VertexArr],
    at: [f64; 2],
    size: [f64; 2],
    rotation: f64,
) -> Result<GridStart, ModelError> {
    if !(at[0].is_finite() && at[1].is_finite()) {
        return Err(invalid("the grid's start must be a pair of numbers"));
    }
    if !(size[0].is_finite() && size[1].is_finite() && rotation.is_finite()) {
        return Err(invalid("the grid's length and turn must be numbers"));
    }
    let shape = geom::outline_shape(footprint).map_err(|e| invalid(&e.message))?;
    let p = Point2::new(at[0], at[1]);
    let within = SNAP_DISTANCE + LENGTH;
    let nearest = |points: Vec<Point2>| {
        points
            .into_iter()
            .map(|q| (dist(p, q), q))
            .filter(|(d, _)| *d <= within)
            .min_by(|a, b| a.0.total_cmp(&b.0))
            .map(|(_, q)| q)
    };
    let corner = nearest(shape.edges().map(|e| e.start).collect());
    let (q, to) = match corner {
        Some(q) => (q, Some("the corner of the element")),
        None => match nearest(shape.edges().map(|e| e.closest_point(p)).collect()) {
            Some(q) => (q, Some("the edge of the element")),
            None => (p, None),
        },
    };
    // The grid's own axes: across (u) and along (v), turned by `rotation`.
    let axes = [
        [cos(rotation), sin(rotation)],
        [-sin(rotation), cos(rotation)],
    ];
    let on = |k: usize, x: f64, y: f64| x * axes[k][0] + y * axes[k][1];
    let back = |k: usize| {
        let (lo, hi) = footprint
            .iter()
            .fold((f64::INFINITY, f64::NEG_INFINITY), |(lo, hi), v| {
                let t = on(k, v[0], v[1]);
                (lo.min(t), hi.max(t))
            });
        if on(k, q.x, q.y) > f64::midpoint(lo, hi) + LENGTH {
            size[k]
        } else {
            0.0
        }
    };
    let (bu, bv) = (back(0), back(1));
    Ok(GridStart {
        at: [q.x, q.y],
        to: to.map(str::to_string),
        origin: [
            q.x - bu * axes[0][0] - bv * axes[1][0],
            q.y - bu * axes[0][1] - bv * axes[1][1],
        ],
    })
}
