//! The space programme and the project's relationships between space types (B0.12,
//! `core.model`), with their commands `programme.set` and `adjacency.set`.
//!
//! Both live on the project record, so a change and its undo are a project change.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::catalogue::Catalogue;
use crate::change::{Change, ObjectChange};
use crate::error::ModelError;
use crate::links::RowLink;
use crate::object::{Body, Model, ProjectInfo};
use crate::property::bad;

/// A size: a preset of the space type (`S`, `M` or `L`), a clear width by depth in metres,
/// or an area in square metres (B0.18).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(untagged)]
pub enum Size {
    /// `S`, `M` or `L`.
    Preset(String),
    /// `[width, depth]`, metres.
    Given([f64; 2]),
    /// `{"area": a}`: the architect's own area, m² (B0.18).
    Area {
        /// Area of one space, m², above 0.
        area: f64,
    },
}

/// The longest name of an own room, in characters.
pub const NAME_MAX: usize = 80;

/// The longest note of a row, in characters (B0.15).
pub const NOTES_MAX: usize = 1000;

/// How a row's area counts (D-183 item 6). None of it is RERA carpet.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum AreaType {
    /// In carpet, and so in gross.
    Net,
    /// In gross only: a common staircase, a lobby, a shaft, parking.
    Gross,
    /// In neither: an outdoor space.
    Excluded,
}

/// One of a row's tags (B0.15): a layer, a phase, a building, or any category a person names.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Tag {
    /// Its category, such as `Phase`.
    pub category: String,
    /// Its value, such as `1`.
    pub value: String,
}

/// One row of the programme: so many spaces of one type and size.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Row {
    /// The architect's own name for the room, 1 to 80 characters (B0.18). Not written when
    /// absent, so programmes saved before read and write as they were.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// The space type, from the space-type library.
    #[serde(rename = "type")]
    pub space_type: String,
    /// How many, at least 1.
    pub count: u32,
    /// Its size.
    pub size: Size,
    /// The level it is meant for, such as `ground`, when the template says.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub level: Option<String>,
    /// The unit or department it belongs to, such as `flat` or `ward`, when given. A
    /// sub-department is a path: `Clinical / OPD` (B0.15).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub unit: Option<String>,
    /// How its area counts, when a person says otherwise than the library (B0.15).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub area_type: Option<AreaType>,
    /// The clear height wanted, metres (B0.15).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub height: Option<f64>,
    /// A person's note, at most 1,000 characters (B0.15).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
    /// Its tags, one value for each category (B0.15).
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub tags: Vec<Tag>,
}

impl Row {
    /// Its department and those above it, the topmost first; empty without one.
    #[must_use]
    pub fn departments(&self) -> Vec<&str> {
        self.unit
            .as_deref()
            .filter(|u| !u.trim().is_empty())
            .map(|u| u.split('/').map(str::trim).collect())
            .unwrap_or_default()
    }
}

/// The programme: every space with its count and size, and the circulation allowance.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Programme {
    /// The template it was made from, when any.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub template: Option<String>,
    /// Circulation as a share of carpet area, added to it: 0.3 is 30% (D-102 item 6).
    pub circulation: f64,
    /// The rows, in order.
    pub rows: Vec<Row>,
}

/// A relationship between two space types, or `none` to drop one the library gives.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Relation {
    /// A shared wall and a door.
    Adjacent,
    /// Close, one space between at most.
    Near,
    /// Kept apart.
    Apart,
    /// `a` must not open off `b`.
    NotFrom,
    /// No relationship, even if the library has one.
    None,
}

/// One of the project's changes to the library's relationships.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct PairRule {
    /// One space type.
    pub a: String,
    /// The other.
    pub b: String,
    /// Their relationship.
    pub relation: Relation,
}

/// `programme.set`: replaces the programme, or clears it with `null`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ProgrammeSet {
    /// The new programme.
    pub programme: Option<Programme>,
    /// For each new row, the place from 0 of the row it continues, or null for a new one
    /// (B0.15). The rooms linked to a row then follow it, and those of a row that goes, or
    /// whose space type changes, are linked no more. Without it no link is touched.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub continues: Option<Vec<Option<u32>>>,
}

/// `adjacency.set`: sets the relationship of two space types; `null` returns the pair to
/// the library's.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct AdjacencySet {
    /// One space type.
    pub a: String,
    /// The other.
    pub b: String,
    /// The relationship.
    pub relation: Option<Relation>,
}

/// Refuses a space type the library does not have: `core.model.unknown_space_type`.
pub(crate) fn known_type(c: &Catalogue, id: &str) -> Result<(), ModelError> {
    if c.space_type(id).is_some() {
        Ok(())
    } else {
        Err(bad(
            "core.model.unknown_space_type",
            format!("{id} is not a space type of the library"),
        ))
    }
}

/// The relationships in effect: the library's, with the project's changes over them. A
/// pair is the same pair either way round, except `not_from`, which has a direction.
#[must_use]
pub fn relations(m: &Model) -> Vec<PairRule> {
    let same = |r: &PairRule, a: &str, b: &str| {
        (r.a == a && r.b == b) || (r.relation != Relation::NotFrom && r.a == b && r.b == a)
    };
    let mut out: Vec<PairRule> = m
        .catalogue()
        .spaces
        .adjacency
        .iter()
        .filter_map(|l| {
            let relation = match l.relation.as_str() {
                "adjacent" => Relation::Adjacent,
                "near" => Relation::Near,
                "apart" => Relation::Apart,
                "not_from" => Relation::NotFrom,
                _ => return None,
            };
            Some(PairRule {
                a: l.a.clone(),
                b: l.b.clone(),
                relation,
            })
        })
        .filter(|l| !m.project.adjacency.iter().any(|p| same(p, &l.a, &l.b)))
        .collect();
    out.extend(
        m.project
            .adjacency
            .iter()
            .filter(|p| p.relation != Relation::None)
            .cloned(),
    );
    out
}

/// The refusal of a typed word that is too long.
fn too_long(what: &str, text: &str, most: usize) -> Result<(), ModelError> {
    let chars = text.chars().count();
    if chars <= most {
        return Ok(());
    }
    let most = if most == NOTES_MAX {
        "1,000".to_string()
    } else {
        most.to_string()
    };
    Err(bad(
        "core.model.invalid_programme",
        format!("{what} can have at most {most} characters; this one has {chars}"),
    ))
}

/// The refusals of the fields of B0.15.
fn details(r: &Row) -> Result<(), ModelError> {
    let no = |why: String| Err(bad("core.model.invalid_programme", why));
    if let Some(u) = &r.unit {
        too_long("A department", u, NAME_MAX)?;
        if u.contains('/') && r.departments().iter().any(|d| d.is_empty()) {
            return no(format!("{u:?} holds a department without a name"));
        }
    }
    if let Some(n) = &r.notes {
        too_long("A note", n, NOTES_MAX)?;
    }
    if let Some(h) = r.height
        && !(h.is_finite() && h > 0.0 && h <= 1e3)
    {
        return no(format!(
            "a clear height of {h} m cannot be; it must be above 0 m"
        ));
    }
    for (i, t) in r.tags.iter().enumerate() {
        if t.category.trim().is_empty() || t.value.trim().is_empty() {
            return no("a tag needs a category and a value".to_string());
        }
        too_long("A tag's category", &t.category, NAME_MAX)?;
        too_long("A tag's value", &t.value, NAME_MAX)?;
        if r.tags[..i].iter().any(|o| o.category == t.category) {
            return no(format!("a row has one value for {}", t.category));
        }
    }
    Ok(())
}

/// The refusal of an own room without a name or an area above 0 (R4).
fn own_room() -> ModelError {
    bad(
        "core.model.invalid_programme",
        "An own room needs a name and an area above 0 m²",
    )
}

pub(crate) fn plan_programme(m: &Model, a: &ProgrammeSet) -> Result<Change, ModelError> {
    if let Some(p) = &a.programme {
        if !(p.circulation.is_finite() && p.circulation >= 0.0 && p.circulation <= 10.0) {
            return Err(bad(
                "core.model.invalid_programme",
                format!(
                    "a circulation share of {} cannot be; give 0 or more, such as 0.3 for 30%",
                    p.circulation
                ),
            ));
        }
        for (i, r) in p.rows.iter().enumerate() {
            let at = |e: ModelError| {
                let code = e.module_code.unwrap_or("core.model.invalid_programme");
                bad(code, format!("row {}: {}", i + 1, e.message))
            };
            known_type(m.catalogue(), &r.space_type).map_err(at)?;
            if let Some(n) = &r.name {
                let chars = n.chars().count();
                if n.trim().is_empty() {
                    return Err(at(own_room()));
                }
                if chars > NAME_MAX {
                    return Err(at(bad(
                        "core.model.invalid_programme",
                        format!(
                            "A room's name can have at most {NAME_MAX} characters; this one has {chars}"
                        ),
                    )));
                }
                // One own row per name, space type, department and storey (D-130, D-183).
                let same = |o: &Row| {
                    o.name.as_ref() == Some(n)
                        && o.space_type == r.space_type
                        && o.departments() == r.departments()
                        && o.level == r.level
                };
                if p.rows[..i].iter().any(same) {
                    let label = m
                        .catalogue()
                        .space_type(&r.space_type)
                        .map_or(r.space_type.as_str(), |t| t.label.as_str());
                    return Err(at(bad(
                        "core.model.invalid_programme",
                        format!(
                            "There is already a room named {n} of type {label} in the programme"
                        ),
                    )));
                }
            }
            details(r).map_err(at)?;
            if r.count == 0 {
                return Err(at(bad(
                    "core.model.invalid_programme",
                    "a count of 0 cannot be; give 1 or more, or remove the row",
                )));
            }
            match &r.size {
                Size::Preset(s) if ["S", "M", "L"].contains(&s.as_str()) => {}
                Size::Preset(s) => {
                    return Err(at(bad(
                        "core.model.invalid_programme",
                        format!("size {s:?} is not S, M or L, or a width by depth"),
                    )));
                }
                Size::Area { area } => {
                    let named = r.name.as_deref().is_some_and(|n| !n.trim().is_empty());
                    if !(named && area.is_finite() && *area > 0.0 && *area <= 1e8) {
                        return Err(at(own_room()));
                    }
                }
                Size::Given([w, d]) => {
                    if !(w.is_finite()
                        && d.is_finite()
                        && *w > 0.0
                        && *d > 0.0
                        && *w <= 1e4
                        && *d <= 1e4)
                    {
                        return Err(at(bad(
                            "core.model.invalid_programme",
                            format!("a size of {w} by {d} m cannot be; both must be above 0 m"),
                        )));
                    }
                }
            }
        }
    }
    let after = ProjectInfo {
        programme: a.programme.clone(),
        ..m.project.clone()
    };
    let mut change = Change::project(m.project.clone(), after);
    if let Some(continues) = &a.continues {
        change.objects = follow(m, a.programme.as_ref(), continues)?;
    }
    Ok(change)
}

/// The rooms whose link to a row changes when each new row continues the old one it names.
fn follow(
    m: &Model,
    new: Option<&Programme>,
    continues: &[Option<u32>],
) -> Result<Vec<ObjectChange>, ModelError> {
    let rows = new.map_or(&[][..], |p| &p.rows[..]);
    let old = m.project.programme.as_ref().map_or(0, |p| p.rows.len());
    let mut to: BTreeMap<u32, usize> = BTreeMap::new();
    let twice = continues
        .iter()
        .enumerate()
        .filter_map(|(i, c)| c.map(|c| (c, i)))
        .any(|(c, i)| c as usize >= old || to.insert(c, i).is_some());
    if twice || continues.len() != rows.len() {
        return Err(bad(
            "core.model.invalid_programme",
            "each new row names one old row it continues, or none, and no old row twice",
        ));
    }
    let mut out = Vec::new();
    for (id, o) in &m.objects {
        let mut n = o.clone();
        let Body::Space {
            fulfils: link @ Some(_),
            ..
        } = &mut n.body
        else {
            continue;
        };
        *link = link.take().and_then(|l| {
            let at = *to.get(&l.row)?;
            (rows[at].space_type == l.space_type).then_some(RowLink {
                row: u32::try_from(at).ok()?,
                ..l
            })
        });
        if n != *o {
            out.push(ObjectChange {
                id: id.clone(),
                before: Some(o.clone()),
                after: Some(n),
            });
        }
    }
    Ok(out)
}

pub(crate) fn plan_adjacency(m: &Model, a: &AdjacencySet) -> Result<Change, ModelError> {
    known_type(m.catalogue(), &a.a)?;
    known_type(m.catalogue(), &a.b)?;
    if a.a == a.b {
        return Err(bad(
            "core.model.invalid_programme",
            "a relationship joins two different space types",
        ));
    }
    let mut after = m.project.clone();
    let directed = a.relation == Some(Relation::NotFrom);
    after.adjacency.retain(|p| {
        let same = p.a == a.a && p.b == a.b;
        let reversed = p.a == a.b && p.b == a.a && !directed && p.relation != Relation::NotFrom;
        !(same || reversed)
    });
    if let Some(relation) = a.relation {
        after.adjacency.push(PairRule {
            a: a.a.clone(),
            b: a.b.clone(),
            relation,
        });
    }
    Ok(Change::project(m.project.clone(), after))
}
