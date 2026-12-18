//! Check V4 (R5): two options branched from one point diverge without affecting each other,
//! each replays to its own hash, and the parent is unchanged.

mod common;

use common::{apply, author, empty, fixture, project, step};
use core_model::Session;
use serde_json::json;

#[test]
fn options_diverge_and_replay() {
    let script = fixture("script-500.json");
    let mut parent = empty();
    for (i, s) in script["steps"]
        .as_array()
        .unwrap()
        .iter()
        .take(120)
        .enumerate()
    {
        step(&mut parent, s, i as i64).unwrap();
    }
    let parent_hash = parent.state_hash();
    let parent_len = parent.history().len();

    let a_id = core_model::BranchId::parse("0193d0000000700080000000000000a1").unwrap();
    let b_id = core_model::BranchId::parse("0193d0000000700080000000000000b1").unwrap();
    let (a_rec, a_state) = parent.branch(a_id.clone(), "Option A").unwrap();
    let (b_rec, b_state) = parent.branch(b_id.clone(), "Option B").unwrap();
    assert_eq!(a_rec.parent, Some(common::option()));
    assert_eq!(a_rec.branched_at, 120);
    assert_eq!(b_rec.name, "Option B");

    let (mut a, _) = Session::open(core_model::Opening {
        project: project(),
        branch: a_id.clone(),
        bundle: core_model::Bundle::standard(),
        saved: Some(a_state.clone()),
        entries: vec![],
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    let (mut b, _) = Session::open(core_model::Opening {
        project: project(),
        branch: b_id.clone(),
        bundle: core_model::Bundle::standard(),
        saved: Some(b_state.clone()),
        entries: vec![],
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert_eq!(a.state_hash(), parent_hash);
    assert!(
        a.undo(&core_model::Context::new(author(), 0)).is_err(),
        "a new option starts with an empty undo stack (D-030)"
    );

    apply(
        &mut a,
        &json!({"name": "zone.add", "version": 1, "args": {"id": "0193d0000000700080000000000000c1", "parent": "site", "name": "only in A", "use": "x"}}),
        1,
    );
    apply(
        &mut b,
        &json!({"name": "site.set_location", "version": 1, "args": {"latitude": 28.6, "longitude": 77.2, "north_angle": 0.1}}),
        1,
    );
    apply(
        &mut b,
        &json!({"name": "zone.add", "version": 1, "args": {"id": "0193d0000000700080000000000000c1", "parent": "site", "name": "B's own", "use": "y"}}),
        2,
    );

    assert_ne!(a.state_hash(), b.state_hash());
    assert_eq!(parent.state_hash(), parent_hash, "the parent is unchanged");
    assert_eq!(parent.history().len(), parent_len);
    assert!(a.history().iter().all(|e| e.option == a_id));
    assert!(b.history().iter().all(|e| e.option == b_id));
    assert_eq!(
        a.history()[0].sequence,
        1,
        "each option's history starts at 1"
    );

    let (a2, _) = Session::open(core_model::Opening {
        project: project(),
        branch: a_id,
        bundle: core_model::Bundle::standard(),
        saved: Some(a_state),
        entries: a.history().to_vec(),
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    let (b2, _) = Session::open(core_model::Opening {
        project: project(),
        branch: b_id,
        bundle: core_model::Bundle::standard(),
        saved: Some(b_state),
        entries: b.history().to_vec(),
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert_eq!(a2.state_hash(), a.state_hash());
    assert_eq!(b2.state_hash(), b.state_hash());
}
