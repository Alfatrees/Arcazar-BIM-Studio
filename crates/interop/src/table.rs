//! Tables of cells (B0.15, `core.interop`): read from a CSV or XLSX file or from pasted text,
//! and written to one. A file is untrusted input: past the limits it is refused before it is
//! held in memory, and nothing in it is acted on. A formula is never computed: its saved
//! value is read, and one without is named.

use serde::{Deserialize, Serialize};

/// The most bytes of a file.
pub const MAX_BYTES: usize = 5 * 1024 * 1024;
/// The most bytes an XLSX file unpacks to.
pub const MAX_UNPACKED: usize = 50 * 1024 * 1024;
/// The most rows.
pub const MAX_ROWS: usize = 5000;
/// The most columns.
pub const MAX_COLUMNS: usize = 100;

/// One cell: a number, a text, or nothing.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(untagged)]
pub enum Cell {
    /// A number.
    Number(f64),
    /// A text, as it stands in the file.
    Text(String),
    /// Nothing.
    #[default]
    Empty,
}

/// Cells made into one: rows and columns from 0, both ends included.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Merged {
    /// Its first row.
    pub top: usize,
    /// Its first column.
    pub left: usize,
    /// Its last row.
    pub bottom: usize,
    /// Its last column.
    pub right: usize,
}

/// Why a cell holds something that was not read.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case")]
pub enum Why {
    /// A formula without a saved value.
    Formula,
    /// An error of the spreadsheet, such as `#REF!`.
    Error,
    /// A date or a time. Spreadsheets turn `10-12` into one.
    Date,
}

/// A cell that was not read.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Unread {
    /// Its row, from 0.
    pub row: usize,
    /// Its column, from 0.
    pub column: usize,
    /// Why.
    pub why: Why,
}

/// A table.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Table {
    /// Its rows, each as long as its last cell that holds something.
    pub rows: Vec<Vec<Cell>>,
    /// Cells made into one; the first holds the value.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub merged: Vec<Merged>,
    /// The rows a person hid in the spreadsheet. They are read.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub hidden: Vec<usize>,
    /// The cells that were not read.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub unread: Vec<Unread>,
}

#[cfg(feature = "files")]
pub use files::{csv, read_text, read_xlsx, sheets, text_of, xlsx};

#[cfg(feature = "files")]
pub(crate) mod files {
    use super::{Cell, MAX_BYTES, MAX_COLUMNS, MAX_ROWS, Table};
    use crate::error::{InteropError, InteropErrorCode};
    use crate::workbook::{Book, pack};

    pub(crate) fn unreadable() -> InteropError {
        InteropError::new(
            InteropErrorCode::TableUnreadable,
            "This file could not be read as a spreadsheet. Save it as XLSX or CSV and try again.",
        )
    }

    pub(crate) fn too_large() -> InteropError {
        InteropError::new(
            InteropErrorCode::TableTooLarge,
            "This file is too large: at most 5 MB, 5,000 rows and 100 columns",
        )
    }

    // Text ------------------------------------------------------------------------------

    /// What Windows-1252 has at 0x80 to 0x9F; elsewhere it is Unicode's own first 256.
    const WINDOWS: [char; 32] = [
        '€', '\u{81}', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '\u{8d}', 'Ž',
        '\u{8f}', '\u{90}', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '\u{9d}',
        'ž', 'Ÿ',
    ];

    /// The text of a CSV file: UTF-8, UTF-16 by its mark or its zeros, else Windows-1252.
    ///
    /// # Errors
    ///
    /// `TableTooLarge`; `TableUnreadable` for bytes that are no text.
    pub fn text_of(bytes: &[u8]) -> Result<String, InteropError> {
        if bytes.len() > MAX_BYTES {
            return Err(too_large());
        }
        let wide = |b: &[u8], read: fn([u8; 2]) -> u16| {
            let units: Vec<u16> = b.as_chunks::<2>().0.iter().map(|p| read(*p)).collect();
            String::from_utf16(&units).map_err(|_| unreadable())
        };
        let zeros = |from: usize| {
            let half = bytes.len() / 2;
            half > 0
                && bytes
                    .iter()
                    .skip(from)
                    .step_by(2)
                    .filter(|b| **b == 0)
                    .count()
                    * 2
                    > half
        };
        let text = match bytes {
            [0xEF, 0xBB, 0xBF, rest @ ..] => {
                String::from_utf8(rest.to_vec()).map_err(|_| unreadable())?
            }
            [0xFF, 0xFE, rest @ ..] => wide(rest, u16::from_le_bytes)?,
            [0xFE, 0xFF, rest @ ..] => wide(rest, u16::from_be_bytes)?,
            _ if zeros(1) => wide(bytes, u16::from_le_bytes)?,
            _ if zeros(0) => wide(bytes, u16::from_be_bytes)?,
            _ => std::str::from_utf8(bytes).map_or_else(
                |_| {
                    let one = |b: &u8| match b {
                        0x80..=0x9F => WINDOWS[usize::from(b - 0x80)],
                        b => char::from(*b),
                    };
                    bytes.iter().map(one).collect()
                },
                str::to_string,
            ),
        };
        let odd = |c: char| c.is_control() && !['\t', '\r', '\n'].contains(&c);
        if text.contains(odd) {
            return Err(unreadable());
        }
        Ok(text)
    }

    /// The rows of `text` by one separator: a field in quotation marks may hold it, and lines.
    /// Stops after `most` rows, or a row ten times as wide as any table; says whether it did.
    fn split(text: &str, separator: char, most: usize) -> (Vec<Vec<String>>, bool) {
        let mut rows = vec![Vec::new()];
        let mut field = String::new();
        let mut quoted = false;
        let mut chars = text.chars().peekable();
        while let Some(c) = chars.next() {
            if quoted {
                match c {
                    '"' if chars.peek() == Some(&'"') => {
                        chars.next();
                        field.push('"');
                    }
                    '"' => quoted = false,
                    c => field.push(c),
                }
            } else if c == '"' && field.is_empty() {
                quoted = true;
            } else if c == separator || c == '\n' || c == '\r' {
                if let Some(r) = rows.last_mut() {
                    r.push(std::mem::take(&mut field));
                    if r.len() > 10 * MAX_COLUMNS {
                        return (rows, true);
                    }
                }
                if c != separator {
                    if c == '\r' && chars.peek() == Some(&'\n') {
                        chars.next();
                    }
                    if rows.len() >= most {
                        return (rows, chars.peek().is_some());
                    }
                    rows.push(Vec::new());
                }
            } else {
                field.push(c);
            }
        }
        if let Some(r) = rows.last_mut() {
            r.push(field);
        }
        (rows, false)
    }

    /// The separator that parts the first rows into the most columns, as most of them agree.
    fn separator(text: &str) -> char {
        let columns = |s: char| {
            let (rows, _) = split(text, s, 40);
            let mut widths: Vec<usize> = rows.iter().map(Vec::len).filter(|n| *n > 1).collect();
            widths.sort_unstable();
            (
                widths.len(),
                widths.get(widths.len() / 2).copied().unwrap_or(0),
            )
        };
        ['\t', ';', ',']
            .into_iter()
            .rev()
            .max_by_key(|s| {
                let (rows, width) = columns(*s);
                // Of two that part alike, the one that stands beside quotation marks.
                let beside = [format!("{s}\""), format!("\"{s}")];
                let quoted = beside.iter().any(|b| text.contains(b.as_str()));
                (rows * width, quoted)
            })
            .unwrap_or(',')
    }

    /// The table of a CSV file's text, or of cells pasted from a spreadsheet: parted by tabs,
    /// semicolons or commas, whichever the text uses. Every cell is a text.
    ///
    /// # Errors
    ///
    /// `TableTooLarge`.
    pub fn read_text(text: &str) -> Result<Table, InteropError> {
        if text.len() > 2 * MAX_BYTES {
            return Err(too_large());
        }
        let cell = |f: String| {
            let text = unmarked(&f);
            if text.trim().is_empty() {
                Cell::Empty
            } else {
                Cell::Text(text)
            }
        };
        // Empty lines at the end are no rows, within reason.
        let (rows, cut) = split(text, separator(text), 4 * MAX_ROWS);
        if cut {
            return Err(too_large());
        }
        let rows = rows
            .into_iter()
            .map(|r| r.into_iter().map(cell).collect())
            .collect();
        trimmed(Table {
            rows,
            ..Table::default()
        })
    }

    /// Without the empty ends of its rows and of itself, and within the limits.
    fn trimmed(mut t: Table) -> Result<Table, InteropError> {
        for r in &mut t.rows {
            let n = r
                .iter()
                .rposition(|c| *c != Cell::Empty)
                .map_or(0, |i| i + 1);
            r.truncate(n);
        }
        let n = t
            .rows
            .iter()
            .rposition(|r| !r.is_empty())
            .map_or(0, |i| i + 1);
        t.rows.truncate(n);
        if n > MAX_ROWS || t.rows.iter().any(|r| r.len() > MAX_COLUMNS) {
            return Err(too_large());
        }
        Ok(t)
    }

    /// What starts a formula in a spreadsheet.
    const RUNS: [char; 8] = ['=', '+', '-', '@', '＝', '＋', '－', '＠'];

    /// Whether a spreadsheet might run the text, behind blanks and marks too. A text that has
    /// the mark already gets one more, so that it comes back as it was.
    fn runs(s: &str) -> bool {
        let skip = |c: char| ['\'', '"'].contains(&c) || c.is_whitespace() || c.is_control();
        s.trim_start_matches(skip).starts_with(RUNS)
    }

    /// Where a spreadsheet of another language, or a broken quotation, starts a new cell.
    const PARTS: [char; 4] = [';', '\t', '\n', '\r'];

    /// The text with a `'` before what a spreadsheet would run: at its start and after each of
    /// `PARTS`.
    fn marked(s: &str) -> String {
        let mark = |p: &str| if runs(p) { "'" } else { "" };
        let mut out = String::from(mark(s));
        for (i, p) in s.split_inclusive(PARTS).enumerate() {
            if i > 0 {
                out.push_str(mark(p));
            }
            out.push_str(p);
        }
        out
    }

    /// The text without the marks of `marked`.
    fn unmarked(s: &str) -> String {
        let bare = |p: &str| match p.strip_prefix('\'') {
            Some(rest) if runs(rest) => rest.to_string(),
            _ => p.to_string(),
        };
        let whole = bare(s);
        let parts = whole.split_inclusive(PARTS).enumerate();
        parts
            .map(|(i, p)| if i > 0 { bare(p) } else { p.to_string() })
            .collect()
    }

    /// A CSV file of the table: commas, UTF-8 with its mark, so that a spreadsheet shows every
    /// script. A text a spreadsheet would run as a formula gets a `'` before it.
    #[must_use]
    pub fn csv(t: &Table) -> Vec<u8> {
        let field = |c: &Cell| {
            let text = match c {
                Cell::Empty => String::new(),
                Cell::Number(n) => n.to_string(),
                Cell::Text(s) => marked(s),
            };
            if text.contains(['"', ',', ';', '\t', '\n', '\r']) {
                format!("\"{}\"", text.replace('"', "\"\""))
            } else {
                text
            }
        };
        let mut out = String::from("\u{feff}");
        for r in &t.rows {
            let fields: Vec<String> = r.iter().map(field).collect();
            out.push_str(&fields.join(","));
            out.push_str("\r\n");
        }
        out.into_bytes()
    }

    // XLSX ------------------------------------------------------------------------------

    fn open(bytes: &[u8]) -> Result<Book, InteropError> {
        if bytes.len() > MAX_BYTES {
            return Err(too_large());
        }
        Book::open(bytes)
    }

    /// The names of the sheets of an XLSX file that a person sees, in their order.
    ///
    /// # Errors
    ///
    /// `TableUnreadable`, `TableTooLarge`.
    pub fn sheets(bytes: &[u8]) -> Result<Vec<String>, InteropError> {
        let all = open(bytes)?.sheets;
        let seen: Vec<String> = all.into_iter().filter(|s| s.2).map(|s| s.0).collect();
        if seen.is_empty() {
            return Err(unreadable());
        }
        Ok(seen)
    }

    /// The table of one sheet of an XLSX file.
    ///
    /// # Errors
    ///
    /// `TableUnreadable`, also for a sheet that is not there; `TableTooLarge`.
    pub fn read_xlsx(bytes: &[u8], sheet: &str) -> Result<Table, InteropError> {
        let mut t = open(bytes)?.table(sheet)?;
        let rows = &t.rows;
        t.hidden
            .retain(|r| rows.get(*r).is_some_and(|r| !r.is_empty()));
        trimmed(t)
    }

    /// The letters of a column: 0 is A, 26 is AA.
    fn letters(mut column: usize) -> String {
        let mut out = String::new();
        loop {
            #[allow(clippy::cast_possible_truncation)] // Below 26.
            out.insert(0, char::from(b'A' + (column % 26) as u8));
            if column < 26 {
                return out;
            }
            column = column / 26 - 1;
        }
    }

    fn escaped(s: &str) -> String {
        s.chars()
            .filter(|c| !c.is_control() || ['\t', '\n'].contains(c))
            .map(|c| match c {
                '&' => "&amp;".to_string(),
                '<' => "&lt;".to_string(),
                '>' => "&gt;".to_string(),
                '"' => "&quot;".to_string(),
                c => c.to_string(),
            })
            .collect()
    }

    /// An XLSX file of the named tables, one sheet each (D-183 items 15 and 16). The same tables give the same bytes. A name has at most 31 characters and none of
    /// `[]:*?/\`, as a spreadsheet asks.
    ///
    /// # Errors
    ///
    /// `Invalid` when no table is given or a name is not one a spreadsheet takes.
    pub fn xlsx(tables: &[(&str, &Table)]) -> Result<Vec<u8>, InteropError> {
        let fault = |n: &str| {
            n.is_empty()
                || n.chars().count() > 31
                || n.contains(['[', ']', ':', '*', '?', '/', '\\'])
        };
        if tables.is_empty() || tables.iter().any(|(n, _)| fault(n)) {
            let said = "a sheet's name has 1 to 31 characters and none of [ ] : * ? / \\";
            return Err(InteropError::new(InteropErrorCode::Invalid, said));
        }
        let head = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n";
        let main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        let rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
        let package = "http://schemas.openxmlformats.org/package/2006";
        let kind = "application/vnd.openxmlformats-officedocument.spreadsheetml";
        let (mut types, mut names, mut links) = (String::new(), String::new(), String::new());
        let mut parts = Vec::new();
        for (i, (name, t)) in tables.iter().enumerate() {
            let n = i + 1;
            types += &format!(
                "<Override PartName=\"/xl/worksheets/sheet{n}.xml\" ContentType=\"{kind}.worksheet+xml\"/>"
            );
            names += &format!(
                "<sheet name=\"{}\" sheetId=\"{n}\" r:id=\"rId{n}\"/>",
                escaped(name)
            );
            links += &format!(
                "<Relationship Id=\"rId{n}\" Type=\"{rel}/worksheet\" Target=\"worksheets/sheet{n}.xml\"/>"
            );
            let mut rows = String::new();
            for (r, row) in t.rows.iter().enumerate() {
                rows += &format!("<row r=\"{}\">", r + 1);
                for (c, cell) in row.iter().enumerate() {
                    let at = format!("{}{}", letters(c), r + 1);
                    match cell {
                        Cell::Empty => {}
                        Cell::Number(v) => rows += &format!("<c r=\"{at}\"><v>{v}</v></c>"),
                        Cell::Text(s) => {
                            rows += &format!(
                                "<c r=\"{at}\" t=\"inlineStr\"><is><t xml:space=\"preserve\">{}</t></is></c>",
                                escaped(s)
                            );
                        }
                    }
                }
                rows += "</row>";
            }
            parts.push((
                format!("xl/worksheets/sheet{n}.xml"),
                format!(
                    "{head}<worksheet xmlns=\"{main}\"><sheetData>{rows}</sheetData></worksheet>"
                ),
            ));
        }
        let relationships = |inner: &str| {
            format!(
                "{head}<Relationships xmlns=\"{package}/relationships\">{inner}</Relationships>"
            )
        };
        parts.splice(
            0..0,
            [
                (
                    "[Content_Types].xml".to_string(),
                    format!(
                        "{head}<Types xmlns=\"{package}/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"{kind}.sheet.main+xml\"/>{types}</Types>"
                    ),
                ),
                (
                    "_rels/.rels".to_string(),
                    relationships(&format!(
                        "<Relationship Id=\"rId1\" Type=\"{rel}/officeDocument\" Target=\"xl/workbook.xml\"/>"
                    )),
                ),
                (
                    "xl/workbook.xml".to_string(),
                    format!(
                        "{head}<workbook xmlns=\"{main}\" xmlns:r=\"{rel}\"><sheets>{names}</sheets></workbook>"
                    ),
                ),
                ("xl/_rels/workbook.xml.rels".to_string(), relationships(&links)),
            ],
        );
        Ok(pack(&parts))
    }
}
