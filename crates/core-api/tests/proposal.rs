//! B0.27 T6 (R17, V9): `proposal.shapes` describes a design in shapes and figures, and
//! `proposal.difference` sets it beside the design it is asked of. The first is asked of the
//! agent's option, the second of the design on the screen.
//!
//! The plot is 30 × 40 m = 1,200 m². TEST-A allows 480 m² of coverage, 1,800 m² of floor area
//! and 15 m of height, inside setbacks of 6 m in front and 3 m elsewhere.

use core_api::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";
const HOUSE: &str = "0193d00000007000800000000000001e";
const TOWER: &str = "0193d00000007000800000000000001f";
const SKETCH: &str = "0193d000000070008000000000000020";
const LEVEL: &str = "0193d00000007000800000000000002e";
const ROOM: &str = "0193d00000007000800000000000003e";

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

fn ask(p: &Project, name: &str, args: &Value) -> Value {
    let a = parse(&p.query(&json!({"name": name, "args": args}).to_string()));
    a.get("ok")
        .cloned()
        .unwrap_or_else(|| panic!("{name}: {a}"))
}

fn apply(p: &mut Project, name: &str, version: u32, args: Value) {
    let r = json!({"command": {"name": name, "version": version, "args": args},
        "author": {"person": A}, "time": 1});
    let answer = parse(&p.apply(&r.to_string()));
    assert!(answer.get("ok").is_some(), "{name}: {answer}");
}

/// A plot with the test bye-law, front to the south.
fn site() -> Project {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let side = json!({"role": "side", "road_width": null});
    apply(
        &mut p,
        "site.set_plot",
        1,
        json!({"outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front", "road_width": 12.0}, side, {"role": "rear", "road_width": null}, side]}),
    );
    let sheet = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/rules/sheets/TEST-A.json");
    apply(
        &mut p,
        "rules.attach",
        3,
        json!({"sheet": parse(&std::fs::read_to_string(sheet).unwrap()), "authority": null}),
    );
    p
}

fn block(p: &mut Project, id: &str, name: &str, centre: [f64; 2], size: [f64; 2], floors: u32) {
    apply(
        p,
        "block.add",
        1,
        json!({"id": id, "parent": "site", "name": name,
            "footprint": {"box": {"centre": centre, "width": size[0], "depth": size[1], "rotation": 0.0}},
            "floors": floors, "floor_height": 3.0, "base_level": 0.0}),
    );
}

/// One house of 10 × 10 m on 3 floors: 100 m² of ground, 300 m² of floors, 9 m high.
fn present() -> Project {
    let mut p = site();
    block(&mut p, HOUSE, "House", [15.0, 20.0], [10.0, 10.0], 3);
    p
}

fn difference(now: &Project, proposed: &Project) -> Value {
    let shapes = ask(proposed, "proposal.shapes", &json!({}));
    ask(now, "proposal.difference", &json!({"proposal": shapes}))
}

fn change<'a>(d: &'a Value, id: &str) -> &'a Value {
    d["changes"]
        .as_array()
        .unwrap()
        .iter()
        .find(|c| c["element"]["id"] == id)
        .unwrap_or_else(|| panic!("{id} in {d}"))
}

#[test]
fn the_shapes_are_those_of_the_design_with_its_figures() {
    let shapes = ask(&present(), "proposal.shapes", &json!({}));
    let house = &shapes["elements"][0];
    assert_eq!(shapes["elements"].as_array().unwrap().len(), 1);
    assert_eq!(
        (&house["id"], &house["name"], &house["kind"]),
        (&json!(HOUSE), &json!("House"), &json!("block"))
    );
    assert_eq!(
        house["rings"],
        json!([[[10.0, 15.0], [20.0, 15.0], [20.0, 25.0], [10.0, 25.0]]])
    );
    assert_eq!(
        (&house["base"], &house["height"]),
        (&json!(0.0), &json!(9.0))
    );
    assert_eq!(house["floors"], 3);
    // Four edges on the ground, at two floors and at the roof, and four upright ones.
    assert_eq!(house["lines"].as_array().unwrap().len(), 20);
    // Two triangles for each of the four sides, the roof and the underside.
    let faces = house["faces"].as_array().unwrap();
    assert_eq!(faces.len(), 12);
    for t in faces {
        for p in t.as_array().unwrap().chunks(3) {
            let [x, y, z] = [0, 1, 2].map(|i| p[i].as_f64().unwrap());
            assert!(
                [10.0, 20.0].contains(&x) && [15.0, 25.0].contains(&y),
                "{t}"
            );
            assert!([0.0, 9.0].contains(&z), "{t}");
        }
    }
    assert_eq!(
        shapes["figures"],
        json!({"elements": 1, "floor_area": 300.0, "coverage": 100.0, "height": 9.0})
    );
}

#[test]
fn a_design_beside_itself_has_no_change() {
    let d = difference(&present(), &present());
    assert_eq!(d["changes"], json!([]));
    assert_eq!(d["before"], d["after"]);
}

#[test]
fn what_is_new_changed_and_taken_away_is_told_apart() {
    let now = present();
    // The house one floor higher, and a tower beside it.
    let mut next = present();
    apply(
        &mut next,
        "object.set_parameter",
        1,
        json!({"id": HOUSE, "name": "floors", "value": 4}),
    );
    block(&mut next, TOWER, "Tower", [15.0, 32.0], [6.0, 6.0], 2);
    let d = difference(&now, &next);
    assert_eq!(d["changes"].as_array().unwrap().len(), 2);
    let house = change(&d, HOUSE);
    assert_eq!(house["change"], "changed");
    assert_eq!(house["element"]["floors"], 4);
    assert_eq!(change(&d, TOWER)["change"], "added");
    // 300 m² now; 400 + 2 × 36 = 472 m² then; 100 + 36 = 136 m² of ground.
    assert_eq!(
        (&d["before"], &d["after"]),
        (
            &json!({"elements": 1, "floor_area": 300.0, "coverage": 100.0, "height": 9.0}),
            &json!({"elements": 2, "floor_area": 472.0, "coverage": 136.0, "height": 12.0})
        )
    );
    // The other way round the tower goes: it is drawn as it stands now.
    let back = difference(&next, &now);
    let gone = change(&back, TOWER);
    assert_eq!(gone["change"], "removed");
    assert_eq!(gone["element"]["name"], "Tower");
}

#[test]
fn a_new_name_alone_is_no_change_of_the_shape() {
    let mut next = site();
    block(&mut next, HOUSE, "Villa", [15.0, 20.0], [10.0, 10.0], 3);
    assert_eq!(difference(&present(), &next)["changes"], json!([]));
}

#[test]
fn a_move_within_the_tolerance_is_no_change_and_a_centimetre_is() {
    for (by, changes) in [(1e-9, 0), (0.01, 1)] {
        let mut next = site();
        block(
            &mut next,
            HOUSE,
            "House",
            [15.0 + by, 20.0],
            [10.0, 10.0],
            3,
        );
        let d = difference(&present(), &next);
        assert_eq!(d["changes"].as_array().unwrap().len(), changes, "{by}");
    }
}

#[test]
fn a_room_and_a_sketch_are_among_the_shapes() {
    let mut next = present();
    apply(
        &mut next,
        "level.add",
        1,
        json!({"id": LEVEL, "parent": HOUSE, "name": "Attic", "elevation": 6.0}),
    );
    apply(
        &mut next,
        "space.place",
        1,
        json!({"id": ROOM, "level": LEVEL, "name": "Study", "type": "bedroom",
            "outline": [[11.0, 16.0, 0.0], [15.0, 16.0, 0.0], [15.0, 19.0, 0.0], [11.0, 19.0, 0.0]]}),
    );
    apply(
        &mut next,
        "sketch.add",
        1,
        json!({"id": SKETCH, "parent": "site", "label": "Court",
            "shape": {"bubble": {"centre": [15.0, 34.0], "area": 20.0}}}),
    );
    let d = difference(&present(), &next);
    let room = &change(&d, ROOM)["element"];
    assert_eq!(
        (&room["kind"], &room["name"]),
        (&json!("space"), &json!("Study"))
    );
    // A room is flat, on its level.
    assert_eq!((&room["base"], &room["height"]), (&json!(6.0), &json!(0.0)));
    assert_eq!(room["faces"], json!([]));
    let court = &change(&d, SKETCH)["element"];
    assert_eq!(court["kind"], "sketch");
    assert!(court["rings"][0].as_array().unwrap().len() > 8, "{court}");
}

#[test]
fn a_proposal_that_is_none_is_refused() {
    let p = present();
    let a = parse(&p.query(
        &json!({"name": "proposal.difference", "args": {"proposal": {"elements": 3}}}).to_string(),
    ));
    assert!(a["error"]["message"].as_str().is_some(), "{a}");
}
