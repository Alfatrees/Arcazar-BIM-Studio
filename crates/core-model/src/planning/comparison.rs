//! `programme.comparison` (B0.15 R13, R18, R20): what the programme asks for beside what is
//! drawn, by row, by department and by storey.
//!
//! No drawn room counts for two rows here, unlike in Area targets ([`super::placed_rows`]),
//! whose rows are read one by one.

use std::collections::BTreeMap;

use geom2d::tolerance::AREA;
use serde::{Deserialize, Serialize};

use super::totals::{Room, area_type, asked, drawn, missing, position, storeys};
use super::{invalid, refused};
use crate::error::ModelError;
use crate::object::Model;
use crate::programme::{AreaType, Programme, Row, Tag};

/// The tolerance when none is given: 5% of the target.
pub const TOLERANCE: f64 = 0.05;

/// Which rows are looked at; every field given must hold.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ComparisonArgs {
    /// The share of the target that a difference may have and still meet it; 5% when absent.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tolerance: Option<f64>,
    /// Only rows with this tag.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub tag: Option<Tag>,
    /// Only rows that count so.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub area_type: Option<AreaType>,
    /// Only rows of this storey, in the row's own word.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub level: Option<String>,
    /// Only rows of this department and those inside it: `Clinical`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub department: Option<String>,
}

/// How drawn area stands to its target.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Stands {
    /// Nothing is drawn yet.
    NotDrawn,
    /// Less than the target, past the tolerance.
    Under,
    /// The target, within the tolerance.
    Met,
    /// More than the target, past the tolerance.
    Over,
}

/// A target beside what is drawn.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Compared {
    /// Area asked for, m².
    pub target: f64,
    /// Area drawn, m².
    pub drawn: f64,
    /// Drawn less target, m².
    pub difference: f64,
    /// How the two stand.
    pub stands: Stands,
}

/// One row, compared.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ComparedRow {
    /// Its place in the programme, from 0.
    pub row: usize,
    /// The room's own name, or its type's label.
    pub name: String,
    /// How its area counts.
    pub area_type: AreaType,
    /// Rooms asked for.
    pub count: u32,
    /// Rooms drawn.
    pub rooms: usize,
    /// Its figures.
    pub area: Compared,
    /// Why nothing can be drawn for it yet: "No first floor yet".
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

/// One department or one storey, compared.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ComparedGroup {
    /// The department's path, `Clinical / OPD`, or the storey's word. None holds the rows
    /// that name none.
    pub name: Option<String>,
    /// How deep a department lies: 0 at the top.
    pub depth: usize,
    /// Its figures, with those of the departments inside it.
    pub area: Compared,
}

/// The answer.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Comparison {
    /// The tolerance used.
    pub tolerance: f64,
    /// The rows looked at, in the programme's order.
    pub rows: Vec<ComparedRow>,
    /// The departments, each after the one it lies in.
    pub departments: Vec<ComparedGroup>,
    /// The storeys, in the order the rows name them.
    pub storeys: Vec<ComparedGroup>,
    /// All of them together.
    pub all: Compared,
    /// Net over gross of the whole programme, circulation in gross (IMP-018); none for a
    /// programme with no area.
    pub efficiency: Option<f64>,
}

fn compared(target: f64, drawn: f64, tolerance: f64) -> Compared {
    let difference = drawn - target;
    // The edge itself meets the target.
    let near = tolerance * target + AREA;
    Compared {
        target,
        drawn,
        difference,
        stands: if drawn == 0.0 && target > 0.0 {
            Stands::NotDrawn
        } else if difference < -near {
            Stands::Under
        } else if difference > near {
            Stands::Over
        } else {
            Stands::Met
        },
    }
}

/// The rooms each row gets: a linked room its own row; then rooms by name; then the rooms
/// left, to the first row with too few; what is still left goes to the first row it fits.
fn share(p: &Programme, m: &Model) -> Vec<(usize, f64)> {
    let mut out = vec![(0_usize, 0.0_f64); p.rows.len()];
    let give = |out: &mut Vec<(usize, f64)>, i: usize, r: &Room| {
        out[i].0 += 1;
        out[i].1 += r.area;
    };
    let mut left = Vec::new();
    for r in drawn(m, &storeys(m)) {
        let own = r.fulfils.and_then(|l| {
            let i = usize::try_from(l.row).ok()?;
            (p.rows.get(i)?.space_type == l.space_type).then_some(i)
        });
        match own {
            Some(i) => give(&mut out, i, &r),
            None => left.push(r),
        }
    }
    let fits = |row: &Row, r: &Room| {
        row.space_type == r.space_type
            && row
                .level
                .as_deref()
                .is_none_or(|w| position(w).is_some_and(|at| r.storey == Some(at)))
    };
    let named = |row: &Row, r: &Room| row.name.as_deref() == Some(r.name);
    for pass in 0..3 {
        left.retain(|r| {
            let at = p.rows.iter().enumerate().position(|(i, row)| {
                let room = out[i].0 < row.count as usize;
                fits(row, r)
                    && match pass {
                        0 => room && named(row, r),
                        1 => room,
                        _ => true,
                    }
            });
            if let Some(i) = at {
                give(&mut out, i, r);
            }
            at.is_none()
        });
    }
    out
}

/// The programme beside the design.
///
/// # Errors
///
/// `core.planning.invalid_input` for a tolerance below 0 or above 1; as
/// [`super::totals`] for a row the library does not know.
pub fn comparison(p: &Programme, m: &Model, a: &ComparisonArgs) -> Result<Comparison, ModelError> {
    let tolerance = a.tolerance.unwrap_or(TOLERANCE);
    if !(0.0..=1.0).contains(&tolerance) {
        return Err(refused("Give a tolerance from 0% to 100%"));
    }
    let c = m.catalogue();
    let whole = super::totals(c, p)?;
    let at = storeys(m);
    let wanted: Vec<&str> = a
        .department
        .as_deref()
        .map(|d| d.split('/').map(str::trim).collect())
        .unwrap_or_default();
    let mut rows = Vec::new();
    let mut departments: BTreeMap<Vec<&str>, (f64, f64)> = BTreeMap::new();
    let mut order: Vec<Vec<&str>> = Vec::new();
    let mut levels: Vec<(Option<&str>, f64, f64)> = Vec::new();
    let (mut target, mut placed) = (0.0, 0.0);
    for (i, (row, (rooms, area))) in p.rows.iter().zip(share(p, m)).enumerate() {
        let kind = c
            .space_type(&row.space_type)
            .ok_or_else(|| invalid(&format!("{} is not a space type", row.space_type)))?;
        let counts = area_type(row, kind);
        let path = row.departments();
        let looked_at = a.tag.as_ref().is_none_or(|t| row.tags.contains(t))
            && a.area_type.is_none_or(|t| t == counts)
            && (a.level.is_none() || a.level == row.level)
            && path.starts_with(&wanted);
        if !looked_at {
            continue;
        }
        let asks = asked(c, row)?;
        target += asks;
        placed += area;
        for depth in 0..=path.len() {
            // The rows of no department stand together under an empty path.
            if depth == 0 && !path.is_empty() {
                continue;
            }
            let key = path[..depth].to_vec();
            let sum = departments.entry(key.clone()).or_insert_with(|| {
                order.push(key);
                (0.0, 0.0)
            });
            sum.0 += asks;
            sum.1 += area;
        }
        let level = row.level.as_deref();
        match levels.iter_mut().find(|l| l.0 == level) {
            Some(l) => {
                l.1 += asks;
                l.2 += area;
            }
            None => levels.push((level, asks, area)),
        }
        let none_there = level.filter(|w| {
            !at.is_empty() && !position(w).is_some_and(|n| at.values().any(|s| *s == n))
        });
        rows.push(ComparedRow {
            row: i,
            name: row.name.clone().unwrap_or_else(|| kind.label.clone()),
            area_type: counts,
            count: row.count,
            rooms,
            area: compared(asks, area, tolerance),
            note: none_there.map(missing),
        });
    }
    // Each department after the one it lies in, both in the order the rows name them; the
    // rows of no department last.
    let first = |k: &[&str]| order.iter().position(|o| o.as_slice() == k);
    let mut sorted = order.clone();
    sorted.sort_by_key(|k| {
        let above: Vec<_> = (1..=k.len()).map(|n| first(&k[..n])).collect();
        (k.is_empty(), above)
    });
    Ok(Comparison {
        tolerance,
        rows,
        departments: sorted
            .into_iter()
            .map(|k| {
                let (t, d) = departments[&k];
                ComparedGroup {
                    name: (!k.is_empty()).then(|| k.join(" / ")),
                    depth: k.len().saturating_sub(1),
                    area: compared(t, d, tolerance),
                }
            })
            .collect(),
        storeys: levels
            .into_iter()
            .map(|(name, t, d)| ComparedGroup {
                name: name.map(str::to_string),
                depth: 0,
                area: compared(t, d, tolerance),
            })
            .collect(),
        all: compared(target, placed, tolerance),
        efficiency: (whole.gross > 0.0).then(|| whole.carpet / whole.gross),
    })
}
