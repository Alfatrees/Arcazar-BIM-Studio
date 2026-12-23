//! `programme.read_table` (B0.15 R3 to R9, R11, R13): a table of cells into proposed rows.
//!
//! Nothing is guessed. A row that lacks something waits, with what it lacks; what was read in
//! another way than it was written has a note; a total is held against its rows and never
//! made into a room. Nothing changes in the project: the answer's programme is a proposal.

use interop::table::{Cell, Table, Unread};
use serde::{Deserialize, Serialize};
use units::{Quantity, UnitChoice};

use super::headings::{
    Column, Unit, bare, by, heading, measure, signed, storey, unit as unit_of, words,
};
use super::totals::{ABOVE_GROUND, storeys};
use crate::catalogue::{Catalogue, SpaceType};
use crate::error::{ErrorCode, ModelError};
use crate::object::{Body, Model};
use crate::programme::{AreaType, NAME_MAX, NOTES_MAX, Programme, Row, Size, Tag};

/// The name of the sheet an exported file keeps the circulation and the template in.
pub const SETTINGS_SHEET: &str = "Programme settings";

/// What a person says of one row of the table.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct RowAnswer {
    /// The table's row, from 0.
    pub at: usize,
    /// What it is, when it was read as something else.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub read_as: Option<ReadAs>,
    /// The room's name.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
    /// The space type's identifier.
    #[serde(default, rename = "type", skip_serializing_if = "Option::is_none")]
    pub space_type: Option<String>,
    /// How many.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub count: Option<u32>,
    /// The size of one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub size: Option<Size>,
}

/// What a row of the table is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum ReadAs {
    /// A room, or several of one kind.
    Room,
    /// The department or the storey of the rows below it.
    Heading,
    /// A total, held against its rows.
    Total,
    /// Left out.
    LeftOut,
}

/// Arguments of `programme.read_table`.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ReadTableArgs {
    /// The cells, as `read_table` gave them.
    pub table: Table,
    /// The sheet [`SETTINGS_SHEET`] of the same file, when it has one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub settings: Option<Table>,
    /// The row of the headings, from 0; found when not given, unless `columns` is.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub header: Option<usize>,
    /// What each column holds; read from the headings when not given.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub columns: Option<Vec<Column>>,
    /// What a person says of single rows.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub answers: Vec<RowAnswer>,
}

/// Something a row lacks, so that it waits.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Asks {
    /// A name.
    Name,
    /// A space type.
    Type,
    /// A count.
    Count,
    /// A size.
    Size,
    /// Another name, department or storey: an earlier row has all of its own.
    Another,
}

/// What a note is about.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum About {
    /// The area of one is the total divided by the count.
    Divided,
    /// The row's total is not its count times the area of one.
    TotalDiffers,
    /// Its width by depth, or its size, and its area do not agree.
    SizeDiffers,
    /// A storey no level answers to.
    UnknownLevel,
    /// A figure written over several rows made into one.
    MergedFigure,
    /// A figure or a word that could not be read.
    NotRead,
    /// A text cut to the length a row can hold.
    Cut,
    /// No unit was given: the project's holds.
    UnitAssumed,
    /// No column of counts: each row is one room.
    NoCounts,
    /// A second column of one kind, or one without a heading, is not read.
    ColumnLeftOut,
    /// The circulation is not in the table.
    Circulation,
}

/// A note.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReadNote {
    /// What it is about.
    pub about: About,
    /// It, in words.
    pub text: String,
}

/// A space type offered.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct TypeOffer {
    /// Its identifier.
    #[serde(rename = "type")]
    pub space_type: String,
    /// Its label.
    pub label: String,
}

/// One row of the table, read.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReadRow {
    /// Its place in the table, from 0.
    pub at: usize,
    /// What it is.
    pub read_as: ReadAs,
    /// Its words: the room's name, the department, the total's.
    pub name: String,
    /// The row of the programme, when it lacks nothing.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub row: Option<Row>,
    /// What it lacks.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub asks: Vec<Asks>,
    /// The space types closest to its words, when it lacks one.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub closest: Vec<TypeOffer>,
    /// What was read in another way than it was written.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub notes: Vec<ReadNote>,
}

/// A total of the table, held against its rows.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReadTotal {
    /// Its place in the table, from 0.
    pub at: usize,
    /// Its words.
    pub name: String,
    /// What it says, m².
    pub said: f64,
    /// What its rows add up to, m².
    pub sum: f64,
    /// Its rows without an area yet.
    pub without_area: usize,
    /// True when the two differ. Nobody corrects either.
    pub differs: bool,
}

/// A column, as read.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReadColumn {
    /// Its heading, empty without one.
    pub heading: String,
    /// What it holds.
    pub column: Column,
}

/// The answer to `programme.read_table`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ReadTable {
    /// The row of the headings, from 0; none for a table without.
    pub header: Option<usize>,
    /// Its columns.
    pub columns: Vec<ReadColumn>,
    /// Its rows, without the empty ones.
    pub rows: Vec<ReadRow>,
    /// Its totals.
    pub totals: Vec<ReadTotal>,
    /// Notes on the whole table.
    pub notes: Vec<ReadNote>,
    /// The cells not read.
    pub unread: Vec<Unread>,
    /// The hidden rows, which are read.
    pub hidden: Vec<usize>,
    /// The programme of the rows that lack nothing. A proposal.
    pub programme: Programme,
}

fn text(c: Option<&Cell>) -> String {
    match c {
        Some(Cell::Number(n)) => n.to_string(),
        Some(Cell::Text(s)) => s.trim().to_string(),
        _ => String::new(),
    }
}

/// The words of a text that name a type: in the singular, without a number at the end.
fn type_words(s: &str) -> Vec<String> {
    let mut w = words(s);
    while w.len() > 1
        && w.last()
            .is_some_and(|l| l.bytes().all(|b| b.is_ascii_digit()))
    {
        w.pop();
    }
    w.into_iter()
        .map(|x| match x.strip_suffix('s') {
            Some(one) if one.len() > 2 && !one.ends_with('s') => one.to_string(),
            _ => x,
        })
        .collect()
}

/// The types whose identifier or label a text is.
fn types<'a>(c: &'a Catalogue, s: &str) -> Vec<&'a SpaceType> {
    if let Some(t) = c.space_type(s) {
        return vec![t];
    }
    let w = type_words(s);
    let all = c.spaces.types.iter();
    all.filter(|t| !w.is_empty() && type_words(&t.label) == w)
        .collect()
}

/// The five types closest to a text, the closest first: by the pairs of letters they share.
fn closest(c: &Catalogue, s: &str) -> Vec<TypeOffer> {
    let pairs = |s: &str| -> Vec<(char, char)> {
        type_words(s)
            .iter()
            .flat_map(|w| {
                let l: Vec<char> = format!(" {w} ").chars().collect();
                l.windows(2).map(|p| (p[0], p[1])).collect::<Vec<_>>()
            })
            .collect()
    };
    let own = pairs(s);
    let mut found: Vec<(f64, &SpaceType)> = c
        .spaces
        .types
        .iter()
        .map(|t| {
            let mut theirs = pairs(&t.label);
            let all = own.len() + theirs.len();
            let mut shared = 0_u32;
            for p in &own {
                if let Some(i) = theirs.iter().position(|q| q == p) {
                    theirs.swap_remove(i);
                    shared += 1;
                }
            }
            let all = u32::try_from(all.max(1)).unwrap_or(u32::MAX);
            (2.0 * f64::from(shared) / f64::from(all), t)
        })
        .filter(|(score, _)| *score > 0.3)
        .collect();
    found.sort_by(|a, b| b.0.total_cmp(&a.0).then_with(|| a.1.id.cmp(&b.1.id)));
    let first = found.into_iter().take(5).map(|(_, t)| offer(t));
    first.collect()
}

fn offer(t: &SpaceType) -> TypeOffer {
    TypeOffer {
        space_type: t.id.clone(),
        label: t.label.clone(),
    }
}

const TOTALS: [&str; 4] = ["total", "subtotal", "कुल", "योग"];

/// A department open while the rows are read.
struct Open {
    name: String,
    /// How high it stands: its column, then capitals before small letters.
    rank: (usize, bool),
}

/// The state while rows are read from the top down.
#[derive(Default)]
struct Walk {
    open: Vec<Open>,
    /// The depth and rank of the last department closed by a plain subtotal.
    closed: Option<(usize, (usize, bool))>,
    after_heading: bool,
    level: Option<String>,
    /// The rows' departments and areas, and where the present stretch of rows began.
    areas: Vec<(Vec<String>, Option<f64>)>,
    stretch: usize,
    /// The words of the storey that stands over the rows, and where it began.
    storey: Option<(Vec<String>, usize)>,
}

impl Walk {
    fn heading(&mut self, name: String, rank: (usize, bool)) {
        let last = self.open.last().map(|o| (self.open.len() - 1, o.rank));
        let beside = self.closed.or(last).filter(|(_, r)| *r == rank);
        if self.after_heading && last.is_some_and(|(_, r)| rank >= r) {
            // Two headings in a row: the second lies in the first.
        } else if let Some((depth, _)) = beside {
            self.open.truncate(depth);
        } else {
            while self.open.last().is_some_and(|o| o.rank >= rank) {
                self.open.pop();
            }
        }
        self.closed = None;
        self.open.push(Open { name, rank });
        self.after_heading = true;
        self.stretch = self.areas.len();
    }

    fn path(&self) -> Vec<String> {
        self.open.iter().map(|o| o.name.clone()).collect()
    }

    /// The rows a total is of, by its words; and the departments it closes.
    fn total(&mut self, name: &str, said: Option<f64>, near: f64) -> (f64, usize) {
        let of = |rows: &[(Vec<String>, Option<f64>)]| {
            let sum = rows.iter().filter_map(|r| r.1).sum::<f64>();
            (sum, rows.iter().filter(|r| r.1.is_none()).count())
        };
        let mut w = words(name);
        w.retain(|x| !TOTALS.contains(&x.as_str()) && !["sub", "area", "of"].contains(&x.as_str()));
        let grand = w.iter().any(|x| x == "grand" || x == "overall");
        let named = self
            .open
            .iter()
            .position(|o| !w.is_empty() && words(&o.name) == w);
        let stretch = &self.areas[self.stretch.min(self.areas.len())..];
        let storey = self.storey.as_ref().filter(|s| s.0 == w);
        let answer = if let Some((_, from)) = storey {
            of(&self.areas[*from..])
        } else if let Some(i) = named {
            let path = &self.path()[..=i];
            let own = self.areas.iter().filter(|r| r.0.starts_with(path));
            let own: Vec<_> = own.cloned().collect();
            self.closed = Some((i, self.open[i].rank));
            self.open.truncate(i);
            of(&own)
        } else if grand || stretch.is_empty() {
            of(&self.areas)
        } else {
            let own = of(stretch);
            let all = of(&self.areas);
            let is = |s: (f64, usize)| said.is_some_and(|x| (x - s.0).abs() <= near);
            // A plain "Total" may be of the stretch or of everything.
            let sub = words(name).iter().any(|x| x == "sub" || x == "subtotal");
            if !sub && !is(own) && is(all) {
                all
            } else {
                if let Some(o) = self.open.pop() {
                    self.closed = Some((self.open.len(), o.rank));
                }
                own
            }
        };
        self.stretch = self.areas.len();
        self.after_heading = false;
        answer
    }
}

/// Everything about the table that a row's reading needs.
struct Reader<'a> {
    c: &'a Catalogue,
    m: &'a Model,
    t: &'a Table,
    units: UnitChoice,
    columns: Vec<(Column, Option<Unit>)>,
    headings: Vec<String>,
    /// For each cell, row by row of `width`, the area of cells made into one that holds it.
    /// Looked up, never searched: a file can name very many areas.
    areas: Vec<Option<usize>>,
    width: usize,
    /// The column that gives each row's unit, such as "Unit" with `sqft` under it.
    unit_column: Option<usize>,
}

/// `Reader::areas`. Where two areas share a cell the first one holds.
fn areas(t: &Table, width: usize) -> Vec<Option<usize>> {
    let mut out = vec![None; t.rows.len() * width];
    for (n, m) in t.merged.iter().enumerate() {
        'one: for row in m.top..=m.bottom.min(t.rows.len().saturating_sub(1)) {
            for column in m.left..=m.right.min(width.saturating_sub(1)) {
                match out.get_mut(row * width + column) {
                    Some(held @ None) => *held = Some(n),
                    _ => break 'one,
                }
            }
        }
    }
    out
}

impl Reader<'_> {
    /// The area of cells made into one that holds a cell.
    fn area(&self, at: usize, column: usize) -> Option<&interop::table::Merged> {
        let n = *self.areas.get(at * self.width + column)?;
        self.t.merged.get(n?)
    }

    fn cell(&self, at: usize, column: usize) -> Option<&Cell> {
        self.t
            .rows
            .get(at)?
            .get(column)
            .filter(|c| **c != Cell::Empty)
    }

    fn first(&self, column: Column) -> Option<usize> {
        self.columns.iter().position(|c| c.0 == column)
    }

    /// The text of a row in the column of one kind; with `down`, from the first of the cells
    /// made into one there.
    fn said(&self, at: usize, column: Column, down: bool) -> String {
        let Some(i) = self.first(column) else {
            return String::new();
        };
        let mut from = at;
        if down && self.cell(at, i).is_none() {
            from = self.area(at, i).map_or(at, |m| m.top);
        }
        text(self.cell(from, i))
    }

    /// A figure of a row; none when it is empty; the reason when it cannot be read.
    fn figure(&self, at: usize, column: Column) -> Option<Result<f64, String>> {
        let said = self.said(at, column, false);
        let q = column.quantity()?;
        (!said.is_empty()).then(|| {
            self.unit(at, column, &said)
                .and_then(|u| measure(&said, q, u, self.units))
        })
    }

    /// The unit of a row's figure: its heading's, else the one in a column of its own. The
    /// reason when the two differ and the figure has none itself.
    fn unit(&self, at: usize, column: Column, said: &str) -> Result<Option<Unit>, String> {
        let unit = self.first(column).and_then(|i| self.columns[i].1);
        let beside = self
            .unit_column
            .and_then(|i| unit_of(&text(self.cell(at, i))));
        match (unit, beside) {
            (Some(a), Some(b)) if a != b && bare(said) => {
                let kind = |u| matches!(u, Unit::Area(_));
                // "sqft" beside a width in feet is the unit of the row's area.
                if kind(a) == kind(b) {
                    let said = format!("{said}: its heading and its row give two units");
                    return Err(said);
                }
                Ok(Some(a))
            }
            (a, b) => Ok(a.or(b)),
        }
    }

    /// The storey's word of the application, the project's own level names first; else the
    /// text itself.
    fn level(&self, said: &str) -> (String, bool) {
        let own = storeys(self.m).into_iter().find_map(|(id, n)| {
            let o = self.m.objects.get(&id)?;
            let Body::Level { name, .. } = &o.body else {
                return None;
            };
            // `words` takes a sign away: "Level -2" is not "Level 2".
            let same = words(name) == words(said) && signed(name) == signed(said);
            same.then_some(n)
        });
        let word = own.or_else(|| storey(said)).and_then(|n| match n {
            -1 => Some("basement"),
            n => ABOVE_GROUND.get(usize::try_from(n).ok()?).copied(),
        });
        word.map_or_else(|| (said.to_string(), false), |w| (w.to_string(), true))
    }
}

/// The category a heading names: an exported file writes "Tag: Phase".
fn tag(heading: &str) -> &str {
    heading.strip_prefix("Tag: ").unwrap_or(heading)
}

fn note(about: About, text: impl Into<String>) -> ReadNote {
    ReadNote {
        about,
        text: text.into(),
    }
}

fn m2(v: f64) -> String {
    format!("{v:.2} m²")
}

/// The largest figure of a column that `programme.set` takes.
fn most(column: Column) -> f64 {
    match column {
        Column::Height => 1e3,
        Column::Width | Column::Depth => 1e4,
        _ => 1e8,
    }
}

/// The largest share of circulation that `programme.set` takes.
const CIRCULATION_MAX: f64 = 10.0;

/// At most `most` characters of a text, with a note when it had more.
fn cut(what: &str, s: String, most: usize, notes: &mut Vec<ReadNote>) -> String {
    if s.chars().count() <= most {
        return s;
    }
    let said = format!("{what} is longer than {most} characters; the rest is left out");
    notes.push(note(About::Cut, said));
    s.chars()
        .take(most)
        .collect::<String>()
        .trim_end()
        .to_string()
}

/// The row of the first 30 with the most headings.
fn find_header(t: &Table) -> Option<usize> {
    let known = |r: &Vec<Cell>| {
        let named = r.iter().filter_map(|c| match c {
            Cell::Text(s) => heading(s).0,
            _ => None,
        });
        named.filter(|c| *c != Column::Skip).count()
    };
    let rows = t.rows.iter().take(30).enumerate();
    let (at, n) = rows
        .map(|(i, r)| (i, known(r)))
        .max_by_key(|(i, n)| (*n, std::cmp::Reverse(*i)))?;
    (n > 1).then_some(at)
}

/// Reads a table into proposed rows.
///
/// # Errors
///
/// `core.planning.no_columns` when no headings are found and no columns are given, or none of
/// them holds a name or a space type; `core.planning.invalid_input` for a heading row that is
/// not there.
#[allow(clippy::too_many_lines)] // One walk down the table, read from the top.
pub fn read_table(
    m: &Model,
    units: UnitChoice,
    a: &ReadTableArgs,
) -> Result<ReadTable, ModelError> {
    let none = || {
        ModelError::new(
            ErrorCode::InvalidArgument,
            "No column of rooms was found. Choose which column holds the name",
        )
        .with_module_code("core.planning.no_columns")
    };
    let t = &a.table;
    if a.header.is_some_and(|h| h >= t.rows.len()) {
        return Err(super::refused("The table has no such row of headings"));
    }
    let header = a.header.or_else(|| {
        let found = find_header(t);
        found.filter(|_| a.columns.is_none())
    });
    let width = t.rows.iter().map(Vec::len).max().unwrap_or(0);
    // The limits of a file hold for a table however it came.
    if t.rows.len() > interop::table::MAX_ROWS || width > interop::table::MAX_COLUMNS {
        return Err(super::refused(
            "The table is too large: at most 5,000 rows and 100 columns",
        ));
    }
    let mut notes = Vec::new();
    let mut columns: Vec<(Column, Option<Unit>)> = Vec::new();
    let mut headings: Vec<String> = Vec::new();
    let mut unit_column = None;
    for i in 0..width {
        let said = header.map_or_else(String::new, |h| text(t.rows[h].get(i)));
        let (read, unit) = heading(&said);
        let given = a.columns.as_ref().and_then(|c| c.get(i)).copied();
        let mut column = given.or(read).unwrap_or(if said.is_empty() {
            Column::Skip
        } else {
            Column::Tag
        });
        let again = |c: &Column| match c {
            Column::Skip => false,
            Column::Tag => {
                let mut before = columns.iter().zip(&headings);
                before.any(|(o, h)| o.0 == Column::Tag && tag(h) == tag(&said) && !said.is_empty())
            }
            c => columns.iter().any(|o| o.0 == *c),
        };
        let from = header.map_or(0, |h| h + 1);
        // "Unit" over measures gives the unit of each row; over other words, departments.
        let mut under = t.rows.iter().skip(from).map(|r| text(r.get(i)));
        let measures = ["unit", "units"].contains(&words(&said).join(" ").as_str())
            && given.is_none_or(|g| g == Column::Skip)
            && under.any(|s| unit_of(&s).is_some());
        if measures {
            unit_column = Some(i);
            column = Column::Skip;
        }
        let holds = t
            .rows
            .iter()
            .skip(from)
            .any(|r| r.get(i).is_some_and(|c| *c != Cell::Empty));
        // "No." before the name counts the lines, not the rooms.
        let serial = given.is_none()
            && column == Column::Count
            && words(&said) == ["no"]
            && !columns
                .iter()
                .any(|c| [Column::Name, Column::Type].contains(&c.0));
        if serial {
            column = Column::Skip;
        } else if again(&column)
            || (given.is_none() && said.is_empty() && holds && header.is_some())
        {
            let what = if said.is_empty() {
                "A column without a heading".to_string()
            } else {
                format!("A second column, {said},")
            };
            notes.push(note(About::ColumnLeftOut, format!("{what} is not read")));
            column = Column::Skip;
        }
        // A unit of the other kind stays: a figure under it waits (D-183 item 18).
        let measured = column.quantity().is_some() || column == Column::Size;
        columns.push((column, unit.filter(|_| measured)));
        headings.push(if said.is_empty() && column == Column::Tag {
            format!("Column {}", i + 1)
        } else {
            said
        });
    }
    let r = Reader {
        c: m.catalogue(),
        m,
        t,
        units,
        columns,
        headings,
        areas: areas(t, width),
        width,
        unit_column,
    };
    if r.first(Column::Name).is_none() && r.first(Column::Type).is_none() {
        return Err(none());
    }
    let counted = r.first(Column::Count).is_some();
    if !counted {
        notes.push(note(
            About::NoCounts,
            "There is no column of counts: each row is read as one room",
        ));
    }
    for (i, (column, unit)) in r.columns.iter().enumerate() {
        // Told of a column where a figure stands without a unit.
        let from = header.map_or(0, |h| h + 1);
        let without = |at: usize| {
            let said = text(r.cell(at, i))
                .to_lowercase()
                .replace(['×', '*', 'x'], " ");
            let said = said.replace(" by ", " ");
            let beside = r
                .unit_column
                .and_then(|c| unit_of(&text(r.cell(at, c))))
                .is_some();
            !beside && bare(&said) && said.contains(|c: char| c.is_ascii_digit())
        };
        if *column == Column::Size && unit.is_none() && (from..t.rows.len()).any(without) {
            let said = format!("{} gives no unit everywhere: as the project", r.headings[i]);
            notes.push(note(About::UnitAssumed, said));
        }
        if let (Some(q), None) = (column.quantity(), unit)
            && *column != Column::Size
            && (r.unit_column.is_none() || (from..t.rows.len()).any(without))
        {
            let unit = match (q, units.length) {
                (Quantity::Area, _) if units.area == units::AreaUnit::Ft2 => "ft²",
                (Quantity::Area, _) => "m²",
                (_, units::LengthUnit::M) => "m",
                (_, units::LengthUnit::Mm) => "mm",
                (_, units::LengthUnit::Cm) => "cm",
                _ => "feet",
            };
            let said = format!(
                "{} gives no unit: read in {unit}, as the project",
                r.headings[i]
            );
            notes.push(note(About::UnitAssumed, said));
        }
    }
    let figures = r.columns.iter().any(|c| c.0.is_figure());
    let mut walk = Walk::default();
    let mut rows: Vec<ReadRow> = Vec::new();
    let mut totals = Vec::new();
    let mut programme: Vec<Row> = Vec::new();
    let start = header.map_or(0, |h| h + 1);
    for at in start..t.rows.len() {
        let cells: Vec<usize> = (0..width)
            .filter(|i| r.cell(at, *i).is_some() && r.columns[*i].0 != Column::Skip)
            .collect();
        if cells.is_empty() {
            continue;
        }
        let answer = a
            .answers
            .iter()
            .find(|x| x.at == at)
            .cloned()
            .unwrap_or_default();
        let name_said = r.said(at, Column::Name, false);
        let first = text(r.cell(at, cells[0]));
        // A row with a number of its own is a room, though nothing else is written in it.
        let numbered = (0..width).any(|i| {
            let said = text(r.cell(at, i));
            r.columns[i].0 == Column::Skip
                && r.unit_column != Some(i)
                && said.contains(|c: char| c.is_ascii_digit())
                // "1)", "2.1" and "G-01", and no sentence.
                && said.chars().count() <= 8
                && !said.contains(char::is_whitespace)
        });
        let lone =
            matches!(r.cell(at, cells[0]), Some(Cell::Text(_))) && cells.len() == 1 && !numbered;
        let is_total = |s: &str| {
            let w = words(s);
            let end = |x: Option<&String>| x.is_some_and(|x| TOTALS.contains(&x.as_str()));
            end(w.first())
                || end(w.last())
                || w.len() > 1 && w[0] == "sub" && w[1] == "total"
                || w.len() > 1 && w[0] == "grand" && w[1] == "total"
        };
        // A row whose space type is written is a room, whatever its name; a remark is no total.
        let typed = !types(r.c, &r.said(at, Column::Type, false)).is_empty();
        let total_words = cells
            .iter()
            .filter(|i| !typed && ![Column::Notes, Column::Tag].contains(&r.columns[**i].0))
            .map(|i| text(r.cell(at, *i)))
            .find(|s| is_total(s));
        // A heading stands over rows with figures: a list of bare names has none.
        let below = || {
            let next =
                (at + 1..t.rows.len()).find(|n| t.rows[*n].iter().any(|c| *c != Cell::Empty));
            next.is_some_and(|n| !t.rows[n].iter().any(|c| is_total(&text(Some(c)))))
        };
        let read_as = answer.read_as.unwrap_or(if total_words.is_some() {
            ReadAs::Total
        } else if lone && figures && below() {
            ReadAs::Heading
        } else {
            ReadAs::Room
        });
        let mut read = ReadRow {
            at,
            read_as,
            name: if name_said.is_empty() {
                first.clone()
            } else {
                name_said.clone()
            },
            row: None,
            asks: Vec::new(),
            closest: Vec::new(),
            notes: Vec::new(),
        };
        match read_as {
            ReadAs::LeftOut => {}
            ReadAs::Heading => {
                read.name.clone_from(&first);
                if let (word, true) = r.level(&first) {
                    walk.level = Some(word);
                    walk.stretch = walk.areas.len();
                    walk.storey = Some((words(&first), walk.stretch));
                } else {
                    let small = first.chars().any(char::is_lowercase);
                    let name = first.replace('/', "-");
                    let name = cut("The department", name, NAME_MAX, &mut read.notes);
                    walk.heading(name, (cells[0], small));
                }
            }
            ReadAs::Total => {
                read.name = total_words.unwrap_or(first);
                let said = r
                    .figure(at, Column::TotalArea)
                    .or_else(|| r.figure(at, Column::Area));
                // Each figure is written to a hundredth at the coarsest.
                let n = u32::try_from(walk.areas.len()).unwrap_or(u32::MAX);
                let near = 0.01 * f64::from(n + 1);
                let known = said.as_ref().and_then(|s| s.as_ref().ok()).copied();
                let (sum, without_area) = walk.total(&read.name, known, near);
                if let Some(Err(why)) = said {
                    read.notes.push(note(About::NotRead, why));
                }
                if let Some(said) = known {
                    totals.push(ReadTotal {
                        at,
                        name: read.name.clone(),
                        said,
                        sum,
                        without_area,
                        differs: if without_area == 0 {
                            (said - sum).abs() > near
                        } else {
                            sum > said + near
                        },
                    });
                }
            }
            ReadAs::Room => {
                walk.after_heading = false;
                walk.closed = None;
                let area = room(&r, at, &answer, &walk, counted, &programme, &mut read);
                walk.areas.push(area);
                if let Some(row) = &read.row {
                    programme.push(row.clone());
                }
            }
        }
        rows.push(read);
    }
    let present = m.project.programme.as_ref();
    let set = |key: &str| {
        let s = a.settings.as_ref()?;
        let row = s.rows.iter().find(|r| words(&text(r.first())) == [key])?;
        Some(text(row.get(1))).filter(|v| !v.is_empty())
    };
    let said = set("circulation");
    let circulation = said.as_ref().and_then(|v| {
        let share = match v.strip_suffix('%') {
            Some(p) => p.trim().parse::<f64>().ok()? / 100.0,
            None => v.parse().ok()?,
        };
        (0.0..=CIRCULATION_MAX).contains(&share).then_some(share)
    });
    let template = set("template");
    // A file's words never enter the history as a template: it is one of the library or none.
    let known = template
        .clone()
        .filter(|t| m.bundle().templates().get(t).is_some());
    if let (Some(said), None) = (&template, &known) {
        let said = cut("The template", said.clone(), NAME_MAX, &mut notes);
        notes.push(note(
            About::NotRead,
            format!("No template is called {said}"),
        ));
    }
    if let (Some(said), None) = (&said, circulation) {
        let said = cut("The circulation", said.clone(), NAME_MAX, &mut notes);
        let said = format!("{said} is no share of circulation; write it as 30%");
        notes.push(note(About::NotRead, said));
    } else if circulation.is_none() {
        let share = present.map_or(0.0, |p| p.circulation) * 100.0;
        let said = format!("The table gives no circulation: {share:.1}% holds");
        notes.push(note(About::Circulation, said));
    }
    Ok(ReadTable {
        header,
        columns: r
            .headings
            .iter()
            .zip(&r.columns)
            .map(|(h, c)| ReadColumn {
                heading: h.clone(),
                column: c.0,
            })
            .collect(),
        rows,
        totals,
        notes,
        unread: t.unread.clone(),
        hidden: t.hidden.clone(),
        programme: Programme {
            template: known,
            circulation: circulation
                .or(present.map(|p| p.circulation))
                .unwrap_or(0.0),
            rows: programme,
        },
    })
}

/// Reads one row as a room into `read`; gives its departments and the area of all of it.
fn room(
    r: &Reader,
    at: usize,
    answer: &RowAnswer,
    walk: &Walk,
    counted: bool,
    before: &[Row],
    read: &mut ReadRow,
) -> (Vec<String>, Option<f64>) {
    let notes = &mut read.notes;
    let mut asks = Vec::new();
    let chosen = |given: &Option<String>, said: String| given.clone().unwrap_or(said);
    let name = chosen(&answer.name, r.said(at, Column::Name, false));
    let name = cut("The name", name.trim().to_string(), NAME_MAX, notes);
    read.name.clone_from(&name);

    // The type: as answered, by its own column, else by the name.
    let by_type = answer
        .space_type
        .clone()
        .unwrap_or_else(|| r.said(at, Column::Type, false));
    let words_of_type = if by_type.is_empty() { &name } else { &by_type };
    let found = types(r.c, words_of_type);
    let kind = if let [one] = found.as_slice() {
        Some(*one)
    } else {
        asks.push(Asks::Type);
        read.closest = if found.is_empty() {
            closest(r.c, words_of_type)
        } else {
            found.into_iter().map(offer).collect()
        };
        None
    };

    // Figures over several rows made into one hold for none of them alone.
    for (i, (column, _)) in r.columns.iter().enumerate() {
        if column.is_figure() && r.area(at, i).is_some_and(|m| m.top < m.bottom) {
            let said = format!(
                "{} is written over several rows made into one; it is read for the first alone",
                r.headings[i]
            );
            notes.push(note(About::MergedFigure, said));
        }
    }

    let count = answer.count.or_else(|| {
        if !counted {
            return Some(1);
        }
        let said = r.said(at, Column::Count, false);
        let n = super::headings::count(&said);
        if n.is_none() && !said.is_empty() {
            notes.push(note(
                About::NotRead,
                format!("{said} is not a count that can be read"),
            ));
        }
        n
    });
    if count.is_none() {
        asks.push(Asks::Count);
    }

    let unit = r
        .unit_column
        .map(|i| text(r.cell(at, i)))
        .unwrap_or_default();
    if unit.contains(char::is_alphanumeric) && unit_of(&unit).is_none() {
        let unit = cut("The unit", unit, NAME_MAX, notes);
        notes.push(note(
            About::NotRead,
            format!("{unit} is no unit of a figure"),
        ));
    }
    // Past these the command refuses the whole programme, so the row says it here.
    let mut figure = |column: Column| match r.figure(at, column) {
        Some(Ok(v)) if v > most(column) => {
            let said = r.said(at, column, false);
            notes.push(note(
                About::NotRead,
                format!("{said} is too large to be true"),
            ));
            None
        }
        Some(Ok(v)) => Some(v),
        Some(Err(why)) => {
            notes.push(note(About::NotRead, why));
            None
        }
        None => None,
    };
    let (w, d) = (figure(Column::Width), figure(Column::Depth));
    let (area, total) = (figure(Column::Area), figure(Column::TotalArea));
    let height = figure(Column::Height);
    let said = r.said(at, Column::Size, false);
    let mut size = w.zip(d).map(|(w, d)| Size::Given([w, d]));
    if w.is_some() != d.is_some() {
        let said = "A width and a depth are read only together";
        notes.push(note(About::NotRead, said));
    }
    if !said.is_empty() {
        let preset = said.to_uppercase();
        let read = if ["S", "M", "L"].contains(&preset.as_str()) {
            Ok(Size::Preset(preset))
        } else {
            r.unit(at, Column::Size, &said).and_then(|unit| {
                by(&said, unit, r.units).map_or_else(
                    || {
                        measure(&said, Quantity::Area, unit, r.units)
                            .map(|area| Size::Area { area })
                    },
                    |two| two.map(Size::Given),
                )
            })
        };
        let large = |v: f64, c: Column| v > most(c);
        match (read, &size) {
            (Err(why), _) => notes.push(note(About::NotRead, why)),
            (Ok(Size::Given([w, d])), None)
                if large(w, Column::Width) || large(d, Column::Width) =>
            {
                notes.push(note(
                    About::NotRead,
                    format!("{said} is too large to be true"),
                ));
            }
            (Ok(Size::Area { area }), None) if large(area, Column::Area) => {
                notes.push(note(
                    About::NotRead,
                    format!("{said} is too large to be true"),
                ));
            }
            (Ok(s), None) => size = Some(s),
            (Ok(s), Some(own)) => {
                let near = |a: f64, b: f64| (a - b).abs() <= 0.01 * a.max(b);
                let same = match (&s, own) {
                    (Size::Given(a), Size::Given(b)) => near(a[0], b[0]) && near(a[1], b[1]),
                    (Size::Area { area }, Size::Given(b)) => near(*area, b[0] * b[1]),
                    _ => false,
                };
                if !same {
                    let said = format!("The size says {said}; the width and the depth hold");
                    notes.push(note(About::SizeDiffers, said));
                }
            }
        }
    }
    let n = count.map(f64::from);
    let given = size.is_some();
    if size.is_none()
        && let Some(area) = area
    {
        size = Some(Size::Area { area });
    }
    if size.is_none()
        && let (Some(total), Some(n)) = (total, n)
    {
        let area = total / n;
        size = Some(Size::Area { area });
        if n > 1.0 {
            let said = format!("{} for {n} is {} each", m2(total), m2(area));
            notes.push(note(About::Divided, said));
        }
    }
    if answer.size.is_some() {
        size.clone_from(&answer.size);
    }
    if size.is_none() {
        asks.push(Asks::Size);
    }
    let one = size.as_ref().and_then(|s| match s {
        Size::Area { area } => Some(*area),
        Size::Given([w, d]) => Some(w * d),
        Size::Preset(p) => kind.and_then(|k| k.presets.get(p)).map(|[w, d]| w * d),
    });
    // What the sheet says twice must agree, to 1%.
    let far = |a: f64, b: f64| (a - b).abs() > 0.01 * a.max(b);
    if let (true, Some(one), Some(area), None) = (given, one, area, &answer.size)
        && far(one, area)
    {
        let said = format!(
            "The size gives {}, the area says {}; the size holds",
            m2(one),
            m2(area)
        );
        notes.push(note(About::SizeDiffers, said));
    }
    let own = one.zip(n).map(|(a, n)| a * n);
    if let (Some(own), Some(total)) = (own, total)
        && far(own, total)
    {
        let said = format!(
            "{} is said, {} is the count times one; the count and the area of one hold",
            m2(total),
            m2(own)
        );
        notes.push(note(About::TotalDiffers, said));
    }

    let level = {
        let said = r.said(at, Column::Level, true);
        if said.is_empty() {
            walk.level.clone()
        } else {
            let (word, known) = r.level(&said);
            if !known {
                notes.push(note(
                    About::UnknownLevel,
                    format!("No storey is called {said}; the word is kept"),
                ));
            }
            Some(cut("The storey", word, NAME_MAX, notes))
        }
    };
    let mut path = walk.path();
    let own_path: Vec<String> = [Column::Department, Column::SubDepartment]
        .iter()
        .flat_map(|c| {
            let said = r.said(at, *c, true);
            said.split('/')
                .map(|p| p.trim().to_string())
                .filter(|p| !p.is_empty())
                .collect::<Vec<_>>()
        })
        .collect();
    if !own_path.is_empty() {
        path = own_path;
    }
    let unit = (!path.is_empty()).then(|| cut("The department", path.join(" / "), NAME_MAX, notes));
    let said = r.said(at, Column::AreaType, false);
    let area_type = match words(&said).join(" ").as_str() {
        "" => None,
        "net" | "carpet" => Some(AreaType::Net),
        "gross" | "gross only" => Some(AreaType::Gross),
        "excluded" | "left out" | "outdoor" => Some(AreaType::Excluded),
        _ => {
            notes.push(note(
                About::NotRead,
                format!("{said} is not net, gross or excluded; the library's own holds"),
            ));
            None
        }
    };
    let said = r.said(at, Column::Notes, false);
    let own_notes = (!said.is_empty()).then(|| cut("The note", said, NOTES_MAX, notes));
    let mut tags: Vec<Tag> = Vec::new();
    for (i, (column, _)) in r.columns.iter().enumerate() {
        let value = text(r.cell(at, i));
        let heading = tag(&r.headings[i]);
        if *column == Column::Tag
            && !value.is_empty()
            && !tags.iter().any(|t| t.category == heading)
        {
            tags.push(Tag {
                category: cut("The heading", heading.to_string(), NAME_MAX, notes),
                value: cut(heading, value, NAME_MAX, notes),
            });
        }
    }
    let name = (!name.is_empty()).then_some(name);
    if name.is_none() && (kind.is_none() || matches!(size, Some(Size::Area { .. }))) {
        asks.push(Asks::Name);
    }
    asks.sort_unstable();
    if let (true, Some(kind), Some(count), Some(size)) = (asks.is_empty(), kind, count, size) {
        let row = Row {
            name,
            space_type: kind.id.clone(),
            count,
            size,
            level,
            unit,
            area_type,
            height,
            notes: own_notes,
            tags,
        };
        let same = |o: &Row| {
            row.name.is_some()
                && o.name == row.name
                && o.space_type == row.space_type
                && o.departments() == row.departments()
                && o.level == row.level
        };
        if before.iter().any(same) {
            asks.push(Asks::Another);
        } else {
            read.row = Some(row);
        }
    }
    read.asks = asks;
    (path, total.or(own))
}
