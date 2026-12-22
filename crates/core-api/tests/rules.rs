//! B0.6 module D, `core.api`: the rule questions at the core's single entry point (R12; the
//! native third of V13). The shared request file `tests/fixtures/rules-contract.json` is run
//! here natively, by `apps/web/src/rules-contract.test.ts` in WebAssembly and by
//! `tests/core_py/test_rules_contract.py` in Python; all three compare with the answers
//! written by hand in the file. Then what only the native build checks: the planning
//! minimums check on the project takes the attached sheet's minimums (module C review,
//! finding 3), and an update's preview.
//!
//! Expected values are worked out by hand beside each check, never from the code under test.

use core_api::{Project, rules};
use serde_json::{Value, json};

const A: &str = "0193d000000070008000000000000003";
const TOLERANCE: f64 = 1e-9;

fn root() -> std::path::PathBuf {
    std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}

fn read(path: &str) -> String {
    let p = root().join(path);
    std::fs::read_to_string(&p).unwrap_or_else(|e| panic!("{}: {e}", p.display()))
}

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

/// Replaces `{"$sheet": id}`, `{"$sheet_text": id}`, `{"$pack": id}` and `{"$site": name}`
/// as the file's `source` says.
fn fill(v: &Value, sites: &Value) -> Value {
    match v {
        Value::Object(o) if o.len() == 1 => {
            let (k, x) = o.iter().next().unwrap();
            let id = x.as_str().unwrap_or_default();
            match k.as_str() {
                "$sheet" => parse(&read(&format!("tests/rules/sheets/{id}.json"))),
                "$sheet_text" => Value::String(read(&format!("tests/rules/sheets/{id}.json"))),
                "$pack" => parse(&read(&format!("tests/rules/packs/{id}.json"))),
                "$site" => sites[id].clone(),
                "$pack_with" => {
                    let mut pack = parse(&read(&format!(
                        "tests/rules/packs/{}.json",
                        x["pack"].as_str().unwrap()
                    )));
                    *pack.pointer_mut(x["pointer"].as_str().unwrap()).unwrap() = x["value"].clone();
                    pack
                }
                _ => json!({ k: fill(x, sites) }),
            }
        }
        Value::Object(o) => {
            Value::Object(o.iter().map(|(k, x)| (k.clone(), fill(x, sites))).collect())
        }
        Value::Array(a) => Value::Array(a.iter().map(|x| fill(x, sites)).collect()),
        other => other.clone(),
    }
}

/// Every key the file names has the same value; numbers within the tolerance.
fn matches(expected: &Value, actual: &Value) -> bool {
    match (expected, actual) {
        (Value::Object(e), Value::Object(a)) => e
            .iter()
            .all(|(k, v)| a.get(k).is_some_and(|x| matches(v, x))),
        (Value::Array(e), Value::Array(a)) => {
            e.len() == a.len() && e.iter().zip(a).all(|(x, y)| matches(x, y))
        }
        (Value::Number(e), Value::Number(a)) => {
            (e.as_f64().unwrap() - a.as_f64().unwrap()).abs() <= TOLERANCE
        }
        (e, a) => e == a,
    }
}

/// Checks one answer against a case: `error` (the module code), `expect_all` (every item of
/// the list) or `expect`.
fn judge(case: &Value, answer: &Value) {
    let about = case["about"].as_str().unwrap();
    println!(
        "{}: {}",
        case["check"],
        answer.to_string().chars().take(200).collect::<String>()
    );
    if let Some(code) = case.get("error") {
        assert_eq!(&answer["error"]["module"], code, "{about}: {answer}");
        return;
    }
    let ok = answer
        .get("ok")
        .unwrap_or_else(|| panic!("{about}: {answer}"));
    if let Some(each) = case.get("expect_all") {
        let list = ok.as_array().unwrap();
        assert!(!list.is_empty(), "{about}: an empty list");
        for item in list {
            assert!(matches(each, item), "{about}: {item}");
        }
    } else {
        assert!(matches(&case["expect"], ok), "{about}: {ok}");
    }
}

fn contract() -> Value {
    parse(&read("tests/fixtures/rules-contract.json"))
}

#[test]
fn the_rules_contract_without_a_project() {
    let f = contract();
    for case in f["sheet_cases"].as_array().unwrap() {
        let request = fill(&case["request"], &f["sites"]);
        judge(case, &parse(&rules(&request.to_string())));
    }
}

fn opened(f: &Value) -> Project {
    let mut p = Project::open(&f["open"].to_string()).unwrap();
    for (i, c) in f["setup"].as_array().unwrap().iter().enumerate() {
        let c = fill(c, &f["sites"]);
        let a = parse(
            &p.apply(&json!({"command": c, "author": f["author"], "time": i + 1}).to_string()),
        );
        assert!(a.get("ok").is_some(), "{a}");
    }
    p
}

#[test]
fn the_rules_contract_on_a_project() {
    let f = contract();
    let mut p = opened(&f);
    for (i, case) in f["project_cases"].as_array().unwrap().iter().enumerate() {
        let mut answer = None;
        if let Some(c) = case.get("apply") {
            let c = fill(c, &f["sites"]);
            answer = Some(parse(&p.apply(
                &json!({"command": c, "author": f["author"], "time": 100 + i}).to_string(),
            )));
        }
        if let Some(q) = case.get("query")
            && answer.as_ref().is_none_or(|a| a.get("ok").is_some())
        {
            answer = Some(parse(&p.query(&fill(q, &f["sites"]).to_string())));
        }
        judge(case, &answer.unwrap());
    }
}

#[test]
fn the_rules_questions_are_listed() {
    // The questions a project answers name every rule question (B0.5: the screen's
    // bindings are checked against this list).
    for q in [
        "rules.load",
        "rules.resolve",
        "rules.envelope",
        "rules.permissible",
        "rules.room_minimum",
        "rules.check",
        "rules.results",
        "rules.update_preview",
        "rules.governing",
        "rules.table",
    ] {
        assert!(core_api::QUERIES.contains(&q), "{q}");
    }
    for q in ["rules.evaluate", "rules.run_tests", "rules.place"] {
        assert!(core_api::RULES_QUESTIONS.contains(&q), "{q}");
    }
    // And the other way (review finding 4): every rule question a project routes is listed,
    // so the screen's list (`commands.ts`, held to `QUERIES` by the type check) has it too.
    let listed: Vec<&str> = core_api::QUERIES
        .iter()
        .copied()
        .filter(|q| q.starts_with("rules."))
        .collect();
    assert_eq!(listed, core_api::RULES_ON_PROJECT);
}

// The planning minimums on the project (module C review, finding 3) ---

const BLOCK: &str = "0193c000000070008000000000000001";
const GROUND: &str = "0193c000000070008000000000000002";

fn command(p: &mut Project, c: &Value, time: u64) {
    let a =
        parse(&p.apply(&json!({"command": c, "author": {"person": A}, "time": time}).to_string()));
    assert!(a.get("ok").is_some(), "{a}");
}

/// A block with one level and a 3 × 3 m bedroom on it: 9 m² (M4).
fn with_bedroom() -> Project {
    let f = contract();
    let mut p = Project::open(&f["open"].to_string()).unwrap();
    command(
        &mut p,
        &json!({"name": "block.add", "version": 2, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [10.0, 7.5], "width": 20.0,
            "depth": 15.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0,
            "base_level": 0.0}}),
        1,
    );
    command(
        &mut p,
        &json!({"name": "level.add", "version": 1, "args": {"id": GROUND, "parent": BLOCK,
            "name": "Ground", "elevation": 0.0}}),
        2,
    );
    command(
        &mut p,
        &json!({"name": "space.place", "version": 1, "args": {
            "id": "0193c000000070008000000000000010", "level": GROUND, "type": "bedroom",
            "name": "Bedroom", "outline": [[1.0, 1.0, 0.0], [4.0, 1.0, 0.0], [4.0, 4.0, 0.0],
            [1.0, 4.0, 0.0]]}}),
        3,
    );
    p
}

/// The minimums finding under which the bedroom falls, if any.
fn bedroom_minimum(p: &Project) -> Option<Value> {
    let a =
        parse(&p.query(&json!({"name": "layout.check", "args": {"layout": GROUND}}).to_string()));
    let list = a["ok"].as_array().unwrap_or_else(|| panic!("{a}"));
    list.iter()
        .find(|x| x["check"] == "minimums" && x["code"] == "core.planning.under_minimum")
        .cloned()
}

#[test]
fn layout_check_on_the_project_takes_the_attached_sheets_room_minimums() {
    let mut p = with_bedroom();
    // Without a sheet: the B0.11 reference minimum of a further habitable room, 7.5 m² and
    // 2.1 m (NBC 2016 Part 3, 12.2.1 and 12.2.2): 9 m² and 3 m meet it, no finding.
    assert_eq!(bedroom_minimum(&p), None);
    // With TEST-D (bedroom 10 m², 3 m, verified): 9 m² is under 10 m², naming the clause,
    // and it is the authority's rule, not a reference (M4).
    let sheet = parse(&read("tests/rules/sheets/TEST-D.json"));
    command(
        &mut p,
        &json!({"name": "rules.attach", "version": 1, "args": {"sheet": sheet, "authority": null}}),
        4,
    );
    let after = bedroom_minimum(&p).expect("the bedroom is under the sheet's minimum");
    assert_eq!(after["reference"], false, "{after}");
    let message = after["message"].as_str().unwrap();
    assert!(message.contains("9.00 m² against 10.00 m²"), "{message}");
    assert!(
        message.contains("T-room.min.habitable_other.area"),
        "{message}"
    );
}

#[test]
fn update_preview_lists_what_an_update_would_change_first() {
    // TEST-A version 1 attached; the same sheet as version 2 with the rear setback 3 → 4 m:
    // one change, setback.rear, 3 → 4.
    let f = contract();
    let p = opened(&f);
    let mut next = parse(&read("tests/rules/sheets/TEST-A.json"));
    next["header"]["version"] = json!("2");
    for v in next["values"].as_array_mut().unwrap() {
        if v["key"] == "setback.rear" {
            v["value"] = json!(4);
        }
    }
    let a = parse(
        &p.query(&json!({"name": "rules.update_preview", "args": {"sheet": next}}).to_string()),
    );
    let list = a["ok"].as_array().unwrap_or_else(|| panic!("{a}"));
    assert_eq!(list.len(), 1, "{a}");
    assert_eq!(list[0]["key"], "setback.rear", "{a}");
    assert_eq!(
        list[0]["lines"],
        json!([{"applies_to": null, "before": "3.00 m", "after": "4.00 m"}])
    );
}

#[test]
fn a_faulty_request_never_panics_and_names_the_boundarys_code() {
    for bad in [
        "",
        "{",
        "[]",
        r#"{"name": 3}"#,
        r#"{"name": "rules.resolve", "args": {}}"#,
        r#"{"name": "rules.load", "args": {"text": 3}}"#,
        r#"{"name": "rules.results", "args": {}}"#,
    ] {
        let a = parse(&rules(bad));
        assert_eq!(a["error"]["module"], "core.api.bad_request", "{bad}: {a}");
    }
    // A sheet that is not a sheet is the sheet's fault, named with the core.rules code.
    let a = parse(&rules(
        r#"{"name": "rules.resolve", "args": {"sheet": 3, "site": {"outline": [], "edges": []}, "key": "far.base"}}"#,
    ));
    assert_eq!(a["error"]["module"], "core.rules.sheet_invalid", "{a}");
}

// V31, core half: the command interface the agents use ---

#[test]
fn v31_core_half_each_rule_action_through_the_script_gives_the_same_state_as_applied_one_by_one() {
    // F2 with TEST-C attached; then every rule action once: set facts, confirm the unverified
    // coverage, correct the front setback, update to version 2, detach. The script is the
    // core command-line interface's (`core-cli run-script`); the state hashes must be equal.
    let f = contract();
    let mut v2 = parse(&read("tests/rules/sheets/TEST-C.json"));
    v2["header"]["version"] = json!("2");
    let commands = [
        fill(&f["setup"][0], &f["sites"]),
        json!({"name": "rules.attach", "version": 1,
            "args": {"sheet": parse(&read("tests/rules/sheets/TEST-C.json")), "authority": null}}),
        json!({"name": "rules.set_facts", "version": 1, "args": {"facts": {
            "area_class": "built_up", "side_two": [3], "layout": "new_layout",
            "building_type": "single_unit", "circle_rate": 25000.0}}}),
        json!({"name": "rules.confirm", "version": 1,
            "args": {"key": "coverage.max", "name": "A. Designer", "date": "2026-12-20"}}),
        json!({"name": "rules.correct", "version": 1, "args": {"key": "setback.front",
            "row": null, "value": 7.5, "name": "A. Designer", "date": "2026-12-20",
            "note": "read again in the gazette"}}),
        json!({"name": "rules.update", "version": 1, "args": {"sheet": v2}}),
        json!({"name": "rules.detach", "version": 1, "args": {}}),
    ];
    // After every action, not only the last (detach would hide what the others did).
    let mut p = Project::open(&f["open"].to_string()).unwrap();
    for (i, c) in commands.iter().enumerate() {
        command(&mut p, c, 1 + i as u64);
        let steps: Vec<Value> = commands[..=i]
            .iter()
            .map(|c| json!({"op": "apply", "command": c}))
            .collect();
        let script =
            json!({"author": {"person": A}, "time_start": 1, "time_step": 1, "steps": steps});
        let a = parse(&core_api::run_script(&script.to_string()));
        assert_eq!(a["ok"]["steps"], i + 1, "{a}");
        assert_eq!(
            a["ok"]["state_hash"].as_str().unwrap(),
            p.state_hash(),
            "after {}: {a}",
            c["name"]
        );
    }
}

#[test]
fn a_site_given_in_the_question_needs_no_plot_on_the_project() {
    // Review finding 1: a new project, no plot, no sheet; TEST-A and F2 given: G1's envelope,
    // 24 x 31 = 744 m2, and its permissible built-up 1.5 x 1200 = 1800 m2.
    let f = contract();
    let p = Project::open(&f["open"].to_string()).unwrap();
    let sheet = parse(&read("tests/rules/sheets/TEST-A.json"));
    let site = &f["sites"]["F2"];
    let ask = |name: &str| {
        parse(&p.query(&json!({"name": name, "args": {"sheet": sheet, "site": site}}).to_string()))
    };
    let e = ask("rules.envelope");
    let area = e["ok"]["area"].as_f64().unwrap_or(f64::NAN);
    assert!((area - 744.0).abs() <= TOLERANCE, "{e}");
    let pm = ask("rules.permissible");
    let built = pm["ok"]["base_floor_area"]["value"]
        .as_f64()
        .unwrap_or(f64::NAN);
    assert!((built - 1800.0).abs() <= TOLERANCE, "{pm}");
    // rules.check with the site given and no blocks: the project has none, and no plot is
    // needed to know that.
    let c = ask("rules.check");
    assert_eq!(c["ok"]["blocks"], json!([]), "{c}");
}

// A block being dragged (B0.6 module J, R13) ---

/// `rules.check` asked while a block is dragged: the core moves the block's footprint by the
/// drag's preview transform before it checks, so the screen never moves a footprint itself.
/// Block A2 (10 × 20 m at (15, 12)) runs y 2 to 22; TEST-A's envelope starts at y 6 (rear
/// setback 6 m at the front edge, table 8.4), so 10 × 4 = 40 m² lies outside. Dragged 2 m
/// up: y 4 to 24, 10 × 2 = 20 m² outside. Dragged 4 m up: y 6 to 26, inside. The model is
/// not changed: asked again with nothing moving, 40 m².
#[test]
fn a_block_being_dragged_is_checked_where_the_drag_puts_it() {
    let f = contract();
    let p = opened(&f);
    let block = f["setup"][2]["args"]["id"].as_str().unwrap().to_string();
    let outside = |moving: Value| {
        let mut args = json!({});
        if !moving.is_null() {
            args["moving"] = moving;
        }
        let a = parse(&p.query(&json!({"name": "rules.check", "args": args}).to_string()));
        a["ok"]["blocks"][0]["area_outside"]
            .as_f64()
            .unwrap_or_else(|| panic!("{a}"))
    };
    let up = |dy: f64| json!({"object": block, "affine": {"a": 1.0, "b": 0.0, "c": 0.0, "d": 1.0, "e": 0.0, "f": dy}});
    assert!((outside(up(2.0)) - 20.0).abs() <= TOLERANCE);
    assert!(outside(up(4.0)).abs() <= TOLERANCE);
    assert!((outside(Value::Null) - 40.0).abs() <= TOLERANCE);
    // Review finding 7: each refusal names its own code. An object that is not a counted block;
    // `moving` beside `blocks`; and `moving` on another question.
    let code = |args: Value, name: &str| {
        let a = parse(&p.query(&json!({"name": name, "args": args}).to_string()));
        a["error"]["module"]
            .as_str()
            .unwrap_or_else(|| panic!("{a}"))
            .to_string()
    };
    let lift = json!({"a": 1.0, "b": 0.0, "c": 0.0, "d": 1.0, "e": 0.0, "f": 2.0});
    assert_eq!(
        code(
            json!({"moving": {"object": "0193c0000000700080000000000000ff", "affine": lift}}),
            "rules.check"
        ),
        "core.model.rules_not_counted"
    );
    let both = json!({"blocks": [], "moving": {"object": block, "affine": lift}});
    assert_eq!(code(both, "rules.check"), "core.api.bad_request");
    let other = json!({"key": "setback.front", "moving": {"object": block, "affine": lift}});
    assert_eq!(code(other, "rules.resolve"), "core.api.bad_request");
    // A number past the largest f64 reads as no number at all.
    let text = format!(
        r#"{{"name": "rules.check", "args": {{"moving": {{"object": "{block}", "affine":
        {{"a": 1, "b": 0, "c": 0, "d": 1, "e": 0, "f": 1e400}}}}}}}}"#
    );
    assert!(parse(&p.query(&text)).get("error").is_some());
}
