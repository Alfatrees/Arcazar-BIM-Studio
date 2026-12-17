//! B0.12 module D: the template list and the relationships through the entry point. Expected
//! values come from the files: ten templates in `crates/model/catalogue/templates/`, house-3bed
//! labelled "House, 3 bedrooms, two storeys"; kitchen and dining adjacent in
//! `crates/model/catalogue/spaces/adjacency.json`.

use core_api::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";

fn ok(text: &str) -> Value {
    let v: Value = serde_json::from_str(text).unwrap();
    assert!(v.get("ok").is_some(), "{v}");
    v["ok"].clone()
}

fn relation(list: &Value, a: &str, b: &str) -> String {
    list.as_array()
        .unwrap()
        .iter()
        .find(|r| (r["a"] == a && r["b"] == b) || (r["a"] == b && r["b"] == a))
        .map(|r| r["relation"].as_str().unwrap().to_string())
        .unwrap_or_default()
}

#[test]
fn the_template_list_has_the_ten_standard_templates() {
    let p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let list = ok(&p.query(&json!({"name": "templates"}).to_string()));
    let list = list.as_array().unwrap();
    assert_eq!(list.len(), 10);
    let house = list.iter().find(|t| t["template"] == "house-3bed").unwrap();
    assert_eq!(house["label"], "House, 3 bedrooms, two storeys");
    assert_eq!(house["grid_range"], "residential");
}

/// B0.18 T10 (R4, R13): the space-type list the Room list's "Add room" offers. Expected values
/// from the files of `crates/model/catalogue/spaces/types/`: 70 types in all (common 11,
/// education 4, healthcare 5, hospitality 3, office 14, residential 32, retail 1); `study` is
/// labelled "Study or home office". The list is in the order of the labels.
#[test]
fn the_space_type_list_has_every_type_of_the_library_by_label() {
    let p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let list = ok(&p.query(&json!({"name": "space_types"}).to_string()));
    let list = list.as_array().unwrap();
    assert_eq!(list.len(), 70);
    let study = list.iter().find(|t| t["type"] == "study").unwrap();
    assert_eq!(study["label"], "Study or home office");
    let labels: Vec<&str> = list.iter().map(|t| t["label"].as_str().unwrap()).collect();
    let mut sorted = labels.clone();
    sorted.sort_unstable();
    assert_eq!(labels, sorted);
}

#[test]
fn relations_start_from_the_library_and_show_the_project_s_change() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let list = ok(&p.query(&json!({"name": "relations"}).to_string()));
    assert_eq!(relation(&list, "kitchen", "dining"), "adjacent");
    ok(&p.apply(
        &json!({
            "command": {"name": "adjacency.set", "version": 1,
                "args": {"a": "kitchen", "b": "dining", "relation": "apart"}},
            "author": {"person": A},
            "time": 1
        })
        .to_string(),
    ));
    let list = ok(&p.query(&json!({"name": "relations"}).to_string()));
    assert_eq!(relation(&list, "kitchen", "dining"), "apart");
}

fn apply(p: &mut Project, command: Value, time: u64) {
    ok(&p.apply(&json!({"command": command, "author": {"person": A}, "time": time}).to_string()));
}

#[test]
fn b018_grid_start_and_own_row_totals_through_the_entry_point() {
    // B0.18 T2 (R6, R7): the read-outs the screen asks. A block from (1, 1) to (21, 26).
    let block = "0193c000000070008000000000000001";
    let level = "0193c000000070008000000000000002";
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    apply(
        &mut p,
        json!({"name": "block.add", "version": 1, "args": {"id": block, "parent": "site",
            "name": "Block", "footprint": {"box": {"centre": [11.0, 13.5], "width": 20.0,
            "depth": 25.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0,
            "base_level": 0.0}}),
        1,
    );
    // 0.224 m off the corner (1, 1): the grid starts at the corner.
    let g = ok(&p.query(
        &json!({"name": "grid.start", "args": {"block": block, "at": [1.2, 1.1]}}).to_string(),
    ));
    assert!((g["at"][0].as_f64().unwrap() - 1.0).abs() < 0.001, "{g}");
    assert!((g["at"][1].as_f64().unwrap() - 1.0).abs() < 0.001, "{g}");
    assert_eq!(g["to"], "the corner of the block");
    // Not a block: refused with a planning code.
    let e: Value = serde_json::from_str(&p.query(
        &json!({"name": "grid.start", "args": {"block": level, "at": [1.0, 1.0]}}).to_string(),
    ))
    .unwrap();
    assert!(e.get("error").is_some(), "{e}");
    // An own Study row of 12 m² × 2 = 24 m² required, one Study of 3.6 × 3.4 = 12.24 m² drawn.
    apply(
        &mut p,
        json!({"name": "level.add", "version": 1, "args": {"id": level, "parent": block,
            "name": "Ground", "elevation": 0.0}}),
        2,
    );
    apply(
        &mut p,
        json!({"name": "programme.set", "version": 1, "args": {"programme": {"circulation": 0.3,
            "rows": [{"name": "Study", "type": "study", "count": 2, "size": {"area": 12.0}}]}}}),
        3,
    );
    apply(
        &mut p,
        json!({"name": "space.place", "version": 1, "args": {"id": "0193c000000070008000000000000010",
            "level": level, "type": "study", "name": "Study", "outline": [[2.0, 2.0, 0.0],
            [5.6, 2.0, 0.0], [5.6, 5.4, 0.0], [2.0, 5.4, 0.0]]}}),
        4,
    );
    let t = ok(&p.query(&json!({"name": "programme.totals"}).to_string()));
    let row = &t["totals"]["rows"][0];
    assert_eq!(row["name"], "Study");
    assert!((row["area"].as_f64().unwrap() - 24.0).abs() < 0.01, "{t}");
    assert!(
        (row["placed"].as_f64().unwrap() - 12.24).abs() < 0.01,
        "{t}"
    );
}

#[test]
fn b018_snap_move_through_the_entry_point() {
    // B0.18 T22 (fault C6): a grid given in full from (0, 0), bays 4.2 across and 3.6 along;
    // 0.23 m walls put the faces along at 3.715 and 7.085 (and 7.315). A room 3.97 by 3.37 m
    // dragged to y 3.915 to 7.285 goes back −0.2 m (both edges seated) rather than +0.03 m
    // (one); its x edges, 4.315 and 8.285, are on faces already: no travel across.
    let p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let outline = [
        [4.315, 3.915, 0.0],
        [8.285, 3.915, 0.0],
        [8.285, 7.285, 0.0],
        [4.315, 7.285, 0.0],
    ];
    let m = ok(&p.query(
        &json!({"name": "planning.snap_move", "args": {
            "layout": {"spaces": []},
            "grid": {"origin": [0.0, 0.0], "across": [4.2, 4.2, 4.2], "along": [3.6, 3.6, 3.6]},
            "outline": outline, "across": [0, 1, 2, 3], "along": [0, 1, 2, 3]}})
        .to_string(),
    ));
    assert!((m["along"].as_f64().unwrap() + 0.2).abs() < 1e-9, "{m}");
    assert!(m["across"].as_f64().unwrap().abs() < 1e-9, "{m}");
}
