//! B0.14 V9 (R15): each command's argument schema, as the types generate it, equals the one
//! recorded for its version in `schema/commands/`. A change of fields without a new version
//! fails, naming the command; a new version with an upgrade step from the one before passes.
#![cfg(feature = "schema")]
// RECORD_SCHEMAS is read only to write a new version's file, never to judge one.
#![allow(clippy::disallowed_methods)]

use std::collections::BTreeMap;
use std::path::PathBuf;

use core_model::schema::{CommandSchema, drift, recorded};
use serde_json::json;

fn folder() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .join("schema")
        .join("commands")
}

#[test]
fn v9_every_command_schema_equals_the_one_recorded_for_its_version() {
    let current = core_model::schema::commands();
    assert!(current.len() >= 25, "every command has a schema");
    // A command's first version, or a new one, is recorded by running this test once with
    // RECORD_SCHEMAS=1. A file already recorded is never written again.
    if std::env::var("RECORD_SCHEMAS").is_ok() {
        core_model::schema::record_missing(&folder(), &current).unwrap();
    }
    let faults = drift(&current, &recorded(&folder()).unwrap());
    assert!(faults.is_empty(), "{}", faults.join("\n"));
}

fn one(name: &str, version: u32, fields: &[&str], upgrades_from: Option<u32>) -> CommandSchema {
    let properties: serde_json::Map<String, serde_json::Value> = fields
        .iter()
        .map(|f| ((*f).to_string(), json!({"type": "number"})))
        .collect();
    CommandSchema {
        name: name.to_string(),
        version,
        schema: json!({"type": "object", "properties": properties}),
        upgrades_from,
    }
}

#[test]
fn v9_a_changed_schema_without_a_new_version_fails_naming_the_command() {
    let before = one("zone.add", 1, &["a"], None);
    let mut kept = BTreeMap::new();
    kept.insert(("zone.add".to_string(), 1), before.schema.clone());
    let changed = one("zone.add", 1, &["a", "b"], None);
    let faults = drift(&[changed], &kept);
    assert_eq!(faults.len(), 1, "{faults:?}");
    assert!(
        faults[0].contains("zone.add") && faults[0].contains("version 1"),
        "{faults:?}"
    );
}

#[test]
fn v9_a_new_version_with_an_upgrade_step_passes_and_without_one_fails() {
    let mut kept = BTreeMap::new();
    kept.insert(
        ("zone.add".to_string(), 1),
        one("zone.add", 1, &["a"], None).schema,
    );
    let mut with_new = kept.clone();
    with_new.insert(
        ("zone.add".to_string(), 2),
        one("zone.add", 2, &["a", "b"], Some(1)).schema,
    );
    assert!(drift(&[one("zone.add", 2, &["a", "b"], Some(1))], &with_new).is_empty());
    let faults = drift(&[one("zone.add", 2, &["a", "b"], None)], &with_new);
    assert!(
        faults
            .iter()
            .any(|f| f.contains("zone.add") && f.contains("upgrade")),
        "{faults:?}"
    );
    // A new version whose schema was not recorded fails too.
    let faults = drift(&[one("zone.add", 2, &["a", "b"], Some(1))], &kept);
    assert!(
        faults
            .iter()
            .any(|f| f.contains("zone.add") && f.contains("version 2")),
        "{faults:?}"
    );
}
