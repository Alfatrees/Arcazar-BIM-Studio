//! The shipped Uttar Pradesh 2025 sheets (data.rule_sheets, D-147): V23 (sources, the
//! repository half), V33 (provenance), V34 (edition cited), V35 (no quotation text) and V40
//! (a value at each band boundary and area class matches the bye-law row read).
//!
//! Every expected value below is the figure printed in the bye-law row named beside it
//! (UP Development Authority Building Construction and Development Byelaws 2025, PRF3).
//! `just rule-sources` checks, locally, that each quotation is on its page of the archived text.

mod common;
use common::*;
use core_rules::{Amount, AreaClass, Assurance, Role, Site};

fn at(w: f64, d: f64, road: Option<f64>, class: Option<AreaClass>, height: Option<f64>) -> Site {
    let mut s = rect(w, d, road);
    s.area_class = class;
    s.building_height = height;
    s
}

fn value(use_type: &str, site: &Site, key: &str) -> Option<Amount> {
    core_rules::resolve(&up(use_type), site, key).value
}

fn n(use_type: &str, site: &Site, key: &str) -> f64 {
    match value(use_type, site, key) {
        Some(Amount::Number(x)) => x,
        other => panic!("{use_type} {key}: expected a number, got {other:?}"),
    }
}

const BU: Option<AreaClass> = Some(AreaClass::BuiltUp);
const NBU: Option<AreaClass> = Some(AreaClass::NonBuiltUp);

#[test]
fn up_sheets_every_file_loads_and_names_its_use_type() {
    let files = up_files();
    assert!(
        files.len() >= 50,
        "one sheet per use type read: {}",
        files.len()
    );
    for (name, text) in &files {
        let s = core_rules::load(text).unwrap_or_else(|e| panic!("{name}: {e:?}"));
        let h = &s.header;
        assert_eq!(name, &format!("da-{}.json", h.use_type), "{name}");
        assert_eq!(h.id, format!("IN-UP-DA-2025-{}", h.use_type), "{name}");
        assert_eq!(
            (
                h.country.as_str(),
                h.state.as_str(),
                h.regulatory_family.as_str()
            ),
            ("IN", "Uttar Pradesh", "IN-UP:DA-2025"),
            "{name}"
        );
        assert!(!h.test_only && !s.values.is_empty(), "{name}");
    }
}

#[test]
fn up_sheets_provenance_on_every_value() {
    // V33: source, adoption status, assurance, date read and recheck date on every value.
    for (name, text) in up_files() {
        let s = core_rules::load(&text).unwrap();
        for src in &s.header.sources {
            assert!(src.url.starts_with("https://"), "{name}: {}", src.url);
            let sha = src.archived_sha256.as_deref().unwrap_or("");
            assert!(is_sha(sha), "{name}: the archived file's SHA-256");
        }
        for v in &s.values {
            assert!(
                s.header.sources.iter().any(|x| x.id == v.source),
                "{name} {}",
                v.key
            );
            assert_eq!(
                v.assurance,
                Assurance::A1,
                "{name} {}: no person has checked it",
                v.key
            );
            // Its status is held against the list of the second reading: `second_reading.rs`.
            assert!(
                is_date(&v.read) && is_date(&v.recheck_due),
                "{name} {}",
                v.key
            );
            assert!(v.recheck_due > v.read, "{name} {}", v.key);
        }
    }
}

#[test]
fn up_sheets_every_value_has_clause_and_quotation() {
    // V23, the repository half: a clause and a quotation (by hash) for every value and row.
    for (name, text) in up_files() {
        let s = core_rules::load(&text).unwrap();
        for v in &s.values {
            assert!(!v.clause.trim().is_empty(), "{name} {}", v.key);
            match &v.rows {
                None => {
                    assert!(
                        is_sha(v.quote_sha256.as_deref().unwrap_or("")),
                        "{name} {}",
                        v.key
                    );
                    assert!(v.page.is_some(), "{name} {}: page", v.key);
                }
                Some(rows) => {
                    for (i, r) in rows.iter().enumerate() {
                        let q = r.quote_sha256.as_deref().or(v.quote_sha256.as_deref());
                        assert!(is_sha(q.unwrap_or("")), "{name} {} row {}", v.key, i + 1);
                        assert!(
                            r.clause.is_some() && r.page.is_some(),
                            "{name} {} row {}",
                            v.key,
                            i + 1
                        );
                    }
                }
            }
        }
    }
}

#[test]
fn up_sheets_hold_no_quotation_text() {
    // V35: quotations are held by hash; no sheet carries a field holding a quotation's text.
    for (name, text) in up_files() {
        let json: serde_json::Value = serde_json::from_str(&text).unwrap();
        assert_no_quote_field(&name, &json);
    }
}

fn assert_no_quote_field(name: &str, v: &serde_json::Value) {
    match v {
        serde_json::Value::Object(m) => {
            for (k, x) in m {
                assert!(
                    !matches!(
                        k.as_str(),
                        "quote" | "quotation" | "quote_text" | "verbatim"
                    ),
                    "{name}: field {k} would hold quoted text"
                );
                assert_no_quote_field(name, x);
            }
        }
        serde_json::Value::Array(a) => a.iter().for_each(|x| assert_no_quote_field(name, x)),
        _ => {}
    }
}

#[test]
fn up_sheets_edition_cited_and_guidance_beside_it() {
    // V34: the high-rise line is the bye-laws' 15 m (definition 1.2(m)); NBCS 2026's 24 m is
    // beside it on the result, marked guidance. No value cites NBC 2016 by name, because the
    // bye-laws cite the National Building Code "as amended from time to time".
    for (name, text) in up_files() {
        let s = core_rules::load(&text).unwrap();
        let r = core_rules::resolve(&s, &rect(10.0, 20.0, Some(9.0)), "high_rise.threshold");
        assert_eq!(r.value, Some(Amount::Number(15.0)), "{name}");
        let used = &r.trace.used[0];
        let g = used.guidance.as_ref().expect("guidance on the result");
        assert_eq!(g.value, 24.0, "{name}");
        assert!(g.source.contains("NBCS 2026"), "{name}");
        assert!(
            s.values.iter().all(|v| !v.clause.contains("NBC 2016")),
            "{name}"
        );
    }
}

#[test]
fn up_sheets_plotted_residential_bands() {
    // § 3.2.2.1: base 2.0 / max 2.25 from 35 to below 150 m²; 1.8 / 2.50 from 150; 1.25 from
    // 1200. § 3.2.3: height 15 m single unit, 17.5 m multi unit.
    for s in [
        "residential-plotted-single-unit",
        "residential-plotted-multi-unit",
    ] {
        let below = at(10.0, 14.999, Some(9.0), None, None); // 149.99 m²
        let on = at(10.0, 15.0, Some(9.0), None, None); // 150 m²
        assert_eq!(n(s, &below, "far.base"), 2.0, "{s}");
        assert_eq!(n(s, &below, "far.max"), 2.25, "{s}");
        assert_eq!(n(s, &on, "far.base"), 1.8, "{s}");
        assert_eq!(n(s, &on, "far.max"), 2.5, "{s}");
        assert_eq!(
            n(s, &at(40.0, 30.0, Some(9.0), None, None), "far.base"),
            1.25,
            "{s}"
        );
        assert_eq!(
            value(s, &on, "coverage.max"),
            Some(Amount::Word("after_setbacks".into()))
        );
        // § 3.2.4.1: 1200 m² and more: 6, 6, 1.5, 1.5.
        let big = at(40.0, 30.0, Some(9.0), None, None);
        assert_eq!(n(s, &big, "setback.front"), 6.0, "{s}");
        assert_eq!(n(s, &big, "setback.side_2"), 1.5, "{s}");
        // § 9.2.1(ii): purchasable FAR from a 9 m road; § 9.2.5: P = 0.40.
        assert_eq!(n(s, &on, "far.purchasable.min_road"), 9.0, "{s}");
        assert_eq!(n(s, &on, "far.purchasable.factor"), 0.4, "{s}");
    }
    let on = at(10.0, 15.0, Some(9.0), None, None);
    assert_eq!(
        n("residential-plotted-single-unit", &on, "height.max"),
        15.0
    );
    // § 3.2.4.1 (B0.22 R6, D-173): 15 m below 300 m², also for multi units; 17.5 m from there.
    assert_eq!(n("residential-plotted-multi-unit", &on, "height.max"), 15.0);
    let at_300 = at(15.0, 20.0, Some(9.0), None, None);
    assert_eq!(
        n("residential-plotted-multi-unit", &at_300, "height.max"),
        17.5
    );
    // The plotted sheets take no § 3.2.4.9 rows: no building height is needed for setbacks.
    assert!(value("residential-plotted-single-unit", &on, "setback.front").is_some());
    let sheet = up("residential-plotted-single-unit");
    let far = sheet.values.iter().find(|v| v.key == "far.base").unwrap();
    assert_eq!(far.method, Some(core_rules::Method::Telescopic));
}

#[test]
fn up_sheets_group_housing_by_road_and_area_class() {
    let s = "residential-group-housing";
    let site = |road, class| at(40.0, 40.0, Some(road), class, Some(10.0));
    // § 3.2.2.2 2(a), built-up: from 9 to below 12 m 1.50 / 2.10; from 12 to below 18 m 3.00.
    assert_eq!(n(s, &site(9.0, BU), "far.base"), 1.5);
    assert_eq!(n(s, &site(9.0, BU), "far.max"), 2.1);
    assert_eq!(n(s, &site(12.0, BU), "far.max"), 3.0);
    // 2(b), non-built-up: from 24 to below 45 m 2.50 / 8.75; 45 m and more unrestricted.
    assert_eq!(n(s, &site(24.0, NBU), "far.base"), 2.5);
    assert_eq!(n(s, &site(24.0, NBU), "far.max"), 8.75);
    assert_eq!(
        value(s, &site(45.0, NBU), "far.max"),
        Some(Amount::Word("no_restriction".into()))
    );
    // Non-built-up has no row below 12 m: no rule, never guessed.
    assert!(value(s, &site(9.0, NBU), "far.base").is_none());
    // § 9.2.1(ii): 9 m built-up, 12 m non-built-up; § 9.2.5 P = 0.40.
    assert_eq!(n(s, &site(9.0, BU), "far.purchasable.min_road"), 9.0);
    assert_eq!(n(s, &site(9.0, NBU), "far.purchasable.min_road"), 12.0);
    assert_eq!(n(s, &site(9.0, BU), "far.purchasable.factor"), 0.4);
}

#[test]
fn up_sheets_setbacks_by_height_band() {
    // § 3.2.4.2: group housing up to 15 m, 5 m on every side. § 3.2.4.9: from 15 to below
    // 17.5 m 5 m; from 17.5 to below 21 m 6 m; 51 m and more 15 / 12 / 12 / 12.
    let s = "residential-group-housing";
    let h = |height| at(40.0, 40.0, Some(12.0), BU, Some(height));
    assert_eq!(n(s, &h(10.0), "setback.front"), 5.0);
    assert_eq!(n(s, &h(15.0), "setback.front"), 5.0);
    assert_eq!(n(s, &h(17.499), "setback.rear"), 5.0);
    assert_eq!(n(s, &h(17.5), "setback.rear"), 6.0);
    assert_eq!(n(s, &h(51.0), "setback.front"), 15.0);
    assert_eq!(n(s, &h(51.0), "setback.side_1"), 12.0);
    // With nothing built yet the setback is that of a low building, 5 m, and says so (D-173).
    let r = core_rules::resolve(
        &up(s),
        &at(40.0, 40.0, Some(12.0), BU, None),
        "setback.front",
    );
    assert_eq!(r.value, Some(Amount::Number(5.0)));
    assert_eq!(
        r.trace.used[0].condition.as_deref(),
        Some("for a building below 15 m; a taller one may need more")
    );
}

#[test]
fn up_sheets_commercial_shop_setbacks_and_dash() {
    // § 3.2.4.3: below 100 m² front 1.5, the rest printed '-'; from 100 to below 300 m² front 3;
    // from 300 to below 1000 m² 4.5 / 3 / 1.5 / 1.5.
    let s = "commercial-retail-shop";
    let site = |w, d| at(w, d, Some(12.0), BU, Some(10.0));
    assert_eq!(n(s, &site(10.0, 9.999), "setback.front"), 1.5);
    assert_eq!(n(s, &site(10.0, 10.0), "setback.front"), 3.0);
    assert_eq!(n(s, &site(10.0, 30.0), "setback.front"), 4.5);
    assert_eq!(n(s, &site(10.0, 30.0), "setback.rear"), 3.0);
    // A printed '-' is no setback, on the condition of Note-1, named with it (B0.22 R4, D-172).
    let r = core_rules::resolve(&up(s), &site(10.0, 20.0), "setback.rear");
    assert_eq!(r.value, Some(Amount::Number(0.0)));
    assert!(r.trace.used[0].condition.is_some());
    // In every other table a printed '-' still gives no rule: shown, never guessed.
    let nursery = up("community-education-nursery");
    let side = core_rules::resolve(&nursery, &site(20.0, 30.0), "setback.side_2");
    assert!(side.value.is_none());
    assert!(
        nursery
            .header
            .instrument_notes
            .iter()
            .any(|x| x.text.contains("'-'"))
    );
}

#[test]
fn up_sheets_purchasable_factor_by_land_use() {
    // § 9.2.5: commercial 0.50, hotels 0.40, office 0.45, mixed use 0.45, industrial 0.40;
    // § 9.2.1(ii): 12 m for every use but plotted residential and built-up group housing.
    let site = at(40.0, 40.0, Some(12.0), BU, Some(10.0));
    for (s, p) in [
        ("commercial-shopping-mall", 0.5),
        ("commercial-hotel-over-20-rooms", 0.4),
        ("commercial-office", 0.45),
        ("mixed-use", 0.45),
        ("industrial-general", 0.4),
    ] {
        assert_eq!(n(s, &site, "far.purchasable.factor"), p, "{s}");
        assert_eq!(n(s, &site, "far.purchasable.min_road"), 12.0, "{s}");
    }
    // Community uses: the table does not say which land use applies, so no factor.
    let r = core_rules::resolve(
        &up("community-education-primary"),
        &site,
        "far.purchasable.factor",
    );
    assert!(r.value.is_none());
}

#[test]
fn up_sheets_room_minimums_on_residential_sheets() {
    // § 3.3.1: first room 9.5 m² / 2.4 m (habitable_main); second room 7.5 / 2.1
    // (habitable_other); kitchen without dining 5.00 / 1.80 (kitchen); with dining 7.50 / 2.10
    // (kitchen_dining); bathroom 1.5 / 1.0; water closet 1.1 / 0.9; combined 2.8 / 1.2.
    for s in [
        "residential-plotted-single-unit",
        "residential-group-housing",
    ] {
        let sheet = up(s);
        for (id, area, width) in [
            ("habitable_main", 9.5, 2.4),
            ("habitable_other", 7.5, 2.1),
            ("kitchen", 5.0, 1.8),
            ("kitchen_dining", 7.5, 2.1),
            ("bathroom", 1.5, 1.0),
            ("wc", 1.1, 0.9),
            ("bath_wc", 2.8, 1.2),
        ] {
            let m = core_rules::room_minimum(&sheet, id);
            assert_eq!((m.area, m.width), (Some(area), Some(width)), "{s} {id}");
            // The kitchen's two areas are settled since the third reading: 4.5 m² is the line
            // for a kitchen without a separate store (was: open; D-211).
            assert!(!m.trace.unverified, "{s} {id}");
        }
    }
    // Not on a commercial sheet: no rule found.
    let m = core_rules::room_minimum(&up("commercial-office"), "habitable_main");
    assert!(m.reason.is_some());
}

#[test]
fn up_sheets_overlapping_values_are_not_expressed() {
    // § 3.3.4.12 gives multi-level parking a FAR of 3.0 while § 3.2.2.7 gives a table by road:
    // the sheet holds neither as the maximum and says so.
    let sheet = up("transport-multi-level-parking");
    assert!(sheet.values.iter().all(|v| v.key != "far.max"));
    assert!(
        sheet
            .header
            .not_expressed
            .iter()
            .any(|x| x.text.starts_with("Maximum floor area ratio"))
    );
    // Sub-types told apart only in words (row housing, semi-detached, detached): the least
    // plot is the smallest kind's, and a note names the others (B0.22 R7, D-173).
    let single = up("residential-plotted-single-unit");
    let site = at(5.0, 8.0, Some(9.0), NBU, None);
    assert_eq!(
        core_rules::resolve(&single, &site, "plot.min_area").value,
        Some(Amount::Number(35.0))
    );
    let notes = &single.header.instrument_notes;
    assert!(notes.iter().any(|x| x.text.contains("semi-detached")));
}

#[test]
fn up_sheets_every_side_is_set() {
    // A rear or side edge on a plotted sheet resolves without a road width.
    let mut site = rect(20.0, 25.0, Some(9.0)); // 500 m²: § 3.2.4.1 4.5 / 4.5 / 1.5 / 0
    site.edges[3].side_two = true;
    let sheet = up("residential-plotted-multi-unit");
    let e = core_rules::envelope(&sheet, &site).unwrap();
    // Envelope: x from 0 (side 2, 0 m) to 18.5 (side 1, 1.5 m), y from 4.5 to 20.5: 296 m².
    close("envelope at 500", 296.0, e.area, 1e-6);
    assert_eq!(site.edges[0].role, Role::Front);
}

fn is_sha(s: &str) -> bool {
    s.len() == 64
        && s.bytes()
            .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}

fn is_date(s: &str) -> bool {
    let b = s.as_bytes();
    s.len() == 10
        && b[4] == b'-'
        && b[7] == b'-'
        && s.bytes().filter(u8::is_ascii_digit).count() == 8
}

#[test]
fn up_sheets_review_commercial_units_24_to_45_built_up_hold_the_careful_figure() {
    // Review finding 1: § 3.2.2.3 rows 4(a) and 4(c) print a maximum FAR of 5.00 for a built-up
    // road from 24 to below 45 m; § 5.2.5 prints 5.25 for the same units. The lower is applied, unverified, and both are
    // named with their pages (the decision after the review of B0.26; before, neither was).
    for s in [
        "commercial-retail-shop",
        "commercial-convenience-shopping",
        "commercial-complex",
    ] {
        let site = at(20.0, 20.0, Some(24.0), BU, Some(10.0));
        assert_eq!(n(s, &site, "far.max"), 5.0, "{s}");
        let sheet = up(s);
        let max = sheet.values.iter().find(|v| v.key == "far.max").unwrap();
        assert_eq!(max.status, core_rules::Status::Unverified, "{s}");
        let note = max.note.as_deref().unwrap();
        for said in ["5.00 (PDF page 53)", "5.25 (PDF page 93)"] {
            assert!(note.contains(said), "{s}: {said}");
        }
        // The other bands stay: built-up from 12 to below 24 m is 3.00 in both chapters.
        assert_eq!(
            n(s, &at(20.0, 20.0, Some(12.0), BU, Some(10.0)), "far.max"),
            3.0,
            "{s}"
        );
    }
}

#[test]
fn up_sheets_review_parking_far_withheld_whole() {
    // Review finding 3: § 3.3.4.12's "FAR of 3.0" bears on the base as much as the maximum.
    let sheet = up("transport-multi-level-parking");
    assert!(sheet.values.iter().all(|v| v.key != "far.base"));
    assert!(
        sheet
            .header
            .not_expressed
            .iter()
            .any(|x| x.text.starts_with("Floor area ratio:"))
    );
}

#[test]
fn up_sheets_review_every_row_is_reached_at_its_lower_bound() {
    // Review finding 8 (V40, every sheet): each row of every table is the row in force at its
    // own lower bounds (or inside an open band). The values were each checked against the
    // printed row by `just rule-sources` and the fresh review; this checks that every row is
    // reachable and none is shadowed by another.
    let pick = |r: Option<core_rules::Range>, open: f64| -> Option<f64> {
        r.map(|r| match (r.0, r.1) {
            (Some(a), _) if a > 0.0 => a,
            (_, Some(b)) => b / 2.0,
            _ => open,
        })
    };
    let (mut rows, mut larger) = (0, 0);
    for (name, text) in up_files() {
        let sheet = core_rules::load(&text).unwrap();
        for v in &sheet.values {
            let Some(table) = &v.rows else { continue };
            for (i, r) in table.iter().enumerate() {
                let area = pick(r.plot_area, 400.0).unwrap_or(400.0);
                let mut site = at(
                    10.0,
                    area / 10.0,
                    pick(r.road_width, 9.0).or(Some(9.0)),
                    r.area_class.or(BU),
                    pick(r.height, 10.0).or(Some(10.0)),
                );
                site.area_class = r.area_class.or(BU);
                let got = core_rules::resolve(&sheet, &site, &v.key);
                let row = got.trace.used.first().and_then(|u| u.row);
                if v.method == Some(core_rules::Method::Largest) && row != Some(i) {
                    // Another row that holds here asks for as much or more (B0.22 R5).
                    let (Some(Amount::Number(x)), Amount::Number(own)) = (&got.value, &r.value)
                    else {
                        panic!("{name} {} row {}: {:?}", v.key, i + 1, got.reason);
                    };
                    assert!(x >= own, "{name} {} row {}", v.key, i + 1);
                    larger += 1;
                    continue;
                }
                assert_eq!(
                    row,
                    Some(i),
                    "{name} {} row {}: {:?}",
                    v.key,
                    i + 1,
                    got.reason
                );
                rows += 1;
            }
        }
    }
    assert!(rows > 2000, "{rows} rows, {larger} under a larger one");
}

#[test]
fn b020_v1_offices_have_a_far_from_12_m_roads() {
    // Clarification I/1368225/2026 of 18 June 2026, item 5: rows 15(a) and 15(b) of § 3.2.2.3
    // print "≥18 to <24 m" by mistake; read "≥12 to <24 m". Figures as printed: built-up base
    // 2.0, most 4.0; non-built-up base 2.5, most 5.0.
    let s = "commercial-office";
    let site = |road, class| at(20.0, 25.0, Some(road), class, Some(12.0));
    for road in [12.0, 18.0, 23.9] {
        assert_eq!(n(s, &site(road, BU), "far.base"), 2.0, "{road}");
        assert_eq!(n(s, &site(road, BU), "far.max"), 4.0, "{road}");
        assert_eq!(n(s, &site(road, NBU), "far.base"), 2.5, "{road}");
        assert_eq!(n(s, &site(road, NBU), "far.max"), 5.0, "{road}");
    }
    assert!(value(s, &site(11.9, BU), "far.base").is_none());
    // The figure is the bye-laws' own; the result also names the order that put its road band
    // right, and only on the rows it changed.
    let sheet = up(s);
    let used = |road| {
        core_rules::resolve(&sheet, &site(road, BU), "far.base")
            .trace
            .used[0]
            .clone()
    };
    assert_eq!(order_of(&sheet, &used(12.0).source), "GO 1323/2025");
    let by = used(12.0)
        .amended_by
        .expect("the order that amended the row");
    assert_eq!(order_of(&sheet, &by), "I/1368225/2026");
    assert_eq!(used(30.0).amended_by, None);
}

#[test]
fn b020_v1_marriage_halls_from_750_square_metres() {
    // Amendment I/1150135/2025 of 21 November 2025, item 10: § 3.2.4.7, 750 to 1,000 m²:
    // front 6, rear 3, side-1 3, side-2 0. The band from 1,000 m² stays 12 / 4.5 / 4.5 / 3.
    let s = "community-marriage-hall";
    let site = |area: f64| at(20.0, area / 20.0, Some(12.0), BU, Some(12.0));
    let four = |area| {
        ["front", "rear", "side_1", "side_2"].map(|k| n(s, &site(area), &format!("setback.{k}")))
    };
    assert_eq!(four(750.0), [6.0, 3.0, 3.0, 0.0]);
    assert_eq!(four(800.0), [6.0, 3.0, 3.0, 0.0]);
    assert_eq!(four(1000.0), [12.0, 4.5, 4.5, 3.0]);
    assert!(value(s, &site(700.0), "setback.front").is_none());
    let sheet = up(s);
    let r = core_rules::resolve(&sheet, &site(800.0), "setback.front");
    assert_eq!(order_of(&sheet, &r.trace.used[0].source), "I/1150135/2025");
}

#[test]
fn b020_v1_other_commercial_takes_the_commercial_setbacks() {
    // Amendment I/1150135/2025, note 3 to § 3.2.4.7: other commercial buildings not specified
    // elsewhere take § 3.2.4.3: 300 to below 1,000 m² 4.5 / 3 / 1.5 / 1.5; from 1,000 m² to
    // below 3,000 m² 6 / 3 / 3 / 3.
    for s in [
        "commercial-office",
        "commercial-other",
        "commercial-service-apartment",
        "commercial-cold-storage",
        "commercial-warehousing",
        "commercial-wholesale-market",
        "commercial-fruit-vegetable-market",
    ] {
        let site = |d| at(20.0, d, Some(12.0), BU, Some(12.0));
        let four = |d| {
            ["front", "rear", "side_1", "side_2"].map(|k| n(s, &site(d), &format!("setback.{k}")))
        };
        assert_eq!(four(25.0), [4.5, 3.0, 1.5, 1.5], "{s}");
        assert_eq!(four(50.0), [6.0, 3.0, 3.0, 3.0], "{s}");
        // From 15 m the height table alone, as before.
        let tall = at(20.0, 25.0, Some(12.0), BU, Some(18.0));
        assert_eq!(n(s, &tall, "setback.front"), 6.0, "{s}");
    }
}

#[test]
fn b020_v3_other_community_uses_have_no_low_setback_and_the_sheet_says_why() {
    // Note 2 to § 3.2.4.7 sends the other community facilities (§ 3.2.1 group D) to table
    // 3.2.4.4, which has no row for them: no value, and both clauses named.
    for s in [
        "community-religious",
        "community-guest-house-hostel",
        "community-utilities",
        "community-other",
    ] {
        let site = at(20.0, 25.0, Some(12.0), BU, Some(12.0));
        assert!(value(s, &site, "setback.front").is_none(), "{s}");
        assert!(
            up(s).header.not_expressed.iter().any(|x| {
                x.clause.contains("3.2.4.4")
                    && x.clause.contains("3.2.4.7")
                    && x.text.contains("Note 2")
            }),
            "{s}"
        );
    }
}

#[test]
fn b020_v1_every_sheet_is_version_5_and_names_its_orders() {
    for (name, text) in up_files() {
        let h = core_rules::load(&text).unwrap().header;
        // 6 since the third reading (was 5; D-211).
        assert_eq!(h.version, "6", "{name}");
        assert!(
            !h.corrects.is_empty(),
            "{name}: what older versions had wrong"
        );
        let orders: Vec<_> = h
            .sources
            .iter()
            .filter_map(|s| s.order.as_deref())
            .collect();
        for want in [
            "GO 1323/2025",
            "I/1150135/2025",
            "I/1327629/2026",
            "I/1368225/2026",
            "I/1150142/2025",
        ] {
            assert!(orders.contains(&want), "{name}: {want}");
        }
    }
    // Item 14 of the amendment deleted Note-2 of § 6.1.4: the old doubt is gone.
    let h = up("community-health-non-bedded").header;
    assert!(
        !h.not_expressed
            .iter()
            .any(|x| x.clause.contains("6.1.4 Note-2"))
    );
}

/// The order of a source of a sheet.
fn order_of(sheet: &core_rules::Sheet, source: &str) -> String {
    let s = sheet.header.sources.iter().find(|s| s.id == source);
    s.and_then(|s| s.order.clone()).unwrap_or_default()
}
