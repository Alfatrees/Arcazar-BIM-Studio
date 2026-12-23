//! `programme.from_template` and the programme's totals (R1).

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use super::invalid;
use crate::catalogue::{Catalogue, SpaceType};
use crate::error::ModelError;
use crate::id::ObjectId;
use crate::object::{Body, Model, Parent};
use crate::programme::{AreaType, Programme, Row, Size};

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
    /// How its area counts, where that is not carpet for an indoor space or excluded for an
    /// outdoor one (B0.15).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub area_type: Option<AreaType>,
}

/// The programme's figures: carpet is the net spaces; circulation is the share added to it;
/// gross is carpet, the spaces that count in gross only, and circulation; excluded spaces,
/// the outdoor ones first of all, are listed apart (D-183 item 6).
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
    /// Area of the spaces that count in gross only, m². Not written when 0.
    #[serde(default, skip_serializing_if = "is_none")]
    pub gross_only: f64,
    /// Area of the indoor spaces a person left out, m². Not written when 0.
    #[serde(default, skip_serializing_if = "is_none")]
    pub excluded: f64,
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

#[allow(clippy::trivially_copy_pass_by_ref)] // serde gives a reference.
fn is_none(area: &f64) -> bool {
    *area == 0.0
}

/// How a row's area counts: as the person says, or as the library's area category does. A
/// staircase inside a home and a server room are carpet (D-183 item 6).
pub(super) fn area_type(r: &Row, kind: &SpaceType) -> AreaType {
    r.area_type.unwrap_or(if kind.zone == "outdoor" {
        AreaType::Excluded
    } else if kind.area_category == "carpet"
        || ["staircase_hall", "server_room"].contains(&kind.id.as_str())
    {
        AreaType::Net
    } else {
        AreaType::Gross
    })
}

/// The area a row asks for, m²: its count times its own area, or its width by depth.
pub(super) fn asked(c: &Catalogue, r: &Row) -> Result<f64, ModelError> {
    let one = match &r.size {
        Size::Area { area } => *area,
        _ => {
            let (w, d) = size_of(c, r)?;
            w * d
        }
    };
    Ok(one * f64::from(r.count))
}

/// The size of one space of a row: its preset from the type, or the size given.
fn size_of(c: &Catalogue, r: &Row) -> Result<(f64, f64), ModelError> {
    match &r.size {
        Size::Given([w, d]) => Ok((*w, *d)),
        // An own room has an area, not a shape: it is shown as a square of that area.
        Size::Area { area } => Ok((area.sqrt(), area.sqrt())),
        Size::Preset(p) => c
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
pub fn totals(c: &Catalogue, p: &Programme) -> Result<Totals, ModelError> {
    let mut t = Totals {
        rows: Vec::with_capacity(p.rows.len()),
        spaces: 0,
        carpet: 0.0,
        outdoor: 0.0,
        gross_only: 0.0,
        excluded: 0.0,
        circulation: 0.0,
        gross: 0.0,
    };
    for r in &p.rows {
        let kind = c
            .space_type(&r.space_type)
            .ok_or_else(|| invalid(&format!("{} is not a space type", r.space_type)))?;
        let (w, d) = size_of(c, r)?;
        let area = asked(c, r)?;
        let outdoor = kind.zone == "outdoor";
        let counts = area_type(r, kind);
        match counts {
            AreaType::Net => t.carpet += area,
            AreaType::Gross => t.gross_only += area,
            AreaType::Excluded if outdoor => t.outdoor += area,
            AreaType::Excluded => t.excluded += area,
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
            area_type: (counts
                != if outdoor {
                    AreaType::Excluded
                } else {
                    AreaType::Net
                })
            .then_some(counts),
        });
    }
    t.circulation = t.carpet * p.circulation;
    t.gross = t.carpet + t.gross_only + t.circulation;
    Ok(t)
}

/// The figures of a programme, with each own row counted against the model (R6): its
/// `placed` is the area of the rooms made from it, those whose name and space type are the
/// row's, on its storey when it names one. Template rows are as [`totals`] gives them.
///
/// # Errors
///
/// As [`totals`].
pub fn totals_placed(p: &Programme, m: &Model) -> Result<Totals, ModelError> {
    let mut t = totals(m.catalogue(), p)?;
    for ((row, out), placed) in p.rows.iter().zip(&mut t.rows).zip(counted(p, m, true)) {
        if let (Size::Area { .. }, Some(_)) = (&row.size, &row.name) {
            out.placed = Some(placed.placed);
        }
    }
    Ok(t)
}

/// What one programme row has drawn against it (D-130), for Area targets.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct RowPlaced {
    /// The area of the drawn rooms counted against the row, m².
    pub placed: f64,
    /// In plain words, why the row counts nothing: its storey does not exist, such as "No
    /// first floor yet". Not written otherwise.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

/// Each row's drawn area, in the programme's order, for Area targets (D-130): the drawn
/// rooms of its space type, own rows as template rows, whatever the rooms are named (a room
/// drawn with the Room tool is named by its type). A row that names a level counts only the
/// rooms on that storey of their block ([`storeys`]); a row with no level counts every
/// storey. When no block has the row's storey, it counts nothing and its `note` says so, once
/// the project has at least one level; with none, it counts nothing and has no note.
#[must_use]
pub fn placed_rows(p: &Programme, m: &Model) -> Vec<RowPlaced> {
    counted(p, m, false)
}

/// Each row's drawn area as [`placed_rows`] counts it; with `by_name`, an own row counts only
/// the rooms of its name (R6).
fn counted(p: &Programme, m: &Model, by_name: bool) -> Vec<RowPlaced> {
    let positions = storeys(m);
    let rooms = drawn(m, &positions);
    p.rows
        .iter()
        .map(|row| {
            let own = match (&row.size, &row.name) {
                (Size::Area { .. }, Some(name)) if by_name => Some(name.as_str()),
                _ => None,
            };
            let storey = row.level.as_deref().map(|w| (w, position(w)));
            if let Some((word, at)) = storey
                && !at.is_some_and(|at| positions.values().any(|p| *p == at))
            {
                // With no level in the project yet there is no storey to name: no note.
                return RowPlaced {
                    placed: 0.0,
                    note: (!positions.is_empty()).then(|| missing(word)),
                };
            }
            RowPlaced {
                placed: rooms
                    .iter()
                    .filter(|r| r.space_type == row.space_type)
                    .filter(|r| own.is_none_or(|n| r.name == n))
                    .filter(|r| storey.is_none_or(|(_, at)| r.storey == at))
                    .map(|r| r.area)
                    .sum(),
                note: None,
            }
        })
        .collect()
}

/// The words a programme row names its level by, from the ground storey up (D-130).
pub(super) const ABOVE_GROUND: [&str; 11] = [
    "ground", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth",
    "tenth",
];

/// A level word's storey, in any case: 0 the ground storey, 1 the first floor and so on up;
/// −1 the basement. None for a word that names no storey.
pub(super) fn position(word: &str) -> Option<i32> {
    let word = word.to_lowercase();
    if word == "basement" {
        return Some(-1);
    }
    ABOVE_GROUND
        .iter()
        .position(|w| *w == word)
        .and_then(|i| i32::try_from(i).ok())
}

/// True for a word that names a storey, such as `ground`: the application's own word.
#[must_use]
pub fn known_storey(word: &str) -> bool {
    position(word).is_some()
}

/// The plain words for a storey no block has, or for a word that names no storey.
pub(super) fn missing(word: &str) -> String {
    match position(word) {
        Some(-1) => "No basement yet".to_string(),
        Some(_) => format!("No {} floor yet", word.to_lowercase()),
        None => format!("No such level: {word}"),
    }
}

/// Every level's storey among the levels of its block (or of the site), ordered by
/// elevation (D-130): elevations of 0 m or above count 0, 1, 2 from the lowest up; those
/// below count −1, −2 from the highest down. Levels at the same elevation share one storey.
pub(super) fn storeys(m: &Model) -> BTreeMap<ObjectId, i32> {
    let mut groups: BTreeMap<&Parent, Vec<(&ObjectId, f64)>> = BTreeMap::new();
    for (id, o) in &m.objects {
        if let Body::Level { elevation, .. } = &o.body {
            groups.entry(&o.parent).or_default().push((id, *elevation));
        }
    }
    let mut out = BTreeMap::new();
    for levels in groups.into_values() {
        let mut heights: Vec<f64> = levels.iter().map(|(_, e)| *e).collect();
        heights.sort_by(f64::total_cmp);
        heights.dedup();
        let split = heights.partition_point(|e| *e < 0.0);
        for (id, e) in levels {
            let i = heights.partition_point(|h| *h < e);
            let n = i.abs_diff(split);
            let n = i32::try_from(n).unwrap_or(i32::MAX);
            out.insert(id.clone(), if i >= split { n } else { -n });
        }
    }
    out
}

/// A drawn room: its type, its name, its area in m² and its storey, if it is on a level.
pub(super) struct Room<'a> {
    pub(super) space_type: &'a str,
    pub(super) name: &'a str,
    pub(super) area: f64,
    pub(super) storey: Option<i32>,
    /// The programme row it is linked to, if any.
    pub(super) fulfils: Option<&'a crate::links::RowLink>,
}

/// Every drawn room of the model with an outline and a type.
pub(super) fn drawn<'a>(m: &'a Model, storeys: &BTreeMap<ObjectId, i32>) -> Vec<Room<'a>> {
    m.objects
        .iter()
        .filter_map(|(id, o)| {
            let Body::Space {
                name,
                outline: Some(_),
                fulfils,
                ..
            } = &o.body
            else {
                return None;
            };
            let space_type = o.properties.get("arc.space.type")?.value.as_str()?;
            let info = m.space_info(id).ok()?;
            let storey = match &o.parent {
                Parent::Object(level) => storeys.get(level).copied(),
                Parent::Site => None,
            };
            Some(Room {
                space_type,
                name: name.as_str(),
                area: info.area,
                storey,
                fulfils: fulfils.as_ref(),
            })
        })
        .collect()
}

/// `programme.from_template`: the standard template `id`, its counts multiplied by
/// `copies` (such as the number of flats), with its totals.
///
/// # Errors
///
/// `core.planning.invalid_input` for an unknown template or 0 copies.
pub fn from_template(
    bundle: &crate::Bundle,
    id: &str,
    copies: u32,
) -> Result<ProgrammeOut, ModelError> {
    let t = bundle
        .templates()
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
    let totals = totals(bundle.catalogue(), &programme)?;
    Ok(ProgrammeOut { programme, totals })
}

/// The area placed on the plan for each space type, m²: the sum of the areas inside the
/// outlines of the model's spaces of that type. Spaces without an outline or a type are left
/// out. For Area targets, the programme's target against what is drawn.
#[must_use]
pub fn placed(m: &Model) -> std::collections::BTreeMap<String, f64> {
    let mut out = std::collections::BTreeMap::new();
    for r in drawn(m, &storeys(m)) {
        *out.entry(r.space_type.to_string()).or_insert(0.0) += r.area;
    }
    out
}
