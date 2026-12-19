//! Check V9 (R10), the entry part: every history entry carries all the fields of the
//! specification's section 5, with sequences from 1 and no gaps, and the time supplied.
//! The purity part of V9 is the Clippy configuration in `crates/core-model/clippy.toml`.

mod common;

use common::{author, empty, fixture, option, project, step};
use core_model::EntryKind;

#[test]
fn entries_carry_every_field() {
    let script = fixture("script-500.json");
    let mut s = empty();
    let steps = script["steps"].as_array().unwrap();
    for (i, st) in steps.iter().enumerate() {
        step(&mut s, st, 1_796_688_000_000 + i as i64).unwrap();
    }
    for (i, e) in s.history().iter().enumerate() {
        assert_eq!(e.project, project());
        assert_eq!(e.option, option());
        assert_eq!(e.sequence, i as u64 + 1, "sequence from 1, no gaps");
        assert_eq!(e.author, author());
        assert_eq!(e.time, 1_796_688_000_000 + i as i64, "the time supplied");
        match steps[i]["op"].as_str().unwrap() {
            "apply" => {
                assert_eq!(e.kind, EntryKind::Command);
                let c = e
                    .command
                    .as_ref()
                    .expect("a command entry carries its command");
                assert_eq!(c.name, steps[i]["command"]["name"]);
                assert_eq!(c.version, 1, "format version");
            }
            "undo" => assert_eq!(e.kind, EntryKind::Undo),
            _ => assert_eq!(e.kind, EntryKind::Redo),
        }
        let v = serde_json::to_value(e).unwrap();
        for field in [
            "project", "option", "sequence", "author", "kind", "command", "time",
        ] {
            assert!(
                v.get(field).is_some(),
                "entry {} has no field {field}: {v}",
                i + 1
            );
        }
    }
}

#[test]
fn entries_an_agent_run_names_the_person_who_started_it() {
    let mut s = empty();
    let a = core_model::Author::agent_run(
        core_model::AgentRunId::parse("0193d000000070008000000000000a01").unwrap(),
        core_model::PersonId::parse("0193d000000070008000000000000003").unwrap(),
    );
    let c = serde_json::json!({"name": "zone.add", "version": 1, "args": {"id": "0193d000000070008000000000000a02", "parent": "site", "name": "z", "use": "x"}});
    s.apply(common::raw(&c), &core_model::Context::new(a.clone(), 5))
        .unwrap();
    let v = serde_json::to_value(&s.history()[0]).unwrap();
    assert_eq!(v["author"]["agent_run"], "0193d000000070008000000000000a01");
    assert_eq!(v["author"]["person"], "0193d000000070008000000000000003");
}
