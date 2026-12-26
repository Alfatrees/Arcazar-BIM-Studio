//! B0.14 acceptance checks of `core.model` (specification section 7): bounded and validated
//! undo outside saved states (V4, V27), the pinned catalogue (V5), the stored-state
//! fingerprint (V6), epoch and parameter hash (V7), text references (V8), old formats
//! refused (V10) and the design stage in every entry (V33). V1 is `one_tolerance.rs`, V2 the
//! doc tests of `src/id.rs`, V3 `replay_facts.rs`, V9 `schema_versions.rs`.

mod common;

#[path = "common/host.rs"]
mod host;

use common::{author, project};
use core_model::{Author, Bundle, ErrorCode, Opening, SavedState, Session, Stacks, Texts};
use host::Host;
use host::branch;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};

fn person(n: u8) -> Author {
    Author::person(
        core_model::PersonId::parse(&format!("0193d00000007000800000000000{n:04x}")).unwrap(),
    )
}

/// An agent run's author, its run numbered `n`, on behalf of person `n`.
fn agent(n: u8) -> Author {
    Author::agent_run(
        core_model::AgentRunId::parse(&format!("0193d00000007000800000000001{n:04x}")).unwrap(),
        core_model::PersonId::parse(&format!("0193d00000007000800000000000{n:04x}")).unwrap(),
    )
}

fn id(n: u32) -> String {
    format!("0193d0000000700080000000{n:08x}")
}

fn block(n: u32) -> Value {
    json!({"name": "block.add", "version": 2, "args": {
        "id": id(n), "parent": "site", "name": format!("Block {n}"),
        "footprint": {"box": {"centre": [0.0, 0.0], "width": 10.0, "depth": 10.0, "rotation": 0.0}},
        "floors": 2, "floor_height": 3.0, "base_level": 0.0}})
}

/// An `object.set_properties` command whose lines were read now, as the Properties panel
/// reads them: `seen_at` is the session's sequence (D-088 item 5).
fn set(s: &Session, element: &str, lines: &[(&str, Value)]) -> Value {
    let seen = s.sequence();
    let lines: Vec<Value> = lines
        .iter()
        .map(|(p, v)| json!({"element": element, "property": p, "value": v, "seen_at": seen}))
        .collect();
    json!({"name": "object.set_properties", "version": 1, "args": {"lines": lines}})
}

fn floor_height(s: &Session, block: &str) -> Value {
    s.property(block, "arc.block.floor_height")
        .map_or(Value::Null, |r| r.value)
}

fn name(s: &Session, block: &str) -> Value {
    s.property(block, "arc.name")
        .map_or(Value::Null, |r| r.value)
}

// V4 -------------------------------------------------------------------------------------

#[test]
fn v4_undo_is_capped_at_500_per_branch_kept_outside_saved_states_and_survives_reopening() {
    let (a, b) = (person(0xa), agent(0xb));
    let mut h = Host::new(Bundle::standard());
    h.apply(&a, &block(1)).unwrap();
    // 1 block and 509 height changes: 510 commands by two actors in turn (D-134). One shared
    // stack per branch keeps the latest 500, whoever made them.
    for i in 0..509 {
        let height = 3.0 + f64::from(i % 7) * 0.1;
        let who = if i % 2 == 0 { &b } else { &a };
        h.apply(
            who,
            &set(&h.s, &id(1), &[("arc.block.floor_height", json!(height))]),
        )
        .unwrap();
    }
    for n in 1..=500 {
        h.undo(&a).unwrap_or_else(|e| panic!("undo {n}: {e}"));
    }
    let e = h.undo(&a).unwrap_err();
    assert_eq!(e.code, ErrorCode::NothingToUndo, "{e}");

    // No saved state holds undo data.
    h.save();
    let text = serde_json::to_string(h.saved.as_ref().unwrap()).unwrap();
    assert!(
        !text.contains("\"undo\"") && !text.contains("\"redo\""),
        "{text}"
    );

    // 10 undos, close, open, 10 redos: back where it was before the undos.
    let mut h = Host::new(Bundle::standard());
    h.apply(&a, &block(1)).unwrap();
    for i in 0..20 {
        let who = if i % 2 == 0 { &b } else { &a };
        h.apply(
            who,
            &set(
                &h.s,
                &id(1),
                &[("arc.block.floor_height", json!(3.0 + f64::from(i) * 0.05))],
            ),
        )
        .unwrap();
    }
    let before = h.s.stored_fingerprint();
    for _ in 0..10 {
        h.undo(&a).unwrap();
    }
    h.save();
    h.reopen();
    for n in 1..=10 {
        h.redo(&a)
            .unwrap_or_else(|e| panic!("redo {n} after reopening: {e}"));
    }
    assert_eq!(h.s.stored_fingerprint(), before);
}

// V27 ------------------------------------------------------------------------------------

#[test]
fn v27_undo_steps_back_through_the_latest_change_whoever_made_it() {
    let (a, b) = (person(0xa), agent(0xb));
    let mut h = Host::new(Bundle::standard());
    h.apply(&a, &block(1)).unwrap();
    // block(1) is made 3.0 m floor to floor and named "Block 1".
    h.apply(
        &a,
        &set(
            &h.s,
            &id(1),
            &[
                ("arc.block.floor_height", json!(3.5)),
                ("arc.name", json!("North")),
            ],
        ),
    )
    .unwrap();
    h.apply(
        &b,
        &set(&h.s, &id(1), &[("arc.block.floor_height", json!(4.0))]),
    )
    .unwrap();
    // A's undo takes back B's change, the latest: the height returns to A's 3.5 m.
    h.undo(&a).unwrap();
    assert_eq!(floor_height(&h.s, &id(1)), json!(3.5));
    assert_eq!(name(&h.s, &id(1)), json!("North"));
    // A's second undo takes back A's own change: both as the block was made.
    h.undo(&a).unwrap();
    assert_eq!(floor_height(&h.s, &id(1)), json!(3.0));
    assert_eq!(name(&h.s, &id(1)), json!("Block 1"));
    // Redo puts them back in order: A's change, then B's.
    h.redo(&a).unwrap();
    assert_eq!(floor_height(&h.s, &id(1)), json!(3.5));
    h.redo(&a).unwrap();
    assert_eq!(floor_height(&h.s, &id(1)), json!(4.0));
}

#[test]
fn v27_an_undo_whose_step_no_longer_matches_the_model_is_refused_and_changes_nothing() {
    let (a, b) = (person(0xa), agent(0xb));
    let mut h = Host::new(Bundle::standard());
    // A makes a zone; B puts a block in it. The host then hands back stacks out of step with
    // the history: they end at A's zone, as if B's block had never been kept. Undoing the
    // zone would leave B's block with a parent that does not exist, which no command could
    // make.
    h.apply(
        &a,
        &json!({"name": "zone.add", "version": 1, "args": {
        "id": id(7), "parent": "site", "name": "Zone", "use": "residential"}}),
    )
    .unwrap();
    let stale = h.stacks.clone();
    let mut c = block(1);
    c["args"]["parent"] = json!(id(7));
    let made = h.apply(&b, &c).unwrap();
    h.stacks = stale;
    h.reopen();
    let before = h.s.stored_fingerprint();
    let e = h.undo(&a).unwrap_err();
    assert_eq!(e.module_code, Some("core.model.undo_conflict"), "{e}");
    // The orphan names its own change: "(change 2)".
    assert!(
        e.message
            .contains(&format!("(change {})", made.entry.sequence)),
        "{e}"
    );
    assert_eq!(h.s.stored_fingerprint(), before);
}

#[test]
fn v27_an_undo_whose_value_was_changed_since_is_refused_whole_and_names_the_change() {
    // Review of T10a, finding 2: stacks handed back out of step end at A's step, though an
    // agent changed the same height since. Taking A's step back in part would leave the
    // agent's value standing, which D-134 rejects: the undo is refused instead.
    let (a, b) = (person(0xa), agent(0xb));
    let mut h = Host::new(Bundle::standard());
    h.apply(&a, &block(1)).unwrap();
    h.apply(
        &a,
        &set(
            &h.s,
            &id(1),
            &[
                ("arc.block.floor_height", json!(3.5)),
                ("arc.name", json!("North")),
            ],
        ),
    )
    .unwrap();
    let stale = h.stacks.clone();
    let made = h
        .apply(
            &b,
            &set(&h.s, &id(1), &[("arc.block.floor_height", json!(4.0))]),
        )
        .unwrap();
    h.stacks = stale;
    h.reopen();
    let before = h.s.stored_fingerprint();
    let e = h.undo(&a).unwrap_err();
    assert_eq!(e.module_code, Some("core.model.undo_conflict"), "{e}");
    // Entry 3 is the agent's: "was changed by change 3 since".
    assert!(
        e.message
            .contains(&format!("changed by change {} since", made.entry.sequence)),
        "{e}"
    );
    assert_eq!(h.s.stored_fingerprint(), before);
}

#[test]
fn v27_a_group_whose_value_was_changed_since_is_refused_whole() {
    // Review of T10a, finding 4: the same with a three-command group under the stale top.
    let (a, b) = (person(0xa), agent(0xb));
    let mut h = Host::new(Bundle::standard());
    h.apply(&a, &block(1)).unwrap();
    let group = "0193d00000007000800000000000beef";
    for (i, height) in [3.2, 3.4, 3.6].into_iter().enumerate() {
        let ctx = h.ctx(&a).group(group);
        let mut c = set(&h.s, &id(1), &[("arc.block.floor_height", json!(height))]);
        if i == 1 {
            c = set(&h.s, &id(1), &[("arc.name", json!("Grouped"))]);
        }
        let applied = h.s.apply(serde_json::from_value(c).unwrap(), &ctx).unwrap();
        h.keep(&applied);
    }
    let stale = h.stacks.clone();
    let made = h
        .apply(&b, &set(&h.s, &id(1), &[("arc.name", json!("B's name"))]))
        .unwrap();
    h.stacks = stale;
    h.reopen();
    let before = h.s.stored_fingerprint();
    let e = h.undo(&a).unwrap_err();
    assert_eq!(e.module_code, Some("core.model.undo_conflict"), "{e}");
    assert!(
        e.message
            .contains(&format!("changed by change {} since", made.entry.sequence)),
        "{e}"
    );
    assert_eq!(h.s.stored_fingerprint(), before);
}

#[test]
fn a_change_by_anyone_empties_the_redo_stack() {
    // D-134 item 1, review of T10a finding 5: A's undone step cannot be redone once the
    // agent has made a change.
    let (a, b) = (person(0xa), agent(0xb));
    let mut h = Host::new(Bundle::standard());
    h.apply(&a, &block(1)).unwrap();
    h.apply(
        &a,
        &set(&h.s, &id(1), &[("arc.block.floor_height", json!(3.5))]),
    )
    .unwrap();
    h.undo(&a).unwrap();
    h.apply(&b, &set(&h.s, &id(1), &[("arc.name", json!("Agent's"))]))
        .unwrap();
    let e = h.redo(&a).unwrap_err();
    assert_eq!(e.code, ErrorCode::NothingToRedo, "{e}");
}

#[test]
fn v27_a_group_is_taken_back_whole_by_one_undo_and_put_back_whole_by_one_redo() {
    let a = person(0xa);
    let mut h = Host::new(Bundle::standard());
    h.apply(&a, &block(1)).unwrap();
    let group = "0193d00000007000800000000000beef";
    // Three commands in one group: height 3.2, name "Grouped", height 3.6.
    for (i, height) in [3.2, 3.4, 3.6].into_iter().enumerate() {
        let ctx = h.ctx(&a).group(group);
        let mut c = set(&h.s, &id(1), &[("arc.block.floor_height", json!(height))]);
        if i == 1 {
            c = set(&h.s, &id(1), &[("arc.name", json!("Grouped"))]);
        }
        let applied = h.s.apply(serde_json::from_value(c).unwrap(), &ctx).unwrap();
        h.keep(&applied);
    }
    h.undo(&a).unwrap();
    assert_eq!(floor_height(&h.s, &id(1)), json!(3.0));
    assert_eq!(name(&h.s, &id(1)), json!("Block 1"));
    h.redo(&a).unwrap();
    assert_eq!(floor_height(&h.s, &id(1)), json!(3.6));
    assert_eq!(name(&h.s, &id(1)), json!("Grouped"));
}

// V5 -------------------------------------------------------------------------------------

#[test]
fn v5_a_project_keeps_its_pinned_catalogue_when_the_standard_one_changes() {
    // The changed value: the usual most of the floor-to-floor height, 4.5 m in the shipped
    // catalogue (`properties.json`), raised to 5.0 m. A block 4.6 m floor to floor is
    // outside 2.7 to 4.5 m, so it carries the usual-range note under the old catalogue and
    // none under the new one (D-100).
    let old = Bundle::standard();
    let new = old
        .with_changed_property("arc.block.floor_height", "usual_max", json!(5.0))
        .unwrap();
    assert_ne!(old.fingerprint(), new.fingerprint());
    let mut tall = block(1);
    tall["args"]["floor_height"] = json!(4.6);
    let note = |s: &Session| {
        let (_, shown) = s.shown_properties(&id(1)).unwrap();
        shown
            .into_iter()
            .find(|p| p.property == "arc.block.floor_height")
            .and_then(|p| p.note)
    };

    let mut x = Host::new(old.clone());
    x.apply(&author(), &tall).unwrap();
    x.save();
    // X is opened again with the bundle of its pin: it reads the old value and the old hash.
    x.reopen();
    assert_eq!(x.s.pin().standard, old.fingerprint());
    let shown = note(&x.s).expect("the old catalogue's usual range applies");
    assert!(shown.contains("4.5"), "{shown}");
    // Offered the new bundle instead, X is refused: never computed from another bundle.
    let e = Session::open(Opening {
        project: project(),
        branch: branch(),
        bundle: new.clone(),
        saved: x.saved.clone(),
        entries: Vec::new(),
        stacks: Stacks::default(),
        texts: x.texts.clone(),
    })
    .unwrap_err();
    assert_eq!(e.module_code, Some("core.model.bundle_mismatch"), "{e}");
    // A new project reads the new value.
    let mut y = Host::new(new.clone());
    y.apply(&author(), &tall).unwrap();
    assert_eq!(y.s.pin().standard, new.fingerprint());
    assert_eq!(note(&y.s), None);
}

// V6 -------------------------------------------------------------------------------------

#[test]
fn v6_the_stored_fingerprint_covers_stored_values_only() {
    let mut h = Host::new(Bundle::standard());
    h.apply(&author(), &block(1)).unwrap();
    let stored = h.s.stored_fingerprint();
    let results = h.s.result_values_fingerprint();
    // A query changes nothing stored.
    let _ = h.s.objects();
    let _ = h.s.values("site");
    assert_eq!(h.s.stored_fingerprint(), stored);
    // Working the computed values out again changes nothing stored.
    h.s.recompute().unwrap();
    assert_eq!(h.s.stored_fingerprint(), stored);
    assert_eq!(h.s.result_values_fingerprint(), results);
    // One changed stored value changes it.
    h.apply(
        &author(),
        &set(&h.s, &id(1), &[("arc.block.floor_height", json!(3.1))]),
    )
    .unwrap();
    assert_ne!(h.s.stored_fingerprint(), stored);
}

// V7 -------------------------------------------------------------------------------------

#[test]
fn v7_every_entry_carries_epoch_and_the_hash_of_its_canonical_parameters() {
    let mut h = Host::new(Bundle::standard());
    let a = h.apply(
        &author(),
        &json!({"name": "object.set_parameter", "version": 1, "args":
        {"value": 3, "name": "floors", "id": id(1)}}),
    );
    assert!(a.is_err(), "no block yet");
    let a = h.apply(&author(), &block(1)).unwrap();
    assert_eq!(a.entry.epoch, 1);
    let a = h
        .apply(
            &author(),
            &json!({"name": "object.set_parameter", "version": 1, "args":
            {"value": 3, "name": "floors", "id": id(1)}}),
        )
        .unwrap();
    // The canonical text: keys in order, no spaces (canon.rs).
    let canonical = format!(r#"{{"id":"{}","name":"floors","value":3}}"#, id(1));
    let expected: String = Sha256::digest(canonical.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    assert_eq!(a.entry.params_hash, expected);
    assert_eq!(a.entry.epoch, 1);
}

#[test]
fn v7_a_resend_returns_the_stored_result_and_different_values_are_refused() {
    let mut h = Host::new(Bundle::standard());
    h.apply(&author(), &block(1)).unwrap();
    let ctx = h.ctx(&author());
    let c = json!({"name": "object.set_parameter", "version": 1, "args":
        {"id": id(1), "name": "floors", "value": 4}});
    let first =
        h.s.apply(serde_json::from_value(c.clone()).unwrap(), &ctx)
            .unwrap();
    h.keep(&first);
    let again = h.s.apply(serde_json::from_value(c).unwrap(), &ctx).unwrap();
    assert_eq!(
        again.entry, first.entry,
        "the stored result, not a second change"
    );
    assert_eq!(h.s.sequence(), first.entry.sequence);
    let other = json!({"name": "object.set_parameter", "version": 1, "args":
        {"id": id(1), "name": "floors", "value": 5}});
    let e =
        h.s.apply(serde_json::from_value(other).unwrap(), &ctx)
            .unwrap_err();
    assert_eq!(e.module_code, Some("core.model.params_mismatch"), "{e}");
    assert_eq!(
        e.message,
        "This change was already sent with different values"
    );
}

// V8 -------------------------------------------------------------------------------------

#[test]
fn v8_free_text_is_held_by_reference_and_the_fingerprint_covers_the_reference_only() {
    // A room sits on a level: a block, a level of its own on it, and the room on that.
    let mut h = Host::new(Bundle::standard());
    h.apply(&author(), &block(1)).unwrap();
    h.apply(
        &author(),
        &json!({"name": "level.add", "version": 1, "args": {
        "id": id(2), "parent": id(1), "name": "Upper", "elevation": 6.0}}),
    )
    .unwrap();
    h.apply(
        &author(),
        &json!({"name": "space.add", "version": 1, "args": {
        "id": id(3), "parent": id(2), "name": "Living", "target_area": 20.0}}),
    )
    .unwrap();
    let before = h.s.text_ref(&id(3), "name").unwrap();
    h.apply(
        &author(),
        &json!({"name": "object.set_parameter", "version": 1, "args":
        {"id": id(3), "name": "name", "value": "Lounge"}}),
    )
    .unwrap();
    let after = h.s.text_ref(&id(3), "name").unwrap();
    assert_eq!(after.id, before.id);
    assert_eq!(after.version, before.version + 1);
    assert_eq!(h.texts.text(&after), Some("Lounge"));
    // The model and its saved state hold no free text.
    let saved = serde_json::to_string(&h.s.save_state()).unwrap();
    assert!(
        !saved.contains("Living") && !saved.contains("Lounge"),
        "{saved}"
    );
    // Two models that differ only in the text behind the same reference: one fingerprint.
    let mut other = h.texts.clone();
    other.replace(&after, "Something else");
    let mut twin = Host::new(Bundle::standard());
    twin.texts = other;
    twin.saved = Some(h.s.save_state());
    twin.reopen();
    assert_eq!(twin.s.stored_fingerprint(), h.s.stored_fingerprint());
}

// V10 ------------------------------------------------------------------------------------

#[test]
fn v10_saved_states_of_formats_1_2_and_3_are_refused() {
    let mut h = Host::new(Bundle::standard());
    h.apply(&author(), &block(1)).unwrap();
    let state = serde_json::to_value(h.s.save_state()).unwrap();
    for format in [1, 2, 3] {
        let mut old = state.clone();
        old["format"] = json!(format);
        let saved: SavedState = serde_json::from_value(old).unwrap();
        let e = Session::open(Opening {
            project: project(),
            branch: branch(),
            bundle: Bundle::standard(),
            saved: Some(saved),
            entries: Vec::new(),
            stacks: Stacks::default(),
            texts: h.texts.clone(),
        })
        .unwrap_err();
        assert_eq!(
            e.module_code,
            Some("core.model.old_format"),
            "format {format}"
        );
        assert_eq!(
            e.message,
            format!(
                "This project was saved in an older format ({format}) and cannot be opened. \
                 Make it again in this version"
            )
        );
    }
}

#[test]
fn v10_the_saved_project_of_b0_11_is_refused() {
    // Replaces `v11_a_project_saved_before_b0_12_opens_unchanged` (D-115).
    let old = common::fixture("saved-format-2.json");
    let saved: Result<SavedState, _> = serde_json::from_value(old["saved"].clone());
    let e = match saved {
        Ok(saved) => Session::open(Opening {
            project: project(),
            branch: branch(),
            bundle: Bundle::standard(),
            saved: Some(saved),
            entries: Vec::new(),
            stacks: Stacks::default(),
            texts: Texts::default(),
        })
        .unwrap_err(),
        Err(e) => panic!("an old saved state must be read far enough to refuse it: {e}"),
    };
    assert_eq!(e.module_code, Some("core.model.old_format"), "{e}");
}

// V33 ------------------------------------------------------------------------------------

#[test]
fn v33_every_entry_records_the_design_stage_it_was_made_in() {
    let mut h = Host::new(Bundle::standard());
    assert_eq!(h.s.stage(), "P0");
    let one = h.apply(&author(), &block(1)).unwrap();
    let two = h
        .apply(
            &author(),
            &set(&h.s, &id(1), &[("arc.block.floor_height", json!(3.2))]),
        )
        .unwrap();
    let stage = h
        .apply(
            &author(),
            &json!({"name": "project.set_stage", "version": 1, "args": {"stage": "P2"}}),
        )
        .unwrap();
    let three = h
        .apply(
            &author(),
            &set(&h.s, &id(1), &[("arc.block.floor_height", json!(3.4))]),
        )
        .unwrap();
    assert_eq!(one.entry.design_stage, "P0");
    assert_eq!(two.entry.design_stage, "P0");
    assert_eq!(stage.entry.design_stage, "P0");
    assert_eq!(three.entry.design_stage, "P2");
    let e = h
        .apply(
            &author(),
            &json!({"name": "project.set_stage", "version": 1, "args": {"stage": "P14"}}),
        )
        .unwrap_err();
    assert_eq!(e.code, ErrorCode::InvalidArgument, "{e}");
}

// Review of the T4 copy (security review, 2026-12-19) -----------------------------------

#[test]
fn an_agent_run_cannot_change_the_length_unit_through_project_set_info() {
    // `object.set_properties` already refuses it (`core.model.unit_needs_a_person`, D-090
    // item 7's reason); `project.set_info` let it through.
    let mut h = Host::new(Bundle::standard());
    let person = author();
    let agent = Author::agent_run(
        core_model::AgentRunId::parse("0193d0000000700080000000000000aa").unwrap(),
        person.person.clone(),
    );
    let info = |units: &str| {
        json!({"name": "project.set_info", "version": 1, "args": {
            "name": "House", "units": units,
            "number_format": {"decimals": 2, "grouping": "international"}}})
    };
    h.apply(&person, &info("m")).unwrap();
    let e = h.apply(&agent, &info("mm")).unwrap_err();
    assert_eq!(e.module_code, Some("core.model.unit_needs_a_person"), "{e}");
    // The same units with another name are the agent's to give.
    h.apply(&agent, &info("m")).unwrap();
    h.apply(&person, &info("mm")).unwrap();
}

#[test]
fn b024_an_agent_run_cannot_choose_the_drawing_scale() {
    let mut h = Host::new(Bundle::standard());
    let person = author();
    let agent = Author::agent_run(
        core_model::AgentRunId::parse("0193d0000000700080000000000000aa").unwrap(),
        person.person.clone(),
    );
    let c = json!({"name": "project.set_drawing_scale", "version": 1, "args": {"scale": 200}});
    let e = h.apply(&agent, &c).unwrap_err();
    assert_eq!(
        e.module_code,
        Some("core.model.scale_needs_a_person"),
        "{e}"
    );
    h.apply(&person, &c).unwrap();
}

// Review of the core.model pull request -------------------------------------------------

#[test]
fn v8_the_log_and_the_undo_steps_hold_no_free_text_and_reopen() {
    // Finding 1: the stored command kept the name as typed.
    let mut h = Host::new(Bundle::standard());
    let mut b = block(1);
    b["args"]["name"] = json!("Secret Name");
    h.apply(&author(), &b).unwrap();
    h.apply(
        &author(),
        &json!({"name": "object.set_parameter", "version": 1, "args":
        {"id": id(1), "name": "name", "value": "Other Secret"}}),
    )
    .unwrap();
    h.undo(&author()).unwrap();
    for e in &h.entries {
        let text = serde_json::to_string(e).unwrap();
        assert!(
            !text.contains("Secret Name") && !text.contains("Other Secret"),
            "{text}"
        );
    }
    let stacks = serde_json::to_string(&h.stacks).unwrap();
    assert!(!stacks.contains("Secret"), "{stacks}");
    let live = h.s.stored_fingerprint();
    h.reopen();
    assert_eq!(h.s.stored_fingerprint(), live);
    let r = h.s.text_ref(&id(1), "name").unwrap();
    assert_eq!(h.texts.text(&r), Some("Secret Name"));
}

#[test]
fn a_saved_state_without_its_fingerprint_is_refused() {
    // Finding 3: an empty fingerprint skipped the check.
    let mut h = Host::new(Bundle::standard());
    h.apply(&author(), &block(1)).unwrap();
    let mut v = serde_json::to_value(h.s.save_state()).unwrap();
    v["fingerprint"] = json!("");
    let saved: SavedState = serde_json::from_value(v).unwrap();
    let e = Session::open(Opening {
        project: project(),
        branch: branch(),
        bundle: Bundle::standard(),
        saved: Some(saved),
        entries: Vec::new(),
        stacks: Stacks::default(),
        texts: h.texts.clone(),
    })
    .unwrap_err();
    assert_eq!(
        e.module_code,
        Some("core.model.fingerprint_mismatch"),
        "{e}"
    );
}

#[test]
fn a_saved_state_of_a_newer_format_is_refused_with_its_code() {
    // Finding 5: the refusal had no module code.
    let h = Host::new(Bundle::standard());
    let mut v = serde_json::to_value(h.s.save_state()).unwrap();
    v["format"] = json!(6); // One above the current: 5 from B0.9 (D-186).
    let saved: SavedState = serde_json::from_value(v).unwrap();
    let e = Session::open(Opening {
        project: project(),
        branch: branch(),
        bundle: Bundle::standard(),
        saved: Some(saved),
        entries: Vec::new(),
        stacks: Stacks::default(),
        texts: Texts::default(),
    })
    .unwrap_err();
    assert_eq!(e.code, ErrorCode::UnsupportedFormatVersion, "{e}");
    assert_eq!(e.module_code, Some("core.model.new_format"), "{e}");
}

#[test]
fn only_free_text_arguments_are_stored_by_reference() {
    // Review round 2: a name equal to the parent `site`, or to the object's own id, had the
    // parent and the id stored as the name's reference; replacing the text, as erasure will,
    // then stopped the project opening.
    let mut h = Host::new(Bundle::standard());
    let mut b = block(1);
    b["args"]["name"] = json!("site");
    h.apply(&author(), &b).unwrap();
    let mut b = block(2);
    b["args"]["name"] = json!(id(2));
    h.apply(&author(), &b).unwrap();
    let args = |i: usize| h.entries[i].command.as_ref().unwrap().args.clone();
    assert_eq!(args(0)["parent"], json!("site"));
    assert!(args(0)["name"].get("text_id").is_some(), "{}", args(0));
    assert_eq!(args(1)["id"], json!(id(2)));
    assert!(args(1)["name"].get("text_id").is_some(), "{}", args(1));
    // The texts replaced, as erasure will: the project still opens.
    for n in [1, 2] {
        let r = h.s.text_ref(&id(n), "name").unwrap();
        h.texts.replace(&r, "[erased]");
    }
    h.reopen();
    // Two blocks of two floors, each with its two levels: 2 x (1 + 2) = 6 objects.
    assert_eq!(h.s.model().objects.len(), 6);
}

#[test]
fn a_redo_whose_value_was_changed_since_is_refused_whole() {
    // Review of T10a round 2, finding 3: stacks handed back out of step still hold A's undone
    // step, though the agent changed the same height since. The redo is refused whole, names
    // the change, and the message gives no advice that cannot be followed.
    let (a, b) = (person(0xa), agent(0xb));
    let mut h = Host::new(Bundle::standard());
    h.apply(&a, &block(1)).unwrap();
    h.apply(
        &a,
        &set(&h.s, &id(1), &[("arc.block.floor_height", json!(3.5))]),
    )
    .unwrap();
    h.undo(&a).unwrap();
    let stale = h.stacks.clone();
    let made = h
        .apply(
            &b,
            &set(&h.s, &id(1), &[("arc.block.floor_height", json!(4.0))]),
        )
        .unwrap();
    h.stacks = stale;
    h.reopen();
    let before = h.s.stored_fingerprint();
    let e = h.redo(&a).unwrap_err();
    assert_eq!(e.module_code, Some("core.model.undo_conflict"), "{e}");
    assert!(
        e.message
            .contains(&format!("changed by change {} since", made.entry.sequence)),
        "{e}"
    );
    assert!(!e.message.contains("undo that change first"), "{e}");
    assert_eq!(h.s.stored_fingerprint(), before);
}
