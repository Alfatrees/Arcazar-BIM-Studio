//! Check V5 (R6): a stored history with version 1 of a test command opens after version 2
//! is registered, through its upgrade step, and an `upgrade` entry is recorded.

mod common;

use common::{apply, author, fixture, raw};
use core_model::{Entry, EntryKind, Registry, Session};

#[test]
fn format_versions_v1_history_opens_through_its_upgrade() {
    let f = fixture("v1-history.json");
    let project = core_model::ProjectId::parse(f["project"].as_str().unwrap()).unwrap();
    let option = core_model::BranchId::parse(f["option"].as_str().unwrap()).unwrap();
    // Since B0.14 an entry carries its change set (R9), so the stored history is written
    // again from the fixture's own commands, by an engine with only version 1 of
    // `test.label`, as such an engine stored them.
    let mut writer = Session::new(
        project.clone(),
        option.clone(),
        core_model::Bundle::standard(),
    )
    .with_registry(Registry::standard().with_test_label(1));
    for e in f["entries"].as_array().unwrap() {
        let who: core_model::Author = serde_json::from_value(e["author"].clone()).unwrap();
        writer
            .apply(
                raw(&e["command"]),
                &core_model::Context::new(who, e["time"].as_i64().unwrap()),
            )
            .unwrap();
    }
    let entries: Vec<Entry> = writer.history().to_vec();
    assert_eq!(entries.len(), 3);
    assert_eq!(entries[1].command.as_ref().unwrap().version, 1);

    let mut expected = Session::new(
        project.clone(),
        option.clone(),
        core_model::Bundle::standard(),
    );
    for (i, c) in f["expected_steps"].as_array().unwrap().iter().enumerate() {
        apply(&mut expected, c, i as i64);
    }

    let v2 = || Registry::standard().with_test_label(2);
    let (opened, upgrades) = Session::open_with(
        v2(),
        core_model::Opening {
            project: project.clone(),
            branch: option.clone(),
            bundle: core_model::Bundle::standard(),
            saved: None,
            entries: entries.clone(),
            stacks: core_model::Stacks::default(),
            texts: writer.texts().clone(),
        },
    )
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert_eq!(opened.state_hash(), expected.state_hash());
    assert_eq!(upgrades.len(), 1);
    let u = &upgrades[0];
    assert_eq!(u.kind, EntryKind::Upgrade);
    assert_eq!(u.upgrade_of, Some(2));
    assert_eq!(u.sequence, 4, "appended after the last entry");
    let c = u.command.as_ref().unwrap();
    assert_eq!((c.name.as_str(), c.version), ("test.label", 2));
    // The stored argument holds the text's reference (R14); the text behind it is the one
    // sent.
    let r: core_model::TextRef = serde_json::from_value(c.args["text"].clone()).unwrap();
    assert_eq!(opened.texts().text(&r), Some("renamed"));

    // Opened again with the upgrade entry stored, no second one is written.
    let mut all = entries.clone();
    all.extend(upgrades);
    let (again, more) = Session::open_with(
        v2(),
        core_model::Opening {
            project: project.clone(),
            branch: option.clone(),
            bundle: core_model::Bundle::standard(),
            saved: None,
            entries: all,
            stacks: core_model::Stacks::default(),
            texts: writer.texts().clone(),
        },
    )
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(more.is_empty());
    assert_eq!(again.state_hash(), expected.state_hash());

    // With only version 1 registered, version 1 opens as it is; version 2 is refused.
    let (mut v1, none) = Session::open_with(
        Registry::standard().with_test_label(1),
        core_model::Opening {
            project,
            branch: option,
            bundle: core_model::Bundle::standard(),
            saved: None,
            entries,
            stacks: core_model::Stacks::default(),
            texts: writer.texts().clone(),
        },
    )
    .map(|s| {
        let u = s.upgrades().to_vec();
        (s, u)
    })
    .unwrap();
    assert!(none.is_empty());
    assert_eq!(v1.state_hash(), expected.state_hash());
    let id = f["entries"][0]["command"]["args"]["id"].clone();
    let bad =
        serde_json::json!({"name": "test.label", "version": 2, "args": {"id": id, "text": "x"}});
    assert_eq!(
        v1.apply(raw(&bad), &core_model::Context::new(author(), 9))
            .unwrap_err()
            .code
            .as_str(),
        "UnsupportedFormatVersion"
    );
}
