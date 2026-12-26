//! What the engine needs to know about a site and its blocks.

use crate::format::AreaClass;
use serde::{Deserialize, Serialize};

/// The role of a plot edge (B0.6 section 5).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
// Named apart from the model's edge role in the boundary's schema (B0.6 module D).
#[cfg_attr(feature = "schema", schemars(rename = "RuleEdgeRole"))]
#[serde(rename_all = "snake_case")]
pub enum Role {
    /// Faces a road. A corner plot has two fronts.
    Front,
    /// Most nearly opposite the longest front.
    Rear,
    /// Every other edge.
    Side,
}

/// What the rules need to know about one edge of the plot.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct EdgeFacts {
    /// The edge's role.
    pub role: Role,
    /// The width of the road the edge faces, m.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub road_width: Option<f64>,
    /// For a side edge: takes the sheet's side 2 setback (`setback.side_2`). An unmarked side
    /// takes side 1, the larger in the UP tables (D-147 item 5).
    #[serde(default)]
    pub side_two: bool,
}

/// A site: the plot and the facts the rules need.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Site {
    /// The plot's outline, `[x, y, bulge]` per vertex, m, counter-clockwise; edge `i` runs
    /// from vertex `i` to vertex `i + 1`.
    pub outline: Vec<[f64; 3]>,
    /// One entry per edge, in the same order.
    pub edges: Vec<EdgeFacts>,
    /// Built-up or non-built-up area under the master plan, where known.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub area_class: Option<AreaClass>,
    /// The building's height, m, where a value depends on it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub building_height: Option<f64>,
    /// The circle rate set by the District Magistrate, ₹ per m², for the purchasable FAR
    /// charge (UP bye-laws 2025 § 9.2.5).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub circle_rate: Option<f64>,
    /// The corners a person split or joined by hand (B0.27 R6).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub bends: Vec<BendRead>,
    /// The front is marked and the rear is not clear from the outline (B0.27 R2): no envelope
    /// until a person marks it.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub rear_unclear: bool,
}

/// How a person reads a corner of the plot: one side there, or a new one.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BendRead {
    /// The corner, counted from 0.
    pub vertex: usize,
    /// One side there.
    pub joined: bool,
}

/// A block of the design, as the checks need it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Block {
    /// The footprint, `[x, y, bulge]` per vertex, m.
    pub footprint: Vec<[f64; 3]>,
    /// Height above the datum, m.
    pub height: f64,
    /// The floor area that counts towards the floor area ratio, m².
    pub floor_area: f64,
}
