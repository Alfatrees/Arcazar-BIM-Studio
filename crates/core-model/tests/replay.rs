//! Check V1 (R1, R2): the 500-command script replayed from empty, and opened from each
//! saved state plus the entries after it, gives the hash of the model that wrote it.

mod common;

use common::{author, empty, fixture, option, project, step};
use core_model::Session;

#[test]
fn replay_script_500_from_empty_and_from_every_saved_state() {
    let script = fixture("script-500.json");
    let t0 = script["time_start"].as_i64().unwrap();
    let mut live = empty();
    let mut saved = Vec::new();
    for (i, s) in script["steps"].as_array().unwrap().iter().enumerate() {
        step(&mut live, s, t0 + 1000 * i as i64).unwrap_or_else(|e| panic!("step {}: {e}", i + 1));
        if (i + 1) % 50 == 0 {
            saved.push(live.save_state());
        }
    }
    let end = live.state_hash();
    let entries = live.history().to_vec();
    assert_eq!(entries.len(), 500, "one entry per step");

    let (replayed, upgrades) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: None,
        entries: entries.clone(),
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(upgrades.is_empty());
    assert_eq!(replayed.state_hash(), end, "replay from empty");

    assert_eq!(saved.len(), 10);
    for st in saved {
        let seq = st.sequence();
        let after: Vec<_> = entries
            .iter()
            .filter(|e| e.sequence > seq)
            .cloned()
            .collect();
        let (opened, _) = Session::open(core_model::Opening {
            project: project(),
            branch: option(),
            bundle: core_model::Bundle::standard(),
            saved: Some(st),
            entries: after,
            stacks: core_model::Stacks::default(),
            texts: core_model::Texts::default(),
        })
        .map(|s| {
            let u = s.upgrades().to_vec();
            (s, u)
        })
        .unwrap();
        assert_eq!(
            opened.state_hash(),
            end,
            "opened from the saved state at sequence {seq}"
        );
    }
}

#[test]
fn replay_a_saved_state_is_due_every_200_commands() {
    let script = fixture("script-500.json");
    let mut live = empty();
    let mut due = Vec::new();
    for (i, s) in script["steps"].as_array().unwrap().iter().enumerate() {
        step(&mut live, s, i as i64).unwrap();
        if live.save_state_due() {
            due.push(i + 1);
        }
    }
    assert_eq!(due, vec![200, 400]);
}

#[test]
fn replay_undo_continues_after_opening_from_a_saved_state() {
    let script = fixture("script-500.json");
    let mut live = empty();
    for (i, s) in script["steps"]
        .as_array()
        .unwrap()
        .iter()
        .take(300)
        .enumerate()
    {
        step(&mut live, s, i as i64).unwrap();
    }
    let st = live.save_state();
    let (mut opened, _) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: Some(st),
        entries: vec![],
        // The host keeps the undo steps outside the saved state and hands them back (R10).
        stacks: live.stacks().clone(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    for k in 0..20 {
        live.undo(&core_model::Context::new(author(), k)).unwrap();
        opened.undo(&core_model::Context::new(author(), k)).unwrap();
        assert_eq!(opened.state_hash(), live.state_hash(), "undo {k}");
    }
}

/// Review finding F4 of B0.3: an `open` that replays past a multiple of 200 entries says a
/// saved state is due, since none was stored for that point; opened from the saved state
/// at 200, it does not.
#[test]
fn replay_a_saved_state_is_due_after_opening_past_200() {
    let script = fixture("script-500.json");
    let mut live = empty();
    let mut at_200 = None;
    for (i, s) in script["steps"]
        .as_array()
        .unwrap()
        .iter()
        .take(250)
        .enumerate()
    {
        step(&mut live, s, i as i64).unwrap();
        if i + 1 == 200 {
            at_200 = Some(live.save_state());
        }
    }
    let entries = live.history().to_vec();
    let (from_empty, _) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: None,
        entries: entries.clone(),
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(
        from_empty.save_state_due(),
        "250 entries replayed, none saved"
    );
    let after: Vec<_> = entries.into_iter().filter(|e| e.sequence > 200).collect();
    let (from_200, _) = Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: core_model::Bundle::standard(),
        saved: at_200,
        entries: after,
        stacks: core_model::Stacks::default(),
        texts: core_model::Texts::default(),
    })
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(
        !from_200.save_state_due(),
        "saved at 200, 50 entries replayed"
    );
}
