//! Check V8 (R9), the fixture part and a short random run: every invalid command in
//! `tests/model/invalid-commands.json` is refused with its error code, the state hash and
//! the history are unchanged, and nothing panics. The 100,000-input run is `fuzz.rs`.

mod common;

use common::{apply, author, empty, fixture, malformed_run, raw};
use core_model::Session;
use serde_json::Value;

fn run_case(setup: &[Value], case: &Value) -> Result<(), String> {
    let mut s = empty();
    if !case["fresh"].as_bool().unwrap_or(false) {
        for c in setup {
            apply(&mut s, c, 0);
        }
    }
    for c in case["before"].as_array().into_iter().flatten() {
        apply(&mut s, c, 0);
    }
    let (hash, len) = (s.state_hash(), s.history().len());
    let result = if let Some(c) = case.get("command") {
        s.apply(raw(c), &core_model::Context::new(author(), 1))
            .map(|_| ())
    } else if let Some(text) = case["raw"].as_str() {
        s.apply_text(text, &core_model::Context::new(author(), 1))
            .map(|_| ())
    } else if case["op"] == "undo" {
        s.undo(&core_model::Context::new(author(), 1)).map(|_| ())
    } else {
        s.redo(&core_model::Context::new(author(), 1)).map(|_| ())
    };
    let err = match result {
        Ok(()) => return Err("accepted".into()),
        Err(e) => e,
    };
    if err.code.as_str() != case["expect"].as_str().unwrap() {
        return Err(format!(
            "code {} ({}), expected {}",
            err.code.as_str(),
            err.message,
            case["expect"]
        ));
    }
    if err.message.is_empty() {
        return Err("empty message".into());
    }
    if s.state_hash() != hash || s.history().len() != len {
        return Err("the model or history changed".into());
    }
    Ok(())
}

#[test]
fn bad_commands_each_fixture_gives_its_error_code() {
    let f = fixture("invalid-commands.json");
    let setup = f["setup"].as_array().unwrap();
    let mut failures = Vec::new();
    for case in f["cases"].as_array().unwrap() {
        if let Err(why) = run_case(setup, case) {
            failures.push(format!("{} {}: {why}", case["id"], case["name"]));
        }
    }
    assert!(
        failures.is_empty(),
        "{} of {} failed:\n{}",
        failures.len(),
        f["cases"].as_array().unwrap().len(),
        failures.join("\n")
    );
}

#[test]
fn bad_commands_short_random_run_does_not_panic() {
    malformed_run("bad_commands_short_random_run", 0xB03_0008, 2_000);
}

#[test]
fn bad_commands_undo_after_a_refusal_undoes_the_last_good_command() {
    let mut s: Session = empty();
    let f = fixture("invalid-commands.json");
    let setup = f["setup"].as_array().unwrap();
    for c in setup {
        apply(&mut s, c, 0);
    }
    let after_five = {
        let mut t = empty();
        for c in &setup[..5] {
            apply(&mut t, c, 0);
        }
        t.state_hash()
    };
    assert!(
        s.apply_text("{zone.add", &core_model::Context::new(author(), 1))
            .is_err()
    );
    s.undo(&core_model::Context::new(author(), 2)).unwrap();
    assert_eq!(s.state_hash(), after_five);
}
