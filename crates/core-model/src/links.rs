//! The stored links a room holds of its own: the programme row it fulfils and the grid
//! lines it is aligned to (B0.14, D-133). Written only by `space.link`; `core.graph` reads
//! them with the links that other fields already say.

use serde::{Deserialize, Serialize};

use crate::change::Change;
use crate::error::{ErrorCode, ModelError};
use crate::grid::Axis;
use crate::id::{GridId, SpaceId};
use crate::object::{Body, Model, Parent};

/// The programme row a room fulfils: its place in the programme's rows, from 0, and the
/// row's space type, so a row moved or changed is seen and not taken for another.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct RowLink {
    /// The row's place, from 0.
    pub row: u32,
    /// The row's space type, such as `bedroom`.
    #[serde(rename = "type")]
    pub space_type: String,
}

/// One grid line: its grid, its set and its place in the set, from 0.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct LineRef {
    /// The grid.
    pub grid: GridId,
    /// Across or along.
    pub axis: Axis,
    /// Its place in the set, from 0.
    pub index: u32,
}

/// `space.link`: sets a room's links, each replacing what it held; `null` or an empty list
/// clears.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct SpaceLink {
    /// The room.
    pub id: SpaceId,
    /// The programme row it fulfils, if any.
    #[serde(default)]
    pub fulfils: Option<RowLink>,
    /// The grid lines it is aligned to.
    #[serde(default)]
    pub aligned_to: Vec<LineRef>,
}

/// The links that are worked out from the plan and never stored (INV-17), in their plain
/// form: `AdjacentTo`, `ConnectsVia` and `Reaches` of `core.graph`, whose test holds the two
/// lists equal.
pub const COMPUTED: [&str; 3] = ["adjacentto", "connectsvia", "reaches"];

/// Whether a word names a computed link, whatever its case and its `_`, `-` and spaces:
/// `connects_via` is `ConnectsVia`.
#[must_use]
pub fn names_computed(word: &str) -> bool {
    let plain: String = word
        .chars()
        .filter(|c| c.is_alphanumeric())
        .flat_map(char::to_lowercase)
        .collect();
    COMPUTED.contains(&plain.as_str())
}

fn bad(message: String) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message).with_module_code("core.model.bad_link")
}

/// The change `space.link` makes, or why it cannot.
pub(crate) fn plan_link(m: &Model, a: &SpaceLink) -> Result<Change, ModelError> {
    let o = m
        .objects
        .get(&a.id.any())
        .filter(|o| matches!(o.body, Body::Space { .. }))
        .ok_or_else(|| {
            bad(format!(
                "{} is not a room; only a room is linked to a programme row or a grid line",
                a.id.as_str()
            ))
        })?;
    if let Some(r) = &a.fulfils {
        let rows = m
            .project
            .programme
            .as_ref()
            .map_or(&[][..], |p| &p.rows[..]);
        let row = rows
            .get(r.row as usize)
            .ok_or_else(|| bad(format!("the programme has no row {}", u64::from(r.row) + 1)))?;
        if row.space_type != r.space_type {
            let label = |t: &str| {
                m.catalogue()
                    .space_type(t)
                    .map_or_else(|| t.to_string(), |k| k.label.clone())
            };
            return Err(bad(format!(
                "row {} is for {}, not {}",
                r.row + 1,
                label(&row.space_type),
                label(&r.space_type)
            )));
        }
    }
    // The block the room stands in: its level's parent.
    let block = match &o.parent {
        Parent::Object(level) => m.objects.get(level).map(|l| &l.parent),
        Parent::Site => None,
    };
    for (i, l) in a.aligned_to.iter().enumerate() {
        let set = if l.axis == Axis::Across {
            "across"
        } else {
            "along"
        };
        if a.aligned_to[..i].contains(l) {
            return Err(bad(format!("line {} {set} is listed twice", l.index)));
        }
        let lines = m
            .grid_lines(&l.grid.any())
            .map_err(|_| bad(format!("{} is not a grid", l.grid.as_str())))?;
        if block != m.objects.get(&l.grid.any()).map(|g| &g.parent) {
            return Err(bad(format!(
                "{} is the grid of another element; a room aligns to its own element's grid",
                l.grid.as_str()
            )));
        }
        let n = lines.iter().filter(|g| g.axis == l.axis).count();
        if l.index as usize >= n {
            return Err(bad(if n == 0 {
                format!("the grid has no lines {set}")
            } else {
                format!(
                    "the grid has {n} lines {set}, numbered 0 to {}; there is no line {}",
                    n - 1,
                    l.index
                )
            }));
        }
    }
    let mut n = o.clone();
    if let Body::Space {
        fulfils,
        aligned_to,
        ..
    } = &mut n.body
    {
        fulfils.clone_from(&a.fulfils);
        aligned_to.clone_from(&a.aligned_to);
    }
    Ok(Change::replace(&a.id.any(), o, n))
}
