//! Check V6 (R7): delete then undo restores the same identity; promotion keeps it; a second
//! `add` with a used identity is refused with `DuplicateIdentity`; identities survive replay
//! and branching.

mod common;

use common::{apply, author, empty, option, project, raw};
use core_model::Session;
use serde_json::json;

const S: &str = "0193d000000070008000000000001001";
const L: &str = "0193d000000070008000000000001002";

fn setup() -> Session {
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "sketch.add", "version": 1, "args": {"id": S, "parent": "site", "label": "box", "target_area": null,
            "shape": {"box": {"centre": [5.0, 5.0], "width": 4.0, "depth": 6.0, "rotation": 0.0, "floors": 2, "floor_height": 3.0}}}}),
        0,
    );
    s
}

fn zone_with_s() -> serde_json::Value {
    json!({"name": "zone.add", "version": 1, "args": {"id": S, "parent": "site", "name": "z", "use": "x"}})
}

#[test]
fn identities_delete_then_undo_restores_the_same_identity() {
    let mut s = setup();
    let before = s.state_hash();
    apply(
        &mut s,
        &json!({"name": "object.delete", "version": 1, "args": {"id": S}}),
        1,
    );
    assert!(s.object(S).is_none());
    s.undo(&core_model::Context::new(author(), 2)).unwrap();
    assert_eq!(s.object(S).unwrap().kind, "sketch");
    assert_eq!(s.state_hash(), before);
    s.redo(&core_model::Context::new(author(), 3)).unwrap();
    assert!(s.object(S).is_none());
}

#[test]
fn identities_promotion_keeps_the_identity() {
    let mut s = setup();
    apply(
        &mut s,
        &json!({"name": "sketch.promote", "version": 1, "args": {"id": S, "kind": "block"}}),
        1,
    );
    assert_eq!(s.object(S).unwrap().kind, "block");
    apply(
        &mut s,
        &json!({"name": "level.add", "version": 1, "args": {"id": L, "parent": S, "name": "G", "elevation": 0.0}}),
        2,
    );
    assert_eq!(s.object(L).unwrap().parent, S);
    s.undo(&core_model::Context::new(author(), 3)).unwrap();
    s.undo(&core_model::Context::new(author(), 4)).unwrap();
    assert_eq!(s.object(S).unwrap().kind, "sketch");
    s.redo(&core_model::Context::new(author(), 5)).unwrap();
    assert_eq!(s.object(S).unwrap().kind, "block");
}

#[test]
fn identities_a_used_identity_is_refused() {
    let mut s = setup();
    let code = |s: &mut Session, t| {
        s.apply(raw(&zone_with_s()), &core_model::Context::new(author(), t))
            .unwrap_err()
            .code
    };
    assert_eq!(code(&mut s, 1).as_str(), "DuplicateIdentity");
    apply(
        &mut s,
        &json!({"name": "object.delete", "version": 1, "args": {"id": S}}),
        2,
    );
    assert_eq!(
        code(&mut s, 3).as_str(),
        "DuplicateIdentity",
        "never reused after delete"
    );
    s.undo(&core_model::Context::new(author(), 4)).unwrap();
    s.undo(&core_model::Context::new(author(), 5)).unwrap();
    assert!(s.object(S).is_none(), "the add is undone");
    assert_eq!(
        code(&mut s, 6).as_str(),
        "DuplicateIdentity",
        "never reused after its add is undone"
    );
}

#[test]
fn identities_survive_replay_and_branching() {
    let s = setup();
    let (r, _) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: None,
        entries: s.history().to_vec(),
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(r.object(S).is_some());
    let a = core_model::BranchId::parse("0193d0000000700080000000000000a9").unwrap();
    let (_, st) = s.branch(a.clone(), "A").unwrap();
    let (mut b, _) = Session::open(core_model::Opening {
        project: project(),
        branch: a,
        bundle: core_model::Bundle::standard(),
        saved: Some(st),
        entries: vec![],
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(b.object(S).is_some());
    let e = b
        .apply(raw(&zone_with_s()), &core_model::Context::new(author(), 1))
        .unwrap_err();
    assert_eq!(e.code.as_str(), "DuplicateIdentity");
}
