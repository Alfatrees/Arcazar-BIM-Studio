//! B0.5 review, findings 3 and 10: undo and redo act on "the last command still in effect"
//! and "the last undone command", whoever made it. So that a late undo never undoes another
//! author's change, the server asks the core which entry an undo or a redo would act on now
//! (`steps`), and applies it only if that is the entry the person saw. The question reads
//! the undo stacks; it changes nothing and is not part of the state hash.
//!
//! B0.14 keeps that (D-134, R10): one pair of stacks per branch, whoever made the change.
//!
//! Also the `project` question: the project's name, units and number format, so the screen
//! can show numbers the way the project asks (Indian grouping).

use core_api::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";
const B: &str = "0193d000000070008000000000000004";

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

fn info(name: &str, grouping: &str) -> Value {
    json!({"name": "project.set_info", "version": 1, "args": {
        "name": name, "units": "m", "number_format": {"decimals": 2, "grouping": grouping}}})
}

fn steps(p: &Project) -> Value {
    let a = parse(&p.query(&json!({"name": "steps"}).to_string()));
    assert!(a.get("ok").is_some(), "{a}");
    a["ok"].clone()
}

#[test]
fn steps_name_the_entry_undo_and_redo_would_act_on() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    assert_eq!(steps(&p), json!({"undo": null, "redo": null}));
    let by = |who: &str| json!({"author": {"person": who}, "time": 1}).to_string();
    // Entries 1 and 2 by A.
    p.apply(
        &json!({"command": info("a", "indian"), "author": {"person": A}, "time": 1}).to_string(),
    );
    p.apply(
        &json!({"command": info("b", "indian"), "author": {"person": A}, "time": 1}).to_string(),
    );
    assert_eq!(steps(&p), json!({"undo": 2, "redo": null}));
    let before = p.state_hash();
    let _ = steps(&p);
    assert_eq!(p.state_hash(), before, "asking changes nothing");
    // Undo (entry 3) acts on entry 2: now undo would act on 1, redo on 2.
    p.undo(&by(A));
    assert_eq!(steps(&p), json!({"undo": 1, "redo": 2}));
    p.undo(&by(A));
    assert_eq!(steps(&p), json!({"undo": null, "redo": 1}));
    p.redo(&by(A));
    assert_eq!(steps(&p), json!({"undo": 1, "redo": 2}));
    // The stacks survive a saved state.
    let saved = parse(&p.save_state())["ok"].clone();
    let reopened =
        Project::open(&json!({"project": P, "option": O, "saved_state": saved}).to_string())
            .unwrap();
    assert_eq!(steps(&reopened), json!({"undo": 1, "redo": 2}));
}

#[test]
fn steps_are_kept_per_branch_whoever_made_the_change() {
    // Entry 1 by A, entry 2 by B: undo acts on entry 2, then on entry 1, whoever undoes
    // (D-134).
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let by = |who: &str| json!({"author": {"person": who}, "time": 1}).to_string();
    p.apply(
        &json!({"command": info("a", "indian"), "author": {"person": A}, "time": 1}).to_string(),
    );
    p.apply(
        &json!({"command": info("b", "indian"), "author": {"person": B}, "time": 1}).to_string(),
    );
    assert_eq!(steps(&p), json!({"undo": 2, "redo": null}));
    // A's undo (entry 3) takes back B's entry 2.
    p.undo(&by(A));
    assert_eq!(steps(&p), json!({"undo": 1, "redo": 2}));
    // Kept over a saved state.
    let saved = parse(&p.save_state())["ok"].clone();
    let reopened =
        Project::open(&json!({"project": P, "option": O, "saved_state": saved}).to_string())
            .unwrap();
    assert_eq!(steps(&reopened), json!({"undo": 1, "redo": 2}));
    // The question takes no actor.
    let a =
        parse(&p.query(&json!({"name": "steps", "args": {"author": {"person": A}}}).to_string()));
    assert_eq!(a["error"]["module"], "core.api.bad_request", "{a}");
}

#[test]
fn project_question_gives_units_and_number_format() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let a = parse(&p.query(&json!({"name": "project"}).to_string()));
    assert_eq!(a["ok"]["units"], "m", "{a}");
    assert_eq!(a["ok"]["number_format"]["grouping"], "international", "{a}");
    p.apply(
        &json!({"command": info("x", "indian"), "author": {"person": A}, "time": 1}).to_string(),
    );
    let a = parse(&p.query(&json!({"name": "project"}).to_string()));
    assert_eq!(a["ok"]["name"], "x");
    assert_eq!(a["ok"]["number_format"]["grouping"], "indian");
}

#[test]
fn v16_an_unknown_number_format_is_refused_with_its_units_code() {
    // B0.8 V16, third case (owner's answer to status item 18, 2026-12-21): a number format
    // the core does not name, given as text, is refused with `core.units.unreadable`, and the
    // project is unchanged.
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let before = parse(&p.query(&json!({"name": "project"}).to_string()));
    let a = parse(
        &p.apply(
            &json!({"command": info("Shanti Kunj", "chinese"), "author": {"person": A}, "time": 1})
                .to_string(),
        ),
    );
    assert_eq!(a["error"]["module"], "core.units.unreadable", "{a}");
    let after = parse(&p.query(&json!({"name": "project"}).to_string()));
    assert_eq!(before, after);
}
