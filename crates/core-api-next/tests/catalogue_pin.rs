//! B0.14 T11a (D-135): what the server needs of the core for the catalogue pin.
//!
//! - `project.upgrade_catalogue` records an approved upgrade in the history: a person's only,
//!   and not taken back by undo (R33).
//! - `open` takes the bundle of the project's pin; the shipped bundle is handed out with its
//!   fingerprint for the server to store (R40).
//! - The preview of a layer upgrade: every resolved value that changes, old and new, and a
//!   fingerprint (R33, V31).
//! - The catalogue's definitions of the kinds a model has, and of no other (R41, V36).
#![allow(clippy::disallowed_methods)]

use core_api_next::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";
const RUN: &str = "0193d0000000700080000000000000aa";
const BLOCK: &str = "0193d000000070008000000000000b01";

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

fn ask(p: &Project, name: &str) -> Value {
    let a = parse(&p.query(&json!({"name": name}).to_string()));
    assert!(a.get("ok").is_some(), "{a}");
    a["ok"].clone()
}

fn upgrade(version: &str, preview: &str) -> Value {
    json!({"name": "project.upgrade_catalogue", "version": 1, "args": {
        "catalogue_version": version, "preview": preview}})
}

fn new_project() -> Project {
    Project::open(&json!({"project": P, "option": O}).to_string()).unwrap()
}

// project.upgrade_catalogue ---------------------------------------------------------------

#[test]
fn a_persons_upgrade_records_the_catalogue_version_and_is_not_undone() {
    let mut p = new_project();
    let preview = "a".repeat(64);
    let a = parse(
        &p.apply(
            &json!({"command": upgrade("office-2", &preview), "author": {"person": A}, "time": 1})
                .to_string(),
        ),
    );
    assert!(a.get("ok").is_some(), "{a}");
    assert_eq!(ask(&p, "pin")["catalogue_version"], "office-2");
    // The pin moves only by another approved upgrade: undo has nothing to take back.
    assert_eq!(ask(&p, "steps"), json!({"undo": null, "redo": null}));
}

#[test]
fn an_agent_runs_upgrade_is_refused() {
    let mut p = new_project();
    let a = parse(
        &p.apply(
            &json!({"command": upgrade("office-2", &"a".repeat(64)),
            "author": {"person": A, "agent_run": RUN}, "time": 1})
            .to_string(),
        ),
    );
    assert_eq!(
        a["error"]["module"], "core.model.upgrade_needs_a_person",
        "{a}"
    );
}

#[test]
fn an_upgrade_naming_no_preview_fingerprint_is_refused() {
    let mut p = new_project();
    let a = parse(
        &p.apply(
            &json!({"command": upgrade("office-2", "not a fingerprint"), "author": {"person": A},
            "time": 1})
            .to_string(),
        ),
    );
    assert_eq!(a["error"]["code"], "InvalidArgument", "{a}");
}

// The bundle ------------------------------------------------------------------------------

fn shipped() -> Value {
    let b = parse(&core_api_next::standard_bundle());
    assert!(b.get("ok").is_some(), "{b}");
    b["ok"].clone()
}

#[test]
fn the_shipped_bundle_is_handed_out_with_the_fingerprint_a_new_project_pins() {
    let b = shipped();
    let fp = b["fingerprint"].as_str().unwrap();
    assert_eq!(fp.len(), 64, "{fp}");
    assert_eq!(ask(&new_project(), "pin")["standard"], fp);
    let paths: Vec<&str> = b["files"]
        .as_array()
        .unwrap()
        .iter()
        .map(|f| f[0].as_str().unwrap())
        .collect();
    assert!(paths.contains(&"properties.json"), "{paths:?}");
    assert!(
        paths.iter().any(|p| p.starts_with("templates/")),
        "{paths:?}"
    );
}

#[test]
fn a_project_opens_with_the_bundle_it_is_given_and_reopens_only_with_it() {
    // The test bundle: the shipped one with the usual most floor-to-floor height raised from
    // 4.5 m to 5.0 m, as V5 makes it.
    let mut files = shipped()["files"].as_array().unwrap().clone();
    let at = files
        .iter()
        .position(|f| f[0] == "properties.json")
        .unwrap();
    let mut all: Value = serde_json::from_str(files[at][1].as_str().unwrap()).unwrap();
    for d in all.as_array_mut().unwrap() {
        if d["id"] == "arc.block.floor_height" {
            d["usual_max"] = json!(5.0);
        }
    }
    files[at][1] = json!(all.to_string());
    let bundle = json!({"files": files});
    let p =
        Project::open(&json!({"project": P, "option": O, "bundle": bundle}).to_string()).unwrap();
    let pinned = ask(&p, "pin")["standard"].as_str().unwrap().to_string();
    assert_ne!(pinned, shipped()["fingerprint"].as_str().unwrap());
    let saved = parse(&p.save_state())["ok"].clone();
    // Opened again with the same bundle: the same pin.
    let again = Project::open(
        &json!({"project": P, "option": O, "saved_state": saved, "bundle": bundle}).to_string(),
    )
    .unwrap();
    assert_eq!(ask(&again, "pin")["standard"], pinned);
    // Opened with the shipped bundle in its place: refused, never computed from another.
    let e = Project::open(&json!({"project": P, "option": O, "saved_state": saved}).to_string())
        .err()
        .unwrap();
    assert_eq!(
        parse(&e)["error"]["module"],
        "core.model.bundle_mismatch",
        "{e}"
    );
}

// The preview -----------------------------------------------------------------------------

/// The office layer of `tests/server/test_library.py`: the kitchen's M size 3.0 by `depth`.
fn office(version: u32, depth: &str) -> Value {
    let text = format!(
        "{{\"layer\": \"office\", \"layer_version\": 1, \"space_types\": \
         {{\"kitchen\": {{\"presets\": {{\"M\": [3.0, {depth}]}}}}}}}}"
    );
    json!({"version": version, "file": "office.json", "text": text})
}

fn preview(from: Value, to: Value) -> Value {
    let a = parse(&core_api_next::preview_layers(
        &json!({"from": {"office": from, "project": null}, "to": {"office": to, "project": null}})
            .to_string(),
    ));
    assert!(a.get("ok").is_some(), "{a}");
    a["ok"].clone()
}

#[test]
fn the_preview_lists_each_resolved_value_that_changes_with_old_and_new() {
    // Office version 1 makes the kitchen's M size 3.0 by 3.9 m, version 2 3.0 by 4.2 m: one
    // value changes (a size pair counts as one value).
    let p = preview(office(1, "3.9"), office(2, "4.2"));
    assert_eq!(
        p["changes"],
        json!([{"path": "space_types/kitchen/presets/M", "old": [3.0, 3.9], "new": [3.0, 4.2]}]),
        "{p}"
    );
    let fp = p["fingerprint"].as_str().unwrap();
    assert_eq!(fp.len(), 64, "{fp}");
    // Asked again: the same fingerprint.
    assert_eq!(
        preview(office(1, "3.9"), office(2, "4.2"))["fingerprint"],
        fp
    );
    // Another target version, even with the same values: another fingerprint.
    assert_ne!(
        preview(office(1, "3.9"), office(3, "4.2"))["fingerprint"],
        fp
    );
    // Nothing to move: no change.
    assert_eq!(
        preview(office(1, "3.9"), office(1, "3.9"))["changes"],
        json!([])
    );
}

// The definitions of the kinds a model has ----------------------------------------------

/// The property ids the catalogue's kind files give `kinds`, read from the shipped bundle's
/// own files: the expected set comes from the catalogue, not from the code under test.
fn properties_of(kinds: &[&str]) -> std::collections::BTreeSet<String> {
    let mut out = std::collections::BTreeSet::new();
    for f in shipped()["files"].as_array().unwrap() {
        if !f[0].as_str().unwrap().starts_with("kinds/") {
            continue;
        }
        let module: Value = serde_json::from_str(f[1].as_str().unwrap()).unwrap();
        for k in module["kinds"].as_array().unwrap() {
            if kinds.contains(&k["kind"].as_str().unwrap()) {
                // A kind's properties, and those its variants add for some families.
                let variants = k["variants"].as_array().cloned().unwrap_or_default();
                let uses = k["properties"].as_array().unwrap().iter().chain(
                    variants
                        .iter()
                        .flat_map(|v| v["properties"].as_array().unwrap()),
                );
                for u in uses {
                    out.insert(u["id"].as_str().unwrap().to_string());
                }
            }
        }
    }
    out
}

fn defined(p: &Project) -> std::collections::BTreeSet<String> {
    ask(p, "kind_definitions")
        .as_object()
        .unwrap()
        .keys()
        .cloned()
        .collect()
}

#[test]
fn the_definitions_are_those_of_the_kinds_the_model_has() {
    let mut p = new_project();
    // A new project has its project and site records (D-132), and no component.
    assert_eq!(defined(&p), properties_of(&["project", "site"]));
    let c = json!({"name": "block.add", "version": 2, "args": {"id": BLOCK, "parent": "site",
        "name": "B", "footprint": {"box": {"centre": [0.0, 0.0], "width": 10.0, "depth": 10.0,
        "rotation": 0.0}}, "floors": 2, "floor_height": 3.0, "base_level": 0.0}});
    let a = parse(&p.apply(&json!({"command": c, "author": {"person": A}, "time": 1}).to_string()));
    assert!(a.get("ok").is_some(), "{a}");
    // block.add version 2 makes the block and its two levels.
    assert_eq!(
        defined(&p),
        properties_of(&["project", "site", "block", "level"])
    );
}
