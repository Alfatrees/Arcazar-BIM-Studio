//! B0.11 module C4 (D-095): the core's check of a catalogue's office and project layers, at
//! the boundary, for the server to check a layer before it stores it (R23, V26). The layers
//! are written by hand in the test; their sizes are test values, not researched minimums.

use serde_json::{Value, json};

const OFFICE: &str = r##"{
  "layer": "office",
  "layer_version": 1,
  "space_types": {
    "kitchen": { "presets": { "M": [3.0, 3.9] } }
  }
}"##;

const PROJECT: &str = r##"{
  "layer": "project",
  "layer_version": 1,
  "catalogue_version": "2.0.0"
}"##;

/// Line 5 names a space type that does not exist.
const OFFICE_BROKEN: &str = r#"{
  "layer": "office",
  "layer_version": 1,
  "space_types": {
    "kitchenn": { "presets": { "M": [3.0, 3.9] } }
  }
}"#;

fn check(request: &Value) -> Value {
    let text = core_api_next::check_layers(&request.to_string());
    let v: Value = serde_json::from_str(&text).expect("JSON");
    assert!(v.get("error").is_none(), "{v}");
    v["ok"].clone()
}

#[test]
fn the_standard_alone_has_nothing_refused() {
    let a = check(&json!({}));
    assert_eq!(a["refused"], json!([]));
    assert_eq!(a["standard_version"], a["catalogue_version"]);
}

#[test]
fn good_layers_are_accepted_and_the_project_keeps_its_version() {
    let a = check(&json!({
        "office": {"file": "office.json", "text": OFFICE},
        "project": {"file": "project.json", "text": PROJECT},
    }));
    assert_eq!(a["refused"], json!([]));
    assert_eq!(a["catalogue_version"], "2.0.0");
    assert_ne!(a["standard_version"], "2.0.0");
}

#[test]
fn a_broken_layer_is_refused_with_its_file_and_line() {
    let a = check(&json!({"office": {"file": "office.json", "text": OFFICE_BROKEN}}));
    let refused = a["refused"].as_array().expect("a list");
    assert_eq!(refused.len(), 1, "{a}");
    assert_eq!(refused[0]["code"], "core.catalogue.unreadable_file");
    let message = refused[0]["message"].as_str().expect("text");
    assert!(message.starts_with("office.json, line 5: "), "{message}");
    assert!(message.contains("kitchenn"), "{message}");
}

#[test]
fn a_layer_sent_as_the_other_kind_is_refused() {
    // The office's file given as the project's layer.
    let a = check(&json!({"project": {"file": "p.json", "text": OFFICE}}));
    assert_eq!(a["refused"].as_array().map(Vec::len), Some(1), "{a}");
}

#[test]
fn a_malformed_request_is_a_bad_request() {
    let text = core_api_next::check_layers(r#"{"office": 3}"#);
    let v: Value = serde_json::from_str(&text).expect("JSON");
    assert!(v.get("ok").is_none(), "{v}");
    assert_eq!(v["error"]["module"], "core.api.bad_request");
}
