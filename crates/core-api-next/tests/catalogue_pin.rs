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

/// The command the server sends after an approved upgrade of the office layer to `office`.
fn upgrade(version: &str, office: Option<u32>, preview: &str) -> Value {
    json!({"name": "project.upgrade_catalogue", "version": 1, "args": {
        "catalogue_version": version, "office": office, "project": null, "preview": preview}})
}

/// The command recording the upgrade a real preview describes.
fn upgrade_of(preview: &Value, office: u32) -> Value {
    upgrade(
        preview["catalogue_version"].as_str().unwrap(),
        Some(office),
        preview["fingerprint"].as_str().unwrap(),
    )
}

fn new_project() -> Project {
    Project::open(&json!({"project": P, "option": O}).to_string()).unwrap()
}

fn by_person(p: &mut Project, command: &Value, time: u64) -> Value {
    parse(&p.apply(&json!({"command": command, "author": {"person": A}, "time": time}).to_string()))
}

fn stored(p: &Project) -> String {
    ask(p, "fingerprints")["stored"]
        .as_str()
        .unwrap()
        .to_string()
}

fn set_stage(stage: &str) -> Value {
    json!({"name": "project.set_stage", "version": 1, "args": {"stage": stage}})
}

// project.upgrade_catalogue ---------------------------------------------------------------

#[test]
fn a_persons_upgrade_records_what_it_moves_to_and_is_not_undone() {
    let mut p = new_project();
    let v = preview(office(1, "3.9"), office(2, "4.2"));
    let a = by_person(&mut p, &upgrade_of(&v, 2), 1);
    assert!(a.get("ok").is_some(), "{a}");
    let pin = ask(&p, "pin");
    // An office layer records no catalogue version, so the standard's stays (D-135).
    assert_eq!(pin["catalogue_version"], v["catalogue_version"], "{pin}");
    assert_eq!(pin["office"], 2, "{pin}");
    assert_eq!(pin["project"], Value::Null, "{pin}");
    assert_eq!(pin["preview"], v["fingerprint"], "{pin}");
    // The pin moves only by another approved upgrade: undo has nothing to take back.
    assert_eq!(ask(&p, "steps"), json!({"undo": null, "redo": null}));
}

#[test]
fn two_office_upgrades_in_a_row_each_change_the_stored_fingerprint() {
    // Review of T11a, finding 1: an office layer records no catalogue version, so a record of
    // the version alone stayed the same from the second office upgrade on.
    let mut p = new_project();
    let before = stored(&p);
    let first = preview(office(1, "3.9"), office(2, "4.2"));
    assert!(
        by_person(&mut p, &upgrade_of(&first, 2), 1)
            .get("ok")
            .is_some()
    );
    let after_first = stored(&p);
    let second = preview(office(2, "4.2"), office(3, "4.5"));
    assert_eq!(second["catalogue_version"], first["catalogue_version"]);
    assert!(
        by_person(&mut p, &upgrade_of(&second, 3), 2)
            .get("ok")
            .is_some()
    );
    let after_second = stored(&p);
    assert_ne!(before, after_first);
    assert_ne!(after_first, after_second);
    assert_ne!(before, after_second);
}

#[test]
fn an_upgrade_to_the_record_already_held_is_refused() {
    let mut p = new_project();
    let v = preview(office(1, "3.9"), office(2, "4.2"));
    assert!(by_person(&mut p, &upgrade_of(&v, 2), 1).get("ok").is_some());
    let again = by_person(&mut p, &upgrade_of(&v, 2), 2);
    assert_eq!(
        again["error"]["module"], "core.model.nothing_to_upgrade",
        "{again}"
    );
}

#[test]
fn an_upgrade_is_replayed_from_its_entry_and_kept_by_a_saved_state() {
    let mut p = new_project();
    let mut entries = Vec::new();
    let a = by_person(&mut p, &set_stage("P1"), 1);
    entries.push(a["ok"]["entry"].clone());
    let v = preview(office(1, "3.9"), office(2, "4.2"));
    let a = by_person(&mut p, &upgrade_of(&v, 2), 2);
    entries.push(a["ok"]["entry"].clone());
    let (pin, fp) = (ask(&p, "pin"), stored(&p));
    let replayed =
        Project::open(&json!({"project": P, "option": O, "entries": entries}).to_string()).unwrap();
    assert_eq!(ask(&replayed, "pin"), pin);
    assert_eq!(stored(&replayed), fp);
    let saved = parse(&p.save_state())["ok"].clone();
    let reopened =
        Project::open(&json!({"project": P, "option": O, "saved_state": saved}).to_string())
            .unwrap();
    assert_eq!(ask(&reopened, "pin"), pin);
    assert_eq!(stored(&reopened), fp);
}

#[test]
fn undo_passes_over_an_upgrade_and_the_upgrade_empties_redo() {
    let mut p = new_project();
    assert!(by_person(&mut p, &set_stage("P1"), 1).get("ok").is_some());
    assert!(by_person(&mut p, &set_stage("P2"), 2).get("ok").is_some());
    let undo = parse(&p.undo(&json!({"author": {"person": A}, "time": 3}).to_string()));
    assert!(undo.get("ok").is_some(), "{undo}");
    assert_eq!(ask(&p, "steps")["redo"], 2);
    let v = preview(office(1, "3.9"), office(2, "4.2"));
    assert!(by_person(&mut p, &upgrade_of(&v, 2), 4).get("ok").is_some());
    // A change by anyone empties redo; undo then takes back the stage, before the upgrade.
    assert_eq!(ask(&p, "steps"), json!({"undo": 1, "redo": null}));
    // The stage is not written at P0 (`ProjectInfo::stage`).
    let stage = |p: &Project| {
        ask(p, "project")["stage"]
            .as_str()
            .unwrap_or("P0")
            .to_string()
    };
    assert_eq!(stage(&p), "P1");
    let undo = parse(&p.undo(&json!({"author": {"person": A}, "time": 5}).to_string()));
    assert!(undo.get("ok").is_some(), "{undo}");
    assert_eq!(stage(&p), "P0");
    assert_eq!(ask(&p, "pin")["office"], 2);
}

#[test]
fn an_agent_runs_upgrade_is_refused() {
    let mut p = new_project();
    let a = parse(
        &p.apply(
            &json!({"command": upgrade("1", Some(2), &"a".repeat(64)),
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
fn an_upgrade_naming_no_preview_fingerprint_or_no_version_is_refused() {
    for (version, fp) in [
        ("1", "not a fingerprint".to_string()),
        ("1", "A".repeat(64)),
        ("1", "a".repeat(63)),
        (" ", "a".repeat(64)),
    ] {
        let mut p = new_project();
        let a = by_person(&mut p, &upgrade(version, Some(2), &fp), 1);
        assert_eq!(
            a["error"]["code"], "InvalidArgument",
            "{version:?} {fp}: {a}"
        );
    }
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

#[test]
fn a_project_opened_with_another_bundle_than_its_pin_is_refused_with_or_without_a_saved_state() {
    // Review of T11a, finding 4: the pin is checked even when only entries are given.
    let fp = shipped()["fingerprint"].as_str().unwrap().to_string();
    let ok = Project::open(&json!({"project": P, "option": O, "pin": fp}).to_string());
    assert!(ok.is_ok());
    let e = Project::open(&json!({"project": P, "option": O, "pin": "b".repeat(64)}).to_string())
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

/// A project layer recording catalogue version `recorded`, with no other change.
fn own(version: u32, recorded: &str) -> Value {
    let text = format!(
        "{{\"layer\": \"project\", \"layer_version\": 1, \"catalogue_version\": \"{recorded}\"}}"
    );
    json!({"version": version, "file": "project.json", "text": text})
}

#[test]
fn the_preview_fingerprint_covers_the_catalogue_version_it_records() {
    // Review of T11a, finding 3: the same versions and values, another recorded version.
    let ask_preview = |to: Value| {
        let a = parse(&core_api_next::preview_layers(
            &json!({"from": {"office": null, "project": null},
                    "to": {"office": null, "project": to}})
            .to_string(),
        ));
        assert!(a.get("ok").is_some(), "{a}");
        a["ok"].clone()
    };
    let (one, two) = (ask_preview(own(1, "p-1")), ask_preview(own(1, "p-2")));
    assert_eq!(one["catalogue_version"], "p-1");
    assert_eq!(one["changes"], two["changes"]);
    assert_ne!(one["fingerprint"], two["fingerprint"]);
}

#[test]
fn a_preview_whose_new_layer_this_core_refuses_is_refused_not_given_a_fingerprint() {
    // Review of T11a, finding 2: a refused layer fell back to the one below, so the preview
    // listed the office's values going back to the standard's, ready to be approved.
    let broken = json!({"version": 2, "file": "office.json", "text": "{\"layer\": \"office\""});
    let a = parse(&core_api_next::preview_layers(
        &json!({"from": {"office": office(1, "3.9"), "project": null},
                "to": {"office": broken, "project": null}})
        .to_string(),
    ));
    assert!(a.get("ok").is_none(), "{a}");
    assert_eq!(
        a["error"]["module"], "core.catalogue.unreadable_file",
        "{a}"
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
