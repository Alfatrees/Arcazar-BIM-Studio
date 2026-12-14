//! B0.18 (R51, D-127 item 4): `formatQuantity` and `parseQuantity`, the browser's way to show
//! and read a value in the project's units at once. Called here through the same functions
//! the WebAssembly build exports, on the native build.
//!
//! Hand values: 1 in = 0.0254 m, 1 ft = 0.3048 m, 1 ft² = 0.09290304 m².

use core_wasm::{format_quantity, parse_quantity};

const FEET_INCHES: &str = r#"{"length":"ft_in","area":"ft2","plot_area":"ft2","inch_fraction":8,"grouping":"international"}"#;
const METRES: &str =
    r#"{"length":"m","area":"m2","plot_area":"m2","inch_fraction":8,"grouping":"international"}"#;

#[test]
fn format_quantity_shows_feet_and_inches_and_areas() {
    // 3.8227 m / 0.0254 = 150.5 in = 12 ft 6 1/2 in.
    assert_eq!(
        format_quantity(3.8227, "length", FEET_INCHES, "drawing"),
        r#"{"ok":"12′-6 1/2″"}"#
    );
    assert_eq!(
        format_quantity(3.8227, "length", FEET_INCHES, "field"),
        r#"{"ok":"12′-6 1/2″"}"#
    );
    // 3.048 × 3.81 m = 11.6129 m² / 0.09290304 = 125 ft².
    assert_eq!(
        format_quantity(3.048 * 3.81, "area", FEET_INCHES, "drawing"),
        r#"{"ok":"125.00 ft²"}"#
    );
    // 12.5 m on a drawing, two decimals.
    assert_eq!(
        format_quantity(12.5, "length", METRES, "drawing"),
        r#"{"ok":"12.50 m"}"#
    );
}

#[test]
fn parse_quantity_reads_what_is_shown() {
    // 12′-6 1/2″ = 150.5 in × 0.0254 = 3.8227 m.
    let a = parse_quantity("12'-6 1/2\"", "length", FEET_INCHES);
    let v: f64 = a
        .strip_prefix("{\"ok\":{\"value\":")
        .and_then(|s| s.strip_suffix("}}"))
        .unwrap_or_else(|| panic!("expected a value, got {a}"))
        .parse()
        .unwrap();
    assert!(
        (v - 3.8227).abs() <= 1e-9,
        "expected 3.8227, got {v}, tolerance 1e-9"
    );
}

#[test]
fn faults_are_answered_in_words_with_the_module_code() {
    let a = parse_quantity("12 ft 6 x", "length", FEET_INCHES);
    assert!(a.contains("\"code\":\"InvalidArgument\""), "{a}");
    assert!(a.contains("core.units.unreadable"), "{a}");
    assert!(a.contains("is not a length I can read"), "{a}");
    let a = format_quantity(f64::NAN, "length", METRES, "drawing");
    assert!(a.contains("core.units.not_a_number"), "{a}");
    // A request the screen got wrong is a bad request, not a crash.
    for a in [
        format_quantity(1.0, "volume", METRES, "drawing"),
        format_quantity(1.0, "length", "{}", "drawing"),
        format_quantity(1.0, "length", METRES, "sketch"),
        parse_quantity("1", "length", "not json"),
    ] {
        assert!(a.contains("core.api.bad_request"), "{a}");
    }
}
