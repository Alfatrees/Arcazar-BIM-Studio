//! `programme.from_template` and the programme's totals (R1).

use serde::{Deserialize, Serialize};

use super::invalid;
use crate::catalogue::catalogue;
use crate::error::ModelError;
use crate::object::{Body, Model};
use crate::programme::{Programme, Row, Size};
use crate::templates::standard;

/// One row's figures.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RowTotal {
    /// The architect's own name for the room, for an own row (B0.18); not written otherwise.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// Its space type.
    #[serde(rename = "type")]
    pub space_type: String,
    /// The type's label.
    pub label: String,
    /// How many.
    pub count: u32,
    /// Clear width of one, metres.
    pub width: f64,
    /// Clear depth of one, metres.
    pub depth: f64,
    /// Area of all of them, m².
    pub area: f64,
    /// True for outdoor spaces, which are not carpet.
    pub outdoor: bool,
    /// The level, when given.
    pub level: Option<String>,
    /// The unit, when given.
    pub unit: Option<String>,
    /// For an own row, read with the model ([`totals_placed`]): the area of the rooms made
    /// from it, m². Not written for template rows (B0.18).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub placed: Option<f64>,
}

/// The programme's figures: carpet is the indoor spaces; circulation is the share added to
/// it; gross is carpet plus circulation; outdoor spaces are listed apart.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Totals {
    /// Each row.
    pub rows: Vec<RowTotal>,
    /// Number of spaces.
    pub spaces: u32,
    /// Carpet area, m².
    pub carpet: f64,
    /// Outdoor area, m².
    pub outdoor: f64,
    /// Circulation, m².
    pub circulation: f64,
    /// Gross area, m².
    pub gross: f64,
}

/// A programme made from a template, with its totals.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ProgrammeOut {
    /// The programme, ready for `programme.set`.
    pub programme: Programme,
    /// Its figures.
    pub totals: Totals,
}

/// The size of one space of a row: its preset from the type, or the size given.
fn size_of(r: &Row) -> Result<(f64, f64), ModelError> {
    match &r.size {
        Size::Given([w, d]) => Ok((*w, *d)),
        // An own room has an area, not a shape: it is shown as a square of that area.
        Size::Area { area } => Ok((area.sqrt(), area.sqrt())),
        Size::Preset(p) => catalogue()
            .space_type(&r.space_type)
            .and_then(|t| t.presets.get(p))
            .map(|[w, d]| (*w, *d))
            .ok_or_else(|| invalid(&format!("{} has no size {p}", r.space_type))),
    }
}

/// The figures of a programme.
///
/// # Errors
///
/// `core.planning.invalid_input` for a row whose type or size the library does not have.
pub fn totals(p: &Programme) -> Result<Totals, ModelError> {
    let mut t = Totals {
        rows: Vec::with_capacity(p.rows.len()),
        spaces: 0,
        carpet: 0.0,
        outdoor: 0.0,
        circulation: 0.0,
        gross: 0.0,
    };
    for r in &p.rows {
        let kind = catalogue()
            .space_type(&r.space_type)
            .ok_or_else(|| invalid(&format!("{} is not a space type", r.space_type)))?;
        let (w, d) = size_of(r)?;
        // An own row requires its area times its count (R6); a template row its width by
        // depth times its count, as before.
        let one = match &r.size {
            Size::Area { area } => *area,
            _ => w * d,
        };
        let area = one * f64::from(r.count);
        let outdoor = kind.zone == "outdoor";
        if outdoor {
            t.outdoor += area;
        } else {
            t.carpet += area;
        }
        t.spaces += r.count;
        t.rows.push(RowTotal {
            name: r.name.clone(),
            space_type: r.space_type.clone(),
            label: kind.label.clone(),
            count: r.count,
            width: w,
            depth: d,
            area,
            outdoor,
            level: r.level.clone(),
            unit: r.unit.clone(),
            placed: None,
        });
    }
    t.circulation = t.carpet * p.circulation;
    t.gross = t.carpet + t.circulation;
    Ok(t)
}

/// The figures of a programme, with each own row counted against the model (R6): its
/// `placed` is the area of the rooms made from it, those whose name and space type are the
/// row's. Template rows are as [`totals`] gives them.
///
/// # Errors
///
/// As [`totals`].
pub fn totals_placed(p: &Programme, m: &Model) -> Result<Totals, ModelError> {
    let mut t = totals(p)?;
    let rooms = drawn(m);
    for (row, out) in p.rows.iter().zip(&mut t.rows) {
        if let (Size::Area { .. }, Some(name)) = (&row.size, &row.name) {
            out.placed = Some(
                rooms
                    .iter()
                    .filter(|(t, n, _)| *t == row.space_type && *n == name.as_str())
                    .map(|(_, _, a)| a)
                    .sum(),
            );
        }
    }
    Ok(t)
}

/// Every drawn room of the model with an outline and a type: its type, its name and its
/// area, m².
fn drawn(m: &Model) -> Vec<(&str, &str, f64)> {
    m.objects
        .iter()
        .filter_map(|(id, o)| {
            let Body::Space {
                name,
                outline: Some(_),
                ..
            } = &o.body
            else {
                return None;
            };
            let t = o.properties.get("arc.space.type")?.value.as_str()?;
            let info = m.space_info(id).ok()?;
            Some((t, name.as_str(), info.area))
        })
        .collect()
}

/// `programme.from_template`: the standard template `id`, its counts multiplied by
/// `copies` (such as the number of flats), with its totals.
///
/// # Errors
///
/// `core.planning.invalid_input` for an unknown template or 0 copies.
pub fn from_template(id: &str, copies: u32) -> Result<ProgrammeOut, ModelError> {
    let t = standard()
        .get(id)
        .ok_or_else(|| invalid(&format!("there is no template {id}")))?;
    if copies == 0 {
        return Err(invalid("give 1 copy or more"));
    }
    let rows = t
        .spaces
        .iter()
        .map(|r| {
            let count = r
                .count
                .checked_mul(copies)
                .ok_or_else(|| invalid(&format!("{copies} copies is too many")))?;
            Ok(Row { count, ..r.clone() })
        })
        .collect::<Result<Vec<Row>, ModelError>>()?;
    let programme = Programme {
        template: Some(id.to_string()),
        circulation: t.circulation,
        rows,
    };
    let totals = totals(&programme)?;
    Ok(ProgrammeOut { programme, totals })
}

/// The area placed on the plan for each space type, m²: the sum of the areas inside the
/// outlines of the model's spaces of that type. Spaces without an outline or a type are left
/// out. For Area targets, the programme's target against what is drawn.
#[must_use]
pub fn placed(m: &Model) -> std::collections::BTreeMap<String, f64> {
    let mut out = std::collections::BTreeMap::new();
    for (t, _, area) in drawn(m) {
        *out.entry(t.to_string()).or_insert(0.0) += area;
    }
    out
}
