//! B0.11 module B3 (`core.api`): register rows from apply, undo and redo; the `elements`
//! and `readiness` questions; module codes at the boundary (R28, V30; D-091). Areas are
//! worked by hand from width × depth beside each check.

use core_api_next::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";
const ZONE: &str = "0193c000000070008000000000000001";
const BLOCK: &str = "0193c000000070008000000000000002";
const LEVEL: &str = "0193c000000070008000000000000003";

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

fn ok(text: &str) -> Value {
    let v = parse(text);
    assert!(v.get("ok").is_some(), "refused: {v}");
    v["ok"].clone()
}

fn apply(p: &mut Project, c: &Value, time: u64) -> Value {
    ok(&p.apply(&json!({"command": c, "author": {"person": A}, "time": time}).to_string()))
}

/// A plot 30 × 40 m, a zone, a box block "Block A" 10 × 12.5 m of 2 floors, one level.
fn project() -> Project {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    for (i, c) in [
        json!({"name": "site.set_plot", "version": 1, "args": {
            "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
            "edges": [{"role": "front", "road_width": null}, {"role": "side", "road_width": null},
                      {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}}),
        json!({"name": "zone.add", "version": 1, "args": {
            "id": ZONE, "parent": "site", "name": "Z", "use": "residential"}}),
        json!({"name": "block.add", "version": 1, "args": {
            "id": BLOCK, "parent": ZONE, "name": "Block A",
            "footprint": {"box": {"centre": [10.0, 10.0], "width": 10.0, "depth": 12.5, "rotation": 0.0}},
            "floors": 2, "floor_height": 3.0, "base_level": 0.0}}),
        json!({"name": "level.add", "version": 1, "args": {
            "id": LEVEL, "parent": BLOCK, "name": "Ground", "elevation": 0.0}}),
    ]
    .iter()
    .enumerate()
    {
        apply(&mut p, c, i as u64);
    }
    p
}

fn row<'a>(answer: &'a Value, element: &str) -> &'a Value {
    answer["rows"]
        .as_array()
        .unwrap()
        .iter()
        .find(|r| r["element"] == element)
        .unwrap_or_else(|| panic!("no row for {element} in {answer}"))
}

/// Sets the block's width, having read the model as it stands. `seen` is the history
/// position read: 4 after the four commands of [`project`], one more per change since.
fn width(p: &mut Project, w: f64, seen: u64, time: u64) -> Value {
    apply(
        p,
        &json!({"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": BLOCK, "property": "arc.width", "value": w, "seen_at": seen}]}}),
        time,
    )
}

#[test]
fn v30_a_width_change_returns_the_blocks_and_its_parents_rows() {
    let mut p = project();
    let a = width(&mut p, 12.0, 4, 10);
    let b = row(&a, BLOCK);
    let z = row(&a, ZONE);
    // Footprint 12 × 12.5 = 150 m²; built-up 150 × 2 floors = 300 m².
    assert_eq!(b["quantities"]["footprint_area"], 150.0);
    assert_eq!(b["quantities"]["built_up_area"], 300.0);
    assert_eq!(b["properties"]["arc.width"]["value"], 12.0);
    assert_eq!(b["properties"]["arc.width"]["given"]["by"], "person");
    assert_eq!(b["properties"]["arc.footprint_area"]["computed"], true);
    // The columns of register version 1 (D-091 item 2).
    assert_eq!(b["register_version"], 1);
    assert_eq!(b["project"], P);
    assert_eq!(b["option"], O);
    assert_eq!(b["kind"], "block");
    assert_eq!(b["parent"], ZONE);
    assert_eq!(b["name"], "Block A");
    assert_eq!(b["layer"], "Architecture");
    assert_eq!(b["target_lod"], "lod100");
    assert_eq!(b["changed_at"], a["entry"]["sequence"]);
    assert_eq!(
        b["catalogue_version"],
        model::Bundle::standard()
            .catalogue()
            .catalogue_version
            .as_str()
    );
    assert!(
        b.get("account").is_none(),
        "the server stamps the account (D-091 item 3)"
    );
    assert_eq!(z["kind"], "zone");
    assert_eq!(z["parent"], "site");
    // The level does not change, so it has no row; nothing was removed.
    assert!(
        a["rows"]
            .as_array()
            .unwrap()
            .iter()
            .all(|r| r["element"] != LEVEL)
    );
    assert_eq!(a["removed"], json!([]));
    // Undo and redo answer with rows too: back to 10 × 12.5 = 125 m², then 150 m² again.
    let u = ok(&p.undo(&json!({"author": {"person": A}, "time": 11}).to_string()));
    assert_eq!(row(&u, BLOCK)["quantities"]["footprint_area"], 125.0);
    assert_eq!(row(&u, ZONE)["kind"], "zone");
    let r = ok(&p.redo(&json!({"author": {"person": A}, "time": 12}).to_string()));
    assert_eq!(row(&r, BLOCK)["quantities"]["footprint_area"], 150.0);
}

#[test]
fn a_deleted_element_is_listed_as_removed() {
    let mut p = project();
    let a = apply(
        &mut p,
        &json!({"name": "object.delete", "version": 1, "args": {"id": LEVEL}}),
        10,
    );
    assert_eq!(a["removed"], json!([LEVEL]));
    assert!(
        a["rows"]
            .as_array()
            .unwrap()
            .iter()
            .all(|r| r["element"] != LEVEL)
    );
    // Undo brings it back with its row.
    let u = ok(&p.undo(&json!({"author": {"person": A}, "time": 11}).to_string()));
    assert_eq!(row(&u, LEVEL)["name"], "Ground");
    assert_eq!(u["removed"], json!([]));
}

#[test]
fn v30_readiness_lists_the_questions() {
    let p = project();
    let all = ok(&p.query(&json!({"name": "readiness"}).to_string()));
    let elements: Vec<&str> = all
        .as_array()
        .unwrap()
        .iter()
        .map(|r| r["element"].as_str().unwrap())
        .collect();
    // Project, site, then the objects in identity order.
    assert_eq!(elements, ["project", "site", ZONE, BLOCK, LEVEL]);
    let one = ok(&p.query(&json!({"name": "readiness", "args": {"element": BLOCK}}).to_string()));
    let block = &one[0];
    assert_eq!(block["target"], "lod100");
    // At D1 a block targets LOD 100; its name, floors and floor height are given, so the
    // occupancy group alone is missing.
    let missing: Vec<&str> = block["missing"]
        .as_array()
        .unwrap()
        .iter()
        .map(|m| m["property"].as_str().unwrap())
        .collect();
    assert_eq!(missing, ["arc.block.occupancy_group"]);
    let q = block["missing"][0]["question"].as_str().unwrap();
    assert!(
        q.contains("Block A") && q.ends_with("(needed for LOD 100)"),
        "{q}"
    );
}

#[test]
fn the_elements_question_lists_rows_by_kind_and_need() {
    let p = project();
    let all = ok(&p.query(&json!({"name": "elements"}).to_string()));
    assert_eq!(all.as_array().unwrap().len(), 5);
    let blocks = ok(&p.query(&json!({"name": "elements", "args": {"kind": "block"}}).to_string()));
    assert_eq!(blocks.as_array().unwrap().len(), 1);
    assert_eq!(blocks[0]["element"], BLOCK);
    let needing =
        ok(&p.query(&json!({"name": "elements", "args": {"needs_input": true}}).to_string()));
    assert!(
        needing
            .as_array()
            .unwrap()
            .iter()
            .any(|r| r["element"] == BLOCK)
    );
    assert!(
        needing
            .as_array()
            .unwrap()
            .iter()
            .all(|r| !r["missing"].as_array().unwrap().is_empty())
    );
}

#[test]
fn v30_a_malformed_request_gives_bad_request() {
    let mut p = project();
    let before = p.state_hash();
    for answer in [
        p.apply("not json"),
        p.apply(r#"{"command": {"name": "zone.add"}, "time": 0}"#),
        p.undo("[]"),
        p.redo("{"),
        p.query("{}"),
        p.query(r#"{"name": "readiness", "args": {"element": 7}}"#),
        p.query(r#"{"name": "elements", "args": {"colour": "red"}}"#),
    ] {
        let e = &parse(&answer)["error"];
        assert_eq!(e["code"], "InvalidArgument", "{answer}");
        assert_eq!(e["module"], "core.api.bad_request", "{answer}");
    }
    assert_eq!(p.state_hash(), before);
}

#[test]
fn module_codes_cross_the_boundary() {
    let mut p = project();
    // A stale line: seen at 0, but the block changed at entry 3.
    let e = parse(
        &p.apply(
            &json!({"command": {"name": "object.set_properties", "version": 1, "args": {"lines": [
            {"element": BLOCK, "property": "arc.width", "value": 12.0, "seen_at": 0}]}},
            "author": {"person": A}, "time": 9})
            .to_string(),
        ),
    );
    assert_eq!(e["error"]["module"], "core.model.stale_value", "{e}");
    // An unknown element in a question keeps its own code.
    let e = parse(
        &p.query(
            &json!({"name": "readiness", "args": {"element": "0193c0000000700080000000000000ff"}})
                .to_string(),
        ),
    );
    assert_eq!(e["error"]["module"], "core.model.unknown_element", "{e}");
    // An error without a module code has no `module` key: callers see the same JSON as before.
    let e = parse(
        &p.apply(
            &json!({"command": {"name": "wall.add", "version": 1, "args": {}},
            "author": {"person": A}, "time": 9})
            .to_string(),
        ),
    );
    assert_eq!(e["error"]["code"], "UnknownCommand", "{e}");
    assert!(e["error"].get("module").is_none(), "{e}");
}

#[test]
fn the_definitions_question_lists_the_projects_own_properties() {
    // For the register's table of definitions (module C2, D-092 item 1).
    let mut p = project();
    assert_eq!(
        ok(&p.query(&json!({"name": "definitions"}).to_string())),
        json!({})
    );
    apply(
        &mut p,
        &json!({"name": "property.define", "version": 1, "args": {
            "id": "prj.fire_zone", "label": "Fire zone", "type": "text", "unit": null,
            "values": null, "min": null, "max": null, "kinds": ["block"],
            "required_from": null}}),
        10,
    );
    let d = ok(&p.query(&json!({"name": "definitions"}).to_string()));
    assert_eq!(d["prj.fire_zone"]["label"], "Fire zone");
    assert_eq!(d["prj.fire_zone"]["kinds"], json!(["block"]));
}

#[test]
fn an_upgraded_history_gives_the_same_rows() {
    // B0.11 specification section 10, "V3 covers upgraded states"; independent review of C2,
    // finding 3. An `upgrade` entry rewrites how a stored command is written, not what it
    // did, so every row is the same whether the history opens as it is or through its
    // upgrade: the server need not rewrite the register when it stores upgrade entries.
    use model::{Bundle, Context, Entry, Opening, Registry, Session};
    let path = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("../../tests/model/v1-history.json");
    let f: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let project = model::ProjectId::parse(f["project"].as_str().unwrap()).unwrap();
    let option = model::BranchId::parse(f["option"].as_str().unwrap()).unwrap();
    // Since B0.14 an entry carries its change set, so the stored history is written again
    // from the fixture's own commands by an engine with only version 1 of `test.label`, as
    // in `crates/core-model/tests/format_versions.rs`.
    let mut writer = Session::new(project.clone(), option.clone(), Bundle::standard())
        .with_registry(Registry::standard().with_test_label(1));
    for e in f["entries"].as_array().unwrap() {
        let who: model::Author = serde_json::from_value(e["author"].clone()).unwrap();
        let command: model::RawCommand = serde_json::from_value(e["command"].clone()).unwrap();
        writer
            .apply(command, &Context::new(who, e["time"].as_i64().unwrap()))
            .unwrap();
    }
    let entries: Vec<Entry> = writer.history().to_vec();
    let open = |version| {
        let s = Session::open_with(
            Registry::standard().with_test_label(version),
            Opening {
                project: project.clone(),
                branch: option.clone(),
                bundle: Bundle::standard(),
                saved: None,
                entries: entries.clone(),
                stacks: model::Stacks::default(),
                texts: writer.texts().clone(),
            },
        )
        .unwrap();
        let u = s.upgrades().to_vec();
        (s, u)
    };
    let (as_is, none) = open(1);
    let (upgraded, upgrades) = open(2);
    assert!(none.is_empty());
    assert_eq!(upgrades.len(), 1, "the history is upgraded on open");
    let bundle = Bundle::standard();
    let c = bundle.catalogue();
    let before = core_api_next::register::all(&as_is, c).unwrap();
    let after = core_api_next::register::all(&upgraded, c).unwrap();
    assert!(!before.is_empty());
    assert_eq!(before, after);
}
