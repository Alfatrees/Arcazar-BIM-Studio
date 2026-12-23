//! B0.15 V1, V2, V8 for the table itself: the same cells by every way in, files that harm, and
//! a table there and back.

use std::io::{Cursor, Write};

use geom2d::testkit::{Rng, seed};
use interop::table::{
    Cell, MAX_COLUMNS, MAX_ROWS, Merged, Table, Unread, Why, csv, read_text, read_xlsx, sheets,
    text_of, xlsx,
};
use interop::{InteropError, InteropErrorCode as Code};

fn t(s: &str) -> Cell {
    Cell::Text(s.to_string())
}

fn table(rows: Vec<Vec<Cell>>) -> Table {
    Table {
        rows,
        ..Table::default()
    }
}

/// An XLSX file with these parts besides the four that every such file has.
fn file(sheet: &str) -> Vec<u8> {
    parts(&[("xl/worksheets/sheet1.xml", sheet)])
}

fn parts(own: &[(&str, &str)]) -> Vec<u8> {
    let made = xlsx(&[("Rooms & halls", &Table::default())]).unwrap();
    let mut z = zip::ZipArchive::new(Cursor::new(made)).unwrap();
    let mut w = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let o = zip::write::SimpleFileOptions::default();
    for i in 0..z.len() {
        let mut p = z.by_index(i).unwrap();
        let name = p.name().unwrap().into_owned();
        w.start_file(&*name, o).unwrap();
        match own.iter().find(|(n, _)| *n == name) {
            Some((_, text)) => w.write_all(text.as_bytes()).unwrap(),
            None => drop(std::io::copy(&mut p, &mut w).unwrap()),
        }
    }
    w.finish().unwrap().into_inner()
}

/// A whole number from 0 up to, not including, `n`.
fn below(rng: &mut Rng, n: usize) -> usize {
    rng.int(0, n.max(1) - 1)
}

fn code<T: std::fmt::Debug>(r: Result<T, InteropError>) -> Code {
    r.unwrap_err().code
}

#[test]
fn v1_every_writing_and_separator_gives_the_same_cells() {
    let expected = table(vec![
        vec![t("Room"), t("Area"), t("Notes")],
        vec![t("Café – कमरा"), t("1,20,000"), t("say \"yes\"\nor no")],
        vec![],
        vec![t("10'6\" x 12'"), Cell::Empty, t("a;b")],
    ]);
    for s in [",", ";", "\t"] {
        let line = |cells: [&str; 3]| cells.join(s);
        let text = [
            line(["Room", "Area", "Notes"]),
            line(["Café – कमरा", "\"1,20,000\"", "\"say \"\"yes\"\"\nor no\""]),
            line(["", " ", ""]),
            line(["10'6\" x 12'", "", "\"a;b\""]),
        ]
        .join("\r\n");
        let wide = |mark: &[u8], bytes: fn(u16) -> [u8; 2]| {
            [mark.to_vec(), text.encode_utf16().flat_map(bytes).collect()].concat()
        };
        for bytes in [
            text.as_bytes().to_vec(),
            [&[0xEF, 0xBB, 0xBF], text.as_bytes()].concat(),
            wide(&[0xFF, 0xFE], u16::to_le_bytes),
            wide(&[0xFE, 0xFF], u16::to_be_bytes),
        ] {
            assert_eq!(
                read_text(&text_of(&bytes).unwrap()).unwrap(),
                expected,
                "{s:?}"
            );
        }
    }
    // Windows-1252: é is E9, the dash 96, m² is B2.
    let old = b"Caf\xE9 \x96 1,12 m\xB2\r\n";
    let read = read_text(&text_of(old).unwrap()).unwrap();
    assert_eq!(read.rows, [[t("Café – 1"), t("12 m²")]]);
}

#[test]
fn v4_an_xlsx_file_with_hidden_rows_merged_cells_and_cells_not_read() {
    let bytes = file(
        r#"<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>
        <row r="2"><c r="A2" t="inlineStr"><is><t>Clinic</t></is></c><c r="C2"><v>14.5</v></c></row>
        <row r="3" hidden="1"><c r="B3"><f>SUM(C2)</f><v>29</v></c></row>
        <row r="4"><c r="A4"><f>C2*2</f></c><c r="B4" t="e"><v>#REF!</v></c><c r="C4" t="d"><v>2026-12-10</v></c></row>
        <row r="9" hidden="1"/>
        </sheetData><mergeCells count="1"><mergeCell ref="A2:A3"/></mergeCells></worksheet>"#,
    );
    assert_eq!(sheets(&bytes).unwrap(), ["Rooms & halls"]);
    let read = read_xlsx(&bytes, "Rooms & halls").unwrap();
    let n = Cell::Number;
    assert_eq!(
        read.rows,
        vec![
            vec![],
            vec![t("Clinic"), Cell::Empty, n(14.5)],
            vec![Cell::Empty, n(29.0)],
        ]
    );
    assert_eq!(read.hidden, [2]);
    let merged = Merged {
        top: 1,
        left: 0,
        bottom: 2,
        right: 0,
    };
    assert_eq!(read.merged, [merged]);
    let not = |column, why| Unread {
        row: 3,
        column,
        why,
    };
    assert_eq!(
        read.unread,
        [not(0, Why::Formula), not(1, Why::Error), not(2, Why::Date)]
    );
    assert_eq!(code(read_xlsx(&bytes, "Other")), Code::TableUnreadable);
}

#[test]
fn v2_files_that_harm_are_refused() {
    let big = vec![b'a'; 5 * 1024 * 1024 + 1];
    assert_eq!(code(text_of(&big)), Code::TableTooLarge);
    assert_eq!(code(sheets(&big)), Code::TableTooLarge);
    assert_eq!(code(read_text(&"a\n".repeat(5001))), Code::TableTooLarge);
    assert!(read_text(&"a\n".repeat(5000)).is_ok());
    assert_eq!(code(read_text(&["a"; 101].join(","))), Code::TableTooLarge);
    assert!(read_text(&["a"; 100].join(",")).is_ok());
    // 60 MB of blanks pack to a few kilobytes.
    let bomb = file(&" ".repeat(60 * 1024 * 1024));
    assert!(bomb.len() < 200_000, "{}", bomb.len());
    assert_eq!(code(sheets(&bomb)), Code::TableTooLarge);
    // One cell in the last corner of the sheet would ask for 17 billion cells.
    let far = file(
        r#"<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1048576"><c r="XFD1048576"><v>1</v></c></row></sheetData></worksheet>"#,
    );
    assert_eq!(code(read_xlsx(&far, "Rooms & halls")), Code::TableTooLarge);
    // More areas of cells made into one than a sheet of the largest size can hold.
    let many = r#"<mergeCell ref="A1:B2"/>"#.repeat(MAX_ROWS * MAX_COLUMNS / 2 + 1);
    let many = file(&format!(
        "<worksheet><mergeCells>{many}</mergeCells></worksheet>"
    ));
    assert_eq!(code(read_xlsx(&many, "Rooms & halls")), Code::TableTooLarge);
    let whole = xlsx(&[("A", &table(vec![vec![t("x")]]))]).unwrap();
    for bad in [
        &b"%PDF-1.7\n\x00\x01"[..],
        b"\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1",
        &whole[..whole.len() / 2],
    ] {
        assert_eq!(code(sheets(bad)), Code::TableUnreadable);
        assert_eq!(code(text_of(bad)), Code::TableUnreadable);
    }
}

#[test]
fn v2_random_and_changed_files_never_stop_the_reader() {
    let mut rng = Rng::new(seed("v2_random_and_changed_files", 20_261_223));
    let sheet = r#"<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>a</t></is></c><c r="B1"><f>1+1</f><v>2</v></c></row><row r="2" hidden="1"><c r="B2" t="s"><v>0</v></c></row></sheetData><mergeCells count="1"><mergeCell ref="A1:A2"/></mergeCells></worksheet>"#;
    let good = file(sheet);
    for i in 0..10_000_usize {
        let bytes = match i % 3 {
            0 => {
                let n = below(&mut rng, 400);
                (0..n)
                    .map(|_| u8::try_from(below(&mut rng, 256)).unwrap())
                    .collect()
            }
            1 => {
                let mut b = good.clone();
                for _ in 0..=below(&mut rng, 4) {
                    let at = below(&mut rng, b.len());
                    b[at] = u8::try_from(below(&mut rng, 256)).unwrap();
                }
                b
            }
            _ => {
                // The sheet itself is changed and packed again, so that its reader is reached.
                let mut s = sheet.as_bytes().to_vec();
                let at = below(&mut rng, s.len());
                if below(&mut rng, 2) == 0 {
                    s.truncate(at);
                } else {
                    s[at] = b"0<>\"/9-Z"[below(&mut rng, 8)];
                }
                file(&String::from_utf8_lossy(&s))
            }
        };
        if let Ok(names) = sheets(&bytes) {
            for n in names {
                let _ = read_xlsx(&bytes, &n);
            }
        }
        if let Ok(text) = text_of(&bytes) {
            let _ = read_text(&text);
        }
    }
}

#[test]
fn v8_a_table_there_and_back() {
    let one = table(vec![
        vec![t("Name"), t("Area")],
        vec![t(" <b> & \"q\" "), Cell::Number(14.1)],
        vec![t("=SUM(A1)"), Cell::Number(0.1 + 0.2)],
        vec![Cell::Empty, t("कमरा\nतीन"), t("-5")],
    ]);
    let two = table(vec![vec![t("Circulation"), Cell::Number(0.3)]]);
    let bytes = xlsx(&[("Programme", &one), ("Settings & more", &two)]).unwrap();
    assert_eq!(sheets(&bytes).unwrap(), ["Programme", "Settings & more"]);
    assert_eq!(read_xlsx(&bytes, "Programme").unwrap(), one);
    assert_eq!(read_xlsx(&bytes, "Settings & more").unwrap(), two);
    assert_eq!(
        bytes,
        xlsx(&[("Programme", &one), ("Settings & more", &two)]).unwrap()
    );
    assert_eq!(code(xlsx(&[("a/b", &two)])), Code::Invalid);
    // CSV holds texts: a number comes back as its digits.
    let out = csv(&one);
    assert!(
        String::from_utf8(out.clone())
            .unwrap()
            .contains("'=SUM(A1)")
    );
    let read = read_text(&text_of(&out).unwrap()).unwrap();
    let digits = |c: &Cell| match c {
        Cell::Number(n) => Cell::Text(n.to_string()),
        c => c.clone(),
    };
    let rows: Vec<Vec<Cell>> = one
        .rows
        .iter()
        .map(|r| r.iter().map(digits).collect())
        .collect();
    assert_eq!(read.rows, rows);
}

/// What a spreadsheet program writes: texts by number, styles, a hidden sheet, formulas with an
/// empty value. Dates by their style are named, not read as numbers.
#[test]
fn v4_texts_by_number_dates_by_style_and_sheets_not_seen() {
    let main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    let rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    let bytes = parts(&[
        (
            "xl/workbook.xml",
            &format!(
                r#"<x:workbook xmlns:x="{main}" xmlns:q="{rel}"><x:sheets><x:sheet name="Old" sheetId="7" state="hidden" q:id="b"/><x:sheet name="A &amp; B" sheetId="1" q:id="a"/></x:sheets></x:workbook>"#
            ),
        ),
        (
            "xl/_rels/workbook.xml.rels",
            &format!(
                r#"<Relationships><Relationship Id="a" Type="{rel}/worksheet" Target="/xl/worksheets/sheet1.xml"/><Relationship Id="b" Type="{rel}/worksheet" Target="old.xml"/><Relationship Id="c" Type="{rel}/sharedStrings" Target="../_rels/.rels"/><Relationship Id="d" Type="{rel}/sharedStrings2" Target="x"/></Relationships>"#
            ),
        ),
        (
            "xl/worksheets/sheet1.xml",
            &format!(
                r#"<x:worksheet xmlns:x="{main}"><x:sheetData><x:row><x:c><x:v>1.5e1</x:v></x:c><x:c t="b"><x:v>1</x:v></x:c><x:c t="str"><x:f>""</x:f><x:v></x:v></x:c><x:c><x:f>1+1</x:f><x:v/></x:c><x:c t="inlineStr"><x:is><x:r><x:t>Pu</x:t></x:r><x:r><x:t>ja &#x92;&lt;<![CDATA[&]]></x:t></x:r><x:rPh sb="0" eb="1"><x:t>no</x:t></x:rPh></x:is></x:c></x:row><x:row><x:c><x:v>2</x:v></x:c></x:row></x:sheetData></x:worksheet>"#
            ),
        ),
    ]);
    assert_eq!(sheets(&bytes).unwrap(), ["A & B"]);
    let read = read_xlsx(&bytes, "A & B").unwrap();
    assert_eq!(read.rows[0][..2], [Cell::Number(15.0), t("TRUE")]);
    assert_eq!(read.rows[0][4], t("Puja \u{92}<&"));
    assert_eq!(read.rows[1], [Cell::Number(2.0)]);
    let formula = Unread {
        row: 0,
        column: 3,
        why: Why::Formula,
    };
    assert_eq!(read.unread, [formula]);
}

/// B0.15 V2: 5 MB on the disk may not become gigabytes in the memory by naming one long text
/// from every cell.
#[test]
fn v2_one_long_text_named_many_times_is_refused() {
    let long = "a".repeat(1024 * 1024);
    let bytes = with_texts(
        &[&long],
        &(0..60)
            .map(|r| {
                format!(
                    r#"<row r="{}"><c r="A{}" t="s"><v>0</v></c></row>"#,
                    r + 1,
                    r + 1
                )
            })
            .collect::<String>(),
        "",
    );
    assert_eq!(code(read_xlsx(&bytes, "S")), Code::TableTooLarge);
    let few = with_texts(
        &["Hall", "कक्ष"],
        r#"<row r="1"><c r="A1" t="s"><v>1</v></c><c r="B1" s="1"><v>46000</v></c><c r="C1" s="2"><v>3</v></c><c r="D1" s="3"><v>0.5</v></c><c r="E1" s="4"><v>7</v></c></row>"#,
        r#"<numFmts><numFmt numFmtId="164" formatCode="0.0 &quot;sq m&quot;;[Red]\d0"/><numFmt numFmtId="165" formatCode="[h]:mm"/><numFmt numFmtId="166" formatCode="[$-409]d mmm"/></numFmts><cellStyleXfs><xf numFmtId="14"/></cellStyleXfs><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="166"/></cellXfs>"#,
    );
    let read = read_xlsx(&few, "S").unwrap();
    assert_eq!(read.rows, [vec![t("कक्ष"), Cell::Empty, Cell::Number(3.0)]]);
    let date = |column| Unread {
        row: 0,
        column,
        why: Why::Date,
    };
    assert_eq!(read.unread, [date(1), date(3), date(4)]);
}

/// A file with shared texts and styles, packed by the other library.
fn with_texts(texts: &[&str], rows: &str, styles: &str) -> Vec<u8> {
    let rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    let link = |id: &str, kind: &str, to: &str| {
        format!(r#"<Relationship Id="{id}" Type="{rel}/{kind}" Target="{to}"/>"#)
    };
    let texts: String = texts
        .iter()
        .map(|t| format!("<si><t>{t}</t></si>"))
        .collect();
    let mut w = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let o = zip::write::SimpleFileOptions::default();
    for (name, text) in [
        (
            "_rels/.rels",
            format!(
                "<Relationships>{}</Relationships>",
                link("z", "officeDocument", "book/main.xml")
            ),
        ),
        (
            "book/main.xml",
            format!(
                r#"<workbook xmlns:r="{rel}"><sheets><sheet name="S" sheetId="1" r:id="a"/></sheets></workbook>"#
            ),
        ),
        (
            "book/_rels/main.xml.rels",
            format!(
                "<Relationships>{}{}{}</Relationships>",
                link("a", "worksheet", "s.xml"),
                link("b", "sharedStrings", "t.xml"),
                link("c", "styles", "y.xml")
            ),
        ),
        (
            "book/s.xml",
            format!("<worksheet><sheetData>{rows}</sheetData></worksheet>"),
        ),
        ("book/t.xml", format!("<sst>{texts}</sst>")),
        ("book/y.xml", format!("<styleSheet>{styles}</styleSheet>")),
    ] {
        w.start_file(name, o).unwrap();
        w.write_all(text.as_bytes()).unwrap();
    }
    w.finish().unwrap().into_inner()
}

/// B0.15, security review of 2026-12-23: a text a spreadsheet would run is marked, also behind
/// blanks and in wide letters, and every text comes back as it was.
#[test]
fn v8_no_text_runs_as_a_formula_and_none_is_changed() {
    for s in [
        "=1+1", " =1+1", "\t@x", "\n-1", "＝1", "＋1", "\u{a0}+1", "'=1", "''=1", "' @a",
    ] {
        let out = String::from_utf8(csv(&table(vec![vec![t(s)]]))).unwrap();
        let field = out.trim_start_matches(['\u{feff}', '"']);
        assert!(field.starts_with('\''), "{s:?} gives {out:?}");
        assert_eq!(
            read_text(&text_of(out.as_bytes()).unwrap()).unwrap().rows,
            [[t(s)]],
            "{s:?}"
        );
    }
    for s in ["'quoted'", "a=b", "10-12"] {
        let out = String::from_utf8(csv(&table(vec![vec![t(s)]]))).unwrap();
        assert_eq!(out, format!("\u{feff}{s}\r\n"));
        assert_eq!(
            read_text(&text_of(out.as_bytes()).unwrap()).unwrap().rows,
            [[t(s)]]
        );
    }
}

/// The review of 2026-12-23: small files that would hold the reader up for minutes.
#[test]
fn v2_parts_that_share_their_data_and_very_many_sheets() {
    // 1,000 entries of the directory name one part of 4 MB of nothing: a real file's parts
    // are never longer together than the file.
    let part = vec![0_u8; 4 * 1024 * 1024];
    let mut w = zip::ZipWriter::new(Cursor::new(Vec::new()));
    let o =
        zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);
    w.start_file("a", o).unwrap();
    w.write_all(&part).unwrap();
    let whole = w.finish().unwrap().into_inner();
    let end = whole.len() - 22;
    let at = u32::from_le_bytes(whole[end + 16..end + 20].try_into().unwrap()) as usize;
    let entry = whole[at..end].to_vec();
    let mut bad = whole[..at].to_vec();
    for _ in 0..1000 {
        bad.extend(&entry);
    }
    let mut last = whole[end..].to_vec();
    last[8..10].copy_from_slice(&1000_u16.to_le_bytes());
    last[10..12].copy_from_slice(&1000_u16.to_le_bytes());
    bad.extend(last);
    assert_eq!(code(sheets(&bad)), Code::TableUnreadable);
    // 20,000 sheets and as many links: looked up, not searched.
    let rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    let n = 20_000;
    let names: String = (0..n)
        .map(|i| format!(r#"<sheet name="S{i}" r:id="r{i}"/>"#))
        .collect();
    let links: String = (0..n)
        .map(|i| format!(r#"<Relationship Id="r{i}" Type="{rel}/worksheet" Target="x"/>"#))
        .collect();
    let many = parts(&[
        (
            "xl/workbook.xml",
            &format!(r#"<workbook xmlns:r="{rel}"><sheets>{names}</sheets></workbook>"#),
        ),
        (
            "xl/_rels/workbook.xml.rels",
            &format!("<Relationships>{links}</Relationships>"),
        ),
    ]);
    assert_eq!(sheets(&many).unwrap().len(), n);
}

/// The review of 2026-12-23: 5 MB of line ends took 700 MB; and a text of several parts runs
/// where a spreadsheet parts its cells by semicolons.
#[test]
fn v2_line_ends_alone_and_v8_a_formula_after_a_semicolon() {
    assert_eq!(
        code(read_text(&"\n".repeat(5 * 1024 * 1024))),
        Code::TableTooLarge
    );
    assert_eq!(
        code(read_text(&",".repeat(5 * 1024 * 1024))),
        Code::TableTooLarge
    );
    for s in [
        "x;=HYPERLINK(1)",
        "a;'=1",
        "a\n=1",
        "=1;=2",
        "x;\"=1",
        "\"=1",
        "x\t\"@a",
        "a; b",
    ] {
        let out = String::from_utf8(csv(&table(vec![vec![t("n"), t(s)]]))).unwrap();
        assert!(
            !out.contains(";\"\"=") && !out.contains("\t\"\"@"),
            "{out:?}"
        );
        assert!(
            !out.contains(";=") && !out.contains("\n=") && !out.contains(",\"="),
            "{out:?}"
        );
        let back = read_text(&text_of(out.as_bytes()).unwrap()).unwrap();
        assert_eq!(back.rows, [[t("n"), t(s)]], "{s:?}");
    }
}
