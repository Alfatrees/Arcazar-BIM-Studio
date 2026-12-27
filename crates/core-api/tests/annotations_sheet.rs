//! B0.24 point 13, `core.api`: the question `annotations.sheet` and the project's drawing scale
//! (R26, R27, R29). The plot is 30 × 40 m; element A1 is 10 × 20 m about (15, 20), so its
//! outline runs from (10, 10) to (20, 30). By hand: 40 m at 1:100 is 400 mm, all that
//! the sheet has, so 1:100 is proposed; text of 2.5 mm is 0.25 m high on the site.

use core_api::Project;
use serde_json::{Value, json};

const A1: &str = "0193d0000000700080000000000000a1";
const ROOM: &str = "0193d0000000700080000000000000b1";
const GRID: &str = "0193d0000000700080000000000000c1";

fn parse(s: &str) -> Value {
    serde_json::from_str(s).unwrap()
}

fn send(p: &mut Project, name: &str, version: u32, args: Value) -> Value {
    let command = json!({"name": name, "version": version, "args": args});
    let author = json!({"person": "0193d000000070008000000000000003"});
    parse(&p.apply(&json!({"command": command, "author": author, "time": 1}).to_string()))
}

fn apply(p: &mut Project, name: &str, version: u32, args: Value) -> Value {
    let a = send(p, name, version, args);
    assert!(a.get("ok").is_some(), "{a}");
    a["ok"].clone()
}

fn ask(p: &Project, name: &str, args: &Value) -> Value {
    parse(&p.query(&json!({"name": name, "args": args}).to_string()))
}

fn empty() -> Project {
    let ids = json!({"project": "0193d000000070008000000000000001",
                     "option": "0193d000000070008000000000000002"});
    Project::open(&ids.to_string()).unwrap()
}

fn plot(p: &mut Project, outline: &[[f64; 2]]) {
    let ring: Vec<Value> = outline.iter().map(|[x, y]| json!([x, y, 0.0])).collect();
    let edges: Vec<Value> = (0..outline.len())
        .map(|i| json!({"role": if i == 0 { "front" } else { "side" }, "road_width": null}))
        .collect();
    apply(
        p,
        "site.set_plot",
        1,
        json!({"outline": ring, "edges": edges}),
    );
}

fn house() -> Project {
    let mut p = empty();
    plot(
        &mut p,
        &[[0.0, 0.0], [30.0, 0.0], [30.0, 40.0], [0.0, 40.0]],
    );
    let foot =
        json!({"box": {"centre": [15.0, 20.0], "width": 10.0, "depth": 20.0, "rotation": 0.0}});
    apply(
        &mut p,
        "block.add",
        2,
        json!({"id": A1, "parent": "site", "name": "Tower one", "footprint": foot,
               "floors": 1, "floor_height": 3.0, "base_level": 0.0}),
    );
    p
}

fn room(p: &mut Project, name: &str, outline: &[[f64; 2]]) {
    let level = ask(p, "children", &json!({"id": A1}))["ok"][0]["id"].clone();
    let ring: Vec<Value> = outline.iter().map(|[x, y]| json!([x, y, 0.0])).collect();
    apply(
        p,
        "space.place",
        1,
        json!({"id": ROOM, "level": level, "type": "living_room", "name": name, "outline": ring}),
    );
}

fn args(text_mm: f64) -> Value {
    json!({
        "text_mm": text_mm, "name_widths": {}, "figure_widths": {}, "items": [A1, ROOM],
        "grids": [GRID],
        "show": {"names": true, "sizes": true, "areas": false, "heights": false, "sides": true,
                 "plot": true, "envelope": true, "setbacks": true, "ratios": false}
    })
}

/// Asks, says each letter is 0.8 wide, and asks again, as the screen does.
fn text(p: &Project, mut args: Value) -> Value {
    let first = ask(p, "annotations.sheet", &args);
    for (asked, given) in [
        ("unmeasured_names", "name_widths"),
        ("unmeasured_figures", "figure_widths"),
    ] {
        for t in first["ok"][asked].as_array().unwrap() {
            let t = t.as_str().unwrap();
            #[allow(clippy::cast_precision_loss)]
            let w = 0.8 * t.chars().count() as f64;
            args[given][t] = json!(w);
        }
    }
    let a = ask(p, "annotations.sheet", &args);
    assert_eq!(a["ok"]["unmeasured_names"], json!([]), "{a}");
    assert_eq!(a["ok"]["unmeasured_figures"], json!([]), "{a}");
    a["ok"].clone()
}

fn of<'a>(a: &'a Value, item: &str) -> &'a Value {
    let l = a["labels"].as_array().unwrap();
    l.iter()
        .find(|l| l["item"] == item)
        .unwrap_or_else(|| panic!("no label for {item}: {a}"))
}

fn near(v: &Value, to: f64) {
    assert!((v.as_f64().unwrap() - to).abs() < 1e-9, "{v} is not {to}");
}

#[test]
fn r26_the_scale_is_proposed_from_the_plot_until_a_person_chooses_one() {
    let scale = |p: &Project| {
        let a = ask(p, "annotations.sheet", &args(2.5));
        (a["ok"]["scale"].clone(), a["ok"]["proposed"].clone())
    };
    let mut p = empty();
    assert_eq!(scale(&p), (json!(100), json!(true)), "without a plot");
    // The longer side on paper: 40 m at 1:100 is 400 mm; 80 m is 400 mm at 1:200; 100 m is
    // 200 mm at 1:500; 5 km is 1000 mm even at 1:5000, the last there is. The depth is 30 m.
    for (long, n) in [(40.0, 100), (80.0, 200), (100.0, 500), (5000.0, 5000)] {
        plot(
            &mut p,
            &[[0.0, 0.0], [long, 0.0], [long, 30.0], [0.0, 30.0]],
        );
        assert_eq!(scale(&p), (json!(n), json!(true)), "{long} m");
    }
    let before = ask(&p, "project", &json!({}));
    assert!(before["ok"].get("drawing_scale").is_none(), "{before}");
    apply(
        &mut p,
        "project.set_drawing_scale",
        1,
        json!({"scale": 200}),
    );
    assert_eq!(scale(&p), (json!(200), json!(false)));
    let undone = p.undo(
        &json!({"author": {"person": "0193d000000070008000000000000003"}, "time": 2}).to_string(),
    );
    assert!(parse(&undone).get("ok").is_some(), "{undone}");
    assert_eq!(ask(&p, "project", &json!({})), before, "nothing is left");
    apply(&mut p, "project.set_drawing_scale", 1, json!({"scale": 50}));
    apply(
        &mut p,
        "project.set_drawing_scale",
        1,
        json!({"scale": null}),
    );
    assert_eq!(scale(&p), (json!(5000), json!(true)));
    for bad in [json!(9), json!(50_001), json!(-1), json!(100.5)] {
        let a = send(
            &mut p,
            "project.set_drawing_scale",
            1,
            json!({"scale": bad}),
        );
        assert!(a.get("error").is_some(), "{bad}: {a}");
    }
}

#[test]
fn r26_the_text_has_a_height_in_metres_and_the_scale_changes_it() {
    let mut p = house();
    room(
        &mut p,
        "Living room",
        &[[10.5, 11.0], [15.5, 11.0], [15.5, 18.0], [10.5, 18.0]],
    );
    let a = text(&p, args(2.5));
    near(&a["height"], 0.25);
    let l = of(&a, ROOM);
    assert_eq!(l["name"], json!(["LIVING ROOM"]));
    assert_eq!(l["figures"], json!(["5.00 m × 7.00 m"]));
    near(&l["height"], 0.25);
    near(&l["at"][0], 13.0);
    near(&l["at"][1], 14.5);
    // Two lines: (1.75 + 1 + 0.7) × 0.25 m; the figure has 15 letters: (12 + 0.7) × 0.25 m.
    near(&l["size"][0], 3.175);
    near(&l["size"][1], 0.8625);
    // At 5 mm neither the figure, 6.35 m wide, nor the name fits on one line; at 3.5 mm the
    // figure, 4.445 m wide, does.
    near(&of(&text(&p, args(5.0)), ROOM)["height"], 0.35);
    apply(&mut p, "project.set_drawing_scale", 1, json!({"scale": 50}));
    near(&of(&text(&p, args(2.5)), ROOM)["height"], 0.125);
}

#[test]
fn a_room_that_is_no_rectangle_shows_its_area_and_feet_are_feet() {
    let mut p = house();
    // An L of 5 × 7 m less 2 × 3 m: 29 m².
    let l_shape = [
        [10.5, 11.0],
        [15.5, 11.0],
        [15.5, 15.0],
        [13.5, 15.0],
        [13.5, 18.0],
        [10.5, 18.0],
    ];
    room(&mut p, "Hall", &l_shape);
    assert_eq!(
        of(&text(&p, args(2.5)), ROOM)["figures"],
        json!(["29.00 m²"])
    );
    apply(
        &mut p,
        "project.set_info",
        1,
        json!({"name": "Feet", "units": "ft",
               "number_format": {"decimals": 2, "grouping": "international"}}),
    );
    // 30 m ÷ 0.3048 = 98.4252 ft = 98′-5 1/8″ (0.4252 × 12 = 5.102 in).
    assert_eq!(
        of(&text(&p, args(2.5)), "plot.edge.1")["figures"],
        json!(["98′-5 1/8″"])
    );
}

#[test]
fn r29_a_side_has_its_letter_its_front_and_its_length_along_it_and_outside() {
    let a = text(&house(), args(2.5));
    let front = of(&a, "plot.edge.1");
    assert_eq!(front["name"], json!(["A FRONT"]));
    assert_eq!(front["figures"], json!(["30.00 m"]));
    near(&front["angle"], 0.0);
    assert!(front["at"][1].as_f64().unwrap() < 0.0);
    let right = of(&a, "plot.edge.2");
    assert_eq!(right["name"], json!(["B"]));
    near(&right["angle"], 90.0);
    assert!(right["at"][0].as_f64().unwrap() > 30.0);
    near(&of(&a, "plot.edge.3")["angle"], 0.0);
    near(&of(&a, "plot.edge.4")["angle"], 90.0);
}

#[test]
fn r29_a_curved_side_is_named_along_its_chord_outside_its_curve() {
    let mut p = house();
    let sides = |n: usize| -> Vec<Value> {
        (0..n)
            .map(|_| json!({"role": "side", "road_width": null}))
            .collect()
    };
    // The front bulges out by 0.3 × 15 = 4.5 m; then a round plot of 30 m across.
    for (outline, front, out) in [
        (
            json!([
                [0.0, 0.0, 0.3],
                [30.0, 0.0, 0.0],
                [30.0, 40.0, 0.0],
                [0.0, 40.0, 0.0]
            ]),
            0.0,
            -4.5,
        ),
        (json!([[0.0, 0.0, 1.0], [30.0, 0.0, 1.0]]), 0.0, -15.0),
    ] {
        let n = outline.as_array().unwrap().len();
        apply(
            &mut p,
            "site.set_plot",
            1,
            json!({"outline": outline, "edges": sides(n)}),
        );
        let a = text(&p, args(2.5));
        assert_eq!(a["left_out"], json!(0), "{a}");
        let l = of(&a, "plot.edge.1");
        assert_eq!(l["marker"], Value::Null);
        near(&l["angle"], front);
        near(&l["at"][0], 15.0);
        assert!(l["at"][1].as_f64().unwrap() < out, "{l}");
    }
}

#[test]
fn b027_a_side_of_two_edges_is_named_once_with_its_whole_length() {
    let mut p = house();
    let outline = json!([
        [0.0, 0.0, 0.0],
        [20.0, 0.0, 0.0],
        [30.0, 0.0, 0.0],
        [30.0, 40.0, 0.0],
        [0.0, 40.0, 0.0]
    ]);
    let mut edges = vec![json!({"role": "side", "road_width": null}); 5];
    edges[3]["role"] = json!("front");
    apply(
        &mut p,
        "site.set_plot",
        1,
        json!({"outline": outline, "edges": edges}),
    );
    let a = text(&p, args(2.5));
    let said = |id: &str| of(&a, id)["name"].clone();
    // A at the front, at the top, then on anticlockwise.
    assert_eq!(said("plot.edge.4"), json!(["A FRONT"]));
    assert_eq!(said("plot.edge.5"), json!(["B"]));
    let c = of(&a, "plot.edge.1");
    assert_eq!(
        (&c["name"], &c["figures"]),
        (&json!(["C"]), &json!(["30.00 m"]))
    );
    near(&c["at"][0], 15.0);
    let all = a["labels"].as_array().unwrap();
    assert!(all.iter().all(|l| l["item"] != "plot.edge.2"), "{a}");
}

#[test]
fn one_word_without_width_does_not_take_the_other_labels() {
    let mut p = house();
    apply(
        &mut p,
        "object.set_parameter",
        1,
        json!({"id": A1, "name": "name", "value": "Tower \u{200b} one"}),
    );
    let mut a = args(2.5);
    a["name_widths"]["\u{200b}"] = json!(0.0);
    a["name_widths"]["TOWER"] = json!(1e308);
    let a = text(&p, a);
    assert_eq!(of(&a, "plot.edge.1")["figures"], json!(["30.00 m"]));
}

#[test]
fn a_grids_bubbles_touch_the_ends_of_their_lines_and_no_label_covers_them() {
    let mut p = house();
    apply(
        &mut p,
        "grid.set",
        1,
        json!({"id": GRID, "block": A1, "origin": [10.0, 10.0], "across": [5.0, 5.0], "along": [20.0]}),
    );
    let a = text(&p, args(2.5));
    let r = a["bubble_radius"].as_f64().unwrap();
    near(&a["bubble_radius"], 0.375);
    let bubbles = a["bubbles"].as_array().unwrap();
    // Three lines across and two along, a bubble at each end.
    assert_eq!(bubbles.len(), 10);
    let lines = ask(&p, "grid", &json!({"id": GRID}))["ok"]["lines"].clone();
    let at = |v: &Value, k: usize| v[k].as_f64().unwrap();
    let ends: Vec<Value> = lines
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|l| [l["start"].clone(), l["end"].clone()])
        .collect();
    for b in bubbles {
        let to = |e: &Value| (at(&b["at"], 0) - at(e, 0)).hypot(at(&b["at"], 1) - at(e, 1));
        assert!(ends.iter().any(|e| (to(e) - r).abs() < 1e-9), "{b}");
        for l in a["labels"].as_array().unwrap() {
            // An upright label's box is as wide as it is high.
            let upright = l["angle"] == json!(90.0);
            assert!(upright || l["angle"] == json!(0.0), "{l}");
            let clear = (0..2).any(|k| {
                let size = at(&l["size"], if upright { 1 - k } else { k });
                (at(&l["at"], k) - at(&b["at"], k)).abs() >= size / 2.0 + r - 1e-6
            });
            assert!(clear, "{l} over {b}");
        }
    }
}

#[test]
fn a_height_that_is_none_of_a_sheets_and_a_width_that_is_no_size_are_refused() {
    let p = house();
    for bad in [0.0, 3.0, -2.5, 250.0] {
        let a = ask(&p, "annotations.sheet", &args(bad));
        assert_eq!(a["error"]["module"], json!("core.api.bad_request"), "{a}");
    }
    let mut a = args(2.5);
    a["name_widths"]["TOWER"] = json!(-1.0);
    let a = ask(&p, "annotations.sheet", &a);
    assert_eq!(a["error"]["module"], json!("core.api.bad_request"), "{a}");
}

#[test]
fn b028_r9_a_view_with_a_scale_of_its_own_has_its_text_at_that_scale() {
    let p = empty();
    let mut own = args(2.5);
    own["scale"] = json!(200);
    let a = ask(&p, "annotations.sheet", &own);
    assert_eq!(
        (&a["ok"]["scale"], &a["ok"]["proposed"]),
        (&json!(200), &json!(false))
    );
    // The project's stands beside it, for the views without their own.
    assert_eq!(
        (&a["ok"]["project_scale"], &a["ok"]["project_proposed"]),
        (&json!(100), &json!(true))
    );
    // 2.5 mm at 1:200.
    near(&a["ok"]["height"], 0.5);
    let project = ask(&p, "annotations.sheet", &args(2.5));
    assert_eq!(project["ok"]["scale"], json!(100), "the project's stays");
    own["scale"] = json!(5);
    let none = ask(&p, "annotations.sheet", &own);
    assert_eq!(none["error"]["module"], "core.api.bad_request", "{none}");
}
