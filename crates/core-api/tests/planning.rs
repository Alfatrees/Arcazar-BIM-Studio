//! B0.12 module D: the template list and the relationships through the entry point. Expected
//! values come from the files: ten templates in `crates/core-model/catalogue/templates/`, house-3bed
//! labelled "House, 3 bedrooms, two storeys"; kitchen and dining adjacent in
//! `crates/core-model/catalogue/spaces/adjacency.json`.

use core_api::Project;
use model::planning::LayoutIn;
use model::{Author, Body, BranchId, Bundle, Context, PersonId, ProjectId, Session};
use serde_json::{Value, json};
use std::cell::RefCell;
use std::path::PathBuf;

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
/// from the files of `crates/core-model/catalogue/spaces/types/`: 70 types in all (common 11,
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

/// A command applied through the entry point, and each level that then holds a room recorded
/// for `core.graph`'s check V14 (B0.14 T9), as the model's planning tests record theirs.
fn apply(p: &mut Project, command: Value, time: u64) {
    ok(&p.apply(&json!({"command": command, "author": {"person": A}, "time": time}).to_string()));
    MIRROR.with(|m| {
        let mut m = m.borrow_mut();
        let s = m.get_or_insert_with(|| {
            Session::new(
                ProjectId::parse(P).unwrap(),
                BranchId::parse(O).unwrap(),
                Bundle::standard(),
            )
        });
        let person = Author::person(PersonId::parse(A).unwrap());
        let time = i64::try_from(time).unwrap();
        s.apply(
            serde_json::from_value(command).unwrap(),
            &Context::new(person, time),
        )
        .unwrap();
        record_levels(s);
    });
}

thread_local! {
    /// The same commands applied to the model itself, whose levels the entry point does not
    /// hand out. Each test runs on its own thread and opens one project.
    static MIRROR: RefCell<Option<Session>> = const { RefCell::new(None) };
}

/// Each level that holds a room, as the planning checks read it, kept in
/// `tests/planning/layouts/<test>-<hash>.json`. With `RECORD_LAYOUTS=1`
/// (`just record-layouts`) it is written; otherwise its file must be there, so a test that
/// changes a layout fails until the layouts are recorded again (the rule of the model's
/// `tests/common/mod.rs`).
fn record_levels(s: &Session) {
    let m = s.model();
    let rules = model::programme::relations(m);
    for (id, o) in &m.objects {
        let Body::Level { .. } = o.body else { continue };
        let Ok(layout) = LayoutIn::from_model(m, id) else {
            continue;
        };
        if layout.spaces.is_empty() {
            continue;
        }
        let test = std::thread::current()
            .name()
            .unwrap_or("test")
            .replace("::", "-");
        let body = json!({"layout": layout, "rules": rules});
        let hash = model::sha256_hex(&model::canonical(&body));
        let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../tests/planning/layouts");
        let file = dir.join(format!("{test}-{}.json", &hash[..12]));
        // The recording switch of `just record-layouts`, read by this test only: the entry
        // point's purity lint (`clippy.toml`, B0.3 V9) is about its product code.
        #[allow(clippy::disallowed_methods)]
        let recording = std::env::var("RECORD_LAYOUTS").is_ok();
        if !recording {
            assert!(
                file.exists(),
                "a planning layout is not recorded for core.graph's V14: run `just record-layouts`"
            );
            continue;
        }
        std::fs::create_dir_all(&dir).unwrap();
        let text =
            serde_json::to_string_pretty(&json!({"test": test, "layout": layout, "rules": rules}))
                .unwrap();
        std::fs::write(file, text + "\n").unwrap();
    }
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
    assert_eq!(g["to"], "the corner of the element");
    // B0.18 T22, fault F11: started at the north-west corner (1, 26) with bays 4, 4, 4 across
    // and 5, 5, 5 along, the grid grows south over the block: its origin is (1, 26 − 15).
    let g = ok(&p.query(
        &json!({"name": "grid.start", "args": {"block": block, "at": [1.2, 25.9],
            "across": [4.0, 4.0, 4.0], "along": [5.0, 5.0, 5.0]}})
        .to_string(),
    ));
    assert!(
        (g["origin"][0].as_f64().unwrap() - 1.0).abs() < 0.001,
        "{g}"
    );
    assert!(
        (g["origin"][1].as_f64().unwrap() - 11.0).abs() < 0.001,
        "{g}"
    );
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
fn f17_programme_totals_carry_each_rows_storey_count() {
    // B0.18 T22, F17 (D-130): `programme.totals` answers each row's drawn area by its storey.
    // A block of 2 floors of 3 m: Ground at 0 m, Level 1 at 3 m (made with the block). One
    // bedroom of 3.6 × 4.2 = 15.12 m² on Ground. "Bedroom, ground" counts 15.12; "Bedroom,
    // first" counts 0.00 (nothing drawn there); "Bedroom, second" counts 0.00 and says "No
    // second floor yet".
    let block = "0193c000000070008000000000000101";
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    apply(
        &mut p,
        json!({"name": "block.add", "version": 2, "args": {"id": block, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [10.0, 10.0], "width": 12.0,
            "depth": 10.0, "rotation": 0.0}}, "floors": 2, "floor_height": 3.0,
            "base_level": 0.0}}),
        1,
    );
    let kids = ok(&p.query(&json!({"name": "children", "args": {"id": block}}).to_string()));
    let ground = kids
        .as_array()
        .unwrap()
        .iter()
        .filter(|k| k["kind"] == "level")
        .map(|k| k["id"].as_str().unwrap().to_string())
        .find(|id| {
            let o = ok(&p.query(&json!({"name": "object", "args": {"id": id}}).to_string()));
            o.to_string().contains("\"Ground\"")
        })
        .unwrap();
    apply(
        &mut p,
        json!({"name": "space.place", "version": 1, "args": {"id": "0193c000000070008000000000000110",
            "level": ground, "type": "bedroom", "name": "Bedroom", "outline": [[5.0, 6.0, 0.0],
            [8.6, 6.0, 0.0], [8.6, 10.2, 0.0], [5.0, 10.2, 0.0]]}}),
        2,
    );
    apply(
        &mut p,
        json!({"name": "programme.set", "version": 1, "args": {"programme": {"circulation": 0.1,
            "rows": [
                {"type": "bedroom", "count": 1, "size": [3.3, 3.9], "level": "ground"},
                {"type": "bedroom", "count": 1, "size": [3.3, 3.9], "level": "first"},
                {"type": "bedroom", "count": 1, "size": [3.3, 3.9], "level": "second"}]}}}),
        3,
    );
    let t = ok(&p.query(&json!({"name": "programme.totals"}).to_string()));
    let rows = t["placed_rows"]
        .as_array()
        .unwrap_or_else(|| panic!("no placed_rows: {t}"));
    assert_eq!(rows.len(), 3, "{t}");
    assert!(
        (rows[0]["placed"].as_f64().unwrap() - 15.12).abs() < 0.01,
        "{t}"
    );
    assert!(rows[0].get("note").is_none(), "{t}");
    assert!(rows[1]["placed"].as_f64().unwrap().abs() < 0.01, "{t}");
    assert!(rows[1].get("note").is_none(), "{t}");
    assert!(rows[2]["placed"].as_f64().unwrap().abs() < 0.01, "{t}");
    assert_eq!(rows[2]["note"], "No second floor yet", "{t}");
}

#[test]
fn b018_snap_move_through_the_entry_point() {
    // B0.18 T22 (fault C6): a block from (1, 1) to (21, 26), its level, and its grid from
    // (1, 1), bays 4.2 across and 3.6 along: lines across at x 1, 5.2, 9.4, 13.6 and along at
    // y 1, 4.6, 8.2, 11.8. With 0.23 m walls the faces along are 4.715, 8.085 and 8.315; a room
    // seated in the bay is x 5.315 to 9.285, y 4.715 to 8.085. Dragged 0.2 m north (y 4.915 to
    // 8.285), it is offered −0.2 (south edge onto 4.715, both seated) and +0.03 (north edge
    // onto 8.315, one seated): it lands back at y 4.715 to 8.085.
    let block = "0193c000000070008000000000000001";
    let level = "0193c000000070008000000000000002";
    let grid = "0193c000000070008000000000000003";
    let room = "0193c000000070008000000000000010";
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    for (t, c) in [
        json!({"name": "block.add", "version": 1, "args": {"id": block, "parent": "site",
            "name": "Block", "footprint": {"box": {"centre": [11.0, 13.5], "width": 20.0,
            "depth": 25.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0,
            "base_level": 0.0}}),
        json!({"name": "level.add", "version": 1, "args": {"id": level, "parent": block,
            "name": "Ground", "elevation": 0.0}}),
        json!({"name": "grid.set", "version": 1, "args": {"id": grid, "block": block,
            "origin": [1.0, 1.0], "across": [4.2, 4.2, 4.2], "along": [3.6, 3.6, 3.6]}}),
        json!({"name": "space.place", "version": 1, "args": {"id": room, "level": level,
            "type": "bedroom", "name": "Bedroom", "outline": [[5.315, 4.715, 0.0],
            [9.285, 4.715, 0.0], [9.285, 8.085, 0.0], [5.315, 8.085, 0.0]]}}),
    ]
    .into_iter()
    .enumerate()
    {
        apply(&mut p, c, t as u64 + 1);
    }
    let ask =
        |level: &str, outline: Value| -> Value {
            serde_json::from_str(&p.query(
            &json!({"name": "planning.snap_move", "args": {"level": level, "outline": outline,
                "handle": "move", "exclude": room}})
            .to_string(),
        ))
        .unwrap()
        };
    let dropped = json!([
        [5.315, 4.915, 0.0],
        [9.285, 4.915, 0.0],
        [9.285, 8.285, 0.0],
        [5.315, 8.285, 0.0]
    ]);
    let a = ask(level, dropped.clone());
    let got = a["ok"]["outline"].as_array().unwrap();
    let want = [
        [5.315, 4.715],
        [9.285, 4.715],
        [9.285, 8.085],
        [5.315, 8.085],
    ];
    for (g, w) in got.iter().zip(want) {
        assert!((g[0].as_f64().unwrap() - w[0]).abs() < 1e-9, "{a}");
        assert!((g[1].as_f64().unwrap() - w[1]).abs() < 1e-9, "{a}");
    }
    // A level that does not exist, and the block given as the level: planning errors, coded.
    for wrong in ["0193c0000000700080000000000000ff", block] {
        let e = ask(wrong, dropped.clone());
        assert_eq!(e["error"]["module"], "core.planning.invalid_input", "{e}");
    }
    // A corner that is not a number (null in the request) is refused with a code, never a
    // panic.
    let e = ask(
        level,
        json!([[null, 4.915, 0.0], [9.285, 4.915, 0.0], [9.285, 8.285, 0.0]]),
    );
    assert!(e["error"]["code"].is_string(), "{e}");
}

#[test]
fn f11_grid_start_reads_the_turn_of_the_block_s_grid() {
    // B0.18 T22, review of F11. A 10 m by 6 m block centred at (5, 5) with a grid from its
    // corner (0, 2), then the block and its grid turned 30° together (`with_contents`): the
    // grid's turn is kept, and `grid.start` grows a grid started again along the turned axes.
    // In the block's axes a point (u, v) is at (5 + u cos θ − v sin θ, 5 + u sin θ + v cos θ).
    // Started at the corner (u, v) = (5, 3) with bays 4 across and 3 along, the origin is
    // (5 − 4, 3 − 3) = (1, 0): (5 + cos 30°, 5 + sin 30°) = (5.866, 5.5).
    let block = "0193c000000070008000000000000011";
    let grid = "0193c000000070008000000000000012";
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    apply(
        &mut p,
        json!({"name": "block.add", "version": 1, "args": {"id": block, "parent": "site",
            "name": "Block", "footprint": {"box": {"centre": [5.0, 5.0], "width": 10.0,
            "depth": 6.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0,
            "base_level": 0.0}}),
        1,
    );
    apply(
        &mut p,
        json!({"name": "grid.set", "version": 1, "args": {"id": grid, "block": block,
            "origin": [0.0, 2.0], "across": [4.0], "along": [3.0]}}),
        2,
    );
    let t = std::f64::consts::PI / 6.0;
    apply(
        &mut p,
        json!({"name": "object.transform", "version": 1, "args": {"id": block, "rotate": t,
            "with_contents": true}}),
        3,
    );
    let at = |u: f64, v: f64| {
        [
            5.0 + u * t.cos() - v * t.sin(),
            5.0 + u * t.sin() + v * t.cos(),
        ]
    };
    let g = ok(&p.query(
        &json!({"name": "grid.start", "args": {"block": block, "at": at(5.0, 3.0),
            "across": [4.0], "along": [3.0]}})
        .to_string(),
    ));
    let want = at(1.0, 0.0);
    assert!(
        (g["origin"][0].as_f64().unwrap() - want[0]).abs() < 0.001,
        "{g} against {want:?}"
    );
    assert!(
        (g["origin"][1].as_f64().unwrap() - want[1]).abs() < 0.001,
        "{g} against {want:?}"
    );
}
