//! Errors, each with a `core.rules.` code and a message a person can act on.

use serde::{Deserialize, Serialize};

/// An error of the rule engine.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RuleError {
    /// The code, always starting `core.rules.`.
    pub code: String,
    /// What happened and what to do, in plain words.
    pub message: String,
}

impl RuleError {
    fn new(code: &str, message: String) -> Self {
        Self {
            code: format!("core.rules.{code}"),
            message,
        }
    }

    /// The places file has a fault, or the pin is not a place.
    #[must_use]
    pub fn place_invalid(fault: &str) -> Self {
        Self::new(
            "place_invalid",
            format!("The place cannot be read: {fault}"),
        )
    }

    /// The sheet has a fault at a value.
    #[must_use]
    pub fn sheet_invalid(at: &str, fault: &str) -> Self {
        Self::new(
            "sheet_invalid",
            format!("The rule sheet has a fault at {at}: {fault}"),
        )
    }

    /// No value of the sheet applies to a key for this site.
    #[must_use]
    pub fn no_rule(key: &str) -> Self {
        Self::new(
            "no_rule",
            format!("No rule on this sheet applies to {key} for this site"),
        )
    }

    /// A front edge's road width is needed to apply a key.
    #[must_use]
    pub fn road_width_needed(key: &str) -> Self {
        Self::new(
            "road_width_needed",
            format!("Enter the road width of the front edge to apply {key}"),
        )
    }

    /// The sheet does not say how much can be bought at the purchasable rate (B0.22 R10).
    #[must_use]
    pub fn share_not_stated() -> Self {
        Self::new(
            "share_not_stated",
            "No charge is given: this rule sheet does not say how much of the floor area above \
             the base can be bought at the purchasable rate"
                .to_string(),
        )
    }

    /// Part of the extra floor area is premium, whose charge is not worked out (B0.22 R10).
    #[must_use]
    pub fn premium_charge(most: f64) -> Self {
        Self::new(
            "premium_charge",
            format!(
                "No charge is given: only {most:.2} m² of it can be bought at the purchasable rate, and \
                 the rest is premium floor area at a higher rate that is not worked out here"
            ),
        )
    }

    /// No edge of the plot is marked as facing the road, so no setback can be measured (B0.22).
    #[must_use]
    pub fn front_needed() -> Self {
        Self::new(
            "front_needed",
            "Mark the edge that faces the road, then the buildable area can be worked out"
                .to_string(),
        )
    }

    /// The front is marked and the outline does not show which side is the rear (B0.27 R2).
    #[must_use]
    pub fn rear_needed() -> Self {
        Self::new(
            "rear_needed",
            "The rear side is not clear on this plot. Mark it.".to_string(),
        )
    }

    /// Another site fact is needed to apply a key.
    #[must_use]
    pub fn fact_needed(fact: &str, key: &str) -> Self {
        Self::new("fact_needed", format!("Enter the {fact} to apply {key}"))
    }

    /// No sheet is attached.
    #[must_use]
    pub fn no_sheet() -> Self {
        Self::new(
            "no_sheet",
            "No bye-law governs this project yet".to_string(),
        )
    }

    /// A sheet version is not available.
    #[must_use]
    pub fn version_missing(version: &str) -> Self {
        Self::new(
            "version_missing",
            format!("Version {version} of this sheet is not available"),
        )
    }

    /// The plot cannot be used: its outline or edges are faulty.
    #[must_use]
    pub fn plot_invalid(fault: &str) -> Self {
        Self::new(
            "plot_invalid",
            format!("The plot cannot be used for the rules: {fault}"),
        )
    }

    /// A format-2 rule pack with a fault at `at` (a table or a rule).
    #[must_use]
    pub fn pack_invalid(at: &str, fault: &str) -> Self {
        Self::new(
            "pack_invalid",
            format!("The rule pack has a fault at {at}: {fault}"),
        )
    }

    /// A block whose numbers or footprint cannot be checked; `index` counts from 0.
    #[must_use]
    pub fn block_invalid(index: usize, fault: &str) -> Self {
        Self::new(
            "block_invalid",
            format!("Block {} cannot be checked: {fault}", index + 1),
        )
    }
}

impl std::fmt::Display for RuleError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.code, self.message)
    }
}

impl std::error::Error for RuleError {}
