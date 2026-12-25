//! B0.26 R6 to R8 (V5): the second reading of the Uttar Pradesh bye-laws. What it verified is
//! the stored list `tests/rules/up-verified.json`, written by `tools/rule-sources/verified_list.py`
//! from the reading itself and never from a sheet; what it corrected; and its five reference
//! plots, worked by hand.

mod common;
use common::*;
use core_rules::{Amount, AreaClass, Outcome, Role, SECOND_READING, Site, Status, Value};
use serde_json::{Value as Json, json};
use std::collections::{BTreeMap, BTreeSet};

/// One case as text: its conditions, its value and its clause.
fn cases_of(v: &Value) -> BTreeSet<String> {
    let v = serde_json::to_value(v).unwrap();
    let one = |r: &Json, clause: &Json| {
        let mut case = serde_json::Map::new();
        for k in [
            "plot_area",
            "road_width",
            "height",
            "area_class",
            "condition",
        ] {
            if let Some(x) = r.get(k).filter(|_| v.get("rows").is_some()) {
                case.insert(k.into(), x.clone());
            }
        }
        same(&json!([
            case,
            r["value"],
            r.get("clause").unwrap_or(clause)
        ]))
    };
    match v["rows"].as_array() {
        Some(rows) => rows.iter().map(|r| one(r, &v["clause"])).collect(),
        None => BTreeSet::from([one(&v, &v["clause"])]),
    }
}

/// A JSON text in which 2 and 2.0 read the same.
fn same(v: &Json) -> String {
    fn floats(v: &Json) -> Json {
        match v {
            Json::Number(n) => json!(n.as_f64()),
            Json::Array(a) => a.iter().map(floats).collect(),
            Json::Object(o) => o.iter().map(|(k, x)| (k.clone(), floats(x))).collect(),
            _ => v.clone(),
        }
    }
    floats(v).to_string()
}

fn entries() -> Vec<Json> {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../tests/rules/up-verified.json"
    );
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

fn stored_list() -> BTreeMap<(String, String), BTreeSet<String>> {
    let text = |v: &Json| v.as_str().unwrap().to_string();
    entries()
        .iter()
        .map(|e| {
            let cases = e["cases"].as_array().unwrap().iter().map(same).collect();
            (
                (format!("{}.json", text(&e["sheet"])), text(&e["key"])),
                cases,
            )
        })
        .collect()
}

#[test]
fn b026_a_value_is_verified_only_as_the_second_reading_lists_it() {
    let mut list = stored_list();
    assert_eq!(
        list.len(),
        609,
        "the values both readings and the text agree on"
    );
    for (name, text) in up_files() {
        for v in &core_rules::load(&text).unwrap().values {
            let at = format!("{name} {}", v.key);
            let by = (v.confirmed_by.as_deref(), v.confirmed_on.as_deref());
            match list.remove(&(name.clone(), v.key.clone())) {
                Some(cases) => {
                    assert_eq!(v.status, Status::Verified, "{at}");
                    assert_eq!(cases_of(v), cases, "{at}");
                    // Nobody may read it as a person's check.
                    assert_eq!(by, (Some(SECOND_READING), Some("2026-12-25")), "{at}");
                    assert!(v.is_second_reading(), "{at}");
                }
                None => {
                    assert_eq!(v.status, Status::Unverified, "{at}: not on the list");
                    assert_eq!(by, (None, None), "{at}");
                    let note = v.note.as_deref().unwrap_or("");
                    assert!(note.contains("Not verified. "), "{at}: its reason (R7)");
                }
            }
        }
    }
    assert!(list.is_empty(), "verified, but on no sheet: {list:?}");
}

/// Bands of one condition that leave a gap between them, or no last band.
fn gaps(rows: &[Json], dim: &str) -> Vec<String> {
    let mut groups: BTreeMap<String, Vec<(f64, Option<f64>)>> = BTreeMap::new();
    for r in rows {
        let Some(band) = r.get(dim).and_then(Json::as_array) else {
            continue;
        };
        let mut others = r.as_object().unwrap().clone();
        others.retain(|k, _| {
            k != dim && ["plot_area", "road_width", "height", "area_class"].contains(&k.as_str())
        });
        let band = (band[0].as_f64().unwrap_or(0.0), band[1].as_f64());
        let at = Json::Object(others).to_string();
        groups.entry(at).or_default().push(band);
    }
    let mut found = Vec::new();
    for (at, mut bands) in groups {
        bands.sort_by(|a, b| a.0.total_cmp(&b.0));
        let next = bands.iter().skip(1).map(|b| Some(b.0)).chain([None]);
        if !bands.iter().map(|b| b.1).eq(next) {
            found.push(format!("{at}: {bands:?}"));
        }
    }
    found
}

#[test]
fn b026_a_value_with_a_case_left_out_of_the_sheet_is_never_verified() {
    // Review of B0.26, finding 1: three largest ratios were verified though the sheet had left
    // out their built-up road from 24 to 45 m, where two clauses differ. A case is left out when
    // the header says so of the value, or when the bands of a condition have a gap.
    for (name, text) in up_files() {
        let sheet = core_rules::load(&text).unwrap();
        for v in sheet.values.iter().filter(|v| v.is_second_reading()) {
            for left in &sheet.header.not_expressed {
                let named = left.text.starts_with(&v.key);
                assert!(!named, "{name} {}: {}", v.key, left.text);
            }
            let v = serde_json::to_value(v).unwrap();
            let rows = v["rows"].as_array().map_or(&[][..], |r| r);
            for dim in ["plot_area", "road_width", "height"] {
                let none: Vec<String> = Vec::new();
                assert_eq!(gaps(rows, dim), none, "{name} {} {dim}", v["key"]);
            }
        }
    }
}

#[test]
fn b026_a_value_is_verified_only_where_the_third_reader_says_agree() {
    // The judge's verdict stands in the list. The one exception: the setbacks of a parking
    // building, whose missing row the judge gives as both readings do.
    let mut added = Vec::new();
    for e in entries() {
        let of = format!("{} {}", e["sheet"], e["key"]).replace('"', "");
        match e["verdict"].as_str().unwrap() {
            "AGREE" => {}
            v => {
                assert!(v.starts_with("FIRST WRONG, one row missing: added"), "{of}");
                added.push(of);
            }
        }
    }
    added.sort();
    let parking = ["front", "rear", "side_1", "side_2"]
        .map(|k| format!("da-transport-multi-level-parking setback.{k}"));
    assert_eq!(added, parking);
}

#[test]
fn b026_a_road_of_exactly_12_m_in_two_columns_is_never_verified() {
    // "Upto 12m" and ">=12-24m" both hold at 12 m, with two figures (pages 93, 95, 103, 105,
    // 109, 110 and 114 of the PDF). The higher is shipped; the value says so and is unverified.
    for (s, shipped, lower) in [
        ("commercial-hotel-over-20-rooms", 4.0, "2.00"),
        ("commercial-hotel-up-to-20-rooms", 4.0, "2.00"),
        ("mixed-use", 4.0, "2.00"),
        ("industrial-data-center", 6.0, "3.00"),
        ("industrial-flatted-factory", 6.0, "3.00"),
        ("industrial-msme", 6.0, "3.00"),
        ("community-health-non-bedded", 3.0, "2.10"),
        ("commercial-retail-shop", 3.0, "2.10"),
        ("commercial-other", 3.0, "2.10"),
        ("community-education-primary", 2.0, "1.40"),
        ("community-education-nursery", 2.0, "1.40"),
    ] {
        let sheet = up(s);
        let v = sheet.values.iter().find(|v| v.key == "far.max").unwrap();
        assert_eq!(v.status, Status::Unverified, "{s}");
        let note = v.note.as_deref().unwrap();
        for said in ["exactly 12 m", "PDF page", &format!("{shipped:.2}"), lower] {
            assert!(note.contains(said), "{s}: {said}");
        }
        let site = at(30.0, 40.0, 12.0, BuiltUp, Some(10.0));
        assert_eq!(figure(s, &site, "far.max"), Some(Amount::Number(shipped)));
    }
    // The share to be bought at the lower rate: § 9.2.3 (page 119) prints 20 % for "Up to 12m"
    // and 50 % for ">=12 to <24m". Only the tables of group housing (pages 85 and 89) end the
    // lower column below 12 m.
    let mut open = 0;
    for (name, text) in up_files() {
        let sheet = core_rules::load(&text).unwrap();
        let Some(v) = sheet
            .values
            .iter()
            .find(|v| v.key == "far.purchasable.share" && v.rows.is_some())
        else {
            continue;
        };
        let note = v.note.as_deref().unwrap_or("");
        if name.contains("group-housing") {
            assert!(!note.contains("exactly 12 m"), "{name}");
            continue;
        }
        assert_eq!(v.status, Status::Unverified, "{name}");
        for said in ["exactly 12 m", "50 %", "20 %", "PDF page 119"] {
            assert!(note.contains(said), "{name}: {said}");
        }
        open += 1;
    }
    assert_eq!(open, 25, "20 commercial uses, 4 industrial, mixed use");
}

#[test]
fn b026_no_unmarked_fail_on_a_30_m_road_for_shops() {
    // Review of B0.26, finding 1: 600 m2 built up, base 1.50, so 900 m2; 1,200 m2 needs the
    // largest ratio: 5.00, so 3,000 m2 (page 53 of the PDF; page 93 prints 5.25).
    for s in [
        "commercial-complex",
        "commercial-convenience-shopping",
        "commercial-retail-shop",
    ] {
        let site = at(20.0, 30.0, 30.0, BuiltUp, Some(12.0));
        let p = core_rules::permissible(&up(s), &site);
        close(s, 3000.0, num(&p.max_floor_area.value), 0.01);
        assert!(p.max_floor_area.trace.unverified, "{s}");
        let far = core_rules::check(&up(s), &site, &[built(1200.0)]).far;
        assert_ne!(far.outcome, Outcome::Fail, "{s}");
        assert!(far.trace.unverified, "{s}: marked");
    }
}

/// A building of `floor_area`, m², whose footprint is of no matter here.
fn built(floor_area: f64) -> core_rules::Block {
    core_rules::Block {
        footprint: boxed(5.0, 10.0, 8.0, 10.0),
        height: 10.0,
        floor_area,
    }
}

fn at(w: f64, d: f64, road: f64, class: AreaClass, height: Option<f64>) -> Site {
    let mut s = rect(w, d, Some(road));
    s.area_class = Some(class);
    s.building_height = height;
    s
}

fn figure(use_type: &str, site: &Site, key: &str) -> Option<Amount> {
    core_rules::resolve(&up(use_type), site, key).value
}

use AreaClass::{BuiltUp, NonBuiltUp};

#[test]
fn b026_affordable_group_housing_buys_a_tenth_at_the_lower_rate_below_12_m() {
    // § 4.4.3(iii), page 86: built-up, road below 12 m: base 2.00, purchasable 0.20, which is
    // 0.20 / 2.00 = 10 % of the base. From 12 m: 1.00 / 2.00 = 50 %.
    let s = "residential-affordable-group-housing";
    let share = |road| {
        let site = at(40.0, 40.0, road, BuiltUp, Some(10.0));
        num(&figure(s, &site, "far.purchasable.share"))
    };
    close("9 m", 0.1, share(9.0), 1e-9);
    close("12 m", 0.5, share(12.0), 1e-9);
}

#[test]
fn b026_an_auditorium_has_a_ratio_only_on_the_sites_the_table_names() {
    // § 3.2.2.6, page 55: row 2(a) is for a built-up site under 4 hectares, row 2(b) for a
    // non-built-up site of 4 hectares or more with at least 4000 seats.
    let s = "community-auditorium";
    let site = |ha: f64, class| at(100.0, ha * 100.0, 24.0, class, Some(10.0));
    let ask = |ha, class, key| figure(s, &site(ha, class), key);
    assert_eq!(ask(3.99, BuiltUp, "far.base"), Some(Amount::Number(2.0)));
    assert_eq!(ask(3.99, BuiltUp, "far.max"), Some(Amount::Number(7.0)));
    assert_eq!(ask(4.0, NonBuiltUp, "far.base"), Some(Amount::Number(3.0)));
    assert_eq!(ask(4.0, NonBuiltUp, "far.max"), Some(Amount::Number(10.5)));
    for key in ["coverage.max", "far.base", "far.max"] {
        assert_eq!(ask(4.0, BuiltUp, key), None, "{key}");
        assert_eq!(ask(2.0, NonBuiltUp, key), None, "{key}");
        let r = core_rules::resolve(&up(s), &site(4.0, NonBuiltUp), key);
        let seats = r.trace.used[0].condition.as_deref();
        assert_eq!(seats, Some("only with at least 4000 seats"), "{key}");
    }
}

#[test]
fn b026_a_low_parking_building_keeps_3_m_on_every_side() {
    // § 3.3.4.12(iv), page 78: 3 m up to 15 m of height, above that § 3.2.4.9 (15 to below
    // 17.5 m: 5 m on every side).
    let s = "transport-multi-level-parking";
    for key in [
        "setback.front",
        "setback.rear",
        "setback.side_1",
        "setback.side_2",
    ] {
        for (height, metres) in [(None, 3.0), (Some(12.0), 3.0), (Some(16.0), 5.0)] {
            let site = at(30.0, 40.0, 12.0, NonBuiltUp, height);
            close(key, metres, num(&figure(s, &site, key)), 1e-9);
        }
    }
}

#[test]
fn b026_a_ratio_is_given_only_on_the_road_its_row_is_printed_for() {
    // § 3.2.2.7, pages 55 and 56, and § 3.2.2.3, page 51; row 8(b) as amended by I/1150135/2025.
    for (s, class, least, base) in [
        ("agriculture-dairy-farm", NonBuiltUp, 7.0, 0.2),
        ("agriculture-farmhouse", NonBuiltUp, 7.0, 0.2),
        ("commercial-lpg-gas-godown", NonBuiltUp, 18.0, 0.3),
        ("commercial-petrol-pump-with-service", BuiltUp, 12.0, 0.2),
        (
            "commercial-petrol-pump-with-service",
            NonBuiltUp,
            24.0,
            0.15,
        ),
        ("commercial-petrol-pump-without-service", BuiltUp, 12.0, 0.1),
        (
            "commercial-petrol-pump-without-service",
            NonBuiltUp,
            18.0,
            0.15,
        ),
        ("recreational-amusement-park", NonBuiltUp, 12.0, 1.0),
        ("recreational-stadium", NonBuiltUp, 12.0, 0.4),
    ] {
        let ask = |road| figure(s, &at(50.0, 60.0, road, class, Some(5.0)), "far.base");
        assert_eq!(ask(least), Some(Amount::Number(base)), "{s}");
        assert_eq!(ask(least - 0.1), None, "{s}");
    }
}

#[test]
fn b026_every_sheet_says_what_version_3_had_wrong() {
    for (name, text) in up_files() {
        let h = core_rules::load(&text).unwrap().header;
        assert!(h.corrects[0].starts_with("Version 3 "), "{name}");
        assert!(
            h.corrects[0].contains("no person has checked them"),
            "{name}"
        );
        assert!(
            h.corrects.iter().any(|c| c.starts_with("Version 2 ")),
            "{name}"
        );
    }
}

// ---- the five reference plots, worked by hand by the second reader (R8) ----

/// What the hand working gives, m² and m.
struct Hand {
    base: f64,
    most: f64,
    inside: f64,
    setbacks: Vec<f64>,
}

/// Holds the core against a hand working on the single-house sheet. Every plot reads the same
/// way: the ratio through every slice of the plot from zero (§ 3.2.2), the largest floor area as
/// 2.50 times the whole plot (§ 3.2.2.1), and 15 m of height (§ 3.2.3).
fn agrees(plot: &str, site: &Site, hand: &Hand) {
    let sheet = up("residential-plotted-single-unit");
    let p = core_rules::permissible(&sheet, site);
    let e = core_rules::envelope(&sheet, site).unwrap();
    close(
        &format!("{plot}: base"),
        hand.base,
        num(&p.base_floor_area.value),
        0.01,
    );
    close(
        &format!("{plot}: most"),
        hand.most,
        num(&p.max_floor_area.value),
        0.01,
    );
    close(&format!("{plot}: inside"), hand.inside, e.area, 0.01);
    assert_eq!(e.setbacks, hand.setbacks, "{plot}: setbacks");
    close(&format!("{plot}: height"), 15.0, num(&p.height.value), 1e-9);
}

#[test]
fn b026_plot_a_regular() {
    // 12 x 25 = 300 m², road 9 m, non-built-up. Base 150 x 2.0 + 150 x 1.8 = 570; most
    // 300 x 2.5 = 750; front 3, rear 3, sides 0: 12 x 19 = 228 m².
    let hand = Hand {
        base: 570.0,
        most: 750.0,
        inside: 228.0,
        setbacks: vec![3.0, 0.0, 3.0, 0.0],
    };
    agrees("a", &at(12.0, 25.0, 9.0, NonBuiltUp, None), &hand);
}

#[test]
fn b026_plot_b_narrow_on_a_road_where_nothing_can_be_bought() {
    // 10 x 20 = 200 m², road 7.5 m, built-up. Base 150 x 2.0 + 50 x 1.8 = 390; most in the table
    // 200 x 2.5 = 500; front 3, rear 1.5, sides 0: 10 x 15.5 = 155 m².
    let site = at(10.0, 20.0, 7.5, BuiltUp, None);
    let hand = Hand {
        base: 390.0,
        most: 500.0,
        inside: 155.0,
        setbacks: vec![3.0, 0.0, 1.5, 0.0],
    };
    agrees("b", &site, &hand);
    // The text allows two readings: § 9.2.1(ii) asks 9 m before any floor area is bought, Note-3
    // of § 9.2.3 says "irrespective of the width". The sheet takes the first, so 390 m² is the
    // end: 391 m² is refused.
    let sheet = up("residential-plotted-single-unit");
    let far = |m2| core_rules::check(&sheet, &site, &[built(m2)]).far.outcome;
    assert_eq!((far(390.0), far(391.0)), (Outcome::Pass, Outcome::Fail));
}

#[test]
fn b026_plot_c_corner() {
    // 20 x 30 = 600 m², front on 12 m, side on 9 m, non-built-up. Base 300 + 270 + 200 x 1.75 +
    // 100 x 1.5 = 1070; most 600 x 2.5 = 1500; front and rear 4.5.
    let mut site = at(20.0, 30.0, 12.0, NonBuiltUp, None);
    site.edges[1].road_width = Some(9.0);
    // Two readings of the sides. Before a person marks a second side, the core keeps 1.5 m on
    // the far one: (20 - 4.5 - 1.5) x (30 - 9) = 14 x 21 = 294 m².
    let mut hand = Hand {
        base: 1070.0,
        most: 1500.0,
        inside: 294.0,
        setbacks: vec![4.5, 4.5, 4.5, 1.5],
    };
    agrees("c, no second side marked", &site, &hand);
    // The reader's main answer: a new layout, the road side as the front (Note-2), the far side
    // the table's second side, 0: 15.5 x 21 = 325.5 m².
    site.edges[3].side_two = true;
    hand.inside = 325.5;
    hand.setbacks[3] = 0.0;
    agrees("c, far side marked", &site, &hand);
}

#[test]
fn b026_plot_d_large() {
    // 30 x 45 = 1350 m², road 18 m, non-built-up. Base 300 + 270 + 350 + 700 x 1.5 +
    // 150 x 1.25 = 2157.5; most 1350 x 2.5 = 3375; 6, 6, 1.5, 1.5: 27 x 33 = 891 m².
    let hand = Hand {
        base: 2157.5,
        most: 3375.0,
        inside: 891.0,
        setbacks: vec![6.0, 1.5, 6.0, 1.5],
    };
    agrees("d", &at(30.0, 45.0, 18.0, NonBuiltUp, None), &hand);
}

#[test]
fn b026_plot_e_irregular() {
    // A(0,0) B(24,0) C(27,18) D(20,31) E(0,27), front AB on 12 m, non-built-up. Shoelace:
    // (0 + 432 + 477 + 540 + 0) / 2 = 724.5 m². Base 300 + 270 + 350 + 224.5 x 1.5 = 1256.75;
    // most 724.5 x 2.5 = 1811.25.
    let mut site = at(24.0, 27.0, 12.0, NonBuiltUp, None);
    let corners = [
        (0.0, 0.0),
        (24.0, 0.0),
        (27.0, 18.0),
        (20.0, 31.0),
        (0.0, 27.0),
    ];
    site.outline = corners.iter().map(|(x, y)| [*x, *y, 0.0]).collect();
    let front = site.edges[0];
    let side = || edge(Role::Side, None);
    // The text has no rule for five sides: DE, which faces the front, is taken as the rear.
    site.edges = vec![front, side(), side(), edge(Role::Rear, None), side()];
    // The reader's main answer: 1.5 m along BC and CD, and EA the second side, 0. The sides
    // moved in: y = 4.5; x = 24 + y/6 - 1.5 √37/6; 13x + 7y = 477 - 1.5 √218;
    // y = 27 + x/5 - 4.5 √26/5; x = 0. Their corners (0, 4.5), (23.2293, 4.5),
    // (25.4361, 17.7406), (20.6928, 26.5494), (0, 22.4109) hold, by the shoelace rule, 482.5312 m²
    // (482.5 in the hand working, which writes one decimal).
    site.edges[4].side_two = true;
    let hand = Hand {
        base: 1256.75,
        most: 1811.25,
        inside: 482.5312,
        setbacks: vec![4.5, 1.5, 1.5, 4.5, 0.0],
    };
    agrees("e", &site, &hand);
}
