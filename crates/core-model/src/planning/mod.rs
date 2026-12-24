//! Planning results computed from the model without changing it (B0.12, module
//! `core.planning`): the programme's totals, the adjacency score, column conflicts, grid
//! proposals, snapping and the five layout checks.
//!
//! Every function takes its input as plain data, so a person or an agent can ask about a grid
//! or a layout before setting it; [`LayoutIn::from_model`] and [`GridIn::from_model`] read
//! the model's own. Lengths are metres, areas m². Bad input is a `core.planning.*` error,
//! never a panic; findings are read-outs that never stop an edit (plan 2.5).

mod checks;
mod comparison;
mod exchange;
mod grid;
mod headings;
mod import;
mod totals;

use serde::{Deserialize, Serialize};

use crate::catalogue::{Catalogue, SpaceType};
use crate::error::{ErrorCode, ModelError};
use crate::geom;
use crate::id::ObjectId;
use crate::object::{Body, Footprint, Model, Object, Parent, VertexArr};

pub use checks::{
    Finding, MinimumSource, MinimumUsed, Minimums, PairResult, Passages, Score, WALL,
    adjacency_score, layout_check, layout_check_with, minimum_for, minimums_of, passages,
};
pub use comparison::{
    Compared, ComparedGroup, ComparedRow, Comparison, ComparisonArgs, Stands, TOLERANCE, comparison,
};
pub use exchange::{ChangedRow, Difference, ProgrammeTable, difference, table};
pub use grid::{
    Conflict, DragHandle, GridStart, Inside, Proposal, RoomEdge, Snapped, conflicts, grid_start,
    propose, snap, snap_move,
};
pub use headings::Column;
pub use import::{
    About, Asks, ReadAs, ReadColumn, ReadNote, ReadRow, ReadTable, ReadTableArgs, ReadTotal,
    RowAnswer, SETTINGS_SHEET, TypeOffer, read_table,
};
pub use totals::{
    ProgrammeOut, RowPlaced, RowTotal, Totals, from_template, known_storey, placed, placed_rows,
    totals, totals_placed,
};

/// How much a finding matters, from the space type's need or the check's kind.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum Severity {
    /// The type requires it.
    Required,
    /// The type prefers it.
    Preferred,
    /// For information.
    Note,
}

/// One space as the planning functions read it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SpaceIn {
    /// Its identity, or any name the caller uses for it.
    pub id: String,
    /// Its name, used in messages.
    pub name: String,
    /// Its space type.
    #[serde(rename = "type")]
    pub space_type: String,
    /// Its outline, `[x, y, bulge]` in site metres.
    pub outline: Vec<VertexArr>,
}

/// One level as the planning functions read it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LayoutIn {
    /// Its spaces.
    pub spaces: Vec<SpaceIn>,
    /// The spaces of the level below, for wet stacking.
    #[serde(default)]
    pub below: Vec<SpaceIn>,
    /// The spaces of the level above, for wet stacking.
    #[serde(default)]
    pub above: Vec<SpaceIn>,
    /// The block's footprint, for daylight: an edge on it is an outside wall.
    #[serde(default)]
    pub footprint: Option<Vec<VertexArr>>,
    /// True above the lowest level: a staircase is then an entrance.
    #[serde(default)]
    pub upper: bool,
}

/// A rectangular grid as the planning functions read it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct GridIn {
    /// Where the first lines meet, site metres.
    pub origin: [f64; 2],
    /// Its turn, radians.
    #[serde(default)]
    pub rotation: f64,
    /// Bay widths across, metres.
    pub across: Vec<f64>,
    /// Bay widths along, metres.
    pub along: Vec<f64>,
    /// Labels of the lines across, one more than the bays; numbers from 1 when empty.
    #[serde(default)]
    pub labels_across: Vec<String>,
    /// Labels of the lines along; letters from A, I and O skipped, when empty.
    #[serde(default)]
    pub labels_along: Vec<String>,
}

impl GridIn {
    /// A grid at `origin`, square to the site, with the usual labels.
    #[must_use]
    pub fn new(origin: [f64; 2], across: Vec<f64>, along: Vec<f64>) -> Self {
        Self {
            origin,
            rotation: 0.0,
            labels_across: Vec::new(),
            labels_along: Vec::new(),
            across,
            along,
        }
    }

    /// The model's grid `id`, with its own labels.
    ///
    /// # Errors
    ///
    /// `core.planning.invalid_input` when `id` is not a grid.
    pub fn from_model(m: &Model, id: &ObjectId) -> Result<Self, ModelError> {
        let lines = m.grid_lines(id).map_err(|e| invalid(&e.message))?;
        let bays = m.grid_bays(id).map_err(|e| invalid(&e.message))?;
        let (origin, rotation) = match m.objects.get(id) {
            Some(Object {
                body: Body::Grid { origin, .. },
                properties,
                ..
            }) => (
                *origin,
                properties
                    .get("arc.grid.rotation")
                    .and_then(|r| r.value.as_f64())
                    .unwrap_or(0.0),
            ),
            _ => return Err(invalid("that is not a grid")),
        };
        let of = |axis: crate::grid::Axis| {
            lines
                .iter()
                .filter(|l| l.axis == axis)
                .map(|l| l.label.clone())
                .collect()
        };
        Ok(Self {
            origin,
            rotation,
            across: bays.across,
            along: bays.along,
            labels_across: of(crate::grid::Axis::Across),
            labels_along: of(crate::grid::Axis::Along),
        })
    }
}

impl LayoutIn {
    /// The model's level `id`: its spaces with an outline and a type, the levels below and
    /// above it in its block, and the block's footprint.
    ///
    /// # Errors
    ///
    /// `core.planning.invalid_input` when `id` is not a level.
    pub fn from_model(m: &Model, id: &ObjectId) -> Result<Self, ModelError> {
        let Some(
            lv @ Object {
                body: Body::Level { .. },
                parent,
                ..
            },
        ) = m.objects.get(id)
        else {
            return Err(invalid("that is not a level"));
        };
        let spaces_of = |level: &ObjectId| -> Vec<SpaceIn> {
            m.objects
                .iter()
                .filter(|(_, o)| o.parent == Parent::Object(level.clone()))
                .filter_map(|(sid, o)| {
                    let Body::Space {
                        name,
                        outline: Some(outline),
                        ..
                    } = &o.body
                    else {
                        return None;
                    };
                    let t = o.properties.get("arc.space.type")?.value.as_str()?;
                    Some(SpaceIn {
                        id: sid.as_str().to_string(),
                        name: name.clone(),
                        space_type: t.to_string(),
                        outline: outline.clone(),
                    })
                })
                .collect()
        };
        let mut levels: Vec<(f64, &ObjectId)> = m
            .objects
            .iter()
            .filter(|(_, o)| o.parent == *parent)
            .filter_map(|(lid, o)| match o.body {
                Body::Level { .. } => Some((above_datum(m, o), lid)),
                _ => None,
            })
            .collect();
        levels.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(b.1)));
        let at = levels.iter().position(|(_, l)| *l == id).unwrap_or(0);
        let below = at
            .checked_sub(1)
            .map(|i| spaces_of(levels[i].1))
            .unwrap_or_default();
        let above = levels
            .get(at + 1)
            .map(|(_, l)| spaces_of(l))
            .unwrap_or_default();
        let footprint = match parent {
            Parent::Object(b) => block_footprint(m, b).ok(),
            Parent::Site => None,
        };
        let here = above_datum(m, lv);
        let lowest = levels.first().map_or(here, |(z, _)| *z);
        Ok(Self {
            spaces: spaces_of(id),
            below,
            above,
            footprint,
            upper: here > lowest,
        })
    }
}

/// The grid of the block the model's level `id` stands on, or `None` when the block has none
/// (B0.18 T22).
///
/// # Errors
///
/// `core.planning.invalid_input` when `id` is not a level.
pub fn level_grid(m: &Model, id: &ObjectId) -> Result<Option<GridIn>, ModelError> {
    let Some(Object {
        body: Body::Level { .. },
        parent,
        ..
    }) = m.objects.get(id)
    else {
        return Err(invalid("that is not a level"));
    };
    m.objects
        .iter()
        .find(|(_, o)| &o.parent == parent && matches!(o.body, Body::Grid { .. }))
        .map(|(gid, _)| GridIn::from_model(m, gid))
        .transpose()
}

/// The turn of block `id`'s grid, radians, as `grid.set` keeps it when the grid is set again;
/// nought when the block has no grid yet (B0.18 T22, review of F11).
///
/// # Errors
///
/// `core.planning.invalid_input` when the grid cannot be read.
pub fn block_grid_rotation(m: &Model, id: &ObjectId) -> Result<f64, ModelError> {
    let parent = Parent::Object(id.clone());
    m.objects
        .iter()
        .find(|(_, o)| o.parent == parent && matches!(o.body, Body::Grid { .. }))
        .map(|(gid, _)| GridIn::from_model(m, gid).map(|g| g.rotation))
        .transpose()
        .map(|r| r.unwrap_or(0.0))
}

/// The footprint of the model's block `id`, `[x, y, bulge]` in site metres: a box's four
/// corners, or a free shape's outline.
///
/// # Errors
///
/// `core.planning.invalid_input` when `id` is not a block.
pub fn block_footprint(m: &Model, id: &ObjectId) -> Result<Vec<VertexArr>, ModelError> {
    match m.objects.get(id).map(|o| &o.body) {
        Some(Body::Block {
            footprint: Footprint::Box(bx),
            ..
        }) => Ok(geom::box_outline(bx)),
        Some(Body::Block {
            footprint: Footprint::Free { outline },
            ..
        }) => Ok(outline.clone()),
        _ => Err(invalid("that is not an element")),
    }
}

/// A level's height above the site datum, metres: a level made with its block (B0.18)
/// stands there already; one added by `level.add` stands above its block's base level.
fn above_datum(m: &Model, level: &Object) -> f64 {
    match (&level.body, &level.parent) {
        (
            Body::Level {
                elevation,
                floor: Some(_),
                ..
            },
            _,
        ) => *elevation,
        (Body::Level { elevation, .. }, Parent::Object(b)) => {
            match m.objects.get(b).map(|o| &o.body) {
                Some(Body::Block { base_level, .. }) => elevation + base_level,
                _ => *elevation,
            }
        }
        (Body::Level { elevation, .. }, Parent::Site) => *elevation,
        _ => 0.0,
    }
}

/// `core.planning.invalid_input`: "The plan has a shape the planning checks cannot read: …".
pub(crate) fn invalid(detail: &str) -> ModelError {
    ModelError::new(
        ErrorCode::InvalidArgument,
        format!("The plan has a shape the planning checks cannot read: {detail}"),
    )
    .with_module_code("core.planning.invalid_input")
}

/// A request that cannot be answered, in its own words.
pub(crate) fn refused(message: impl Into<String>) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message)
        .with_module_code("core.planning.invalid_input")
}

/// A space read for planning: its shape and its type.
pub(crate) struct Placed<'a> {
    pub(crate) input: &'a SpaceIn,
    pub(crate) shape: geom2d::Shape,
    pub(crate) kind: &'a SpaceType,
}

/// Reads spaces, refusing an outline that is not one simple loop or a type not in the library.
pub(crate) fn place<'a>(
    c: &'a Catalogue,
    spaces: &'a [SpaceIn],
) -> Result<Vec<Placed<'a>>, ModelError> {
    spaces
        .iter()
        .map(|s| {
            let shape = geom::outline_shape(&s.outline)
                .map_err(|e| invalid(&format!("{}: {}", s.name, e.message)))?;
            let kind = c
                .space_type(&s.space_type)
                .ok_or_else(|| invalid(&format!("{} is not a space type", s.space_type)))?;
            Ok(Placed {
                input: s,
                shape,
                kind,
            })
        })
        .collect()
}

/// Checks a length is a finite number of at least 0 m.
pub(crate) fn length_ok(v: f64, what: &str) -> Result<(), ModelError> {
    if (0.0..=geom::COORDINATE_LIMIT).contains(&v) {
        Ok(())
    } else {
        Err(invalid(&format!("{what} {v} m cannot be")))
    }
}
