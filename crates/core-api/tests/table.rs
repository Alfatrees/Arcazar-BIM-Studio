//! B0.15: a programme's file through the entry point: out, read again, compared and set.

use core_api::{Project, read_table, write_table};
use serde_json::{Value, json};

const P: &str = "0193d000000070008000000000000001";
const O: &str = "0193d000000070008000000000000002";
const A: &str = "0193d000000070008000000000000003";

fn ok(answer: &str) -> Value {
    let v: Value = serde_json::from_str(answer).unwrap();
    assert!(v.get("error").is_none(), "{v}");
    v.get("ok").cloned().unwrap_or(v)
}

fn code(answer: &str) -> String {
    let v: Value = serde_json::from_str(answer).unwrap();
    v["error"]["module"]
        .as_str()
        .unwrap_or_default()
        .to_string()
}

fn ask(p: &Project, name: &str, args: &Value) -> Value {
    ok(&p.query(&json!({"name": name, "args": args}).to_string()))
}

#[test]
fn a_file_out_and_in_again_changes_nothing() {
    let mut p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    let programme = json!({"circulation": 0.25, "rows": [
        {"name": "Store", "type": "store", "count": 2, "size": {"area": 9.5}},
        {"name": "Hall", "type": "waiting", "count": 1, "size": [4.0, 6.0], "unit": "OPD"}]});
    let set = json!({"name": "programme.set", "version": 2, "args": {"programme": programme}});
    ok(&p.apply(&json!({"command": set, "author": {"person": A}, "time": 1}).to_string()));
    let tables = ask(&p, "programme.table", &json!({}));
    let request = |kind: &str| json!({"kind": kind, "tables": tables}).to_string();
    let bytes = write_table(&request("xlsx")).unwrap();
    let file = ok(&read_table(&bytes, "{}"));
    assert_eq!(file["sheets"], json!(["Programme"]));
    let args = json!({"table": file["table"], "settings": file["settings"]});
    let read = ask(&p, "programme.read_table", &args);
    assert_eq!(read["programme"], programme);
    let d = ask(
        &p,
        "programme.difference",
        &json!({"programme": read["programme"]}),
    );
    assert_eq!((&d["same"], &d["continues"]), (&json!(2), &json!([0, 1])));
    let text = write_table(&request("csv")).unwrap();
    let file = ok(&read_table(&text, "{}"));
    assert_eq!(file["sheets"], json!([]));
    let read = ask(&p, "programme.read_table", &json!({"table": file["table"]}));
    assert_eq!(read["programme"]["rows"], programme["rows"]);
    assert_eq!(
        code(&read_table(b"%PDF\x00", "{}")),
        "core.interop.table_unreadable"
    );
    assert_eq!(
        code(&read_table(&[b'a'; 6_000_000], "{}")),
        "core.interop.table_too_large"
    );
    assert!(write_table(&request("pdf")).is_err());
}

#[test]
fn v3_the_sheet_that_is_asked_for_is_read() {
    use interop::table::{Cell, Table, xlsx};
    let rows = |name: &str| {
        let text = |s: &str| Cell::Text(s.to_string());
        Table {
            rows: vec![
                vec![text("Room"), text("Area (sqm)")],
                vec![text(name), Cell::Number(9.0)],
            ],
            ..Table::default()
        }
    };
    let (one, two) = (rows("Store"), rows("Kitchen"));
    let bytes = xlsx(&[("Notes", &one), ("Rooms", &two)]).unwrap();
    let p = Project::open(&json!({"project": P, "option": O}).to_string()).unwrap();
    for (request, sheet, kind) in [
        ("{}", "Notes", "store"),
        (r#"{"sheet": "Rooms"}"#, "Rooms", "kitchen"),
    ] {
        let file = ok(&read_table(&bytes, request));
        assert_eq!(file["sheets"], json!(["Notes", "Rooms"]));
        assert_eq!(file["sheet"], sheet);
        let read = ask(&p, "programme.read_table", &json!({"table": file["table"]}));
        assert_eq!(read["programme"]["rows"][0]["type"], kind, "{read}");
    }
}
