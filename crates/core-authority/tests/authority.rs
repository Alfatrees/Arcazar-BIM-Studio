//! B0.14 checks V15 and V28 of `core.authority`, and the order of sequences.
#![allow(clippy::disallowed_methods)]

use core_authority::{Head, submit};
use core_model::{Author, BranchId, Bundle, Context, PersonId, ProjectId, RawCommand, Session};
use serde_json::{Value, json};

const BLOCK: &str = "0193c000000070008000000000000001";
const GROUND: &str = "0193c000000070008000000000000002";
const ROOM: &str = "0193c000000070008000000100000003";
const OTHER: &str = "0193c000000070008000000100000004";

fn who() -> Author {
    Author::person(PersonId::parse("0193c0000000700080000000000003ea").unwrap())
}

fn raw(v: Value) -> RawCommand {
    serde_json::from_value(v).unwrap()
}

fn rect(x0: f64, y0: f64, w: f64, d: f64) -> Value {
    json!([
        [x0, y0, 0.0],
        [x0 + w, y0, 0.0],
        [x0 + w, y0 + d, 0.0],
        [x0, y0 + d, 0.0]
    ])
}

fn head(s: &Session) -> Head {
    Head {
        branch: s.option().clone(),
        epoch: s.epoch(),
        sequence: s.sequence(),
    }
}

/// Submits `c` made on the session's current state.
fn now(s: &mut Session, c: Value) -> u64 {
    let base = (s.epoch(), s.sequence());
    let h = head(s);
    let ctx = Context::new(who(), 1).base(base.0, base.1);
    submit(s, &h, raw(c), &ctx).unwrap().sequence
}

/// A block, its ground level, and two rooms side by side.
fn house() -> Session {
    let project = ProjectId::parse("0193d000000070008000000000000001").unwrap();
    let branch = BranchId::parse("0193d000000070008000000000000002").unwrap();
    let mut s = Session::new(project, branch, Bundle::standard());
    now(
        &mut s,
        json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [6.0, 5.0], "width": 12.0,
            "depth": 10.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
    );
    now(
        &mut s,
        json!({"name": "level.add", "version": 1, "args": {"id": GROUND, "parent": BLOCK,
            "name": "Ground", "elevation": 0.0}}),
    );
    for (id, x) in [(ROOM, 0.0), (OTHER, 4.0)] {
        now(
            &mut s,
            json!({"name": "space.place", "version": 1, "args": {"id": id, "level": GROUND,
                "type": "bedroom", "name": "Bedroom", "outline": rect(x, 0.0, 3.5, 3.5)}}),
        );
    }
    s
}

fn reshape(id: &str, w: f64) -> Value {
    json!({"name": "space.reshape", "version": 1, "args": {"id": id, "outline": rect(0.0, 5.0, w, 3.5)}})
}

fn rename(id: &str, name: &str) -> Value {
    json!({"name": "object.set_parameter", "version": 1, "args": {"id": id, "name": "name", "value": name}})
}

fn delete(id: &str) -> Value {
    json!({"name": "object.delete", "version": 1, "args": {"id": id}})
}

/// `c` made on `base`, submitted now.
fn on(s: &mut Session, base: (u64, u64), c: Value) -> Result<u64, core_model::ModelError> {
    let h = head(s);
    let ctx = Context::new(who(), 2).base(base.0, base.1);
    submit(s, &h, raw(c), &ctx).map(|r| r.sequence)
}

// V28 -----------------------------------------------------------------------------------

#[test]
fn v28_a_second_command_on_a_changed_element_is_refused_unless_rebasable() {
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    // The first: the room reshaped, at the next sequence.
    let first = on(&mut s, base, reshape(ROOM, 4.0)).unwrap();
    assert_eq!(first, base.1 + 1);
    // The second, made on the same base: deleting the room is not rebasable. Refused, the
    // first's change set named, nothing written.
    let (hash, seq) = (s.state_hash(), s.sequence());
    let e = on(&mut s, base, delete(ROOM)).unwrap_err();
    assert_eq!(e.module_code, Some("core.authority.stale_base"), "{e}");
    assert!(
        e.message
            .starts_with("This change was made on an older state and cannot be applied as it is"),
        "{e}"
    );
    assert!(e.message.contains(&format!("change set {first}")), "{e}");
    assert_eq!(e.detail, Some(json!({"conflicts": [first]})));
    assert_eq!((s.state_hash(), s.sequence()), (hash, seq));
    // A rebasable one, a renaming, is validated against the current state and applied.
    let renamed = on(&mut s, base, rename(ROOM, "Guest room")).unwrap();
    assert_eq!(renamed, first + 1);
    assert_eq!(
        s.history().last().unwrap().base,
        Some(core_model::Base {
            epoch: base.0,
            sequence: base.1
        }),
        "the entry keeps the base it was made on"
    );
    // One whose element is unchanged since the base applies: the other room deleted.
    assert_eq!(on(&mut s, base, delete(OTHER)).unwrap(), renamed + 1);
}

#[test]
fn v28_a_rebasable_command_that_no_longer_holds_is_refused_by_its_own_check() {
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    on(&mut s, base, delete(ROOM)).unwrap();
    let seq = s.sequence();
    let e = on(&mut s, base, rename(ROOM, "Guest room")).unwrap_err();
    assert_ne!(e.module_code, Some("core.authority.stale_base"), "{e}");
    assert_eq!(s.sequence(), seq);
}

#[test]
fn v28_an_element_touched_only_through_the_change_set_counts() {
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    // The first changes a room; the second deletes its level, which names only the level
    // but takes its rooms with it in its change set.
    let first = on(&mut s, base, reshape(ROOM, 4.0)).unwrap();
    let e = on(&mut s, base, delete(GROUND)).unwrap_err();
    assert_eq!(e.module_code, Some("core.authority.stale_base"), "{e}");
    assert_eq!(e.detail, Some(json!({"conflicts": [first]})));
}

#[test]
fn a_base_in_an_older_or_unknown_epoch_or_none_at_all_is_refused() {
    let mut s = house();
    let (epoch, seq) = (s.epoch(), s.sequence());
    for ctx in [
        Context::new(who(), 3).base(epoch - 1, seq),
        Context::new(who(), 3).base(epoch + 1, 0),
        Context::new(who(), 3).base(epoch, seq + 1),
        Context::new(who(), 3),
    ] {
        let h = head(&s);
        let e = submit(&mut s, &h, raw(rename(ROOM, "x")), &ctx).unwrap_err();
        assert_eq!(
            e.module_code,
            Some("core.authority.stale_base"),
            "{ctx:?}: {e}"
        );
        assert_eq!(s.sequence(), seq);
    }
}

#[test]
fn a_head_that_is_not_the_sessions_is_refused() {
    let mut s = house();
    let seq = s.sequence();
    let ctx = Context::new(who(), 3).base(s.epoch(), seq);
    let mut h = head(&s);
    h.sequence -= 1;
    let e = submit(&mut s, &h, raw(rename(ROOM, "x")), &ctx).unwrap_err();
    assert_eq!(e.module_code, Some("core.authority.stale_base"), "{e}");
    let mut h = head(&s);
    h.branch = BranchId::parse("0193d000000070008000000000000009").unwrap();
    assert!(submit(&mut s, &h, raw(rename(ROOM, "x")), &ctx).is_err());
    assert_eq!(s.sequence(), seq);
}

#[test]
fn a_version_newer_than_the_engine_or_with_no_upgrade_is_refused() {
    let mut s = house();
    let seq = s.sequence();
    for version in [0, 9] {
        let mut c = rename(ROOM, "x");
        c["version"] = json!(version);
        let h = head(&s);
        let ctx = Context::new(who(), 3).base(s.epoch(), seq);
        let e = submit(&mut s, &h, raw(c), &ctx).unwrap_err();
        assert_eq!(e.module_code, Some("core.authority.version"), "{e}");
        assert_eq!(
            e.message,
            "This command's version is newer than this engine, or older with no upgrade step"
        );
    }
    assert_eq!(s.sequence(), seq);
}

#[test]
fn a_resend_returns_the_first_result_whatever_its_base() {
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    let client = "0193e000000070008000000000000001";
    let h = head(&s);
    let ctx = Context::new(who(), 4).base(base.0, base.1).client(client);
    let first = submit(&mut s, &h, raw(reshape(ROOM, 4.0)), &ctx).unwrap();
    // Sent again: the room has changed since the base (by this very command), yet the
    // first result comes back and nothing more is written.
    let h = head(&s);
    let again = submit(&mut s, &h, raw(reshape(ROOM, 4.0)), &ctx).unwrap();
    assert_eq!(again.sequence, first.sequence);
    assert_eq!(s.sequence(), first.sequence);
}

#[test]
fn two_conflicting_change_sets_are_both_named_in_order() {
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    let first = on(&mut s, base, rename(ROOM, "a")).unwrap();
    let second = on(&mut s, base, rename(ROOM, "b")).unwrap();
    let e = on(&mut s, base, delete(ROOM)).unwrap_err();
    assert_eq!(e.module_code, Some("core.authority.stale_base"));
    assert!(
        e.message
            .contains(&format!("change sets {first}, {second}")),
        "{e}"
    );
    assert_eq!(e.detail, Some(json!({"conflicts": [first, second]})));
}

#[test]
fn a_stale_command_refused_on_the_current_state_is_named_by_its_arguments() {
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    // The room deleted since: deleting it again cannot be planned now, yet it is stale,
    // and the change set that deleted it is named.
    let first = on(&mut s, base, delete(ROOM)).unwrap();
    let e = on(&mut s, base, delete(ROOM)).unwrap_err();
    assert_eq!(e.module_code, Some("core.authority.stale_base"), "{e}");
    assert_eq!(e.detail, Some(json!({"conflicts": [first]})));
}

#[test]
fn only_a_change_to_what_a_command_touches_makes_it_stale() {
    // Review round 1: a recomputed value or a new property definition changes no stored
    // value the command touches, so the command applies; every refusal names a change set.
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    on(
        &mut s,
        base,
        json!({"name": "block.add", "version": 1, "args": {"id": "0193c000000070008000000000000021",
            "parent": "site", "name": "Shed", "footprint": {"box": {"centre": [30.0, 5.0],
            "width": 4.0, "depth": 4.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0,
            "base_level": 0.0}}),
    )
    .unwrap();
    on(
        &mut s,
        base,
        json!({"name": "property.define", "version": 1, "args": {"id": "prj.fire_zone",
            "label": "Fire zone", "type": "choice", "values": ["A", "B"], "kinds": ["block"]}}),
    )
    .unwrap();
    on(
        &mut s,
        base,
        json!({"name": "site.set_location", "version": 1, "args": {"latitude": 28.6,
            "longitude": 77.2, "north_angle": 0.1}}),
    )
    .unwrap();
    on(&mut s, base, delete(OTHER)).unwrap();
}

#[test]
fn a_base_older_than_the_entries_the_session_holds_is_refused_unless_rebasable() {
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    now(&mut s, rename(OTHER, "x"));
    // The session reopened from a state saved now: it holds no entry after the base, so
    // what changed since cannot be named.
    let mut s = Session::open(core_model::Opening {
        project: s.project().clone(),
        branch: s.option().clone(),
        bundle: Bundle::standard(),
        saved: Some(s.save_state()),
        entries: Vec::new(),
        stacks: core_model::Stacks::default(),
        texts: s.texts().clone(),
    })
    .unwrap();
    let seq = s.sequence();
    let e = on(&mut s, base, delete(ROOM)).unwrap_err();
    assert_eq!(e.module_code, Some("core.authority.stale_base"), "{e}");
    assert_eq!(s.sequence(), seq);
    // A rebasable command needs no history: it is validated against the current state.
    assert_eq!(on(&mut s, base, rename(ROOM, "y")).unwrap(), seq + 1);
}

// The order of sequences ----------------------------------------------------------------

#[test]
fn accepted_commands_take_consecutive_sequences_and_a_refused_one_takes_none() {
    let mut s = house();
    let start = s.sequence();
    let a = now(&mut s, rename(ROOM, "a"));
    let h = head(&s);
    let ctx = Context::new(who(), 5).base(s.epoch(), s.sequence());
    // Refused: it renames an object that does not exist.
    let ghost = "0193c0000000700080000000000000ff";
    assert!(submit(&mut s, &h, raw(rename(ghost, "x")), &ctx).is_err());
    let b = now(&mut s, rename(ROOM, "b"));
    let c = now(&mut s, rename(OTHER, "c"));
    assert_eq!((a, b, c), (start + 1, start + 2, start + 3));
    let r = {
        let h = head(&s);
        let ctx = Context::new(who(), 6).base(s.epoch(), s.sequence());
        submit(&mut s, &h, raw(rename(ROOM, "d")), &ctx).unwrap()
    };
    assert_eq!(
        (r.branch.clone(), r.epoch, r.sequence),
        (s.option().clone(), s.epoch(), c + 1)
    );
    assert_eq!(r.applied.entry.sequence, c + 1);
}

// V15 -----------------------------------------------------------------------------------

#[test]
fn v15_the_library_has_no_input_or_output() {
    let root = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    // Its source names no file, network or process interface.
    for f in std::fs::read_dir(root.join("src")).unwrap() {
        let path = f.unwrap().path();
        let text = std::fs::read_to_string(&path).unwrap();
        for word in [
            "std::fs",
            "std::net",
            "std::process",
            "std::env",
            "std::io",
            "std::{",
            "fs::",
            "net::",
            "process::",
            "io::",
            "File::",
        ] {
            assert!(!text.contains(word), "{} uses {word}", path.display());
        }
    }
    // It depends on no input, output, network or database crate.
    let cargo = std::env::var("CARGO").unwrap_or_else(|_| "cargo".to_string());
    let out = std::process::Command::new(cargo)
        .args([
            "tree",
            "-p",
            "core-authority",
            "-e",
            "normal",
            "--prefix",
            "none",
            "--format",
            "{p}",
        ])
        .current_dir(root)
        .output()
        .unwrap();
    assert!(
        out.status.success(),
        "{}",
        String::from_utf8_lossy(&out.stderr)
    );
    let tree = String::from_utf8_lossy(&out.stdout);
    let crates: std::collections::BTreeSet<&str> = tree
        .lines()
        .filter_map(|l| l.split_whitespace().next())
        .collect();
    assert!(crates.contains("core-model"), "{crates:?}");
    for bad in [
        "tokio",
        "async-std",
        "mio",
        "socket2",
        "reqwest",
        "hyper",
        "ureq",
        "postgres",
        "tokio-postgres",
        "sqlx",
        "rusqlite",
        "diesel",
        "pyo3",
        "wasm-bindgen",
        "web-sys",
        "js-sys",
        "notify",
        "tempfile",
        "walkdir",
    ] {
        assert!(!crates.contains(bad), "core-authority depends on {bad}");
    }
}

#[test]
fn a_whole_outline_or_project_record_made_on_an_older_state_is_not_rebased() {
    // Review round 1: replacing a whole set must not silently undo another's change.
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    let first = on(&mut s, base, reshape(ROOM, 4.0)).unwrap();
    let e = on(&mut s, base, reshape(ROOM, 3.0)).unwrap_err();
    assert_eq!(e.module_code, Some("core.authority.stale_base"), "{e}");
    assert_eq!(e.detail, Some(json!({"conflicts": [first]})));
    for name in ["project.set_info", "space.reshape", "object.set_outline"] {
        assert!(!s.registry().rebasable(name, 1), "{name}");
    }
}

#[test]
fn a_version_error_comes_before_any_base_check() {
    // Review round 2: a version the engine cannot read is reported as such, whatever the
    // base says (here none at all).
    let mut s = house();
    let mut c = rename(ROOM, "x");
    c["version"] = json!(9);
    let h = head(&s);
    let e = submit(&mut s, &h, raw(c), &Context::new(who(), 7)).unwrap_err();
    assert_eq!(e.module_code, Some("core.authority.version"), "{e}");
}

#[test]
fn a_stale_command_naming_the_project_is_refused_as_stale() {
    // Review round 2: a confirmation of a project value, made before the project changed,
    // names `project`, not an identity; it is refused as stale, naming the change set.
    let mut s = house();
    let base = (s.epoch(), s.sequence());
    let first = on(
        &mut s,
        base,
        json!({"name": "project.set_stage", "version": 1, "args": {"stage": "P2"}}),
    )
    .unwrap();
    let e = on(
        &mut s,
        base,
        json!({"name": "property.confirm", "version": 1, "args": {"lines": [
            {"element": "project", "property": "arc.project.stage"}]}}),
    )
    .unwrap_err();
    assert_eq!(e.module_code, Some("core.authority.stale_base"), "{e}");
    assert_eq!(e.detail, Some(json!({"conflicts": [first]})));
}

#[test]
fn b028_a_view_or_a_set_of_layers_kept_on_an_older_state_is_refused() {
    let mut s = house();
    let view = |scale: u32| json!({"name": "view.set", "version": 1, "args": {"key": "3d", "settings": {"scale": scale}}});
    let set = |layer: &str| json!({"name": "layer.keep_set", "version": 1, "args": {"name": "Mine", "states": {"hidden": [layer]}}});
    // Each replaces all that is kept, so the second would undo the first unseen.
    for [first, second] in [[view(50), view(20)], [set("map"), set("grid")]] {
        let base = (s.epoch(), s.sequence());
        on(&mut s, base, first).unwrap();
        let hash = s.state_hash();
        let e = on(&mut s, base, second).unwrap_err();
        assert_eq!(e.module_code, Some("core.authority.stale_base"), "{e}");
        assert_eq!(s.state_hash(), hash);
    }
}
