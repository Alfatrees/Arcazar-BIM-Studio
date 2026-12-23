//! The inside of an XLSX file (B0.15, D-183 item 16): the packed parts, and the few of them a
//! table needs. Our own, because the ready-made readers bring a clock and random numbers into
//! the core. Everything here is untrusted input.

use std::collections::BTreeMap;

use quick_xml::events::{BytesStart, Event};
use quick_xml::{Reader, XmlVersion};

use crate::error::InteropError;
use crate::table::files::{too_large, unreadable};
use crate::table::{Cell, MAX_COLUMNS, MAX_ROWS, MAX_UNPACKED, Merged, Table, Unread, Why};

type Read<T> = Result<T, InteropError>;
/// The parts of a file by their names.
pub type Parts = BTreeMap<String, Vec<u8>>;

// The container ------------------------------------------------------------------------

/// The check sum of a ZIP file's part (CRC-32, polynomial EDB88320).
fn check_sum(bytes: &[u8]) -> u32 {
    const TABLE: [u32; 256] = {
        let mut t = [0_u32; 256];
        let mut i = 0;
        while i < 256 {
            #[allow(clippy::cast_possible_truncation)] // Below 256.
            let mut c = i as u32;
            let mut k = 0;
            while k < 8 {
                c = if c & 1 == 1 {
                    0xEDB8_8320 ^ (c >> 1)
                } else {
                    c >> 1
                };
                k += 1;
            }
            t[i] = c;
            i += 1;
        }
        t
    };
    !bytes.iter().fold(!0, |c, b| {
        TABLE[usize::from(c.to_le_bytes()[0] ^ b)] ^ (c >> 8)
    })
}

/// A number of two bytes at `at`.
fn two(b: &[u8], at: usize) -> Option<usize> {
    let n = b.get(at..at.checked_add(2)?)?;
    Some(usize::from(u16::from_le_bytes([n[0], n[1]])))
}

/// A number of four bytes at `at`.
fn four(b: &[u8], at: usize) -> Option<u32> {
    let n = b.get(at..at.checked_add(4)?)?;
    Some(u32::from_le_bytes([n[0], n[1], n[2], n[3]]))
}

/// Unpacks every part, at most `MAX_UNPACKED` bytes together, whatever the file says of itself.
pub fn unpack(file: &[u8]) -> Read<Parts> {
    // The end record: 22 bytes, then a comment of up to 65,535.
    let end = (file.len().saturating_sub(22 + 65_535)..file.len())
        .rev()
        .find(|i| file[*i..].starts_with(b"PK\x05\x06"))
        .ok_or_else(unreadable)?;
    let start = |at| four(file, at).map(|n| n as usize);
    let mut at = start(end + 16).ok_or_else(unreadable)?;
    let mut left = MAX_UNPACKED;
    // Parts of an honest file lie one after another. Entries that name the same data again
    // would cost its unpacking each time.
    let mut packed = file.len();
    let mut parts = Parts::new();
    for _ in 0..two(file, end + 10).ok_or_else(unreadable)? {
        let one = || {
            let h = file.get(at..).filter(|h| h.starts_with(b"PK\x01\x02"))?;
            let (name, extra, comment) = (two(h, 28)?, two(h, 30)?, two(h, 32)?);
            let local = start(at + 42)?;
            let l = file.get(local..).filter(|l| l.starts_with(b"PK\x03\x04"))?;
            let data = l.get(30 + two(l, 26)? + two(l, 28)?..)?;
            let locked = two(h, 8)? & 1 == 1;
            let how = two(h, 10).filter(|_| !locked)?;
            let named = String::from_utf8_lossy(h.get(46..46 + name)?).replace('\\', "/");
            let size = four(h, 20)? as usize;
            Some((
                46 + name + extra + comment,
                how,
                named,
                four(h, 16)?,
                data,
                size,
            ))
        };
        let (next, how, name, sum, data, size) = one().ok_or_else(unreadable)?;
        at += next;
        let data = data.get(..size).ok_or_else(unreadable)?;
        packed = packed.checked_sub(size).ok_or_else(unreadable)?;
        let bytes =
            match how {
                0 => data.to_vec(),
                8 => miniz_oxide::inflate::decompress_to_vec_with_limit(data, left + 1).map_err(
                    |e| match e.status {
                        miniz_oxide::inflate::TINFLStatus::HasMoreOutput => too_large(),
                        _ => unreadable(),
                    },
                )?,
                _ => return Err(unreadable()),
            };
        left = left.checked_sub(bytes.len()).ok_or_else(too_large)?;
        if check_sum(&bytes) != sum {
            return Err(unreadable());
        }
        parts.insert(name, bytes);
    }
    Ok(parts)
}

/// Packs the parts into one file. No date is written, so the same parts give the same bytes.
pub fn pack(parts: &[(String, String)]) -> Vec<u8> {
    // At most a table of 5,000 rows: far below the four bytes of a size.
    let short = |n: usize| u16::try_from(n).unwrap_or(u16::MAX).to_le_bytes();
    let long = |n: usize| u32::try_from(n).unwrap_or(u32::MAX).to_le_bytes();
    let (mut out, mut directory) = (Vec::new(), Vec::new());
    for (name, text) in parts {
        let data = miniz_oxide::deflate::compress_to_vec(text.as_bytes(), 6);
        // Version 2.0, no flags, deflate, no time, 1 January 1980.
        let mut head = vec![20, 0, 0, 0, 8, 0, 0, 0, 0x21, 0];
        head.extend(check_sum(text.as_bytes()).to_le_bytes());
        head.extend(long(data.len()));
        head.extend(long(text.len()));
        head.extend(short(name.len()));
        head.extend([0, 0]);
        directory.extend(b"PK\x01\x02\x14\x00");
        directory.extend(&head);
        directory.extend([0; 10]);
        directory.extend(long(out.len()));
        directory.extend(name.as_bytes());
        out.extend(b"PK\x03\x04");
        out.extend(head);
        out.extend(name.as_bytes());
        out.extend(data);
    }
    let at = out.len();
    out.extend(&directory);
    out.extend(b"PK\x05\x06\0\0\0\0");
    out.extend(short(parts.len()));
    out.extend(short(parts.len()));
    out.extend(long(directory.len()));
    out.extend(long(at));
    out.extend([0, 0]);
    out
}

// The parts ----------------------------------------------------------------------------

/// What a part is made of, in its order.
enum Piece<'a> {
    Open(&'a str, &'a BytesStart<'a>),
    Close(&'a str),
    Text(&'a str),
}

/// Gives every piece of the part called `name`; none when it is not there.
fn walk(parts: &Parts, name: &str, mut give: impl FnMut(Piece) -> Read<()>) -> Read<()> {
    let Some(bytes) = parts.get(name) else {
        return Ok(());
    };
    let text = std::str::from_utf8(bytes).map_err(|_| unreadable())?;
    let mut reader = Reader::from_str(text.trim_start_matches('\u{feff}'));
    reader.config_mut().expand_empty_elements = true;
    let mut depth = 0_usize;
    loop {
        match reader.read_event().map_err(|_| unreadable())? {
            Event::Start(e) => {
                depth += 1;
                give(Piece::Open(e.local_name().as_ref(), &e))?;
            }
            Event::End(e) => {
                depth = depth.saturating_sub(1);
                give(Piece::Close(e.local_name().as_ref()))?;
            }
            Event::Text(e) => give(Piece::Text(&e.xml10_content()))?,
            Event::CData(e) => give(Piece::Text(&e.xml10_content()))?,
            // An entity of the file's own is refused: it could stand for any amount of text.
            Event::GeneralRef(e) => match e.resolve_char_ref().map_err(|_| unreadable())? {
                Some(c) => give(Piece::Text(c.encode_utf8(&mut [0; 4])))?,
                None => give(Piece::Text(
                    quick_xml::escape::resolve_predefined_entity(&e).ok_or_else(unreadable)?,
                ))?,
            },
            Event::Eof if depth == 0 => return Ok(()),
            Event::Eof => return Err(unreadable()),
            _ => {}
        }
    }
}

/// One attribute by its name without a namespace.
fn attribute(e: &BytesStart, name: &str) -> Read<Option<String>> {
    for a in e.attributes().with_checks(false) {
        let a = a.map_err(|_| unreadable())?;
        if a.key.local_name().as_ref() == name {
            let value = a.normalized_value(XmlVersion::Implicit1_0);
            return Ok(Some(value.map_err(|_| unreadable())?.into_owned()));
        }
    }
    Ok(None)
}

fn on(e: &BytesStart, name: &str) -> Read<bool> {
    Ok(attribute(e, name)?.is_some_and(|v| v == "1" || v == "true"))
}

/// The links of a part: each one's identifier, the last word of its type, and the part it
/// leads to.
fn links(parts: &Parts, of: &str) -> Read<Vec<(String, String, String)>> {
    let (folder, file) = of.rsplit_once('/').unwrap_or(("", of));
    let within = if folder.is_empty() {
        String::new()
    } else {
        format!("{folder}/")
    };
    let mut out = Vec::new();
    walk(parts, &format!("{within}_rels/{file}.rels"), |p| {
        if let Piece::Open("Relationship", e) = p {
            let get = |name| Ok(attribute(e, name)?.unwrap_or_default());
            let (kind, target) = (get("Type")?, get("Target")?);
            let to = match target.strip_prefix('/') {
                Some(whole) => whole.to_string(),
                None => format!("{within}{target}"),
            };
            let last = kind.rsplit('/').next().unwrap_or_default().to_string();
            out.push((get("Id")?, last, to));
        }
        Ok(())
    })?;
    Ok(out)
}

/// A file opened: its parts, the links of its workbook, and its sheets.
pub struct Book {
    parts: Parts,
    links: Vec<(String, String, String)>,
    /// Each sheet's name, the part that holds it, and whether a person sees it.
    pub sheets: Vec<(String, String, bool)>,
}

impl Book {
    pub fn open(file: &[u8]) -> Read<Self> {
        let parts = unpack(file)?;
        let first = links(&parts, "")?;
        let book = first
            .into_iter()
            .find(|l| l.1 == "officeDocument")
            .map_or_else(|| "xl/workbook.xml".to_string(), |l| l.2);
        let links = links(&parts, &book)?;
        let by_id: BTreeMap<&str, &(String, String, String)> =
            links.iter().map(|l| (l.0.as_str(), l)).collect();
        let mut sheets = Vec::new();
        walk(&parts, &book, |p| {
            if let Piece::Open("sheet", e) = p {
                let id = attribute(e, "id")?;
                let link = id.and_then(|id| by_id.get(id.as_str()).copied());
                let link = link.filter(|l| l.1 == "worksheet");
                let name = attribute(e, "name")?;
                // A chart has a sheet of its own, which holds no cells.
                if let (Some(l), Some(name)) = (link, name) {
                    let seen = attribute(e, "state")?.is_none_or(|s| s == "visible");
                    sheets.push((name, l.2.clone(), seen));
                }
            }
            Ok(())
        })?;
        Ok(Self {
            parts,
            links,
            sheets,
        })
    }

    fn linked(&self, kind: &str) -> &str {
        let link = self.links.iter().find(|l| l.1 == kind);
        link.map_or("", |l| l.2.as_str())
    }

    /// The texts the cells name by their number.
    fn texts(&self) -> Read<Vec<String>> {
        let mut out = Vec::new();
        let (mut now, mut reads, mut sound) = (String::new(), false, false);
        walk(&self.parts, self.linked("sharedStrings"), |p| {
            match p {
                Piece::Open("si", _) => now.clear(),
                // How a word sounds, beside Japanese text, is no part of it.
                Piece::Open("rPh", _) => sound = true,
                Piece::Close("rPh") => sound = false,
                Piece::Open("t", _) => reads = !sound,
                Piece::Close("t") => reads = false,
                Piece::Text(s) if reads => now.push_str(s),
                Piece::Close("si") => out.push(std::mem::take(&mut now)),
                _ => {}
            }
            Ok(())
        })?;
        Ok(out)
    }

    /// For each style of a cell, whether it shows a date or a time.
    fn dates(&self) -> Read<Vec<bool>> {
        let mut own: BTreeMap<String, bool> = BTreeMap::new();
        let mut out = Vec::new();
        let mut cells = false;
        walk(&self.parts, self.linked("styles"), |p| {
            match p {
                Piece::Open("numFmt", e) => {
                    let code = attribute(e, "formatCode")?.unwrap_or_default();
                    own.insert(attribute(e, "numFmtId")?.unwrap_or_default(), dated(&code));
                }
                Piece::Open("cellXfs", _) => cells = true,
                Piece::Close("cellXfs") => cells = false,
                Piece::Open("xf", e) if cells => {
                    let id = attribute(e, "numFmtId")?.unwrap_or_default();
                    // The formats every spreadsheet has, by their numbers (ECMA-376, 18.8.30).
                    let known = || {
                        let n = id.parse::<u32>().unwrap_or(0);
                        matches!(n, 14..=22 | 27..=36 | 45..=47 | 50..=58)
                    };
                    out.push(own.get(&id).copied().unwrap_or_else(known));
                }
                _ => {}
            }
            Ok(())
        })?;
        Ok(out)
    }

    /// The table of the sheet `name`, not yet cut to its cells.
    pub fn table(&self, name: &str) -> Read<Table> {
        let sheet = self.sheets.iter().find(|s| s.0 == name);
        let part = &sheet.ok_or_else(unreadable)?.1;
        if !self.parts.contains_key(part) {
            return Err(unreadable());
        }
        let mut s = Sheet {
            texts: self.texts()?,
            dates: self.dates()?,
            row: 0,
            column: 0,
            now: Now::default(),
            reads: false,
            sound: false,
            left: MAX_UNPACKED,
            t: Table::default(),
        };
        walk(&self.parts, part, |p| s.take(&p))?;
        Ok(s.t)
    }
}

/// Whether a number format shows a date or a time: it has one of their letters outside
/// quotation marks, escaped characters and square brackets, or an elapsed time in brackets.
fn dated(code: &str) -> bool {
    let mut chars = code.chars();
    while let Some(c) = chars.next() {
        match c {
            '"' => while chars.next().is_some_and(|c| c != '"') {},
            '\\' | '_' | '*' => drop(chars.next()),
            '[' => {
                let inner: String = chars.by_ref().take_while(|c| *c != ']').collect();
                let time = |c| ['h', 'm', 's'].contains(&c);
                if !inner.is_empty() && inner.to_ascii_lowercase().chars().all(time) {
                    return true;
                }
            }
            c if "dmyhs".contains(c.to_ascii_lowercase()) => return true,
            _ => {}
        }
    }
    false
}

/// The cell being read.
#[derive(Default)]
struct Now {
    kind: String,
    style: usize,
    formula: bool,
    valued: bool,
    text: String,
}

struct Sheet {
    texts: Vec<String>,
    dates: Vec<bool>,
    /// The row and the column of the cell being read, from 0.
    row: usize,
    column: usize,
    now: Now,
    /// Whether the text met is the cell's.
    reads: bool,
    sound: bool,
    /// How many more bytes of text may be held: a file can name one long text many times.
    left: usize,
    t: Table,
}

/// A cell's place from its name, `B3`: its row and its column from 0.
fn place(name: &str) -> Option<(usize, usize)> {
    let split = name.find(|c: char| c.is_ascii_digit())?;
    let (letters, digits) = name.split_at(split);
    if !(1..=3).contains(&letters.len()) || !letters.bytes().all(|b| b.is_ascii_uppercase()) {
        return None;
    }
    let column = letters
        .bytes()
        .fold(0, |n, b| n * 26 + usize::from(b - b'A') + 1);
    let row = digits.parse::<u32>().ok()?.checked_sub(1)?;
    Some((row as usize, column - 1))
}

impl Sheet {
    fn take(&mut self, p: &Piece) -> Read<()> {
        match p {
            Piece::Open("row", e) => {
                if let Some(r) = attribute(e, "r")? {
                    let n = r.parse::<u32>().ok().and_then(|n| n.checked_sub(1));
                    self.row = n.ok_or_else(unreadable)? as usize;
                }
                self.column = 0;
                if on(e, "hidden")? {
                    self.t.hidden.push(self.row);
                }
            }
            Piece::Close("row") => self.row += 1,
            Piece::Open("c", e) => {
                if let Some(r) = attribute(e, "r")? {
                    (self.row, self.column) = place(&r).ok_or_else(unreadable)?;
                }
                let style = attribute(e, "s")?.and_then(|s| s.parse().ok());
                self.now = Now {
                    kind: attribute(e, "t")?.unwrap_or_default(),
                    style: style.unwrap_or(0),
                    ..Now::default()
                };
            }
            Piece::Open("f", _) => self.now.formula = true,
            Piece::Open("rPh", _) => self.sound = true,
            Piece::Close("rPh") => self.sound = false,
            Piece::Open("v", _) => {
                self.now.valued = true;
                self.reads = true;
            }
            Piece::Open("t", _) if !self.sound => self.reads = true,
            Piece::Close("v" | "t") => self.reads = false,
            Piece::Text(s) if self.reads => self.now.text.push_str(s),
            Piece::Close("c") => {
                self.settle()?;
                self.column += 1;
            }
            Piece::Open("mergeCell", e) => {
                let area = attribute(e, "ref")?.unwrap_or_default();
                let (from, to) = area.split_once(':').unwrap_or((&area, &area));
                let (from, to) = (place(from), place(to));
                let (from, to) = (from.ok_or_else(unreadable)?, to.ok_or_else(unreadable)?);
                // An area is of two cells at least, so a sheet holds no more than this.
                if self.t.merged.len() >= MAX_ROWS * MAX_COLUMNS / 2 {
                    return Err(too_large());
                }
                if from.0 < MAX_ROWS && from.1 < MAX_COLUMNS {
                    self.t.merged.push(Merged {
                        top: from.0,
                        left: from.1,
                        bottom: to.0.min(MAX_ROWS - 1),
                        right: to.1.min(MAX_COLUMNS - 1),
                    });
                }
            }
            _ => {}
        }
        Ok(())
    }

    /// Puts the cell read into the table.
    fn settle(&mut self) -> Read<()> {
        let now = std::mem::take(&mut self.now);
        let read = match now.kind.as_str() {
            "s" if now.valued => {
                let i = now.text.trim().parse::<usize>().map_err(|_| unreadable())?;
                Ok(Cell::Text(
                    self.texts.get(i).ok_or_else(unreadable)?.clone(),
                ))
            }
            // A formula whose saved value is an empty text is an empty cell.
            "str" | "inlineStr" if now.valued || !now.formula => Ok(Cell::Text(now.text)),
            _ if now.text.trim().is_empty() => {
                if !now.formula {
                    return Ok(());
                }
                Err(Why::Formula)
            }
            "b" => {
                let yes = ["1", "true"].contains(&now.text.trim());
                Ok(Cell::Text(if yes { "TRUE" } else { "FALSE" }.to_string()))
            }
            "e" => Err(Why::Error),
            "d" => Err(Why::Date),
            _ if self.dates.get(now.style) == Some(&true) => Err(Why::Date),
            _ => match now.text.trim().parse::<f64>() {
                Ok(n) if n.is_finite() => Ok(Cell::Number(n)),
                _ => Err(Why::Error),
            },
        };
        if let Ok(Cell::Text(s)) = &read {
            if s.trim().is_empty() {
                return Ok(());
            }
            self.left = self.left.checked_sub(s.len()).ok_or_else(too_large)?;
        }
        let (row, column) = (self.row, self.column);
        // Before the row is made: a cell far away must not fill the memory.
        if row >= MAX_ROWS || column >= MAX_COLUMNS {
            return Err(too_large());
        }
        match read {
            Err(why) => self.t.unread.push(Unread { row, column, why }),
            Ok(cell) => {
                if self.t.rows.len() <= row {
                    self.t.rows.resize(row + 1, Vec::new());
                }
                let r = &mut self.t.rows[row];
                if r.len() <= column {
                    r.resize(column + 1, Cell::Empty);
                }
                r[column] = cell;
            }
        }
        Ok(())
    }
}
