//! Check V11 (R12): every measure case of `tests/model/measures.json` (specification table
//! 8.2, with the owner's answers of D-030) matches its hand value within 1e-6. The values
//! are derived from formulas in `tests/model/derive_measures.py`, never from this code.

mod common;

use common::{empty, fixture, step};

#[test]
fn measures_every_case_matches_its_hand_value() {
    let f = fixture("measures.json");
    let tol = f["tolerance"].as_f64().unwrap();
    let mut failures = Vec::new();
    for case in f["cases"].as_array().unwrap() {
        let id = case["id"].as_str().unwrap();
        let mut s = empty();
        for (i, st) in case["steps"].as_array().unwrap().iter().enumerate() {
            step(&mut s, st, i as i64).unwrap_or_else(|e| panic!("{id} step {}: {e}", i + 1));
        }
        let mut check = |who: &str, name: &str, expected: f64| match s.value(who, name) {
            Some(actual) if (actual - expected).abs() <= tol => {
                println!(
                    "{id} {who} {name}: expected {expected}, actual {actual}, tolerance {tol}"
                );
            }
            other => failures.push(format!(
                "{id} {who} {name}: expected {expected}, actual {other:?}, tolerance {tol} ({})",
                case["derivation"]
            )),
        };
        for (name, v) in case["site"].as_object().unwrap() {
            check("site", name, v.as_f64().unwrap());
        }
        for (who, values) in case["objects"].as_object().unwrap() {
            for (name, v) in values.as_object().unwrap() {
                check(who, name, v.as_f64().unwrap());
            }
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}
