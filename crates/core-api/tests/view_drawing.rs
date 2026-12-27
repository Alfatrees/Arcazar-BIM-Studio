//! B0.28 V2 and V3 (R3 to R6): the list of views, and the elevations and sections of a project.
//! The plot is 30 by 40 m from (0, 0), its front to the south. "Low" is 10 by 8 m at x 2 to 12,
//! y 4 to 12, 2 floors of 3 m; "High" is 14 by 10 m at x 8 to 22, y 20 to 30, 4 floors of 3.5 m.
//! Every figure below is worked out from these by hand. TEST-A allows a height of 15 m.

#![allow(clippy::disallowed_methods, clippy::disallowed_types)] // the speed check reads the clock

use core_api::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";
const LOW: &str = "0193d0000000700080000000000000a1";
const HIGH: &str = "0193d0000000700080000000000000a2";
const ROOM: &str = "0193d0000000700080000000000000b1";

fn apply(p: &mut Project, name: &str, version: u32, args: &Value) {
    let c = json!({"name": name, "version": version, "args": args});
    let r = json!({"command": c, "author": {"person": A}, "time": 1});
    let answer: Value = serde_json::from_str(&p.apply(&r.to_string())).unwrap();
    assert!(answer.get("ok").is_some(), "{answer}");
}

fn ask(p: &Project, name: &str, args: &Value) -> Value {
    serde_json::from_str(&p.query(&json!({"name": name, "args": args}).to_string())).unwrap()
}

fn empty() -> Project {
    Project::open(&json!({"project": P, "option": O}).to_string()).unwrap()
}

fn plot(p: &mut Project, outline: &[[f64; 2]]) {
    let edges: Vec<Value> = outline.iter().map(|_| json!({"role": "side"})).collect();
    let outline: Vec<[f64; 3]> = outline.iter().map(|q| [q[0], q[1], 0.0]).collect();
    apply(
        p,
        "site.set_plot",
        1,
        &json!({"outline": outline, "edges": edges}),
    );
    apply(
        p,
        "site.set_front",
        1,
        &json!({"edge": 0, "road_width": 12.0}),
    );
}

fn block(p: &mut Project, id: &str, name: &str, x: [f64; 2], y: [f64; 2], floors: u32, high: f64) {
    let shape = json!({"box": {"centre": [f64::midpoint(x[0], x[1]), f64::midpoint(y[0], y[1])],
        "width": x[1] - x[0], "depth": y[1] - y[0], "rotation": 0.0}});
    apply(
        p,
        "block.add",
        2,
        &json!({"id": id, "parent": "site", "name": name, "footprint": shape,
        "floors": floors, "floor_height": high, "base_level": 0.0}),
    );
}

fn project() -> Project {
    let mut p = empty();
    plot(
        &mut p,
        &[[0.0, 0.0], [30.0, 0.0], [30.0, 40.0], [0.0, 40.0]],
    );
    block(&mut p, LOW, "Low", [2.0, 12.0], [4.0, 12.0], 2, 3.0);
    block(&mut p, HIGH, "High", [8.0, 22.0], [20.0, 30.0], 4, 3.5);
    p
}

fn names(p: &Project) -> Vec<String> {
    let all = ask(p, "views", &Value::Null);
    let all = all["ok"].as_array().unwrap_or_else(|| panic!("{all}"));
    all.iter()
        .map(|v| {
            format!(
                "{} | {}",
                v["key"].as_str().unwrap(),
                v["name"].as_str().unwrap()
            )
        })
        .collect()
}

fn near(a: &Value, b: f64) -> bool {
    a.as_f64().is_some_and(|a| (a - b).abs() < 1e-3)
}

/// The area of an element in a state, m2.
fn area(d: &Value, of: &str, state: &str) -> f64 {
    let all = d["ok"]["areas"].as_array().unwrap_or_else(|| panic!("{d}"));
    all.iter()
        .filter(|a| a["of"] == of && a["state"] == state)
        .map(|a| {
            let n = |k: &str, i: usize| a[k][i].as_f64().unwrap();
            (n("to", 0) - n("from", 0)) * (n("to", 1) - n("from", 1))
        })
        .sum()
}

#[test]
fn b028_v2_the_views_without_a_plot_and_with_one() {
    let mut p = empty();
    assert_eq!(
        names(&p),
        [
            "plan.site | Whole site",
            "elevation.north | North elevation",
            "elevation.east | East elevation",
            "elevation.south | South elevation",
            "elevation.west | West elevation",
            "3d | Whole project",
        ]
    );
    plot(
        &mut p,
        &[[0.0, 0.0], [30.0, 0.0], [30.0, 40.0], [0.0, 40.0]],
    );
    assert_eq!(
        names(&p),
        [
            "plan.site | Whole site",
            "elevation.0 | Front elevation A",
            "elevation.1 | Side elevation B",
            "elevation.2 | Rear elevation C",
            "elevation.3 | Side elevation D",
            "3d | Whole project",
        ]
    );
}

#[test]
fn b028_v2_the_four_directions_follow_true_north() {
    // North turned a quarter counter-clockwise points along -x, so the north elevation is seen
    // from -x looking along +x: its left is at high y. High, y 20 to 30, is from -30 to -20.
    let mut p = empty();
    let args =
        json!({"latitude": 26.8, "longitude": 80.9, "north_angle": std::f64::consts::FRAC_PI_2});
    apply(&mut p, "site.set_location", 1, &args);
    block(&mut p, HIGH, "High", [8.0, 22.0], [20.0, 30.0], 4, 3.5);
    for (key, from, to) in [
        ("north", -30.0, -20.0),
        // From +y, looking along -y: its left is at high x.
        ("east", -22.0, -8.0),
        ("south", 20.0, 30.0),
        ("west", 8.0, 22.0),
    ] {
        let d = ask(
            &p,
            "view.drawing",
            &json!({"key": format!("elevation.{key}")}),
        );
        let e = &d["ok"]["extent"];
        assert!(
            near(&e[0][0], from) && near(&e[1][0], to),
            "{key}: {e} {}",
            d["error"]
        );
    }
}

#[test]
fn b028_v2_a_plot_of_five_sides_has_five_elevations() {
    let mut p = empty();
    plot(
        &mut p,
        &[
            [0.0, 0.0],
            [30.0, 0.0],
            [30.0, 30.0],
            [15.0, 40.0],
            [0.0, 30.0],
        ],
    );
    let all = names(&p);
    assert_eq!(
        all.iter().filter(|n| n.starts_with("elevation.")).count(),
        5
    );
    assert!(all.contains(&"elevation.0 | Front elevation A".to_string()));
}

#[test]
fn b028_v2_the_levels_of_all_elements_at_one_height_are_one_plan() {
    // Low has levels at 0 and 3 m, High at 0, 3.5, 7 and 10.5 m: five heights, as both stand on 0.
    let p = project();
    let all = ask(&p, "views", &Value::Null);
    let plans: Vec<(&str, usize, Option<f64>)> = all["ok"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|v| v["kind"] == "plan")
        .map(|v| {
            (
                v["name"].as_str().unwrap(),
                v["levels"].as_array().map_or(0, Vec::len),
                v["up"].as_f64(),
            )
        })
        .collect();
    assert_eq!(
        plans,
        [
            ("Whole site", 0, None),
            ("Ground", 2, Some(0.0)),
            ("Level 1", 1, Some(3.0)),
            ("Level 1 (2)", 1, Some(3.5)),
            ("Level 2", 1, Some(7.0)),
            ("Level 3", 1, Some(10.5))
        ]
    );
}

#[test]
fn b028_v2_on_every_heading_the_front_elevation_is_the_same() {
    // The whole project turned about (0, 0): what the front shows does not change.
    for k in 0..12 {
        let t = f64::from(k) * std::f64::consts::TAU / 12.0;
        let (sin, cos) = t.sin_cos();
        let at = |x: f64, y: f64| [x * cos - y * sin, x * sin + y * cos];
        let mut p = empty();
        plot(
            &mut p,
            &[at(0.0, 0.0), at(30.0, 0.0), at(30.0, 40.0), at(0.0, 40.0)],
        );
        for (id, centre, size, floors, high) in [
            (LOW, at(7.0, 8.0), [10.0, 8.0], 2, 3.0),
            (HIGH, at(15.0, 25.0), [14.0, 10.0], 4, 3.5),
        ] {
            apply(
                &mut p,
                "block.add",
                2,
                &json!({"id": id, "parent": "site", "name": id, "footprint":
                {"box": {"centre": centre, "width": size[0], "depth": size[1], "rotation": t}},
                "floors": floors, "floor_height": high, "base_level": 0.0}),
            );
        }
        let d = ask(&p, "view.drawing", &json!({"key": "elevation.0"}));
        // High: 14 x 14 = 196 m2, less where Low stands before it: 4 m x 6 m.
        assert!((area(&d, LOW, "seen") - 60.0).abs() < 1e-3, "heading {k}");
        assert!((area(&d, HIGH, "seen") - 172.0).abs() < 1e-3, "heading {k}");
        assert!(
            near(&d["ok"]["plot"][0], 0.0) && near(&d["ok"]["plot"][1], 30.0),
            "{k}: {}",
            d["ok"]["plot"]
        );
    }
}

#[test]
fn b028_v3_the_front_and_the_rear_with_levels_ground_and_limit() {
    let mut p = project();
    let front = ask(&p, "view.drawing", &json!({"key": "elevation.0"}));
    let d = &front["ok"];
    assert_eq!(d["name"], "Front elevation A");
    // Counted from the start of side A, at (0, 0): Low from 2 to 12, High from 8 to 22 across.
    let levels: Vec<(f64, &str)> = d["levels"]
        .as_array()
        .unwrap()
        .iter()
        .map(|l| (l["up"].as_f64().unwrap(), l["text"].as_str().unwrap()))
        .collect();
    let ups: Vec<f64> = levels.iter().map(|l| l.0).collect();
    assert_eq!(ups, [0.0, 3.0, 3.5, 7.0, 10.5]);
    assert_eq!(levels[2].1, "3.50 m");
    assert!(d["limit"].is_null(), "no sheet, no limit: {}", d["limit"]);
    let right = d["lines"].as_array().unwrap().iter().any(|l| {
        l["of"] == HIGH
            && near(&l["from"][0], 22.0)
            && near(&l["to"][0], 22.0)
            && l["state"] == "seen"
    });
    assert!(right, "the right edge of High at 22 m");
    // From behind, High stands before Low and is seen whole; of Low, 8 to 12 m is covered.
    let rear = ask(&p, "view.drawing", &json!({"key": "elevation.2"}));
    assert!((area(&rear, HIGH, "seen") - 196.0).abs() < 1e-3);
    assert!((area(&rear, LOW, "seen") - 36.0).abs() < 1e-3);
    // Across from the start of side C at (30, 40), going west: High from 8 to 22.
    let high = rear["ok"]["areas"]
        .as_array()
        .unwrap()
        .iter()
        .find(|a| a["of"] == HIGH)
        .unwrap();
    assert!(
        near(&high["from"][0], 8.0) && near(&high["to"][0], 22.0),
        "{high}"
    );

    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/rules/sheets/TEST-A.json");
    let sheet: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    apply(
        &mut p,
        "rules.attach",
        1,
        &json!({"sheet": sheet, "authority": null}),
    );
    let d = ask(&p, "view.drawing", &json!({"key": "elevation.0"}));
    assert!(near(&d["ok"]["limit"]["up"], 15.0), "{}", d["ok"]["limit"]);
    assert_eq!(d["ok"]["limit"]["text"], "15.00 m");
    assert_eq!(d["ok"]["limit"]["unverified"], false);
}

#[test]
fn b028_v3_a_height_limit_nobody_has_checked_says_so() {
    // The sheet TEST-A with the status of its height changed in this copy.
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/rules/sheets/TEST-A.json");
    let mut sheet: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    assert!(unverify_height(&mut sheet));
    let mut p = project();
    apply(
        &mut p,
        "rules.attach",
        1,
        &json!({"sheet": sheet, "authority": null}),
    );
    let d = ask(&p, "view.drawing", &json!({"key": "elevation.0"}));
    assert_eq!(d["ok"]["limit"]["unverified"], true, "{}", d["ok"]["limit"]);
}

/// Marks the row of the height as unverified, wherever it stands in the sheet.
fn unverify_height(v: &mut Value) -> bool {
    match v {
        Value::Object(o) if o.get("key") == Some(&json!("height.max")) => {
            o.insert("status".into(), json!("unverified"));
            true
        }
        Value::Object(o) => o.values_mut().any(unverify_height),
        Value::Array(a) => a.iter_mut().any(unverify_height),
        _ => false,
    }
}

#[test]
fn b028_v3_a_section_cuts_both_and_names_the_room() {
    let mut p = project();
    // A room of 4 x 5 m on the first floor of Low, x 3 to 7, y 5 to 10. Its height is not given:
    // it is the floor's, 3 m.
    let views = ask(&p, "views", &Value::Null);
    let level = views["ok"]
        .as_array()
        .unwrap()
        .iter()
        .find(|v| v["name"] == "Level 1" && v["kind"] == "plan")
        .unwrap()["levels"][0]
        .clone();
    apply(
        &mut p,
        "space.place",
        1,
        &json!({"id": ROOM, "level": level, "name": "Study",
        "type": "study", "outline": [[3.0, 5.0, 0.0], [7.0, 5.0, 0.0], [7.0, 10.0, 0.0], [3.0, 10.0, 0.0]]}),
    );
    // The line runs south to north along x = 10... it looks west: Low is cut from y 4 to 12, High
    // from 20 to 30. Counted from its start at y 0.
    let line = json!({"section": {"line": [[10.0, 0.0], [10.0, 40.0]]}});
    let d = ask(&p, "view.drawing", &line);
    assert!((area(&d, LOW, "cut") - 48.0).abs() < 1e-3, "{d}");
    assert!((area(&d, HIGH, "cut") - 140.0).abs() < 1e-3);
    assert_eq!(d["ok"]["kind"], "section");
    assert_eq!(d["ok"]["rooms"], json!([]), "the room ends at x 7");
    let line = json!({"section": {"line": [[5.0, 0.0], [5.0, 40.0]]}});
    let d = ask(&p, "view.drawing", &line);
    let room = &d["ok"]["rooms"][0];
    assert_eq!(
        (room["of"].as_str(), room["name"].as_str()),
        (Some(ROOM), Some("Study"))
    );
    assert!(
        near(&room["from"][0], 5.0) && near(&room["from"][1], 3.0),
        "{room}"
    );
    assert!(
        near(&room["to"][0], 10.0) && near(&room["to"][1], 6.0),
        "{room}"
    );
    assert_eq!(room["text"], "3.00 m");
    // High begins at x 8 and the line at x 5 looks west: it is not in the view.
    assert!(area(&d, HIGH, "seen") + area(&d, HIGH, "cut") < 1e-9);
}

#[test]
fn b028_v3_a_section_that_meets_nothing_and_requests_that_cannot_be_read() {
    let p = project();
    let away = ask(
        &p,
        "view.drawing",
        &json!({"section": {"line": [[100.0, 0.0], [100.0, 5.0]], "depth": 2.0}}),
    );
    assert_eq!(away["ok"]["areas"], json!([]));
    assert!(near(&away["ok"]["ground"][1], 5.0));
    let short = ask(
        &p,
        "view.drawing",
        &json!({"section": {"line": [[1.0, 1.0], [1.0, 1.0]]}}),
    );
    assert_eq!(short["error"]["module"], "core.drawings.no_line", "{short}");
    let none = ask(&p, "view.drawing", &json!({"key": "elevation.Z"}));
    assert_eq!(none["error"]["module"], "core.api.no_view", "{none}");
    let plan = ask(&p, "view.drawing", &json!({"key": "plan.site"}));
    assert_eq!(plan["error"]["module"], "core.api.no_view", "{plan}");
    let neither = ask(&p, "view.drawing", &json!({}));
    assert_eq!(
        neither["error"]["module"], "core.api.bad_request",
        "{neither}"
    );
}

#[test]
fn b028_v10_a_drawing_of_two_hundred_elements_is_quick() {
    // 20 by 10 elements of 4 x 4 m, 6 m apart, up to 8 floors. R15 allows 200 ms for the whole
    // view on the screen; the core's answer alone, in this slow build, must fit in it.
    let mut p = empty();
    for i in 0..200_u32 {
        let (x, y) = (f64::from(i % 20) * 6.0, f64::from(i / 20) * 6.0);
        let id = format!("0193d0000000700080000000{i:08x}");
        block(
            &mut p,
            &id,
            &format!("E{i}"),
            [x, x + 4.0],
            [y, y + 4.0],
            1 + i % 8,
            3.0,
        );
    }
    let start = std::time::Instant::now();
    let d = ask(&p, "view.drawing", &json!({"key": "elevation.south"}));
    let took = start.elapsed();
    println!("200 elements: {took:?}");
    assert!(
        d["ok"]["areas"].as_array().unwrap().len() >= 20,
        "{}",
        d["error"]
    );
    assert!(took.as_millis() < 200, "{took:?}");
}

#[test]
fn b028_v3_the_extent_holds_what_stands_in_the_ground() {
    // "Low" from 3 m under the ground, 3 floors of 3 m: from -3 to 6. "High" at x 30 to 40 stands
    // wholly in the ground, from -6 to -3.
    let mut p = empty();
    for (id, x, base, floors) in [(LOW, 5.0, -3.0, 3), (HIGH, 35.0, -6.0, 1)] {
        let args = json!({"id": id, "parent": "site", "name": id, "footprint": {"box": {
            "centre": [x, 5.0], "width": 10.0, "depth": 10.0, "rotation": 0.0}},
            "floors": floors, "floor_height": 3.0, "base_level": base});
        apply(&mut p, "block.add", 2, &args);
    }
    let d = ask(&p, "view.drawing", &json!({"key": "elevation.south"}));
    let e = &d["ok"]["extent"];
    assert!(near(&e[0][0], 0.0) && near(&e[0][1], -6.0), "{e}");
    assert!(near(&e[1][0], 40.0) && near(&e[1][1], 6.0), "{e}");
    assert!((area(&d, LOW, "seen") - 60.0).abs() < 1e-3);
}

#[test]
fn b028_v7_a_kept_section_is_drawn_by_its_key_with_its_depth() {
    // The line along x = 5 looks west. Low, x 2 to 12, is cut from y 4 to 12: 8 x 6 = 48 m2. Seen 2 m
    // deep only, the wall of a third element at x -1 to 0 is not in it; without a depth it is.
    let mut p = project();
    let far = "0193d0000000700080000000000000a3";
    block(&mut p, far, "Far", [-1.0, 0.0], [20.0, 25.0], 1, 3.0);
    let key = "0193d0000000700080000000000000c1";
    for (depth, seen) in [(json!(2.0), 0.0), (Value::Null, 15.0)] {
        let args = json!({"key": key, "name": "Stair",
            "place": {"section": [[5.0, 0.0], [5.0, 40.0]]}, "settings": {"depth": depth}});
        apply(&mut p, "view.set", 1, &args);
        let d = ask(&p, "view.drawing", &json!({"key": key}));
        assert_eq!(
            (d["ok"]["name"].as_str(), d["ok"]["kind"].as_str()),
            (Some("Stair"), Some("section"))
        );
        assert!((area(&d, LOW, "cut") - 48.0).abs() < 1e-3);
        assert!((area(&d, far, "seen") - seen).abs() < 1e-3, "{depth}");
    }
}

#[test]
fn b028_v7_a_plan_shows_what_its_cut_passes_through() {
    // Low has levels at 0 and 3 and ends at 6; High at 0, 3.5, 7 and 10.5 and ends at 14; the
    // bridge begins at 5 and ends at 8.
    let mut p = project();
    let bridge = "0193d0000000700080000000000000a3";
    let shape =
        json!({"box": {"centre": [10.0, 16.0], "width": 2.0, "depth": 8.0, "rotation": 0.0}});
    apply(
        &mut p,
        "block.add",
        2,
        &json!({"id": bridge, "parent": "site", "name": "Bridge", "footprint": shape,
        "floors": 1, "floor_height": 3.0, "base_level": 5.0}),
    );
    let level = |p: &Project, element: &str, name: &str| {
        let all = ask(p, "children", &json!({"id": element}));
        let all = all["ok"].as_array().unwrap().clone();
        let id = |c: &Value| c["id"].as_str().unwrap().to_string();
        let named = |c: &&Value| {
            ask(p, "object", &json!({"id": id(c)}))["ok"]["parameters"]["name"] == name
        };
        id(all.iter().find(named).unwrap())
    };
    let mut room = |n: u32, element: &str, on: &str, x: f64, y: f64| {
        let id = format!("0193d0000000700080000000000000b{n}");
        let level = level(&p, element, on);
        apply(
            &mut p,
            "space.place",
            1,
            &json!({"id": id, "level": level, "name": id, "type": "study",
            "outline": [[x, y, 0.0], [x + 3.0, y, 0.0], [x + 3.0, y + 3.0, 0.0], [x, y + 3.0, 0.0]]}),
        );
        id
    };
    let low = [
        room(1, LOW, "Ground", 3.0, 5.0),
        room(2, LOW, "Level 1", 3.0, 5.0),
    ];
    let high = [
        room(3, HIGH, "Ground", 9.0, 21.0),
        room(4, HIGH, "Level 1", 9.0, 21.0),
        room(5, HIGH, "Level 2", 9.0, 21.0),
    ];
    let key = |p: &Project, up: f64| {
        let all = ask(p, "views", &Value::Null);
        let all = all["ok"].as_array().unwrap().clone();
        let v = all.iter().find(|v| near(&v["up"], up)).unwrap();
        v["key"].as_str().unwrap().to_string()
    };
    let shows = |p: &Project, key: &str| ask(p, "view.plan", &json!({"key": key}))["ok"].clone();

    // The level at 3 m is cut at 4.2: Low's level 1 and High's level 1, which begins at 3.5.
    let first = key(&p, 3.0);
    let d = shows(&p, &first);
    assert!(near(&d["cut"], 4.2), "{d}");
    assert_eq!(d["rooms"], json!([low[1], high[1]]));
    assert_eq!((&d["below"], &d["above"]), (&json!([]), &json!([bridge])));
    // Cut 0.4 m above its floor, at 3.4: High is still on its ground floor.
    let set = |p: &mut Project, key: &str, settings: Value| {
        apply(p, "view.set", 1, &json!({"key": key, "settings": settings}));
    };
    set(&mut p, &first, json!({"cut_height": 0.4}));
    let d = shows(&p, &first);
    assert!(near(&d["cut"], 3.4) && near(&d["cut_height"], 0.4), "{d}");
    assert_eq!(d["rooms"], json!([low[1], high[0]]));

    // The level at 7 m, cut at 8.2: Low and the bridge lie below; the level beneath on request.
    let second = key(&p, 7.0);
    let d = shows(&p, &second);
    assert_eq!(d["rooms"], json!([high[2]]));
    assert_eq!(
        (&d["below"], &d["above"]),
        (&json!([LOW, bridge]), &json!([]))
    );
    assert_eq!(d["rooms_below"], json!([]));
    set(&mut p, &second, json!({"below": true}));
    assert_eq!(shows(&p, &second)["rooms_below"], json!([high[1]]));

    // The whole site: every element, with the rooms of its lowest level.
    let d = shows(&p, "plan.site");
    assert_eq!(
        (&d["cut"], &d["below"], &d["above"]),
        (&Value::Null, &json!([]), &json!([]))
    );
    assert_eq!(d["rooms"], json!([low[0], high[0]]));
    let none = ask(&p, "view.plan", &json!({"key": "elevation.0"}));
    assert_eq!(none["error"]["module"], "core.api.no_view", "{none}");
}

#[test]
fn b028_v8_a_view_leaves_out_the_layers_it_hides() {
    // From the south "Low" (6 m, x 2 to 12) stands before "High" (14 m, x 8 to 22).
    let mut p = project();
    let screen = "0193d0000000700080000000000000b7";
    apply(
        &mut p,
        "sketch.add",
        1,
        &json!({"id": screen, "parent": "site", "label": "Screen", "target_area": null,
            "shape": {"box": {"centre": [10.0, 2.0], "width": 20.0, "depth": 2.0, "rotation": 0.0,
                "floors": 2, "floor_height": 4.0}}}),
    );
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/rules/sheets/TEST-A.json");
    let sheet: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let attach = json!({"sheet": sheet, "authority": null});
    apply(&mut p, "rules.attach", 1, &attach);
    let key = "elevation.0";
    let keep = |p: &mut Project, layers: Value| {
        apply(
            p,
            "view.set",
            1,
            &json!({"key": key, "settings": {"layers": layers}}),
        );
    };
    let of = |p: &Project| {
        let d = ask(p, "view.drawing", &json!({"key": key}))["ok"].clone();
        let seen = |id: &str| {
            let areas = d["areas"].as_array().unwrap();
            areas
                .iter()
                .any(|a| a["of"] == id && a["state"] != "hidden")
        };
        (
            seen(screen),
            seen(LOW),
            seen(HIGH),
            d["limit"].is_null(),
            d["plot"].is_null(),
        )
    };
    // The screen, 8 m high, covers all of Low.
    assert_eq!(of(&p), (true, false, true, false, false));
    keep(&mut p, json!({"hidden": ["boxes"]}));
    assert_eq!(of(&p), (false, true, true, false, false));
    // A layer above it does the same, and faint is still there.
    keep(&mut p, json!({"hidden": ["sketch"], "faded": ["blocks"]}));
    assert_eq!(of(&p), (false, true, true, false, false));
    keep(&mut p, json!({"hidden": ["site"]}));
    assert_eq!(of(&p), (true, false, true, true, true));
    // Alone wins over hidden.
    keep(&mut p, json!({"solo": "blocks", "hidden": ["blocks"]}));
    assert_eq!(of(&p), (false, true, true, true, true));
}

#[test]
fn b028_v8_the_locks_and_the_sets_of_layers_are_asked_for() {
    let mut p = project();
    let layers = |p: &Project| ask(p, "layers", &Value::Null)["ok"].clone();
    assert_eq!(layers(&p), json!({"locked": [], "sets": []}));
    apply(
        &mut p,
        "layer.lock",
        1,
        &json!({"layer": "rooms", "locked": true}),
    );
    apply(
        &mut p,
        "layer.keep_set",
        1,
        &json!({"name": "Only the elements", "states": {"solo": "blocks"}}),
    );
    assert_eq!(
        layers(&p),
        json!({"locked": ["rooms"], "sets": [{"name": "Only the elements", "states": {"solo": "blocks"}}]})
    );
}

#[test]
fn b028_v7_a_level_added_by_hand_counts_from_its_element() {
    // "Raised" begins at 5 m and is one floor of 3 m high. A level added by hand at 1 m above its
    // base stands at 6 m; its plan is cut 1.2 m higher, at 7.2 m, through the element (5 to 8 m).
    let mut p = project();
    let raised = "0193d0000000700080000000000000a4";
    let shape =
        json!({"box": {"centre": [25.0, 8.0], "width": 6.0, "depth": 6.0, "rotation": 0.0}});
    apply(
        &mut p,
        "block.add",
        2,
        &json!({"id": raised, "parent": "site", "name": "Raised", "footprint": shape,
        "floors": 1, "floor_height": 3.0, "base_level": 5.0}),
    );
    let gallery = "0193d0000000700080000000000000c1";
    apply(
        &mut p,
        "level.add",
        1,
        &json!({"id": gallery, "parent": raised, "name": "Gallery", "elevation": 1.0}),
    );
    apply(
        &mut p,
        "space.place",
        1,
        &json!({"id": ROOM, "level": gallery, "name": "Loft", "type": "study",
        "outline": [[23.0, 6.0, 0.0], [26.0, 6.0, 0.0], [26.0, 9.0, 0.0], [23.0, 9.0, 0.0]]}),
    );
    let all = ask(&p, "views", &Value::Null);
    let views = all["ok"].as_array().unwrap();
    let plan = views.iter().find(|v| v["name"] == "Gallery").unwrap();
    assert!(near(&plan["up"], 6.0), "{plan}");
    let shows = ask(&p, "view.plan", &json!({"key": plan["key"]}))["ok"].clone();
    assert!(near(&shows["cut"], 7.2), "{shows}");
    assert_eq!(shows["rooms"], json!([ROOM]), "{shows}");
    assert!(!shows["above"].as_array().unwrap().contains(&json!(raised)));
    // In a section through it the room stands on 6 m and is as high as its floor, 3 m.
    let line = json!({"section": {"line": [[20.0, 7.0], [30.0, 7.0]], "depth": null}});
    let d = ask(&p, "view.drawing", &line);
    let room = &d["ok"]["rooms"][0];
    assert!(
        near(&room["from"][1], 6.0) && near(&room["to"][1], 9.0),
        "{d}"
    );
}

#[test]
fn b028_v7_the_plan_of_a_level_near_the_top_of_its_element_shows_its_rooms() {
    // "House" is one floor of 3 m on the ground. A level at 2 m is cut at 3.2 m, above it.
    let mut p = project();
    let (house, loft) = (
        "0193d0000000700080000000000000a5",
        "0193d0000000700080000000000000c2",
    );
    let shape =
        json!({"box": {"centre": [25.0, 8.0], "width": 6.0, "depth": 6.0, "rotation": 0.0}});
    apply(
        &mut p,
        "block.add",
        2,
        &json!({"id": house, "parent": "site", "name": "House", "footprint": shape,
        "floors": 1, "floor_height": 3.0, "base_level": 0.0}),
    );
    apply(
        &mut p,
        "level.add",
        1,
        &json!({"id": loft, "parent": house, "name": "Loft", "elevation": 2.0}),
    );
    apply(
        &mut p,
        "space.place",
        1,
        &json!({"id": ROOM, "level": loft, "name": "Store", "type": "study",
        "outline": [[23.0, 6.0, 0.0], [26.0, 6.0, 0.0], [26.0, 9.0, 0.0], [23.0, 9.0, 0.0]]}),
    );
    let shows = ask(&p, "view.plan", &json!({"key": format!("plan.{loft}")}))["ok"].clone();
    assert!(near(&shows["cut"], 3.2), "{shows}");
    assert_eq!(shows["rooms"], json!([ROOM]), "{shows}");
}
