//! `programme.table` and `programme.difference` (B0.15 R10, R16): the programme as a table to
//! export, and what a proposed programme would change.

use interop::table::{Cell, Table};
use serde::{Deserialize, Serialize};

use super::totals::asked;
use crate::catalogue::Catalogue;
use crate::error::ModelError;
use crate::object::{Body, Model};
use crate::programme::{AreaType, Programme, Row, Size};

/// The programme as tables: its rows, and what is not a row.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ProgrammeTable {
    /// Its rows, under their headings, in metres and square metres.
    pub rows: Table,
    /// The circulation and the template: the sheet [`super::SETTINGS_SHEET`] of an XLSX file.
    pub settings: Table,
}

fn text(s: &str) -> Cell {
    Cell::Text(s.to_string())
}

/// The programme as tables. Read back by [`super::read_table`], they give it again.
///
/// # Errors
///
/// As [`super::totals`], for a row the library does not know.
pub fn table(c: &Catalogue, p: &Programme) -> Result<ProgrammeTable, ModelError> {
    let mut categories: Vec<&str> = Vec::new();
    for t in p.rows.iter().flat_map(|r| &r.tags) {
        if !categories.contains(&t.category.as_str()) {
            categories.push(&t.category);
        }
    }
    let mut rows = vec![
        [
            "Name",
            "Space type",
            "Count",
            "Width (m)",
            "Depth (m)",
            "Size",
            "Area (m²)",
            "Total area (m²)",
            "Clear height (m)",
            "Storey",
            "Department",
            "Area type",
            "Notes",
        ]
        .map(text)
        .to_vec(),
    ];
    // A category called as one of the columns would be read as it.
    rows[0].extend(categories.iter().map(|c| text(&format!("Tag: {c}"))));
    for r in &p.rows {
        let number = |v: Option<f64>| v.map_or(Cell::Empty, Cell::Number);
        let said = |v: Option<&String>| v.map_or(Cell::Empty, |s| text(s));
        let (dims, preset, area) = match &r.size {
            Size::Given(d) => (Some(*d), None, None),
            Size::Preset(s) => (None, Some(s), None),
            Size::Area { area } => (None, None, Some(*area)),
        };
        // Two types of the library may have one label: then the identifier says which.
        let label = c.space_type(&r.space_type).map_or("", |t| &t.label);
        let one = c.spaces.types.iter().filter(|t| t.label == label).count() == 1;
        let mut cells = vec![
            said(r.name.as_ref()),
            text(if one { label } else { &r.space_type }),
            Cell::Number(f64::from(r.count)),
            number(dims.map(|d| d[0])),
            number(dims.map(|d| d[1])),
            said(preset),
            number(area),
            Cell::Number(asked(c, r)?),
            number(r.height),
            said(r.level.as_ref()),
            said(r.unit.as_ref()),
            r.area_type.map_or(Cell::Empty, |t| {
                text(match t {
                    AreaType::Net => "Net",
                    AreaType::Gross => "Gross",
                    AreaType::Excluded => "Excluded",
                })
            }),
            said(r.notes.as_ref()),
        ];
        for c in &categories {
            cells.push(said(
                r.tags.iter().find(|t| t.category == *c).map(|t| &t.value),
            ));
        }
        rows.push(cells);
    }
    let mut settings = vec![vec![text("Circulation"), Cell::Number(p.circulation)]];
    if let Some(t) = &p.template {
        settings.push(vec![text("Template"), text(t)]);
    }
    let of = |rows| Table {
        rows,
        ..Table::default()
    };
    Ok(ProgrammeTable {
        rows: of(rows),
        settings: of(settings),
    })
}

/// A row that both programmes have, with something of it changed.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ChangedRow {
    /// Its place in the proposed programme, from 0.
    pub row: usize,
    /// What it was.
    pub was: Row,
}

/// What a proposed programme would change.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Difference {
    /// The places of the new rows in the proposed programme, from 0.
    pub added: Vec<usize>,
    /// The rows that change.
    pub changed: Vec<ChangedRow>,
    /// The rows of the present programme that go.
    pub removed: Vec<Row>,
    /// How many rows stay as they are.
    pub same: usize,
    /// For `programme.set`: the present row each proposed one continues.
    pub continues: Vec<Option<u32>>,
    /// The rooms that keep their row.
    pub rooms_kept: usize,
    /// The names of the rooms that would be linked to no row any more.
    pub rooms_let_go: Vec<String>,
}

/// Whether two rows are the same one.
type Same<'a> = &'a dyn Fn(&Row, &Row) -> bool;

/// What `p` would change in the project. A row continues the present one that is equal to
/// it; then the one of the same name, type, department and storey; then of the same name and
/// type.
#[must_use]
pub fn difference(m: &Model, p: &Programme) -> Difference {
    let old = m
        .project
        .programme
        .as_ref()
        .map_or(&[][..], |p| &p.rows[..]);
    let mut continues: Vec<Option<usize>> = vec![None; p.rows.len()];
    let named = |a: &Row, b: &Row| a.name == b.name && a.space_type == b.space_type;
    let passes: [Same; 3] = [
        &|a, b| a == b,
        &|a, b| named(a, b) && a.departments() == b.departments() && a.level == b.level,
        &|a, b| named(a, b),
    ];
    // Which proposed row continues each present one.
    let mut taken: Vec<Option<usize>> = vec![None; old.len()];
    for same in passes {
        for (i, row) in p.rows.iter().enumerate() {
            if continues[i].is_none()
                && let Some(o) = (0..old.len()).find(|o| taken[*o].is_none() && same(row, &old[*o]))
            {
                continues[i] = Some(o);
                taken[o] = Some(i);
            }
        }
    }
    let mut rooms_kept = 0;
    let mut rooms_let_go = Vec::new();
    for o in m.objects.values() {
        if let Body::Space {
            fulfils: Some(l),
            name,
            ..
        } = &o.body
        {
            let to = taken.get(l.row as usize).copied().flatten();
            if to.is_some_and(|i| p.rows[i].space_type == l.space_type) {
                rooms_kept += 1;
            } else {
                rooms_let_go.push(name.clone());
            }
        }
    }
    let of = |f: &dyn Fn(usize, Option<usize>) -> bool| -> Vec<usize> {
        let all = continues.iter().enumerate();
        all.filter(|(i, c)| f(*i, **c)).map(|(i, _)| i).collect()
    };
    Difference {
        added: of(&|_, c| c.is_none()),
        changed: continues
            .iter()
            .enumerate()
            .filter_map(|(row, c)| {
                let was = &old[(*c)?];
                (*was != p.rows[row]).then(|| ChangedRow {
                    row,
                    was: was.clone(),
                })
            })
            .collect(),
        removed: (0..old.len())
            .filter(|o| taken[*o].is_none())
            .map(|o| old[o].clone())
            .collect(),
        same: of(&|i, c| c.is_some_and(|c| old[c] == p.rows[i])).len(),
        continues: continues
            .iter()
            .map(|c| c.and_then(|c| u32::try_from(c).ok()))
            .collect(),
        rooms_kept,
        rooms_let_go,
    }
}
