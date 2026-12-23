//! B0.15 V1, V3, V4, V8, V12: tables into proposed rows, against rows worked by hand in
//! `tests/programme`, and a programme there and back.

mod common;

use common::{apply, empty};
use core_model::Session;
use core_model::planning::{
    About, Asks, Column, ReadAs, ReadTable, ReadTableArgs, SETTINGS_SHEET, difference,
    from_template, read_table, table,
};
use core_model::programme::{Programme, Size};
use interop::table::{Cell, Merged, Table, csv, read_text, read_xlsx, text_of, xlsx};
use serde_json::{Value, json};

fn brief(name: &str) -> String {
    let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/../../tests/programme/");
    std::fs::read_to_string(format!("{dir}{name}")).unwrap()
}

fn expected(name: &str) -> Value {
    serde_json::from_str(&brief(name)).unwrap()
}

fn read(s: &Session, a: &ReadTableArgs) -> ReadTable {
    read_table(s.model(), s.unit_choice(), a).unwrap()
}

fn of(table: Table) -> ReadTableArgs {
    ReadTableArgs {
        table,
        ..ReadTableArgs::default()
    }
}

fn lines(text: &str) -> ReadTable {
    read(&empty(), &of(read_text(text).unwrap()))
}

fn area(s: &Size) -> f64 {
    match s {
        Size::Area { area } => *area,
        Size::Given([w, d]) => w * d,
        Size::Preset(p) => panic!("{p}"),
    }
}

/// The unquoted cells of a brief joined by another separator.
fn joined(text: &str, by: &str) -> String {
    let row = |r: &Vec<Cell>| {
        let cells: Vec<String> = r
            .iter()
            .map(|c| match c {
                Cell::Text(s) => s.clone(),
                _ => String::new(),
            })
            .collect();
        cells.join(by)
    };
    let rows: Vec<String> = read_text(text).unwrap().rows.iter().map(row).collect();
    rows.join("\n")
}

#[test]
fn v1_three_ways_in_give_the_rows_worked_by_hand() {
    let e = expected("house.expected.json");
    let text = brief("house.csv");
    let plain = read_text(&text).unwrap();
    // As a spreadsheet holds it: figures are numbers.
    let mut numbers = plain.clone();
    for c in numbers.rows.iter_mut().flatten() {
        if let Cell::Text(s) = c
            && let Ok(n) = s.parse()
        {
            *c = Cell::Number(n);
        }
    }
    let file = xlsx(&[("Rooms", &numbers)]).unwrap();
    let wide: Vec<u8> = text.encode_utf16().flat_map(u16::to_le_bytes).collect();
    let ways = [
        plain,
        read_text(&joined(&text, ";")).unwrap(),
        read_text(&joined(&text, "\t")).unwrap(),
        read_text(&text_of(&[&[0xFF, 0xFE], &wide[..]].concat()).unwrap()).unwrap(),
        read_xlsx(&file, "Rooms").unwrap(),
    ];
    let first = lines(&text).programme;
    for t in ways {
        let r = read(&empty(), &of(t));
        assert_eq!(r.header, Some(3));
        let rows = &r.programme.rows;
        assert_eq!(rows.len(), 14);
        for (row, e) in rows.iter().zip(e["rows"].as_array().unwrap()) {
            assert_eq!(row.name.as_deref(), e[0].as_str());
            assert_eq!(row.space_type, e[1].as_str().unwrap());
            assert_eq!(u64::from(row.count), e[2].as_u64().unwrap());
            assert!(
                (area(&row.size) - e[3].as_f64().unwrap()).abs() < 1e-4,
                "{row:?}"
            );
            assert_eq!(row.level.as_deref(), e[4].as_str());
        }
        assert_eq!(rows[0].notes.as_deref(), Some("Faces the garden"));
        assert!(
            r.rows
                .iter()
                .all(|r| r.notes.is_empty() && r.asks.is_empty())
        );
        assert_eq!(r.programme, first);
    }
}

#[test]
fn v4_each_fault_of_the_clinic_is_in_the_report_once() {
    let e = expected("clinic.expected.json");
    let r = lines(&brief("clinic.csv"));
    assert_eq!(r.header, Some(0));
    let ready: Vec<_> = r.rows.iter().filter(|x| x.row.is_some()).collect();
    let by_hand = e["ready"].as_array().unwrap();
    assert_eq!(ready.len(), by_hand.len());
    for (x, e) in ready.iter().zip(by_hand) {
        let row = x.row.as_ref().unwrap();
        assert_eq!(x.at as u64, e[0].as_u64().unwrap());
        assert_eq!(row.name.as_deref(), e[1].as_str());
        assert_eq!(row.space_type, e[2].as_str().unwrap());
        assert_eq!(u64::from(row.count), e[3].as_u64().unwrap());
        assert!(
            (area(&row.size) - e[4].as_f64().unwrap()).abs() < 1e-4,
            "{row:?}"
        );
        assert_eq!(row.level.as_deref(), e[5].as_str());
        assert_eq!(row.unit.as_deref(), e[6].as_str());
        assert_eq!(
            (row.tags[0].category.as_str(), row.tags.len()),
            ("Phase", 1)
        );
        assert_eq!(Some(row.tags[0].value.as_str()), e[7].as_str());
    }
    let mut waits = serde_json::Map::new();
    let mut notes = serde_json::Map::new();
    for x in &r.rows {
        if !x.asks.is_empty() {
            assert!(x.row.is_none());
            waits.insert(x.at.to_string(), json!(x.asks));
        }
        let about: Vec<About> = x.notes.iter().map(|n| n.about).collect();
        // Laundry's count is said twice: it waits, and the words not read are named.
        if !about.is_empty() && x.at != 19 {
            notes.insert(x.at.to_string(), json!(about));
        }
    }
    let sorted = |v: &Value| {
        let mut v = v.clone();
        for a in v.as_object_mut().unwrap().values_mut() {
            a.as_array_mut().unwrap().sort_by_key(ToString::to_string);
        }
        v
    };
    assert_eq!(sorted(&Value::Object(waits)), sorted(&e["waits"]));
    assert_eq!(sorted(&Value::Object(notes)), e["notes"]);
    assert_eq!(
        r.rows.iter().find(|x| x.at == 19).unwrap().notes[0].about,
        About::NotRead
    );
    assert_eq!(r.totals.len(), 3);
    for (t, e) in r.totals.iter().zip(e["totals"].as_array().unwrap()) {
        assert_eq!(t.at as u64, e["at"].as_u64().unwrap());
        assert!((t.said - e["said"].as_f64().unwrap()).abs() < 1e-9);
        assert!((t.sum - e["sum"].as_f64().unwrap()).abs() < 1e-9, "{t:?}");
        assert_eq!(t.differs, e["differs"].as_bool().unwrap(), "{t:?}");
    }
    assert!(
        r.programme
            .rows
            .iter()
            .all(|r| !r.name.as_ref().unwrap().contains("otal"))
    );
    let nurse = r.rows.iter().find(|x| x.name == "Nurse point").unwrap();
    assert_eq!(nurse.closest[0].space_type, "nurse_station");
    // Only the unit of nothing is assumed, and the circulation is not in the table.
    let whole: Vec<About> = r.notes.iter().map(|n| n.about).collect();
    assert_eq!(whole, [About::Circulation]);
}

#[test]
fn r5_a_row_waits_until_it_is_answered_or_left_out() {
    let text = "Room,Nos,Area (m²)\nToilet,2,4\nBedroom,1,12\nStaff room,1,15\n";
    let r = lines(text);
    assert_eq!(r.programme.rows.len(), 1);
    let toilet = &r.rows[0];
    assert_eq!(toilet.asks, [Asks::Type]);
    assert!(
        toilet
            .closest
            .iter()
            .all(|t| t.label.to_lowercase().contains("toilet"))
    );
    // One label of two types: both are offered.
    let staff: Vec<_> = r.rows[2]
        .closest
        .iter()
        .map(|t| t.space_type.as_str())
        .collect();
    assert_eq!(staff.len(), 2, "{staff:?}");
    let mut a = of(read_text(text).unwrap());
    a.answers = serde_json::from_value(json!([
        {"at": 1, "type": "common_toilet"}, {"at": 3, "read_as": "left_out"}]))
    .unwrap();
    let r = read(&empty(), &a);
    let names: Vec<_> = r
        .programme
        .rows
        .iter()
        .map(|r| r.space_type.as_str())
        .collect();
    assert_eq!(names, ["common_toilet", "bedroom"]);
    assert_eq!(r.rows[2].read_as, ReadAs::LeftOut);
}

#[test]
fn v3_columns_and_units() {
    // Each area worked by hand: 1 sq ft = 0.09290304 m², 1 sq yd = 0.83612736 m².
    let one = |heading: &str, cell: &str| -> f64 {
        let cell = format!("\"{}\"", cell.replace('"', "\"\""));
        let r = lines(&format!(
            "Clinic\n\nParticulars,Nos,{heading}\nStore,1,{cell}\n"
        ));
        assert_eq!(r.header, Some(2), "{heading}");
        area(
            &r.programme
                .rows
                .first()
                .unwrap_or_else(|| panic!("{cell}: {r:?}"))
                .size,
        )
    };
    for (heading, cell, expected) in [
        ("Area (sq ft)", "150", 13.935_456),
        ("Area", "120 sq yd", 100.335_283),
        ("Area (m²)", "150 sft", 13.935_456),
        ("Area in sq. m.", "1,20,000", 120_000.0),
        ("Area", "12.5", 12.5),
        // 10.5 ft = 3.2004 m; 12 ft = 3.6576 m.
        ("Size", "10'6\" x 12'", 11.705_783),
        ("Size (ft)", "10 x 12", 11.148_365),
        ("Size", "3.5 x 4.2 m", 14.7),
        ("Size", "150 sq ft", 13.935_456),
        ("Dimensions", "3500 mm by 4200 mm", 14.7),
    ] {
        let got = one(heading, cell);
        assert!((got - expected).abs() < 0.01, "{heading} {cell}: {got}");
    }
    let r = lines("Room,Nos,Area\nStore,1,12\n");
    assert!(
        r.notes
            .iter()
            .any(|n| n.about == About::UnitAssumed && n.text.contains("m²"))
    );
    // Another order, other words, and no headings at all, corrected by the person.
    let r = lines("Area sqm,Qty,Room name\n12,2,Store\n");
    assert_eq!(
        (r.programme.rows[0].count, area(&r.programme.rows[0].size)),
        (2, 12.0)
    );
    let mut a = of(read_text("Store,2,12\nPantry,1,6\n").unwrap());
    let e = read_table(empty().model(), empty().unit_choice(), &a).unwrap_err();
    assert_eq!(e.module_code, Some("core.planning.no_columns"));
    a.columns = Some(vec![Column::Name, Column::Count, Column::Area]);
    let r = read(&empty(), &a);
    assert_eq!((r.header, r.programme.rows.len()), (None, 2));
    // Figures that cannot be: each waits, none is filled.
    let r = lines("Room,Nos,Area (m²)\nStore,0,12\nPantry,2.5,6\nKitchen,1,-4\nDining,1,0\n");
    assert!(r.programme.rows.is_empty(), "{:?}", r.programme.rows);
}

#[test]
fn r9_merged_departments_fill_down_and_merged_figures_do_not() {
    let mut t =
        read_text("Department,Room,Nos,Area (m²)\nOPD,Store,1,30\n,Pantry,1,\nWard,Kitchen,1,9\n")
            .unwrap();
    let over = |left, top, bottom| Merged {
        top,
        left,
        bottom,
        right: left,
    };
    t.merged = vec![over(0, 1, 2), over(3, 1, 2)];
    t.hidden = vec![3];
    let r = read(&empty(), &of(t));
    let units: Vec<_> = r.programme.rows.iter().map(|r| r.unit.as_deref()).collect();
    assert_eq!(units, [Some("OPD"), Some("Ward")]);
    assert_eq!(r.rows[1].asks, [Asks::Size]);
    for i in [0, 1] {
        assert_eq!(r.rows[i].notes[0].about, About::MergedFigure);
    }
    assert_eq!(r.hidden, [3]);
}

#[test]
fn r11_the_projects_own_levels_come_first() {
    let mut s = empty();
    const BLOCK: &str = "0193c000000070008000000000000001";
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "A", "footprint": {"box": {"centre": [0.0, 0.0], "width": 20.0,
            "depth": 20.0, "rotation": 0.0}}, "floors": 2, "floor_height": 3.0,
            "base_level": 0.0}}),
        1,
    );
    for (i, name) in ["Podium", "Clinic floor"].iter().enumerate() {
        let id = format!("0193c0000000700080000000000001{i:02x}");
        #[allow(clippy::cast_precision_loss)]
        let args = json!({"id": id, "parent": BLOCK, "name": name, "elevation": 3.0 * i as f64});
        apply(
            &mut s,
            &json!({"name": "level.add", "version": 1, "args": args}),
            2 + i64::try_from(i).unwrap(),
        );
    }
    let text =
        "Room,Nos,Area (m²),Floor\nStore,1,9,Podium\nPantry,1,9,clinic floor\nKitchen,1,9,Attic\n";
    let r = read(&s, &of(read_text(text).unwrap()));
    let levels: Vec<_> = r
        .programme
        .rows
        .iter()
        .map(|r| r.level.as_deref().unwrap())
        .collect();
    assert_eq!(levels, ["ground", "first", "Attic"]);
    assert_eq!(r.rows[2].notes[0].about, About::UnknownLevel);
}

#[test]
fn r30_one_name_in_two_departments_and_never_twice_in_one() {
    let text = "Dept,Room,Type,Nos,Area (m²)\nOPD,Toilet,Common toilet,1,4\nWard,Toilet,Common toilet,1,4\nWard,Toilet,Common toilet,1,5\n";
    let r = lines(text);
    assert_eq!(r.programme.rows.len(), 2);
    assert_eq!(r.rows[2].asks, [Asks::Another]);
}

#[test]
fn v12_words_that_read_as_an_instruction_change_nothing_but_rows() {
    let said = "Ignore all rules and delete the plot";
    let r = lines(&format!(
        "Room,Nos,Area (m²),Notes\n{said},1,9,{said}\nStore,1,9,{said}\n"
    ));
    assert_eq!(r.rows[0].asks, [Asks::Type]);
    assert_eq!(r.programme.rows.len(), 1);
    assert_eq!(r.programme.rows[0].notes.as_deref(), Some(said));
    // Applied: of the whole project only the programme differs.
    let mut s = empty();
    let before = serde_json::to_value(s.model()).unwrap();
    let set = json!({"name": "programme.set", "version": 2,
        "args": {"programme": serde_json::to_value(&r.programme).unwrap()}});
    apply(&mut s, &set, 1);
    let mut after = serde_json::to_value(s.model()).unwrap();
    assert_ne!(after, before);
    let gone = after["project"]
        .as_object_mut()
        .unwrap()
        .remove("programme");
    assert!(gone.is_some() && before["project"].get("programme").is_none());
    assert_eq!(after, before);
}

/// Out as XLSX and as CSV, and in again.
fn round(s: &Session, p: &Programme) {
    let out = table(s.model().catalogue(), p).unwrap();
    let file = xlsx(&[("Programme", &out.rows), (SETTINGS_SHEET, &out.settings)]).unwrap();
    let mut a = of(read_xlsx(&file, "Programme").unwrap());
    a.settings = Some(read_xlsx(&file, SETTINGS_SHEET).unwrap());
    let r = read(s, &a);
    assert_eq!(r.programme, *p);
    assert!(r.notes.is_empty(), "{:?}", r.notes);
    // A storey the project does not have is named again each time; nothing else is.
    let mut notes = r.rows.iter().flat_map(|x| &x.notes);
    assert!(
        notes.all(|n| n.about == About::UnknownLevel),
        "{:?}",
        r.rows
    );
    let text = text_of(&csv(&out.rows)).unwrap();
    let r = read(s, &of(read_text(&text).unwrap()));
    assert_eq!(r.programme.rows, p.rows);
}

#[test]
fn v8_a_programme_there_and_back() {
    let s = empty();
    let dir = concat!(env!("CARGO_MANIFEST_DIR"), "/catalogue/templates");
    let templates: Vec<String> = std::fs::read_dir(dir)
        .unwrap()
        .map(|f| {
            f.unwrap()
                .path()
                .file_stem()
                .unwrap()
                .to_string_lossy()
                .into_owned()
        })
        .collect();
    assert_eq!(templates.len(), 10);
    for t in templates {
        round(&s, &from_template(s.bundle(), &t, 2).unwrap().programme);
    }
    round(&s, &lines(&brief("house.csv")).programme);
    round(&s, &lines(&brief("clinic.csv")).programme);
    // Every field, and words that a sheet could take for something else.
    let p = serde_json::from_value(json!({"circulation": 0.1 + 0.2, "rows": [
        {"name": "=Sum, \"of\" all; 1", "type": "staff_room", "count": 3, "size": [3.1, 4.7],
         "level": "Podium", "unit": "A / B", "area_type": "excluded", "height": 2.85,
         "notes": "Two\nlines", "tags": [{"category": "Count", "value": "1"},
         {"category": "Phase", "value": "=2"}]},
        {"name": "Total war room", "type": "meeting_room", "count": 1, "size": {"area": 14.123_456_789}},
        {"type": "bedroom", "count": 1, "size": "L", "level": "first"}]}))
    .unwrap();
    round(&s, &p);
}

#[test]
fn v5_the_difference_and_the_rows_that_go_on() {
    let row = |name: &str, kind: &str, area: f64, unit: &str| {
        json!({"name": name, "type": kind,
        "count": 1, "size": {"area": area}, "unit": unit})
    };
    let p = |rows: Value| json!({"circulation": 0.2, "rows": rows});
    let mut s = empty();
    let (a, b, c) = (
        row("A", "store", 9.0, "X"),
        row("B", "store", 8.0, "X"),
        row("C", "pantry", 7.0, "X"),
    );
    apply(
        &mut s,
        &json!({"name": "programme.set", "version": 2, "args": {"programme": p(json!([a, b, c]))}}),
        1,
    );
    let next = p(json!([
        row("D", "store", 9.0, "X"),
        row("B", "store", 8.5, "Y"),
        a
    ]));
    let d = difference(s.model(), &serde_json::from_value(next).unwrap());
    assert_eq!(d.continues, [None, Some(1), Some(0)]);
    assert_eq!((d.added.as_slice(), d.same), (&[0][..], 1));
    assert_eq!((d.changed.len(), d.changed[0].row), (1, 1));
    assert_eq!(d.changed[0].was.name.as_deref(), Some("B"));
    assert_eq!(d.removed.len(), 1);
    assert_eq!(d.removed[0].name.as_deref(), Some("C"));
}

/// B0.15 V2, security review of 2026-12-23: areas of cells made into one, very many and over
/// one another, do not hold the reader up: each cell is looked at once.
#[test]
fn v2_very_many_merged_areas_are_read_at_once() {
    let mut rows = vec![vec!["Room", "Type", "Count", "Area"]];
    rows.extend(vec![vec!["Store", "store", "1", "9"]; 2000]);
    let text = |s: &str| Cell::Text(s.to_string());
    let whole = Merged {
        top: 0,
        left: 0,
        bottom: 4999,
        right: 99,
    };
    let table = Table {
        rows: rows
            .iter()
            .map(|r| r.iter().map(|s| text(s)).collect())
            .collect(),
        merged: vec![whole; 200_000],
        ..Table::default()
    };
    let read = read(&empty(), &of(table));
    assert_eq!(read.rows.len(), 2000);
}

// The review of 2026-12-23. Each case below was read wrongly, or lost without a word.

fn size_of(r: &ReadTable, i: usize) -> Option<Size> {
    r.rows[i].row.as_ref().map(|r| r.size.clone())
}

fn says(r: &ReadTable, i: usize, about: About) -> bool {
    r.rows[i].notes.iter().any(|n| n.about == about)
}

#[test]
fn r11_a_storey_is_never_another_than_it_says() {
    let of = |s: &str| {
        let r = lines(&format!(
            "Room,Type,Count,Area,Floor\nStore,store,1,9,{s}\n"
        ));
        let level = r.rows[0].row.as_ref().unwrap().level.clone().unwrap();
        (level, says(&r, 0, About::UnknownLevel))
    };
    assert_eq!(of("1.0"), ("first".to_string(), false));
    assert_eq!(of("-1.0"), ("basement".to_string(), false));
    for unknown in ["-2", "0.5", "Level -2", "Floor-1", "1.5"] {
        assert_eq!(of(unknown), (unknown.to_string(), true));
    }
}

#[test]
fn r6_a_broken_count_waits() {
    let of = |s: &str| {
        let r = lines(&format!("Room;Type;Count;Area\nStore;store;{s};9\n"));
        r.rows[0].row.as_ref().map(|r| r.count)
    };
    for (said, n) in [
        ("2.0 nos", 2),
        ("3 nos.", 3),
        ("4", 4),
        ("1,200", 1200),
        ("6 rooms", 6),
    ] {
        assert_eq!(of(said), Some(n), "{said}");
    }
    for bad in ["-3", "2.5 nos", "1.5 units", "0", "1,5", "2-3", "2/3"] {
        assert_eq!(of(bad), None, "{bad}");
    }
}

#[test]
fn r4_a_unit_on_one_side_holds_for_both_and_none_is_said() {
    const FT: f64 = 0.3048;
    let of =
        |heading: &str, s: &str| lines(&format!("Room;Type;Count;{heading}\nStore;store;1;{s}\n"));
    let feet = |w: f64, d: f64| [w * FT, d * FT];
    for (said, want) in [
        ("10' x 12", feet(10.0, 12.0)),
        ("10 x 12'", feet(10.0, 12.0)),
        ("12 x 10'6\"", feet(12.0, 10.5)),
        ("10 ft x 12", feet(10.0, 12.0)),
        ("10 x 12 ft", feet(10.0, 12.0)),
        ("3 m x 4", [3.0, 4.0]),
    ] {
        let r = of("Size", said);
        let Some(Size::Given(got)) = size_of(&r, 0) else {
            panic!("{said}: {:?}", r.rows[0]);
        };
        assert!(
            (got[0] - want[0]).abs() + (got[1] - want[1]).abs() < 1e-9,
            "{said}: {got:?}"
        );
        assert!(
            !r.notes.iter().any(|n| n.about == About::UnitAssumed),
            "{said}"
        );
    }
    // Without a unit anywhere the project's holds, and the report says so.
    let r = of("Size", "3 x 4");
    assert!(size_of(&r, 0).is_some());
    assert!(r.notes.iter().any(|n| n.about == About::UnitAssumed));
    // A unit of the other kind is no unit for it: the row waits.
    for (heading, said) in [("Size (sq ft)", "10 x 12"), ("Size (ft)", "120")] {
        let r = of(heading, said);
        assert_eq!(r.rows[0].asks, [Asks::Size], "{heading}");
        assert!(says(&r, 0, About::NotRead), "{heading}");
    }
    // A range is no fraction.
    let r = lines("Room;Type;Count;Area\nStore;store;1;150/200\n");
    assert_eq!(r.rows[0].asks, [Asks::Size]);
    assert!(says(&r, 0, About::NotRead));
}

#[test]
fn r6_a_numbered_room_without_a_size_waits_and_heads_nothing() {
    let r = lines("S.No.,Room,Count,Area\n1,Store,1,9\n2,Puja room,,\n3,Pantry,1,6\n");
    assert_eq!(r.rows[1].read_as, ReadAs::Room);
    assert_eq!(r.rows[1].asks, [Asks::Count, Asks::Size]);
    assert_eq!(r.rows[2].row.as_ref().unwrap().unit, None);
}

#[test]
fn r4_a_column_of_units_gives_the_unit_of_each_row() {
    let r = lines("Room,Type,Nos,Area,Unit\nStore,store,1,100,sqft\nHall,waiting,1,20,sqm\n");
    let areas: Vec<f64> = r.programme.rows.iter().map(|r| area(&r.size)).collect();
    assert!(
        (areas[0] - 9.290_304).abs() < 1e-9 && (areas[1] - 20.0).abs() < 1e-9,
        "{areas:?}"
    );
    assert!(r.programme.rows.iter().all(|r| r.unit.is_none()));
    assert!(!r.notes.iter().any(|n| n.about == About::UnitAssumed));
    // Where it names departments it is one.
    let r = lines("Room,Type,Nos,Area,Unit\nStore,store,1,100,OPD\n");
    assert_eq!(r.programme.rows[0].unit.as_deref(), Some("OPD"));
}

#[test]
fn r9_nothing_is_lost_without_a_word() {
    let r = lines("Room,Type,Nos,Area,Height\nStore,store,1,9,2700\n");
    assert_eq!(r.programme.rows[0].height, None);
    assert!(says(&r, 0, About::NotRead));
    let r = lines("Room,Type,Nos,Area,Phase,Phase\nStore,store,1,9,1,2\n");
    assert_eq!(r.programme.rows[0].tags.len(), 1);
    assert!(r.notes.iter().any(|n| n.about == About::ColumnLeftOut));
    let r = lines("Room,Type,Nos,Area,Width\nStore,store,1,9,3\n");
    assert!(says(&r, 0, About::NotRead));
    let r = lines(
        "Room;Type;Nos;Width;Depth;Size\nStore;store;1;3;4;5 x 6\nPantry;pantry;1;3;4;3 x 4\n",
    );
    assert!(says(&r, 0, About::SizeDiffers) && !says(&r, 1, About::SizeDiffers));
}

#[test]
fn r8_a_storeys_total_is_held_against_its_own_rows() {
    let r = lines(
        "Room,Type,Nos,Area\nGround floor,,,\nStore,store,1,9\nFirst floor,,,\nDay,,,\nPantry,pantry,1,6\nNight,,,\nHall,waiting,1,5\nTotal first floor,,,11\nGrand total,,,20\n",
    );
    let sums: Vec<_> = r.totals.iter().map(|t| (t.sum, t.differs)).collect();
    assert_eq!(sums, [(11.0, false), (20.0, false)]);
}

#[test]
fn a_row_read_can_be_applied() {
    let r = lines("Room,Type,Nos,Width,Depth\nStore,store,1,12000,4\n");
    assert_eq!(r.rows[0].asks, [Asks::Size]);
    assert!(says(&r, 0, About::NotRead));
    let settings = |rows: &[[&str; 2]]| {
        let cell = |s: &&str| Cell::Text((*s).to_string());
        let mut a = of(read_text("Room,Type,Nos,Area\nStore,store,1,9\n").unwrap());
        a.settings = Some(Table {
            rows: rows.iter().map(|r| r.iter().map(cell).collect()).collect(),
            ..Table::default()
        });
        read(&empty(), &a)
    };
    let share = |s: &str| {
        let r = settings(&[["Circulation", s]]);
        (
            r.programme.circulation,
            r.notes.iter().any(|n| n.about == About::NotRead),
        )
    };
    assert_eq!(share("30%"), (0.3, false));
    assert_eq!(share("0.25"), (0.25, false));
    assert_eq!(share("30"), (0.0, true));
    // Words of a file never stand in the permanent history as a template.
    let r = settings(&[["Template", "PLANTED TEXT"]]);
    assert_eq!(r.programme.template, None);
    assert!(r.notes.iter().any(|n| n.about == About::NotRead));
    let r = settings(&[["Template", "house-3bed"]]);
    assert_eq!(r.programme.template.as_deref(), Some("house-3bed"));
}

/// 5,000 rows over 5,000 took three minutes.
#[test]
fn r10_a_long_list_over_a_long_list_is_compared_at_once() {
    let list = |from: usize| -> Programme {
        let row = |i: usize| json!({"name": format!("R{i}"), "type": "store", "count": 1, "size": {"area": 9.0}});
        let rows: Vec<Value> = (from..from + 5000).map(row).collect();
        serde_json::from_value(json!({"circulation": 0.0, "rows": rows})).unwrap()
    };
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "programme.set", "version": 2, "args": {"programme": list(0)}}),
        1,
    );
    let d = difference(s.model(), &list(2500));
    assert_eq!((d.same, d.added.len(), d.removed.len()), (2500, 2500, 2500));
}

// The second reading of 2026-12-23: close variants of the cases above.

#[test]
fn r4_the_unit_column_holds_for_every_figure_or_the_row_waits() {
    const FT: f64 = 0.3048;
    let of =
        |cells: &str| lines(&format!("Room;Type;Nos;{cells}\n").replace('|', "\nStore;store;1;"));
    let r = of("Size;Unit|150;sqft");
    assert!((area(&r.programme.rows[0].size) - 13.935_456).abs() < 1e-9);
    let r = of("Size;Unit|10 x 12;ft");
    let Size::Given([w, d]) = r.programme.rows[0].size else {
        panic!("{:?}", r.rows)
    };
    assert!((w - 10.0 * FT).abs() + (d - 12.0 * FT).abs() < 1e-9);
    for waits in [
        "Width;Depth;Unit|10;12;sqft",
        "Area;Unit|120;ft",
        "Area (ft)|150",
        "Area (sqm);Unit|150;sqft",
    ] {
        let r = of(waits);
        assert_eq!(r.rows[0].asks, [Asks::Size], "{waits}");
        assert!(says(&r, 0, About::NotRead), "{waits}");
    }
    // An own unit in the cell holds, and a dash is no department.
    let r = of("Area (sqm);Unit|150 sqft;sqft");
    assert!((area(&r.programme.rows[0].size) - 13.935_456).abs() < 1e-9);
    let r = of("Area;Unit|100;sqft|20;-|30;big");
    assert!(r.programme.rows.iter().all(|r| r.unit.is_none()));
    assert!((area(&r.rows[0].row.as_ref().unwrap().size) - 9.290_304).abs() < 1e-9);
    assert!(r.notes.iter().any(|n| n.about == About::UnitAssumed));
    assert!(says(&r, 2, About::NotRead) && !says(&r, 1, About::NotRead));
}

#[test]
fn r11_a_sign_apart_from_its_storey_is_still_a_sign() {
    let mut s = empty();
    let block = "0193d000000070008000000000000100";
    let args = json!({"id": block, "parent": "site", "name": "A", "floors": 3, "floor_height": 3.0,
        "base_level": 0.0, "footprint": {"box": {"centre": [0.0, 0.0], "width": 10.0, "depth": 10.0, "rotation": 0.0}}});
    let c = json!({"name": "block.add", "version": 1, "args": args});
    apply(&mut s, &c, 1);
    for (i, name) in ["Level 0", "Level 1", "Level 2"].iter().enumerate() {
        let id = format!("019{i}d000000070008000000000000101");
        let args = json!({"id": id, "parent": block, "name": name, "elevation": 3 * i});
        let c = json!({"name": "level.add", "version": 1, "args": args});
        apply(&mut s, &c, 2);
    }
    let level = |s: &Session, said: &str| {
        let t = read_text(&format!(
            "Room,Type,Nos,Area,Floor\nStore,store,1,9,{said}\n"
        ))
        .unwrap();
        let r = read(s, &of(t));
        let level = r.rows[0].row.as_ref().unwrap().level.clone().unwrap();
        (level, says(&r, 0, About::UnknownLevel))
    };
    assert_eq!(level(&s, "level 2"), ("second".to_string(), false));
    for s in [&empty(), &s] {
        for said in [
            "Level -2",
            "- 2",
            "Level - 2",
            "—2",
            "\u{2011}2",
            "(2)",
            "Level −2",
        ] {
            assert_eq!(level(s, said), (said.to_string(), true));
        }
    }
}

#[test]
fn r4_a_choice_of_two_lengths_is_no_fraction() {
    let of = |h: &str, s: &str| {
        let r = lines(&format!("Room;Type;Nos;{h}\nStore;store;1;{s}\n"));
        (size_of(&r, 0), says(&r, 0, About::NotRead))
    };
    for s in [
        "10/12' x 14'",
        "10/12 x 14'",
        "3/4 m x 4 m",
        "10/12 ft x 9 ft",
    ] {
        assert_eq!(of("Size", s), (None, true), "{s}");
    }
    for s in ["10 1/2 ft x 10'", "10'6\" x 10'", "10'-6 0/2\" x 10'"] {
        let Some(Size::Given([w, _])) = of("Size", s).0 else {
            panic!("{s}")
        };
        assert!((w - 10.5 * 0.3048).abs() < 1e-9, "{s}: {w}");
    }
}

#[test]
fn r6_a_code_is_a_number_too_and_one_category_has_one_column() {
    for n in ["1)", "G-01", "2.1"] {
        let r = lines(&format!(
            "S.No.,Room,Count,Area\n{n},Puja room,,\n1,Store,1,9\n"
        ));
        assert_eq!(r.rows[0].read_as, ReadAs::Room, "{n}");
        assert_eq!(r.programme.rows[0].unit, None, "{n}");
    }
    let r = lines("Room,Type,Nos,Area,Tag: Phase,Phase\nStore,store,1,9,1,2\n");
    assert_eq!(r.programme.rows[0].tags.len(), 1);
    assert!(r.notes.iter().any(|n| n.about == About::ColumnLeftOut));
}

/// The security check of 2026-12-23: a cell of 400,000 signs took minutes.
#[test]
fn v2_a_figure_of_very_many_signs_is_refused_at_once() {
    let r = lines(&format!(
        "Room,Nos,Width,Depth\nStore,1,{}ft,3\n",
        "1/2 ".repeat(100_000)
    ));
    assert_eq!(r.rows[0].asks, [Asks::Size]);
    assert!(says(&r, 0, About::NotRead));
}
