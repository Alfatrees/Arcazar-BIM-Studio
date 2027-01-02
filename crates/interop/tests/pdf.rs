//! The PDF writer (B0.8 revision 2, D-159; R30, R31; check V31).
//!
//! The font is the report's own, Geist Regular (OFL-1.1), from the B0.8 template folder.
#![cfg(feature = "pdf")]

use std::collections::BTreeMap;

use interop::pdf::{self, Align, Document, Item, Page};

fn geist() -> Vec<u8> {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../packs/report-templates/feasibility-1/fonts/Geist-Regular.ttf"
    );
    std::fs::read(path).expect("the report font is in the template folder")
}

/// The 16-bit number at `at`.
fn number(font: &[u8], at: usize) -> u16 {
    u16::from_be_bytes([font[at], font[at + 1]])
}

/// Where a table of the font begins (OpenType specification, "Table directory").
fn table(font: &[u8], tag: &[u8; 4]) -> usize {
    (0..usize::from(number(font, 4)))
        .map(|i| 12 + 16 * i)
        .find(|&r| &font[r..r + 4] == tag)
        .map(|r| usize::from(number(font, r + 8)) << 16 | usize::from(number(font, r + 10)))
        .expect("the font has the table")
}

/// A letter's advance, read from the font's own tables by hand, so that no font library takes
/// part in what the test expects: `cmap` format 4, then `hmtx`.
fn advance_by_hand(font: &[u8], letter: char) -> u16 {
    let code = u16::try_from(u32::from(letter)).expect("a letter of the first plane");
    let cmap = table(font, b"cmap");
    let sub = (0..usize::from(number(font, cmap + 2)))
        .map(|i| cmap + 4 + 8 * i)
        .map(|r| cmap + (usize::from(number(font, r + 4)) << 16 | usize::from(number(font, r + 6))))
        .find(|&s| number(font, s) == 4)
        .expect("a table of the common letters");
    let twice = usize::from(number(font, sub + 6));
    let segment = (0..twice / 2)
        .find(|&i| number(font, sub + 14 + 2 * i) >= code)
        .expect("a segment");
    let start = number(font, sub + 16 + twice + 2 * segment);
    assert!(start <= code, "the font lacks {letter}");
    let delta = number(font, sub + 16 + 2 * twice + 2 * segment);
    let at = sub + 16 + 3 * twice + 2 * segment;
    let glyph = match number(font, at) {
        0 => code.wrapping_add(delta),
        offset => number(
            font,
            at + usize::from(offset) + 2 * usize::from(code - start),
        )
        .wrapping_add(delta),
    };
    let last = number(font, table(font, b"hhea") + 34) - 1;
    number(
        font,
        table(font, b"hmtx") + 4 * usize::from(glyph.min(last)),
    )
}

fn fonts() -> BTreeMap<String, Vec<u8>> {
    BTreeMap::from([("regular".to_string(), geist())])
}

fn text(at: [f64; 2], text: &str, align: Align) -> Item {
    Item::Text {
        at,
        text: text.to_string(),
        font: "regular".to_string(),
        size_pt: 9.0,
        align,
        colour: [0.0, 0.0, 0.0],
    }
}

fn one_page(items: Vec<Item>) -> Document {
    Document {
        title: "Feasibility study".to_string(),
        author: "Prepared with Arcazar BIM Studio".to_string(),
        pages: vec![Page {
            size_mm: [210.0, 297.0],
            items,
        }],
    }
}

fn sample() -> Document {
    one_page(vec![
        text(
            [18.0, 270.0],
            "Plot area 1,23,456.78 m² ₹ 12′-6 1/2″ −3",
            Align::Start,
        ),
        Item::Line {
            from: [18.0, 260.0],
            to: [192.0, 260.0],
            width_pt: 0.5,
            dash_mm: vec![2.0, 1.5],
            colour: [0.4, 0.4, 0.4],
        },
        Item::Shape {
            points: vec![[20.0, 20.0], [60.0, 20.0], [60.0, 50.0]],
            fill: Some([1.0, 1.0, 1.0]),
            stroke: Some([0.0, 0.0, 0.0]),
            width_pt: 0.8,
            dash_mm: vec![],
        },
    ])
}

#[test]
fn v31_writes_a_pdf_file() {
    let bytes = pdf::write(&sample(), &fonts()).expect("written");
    assert!(bytes.starts_with(b"%PDF-"), "a PDF starts with its header");
    let tail = String::from_utf8_lossy(&bytes[bytes.len() - 8..]).to_string();
    assert!(
        tail.contains("%%EOF"),
        "a PDF ends with %%EOF, got {tail:?}"
    );
    let all = String::from_utf8_lossy(&bytes);
    assert!(
        all.contains("/Producer (Arcazar BIM Studio core)"),
        "the producer names the core's writer"
    );
    assert!(
        !all.contains("/CreationDate"),
        "no clock is read: no date in the file"
    );
}

#[test]
fn v31_the_same_pages_give_the_same_bytes() {
    let a = pdf::write(&sample(), &fonts()).expect("written");
    let b = pdf::write(&sample(), &fonts()).expect("written");
    assert_eq!(a, b);
}

#[test]
fn v31_only_the_letters_used_are_embedded() {
    // The whole font is 126,048 bytes. A page printing "A" carries a subset of two glyphs
    // (the missing-letter glyph and A) plus the page's few hundred bytes of structure: the
    // file must be far below the font's size. 12 kB leaves room for the subset's tables.
    let bytes = pdf::write(
        &one_page(vec![text([10.0, 10.0], "A", Align::Start)]),
        &fonts(),
    )
    .expect("written");
    assert!(
        bytes.len() < 12_000,
        "file of {} bytes, the font is {} bytes",
        bytes.len(),
        geist().len()
    );
    let all = String::from_utf8_lossy(&bytes);
    assert_eq!(all.matches("/FontFile2").count(), 1, "one embedded font");
}

#[test]
fn v31_a_font_not_used_is_not_embedded() {
    let mut f = fonts();
    f.insert("bold".to_string(), geist());
    let bytes = pdf::write(&sample(), &f).expect("written");
    assert_eq!(
        String::from_utf8_lossy(&bytes)
            .matches("/FontFile2")
            .count(),
        1
    );
}

#[test]
fn text_width_is_the_sum_of_the_font_advances() {
    // Width = Σ advance(glyph) / unitsPerEm × size (pt) × 25.4 / 72 (mm per point).
    let font = geist();
    let s = "Plot area 800.00 m²";
    let units: f64 = s
        .chars()
        .map(|c| f64::from(advance_by_hand(&font, c)))
        .sum();
    let per_em = f64::from(number(&font, table(&font, b"head") + 18));
    let expected = units / per_em * 9.0 * 25.4 / 72.0;
    let got = pdf::text_width(&font, 9.0, s).expect("measured");
    assert!(
        (got - expected).abs() < 1e-9,
        "expected {expected} mm, got {got} mm, tolerance 1e-9"
    );
}

#[test]
fn wrap_breaks_at_spaces_and_keeps_a_long_word_whole() {
    let font = geist();
    let w = |s: &str| pdf::text_width(&font, 9.0, s).unwrap();
    let width = w("alpha beta") + 0.01;
    assert_eq!(
        pdf::wrap(&font, 9.0, "alpha beta gamma", width).unwrap(),
        vec!["alpha beta".to_string(), "gamma".to_string()]
    );
    assert_eq!(
        pdf::wrap(&font, 9.0, "extraordinarily", w("extra")).unwrap(),
        vec!["extraordinarily".to_string()]
    );
    assert_eq!(
        pdf::wrap(&font, 9.0, "", 50.0).unwrap(),
        Vec::<String>::new()
    );
}

#[test]
fn a_letter_the_font_lacks_is_refused_by_name() {
    let err = pdf::write(
        &one_page(vec![text([10.0, 10.0], "Plot 漢", Align::Start)]),
        &fonts(),
    )
    .expect_err("refused");
    assert_eq!(err.code, "core.interop.pdf_glyph");
    assert!(
        err.message.contains("漢") && err.message.contains("regular"),
        "{}",
        err.message
    );
    let err = pdf::text_width(&geist(), 9.0, "漢").expect_err("refused");
    assert_eq!(err.code, "core.interop.pdf_glyph");
}

#[test]
fn a_font_that_cannot_be_read_is_refused() {
    let bad = BTreeMap::from([("regular".to_string(), b"not a font".to_vec())]);
    let err = pdf::write(&sample(), &bad).expect_err("refused");
    assert_eq!(err.code, "core.interop.pdf_font");
    let err = pdf::write(&sample(), &BTreeMap::new()).expect_err("refused");
    assert_eq!(err.code, "core.interop.pdf_font");
    assert!(err.message.contains("regular"), "{}", err.message);
}

#[test]
fn a_point_that_is_not_a_number_is_refused_with_its_page() {
    let err = pdf::write(
        &one_page(vec![text([f64::NAN, 10.0], "A", Align::Start)]),
        &fonts(),
    )
    .expect_err("refused");
    assert_eq!(err.code, "core.interop.pdf_page");
    assert!(err.message.starts_with("Page 1:"), "{}", err.message);
    // Finite but beyond any sheet (review of revision 2: it would print as infinity).
    let far = one_page(vec![text([1e39, 10.0], "A", Align::Start)]);
    assert_eq!(
        pdf::write(&far, &fonts()).expect_err("refused").code,
        "core.interop.pdf_page"
    );
    let mut doc = sample();
    doc.pages[0].size_mm = [0.0, 297.0];
    assert_eq!(
        pdf::write(&doc, &fonts()).expect_err("refused").code,
        "core.interop.pdf_page"
    );
}

#[test]
fn a_document_reads_from_json() {
    let doc: Document = serde_json::from_str(
        r#"{"title":"T","author":"A","pages":[{"size_mm":[210,297],"items":[
            {"kind":"text","at":[10,10],"text":"Side 1","font":"regular","size_pt":7,"align":"end"},
            {"kind":"line","from":[0,0],"to":[10,0],"width_pt":0.5},
            {"kind":"shape","points":[[0,0],[1,0],[1,1]],"fill":[1,1,1]}]}]}"#,
    )
    .expect("read");
    assert!(pdf::write(&doc, &fonts()).is_ok());
}

#[test]
fn a_font_without_a_size_of_its_letters_is_refused() {
    // B1.22: 0 would give a text without end.
    let mut font = geist();
    let at = table(&font, b"head") + 18;
    for units in [0_u16, 15, 16_385] {
        font[at..at + 2].copy_from_slice(&units.to_be_bytes());
        let error = pdf::text_width(&font, 9.0, "a").expect_err("refused");
        assert_eq!(error.code, "core.interop.pdf_font");
    }
}

#[test]
fn a_letter_known_only_outside_unicode_counts_as_lacking() {
    // Each record of the table of letters is given to the old Macintosh, which numbers its
    // letters in another way.
    let mut font = geist();
    let cmap = table(&font, b"cmap");
    for i in 0..usize::from(number(&font, cmap + 2)) {
        let at = cmap + 4 + 8 * i;
        font[at..at + 4].copy_from_slice(&[0, 1, 0, 0]);
    }
    let error = pdf::text_width(&font, 9.0, "a").expect_err("refused");
    assert_eq!(error.code, "core.interop.pdf_glyph");
}
