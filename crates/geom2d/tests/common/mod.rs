//! Shared by the geom2d tests: the fixture file and comparisons that state expected value,
//! actual value and tolerance.

#![allow(dead_code)]

use geom2d::testkit;
use geom2d::{Join, Point2, Shape};
use serde_json::Value;

/// The fixture file `tests/geometry/fixtures.json`, written by `derive_expected.py`.
pub fn fixtures() -> Value {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../tests/geometry/fixtures.json"
    );
    let text = std::fs::read_to_string(path).expect("the fixture file is readable");
    testkit::parse(&text).expect("the fixture file is JSON")
}

/// The rows of one table of the fixture file.
pub fn rows<'a>(f: &'a Value, table: &str) -> &'a Vec<Value> {
    f[table]
        .as_array()
        .unwrap_or_else(|| panic!("no table {table}"))
}

/// The shape named `id`.
pub fn shape(f: &Value, id: &str) -> Shape {
    testkit::shape(f, id).unwrap_or_else(|e| panic!("{e}"))
}

/// A number field of a row.
pub fn num(row: &Value, key: &str) -> f64 {
    testkit::number(&row[key]).unwrap_or_else(|e| panic!("{key}: {e}"))
}

/// A point field of a row.
pub fn pt(row: &Value, key: &str) -> Point2 {
    testkit::point(&row[key]).unwrap_or_else(|e| panic!("{key}: {e}"))
}

/// The string id of a row.
pub fn id(row: &Value) -> &str {
    row["id"].as_str().unwrap_or("?")
}

/// The joins a row asks for: "mitre", "round" or "either" (both).
pub fn joins(row: &Value) -> Vec<Join> {
    match row["join"].as_str() {
        Some("mitre") => vec![Join::Mitre],
        Some("round") => vec![Join::Round],
        _ => vec![Join::Mitre, Join::Round],
    }
}

/// Asserts `actual` is within `tol` of `expected`, saying all three when not.
pub fn close(what: &str, expected: f64, actual: f64, tol: f64) {
    assert!(
        (expected - actual).abs() <= tol,
        "{what}: expected {expected}, actual {actual}, tolerance {tol}, difference {}",
        (expected - actual).abs()
    );
}

/// Asserts two points are within `tol` of each other in each axis.
pub fn close_point(what: &str, expected: Point2, actual: Point2, tol: f64) {
    close(&format!("{what} x"), expected.x, actual.x, tol);
    close(&format!("{what} y"), expected.y, actual.y, tol);
}
