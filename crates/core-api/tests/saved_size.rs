//! B0.9 V37 (R39; FF-12, INV-18): what is stored of a design is at most 1.2 times its model,
//! beside a part of a fixed size, and holds no undo step. A saved state in the form before
//! (format 4) still opens and gives the same design and the same marks.

use std::path::Path;

use core_api::Project;
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
/// What does not grow with the design, bytes: the identities, the two fingerprints and the names
/// of the fields (about 300), and the names of the properties, once for each kind of element.
const FIXED: usize = 600;

fn answer(text: &str) -> Value {
    let v: Value = serde_json::from_str(text).unwrap();
    assert!(v.get("error").is_none(), "{text:.300}");
    v["ok"].clone()
}

fn open(more: Value) -> Project {
    let mut request = json!({"project": P, "option": O});
    for (k, v) in more.as_object().unwrap() {
        request[k] = v.clone();
    }
    Project::open(&request.to_string()).unwrap_or_else(|e| panic!("{e}"))
}

fn apply(p: &mut Project, command: &Value) {
    let request = json!({
        "command": command,
        "author": {"person": "0193d0000000700080000000000000a3"},
        "time": 1,
    });
    answer(&p.apply(&request.to_string()));
}

/// What is stored: the saved state without the texts and the undo steps handed out beside it.
fn stored(p: &Project) -> Value {
    let mut v = answer(&p.save_state());
    let o = v.as_object_mut().unwrap();
    o.remove("texts");
    o.remove("stacks");
    v
}

fn element(n: usize) -> Value {
    json!({"name": "block.add", "version": 2, "args": {
        "id": format!("0193d00000007000800001{n:010x}"), "parent": "site",
        "name": format!("Element {n}"),
        "footprint": {"box": {"centre": [(n % 40) as f64 * 12.0, (n / 40) as f64 * 12.0],
            "width": 10.0, "depth": 8.0, "rotation": 0.0}},
        "floors": 2, "floor_height": 3.0, "base_level": 0.0}})
}

fn changed(n: usize, name: &str, value: Value) -> Value {
    json!({"name": "object.set_parameter", "version": 1, "args": {
        "id": format!("0193d00000007000800001{n:010x}"), "name": name, "value": value}})
}

/// The prepared designs of the browser tests, and one of a thousand elements of which each
/// third was changed in three ways, each at its own time.
fn corpus() -> Vec<(String, Vec<Value>)> {
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../apps/web/tests/fixtures");
    let mut found: Vec<(String, Vec<Value>)> = std::fs::read_dir(folder)
        .unwrap()
        .map(|e| {
            let text = std::fs::read_to_string(e.unwrap().path()).unwrap();
            let v: Value = serde_json::from_str(&text).unwrap();
            (
                v["name"].to_string(),
                v["commands"].as_array().unwrap().clone(),
            )
        })
        .collect();
    let mut many: Vec<Value> = (0..1000).map(element).collect();
    for n in (0..1000).step_by(3) {
        many.push(changed(n, "floors", json!(3)));
        many.push(changed(n, "floor_height", json!(3.2)));
        many.push(changed(n, "name", json!(format!("Changed {n}"))));
    }
    found.push(("a thousand".into(), many));
    found
}

#[test]
fn v37_what_is_stored_is_bounded_by_the_design() {
    let corpus = corpus();
    assert!(corpus.len() >= 9);
    for (name, commands) in corpus {
        let mut p = open(json!({}));
        for c in &commands {
            apply(&mut p, c);
        }
        let saved = stored(&p);
        let (all, model) = (saved.to_string().len(), saved["model"].to_string().len());
        assert!(
            all * 10 <= model * 12 + FIXED * 10,
            "{name}: {all} bytes are stored for a model of {model}"
        );
        for word in ["undo", "redo", "stacks"] {
            assert!(saved.get(word).is_none(), "{name} stores {word}");
        }
        // It opens as the design it was stored from, with the same marks.
        let texts = answer(&p.save_state())["texts"].clone();
        let again = open(json!({"saved_state": saved, "texts": texts}));
        assert_eq!(again.state_hash(), p.state_hash(), "{name}");
        assert_eq!(stored(&again), saved, "{name}");
    }
}

#[test]
fn v37_the_form_before_still_opens() {
    let mut p = open(json!({}));
    for c in [element(1), element(2), changed(1, "floors", json!(4))] {
        apply(&mut p, &c);
    }
    let now = stored(&p);
    let mut before = now.clone();
    before["format"] = json!(4);
    // The marks as format 4 spelled them, from what format 5 says.
    let marks = &now["property_changed"];
    let mut spelled = json!({});
    for (element, lists) in marks["of"].as_object().unwrap() {
        for pair in lists.as_array().unwrap().chunks(2) {
            let place = usize::try_from(pair[0].as_u64().unwrap()).unwrap();
            for name in marks["names"][place].as_array().unwrap() {
                spelled[element][name.as_str().unwrap()] = pair[1].clone();
            }
        }
    }
    let first = format!("0193d00000007000800001{:010x}", 1);
    // By hand: the element was made by change 1 and its floors changed by change 3.
    assert_eq!(spelled[&first]["arc.block.floors"], json!(3));
    assert_eq!(spelled[&first]["arc.name"], json!(1));
    before["property_changed"] = spelled;
    let texts = answer(&p.save_state())["texts"].clone();
    let again = open(json!({"saved_state": before, "texts": texts}));
    assert_eq!(again.state_hash(), p.state_hash());
    assert_eq!(stored(&again), now);
}

/// A state the core itself wrote in format 4 opens as the design its changes give.
#[test]
fn v37_a_state_written_in_format_4_opens_as_its_history_does() {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../tests/fixtures/saved-state-format-4.json"
    );
    let file: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    assert_eq!(file["saved_state"]["format"], 4);
    let with = |more: Value| {
        let mut request = json!({"project": file["project"], "option": file["option"],
            "texts": file["texts"]});
        for (k, v) in more.as_object().unwrap() {
            request[k] = v.clone();
        }
        Project::open(&request.to_string()).unwrap_or_else(|e| panic!("{e}"))
    };
    let old = with(json!({"saved_state": file["saved_state"]}));
    let replayed = with(json!({"entries": file["entries"]}));
    assert_eq!(old.state_hash(), replayed.state_hash());
    assert_eq!(stored(&old), stored(&replayed));
    assert_eq!(stored(&old)["format"], 5);
}

#[test]
fn v37_marks_that_point_nowhere_are_refused_and_do_not_panic() {
    let mut p = open(json!({}));
    apply(&mut p, &element(1));
    let mut bad = stored(&p);
    bad["property_changed"]["names"] = json!([]);
    let request = json!({"project": P, "option": O, "saved_state": bad});
    assert!(Project::open(&request.to_string()).is_err());
    // One list named twice for one element: refused before it can cost any work.
    let mut twice = stored(&p);
    let of = twice["property_changed"]["of"].as_object_mut().unwrap();
    let pairs = of.values_mut().next().unwrap().as_array_mut().unwrap();
    let first = [pairs[0].clone(), pairs[1].clone()];
    pairs.extend(first);
    let request = json!({"project": P, "option": O, "saved_state": twice});
    assert!(Project::open(&request.to_string()).is_err());
}
