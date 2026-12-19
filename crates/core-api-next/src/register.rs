//! Register rows (B0.11 module B3, `core.api`; R28, D-091): one row per element, built
//! here in the core from the model, its derived values and its levels, so the server stores
//! rows and computes nothing (D-069). The account is stamped by the server (D-091 item 3).

use std::collections::BTreeMap;

use model::catalogue::Catalogue;
use model::lod::{self, Missing, Problem};
use model::{Given, ModelError, Session};
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// The register version of every row (D-091 item 2).
pub const REGISTER_VERSION: u32 = 1;

/// One property of a row.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RowValue {
    /// The value in SI units, `null` when empty.
    pub value: Value,
    /// Who gave it; absent for an empty, computed or design-command value.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub given: Option<Given>,
    /// True when the core computes it.
    pub computed: bool,
}

/// One element's register row, register version 1.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Row {
    /// Always [`REGISTER_VERSION`].
    pub register_version: u32,
    /// The project's identity.
    pub project: String,
    /// The option's identity.
    pub option: String,
    /// `project`, `site` or the object's identity.
    pub element: String,
    /// Its kind, such as `block`.
    pub kind: String,
    /// The parent's identity, or `site`; absent for the project and the site.
    pub parent: Option<String>,
    /// Its name as a person reads it.
    pub name: String,
    /// Its place in the layer tree, from the catalogue, such as `Architecture`.
    pub layer: Option<String>,
    /// The target stage, such as `lod100`.
    pub target_lod: Option<String>,
    /// The highest stage reached.
    pub reached_lod: Option<String>,
    /// What the target still needs, each with its question.
    pub missing: Vec<Missing>,
    /// Properties holding an agent's value no person has confirmed.
    pub proposed: Vec<String>,
    /// Set when the element cannot be assessed.
    pub problem: Option<Problem>,
    /// Every property by identifier.
    pub properties: BTreeMap<String, RowValue>,
    /// The derived values, metres and square metres, by name.
    pub quantities: BTreeMap<String, f64>,
    /// The history position of the last entry that changed the row.
    pub changed_at: u64,
    /// The catalogue version the row was assessed against.
    pub catalogue_version: String,
}

fn exists(s: &Session, element: &str) -> bool {
    matches!(element, "project" | "site") || s.object(element).is_some()
}

/// The row of one element that exists.
///
/// # Errors
///
/// `core.model.unknown_element` when `element` names no element.
pub fn row(s: &Session, c: &Catalogue, element: &str) -> Result<Row, ModelError> {
    let readiness = lod::readiness(s, c, Some(element))?;
    let r = readiness.into_iter().next().ok_or_else(|| {
        ModelError::new(
            model::ErrorCode::UnknownIdentity,
            format!("no element {element}"),
        )
    })?;
    let parent = s.object(element).map(|o| o.parent);
    let layer = c.kind(&r.kind).and_then(|k| k.layer.clone());
    let properties = s
        .properties(element)?
        .into_iter()
        .map(|p| {
            (
                p.id,
                RowValue {
                    value: p.value,
                    given: p.given,
                    computed: p.computed,
                },
            )
        })
        .collect();
    Ok(Row {
        register_version: REGISTER_VERSION,
        project: s.project().as_str().to_string(),
        option: s.option().as_str().to_string(),
        element: r.element,
        kind: r.kind,
        parent,
        name: r.name,
        layer,
        target_lod: r.target,
        reached_lod: r.reached,
        missing: r.missing,
        proposed: r.proposed,
        problem: r.problem,
        properties,
        quantities: s.values(element).into_iter().collect(),
        changed_at: s.changed_at(element),
        catalogue_version: c.catalogue_version.clone(),
    })
}

/// The rows of `elements` that exist, and those that no longer do.
///
/// # Errors
///
/// None in practice: every listed element that exists has a row.
pub fn rows(
    s: &Session,
    c: &Catalogue,
    elements: &[String],
) -> Result<(Vec<Row>, Vec<String>), ModelError> {
    let mut rows = Vec::new();
    let mut removed = Vec::new();
    for e in elements {
        if exists(s, e) {
            rows.push(row(s, c, e)?);
        } else {
            removed.push(e.clone());
        }
    }
    Ok((rows, removed))
}

/// Every element's row: project, site, then the objects in identity order.
///
/// # Errors
///
/// As [`row`].
pub fn all(s: &Session, c: &Catalogue) -> Result<Vec<Row>, ModelError> {
    lod::readiness(s, c, None)?
        .iter()
        .map(|r| row(s, c, &r.element))
        .collect()
}
