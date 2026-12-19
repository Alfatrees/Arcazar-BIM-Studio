//! B0.14 T12 (R13, V7 server): the server refuses a resend whose client id it stored before
//! the saved state its model opened from, so it needs the parameter hash of the arguments as
//! sent, worked out exactly as the core writes it in the entry: `params_hash`.

use core_api_next::{Project, params_hash};
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";

fn parse(text: &str) -> Value {
    serde_json::from_str(text).unwrap()
}

#[test]
fn params_hash_is_the_hash_the_entry_records() {
    let args = json!({"name": "Shanti Kunj", "units": "m",
        "number_format": {"decimals": 2, "grouping": "indian"}});
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let done = parse(
        &p.apply(
            &json!({"command": {"name": "project.set_info", "version": 1, "args": args},
            "author": {"person": P}, "time": 1})
            .to_string(),
        ),
    );
    let recorded = done["ok"]["entry"]["params_hash"].clone();
    let worked = parse(&params_hash(&json!({ "args": args }).to_string()));
    assert_eq!(worked["ok"]["params_hash"], recorded, "{worked}");
    // The order of the keys as sent does not change it; a value does.
    let reordered = parse(&params_hash(
        r#"{"args": {"units": "m", "number_format": {"grouping": "indian", "decimals": 2}, "name": "Shanti Kunj"}}"#,
    ));
    assert_eq!(reordered["ok"]["params_hash"], recorded);
    let other = parse(&params_hash(
        &json!({"args": {"name": "Other"}}).to_string(),
    ));
    assert_ne!(other["ok"]["params_hash"], recorded);
    // An unreadable request is a bad request.
    let bad = parse(&params_hash("{"));
    assert_eq!(bad["error"]["module"], "core.api.bad_request");
}
