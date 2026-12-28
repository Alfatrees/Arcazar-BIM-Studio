//! B0.7 repairs (D-174 follow-up): `massing.look` says what a person should look at before they
//! keep a design: why a rule is broken, and what is odd though no rule forbids it.
//!
//! The plot F2 is 30 × 40 m = 1,200 m², front to the south. TEST-A allows 480 m² of coverage,
//! 1,800 m² of floor area and 15 m of height, inside setbacks of 6 m in front and 3 m elsewhere.

use core_api::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";
const E: &str = "0193d00000007000800000000000001e";
const LEVEL: &str = "0193d00000007000800000000000002e";

fn root() -> std::path::PathBuf {
    std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn read(path: &str) -> Value {
    serde_json::from_str(&std::fs::read_to_string(root().join(path)).unwrap()).unwrap()
}

fn apply(p: &mut Project, name: &str, version: u32, args: Value) {
    let r = json!({"command": {"name": name, "version": version, "args": args},
        "author": {"person": A}, "time": 1});
    let answer: Value = serde_json::from_str(&p.apply(&r.to_string())).unwrap();
    assert!(answer.get("ok").is_some(), "{name}: {answer}");
}

fn site(width: f64, depth: f64, sheet: &str) -> Project {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let side = json!({"role": "side", "road_width": null});
    apply(
        &mut p,
        "site.set_plot",
        1,
        json!({"outline": [[0.0, 0.0, 0.0], [width, 0.0, 0.0], [width, depth, 0.0], [0.0, depth, 0.0]],
            "edges": [{"role": "front", "road_width": 12.0}, side, {"role": "rear", "road_width": null}, side]}),
    );
    apply(
        &mut p,
        "rules.attach",
        3,
        json!({"sheet": read(sheet), "authority": sheet.contains("/up/").then_some("Lucknow")}),
    );
    p
}

fn f2() -> Project {
    site(30.0, 40.0, "tests/rules/sheets/TEST-A.json")
}

fn element(p: &mut Project, centre: [f64; 2], size: [f64; 2], floors: u32, height: f64) {
    apply(
        p,
        "block.add",
        1,
        json!({"id": E, "parent": "site", "name": "House",
            "footprint": {"box": {"centre": centre, "width": size[0], "depth": size[1], "rotation": 0.0}},
            "floors": floors, "floor_height": height, "base_level": 0.0}),
    );
}

fn look(p: &Project) -> Value {
    let a: Value =
        serde_json::from_str(&p.query(&json!({"name": "massing.look", "args": {}}).to_string()))
            .unwrap();
    assert!(a.get("ok").is_some(), "{a}");
    a["ok"].clone()
}

#[test]
fn each_broken_rule_says_what_is_used_what_is_allowed_and_its_clause() {
    // 24 × 25 = 600 m² of 480; × 7 floors = 4,200 m² of 1,800; 7 × 3 = 21 m of 15.
    let mut p = f2();
    element(&mut p, [15.0, 20.0], [24.0, 25.0], 7, 3.0);
    let found = look(&p);
    let text = |rule: &str| {
        found["broken"]
            .as_array()
            .unwrap()
            .iter()
            .find(|b| b["rule"] == rule)
            .unwrap_or_else(|| panic!("{rule}: {found}"))["text"]
            .as_str()
            .unwrap()
            .to_string()
    };
    assert_eq!(
        text("height"),
        "21.00 m, and 15.00 m is allowed (clause T-height.max)"
    );
    assert_eq!(
        text("coverage"),
        "600.00 m², and 480.00 m² is allowed (clause T-coverage.max)"
    );
    assert_eq!(
        text("far"),
        "4,200.00 m², and 1,800.00 m² is allowed (clause T-far.base)"
    );
    // 600 ÷ 1,200 = 50% of the plot; 4,200 ÷ 1,200 = 3.5.
    assert_eq!(found["coverage_share"], 0.5);
    assert_eq!(found["floor_area_ratio"], 3.5);
}

#[test]
fn an_element_outside_the_setbacks_says_by_how_much() {
    // 10 × 10 m about (15, 8): y from 3 to 13, and the front asks for 6: 3 × 10 = 30 m² outside.
    let mut p = f2();
    element(&mut p, [15.0, 8.0], [10.0, 10.0], 2, 3.0);
    let found = look(&p);
    assert_eq!(found["broken"][0]["rule"], "envelope");
    assert_eq!(found["broken"][0]["element"], E);
    assert_eq!(found["broken"][0]["text"], "30.00 m² lies outside");
}

#[test]
fn low_floors_are_odd_and_never_broken() {
    let mut p = f2();
    element(&mut p, [15.0, 20.0], [10.0, 10.0], 4, 2.4);
    let found = look(&p);
    assert_eq!(
        found["odd"],
        json!(["House has floors 2.40 m high; below 2.75 m is unusually low"])
    );
    assert_eq!(found["broken"], json!([]));
    // 2.75 m itself is not low.
    let mut p = f2();
    element(&mut p, [15.0, 20.0], [10.0, 10.0], 4, 2.75);
    assert_eq!(look(&p)["odd"], json!([]));
}

#[test]
fn rooms_left_above_a_lowered_roof_are_odd() {
    // A level at 9 m with a room; the element is then lowered from 4 floors to 2, 6 m high.
    let mut p = f2();
    element(&mut p, [15.0, 20.0], [10.0, 10.0], 4, 3.0);
    apply(
        &mut p,
        "level.add",
        1,
        json!({"id": LEVEL, "parent": E, "name": "Third", "elevation": 9.0}),
    );
    let room = |x: f64| {
        json!([
            [x, 16.0, 0.0],
            [x + 3.0, 16.0, 0.0],
            [x + 3.0, 19.0, 0.0],
            [x, 19.0, 0.0]
        ])
    };
    for (i, x) in [11.0, 15.0].iter().enumerate() {
        apply(
            &mut p,
            "space.place",
            1,
            json!({"id": format!("0193d0000000700080000000000003{i:02x}"), "level": LEVEL, "type": "bedroom",
                "name": format!("Bedroom {i}"), "outline": room(*x)}),
        );
    }
    assert_eq!(look(&p)["odd"], json!([]));
    apply(
        &mut p,
        "object.set_parameter",
        1,
        json!({"id": E, "name": "floors", "value": 2}),
    );
    assert_eq!(
        look(&p)["odd"],
        json!(["2 rooms stand above the roof of House"])
    );
}

#[test]
fn more_floors_than_the_condition_of_the_height_names_are_odd() {
    // The try-out of B0.22: a house on 10 × 20 m, "three floors at most, with stilts" to 15 m.
    // Four floors of 3 m are 12 m: no rule is broken, and the condition is.
    let sheet = "packs/rule-sheets/up/da-residential-plotted-single-unit.json";
    let mut p = site(10.0, 20.0, sheet);
    element(&mut p, [5.0, 10.0], [6.0, 6.0], 4, 3.0);
    assert_eq!(
        look(&p)["odd"],
        json!([
            "House has 4 floors, and the height allowed is on a condition: three floors at most, with stilts (clause 3.2.4.1)"
        ])
    );
    // Five are over it however they are counted: a broken rule, though 15 m high (B0.26 F14).
    let mut p = site(10.0, 20.0, sheet);
    element(&mut p, [5.0, 10.0], [6.0, 6.0], 5, 3.0);
    let found = look(&p);
    assert_eq!(found["odd"], json!([]));
    let storeys: Vec<_> = found["broken"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|b| b["rule"] == "storeys")
        .collect();
    assert_eq!(storeys.len(), 1);
    assert_eq!(
        storeys[0]["text"],
        "5 floors, and 3 are allowed beside a stilt floor (clause 3.2.4.1)"
    );
    // An element across the plot's side breaks the coverage "after setbacks" with 24 m² of 155 m².
    let mut p = site(10.0, 20.0, sheet);
    element(&mut p, [10.0, 10.0], [8.0, 6.0], 1, 3.0);
    let found = look(&p);
    let coverage = found["broken"]
        .as_array()
        .unwrap()
        .iter()
        .find(|b| b["rule"] == "coverage")
        .unwrap()["text"]
        .as_str()
        .unwrap()
        .to_string();
    assert!(
        coverage.starts_with("An element stands outside the setbacks"),
        "{coverage}"
    );
    let mut p = site(10.0, 20.0, sheet);
    element(&mut p, [5.0, 10.0], [6.0, 6.0], 3, 3.0);
    assert_eq!(look(&p)["odd"], json!([]));
}

/// The number of floors is read from the words of a condition, so every such condition in the
/// shipped sheets must be one the core can read.
#[test]
fn every_floor_limit_in_the_shipped_sheets_is_read() {
    let mut read_ones = 0;
    for file in std::fs::read_dir(root().join("packs/rule-sheets/up")).unwrap() {
        let sheet: Value =
            serde_json::from_str(&std::fs::read_to_string(file.unwrap().path()).unwrap()).unwrap();
        for value in sheet["values"].as_array().unwrap() {
            for row in value["rows"].as_array().into_iter().flatten() {
                let Some(said) = row["condition"].as_str() else {
                    continue;
                };
                let limits = said.contains("floors at most") || said.contains("storeys at most");
                assert_eq!(core_api::floors_at_most(said).is_some(), limits, "{said}");
                read_ones += u32::from(limits);
            }
        }
    }
    assert!(read_ones >= 4, "{read_ones}");
}

#[test]
fn without_a_bye_law_what_is_odd_is_still_said() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    element(&mut p, [15.0, 20.0], [10.0, 10.0], 2, 2.0);
    let found = look(&p);
    assert_eq!(found["odd"].as_array().unwrap().len(), 1);
    assert_eq!(found["broken"], json!([]));
    assert_eq!(found["coverage_share"], Value::Null);
}

/// A missing front is a missing front, not a fault of the sheet: who asks can tell them apart.
#[test]
fn a_missing_front_keeps_its_own_code() {
    let mut p = f2();
    apply(
        &mut p,
        "site.set_edge",
        1,
        json!({"index": 0, "role": "side", "road_width": null}),
    );
    let a: Value =
        serde_json::from_str(&p.query(&json!({"name": "rules.envelope", "args": {}}).to_string()))
            .unwrap();
    assert_eq!(a["error"]["module"], "core.rules.front_needed", "{a}");
}

/// The floor area allowed is the one that decides: the base where the road is too narrow to buy
/// more, the greatest where that is passed too. TEST-T on 10 × 20 m = 200 m²: the base is
/// 150 × 2.0 + 50 × 1.8 = 390 m², the greatest 200 × 2.5 = 500 m², bought from a 9 m road.
#[test]
fn a_floor_area_that_cannot_be_bought_is_held_to_the_base() {
    let far = |road: f64, floors: u32| {
        let mut p = site(10.0, 20.0, "tests/rules/sheets/TEST-T.json");
        apply(
            &mut p,
            "site.set_edge",
            1,
            json!({"index": 0, "role": "front", "road_width": road}),
        );
        element(&mut p, [5.0, 10.0], [8.0, 11.0], floors, 3.0);
        let found = look(&p);
        found["broken"]
            .as_array()
            .unwrap()
            .iter()
            .find(|b| b["rule"] == "far")
            .unwrap_or_else(|| panic!("{found}"))
            .clone()
    };
    // 88 m² × 5 = 440 m², on a road of 6 m.
    let narrow = far(6.0, 5);
    assert_eq!(
        narrow["text"],
        "440.00 m², and 390.00 m² is allowed (clause T-far.base). Purchasable FAR needs a road at least 9 m wide; the road is 6 m (clause T-far.purchasable.min_road)"
    );
    assert_eq!(narrow["limit"], 390.0);
    // 88 m² × 6 = 528 m², on a road of 12 m.
    let wide = far(12.0, 6);
    assert_eq!(
        wide["text"],
        "528.00 m², and 500.00 m² is allowed (clause T-far.max)"
    );
    assert_eq!(wide["limit"], 500.0);
}

#[test]
fn a_sketch_with_low_floors_is_odd_too() {
    let mut p = f2();
    apply(
        &mut p,
        "sketch.add",
        1,
        json!({"id": E, "parent": "site", "label": "Idea",
            "shape": {"box": {"centre": [15.0, 20.0], "width": 10.0, "depth": 10.0,
                "rotation": 0.0, "floors": 3, "floor_height": 2.4}}}),
    );
    assert_eq!(
        look(&p)["odd"],
        json!(["Idea has floors 2.40 m high; below 2.75 m is unusually low"])
    );
}

/// B0.15 R19 (IMP-018): the floor area ratio used and allowed, beside the programme.
#[test]
fn the_comparison_gives_the_ratio_used_and_allowed() {
    let ask = |p: &Project| -> Value {
        let q = json!({"name": "programme.comparison", "args": {}}).to_string();
        serde_json::from_str::<Value>(&p.query(&q)).unwrap()["ok"].clone()
    };
    let rooms = json!({"programme": {"circulation": 0.0, "rows": [
        {"name": "Hall", "type": "waiting", "count": 1, "size": {"area": 50.0}}]}});
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    apply(&mut p, "programme.set", 2, rooms.clone());
    let found = ask(&p);
    assert_eq!(found["comparison"]["all"]["target"], 50.0, "{found}");
    assert!(found["ratio_used"].is_null() && found["ratio_allowed"].is_null());
    // 20 × 20 m × 3 floors = 1,200 m² on a plot of 1,200: 1.0; 1,800 of 1,200 is 1.5.
    let mut p = f2();
    apply(&mut p, "programme.set", 2, rooms);
    element(&mut p, [15.0, 20.0], [20.0, 20.0], 3, 3.0);
    let found = ask(&p);
    assert_eq!(
        (&found["ratio_used"], &found["ratio_allowed"]),
        (&json!(1.0), &json!(1.5))
    );
}

#[test]
fn b027_a_limit_that_is_a_persons_answer_says_so() {
    let mut p = f2();
    element(&mut p, [15.0, 20.0], [10.0, 10.0], 6, 3.0);
    let said = |p: &Project| look(p)["broken"][0]["text"].as_str().unwrap().to_string();
    assert_eq!(
        said(&p),
        "18.00 m, and 15.00 m is allowed (clause T-height.max)"
    );
    let args = json!({"question": "height", "answer": "14 metres.", "source": "Letter 7",
        "name": "A. Architect", "date": "2026-12-26",
        "figures": [{"sheet": "TEST-A", "key": "height.max", "value": 14.0}]});
    apply(&mut p, "rules.answer", 1, args);
    assert_eq!(
        said(&p),
        "18.00 m, and 14.00 m is allowed (clause T-height.max, by your answer)"
    );
}
