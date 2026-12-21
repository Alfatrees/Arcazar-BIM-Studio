//! V1 (R1): valid sheets load; each invalid one is refused, naming the value and the fault.

mod common;
use common::text;
use serde_json::{Value, json};

#[test]
fn format_valid_sheets_load() {
    for id in ["TEST-A", "TEST-B", "TEST-C", "TEST-D", "TEST-T"] {
        let s = core_rules::load(&text(id)).unwrap_or_else(|e| panic!("{id}: {e:?}"));
        assert_eq!(s.header.id, id);
    }
}

/// TEST-A with one change made by `f`; the loader must refuse it with a fault at `at`.
fn refused(what: &str, at: &str, f: impl Fn(&mut Value)) {
    let mut v: Value = serde_json::from_str(&text("TEST-A")).unwrap();
    f(&mut v);
    let errors = core_rules::load(&v.to_string()).expect_err(what);
    assert!(!errors.is_empty(), "{what}");
    for e in &errors {
        assert_eq!(e.code, "core.rules.sheet_invalid", "{what}");
        assert!(
            e.message.starts_with("The rule sheet has a fault at "),
            "{what}: {}",
            e.message
        );
    }
    assert!(
        errors.iter().any(|e| e.message.contains(at)),
        "{what}: no fault names {at}: {errors:?}"
    );
}

#[test]
fn format_invalid_sheets_are_refused_naming_the_value() {
    refused("not JSON", "the sheet", |v| *v = json!("{"));
    refused("wrong format version", "format", |v| v["format"] = json!(2));
    refused("unknown key", "setback.frnt", |v| {
        v["values"][0]["key"] = json!("setback.frnt")
    });
    refused("empty clause", "setback.front", |v| {
        v["values"][0]["clause"] = json!("")
    });
    refused("source not in the header", "setback.front", |v| {
        v["values"][0]["source"] = json!("Z")
    });
    for field in ["source", "amended_by"] {
        refused("a row's source not in the header", "far.base", |v| {
            v["values"][3].as_object_mut().unwrap().remove("value");
            v["values"][3]["rows"] = json!([{ (field): "Z", "value": 1.2 }]);
        });
    }
    refused("negative setback", "setback.front", |v| {
        v["values"][0]["value"] = json!(-1)
    });
    refused("wrong unit", "setback.front", |v| {
        v["values"][0]["unit"] = json!("m2")
    });
    refused("coverage over 1", "coverage.max", |v| {
        v["values"][4]["value"] = json!(1.4)
    });
    refused("unknown word", "height.max", |v| {
        v["values"][5]["value"] = json!("tall")
    });
    refused("value and rows", "far.base", |v| {
        v["values"][3]["rows"] = json!([{ "value": 1.0 }]);
    });
    refused("neither value nor rows", "far.base", |v| {
        v["values"][3].as_object_mut().unwrap().remove("value");
    });
    refused("range from not below to", "far.base", |v| {
        v["values"][3].as_object_mut().unwrap().remove("value");
        v["values"][3]["rows"] = json!([{ "plot_area": [500, 100], "value": 1.2 }]);
    });
    refused(
        "telescopic on a key that is not far.base",
        "setback.front",
        |v| {
            v["values"][0]["method"] = json!("telescopic");
        },
    );
    refused("a key given twice", "height.max", |v| {
        let h = v["values"][5].clone();
        v["values"].as_array_mut().unwrap().push(h);
    });
    refused(
        "verified value on a shipped sheet without who confirmed it",
        "setback.front",
        |v| {
            v["header"]["test_only"] = json!(false);
        },
    );
}
