//! B0.20 module C, V7: an element names the rules that govern it, with value, clause and order,
//! on the shipped sheets. The expected figures are typed from the bye-laws' tables and the
//! orders of 2025 and 2026.

use core_api::Project;
use serde_json::{Value, json};

const HOUSE: &str = "0193c000000070008000000000000001";
const GROUND: &str = "0193c000000070008000000000000002";
const ROOM: &str = "0193c000000070008000000000000003";
const PERSON: &str = "0193b000000070008000000000000001";

/// A test sheet of the repository, on the same project.
fn test_sheet(change: impl Fn(&mut Value)) -> Project {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/rules/sheets/TEST-A.json");
    let mut s: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    change(&mut s);
    let mut p = project("commercial-office", 20.0, 25.0, 9.15);
    apply(
        &mut p,
        json!({"name": "rules.detach", "version": 1, "args": {}}),
    );
    apply(
        &mut p,
        json!({"name": "rules.attach", "version": 2, "args": {"sheet": s, "authority": "Test"}}),
    );
    p
}

fn sheet(use_type: &str) -> Value {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join(format!("../../packs/rule-sheets/up/da-{use_type}.json"));
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

fn apply(p: &mut Project, command: Value) {
    let request = json!({"command": command, "author": {"person": PERSON}, "time": 1});
    let a: Value = serde_json::from_str(&p.apply(&request.to_string())).unwrap();
    assert!(a.get("ok").is_some(), "{a}");
}

fn ask(p: &Project, id: &str) -> Value {
    let q = json!({"name": "rules.governing", "args": {"id": id}});
    serde_json::from_str(&p.query(&q.to_string())).unwrap()
}

/// A plot of `width` by `depth` on a road, with a house of two floors of 3 m on it.
fn project(use_type: &str, width: f64, depth: f64, road: f64) -> Project {
    let mut p = Project::open(
        &json!({"project": "0193d000000070008000000000000001",
                "option": "0193d000000070008000000000000002"})
        .to_string(),
    )
    .unwrap();
    apply(
        &mut p,
        json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [width, 0.0, 0.0], [width, depth, 0.0], [0.0, depth, 0.0]],
            "edges": [{"role": "front", "road_width": road}, {"role": "side", "road_width": null},
                      {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}}),
    );
    apply(
        &mut p,
        json!({"name": "block.add", "version": 2, "args": {"id": HOUSE, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [width / 2.0, depth / 2.0],
            "width": 6.0, "depth": 6.0, "rotation": 0.0}}, "floors": 2, "floor_height": 3.0,
            "base_level": 0.0}}),
    );
    apply(
        &mut p,
        json!({"name": "rules.attach", "version": 2,
               "args": {"sheet": sheet(use_type), "authority": "Lucknow Development Authority"}}),
    );
    p
}

/// Each rule as key, text, condition, clause, order.
fn lines(a: &Value) -> Vec<String> {
    let s = |r: &Value, k: &str| r[k].as_str().unwrap_or("-").to_string();
    a["ok"]["rules"]
        .as_array()
        .unwrap_or_else(|| panic!("{a}"))
        .iter()
        .map(|r| {
            ["key", "text", "applies_to", "clause", "order"]
                .map(|k| s(r, k))
                .join(" | ")
        })
        .collect()
}

#[test]
fn v7_a_house_names_its_setbacks_coverage_ratio_and_height() {
    // A plot of 10 x 20 = 200 m²: the row of 150 to 300 m² of § 3.2.4.1 (front 3) and the first
    // two bands of § 3.2.2.1 (2.00 and 1.80).
    let p = project("residential-plotted-single-unit", 10.0, 20.0, 9.0);
    let a = ask(&p, HOUSE);
    assert_eq!(a["ok"]["authority"], "Lucknow Development Authority");
    assert_eq!(a["ok"]["version"], "5"); // was 4 (D-207)
    let got = lines(&a);
    for want in [
        "setback.front | 3.00 m | plot from 150 to below 300 m² | 3.2.4.1 | GO 1323/2025",
        "coverage.max | Limited only by the setbacks | - | 3.2.2.1 | GO 1323/2025",
        "far.base | 2.00 | first 150 m² of the plot | 3.2.2.1 | GO 1323/2025",
        "far.base | 1.80 | from 150 to 300 m² of the plot | 3.2.2.1 | GO 1323/2025",
        "far.max | 2.50 | plot from 150 to below 300 m² | 3.2.2.1 | GO 1323/2025",
        "height.max | 15.00 m | plot below 300 m²; three floors at most, with stilts | 3.2.4.1 | GO 1323/2025",
    ] {
        assert!(got.iter().any(|l| l == want), "{want}\n{got:#?}");
    }
    // The three kinds of side this plot has, and no other band.
    let count = |k: &str| got.iter().filter(|l| l.starts_with(k)).count();
    assert_eq!((count("setback."), count("far.base")), (3, 2));
    // Nobody has confirmed a value. The second reading of the bye-law verified three of these
    // (B0.26; `tests/rules/up-verified.json`), and each other one says that it is unverified.
    let rules = a["ok"]["rules"].as_array().unwrap();
    // The least plot and road wait for the area class, and say so (B0.22 R7).
    let (waits, held): (Vec<_>, Vec<_>) = rules.iter().partition(|r| r["value"].is_null());
    let second = ["coverage.max", "far.purchasable.factor", "height.max"];
    for r in &held {
        let known = second.contains(&r["key"].as_str().unwrap());
        let status = if known { "verified" } else { "unverified" };
        assert_eq!(r["status"], status, "{r}");
    }
    assert_eq!(waits.len(), 2, "{a}");
    let fact = |r: &&serde_json::Value| r["reason"]["code"] == "core.rules.fact_needed";
    assert!(waits.iter().all(fact), "{a}");
    // What else the sheet holds for the building, § 9.2.5 among it.
    let factor = |l: &&String| l.starts_with("far.purchasable.factor |");
    assert_eq!(got.iter().filter(factor).count(), 1, "{got:#?}");
    // The site itself answers the same.
    assert_eq!(lines(&ask(&p, "site")), got);
}

#[test]
fn v7_an_amended_row_names_both_orders() {
    let mut p = project("commercial-office", 20.0, 25.0, 12.0);
    apply(
        &mut p,
        json!({"name": "rules.set_facts", "version": 1,
               "args": {"facts": {"area_class": "built_up"}}}),
    );
    let a = ask(&p, HOUSE);
    let rule = |k: &str| {
        let all = a["ok"]["rules"].as_array().unwrap();
        all.iter().find(|r| r["key"] == k).unwrap().clone()
    };
    // The figure is the bye-laws' own; the clarification of June 2026 corrected its road band.
    let far = rule("far.base");
    assert_eq!(far["text"], "2.00");
    assert_eq!(
        far["applies_to"],
        "road from 12 to below 24 m, built-up area"
    );
    assert_eq!(far["order"], "GO 1323/2025");
    assert_eq!(far["amended_by"], "I/1368225/2026");
    // Note 3 of the amendment sends offices to the shops' setbacks.
    let front = rule("setback.front");
    assert_eq!(front["text"], "4.50 m");
    assert_eq!(front["applies_to"], "plot from 300 to below 1,000 m²");
    assert_eq!(front["amended_by"], "I/1150135/2025");
}

#[test]
fn a_rule_not_found_is_said_with_its_reason() {
    // § 3.2.4.4 has no row for a guest house, so its setback below 15 m is not known.
    let p = project("community-guest-house-hostel", 20.0, 25.0, 12.0);
    let a = ask(&p, HOUSE);
    let rules = a["ok"]["rules"].as_array().unwrap();
    let front = rules.iter().find(|r| r["key"] == "setback.front").unwrap();
    assert_eq!(front["value"], Value::Null);
    assert_eq!(front["reason"]["code"], "core.rules.no_rule");
}

#[test]
fn a_room_names_its_minimums_and_other_elements_have_none() {
    let mut p = project("residential-plotted-single-unit", 10.0, 20.0, 9.0);
    apply(
        &mut p,
        json!({"name": "level.add", "version": 1, "args": {"id": GROUND, "parent": HOUSE,
            "name": "Ground", "elevation": 0.0}}),
    );
    // A level has no rule of its own.
    assert_eq!(lines(&ask(&p, GROUND)), Vec::<String>::new());
    apply(
        &mut p,
        json!({"name": "space.place", "version": 1, "args": {
            "id": ROOM, "level": GROUND, "type": "kitchen",
            "name": "Kitchen", "outline": [[2.0, 7.0, 0.0], [5.0, 7.0, 0.0], [5.0, 10.0, 0.0],
            [2.0, 10.0, 0.0]]}}),
    );
    // The kitchen row of the table of § 3.3.1.2.
    let row = "- | 3.3.1.2 | GO 1323/2025";
    assert_eq!(
        lines(&ask(&p, ROOM)),
        [
            format!("room.min.kitchen.area | 5.00 m² | {row}"),
            format!("room.min.kitchen.width | 1.80 m | {row}"),
            format!("room.min.kitchen.height | 2.75 m | {row}"),
        ]
    );
}

#[test]
fn without_a_bye_law_or_an_element_the_question_is_refused() {
    let mut p = project("commercial-office", 20.0, 25.0, 12.0);
    let missing = ask(&p, "0193c0000000700080000000000000ff");
    assert_eq!(missing["error"]["code"], "UnknownIdentity");
    apply(
        &mut p,
        json!({"name": "rules.detach", "version": 1, "args": {}}),
    );
    assert_eq!(ask(&p, HOUSE)["error"]["module"], "core.rules.no_sheet");
}

#[test]
fn review_c_one_side_setback_for_both_sides_is_named_once() {
    // TEST-A gives `setback.side` = 3 m, not one value for each side.
    let a = ask(&test_sheet(|_| {}), HOUSE);
    let rules = a["ok"]["rules"].as_array().unwrap();
    let sides: Vec<_> = rules
        .iter()
        .filter(|r| r["key"].as_str().unwrap().starts_with("setback.side"))
        .collect();
    assert_eq!(sides.len(), 1, "{sides:?}");
    assert_eq!(sides[0]["text"], "3.00 m");
    assert_eq!(sides[0]["clause"], "T-setback.side");
    // A rule has a value, or the reason it has none.
    assert!(
        rules
            .iter()
            .all(|r| r["value"].is_null() != r["reason"].is_null())
    );
}

#[test]
fn review_c_a_bound_is_never_rounded() {
    let p = test_sheet(|s| {
        let values = s["values"].as_array_mut().unwrap();
        let far = values.iter_mut().find(|v| v["key"] == "far.base").unwrap();
        far.as_object_mut().unwrap().remove("value");
        far["rows"] = json!([{"road_width": [0, 9.144], "value": 1.0},
                             {"road_width": [9.144, null], "value": 1.5}]);
    });
    assert!(
        lines(&ask(&p, HOUSE))
            .iter()
            .any(|l| l.starts_with("far.base | 1.50 | road from 9.144 m |")),
    );
}

#[test]
fn a_sheets_table_gives_every_row_in_words_with_the_order_that_amended_it() {
    let s = sheet("commercial-office");
    let count: usize = s["values"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v["rows"].as_array().map_or(1, Vec::len))
        .sum();
    let request = json!({"name": "rules.table", "args": {"sheet": s}});
    let a: Value = serde_json::from_str(&core_api::rules(&request.to_string())).unwrap();
    let rows = a["ok"].as_array().unwrap_or_else(|| panic!("{a}"));
    assert_eq!(rows.len(), count);
    // The first office row of § 3.2.2.3, corrected by the clarification of June 2026.
    let far = rows.iter().find(|r| r["key"] == "far.base").unwrap();
    assert_eq!(far["text"], "2.00");
    assert_eq!(
        far["applies_to"],
        "road from 12 to below 24 m, built-up area"
    );
    assert_eq!(far["amended_by"], "I/1368225/2026");
    // On a project, the same rows in its own units.
    let p = project("commercial-office", 20.0, 25.0, 12.0);
    let q = json!({"name": "rules.table", "args": {}}).to_string();
    let own: Value = serde_json::from_str(&p.query(&q)).unwrap();
    assert_eq!(own["ok"].as_array().unwrap().len(), count);
}

#[test]
fn an_update_of_one_row_of_a_table_is_shown_with_what_the_row_is_for() {
    // R9: the front setback of plots of 1,000 to 3,000 m² goes from 6 m to 9 m, a test value.
    let p = project("commercial-office", 30.0, 40.0, 12.0);
    let mut next = sheet("commercial-office");
    next["header"]["version"] = json!("10");
    let values = next["values"].as_array_mut().unwrap();
    let front = values
        .iter_mut()
        .find(|v| v["key"] == "setback.front")
        .unwrap();
    assert_eq!(front["rows"][3]["plot_area"], json!([1000, 3000]));
    front["rows"][3]["value"] = json!(9);
    let q = json!({"name": "rules.update_preview", "args": {"sheet": next}});
    let a: Value = serde_json::from_str(&p.query(&q.to_string())).unwrap();
    assert_eq!(
        a["ok"],
        json!([{"key": "setback.front", "loses_confirmation": false, "lines": [{
            "applies_to": "plot from 1,000 to below 3,000 m²",
            "before": "6.00 m", "after": "9.00 m"}]}])
    );
}

/// What `rules.update_preview` says of a sheet after `change`.
fn preview(of: &str, change: impl Fn(&mut Value)) -> Value {
    let p = project(of, 30.0, 40.0, 12.0);
    let mut next = sheet(of);
    next["header"]["version"] = json!("10");
    change(&mut next);
    let q = json!({"name": "rules.update_preview", "args": {"sheet": next}});
    let a: Value = serde_json::from_str(&p.query(&q.to_string())).unwrap();
    a["ok"].clone()
}

fn value<'a>(sheet: &'a mut Value, key: &str) -> &'a mut Value {
    let values = sheet["values"].as_array_mut().unwrap();
    values.iter_mut().find(|v| v["key"] == key).unwrap()
}

#[test]
fn review_d_a_change_too_small_for_two_decimals_is_shown_in_full() {
    // Finding 6: 6 m to 6.004 m is a change, and "6.00 m to 6.00 m" would not say it.
    let a = preview("commercial-office", |s| {
        value(s, "setback.front")["rows"][3]["value"] = json!(6.004)
    });
    let line = &a[0]["lines"][0];
    assert_eq!(line["before"], "6 m", "{a}");
    assert_eq!(line["after"], "6.004 m", "{a}");
}

#[test]
fn review_d_a_new_way_of_working_out_a_value_and_a_new_clause_are_said() {
    // Finding 6: neither changes a figure of the table, and both were passed over.
    // A house's base ratio is worked out slice by slice; here by its row alone.
    let a = preview("residential-plotted-single-unit", |s| {
        value(s, "far.base")
            .as_object_mut()
            .unwrap()
            .remove("method")
            .unwrap();
    });
    let far = a
        .as_array()
        .unwrap()
        .iter()
        .find(|c| c["key"] == "far.base");
    assert_eq!(far.unwrap()["also"], json!(["how it is worked out"]), "{a}");
    let a = preview("commercial-office", |s| {
        let v = value(s, "coverage.max");
        let at = if v["rows"].is_array() {
            &mut v["rows"][0]
        } else {
            v
        };
        at["clause"] = json!("9.9.9");
    });
    assert_eq!(a.as_array().unwrap().len(), 1, "{a}");
    assert_eq!(a[0]["key"], "coverage.max");
    assert_eq!(
        (&a[0]["also"], &a[0]["lines"]),
        (&json!(["its clause or order"]), &json!([]))
    );
}

#[test]
fn review_d_two_rows_that_read_the_same_are_compared_in_their_order() {
    // Finding 6: a second row with the first one's words was matched with the first and lost.
    let a = preview("commercial-office", |s| {
        let rows = value(s, "setback.front")["rows"].as_array_mut().unwrap();
        let mut again = rows[3].clone();
        again["value"] = json!(7);
        rows.push(again);
    });
    let lines = a[0]["lines"].as_array().unwrap();
    assert_eq!(lines.len(), 1, "{a}");
    assert_eq!(
        (&lines[0]["before"], &lines[0]["after"]),
        (&json!(null), &json!("7.00 m"))
    );
}
