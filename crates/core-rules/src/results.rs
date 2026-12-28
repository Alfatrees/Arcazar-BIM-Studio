//! What the engine gives back. Every result carries its trace: the values it used, each
//! with clause, source and status. A result that used an unverified value is unverified.

use crate::error::RuleError;
use crate::format::{Amount, Assurance, ByAnswer, Guidance, Status};
use serde::{Deserialize, Serialize};

/// The outcome of a check (plan § 9.2). Results never say "compliant" or a bare "pass".
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Outcome {
    /// No breach found, with no obligation.
    Pass,
    /// Allowed, subject to the listed obligations.
    PassWithConditions,
    /// A breach: the margin and the clause are given.
    Fail,
    /// An input is missing or no rule applies: the reason names it.
    NotComputable,
    /// Two rules give different answers for the same thing (plan § 9.2). Not produced in
    /// B0.6: rules that can conflict arrive with the 21 parts of the law in B1.3.
    Conflict,
    /// An answer that depends on itself did not settle (plan § 9.2). Not produced in B0.6,
    /// for the same reason.
    NotConvergent,
}

/// One value a result used.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Used {
    /// The value's key.
    pub key: String,
    /// The table row used, counted from 0; `None` for a single value.
    pub row: Option<usize>,
    /// The value used.
    pub value: Amount,
    /// Its clause.
    pub clause: String,
    /// Its source's identifier: the row's own, or the value's.
    pub source: String,
    /// The source that changed when or where the row applies, if one did (B0.20).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub amended_by: Option<String>,
    /// What the figure depends on that the application cannot see (B0.22).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub condition: Option<String>,
    /// Its status in the sheet. Where `by_answer` stands, the figure is the answer's and not
    /// the sheet's, so it is neither unverified nor verified.
    pub status: Status,
    /// The person's answer the figure rests on (B0.27 R13).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub by_answer: Option<ByAnswer>,
    /// Its assurance.
    pub assurance: Assurance,
    /// A figure given beside it as guidance only, such as the NBCS 2026 value (FO-1, R32).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub guidance: Option<Guidance>,
}

/// The values a result used, and whether any of them is unverified.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Trace {
    /// The values used, in the order used.
    pub used: Vec<Used>,
    /// True when any value used is unverified.
    pub unverified: bool,
    /// Notes to the result, such as "not checked: notes to clause 3.2.4.1 Note-2".
    pub notes: Vec<String>,
}

impl Used {
    /// True for a figure of the sheet that nobody has checked.
    #[must_use]
    pub fn is_unverified(&self) -> bool {
        self.status == Status::Unverified && self.by_answer.is_none()
    }
}

impl Trace {
    /// True when any value used rests on a person's answer (B0.27 R13).
    #[must_use]
    pub fn answered(&self) -> bool {
        self.used.iter().any(|u| u.by_answer.is_some())
    }
}

/// The value in force for one key on this site.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Resolved {
    /// The key.
    pub key: String,
    /// The value, or `None` with the reason.
    pub value: Option<Amount>,
    /// Why there is no value: no rule, or a fact needed.
    pub reason: Option<RuleError>,
    /// The value used.
    pub trace: Trace,
}

/// A figure: a number in its unit, or a word such as `no_restriction`, with its trace.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Figure {
    /// The figure, or `None` with the reason.
    pub value: Option<Amount>,
    /// Why there is no figure.
    pub reason: Option<RuleError>,
    /// The values used.
    pub trace: Trace,
}

/// The buildable shape: the plot with each edge moved in by its setback.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Envelope {
    /// Outlines of the buildable regions, `[x, y, bulge]` per vertex, m.
    pub outlines: Vec<Vec<[f64; 3]>>,
    /// Its area, m².
    pub area: f64,
    /// The setback applied to each plot edge, m, in edge order.
    pub setbacks: Vec<f64>,
    /// The values used.
    pub trace: Trace,
}

/// The permissible figures for the site.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Permissible {
    /// Floor area allowed at the base floor area ratio, m².
    pub base_floor_area: Figure,
    /// Floor area allowed at the maximum floor area ratio (with purchasable FAR), m².
    pub max_floor_area: Figure,
    /// Ground coverage allowed, m².
    pub coverage_area: Figure,
    /// Height allowed, m, or `no_restriction`.
    pub height: Figure,
}

/// The kind of an obligation that a `pass_with_conditions` result carries.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum ObligationKind {
    /// A charge to pay.
    Fee,
    /// A body's permission.
    Approval,
    /// A site fact the permission depends on.
    SiteCondition,
}

/// An obligation of a `pass_with_conditions` result.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Obligation {
    /// Its kind.
    pub kind: ObligationKind,
    /// What it is, in plain words.
    pub text: String,
    /// Its clause.
    pub clause: String,
    /// The amount of a fee, ₹, unrounded.
    pub amount: Option<f64>,
    /// For a site condition: whether the site meets it.
    pub met: Option<bool>,
}

/// A limit checked against the design.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct LimitCheck {
    /// What the design uses, in the limit's unit.
    pub used: f64,
    /// The limit, or `None` where there is none or it could not be computed.
    pub limit: Option<f64>,
    /// The limit as a share of the plot, for the ground coverage; none for a height (B0.27).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ratio: Option<f64>,
    /// The outcome.
    pub outcome: Outcome,
    /// Why it could not be computed, or the note on an unlimited value.
    pub reason: Option<RuleError>,
    /// The values used.
    pub trace: Trace,
}

/// The floor area ratio check, with purchasable FAR.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct FarCheck {
    /// The design's floor area, m².
    pub used: f64,
    /// Allowed at the base ratio, m².
    pub base: Option<f64>,
    /// Allowed at the maximum ratio, m².
    pub max: Option<f64>,
    /// The design's floor area as a ratio of the plot: the FAR it uses (B0.26).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub used_ratio: Option<f64>,
    /// The base as a ratio of the plot: for a table worked in slices, that of this plot (B0.27).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub base_ratio: Option<f64>,
    /// The maximum as a ratio of the plot.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub max_ratio: Option<f64>,
    /// Floor area above the base, m²; purchasable where allowed.
    pub purchasable: f64,
    /// The charge for it, ₹, unrounded (UP bye-laws 2025 § 9.2.5: C = Le × Rc × P).
    pub charge: Option<f64>,
    /// The outcome.
    pub outcome: Outcome,
    /// The obligations of a `pass_with_conditions` outcome.
    pub obligations: Vec<Obligation>,
    /// Why it could not be computed.
    pub reason: Option<RuleError>,
    /// The values used.
    pub trace: Trace,
}

/// One block against the envelope.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct BlockCheck {
    /// The block's index in the input.
    pub index: usize,
    /// Area of its footprint outside the envelope, m².
    pub area_outside: f64,
    /// `pass` when inside, `fail` when not, `not_computable` without an envelope.
    pub outcome: Outcome,
}

/// Whether the bye-law lets the use stand on this plot and road (B0.22 R3).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Permitted {
    /// The plot and the road meet every need the sheet holds.
    Permitted,
    /// The plot or the road does not meet one.
    NotPermitted,
    /// A fact or a rule is missing, or the need is met only on a condition.
    NotKnown,
}

/// One need of the use: the least or the greatest plot, or the least road.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Need {
    /// `plot.min_area`, `plot.max_area` or `road.min_width`.
    pub key: String,
    /// The limit, m² or m; none where the bye-law sets none, or it is not known.
    pub limit: Option<f64>,
    /// The plot's area or the road's width.
    pub actual: Option<f64>,
    /// Whether it is met; none when that cannot be said.
    pub met: Option<bool>,
    /// What it is met on, in plain words, which the application cannot see.
    pub condition: Option<String>,
    /// Its clause.
    pub clause: Option<String>,
    /// Why it is not known.
    pub reason: Option<RuleError>,
}

/// Whether the use is permitted here, with each need.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Permission {
    /// The answer.
    pub outcome: Permitted,
    /// The needs it rests on, in a fixed order.
    pub needs: Vec<Need>,
    /// The values used.
    pub trace: Trace,
}

/// Every check of the site and its blocks. Advice only: nothing is refused.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SiteCheck {
    /// Whether the use is permitted on this plot and road.
    pub permission: Permission,
    /// Each block against the envelope.
    pub blocks: Vec<BlockCheck>,
    /// Why there is no envelope, where there is none.
    pub envelope_reason: Option<RuleError>,
    /// Ground coverage, m².
    pub coverage: LimitCheck,
    /// Floor area ratio, as floor area, m².
    pub far: FarCheck,
    /// Height, m.
    pub height: LimitCheck,
}

/// A room minimum for a room type.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RoomMinimum {
    /// Minimum area, m², where the sheet gives one.
    pub area: Option<f64>,
    /// Minimum width, m, where the sheet gives one.
    pub width: Option<f64>,
    /// "No rule found" when the sheet has neither.
    pub reason: Option<RuleError>,
    /// The values used, with clause and status.
    pub trace: Trace,
}
