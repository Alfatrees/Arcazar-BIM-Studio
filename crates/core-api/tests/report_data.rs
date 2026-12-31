//! B0.8 module C, `core.api`: the report-data and drawing queries. V27 (answer contract on
//! P1), V18 (planted fault in section 4) and the core half of V4 (unverified flags), and the
//! `drawing` query that the report draws from (V5, V6, V17 through the entry point).
//!
//! P1 is plot F2 (30 m × 40 m, front on the south, road 12 m), sheet TEST-A (front 6 m,
//! rear and sides 3 m, FAR 1.5, coverage 40%, height 15 m) and block A1 of B0.6 (a box
//! 10 m × 20 m centred at (15, 20), 4 floors of 3 m). Every expected value is worked by
//! hand from those, the specification's § 8:
//!   plot 30 × 40 = 1200 m², perimeter 2 × (30 + 40) = 140 m, sides 30, 40, 30, 40 m;
//!   envelope (30 − 3 − 3) × (40 − 6 − 3) = 24 × 31 = 744 m²;
//!   permissible built-up 1.5 × 1200 = 1800 m²; coverage 0.4 × 1200 = 480 m², 40.0%;
//!   height limit 15 m; achieved footprint 10 × 20 = 200 m², coverage 200 ÷ 1200 = 16.7%,
//!   built-up 200 × 4 = 800 m², FAR 800 ÷ 1200 = 0.67, height 4 × 3 = 12 m.

use core_api::Project;
use serde_json::{Value, json};

const TOLERANCE: f64 = 1e-9;
const AUTHOR: &str = "0193d000000070008000000000000003";

fn root() -> std::path::PathBuf {
    std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn sheet(id: &str) -> Value {
    let p = root().join(format!("tests/rules/sheets/{id}.json"));
    serde_json::from_str(&std::fs::read_to_string(&p).unwrap()).unwrap()
}

fn project(sheet: Option<Value>, plot: bool) -> Project {
    let mut p = Project::open(
        &json!({"project": "0193d000000070008000000000000001",
                "option": "0193d000000070008000000000000002"})
        .to_string(),
    )
    .unwrap();
    let mut setup = Vec::new();
    if plot {
        setup.push(json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
                      {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}}));
    }
    if let Some(s) = sheet {
        setup.push(json!({"name": "rules.attach", "version": 1,
                          "args": {"sheet": s, "authority": null}}));
    }
    setup.push(json!({"name": "block.add", "version": 2, "args": {
        "id": "0193d0000000700080000000000000a1", "parent": "site", "name": "A1",
        "footprint": {"box": {"centre": [15.0, 20.0], "width": 10.0, "depth": 20.0, "rotation": 0.0}},
        "floors": 4, "floor_height": 3.0, "base_level": 0.0}}));
    for (i, c) in setup.into_iter().enumerate() {
        let a: Value = serde_json::from_str(&p.apply(
            &json!({"command": c, "author": {"person": AUTHOR}, "time": i + 1}).to_string(),
        ))
        .unwrap();
        assert!(a.get("ok").is_some(), "{a}");
    }
    p
}

fn query(p: &Project, name: &str, args: Value) -> Value {
    serde_json::from_str(&p.query(&json!({"name": name, "args": args}).to_string())).unwrap()
}

fn report(p: &Project) -> Value {
    let a = query(
        p,
        "report_data",
        json!({"option": "0193d000000070008000000000000002"}),
    );
    a.get("ok").cloned().unwrap_or_else(|| panic!("{a}"))
}

fn section(r: &Value, n: u64) -> &Value {
    r["sections"]
        .as_array()
        .unwrap()
        .iter()
        .find(|s| s["number"] == n)
        .unwrap_or_else(|| panic!("no section {n}"))
}

fn figure<'a>(r: &'a Value, id: &str) -> &'a Value {
    r["sections"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|s| s["figures"].as_array().unwrap())
        .find(|f| f["id"] == id)
        .unwrap_or_else(|| panic!("no figure {id}"))
}

fn value(r: &Value, id: &str, expected: f64) {
    let got = figure(r, id)["value"].as_f64().unwrap();
    assert!(
        (got - expected).abs() <= TOLERANCE * expected.abs().max(1.0),
        "{id}: expected {expected}, actual {got}, tolerance {TOLERANCE}"
    );
}

#[test]
fn v27_every_figure_has_every_field_and_equals_p1() {
    let p = project(Some(sheet("TEST-A")), true);
    let r = report(&p);
    assert_eq!(r["format"], 1);
    assert_eq!(r["option"], "0193d000000070008000000000000002");
    assert_eq!(r["sequence"], 3, "three commands applied");
    assert_eq!(r["state_hash"], json!(p.state_hash()));
    let numbers: Vec<u64> = r["sections"]
        .as_array()
        .unwrap()
        .iter()
        .map(|s| s["number"].as_u64().unwrap())
        .collect();
    // D-161 item 4: section 7, Rooms, is added (was 1 to 6).
    // D-183 item 23: section 8, Programme, is added (was 1 to 7).
    assert_eq!(numbers, [1, 2, 3, 4, 5, 6, 7, 8]);
    for s in r["sections"].as_array().unwrap() {
        assert!(
            s["error"].is_null(),
            "section {}: {}",
            s["number"],
            s["error"]
        );
        assert!(s["name"].as_str().is_some_and(|n| !n.is_empty()));
        for f in s["figures"].as_array().unwrap() {
            for key in [
                "id",
                "value",
                "quantity",
                "text",
                "unverified",
                "trace",
                "core_version",
            ] {
                assert!(f.get(key).is_some(), "{} lacks {key}", f["id"]);
            }
            assert_eq!(f["core_version"], env!("CARGO_PKG_VERSION"));
            assert!(f["text"].as_str().is_some_and(|t| !t.is_empty()));
        }
    }
    // Figures that come from the sheet name it and its version; the plot's own do not.
    assert_eq!(
        figure(&r, "limit.built_up")["sheet"],
        json!({"id": "TEST-A", "version": "1"})
    );
    assert!(figure(&r, "plot.area")["sheet"].is_null());
    // Section 2, the plot.
    value(&r, "plot.area", 1200.0);
    value(&r, "plot.perimeter", 140.0);
    for (n, len) in [(1, 30.0), (2, 40.0), (3, 30.0), (4, 40.0)] {
        value(&r, &format!("plot.edge.{n}.length"), len);
    }
    assert_eq!(figure(&r, "plot.area")["text"], "1,200.00 m²");
    // Section 3, the setbacks applied, front first as the sides go round.
    for (n, d) in [(1, 6.0), (2, 3.0), (3, 3.0), (4, 3.0)] {
        value(&r, &format!("rules.setback.{n}"), d);
    }
    assert_eq!(figure(&r, "rules.setback.1")["text"], "6.00 m");
    // Section 4, permissible.
    value(&r, "envelope.area", 744.0);
    value(&r, "limit.built_up", 1800.0);
    value(&r, "limit.coverage", 480.0);
    value(&r, "limit.coverage_percent", 0.4);
    value(&r, "limit.height", 15.0);
    assert_eq!(figure(&r, "limit.coverage_percent")["text"], "40.0%");
    // Section 5, achieved.
    value(&r, "achieved.footprint", 200.0);
    value(&r, "achieved.coverage_percent", 200.0 / 1200.0);
    value(&r, "achieved.built_up", 800.0);
    value(&r, "achieved.far", 800.0 / 1200.0);
    value(&r, "achieved.height", 12.0);
    assert_eq!(figure(&r, "achieved.coverage_percent")["text"], "16.7%");
    assert_eq!(figure(&r, "achieved.far")["text"], "0.67");
    assert_eq!(figure(&r, "achieved.far")["quantity"], "ratio");
    // Section 6, the blocks.
    let a1 = "0193d0000000700080000000000000a1";
    value(&r, &format!("block.{a1}.footprint"), 200.0);
    value(&r, &format!("block.{a1}.height"), 12.0);
    value(&r, &format!("block.{a1}.built_up"), 800.0);
    let items = section(&r, 6)["items"].as_array().unwrap();
    assert!(
        items
            .iter()
            .any(|i| i["id"] == format!("block.{a1}.floors") && i["text"] == "4")
    );
    assert!(
        items
            .iter()
            .any(|i| i["id"] == format!("block.{a1}.name") && i["text"] == "A1")
    );
    // TEST-A is verified throughout: no figure is marked.
    for s in r["sections"].as_array().unwrap() {
        for f in s["figures"].as_array().unwrap() {
            assert_eq!(f["unverified"], false, "{}", f["id"]);
        }
    }
}

#[test]
fn v4_core_half_only_figures_that_use_an_unverified_value_are_marked() {
    // TEST-C is TEST-A with the coverage value unverified.
    let r = report(&project(Some(sheet("TEST-C")), true));
    for id in ["limit.coverage", "limit.coverage_percent"] {
        assert_eq!(figure(&r, id)["unverified"], true, "{id}");
    }
    for id in [
        "plot.area",
        "limit.built_up",
        "limit.height",
        "envelope.area",
        "achieved.far",
    ] {
        assert_eq!(figure(&r, id)["unverified"], false, "{id}");
    }
}

#[test]
fn v18_a_section_that_cannot_be_prepared_carries_its_code_and_the_others_are_whole() {
    // The base ratio stands on the area class, a fact nobody has entered. (A sheet with no base
    // ratio at all is a gap the report names, B0.22 R8.)
    let mut s = sheet("TEST-A");
    let values = s["values"].as_array_mut().unwrap();
    let base = values.iter_mut().find(|v| v["key"] == "far.base").unwrap();
    base.as_object_mut().unwrap().remove("value");
    base["rows"] = json!([{"area_class": "built_up", "value": 1.5}]);
    let r = report(&project(Some(s), true));
    let four = section(&r, 4);
    assert_eq!(four["error"]["code"], "core.api.report_section", "{four}");
    let message = four["error"]["message"].as_str().unwrap();
    assert!(
        message.starts_with("Section 4 could not be prepared: "),
        "{message}"
    );
    for n in [1, 2, 3, 6] {
        let s = section(&r, n);
        assert!(s["error"].is_null(), "section {n}: {}", s["error"]);
        assert!(
            !s["figures"].as_array().unwrap().is_empty() || n == 1,
            "section {n}"
        );
    }
    // Without a plot sections 2 to 5 fail, and 1 and 6 are still given.
    let r = report(&project(Some(sheet("TEST-A")), false));
    for n in 2..=5 {
        assert_eq!(
            section(&r, n)["error"]["code"],
            "core.api.report_section",
            "section {n}"
        );
    }
    for n in [1, 6] {
        assert!(section(&r, n)["error"].is_null(), "section {n}");
    }
    // Without a sheet sections 3 and 4 fail; the plot and the blocks are whole.
    let r = report(&project(None, true));
    for n in [3, 4] {
        assert_eq!(
            section(&r, n)["error"]["code"],
            "core.api.report_section",
            "section {n}"
        );
    }
    for n in [1, 2, 6] {
        assert!(section(&r, n)["error"].is_null(), "section {n}");
    }
}

#[test]
fn b022_v8_a_value_with_no_rule_is_a_gap_and_never_an_envelope_from_the_rest() {
    let mut s = sheet("TEST-A");
    let values = s["values"].as_array_mut().unwrap();
    values.retain(|v| v["key"] != "setback.rear" && v["key"] != "far.base");
    let r = report(&project(Some(s), true));
    let said = |n: u64, id: &str| {
        let items = section(&r, n)["items"].as_array().unwrap().clone();
        let found = items.iter().find(|i| i["id"] == id);
        found.map(|i| i["text"].as_str().unwrap().to_string())
    };
    for n in 1..=6 {
        assert!(section(&r, n)["error"].is_null(), "section {n}");
    }
    // Side 3 is the rear. The front, 6 m, and the sides, 3 m, are still given.
    let gap = Some("No rule in this bye-law for this site".to_string());
    assert_eq!(said(3, "rules.setback.3"), gap);
    value(&r, "rules.setback.1", 6.0);
    value(&r, "rules.setback.2", 3.0);
    let none = said(4, "envelope.area").unwrap();
    assert_eq!(
        none,
        "Not worked out: a setback has no rule in this bye-law"
    );
    assert_eq!(said(4, "limit.built_up"), gap);
    value(&r, "limit.height", 15.0);
}

#[test]
fn report_data_refuses_another_option_and_unknown_arguments() {
    let p = project(Some(sheet("TEST-A")), true);
    let a = query(
        &p,
        "report_data",
        json!({"option": "0193d0000000700080000000000000ff"}),
    );
    assert_eq!(a["error"]["module"], "core.api.bad_request", "{a}");
    let a = query(&p, "report_data", json!({"option": "x", "extra": 1}));
    assert_eq!(a["error"]["module"], "core.api.bad_request", "{a}");
}

#[test]
fn the_drawing_query_gives_the_plan_and_the_axonometric_view_of_the_project() {
    let p = project(Some(sheet("TEST-A")), true);
    // V5 through the entry point: F2 in 170 × 120 mm is drawn at 1:500 (see `drawing` tests).
    let plan = query(
        &p,
        "drawing",
        json!({"view": "plan", "frame_mm": [170.0, 120.0]}),
    );
    let plan = plan.get("ok").unwrap_or_else(|| panic!("{plan}"));
    assert_eq!(plan["scale"], 500);
    let layers = |d: &Value, l: &str| {
        d["lines"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|x| x["layer"] == l)
            .count()
    };
    assert_eq!(layers(plan, "plot"), 4);
    assert_eq!(layers(plan, "envelope"), 4, "the envelope of TEST-A");
    assert_eq!(layers(plan, "block"), 4, "A1");
    let axo = query(
        &p,
        "drawing",
        json!({"view": "axonometric", "frame_mm": [170.0, 120.0]}),
    );
    let axo = axo.get("ok").unwrap_or_else(|| panic!("{axo}"));
    assert_eq!(
        axo["faces"].as_array().unwrap().len(),
        3,
        "A1's top, south and west faces"
    );
    // V17 through the entry point: no plot names the drawing module's code.
    let none = project(Some(sheet("TEST-A")), false);
    let a = query(
        &none,
        "drawing",
        json!({"view": "plan", "frame_mm": [170.0, 120.0]}),
    );
    assert_eq!(a["error"]["module"], "core.drawings.no_plot", "{a}");
    let a = query(
        &p,
        "drawing",
        json!({"view": "section", "frame_mm": [170.0, 120.0]}),
    );
    assert_eq!(a["error"]["module"], "core.api.bad_request", "{a}");
}

#[test]
fn review_each_setback_is_marked_by_its_own_value_only() {
    // Review of module C, finding 2: TEST-A with only the front setback unverified. Only the
    // front side's figure (side 1) is marked, and its trace is that one value.
    let mut s = sheet("TEST-A");
    for v in s["values"].as_array_mut().unwrap() {
        if v["key"] == "setback.front" {
            v["status"] = json!("unverified");
        }
    }
    let r = report(&project(Some(s), true));
    let front = figure(&r, "rules.setback.1");
    assert_eq!(front["unverified"], true);
    let keys: Vec<&str> = front["trace"]
        .as_array()
        .unwrap()
        .iter()
        .map(|u| u["key"].as_str().unwrap())
        .collect();
    assert_eq!(keys, ["setback.front"]);
    for n in 2..=4 {
        assert_eq!(
            figure(&r, &format!("rules.setback.{n}"))["unverified"],
            false,
            "side {n}"
        );
    }
    // The envelope rests on all four, so it is marked.
    assert_eq!(figure(&r, "envelope.area")["unverified"], true);
}

#[test]
fn review_every_figure_names_its_unit_as_the_card_says() {
    // Finding 7: the card's figure has a unit: metres, square metres, a ratio, a fraction
    // shown as a percentage, or rupees.
    let r = report(&project(Some(sheet("TEST-A")), true));
    for (id, unit) in [
        ("plot.area", "m2"),
        ("plot.perimeter", "m"),
        ("achieved.far", "ratio"),
        ("limit.coverage_percent", "fraction"),
        ("limit.height", "m"),
    ] {
        assert_eq!(figure(&r, id)["unit"], unit, "{id}");
    }
}

#[test]
fn review_a_frame_that_is_not_a_size_is_refused() {
    // Finding 5: a frame of no size, or a negative one, is a bad request (JSON carries no
    // infinity).
    let p = project(Some(sheet("TEST-A")), true);
    for frame in [
        json!([0.0, 120.0]),
        json!([-170.0, 120.0]),
        json!([170.0, 0.0]),
    ] {
        let a = query(&p, "drawing", json!({"view": "plan", "frame_mm": frame}));
        assert!(a["error"].is_object(), "{frame}: {a}");
    }
    let a = query(
        &p,
        "drawing",
        json!({"view": "plan", "frame_mm": [0.0, 120.0]}),
    );
    assert_eq!(a["error"]["module"], "core.api.bad_request", "{a}");
}

#[test]
fn section_3_lists_each_source_of_the_sheet_with_its_address() {
    // The spreadsheet shows sources as links (the card): TEST-A names one source, "T",
    // titled "Synthetic test source, stands for no authority" at https://example.invalid/test.
    let r = report(&project(Some(sheet("TEST-A")), true));
    let items = section(&r, 3)["items"].as_array().unwrap();
    let title = items
        .iter()
        .find(|i| i["id"] == "rules.source.T.title")
        .expect("the title");
    assert_eq!(
        title["text"],
        "Synthetic test source, stands for no authority"
    );
    let url = items
        .iter()
        .find(|i| i["id"] == "rules.source.T.url")
        .expect("the address");
    assert_eq!(url["text"], "https://example.invalid/test");
}

#[test]
fn b026_section_3_counts_the_values_only_claude_reviewed() {
    // Seven values of a plotted house are verified by Claude's readings, the last of them on
    // 31 December 2026 (was: two, on the 25th; D-211), so they carry no mark: the report counts
    // them among the values no person reviewed. One a person confirms leaves the count, for that would be false of it; a sheet
    // without such a value says nothing (review of B0.26, finding 3).
    let said = |r: &Value| {
        let items = section(r, 3)["items"].as_array().unwrap();
        let mut found = items
            .iter()
            .filter(|i| i["id"] == "rules.source.second_reading");
        found
            .next()
            .map(|i| i["text"].as_str().unwrap().to_string())
    };
    let path = root().join("packs/rule-sheets/up/da-residential-plotted-single-unit.json");
    let mut up: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    up["header"]["authority"] = json!("Lucknow Development Authority");
    let mut p = project(Some(up), true);
    let of = |n: usize, r: &Value| {
        let text = said(r).unwrap();
        assert!(text.starts_with(&format!("{n} of the ")), "{text}");
        assert!(
            text.ends_with(" values used, second review of 31 Dec 2026"),
            "{text}"
        );
    };
    of(7, &report(&p));
    let keys = [
        "coverage.max",
        "height.max",
        "far.max",
        "setback.front",
        "setback.rear",
        "setback.side_1",
        "plot.max_area",
    ];
    for (n, key) in keys.into_iter().enumerate() {
        let c = json!({"name": "rules.confirm", "version": 1,
            "args": {"key": key, "name": "A. Architect", "date": "2026-12-26"}});
        let c = json!({"command": c, "author": {"person": AUTHOR}, "time": 20 + n});
        let a: Value = serde_json::from_str(&p.apply(&c.to_string())).unwrap();
        assert!(a.get("ok").is_some(), "{a}");
        let left = keys.len() - 1 - n;
        if left > 0 && ["coverage.max", "height.max"].contains(&key) {
            of(left, &report(&p));
        }
    }
    assert_eq!(said(&report(&p)), None);
    assert_eq!(said(&report(&project(Some(sheet("TEST-A")), true))), None);
}

#[test]
fn review_d1_every_figure_has_its_own_identity_and_each_band_is_named() {
    // Review of module D1, finding 1: the UP plotted single-unit sheet works the base floor
    // area band by band, so its five `far.base` rows are all used. Each gets its own figure,
    // `rules.value.far.base.band.<row + 1>`, with that row's value as the sheet gives it.
    let path = root().join("packs/rule-sheets/up/da-residential-plotted-single-unit.json");
    let up: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let mut p = Project::open(
        &json!({"project": "0193d000000070008000000000000001",
                "option": "0193d000000070008000000000000002"})
        .to_string(),
    )
    .unwrap();
    for (i, c) in [
        json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
                      {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}}),
        json!({"name": "rules.attach", "version": 1,
               "args": {"sheet": up, "authority": "Test authority"}}),
    ]
    .into_iter()
    .enumerate()
    {
        let a: Value = serde_json::from_str(
            &p.apply(&json!({"command": c, "author": {"person": AUTHOR}, "time": i + 1}).to_string()),
        )
        .unwrap();
        assert!(a.get("ok").is_some(), "{a}");
    }
    let r = report(&p);
    let mut ids = std::collections::BTreeSet::new();
    for s in r["sections"].as_array().unwrap() {
        for f in s["figures"].as_array().unwrap() {
            assert!(
                ids.insert(f["id"].as_str().unwrap().to_string()),
                "{} twice",
                f["id"]
            );
        }
    }
    let rows = up["values"]
        .as_array()
        .unwrap()
        .iter()
        .find(|v| v["key"] == "far.base")
        .and_then(|v| v["rows"].as_array())
        .expect("far.base by rows");
    for (i, row) in rows.iter().enumerate() {
        let want = row["value"].as_f64().unwrap();
        value(&r, &format!("rules.value.far.base.band.{}", i + 1), want);
    }
    // B0.20 R8: each band is named by the part of the plot it is for, typed from the table of
    // § 3.2.2.1, with its clause; the plot is 1,200 m².
    let of = |id: &str, field: &str| figure(&r, id)[field].as_str().unwrap_or("").to_string();
    let parts: Vec<String> = (1..=rows.len())
        .map(|i| of(&format!("rules.value.far.base.band.{i}"), "applies_to"))
        .collect();
    assert_eq!(parts, BANDS);
    assert!(of("rules.value.far.base.band.1", "clause").ends_with("(S1)"));
    assert!(of("rules.setback.1", "clause").starts_with("3.2.4.1"));
    assert!(of("rules.setback.1", "applies_to").starts_with("plot "));
    // A figure worked out from several values gives its clauses, and no condition.
    assert_eq!(of("limit.built_up", "clause"), "3.2.2.1 (S1)");
    assert_eq!(of("limit.coverage", "clause"), "3.2.2.1; 3.2.4.1 (S1)");
    assert_eq!(of("limit.built_up", "applies_to"), "");
    assert_eq!(of("plot.area", "clause"), "");
    // Only the sources the values rest on are listed.
    let items = r["sections"][2]["items"].as_array().unwrap();
    let titles: Vec<&str> = items
        .iter()
        .filter(|i| i["id"].as_str().unwrap().ends_with(".title"))
        .map(|i| i["text"].as_str().unwrap())
        .collect();
    assert_eq!(titles.len(), 1, "{titles:?}");
    assert!(titles[0].ends_with(", GO 1323/2025"), "{titles:?}");
}

/// The bands of the base floor area ratio of a single house, § 3.2.2.1 of the bye-laws: the
/// table's first row is for plots from 35 m², and its slice is the first 150 m².
const BANDS: [&str; 5] = [
    "first 150 m² of the plot",
    "from 150 to 300 m² of the plot",
    "from 300 to 500 m² of the plot",
    "from 500 to 1,200 m² of the plot",
    "the plot above 1,200 m², no part of this plot",
];

fn apply(p: &mut Project, command: Value, time: u64) {
    let a: Value = serde_json::from_str(&p.apply(
        &json!({"command": command, "author": {"person": AUTHOR}, "time": time}).to_string(),
    ))
    .unwrap();
    assert!(a.get("ok").is_some(), "{a}");
}

fn level_named(p: &Project, block: &str, name: &str) -> String {
    query(p, "children", json!({"id": block}))["ok"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|k| k["kind"] == "level")
        .map(|k| k["id"].as_str().unwrap().to_string())
        .find(|id| {
            query(p, "object", json!({"id": id}))
                .to_string()
                .contains(&format!("\"{name}\""))
        })
        .unwrap()
}

/// The texts of a section's items whose identity ends with `field`, in order.
fn texts(r: &Value, n: u64, field: &str) -> Vec<String> {
    section(r, n)["items"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|i| i["id"].as_str().unwrap().ends_with(field))
        .map(|i| i["text"].as_str().unwrap().to_string())
        .collect()
}

#[test]
fn v14_the_rooms_are_listed_with_their_level_and_area() {
    // Found running V14 (D-161 item 2). On A1 (10 m x 20 m centred at (15, 20), so x 10 to 20,
    // y 10 to 30): a living room 5 x 4 = 20 m2 and two bedrooms 3 x 4 = 12 m2 on Ground, one
    // bedroom 3 x 3 = 9 m2 on Level 1. Listed lowest level first, then by name.
    let mut p = project(Some(sheet("TEST-A")), true);
    assert!(
        section(&report(&p), 7)["error"].is_null(),
        "no rooms is no fault"
    );
    assert_eq!(texts(&report(&p), 7, ".name").len(), 0);
    let a1 = "0193d0000000700080000000000000a1";
    let ground = level_named(&p, a1, "Ground");
    let first = level_named(&p, a1, "Level 1");
    for (i, (level, kind, name, x, y, w, d)) in [
        (&first, "bedroom", "Bedroom", 11.0, 11.0, 3.0, 3.0),
        (&ground, "living_room", "Living room", 11.0, 11.0, 5.0, 4.0),
        (&ground, "bedroom", "Bedroom", 11.0, 16.0, 3.0, 4.0),
        (&ground, "bedroom", "Bedroom", 15.0, 16.0, 3.0, 4.0),
    ]
    .into_iter()
    .enumerate()
    {
        apply(
            &mut p,
            json!({"name": "space.place", "version": 1, "args": {
                "id": format!("0193d00000007000800000000000010{i}"), "level": level,
                "type": kind, "name": name, "outline": [[x, y, 0.0], [x + w, y, 0.0],
                [x + w, y + d, 0.0], [x, y + d, 0.0]]}}),
            10 + i as u64,
        );
    }
    let r = report(&p);
    assert_eq!(
        texts(&r, 7, ".name"),
        ["Bedroom 1", "Bedroom 2", "Living room", "Bedroom 3"]
    );
    assert_eq!(
        texts(&r, 7, ".level"),
        ["A1, Ground", "A1, Ground", "A1, Ground", "A1, Level 1"]
    );
    let areas: Vec<f64> = section(&r, 7)["figures"]
        .as_array()
        .unwrap()
        .iter()
        .map(|f| f["value"].as_f64().unwrap())
        .collect();
    for (got, expected) in areas.iter().zip([12.0, 12.0, 20.0, 9.0]) {
        assert!((got - expected).abs() < TOLERANCE, "{areas:?}");
    }
    assert_eq!(areas.len(), 4);
    assert_eq!(section(&r, 7)["figures"][2]["text"], "20.00 m²");
}

#[test]
fn v14_elements_that_share_a_name_are_numbered() {
    // Found running V14 (D-161 item 3): two elements named "Box" read the same. With a third
    // named "Box 1" already, the numbers pass over it: 2 and 3.
    let mut p = project(Some(sheet("TEST-A")), true);
    for (i, name) in ["Box", "Box", "Box 1"].iter().enumerate() {
        apply(
            &mut p,
            json!({"name": "block.add", "version": 2, "args": {
                "id": format!("0193d0000000700080000000000000b{i}"), "parent": "site",
                "name": name, "footprint": {"box": {"centre": [6.0, 8.0], "width": 2.0,
                "depth": 2.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0,
                "base_level": 0.0}}),
            10 + i as u64,
        );
    }
    assert_eq!(
        texts(&report(&p), 6, ".name"),
        ["A1", "Box 2", "Box 3", "Box 1"]
    );
}

#[test]
fn v4_an_element_checked_against_an_unverified_setback_is_marked() {
    // Review of pull request 208, finding 1: the envelope comes from the setbacks, so with one
    // setback unverified every element's check against the envelope is unverified; with none,
    // no check is.
    for (status, marked) in [("unverified", true), ("verified", false)] {
        let mut s = sheet("TEST-A");
        for v in s["values"].as_array_mut().unwrap() {
            if v["key"] == "setback.front" {
                v["status"] = json!(status);
            }
        }
        let r = report(&project(Some(s), true));
        let checks: Vec<bool> = section(&r, 5)["items"]
            .as_array()
            .unwrap()
            .iter()
            .filter(|i| i["id"].as_str().unwrap().starts_with("check.block."))
            .map(|i| i["unverified"].as_bool().unwrap())
            .collect();
        assert_eq!(checks, [marked], "{status}");
    }
}

#[test]
fn review_208_names_go_by_their_numbers_and_a_blank_name_is_said() {
    // Finding 6: "Box 2" before "Box 10". Finding 8: a name of spaces prints as "Unnamed".
    let mut p = project(Some(sheet("TEST-A")), true);
    for (i, name) in ["Box 10", "Box 2", "Box", " "].iter().enumerate() {
        apply(
            &mut p,
            json!({"name": "block.add", "version": 2, "args": {
                "id": format!("0193d0000000700080000000000000b{i}"), "parent": "site",
                "name": name, "footprint": {"box": {"centre": [6.0, 8.0], "width": 2.0,
                "depth": 2.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0,
                "base_level": 0.0}}),
            10 + i as u64,
        );
    }
    assert_eq!(
        texts(&report(&p), 6, ".name"),
        ["A1", "Box", "Box 2", "Box 10", "Unnamed"]
    );
}

#[test]
fn b027_a_side_of_two_edges_is_printed_with_the_one_setback_it_has() {
    // A stored plot whose front bends by 3.8 degrees, marked on its first edge alone.
    let mut p = project(Some(sheet("TEST-A")), true);
    let c = json!({"name": "site.set_plot", "version": 1, "args": {
        "outline": [[0.0, 0.0, 0.0], [15.0, 0.0, 0.0], [30.0, 1.0, 0.0],
                    [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
        "edges": [{"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
                  {"role": "side", "road_width": null}, {"role": "rear", "road_width": null},
                  {"role": "side", "road_width": null}]}});
    let a: Value = serde_json::from_str(
        &p.apply(&json!({"command": c, "author": {"person": AUTHOR}, "time": 50}).to_string()),
    )
    .unwrap();
    assert!(a.get("ok").is_some(), "{a}");
    let r = report(&p);
    for (n, d) in [(1, 6.0), (2, 6.0), (3, 3.0)] {
        value(&r, &format!("rules.setback.{n}"), d);
    }
    // Its two edges are one side: the front, A; then B, C and D anticlockwise (R1).
    assert_eq!(
        r["plot_sides"],
        json!(["A, part 1", "A, part 2", "B", "C", "D"])
    );
}

#[test]
fn b027_the_report_names_the_sides_as_the_plan_does() {
    // P1 with its corners given from the north side on: the front, on the south, is A.
    let mut p = project(Some(sheet("TEST-A")), true);
    let c = json!({"name": "site.set_plot", "version": 1, "args": {
        "outline": [[30.0, 40.0, 0.0], [0.0, 40.0, 0.0], [0.0, 0.0, 0.0], [30.0, 0.0, 0.0]],
        "edges": [{"role": "rear", "road_width": null}, {"role": "side", "road_width": null},
                  {"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null}]}});
    let a: Value = serde_json::from_str(
        &p.apply(&json!({"command": c, "author": {"person": AUTHOR}, "time": 50}).to_string()),
    )
    .unwrap();
    assert!(a.get("ok").is_some(), "{a}");
    assert_eq!(report(&p)["plot_sides"], json!(["C", "D", "A", "B"]));
    assert_eq!(report(&project(None, false))["plot_sides"], json!([]));
}

/// `TEST-A` has the front 6 m; a person answers 4.5 m. The report prints 4.5 with the mark of an
/// answer, names its source, and calls it neither unverified nor verified (B0.27 R13).
#[test]
fn b027_a_figure_by_an_answer_says_so_with_its_source() {
    let mut p = project(Some(sheet("TEST-A")), true);
    let figures = json!([{"sheet": "TEST-A", "key": "setback.front", "value": 4.5}]);
    apply(
        &mut p,
        json!({"name": "rules.answer", "version": 1, "args": {"question": "front",
            "reading": "a", "answer": "4.5 m", "source": "Letter of 3 December, page 2",
            "name": "A. Architect", "date": "2026-12-26", "figures": figures}}),
        50,
    );
    let r = report(&p);
    let f = figure(&r, "rules.setback.1");
    assert_eq!(f["value"], 4.5);
    assert_eq!(f["by_answer"], true);
    assert_eq!(f["unverified"], false);
    assert_eq!(figure(&r, "rules.setback.3")["by_answer"], false);
    let items = section(&r, 3)["items"].as_array().unwrap();
    let said = items
        .iter()
        .find(|i| i["id"] == "rules.answer.front")
        .unwrap();
    assert_eq!(
        said["text"],
        "Letter of 3 December, page 2; A. Architect, 26 Dec 2026"
    );
    // The rules panel reads the same figure.
    let rule = |name: &str, args: Value| query(&p, name, args);
    let g = rule("rules.governing", json!({"id": "site"}));
    let front = g["ok"]["rules"]
        .as_array()
        .unwrap()
        .iter()
        .find(|x| x["key"] == "setback.front");
    let front = front.unwrap();
    assert_eq!(front["by_answer"]["source"], "Letter of 3 December, page 2");
}
