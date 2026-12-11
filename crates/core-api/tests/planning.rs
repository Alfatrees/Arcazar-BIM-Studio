//! B0.12 module D: the template list and the relationships through the entry point. Expected
//! values come from the files: ten templates in `crates/model/catalogue/templates/`, house-3bed
//! labelled "House, 3 bedrooms, two storeys"; kitchen and dining adjacent in
//! `crates/model/catalogue/spaces/adjacency.json`.

use core_api::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";

fn ok(text: &str) -> Value {
    let v: Value = serde_json::from_str(text).unwrap();
    assert!(v.get("ok").is_some(), "{v}");
    v["ok"].clone()
}

fn relation(list: &Value, a: &str, b: &str) -> String {
    list.as_array()
        .unwrap()
        .iter()
        .find(|r| (r["a"] == a && r["b"] == b) || (r["a"] == b && r["b"] == a))
        .map(|r| r["relation"].as_str().unwrap().to_string())
        .unwrap_or_default()
}

#[test]
fn the_template_list_has_the_ten_standard_templates() {
    let p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let list = ok(&p.query(&json!({"name": "templates"}).to_string()));
    let list = list.as_array().unwrap();
    assert_eq!(list.len(), 10);
    let house = list.iter().find(|t| t["template"] == "house-3bed").unwrap();
    assert_eq!(house["label"], "House, 3 bedrooms, two storeys");
    assert_eq!(house["grid_range"], "residential");
}

#[test]
fn relations_start_from_the_library_and_show_the_project_s_change() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let list = ok(&p.query(&json!({"name": "relations"}).to_string()));
    assert_eq!(relation(&list, "kitchen", "dining"), "adjacent");
    ok(&p.apply(
        &json!({
            "command": {"name": "adjacency.set", "version": 1,
                "args": {"a": "kitchen", "b": "dining", "relation": "apart"}},
            "author": {"person": A},
            "time": 1
        })
        .to_string(),
    ));
    let list = ok(&p.query(&json!({"name": "relations"}).to_string()));
    assert_eq!(relation(&list, "kitchen", "dining"), "apart");
}
