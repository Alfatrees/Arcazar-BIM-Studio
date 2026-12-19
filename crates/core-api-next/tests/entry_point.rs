//! The entry point (D6, R8): every call takes and returns JSON text, errors carry a code
//! and a message, and a history written through it reopens to the same hash.

use core_api_next::{Project, run_script};
use serde_json::{Value, json};

fn script() -> String {
    std::fs::read_to_string(concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../tests/model/script-500.json"
    ))
    .unwrap()
}

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";

fn open_empty() -> Project {
    Project::open(&json!({"project": P, "option": O}).to_string()).unwrap()
}

#[test]
fn entry_point_runs_the_500_step_script() {
    let answer = parse(&run_script(&script()));
    let ok = &answer["ok"];
    assert_eq!(ok["steps"], 500, "{answer}");
    assert_eq!(ok["state_hash"].as_str().unwrap().len(), 64);
    println!("native entry point, script-500: {}", ok["state_hash"]);
}

#[test]
fn entry_point_apply_store_and_reopen() {
    let mut p = open_empty();
    assert_eq!(parse(&p.opened())["ok"]["sequence"], 0);
    let steps = parse(&script())["steps"].as_array().unwrap().clone();
    let mut entries = Vec::new();
    for (i, s) in steps.iter().take(80).enumerate() {
        let who = json!({"author": {"person": A}, "time": i});
        let out = match s["op"].as_str().unwrap() {
            "apply" => p.apply(
                &json!({"command": s["command"], "author": {"person": A}, "time": i}).to_string(),
            ),
            "undo" => p.undo(&who.to_string()),
            _ => p.redo(&who.to_string()),
        };
        let out = parse(&out);
        entries.push(out["ok"]["entry"].clone());
    }
    let saved = parse(&p.save_state())["ok"].clone();
    let reopened =
        Project::open(&json!({"project": P, "option": O, "saved_state": saved}).to_string())
            .unwrap();
    assert_eq!(reopened.state_hash(), p.state_hash());
    let replayed =
        Project::open(&json!({"project": P, "option": O, "entries": entries}).to_string()).unwrap();
    assert_eq!(replayed.state_hash(), p.state_hash());
    assert_eq!(
        parse(&replayed.opened())["ok"]["state_hash"],
        p.state_hash()
    );
}

#[test]
fn entry_point_errors_carry_code_and_message() {
    let mut p = open_empty();
    let before = p.state_hash();
    for (request, code) in [
        ("not json", "InvalidArgument"),
        (
            r#"{"command": {"name": "wall.add", "version": 1, "args": {}}, "author": {"person": "0193d000000070008000000000000003"}, "time": 0}"#,
            "UnknownCommand",
        ),
        (
            r#"{"command": {"name": "zone.add", "version": 7, "args": {}}, "author": {"person": "0193d000000070008000000000000003"}, "time": 0}"#,
            "UnsupportedFormatVersion",
        ),
    ] {
        let out = parse(&p.apply(request));
        assert_eq!(out["error"]["code"], code, "{out}");
        assert!(!out["error"]["message"].as_str().unwrap().is_empty());
    }
    assert_eq!(
        parse(&p.undo(&json!({"author": {"person": A}, "time": 0}).to_string()))["error"]["code"],
        "NothingToUndo"
    );
    assert_eq!(p.state_hash(), before);
    let bad = Project::open(r#"{"project": "x", "option": "y"}"#).unwrap_err();
    assert_eq!(parse(&bad)["error"]["code"], "InvalidArgument");
}

#[test]
fn entry_point_queries() {
    let mut p = open_empty();
    let steps = parse(&script())["steps"].as_array().unwrap().clone();
    for (i, s) in steps.iter().take(40).enumerate() {
        let who = json!({"author": {"person": A}, "time": i});
        match s["op"].as_str().unwrap() {
            "apply" => p.apply(
                &json!({"command": s["command"], "author": {"person": A}, "time": i}).to_string(),
            ),
            "undo" => p.undo(&who.to_string()),
            _ => p.redo(&who.to_string()),
        };
    }
    let q = |p: &Project, name: &str, args: Value| {
        parse(&p.query(&json!({"name": name, "args": args}).to_string()))
    };
    let block = "0193a000000070008000000000000001";
    let o = q(&p, "object", json!({"id": block}));
    assert_eq!(o["ok"]["kind"], "block", "{o}");
    assert!(o["ok"]["values"]["footprint_area"].as_f64().unwrap() > 0.0);
    let kids = q(&p, "children", json!({"id": "site"}));
    assert!(
        kids["ok"]
            .as_array()
            .unwrap()
            .iter()
            .any(|k| k["id"] == block)
    );
    let totals = q(&p, "site_totals", Value::Null);
    assert_eq!(totals["ok"]["plot_area"], 1200.0);
    let h = q(&p, "history", json!({"from": 11, "limit": 2}));
    assert_eq!(h["ok"][0]["sequence"], 11);
    assert_eq!(h["ok"][0]["kind"], "undo");
    assert_eq!(h["ok"].as_array().unwrap().len(), 2);
    let b = parse(
        &p.branch(&json!({"option": "0193d0000000700080000000000000a1", "name": "A"}).to_string()),
    );
    assert_eq!(b["ok"]["option"]["branched_at"], 40);
    let opts = q(&p, "options", Value::Null);
    assert_eq!(opts["ok"]["branches"][0]["name"], "A");
    assert_eq!(
        q(&p, "weather", Value::Null)["error"]["code"],
        "InvalidArgument"
    );
    assert_eq!(
        q(
            &p,
            "object",
            json!({"id": "0193d0000000700080000000000000ff"})
        )["error"]["code"],
        "UnknownIdentity"
    );
}

#[test]
fn entry_point_empty_project_matches_the_shared_fixture() {
    let f = parse(
        &std::fs::read_to_string(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../tests/fixtures/core-api.json"
        ))
        .unwrap(),
    );
    let p = open_empty();
    println!("empty project state hash from Rust: {}", p.state_hash());
    assert_eq!(p.state_hash(), f["empty_hash"].as_str().unwrap());
}

#[test]
fn b018_a_refusal_carries_its_numbers_across_the_boundary() {
    // B0.18 review of PR 88, finding 3 (D-127 item 2): the floor-height refusal sends its
    // limit and the value in metres, so a screen can write them in feet and inches.
    let mut p = open_empty();
    let out = parse(&p.apply(
        &json!({"command": {"name": "block.add", "version": 2, "args": {
            "id": "0193d000000070008000000000000b01", "parent": "site", "name": "House",
            "footprint": {"box": {"centre": [0.0, 0.0], "width": 10.0, "depth": 8.0, "rotation": 0.0}},
            "floors": 2, "floor_height": 120.0, "base_level": 0.0}},
            "author": {"person": A}, "time": 1})
        .to_string(),
    ));
    let e = &out["error"];
    assert_eq!(
        e["detail"],
        json!({"quantity": "length", "value": 120.0, "above": 0.0, "at_most": 100.0}),
        "{out}"
    );
    assert!(
        e["message"]
            .as_str()
            .unwrap()
            .contains("120 m was not accepted"),
        "{out}"
    );
    // An error without numbers has no detail.
    let out = parse(
        &p.apply(
            &json!({"command": {"name": "object.delete", "version": 1, "args": {
            "id": "0193d000000070008000000000000b09"}}, "author": {"person": A}, "time": 2})
            .to_string(),
        ),
    );
    assert!(out["error"].get("detail").is_none(), "{out}");
}
