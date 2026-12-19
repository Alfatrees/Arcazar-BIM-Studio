//! B0.5 review, finding 4: a length or an area typed in a field is read by the core, never by
//! the screen. `read_quantity` takes the text as the field shows it (`1,234.56 m²`, `12500 mm`,
//! `1,500`) and answers the value in metres or square metres, or refuses in plain words.
//!
//! Expected values are worked out by hand beside each case. 1 ft = 0.3048 m exactly
//! (international foot, 1959), so 1 ft² = 0.3048² = 0.09290304 m².

use core_api_next::read_quantity;
use serde_json::{Value, json};

fn read(text: &str, kind: &str, unit: &str) -> Value {
    let request = json!({"text": text, "kind": kind, "display_units": unit}).to_string();
    serde_json::from_str(&read_quantity(&request)).unwrap()
}

fn value(text: &str, kind: &str, unit: &str) -> f64 {
    let a = read(text, kind, unit);
    a["ok"]["value"]
        .as_f64()
        .unwrap_or_else(|| panic!("{text:?} as {kind} in {unit}: expected a value, got {a}"))
}

fn refusal(text: &str, kind: &str, unit: &str) -> String {
    let a = read(text, kind, unit);
    assert_eq!(a["error"]["code"], "InvalidArgument", "{text:?}: {a}");
    a["error"]["message"].as_str().unwrap().to_string()
}

#[test]
fn reads_what_the_field_shows() {
    // The field shows `1,234.56 m²`; pressing Enter must give 1234.56, not 1.
    assert_eq!(value("1,234.56 m²", "area", "m"), 1234.56);
    assert_eq!(value("1,234.56 m2", "area", "m"), 1234.56);
    assert_eq!(value("12.000 m", "length", "m"), 12.0);
    // The millimetre display: `12,500.00 mm` is 12.5 m.
    assert_eq!(value("12,500.00 mm", "length", "mm"), 12.5);
}

#[test]
fn thousands_separators_are_read_not_cut() {
    // "1,500" is fifteen hundred, not 1.
    assert_eq!(value("1,500", "length", "m"), 1500.0);
    assert_eq!(value("1,234,567.5", "area", "m"), 1_234_567.5);
    // Indian grouping, as shown when the project asks for it: 12,34,567 = 1234567.
    assert_eq!(value("12,34,567", "area", "m"), 1_234_567.0);
}

#[test]
fn a_unit_typed_wins_over_the_display_unit() {
    // "12500 mm" typed while metres are shown is 12.5 m, never 12500 m.
    assert_eq!(value("12500 mm", "length", "m"), 12.5);
    assert_eq!(value("12500mm", "length", "m"), 12.5);
    // "3 m" typed while millimetres are shown is 3 m.
    assert_eq!(value("3 m", "length", "mm"), 3.0);
    // 2.5 cm = 0.025 m.
    assert!((value("2.5 cm", "length", "m") - 0.025).abs() < 1e-15);
    // 1,000,000 mm² = 1 m².
    assert!((value("1,000,000 mm²", "area", "m") - 1.0).abs() < 1e-12);
}

#[test]
fn a_bare_number_is_in_the_display_unit() {
    assert_eq!(value("12", "length", "m"), 12.0);
    // 2500 shown in millimetres is 2.5 m.
    assert_eq!(value("2500", "length", "mm"), 2.5);
    // Areas are shown in m² for metres and millimetres alike.
    assert_eq!(value("200", "area", "mm"), 200.0);
    assert_eq!(value(" 7.25 ", "length", "m"), 7.25);
}

#[test]
fn feet_are_converted_by_the_core() {
    // 10 ft × 0.3048 = 3.048 m.
    assert!((value("10 ft", "length", "m") - 3.048).abs() < 1e-12);
    assert!((value("10", "length", "ft") - 3.048).abs() < 1e-12);
    assert!((value("10'", "length", "m") - 3.048).abs() < 1e-12);
    // 100 ft² × 0.09290304 = 9.290304 m².
    assert!((value("100 ft²", "area", "m") - 9.290_304).abs() < 1e-12);
    assert!((value("100 sq ft", "area", "m") - 9.290_304).abs() < 1e-12);
    assert!((value("100", "area", "ft") - 9.290_304).abs() < 1e-12);
}

#[test]
fn nonsense_is_refused_in_plain_words() {
    assert!(refusal("", "length", "m").contains("Type a number"));
    assert!(refusal("   ", "length", "m").contains("Type a number"));
    assert!(refusal("abc", "length", "m").contains("not a number"));
    assert!(refusal("Infinity", "length", "m").contains("not a number"));
    assert!(refusal("NaN", "length", "m").contains("not a number"));
    assert!(refusal("1e999", "length", "m").contains("too large"));
    // Commas in the wrong places are not guessed at.
    assert!(refusal("1,5", "length", "m").contains("comma"));
    assert!(refusal("1,50,0", "length", "m").contains("comma"));
    assert!(refusal("12.5.3", "length", "m").contains("not a number"));
    // An area unit in a length field, and the other way round.
    assert!(refusal("5 m²", "length", "m").contains("area"));
    assert!(refusal("5 m", "area", "m").contains("length"));
    assert!(refusal("5 furlongs", "length", "m").contains("unit"));
}

#[test]
fn a_bad_request_is_refused() {
    let a: Value = serde_json::from_str(&read_quantity("{\"text\": 3}")).unwrap();
    assert_eq!(a["error"]["code"], "InvalidArgument");
    let request = json!({"text": "1", "kind": "volume", "display_units": "m"}).to_string();
    let a: Value = serde_json::from_str(&read_quantity(&request)).unwrap();
    assert_eq!(a["error"]["code"], "InvalidArgument");
}
