//! B0.9 V19 (R18), the native third: the audit answers the shared requests of
//! `tests/fixtures/audit-contract.json` as the file says. `tests/core_py/test_audit_contract.py`
//! sends the same file through the Python module.
//!
//! `expect` was written by hand from the fault each request holds. `answer` is a recording,
//! which shows only that both builds answer alike, to the letter.

use serde_json::{Value, json};

#[test]
fn v19_the_audit_answers_the_shared_requests() {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../tests/fixtures/audit-contract.json"
    );
    let file: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let cases = file["cases"].as_array().unwrap();
    assert!(cases.len() >= 5);
    for c in cases {
        let request = match &c["request"] {
            // Not a request at all: sent as it stands.
            Value::String(s) => s.clone(),
            r => r.to_string(),
        };
        let answer: Value = serde_json::from_str(&core_api::audit(&request)).unwrap();
        let expected: Value = match answer.get("error") {
            Some(e) => e["module"].clone(),
            None => answer["ok"]["checks"]
                .as_array()
                .unwrap()
                .iter()
                .flat_map(|k| {
                    k["findings"]
                        .as_array()
                        .unwrap()
                        .iter()
                        .map(move |f| (k, f))
                })
                .map(|(k, f)| json!([k["check"], f["place"]]))
                .collect(),
        };
        assert_eq!(expected, c["expect"], "{}", c["name"]);
        assert_eq!(answer, c["answer"], "{}", c["name"]);
    }
}
