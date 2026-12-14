//! Column conflicts (R5), grid proposals (R6) and snapping (R7).

use geom2d::math::{cos, dist, sin};
use geom2d::tolerance::LENGTH;
use geom2d::{Containment, Point2};
use serde::{Deserialize, Serialize};

use super::{GridIn, LayoutIn, Severity, invalid, length_ok, place};
use crate::catalogue::catalogue;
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
    layout: &LayoutIn,
    grid: &GridIn,
    wall: f64,
    column: [f64; 2],
) -> Result<Vec<Conflict>, ModelError> {
    let placed = place(&layout.spaces)?;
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
        let kind = catalogue()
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
        let n = (len / bay + 1e-9).floor();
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

/// Where an edge at `at` (an x for lines across, a y for lines along, site metres) goes: half
/// a wall off the nearest grid line, or onto another space's edge, whichever is nearer within
/// 0.3 m; otherwise it stays. Spaces named `exclude` are left out (the one being drawn).
///
/// # Errors
///
/// `core.planning.invalid_input` for bad outlines, bays or wall, or a turned grid (snapping
/// to a turned grid comes later).
pub fn snap(
    layout: &LayoutIn,
    grid: &GridIn,
    axis: Axis,
    at: f64,
    wall: f64,
    exclude: Option<&str>,
) -> Result<Snapped, ModelError> {
    let placed = place(&layout.spaces)?;
    let l = lines(grid)?;
    length_ok(wall, "a wall of")?;
    if !at.is_finite() {
        return Err(invalid("the edge's place must be a number"));
    }
    if grid.rotation.abs() > 1e-12 {
        return Err(invalid("snapping to a turned grid comes later"));
    }
    let (base, offsets, names) = match axis {
        Axis::Across => (grid.origin[0], &l.xs, &l.la),
        Axis::Along => (grid.origin[1], &l.ys, &l.lb),
    };
    let mut places: Vec<(f64, String)> = Vec::new();
    for (o, name) in offsets.iter().zip(names) {
        for side in [-1.0, 1.0] {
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
            let (a, b) = match axis {
                Axis::Across => (e.start.x, e.end.x),
                Axis::Along => (e.start.y, e.end.y),
            };
            if e.bulge == 0.0 && (a - b).abs() <= LENGTH {
                places.push((a, format!("the edge of {}", p.input.name)));
            }
        }
    }
    let best = places
        .into_iter()
        .filter(|(x, _)| (x - at).abs() <= SNAP_DISTANCE + LENGTH)
        .min_by(|a, b| {
            (a.0 - at)
                .abs()
                .total_cmp(&(b.0 - at).abs())
                .then(a.0.total_cmp(&b.0))
        });
    Ok(match best {
        Some((x, why)) => Snapped {
            at: x,
            to: Some(why),
        },
        None => Snapped { at, to: None },
    })
}

/// Where a grid starts (B0.18 R7).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct GridStart {
    /// The grid's origin, site metres.
    pub at: [f64; 2],
    /// What it moved onto, "the corner of the block" or "the edge of the block", or `None`
    /// when it stays at the point clicked.
    pub to: Option<String>,
}

/// Where a grid clicked at `at` starts on a block whose footprint is `footprint` (`[x, y,
/// bulge]`, site metres): exactly at a corner within 0.3 m; otherwise at the nearest point
/// of an edge within 0.3 m (an arc edge too); otherwise at `at`. The nearest wins.
///
/// # Errors
///
/// `core.planning.invalid_input` for a footprint that is not one simple loop, or a point
/// that is not a pair of numbers.
pub fn grid_start(footprint: &[VertexArr], at: [f64; 2]) -> Result<GridStart, ModelError> {
    if !(at[0].is_finite() && at[1].is_finite()) {
        return Err(invalid("the grid's start must be a pair of numbers"));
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
        Some(q) => (q, Some("the corner of the block")),
        None => match nearest(shape.edges().map(|e| e.closest_point(p)).collect()) {
            Some(q) => (q, Some("the edge of the block")),
            None => (p, None),
        },
    };
    Ok(GridStart {
        at: [q.x, q.y],
        to: to.map(str::to_string),
    })
}
