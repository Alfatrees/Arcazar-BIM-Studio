//! The PDF writer (B0.8 revision 2, D-159): pages of text, lines and filled shapes, in mm from
//! the lower-left corner of the page, written with the fonts given.
//!
//! Each font used is embedded as a subset holding only the letters printed, with a map from
//! each glyph back to a letter so a reader can extract the text (a glyph two letters share,
//! such as a space and a no-break space, reads back as the first of them). Each text item is one text run, so a figure
//! is never split. Nothing reads a clock or draws a random number: the same document and fonts
//! give the same bytes every time (R31).
//!
//! pdf-writer, read-fonts and subsetter are used only in this module (R21 as D-159 changes it).

use std::collections::BTreeMap;
use std::fmt;

use pdf_writer::types::{CidFontType, FontFlags, SystemInfo, UnicodeCmap};
use pdf_writer::{Content, Finish, Name, Pdf, Rect, Ref, Str};
use read_fonts::tables::cmap::PlatformId;
use read_fonts::tables::hmtx::Hmtx;
use read_fonts::tables::os2::SelectionFlags;
use read_fonts::types::NameId;
use read_fonts::{FontRef, ReadError, TableProvider};
use serde::Deserialize;

/// Points per mm.
const PT_PER_MM: f64 = 72.0 / 25.4;

/// The producer written into every file: the check V30 reads it.
pub const PRODUCER: &str = "Arcazar BIM Studio core";

/// An error of the writer, with its module code: `core.interop.pdf_font`,
/// `core.interop.pdf_glyph` or `core.interop.pdf_page`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PdfError {
    /// The module code.
    pub code: &'static str,
    /// What was wrong, in words.
    pub message: String,
}

impl fmt::Display for PdfError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {}", self.code, self.message)
    }
}

impl std::error::Error for PdfError {}

fn font_error(font: &str, reason: impl fmt::Display) -> PdfError {
    PdfError {
        code: "core.interop.pdf_font",
        message: format!("The font {font} cannot be read: {reason}."),
    }
}

fn glyph_error(font: &str, c: char, text: &str) -> PdfError {
    PdfError {
        code: "core.interop.pdf_glyph",
        message: format!("The font {font} has no letter for \"{c}\" in \"{text}\"."),
    }
}

fn page_error(page: usize, reason: impl fmt::Display) -> PdfError {
    PdfError {
        code: "core.interop.pdf_page",
        message: format!("Page {page}: {reason}."),
    }
}

/// How a text sits along its baseline from its point.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Align {
    /// The text starts at the point.
    #[default]
    Start,
    /// The text is centred on the point.
    Middle,
    /// The text ends at the point.
    End,
}

fn black() -> [f64; 3] {
    [0.0, 0.0, 0.0]
}

fn half_point() -> f64 {
    0.5
}

/// One thing drawn on a page. Points are mm from the page's lower-left corner; colours are
/// red, green and blue from 0 to 1.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case", deny_unknown_fields)]
pub enum Item {
    /// A text run on one baseline.
    Text {
        /// The point on the baseline that `align` refers to.
        at: [f64; 2],
        /// The text, on one line.
        text: String,
        /// The name of a font given to [`write`].
        font: String,
        /// The size, points.
        size_pt: f64,
        /// How the text sits from `at`.
        #[serde(default)]
        align: Align,
        /// The colour.
        #[serde(default = "black")]
        colour: [f64; 3],
    },
    /// A straight line.
    Line {
        /// From, mm.
        from: [f64; 2],
        /// To, mm.
        to: [f64; 2],
        /// Width, points.
        #[serde(default = "half_point")]
        width_pt: f64,
        /// Dash and gap lengths, mm; empty for a solid line.
        #[serde(default)]
        dash_mm: Vec<f64>,
        /// The colour.
        #[serde(default = "black")]
        colour: [f64; 3],
    },
    /// A closed shape, filled, outlined, or both.
    Shape {
        /// Its corners, mm, at least three.
        points: Vec<[f64; 2]>,
        /// The fill colour, or none.
        #[serde(default)]
        fill: Option<[f64; 3]>,
        /// The outline colour, or none.
        #[serde(default)]
        stroke: Option<[f64; 3]>,
        /// The outline's width, points.
        #[serde(default = "half_point")]
        width_pt: f64,
        /// The outline's dash and gap lengths, mm; empty for solid.
        #[serde(default)]
        dash_mm: Vec<f64>,
    },
}

/// A page: its size and what is drawn on it, in order.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Page {
    /// Width and height, mm.
    pub size_mm: [f64; 2],
    /// What is drawn, first underneath.
    pub items: Vec<Item>,
}

/// A document to write.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Document {
    /// The document's title, in its information.
    pub title: String,
    /// The document's author, in its information.
    pub author: String,
    /// The pages, in order.
    pub pages: Vec<Page>,
}

/// A font's letters and measures, read from its tables once.
struct Face<'a> {
    font: FontRef<'a>,
    widths: Hmtx<'a>,
    units_per_em: u16,
    /// Left, bottom, right and top of all its letters together.
    bounds: [i16; 4],
    ascender: i16,
    descender: i16,
    capital_height: i16,
}

impl<'a> Face<'a> {
    fn read(data: &'a [u8]) -> Result<Self, ReadError> {
        let font = FontRef::from_index(data, 0)?;
        let head = font.head()?;
        // The range of the OpenType specification. A font with none would give widths without end.
        if !(16..=16_384).contains(&head.units_per_em()) {
            return Err(ReadError::MalformedData(
                "its units per em are out of range",
            ));
        }
        let lines = font.hhea()?;
        let (mut ascender, mut descender) = (lines.ascender().to_i16(), lines.descender().to_i16());
        let mut capital_height = None;
        if let Ok(os2) = font.os2() {
            // The font says which of its heights count; where it gives none, the other ones do.
            if os2
                .fs_selection()
                .contains(SelectionFlags::USE_TYPO_METRICS)
            {
                (ascender, descender) = (os2.s_typo_ascender(), os2.s_typo_descender());
            } else {
                let first = |found: [i16; 3]| found.into_iter().find(|&v| v != 0).unwrap_or(0);
                let win = |v: u16| i16::try_from(v).unwrap_or(i16::MAX);
                ascender = first([ascender, os2.s_typo_ascender(), win(os2.us_win_ascent())]);
                descender = first([
                    descender,
                    os2.s_typo_descender(),
                    -win(os2.us_win_descent()),
                ]);
            }
            capital_height = os2.s_cap_height();
        }
        Ok(Self {
            widths: font.hmtx()?,
            units_per_em: head.units_per_em(),
            bounds: [head.x_min(), head.y_min(), head.x_max(), head.y_max()],
            ascender,
            descender,
            capital_height: capital_height.unwrap_or(ascender),
            font,
        })
    }

    fn glyph(&self, letter: char) -> Option<u16> {
        let cmap = self.font.cmap().ok()?;
        cmap.encoding_records()
            .iter()
            // The tables of Unicode: the others number their letters in another way.
            .filter(|r| match r.platform_id() {
                PlatformId::Unicode => true,
                PlatformId::Windows => matches!(r.encoding_id(), 1 | 10),
                _ => false,
            })
            .filter_map(|r| r.subtable(cmap.offset_data()).ok())
            .filter_map(|table| table.map_codepoint(letter))
            // Glyph 0 is the box drawn for a letter that is not there.
            .find(|glyph| glyph.to_u32() != 0)
            .and_then(|glyph| u16::try_from(glyph.to_u32()).ok())
    }

    /// The font's name in a document.
    fn postscript_name(&self) -> Option<String> {
        let names = self.font.name().ok()?;
        names
            .name_record()
            .iter()
            .filter(|n| n.name_id() == NameId::POSTSCRIPT_NAME && n.is_unicode())
            .find_map(|n| Some(n.string(names.string_data()).ok()?.chars().collect()))
    }
}

fn parse<'a>(name: &str, data: &'a [u8]) -> Result<Face<'a>, PdfError> {
    Face::read(data).map_err(|e| font_error(name, e))
}

/// The glyph of each letter of `text`, or the error naming the first letter the font lacks.
fn glyphs(face: &Face<'_>, name: &str, text: &str) -> Result<Vec<(char, u16)>, PdfError> {
    text.chars()
        .map(|c| {
            face.glyph(c)
                .map(|g| (c, g))
                .ok_or_else(|| glyph_error(name, c, text))
        })
        .collect()
}

fn advance(face: &Face<'_>, glyph: u16) -> f64 {
    f64::from(face.widths.advance(glyph.into()).unwrap_or(0))
}

fn width_mm(face: &Face<'_>, name: &str, size_pt: f64, text: &str) -> Result<f64, PdfError> {
    let units: f64 = glyphs(face, name, text)?
        .iter()
        .map(|&(_, g)| advance(face, g))
        .sum();
    Ok(units / f64::from(face.units_per_em) * size_pt / PT_PER_MM)
}

/// The width of `text` set in `font` (TrueType bytes) at `size_pt`, in mm: the sum of the
/// letters' advances. A letter the font lacks is `core.interop.pdf_glyph`.
///
/// # Errors
/// `core.interop.pdf_font` when the font cannot be read; `core.interop.pdf_glyph` for a
/// letter it lacks.
pub fn text_width(font: &[u8], size_pt: f64, text: &str) -> Result<f64, PdfError> {
    width_mm(&parse("given", font)?, "given", size_pt, text)
}

/// `text` broken at spaces into lines no wider than `width_mm` when set in `font` at
/// `size_pt`; a word wider than that stands alone on its line. No text gives no lines.
///
/// # Errors
/// As [`text_width`].
pub fn wrap(font: &[u8], size_pt: f64, text: &str, width_mm: f64) -> Result<Vec<String>, PdfError> {
    let face = parse("given", font)?;
    let mut lines: Vec<String> = Vec::new();
    let mut line = String::new();
    for word in text.split_whitespace() {
        let tried = if line.is_empty() {
            word.to_string()
        } else {
            format!("{line} {word}")
        };
        if line.is_empty() || self::width_mm(&face, "given", size_pt, &tried)? <= width_mm {
            line = tried;
        } else {
            lines.push(std::mem::replace(&mut line, word.to_string()));
        }
    }
    // Every letter is measured, so a lacking one is refused even in a one-word text.
    self::width_mm(&face, "given", size_pt, &line)?;
    if !line.is_empty() {
        lines.push(line);
    }
    Ok(lines)
}

/// Where a text of `width` starts when it sits as `align` says from `x`, mm.
fn text_start(x: f64, align: Align, width: f64) -> f64 {
    match align {
        Align::Start => x,
        Align::Middle => x - width / 2.0,
        Align::End => x - width,
    }
}

/// The largest point, size or width a page may hold, mm or points: a hundred metres, far
/// beyond any sheet, and well inside what the file's numbers hold (review of revision 2).
const MAX_VALUE: f64 = 100_000.0;

fn finite(page: usize, values: &[f64]) -> Result<(), PdfError> {
    if values.iter().all(|v| v.is_finite() && v.abs() <= MAX_VALUE) {
        Ok(())
    } else {
        Err(page_error(
            page,
            "a point, size or width is not a number or is too large",
        ))
    }
}

/// A font as it is used in the document: its parsed face, its resource name, and the glyphs
/// kept with the letters each stands for.
struct Used<'a> {
    face: Face<'a>,
    data: &'a [u8],
    resource: String,
    remapper: subsetter::GlyphRemapper,
    letters: BTreeMap<u16, char>,
}

fn mm(v: f64) -> f32 {
    // Points on paper; f32 holds them to far better than a thousandth of a point.
    #[allow(clippy::cast_possible_truncation)]
    let pt = (v * PT_PER_MM) as f32;
    pt
}

fn colour(c: [f64; 3]) -> (f32, f32, f32) {
    #[allow(clippy::cast_possible_truncation)]
    let f = |v: f64| v.clamp(0.0, 1.0) as f32;
    (f(c[0]), f(c[1]), f(c[2]))
}

fn dash(content: &mut Content, dash_mm: &[f64]) {
    content.set_dash_pattern(dash_mm.iter().map(|&d| mm(d)), 0.0);
}

/// Writes `document` as PDF with `fonts` (name to TrueType bytes). Only the fonts a text uses
/// are embedded, each as a subset of the letters printed.
///
/// # Errors
/// `core.interop.pdf_font` for a font named by a text that is not given or cannot be read or
/// subset; `core.interop.pdf_glyph` for a letter a font lacks; `core.interop.pdf_page` for a
/// page of no size, a point that is not a number, or a shape of fewer than three corners.
#[allow(clippy::too_many_lines)]
pub fn write(document: &Document, fonts: &BTreeMap<String, Vec<u8>>) -> Result<Vec<u8>, PdfError> {
    // Pass 1: check every page, and gather the glyphs each font must keep.
    let mut used: BTreeMap<&str, Used<'_>> = BTreeMap::new();
    for (i, page) in document.pages.iter().enumerate() {
        let n = i + 1;
        finite(n, &page.size_mm)?;
        if page.size_mm.iter().any(|&v| v <= 0.0) {
            return Err(page_error(n, "the page has no size"));
        }
        for item in &page.items {
            match item {
                Item::Text {
                    at,
                    text,
                    font,
                    size_pt,
                    ..
                } => {
                    finite(n, &[at[0], at[1], *size_pt])?;
                    if !used.contains_key(font.as_str()) {
                        let data = fonts
                            .get(font)
                            .ok_or_else(|| font_error(font, "it was not given"))?;
                        let count = used.len();
                        used.insert(
                            font.as_str(),
                            Used {
                                face: parse(font, data)?,
                                data,
                                resource: format!("F{count}"),
                                remapper: subsetter::GlyphRemapper::new(),
                                letters: BTreeMap::new(),
                            },
                        );
                    }
                    let u = used.get_mut(font.as_str()).expect("inserted above");
                    for (c, g) in glyphs(&u.face, font, text)? {
                        let new = u.remapper.remap(g);
                        u.letters.entry(new).or_insert(c);
                    }
                }
                Item::Line {
                    from,
                    to,
                    width_pt,
                    dash_mm,
                    ..
                } => {
                    finite(n, &[from[0], from[1], to[0], to[1], *width_pt])?;
                    finite(n, dash_mm)?;
                }
                Item::Shape {
                    points,
                    width_pt,
                    dash_mm,
                    ..
                } => {
                    if points.len() < 3 {
                        return Err(page_error(n, "a shape has fewer than three corners"));
                    }
                    finite(n, &points.iter().flatten().copied().collect::<Vec<_>>())?;
                    finite(n, &[*width_pt])?;
                    finite(n, dash_mm)?;
                }
            }
        }
    }

    // Pass 2: write. Objects are numbered in a fixed order, so the bytes never vary.
    let mut pdf = Pdf::new();
    let mut next = 1;
    let mut alloc = || {
        let r = Ref::new(next);
        next += 1;
        r
    };
    let catalog = alloc();
    let tree = alloc();
    let info = alloc();
    let page_refs: Vec<(Ref, Ref)> = document.pages.iter().map(|_| (alloc(), alloc())).collect();
    let font_refs: BTreeMap<&str, [Ref; 5]> = used
        .keys()
        .map(|&k| (k, [alloc(), alloc(), alloc(), alloc(), alloc()]))
        .collect();

    pdf.catalog(catalog).pages(tree);
    pdf.pages(tree)
        .kids(page_refs.iter().map(|&(p, _)| p))
        .count(i32::try_from(page_refs.len()).unwrap_or(i32::MAX));
    pdf.document_info(info)
        .title(pdf_writer::TextStr(&document.title))
        .author(pdf_writer::TextStr(&document.author))
        .producer(pdf_writer::TextStr(PRODUCER));

    for (page, &(page_ref, content_ref)) in document.pages.iter().zip(&page_refs) {
        let mut content = Content::new();
        for item in &page.items {
            match item {
                Item::Text {
                    at,
                    text,
                    font,
                    size_pt,
                    align,
                    colour: c,
                } => {
                    let u = &used[font.as_str()];
                    let width = width_mm(&u.face, font, *size_pt, text)?;
                    let x = text_start(at[0], *align, width);
                    let mut encoded = Vec::with_capacity(text.len() * 2);
                    for (_, g) in glyphs(&u.face, font, text)? {
                        let new = u.remapper.get(g).expect("gathered in pass 1");
                        encoded.extend_from_slice(&new.to_be_bytes());
                    }
                    let (r, g, b) = colour(*c);
                    #[allow(clippy::cast_possible_truncation)]
                    let size = *size_pt as f32;
                    content
                        .set_fill_rgb(r, g, b)
                        .begin_text()
                        .set_font(Name(u.resource.as_bytes()), size)
                        .next_line(mm(x), mm(at[1]))
                        .show(Str(&encoded))
                        .end_text();
                }
                Item::Line {
                    from,
                    to,
                    width_pt,
                    dash_mm,
                    colour: c,
                } => {
                    let (r, g, b) = colour(*c);
                    #[allow(clippy::cast_possible_truncation)]
                    content.set_line_width(*width_pt as f32);
                    dash(&mut content, dash_mm);
                    content
                        .set_stroke_rgb(r, g, b)
                        .move_to(mm(from[0]), mm(from[1]))
                        .line_to(mm(to[0]), mm(to[1]))
                        .stroke();
                }
                Item::Shape {
                    points,
                    fill,
                    stroke,
                    width_pt,
                    dash_mm,
                } => {
                    if let Some(c) = fill {
                        let (r, g, b) = colour(*c);
                        content.set_fill_rgb(r, g, b);
                    }
                    if let Some(c) = stroke {
                        let (r, g, b) = colour(*c);
                        #[allow(clippy::cast_possible_truncation)]
                        content
                            .set_line_width(*width_pt as f32)
                            .set_stroke_rgb(r, g, b);
                        dash(&mut content, dash_mm);
                    }
                    content.move_to(mm(points[0][0]), mm(points[0][1]));
                    for p in &points[1..] {
                        content.line_to(mm(p[0]), mm(p[1]));
                    }
                    content.close_path();
                    match (fill.is_some(), stroke.is_some()) {
                        (true, true) => content.fill_nonzero_and_stroke(),
                        (true, false) => content.fill_nonzero(),
                        (false, true) => content.stroke(),
                        (false, false) => content.end_path(),
                    };
                }
            }
        }
        let data = content.finish();
        let mut p = pdf.page(page_ref);
        p.parent(tree)
            .media_box(Rect::new(
                0.0,
                0.0,
                mm(page.size_mm[0]),
                mm(page.size_mm[1]),
            ))
            .contents(content_ref);
        let mut resources = p.resources();
        let mut font_dict = resources.fonts();
        for (name, u) in &used {
            font_dict.pair(Name(u.resource.as_bytes()), font_refs[name][0]);
        }
        font_dict.finish();
        resources.finish();
        p.finish();
        pdf.stream(content_ref, &data);
    }

    for (index, (name, u)) in used.iter().enumerate() {
        let [type0, cid, descriptor, cmap, file] = font_refs[name];
        let subset = subsetter::subset(u.data, 0, &u.remapper)
            .map_err(|e| font_error(name, format!("{e:?}")))?;
        // A subset is named by six capital letters and a plus sign; ours follow the font's
        // place, so the name never varies.
        let letter = |k: usize| char::from(b'A' + u8::try_from(k % 26).unwrap_or(0));
        let postscript = u
            .face
            .postscript_name()
            .unwrap_or_else(|| "Font".to_string());
        let base = format!("ARCAZ{}+{postscript}", letter(index));
        let upem = f64::from(u.face.units_per_em);
        #[allow(clippy::cast_possible_truncation)]
        let per_mille = |v: f64| (v / upem * 1000.0) as f32;
        let system = SystemInfo {
            registry: Str(b"Adobe"),
            ordering: Str(b"Identity"),
            supplement: 0,
        };

        pdf.type0_font(type0)
            .base_font(Name(base.as_bytes()))
            .encoding_predefined(Name(b"Identity-H"))
            .descendant_font(cid)
            .to_unicode(cmap);

        let mut cid_font = pdf.cid_font(cid);
        cid_font
            .subtype(CidFontType::Type2)
            .base_font(Name(base.as_bytes()))
            .system_info(system)
            .font_descriptor(descriptor)
            .cid_to_gid_map_predefined(Name(b"Identity"));
        let widths: Vec<f32> = u
            .remapper
            .remapped_gids()
            .map(|old| per_mille(advance(&u.face, old)))
            .collect();
        cid_font.widths().consecutive(0, widths);
        cid_font.finish();

        let [left, bottom, right, top] = u.face.bounds;
        pdf.font_descriptor(descriptor)
            .name(Name(base.as_bytes()))
            .flags(FontFlags::NON_SYMBOLIC)
            .bbox(Rect::new(
                per_mille(f64::from(left)),
                per_mille(f64::from(bottom)),
                per_mille(f64::from(right)),
                per_mille(f64::from(top)),
            ))
            .italic_angle(0.0)
            .ascent(per_mille(f64::from(u.face.ascender)))
            .descent(per_mille(f64::from(u.face.descender)))
            .cap_height(per_mille(f64::from(u.face.capital_height)))
            .stem_v(80.0)
            .font_file2(file);

        let mut map = UnicodeCmap::new(Name(b"Arcazar-UCS"), system);
        for (&g, &c) in &u.letters {
            map.pair(g, c);
        }
        pdf.cmap(cmap, &map.finish());
        pdf.stream(file, &subset).pair(
            Name(b"Length1"),
            i32::try_from(subset.len()).unwrap_or(i32::MAX),
        );
    }

    Ok(pdf.finish())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_text_starts_where_its_alignment_puts_it() {
        assert!((text_start(100.0, Align::Start, 20.0) - 100.0).abs() < 1e-12);
        assert!((text_start(100.0, Align::Middle, 20.0) - 90.0).abs() < 1e-12);
        assert!((text_start(100.0, Align::End, 20.0) - 80.0).abs() < 1e-12);
    }
}
