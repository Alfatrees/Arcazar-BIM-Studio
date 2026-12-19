//! B0.5 T13: typed coordinates, in decimal degrees and in degrees, minutes and seconds, read
//! by the core's `read_coordinate` call. Expected values worked by hand:
//! degrees + minutes / 60 + seconds / 3600. Every case of the screen's former
//! `coordinates.test.ts`, moved here when the reading moved into the core.

use core_api_next::read_coordinate;
use serde_json::{Value, json};

fn call(text: &str, axis: &str) -> Value {
    serde_json::from_str(&read_coordinate(
        &json!({"text": text, "axis": axis}).to_string(),
    ))
    .unwrap()
}

fn value(text: &str, axis: &str) -> f64 {
    let v = call(text, axis);
    v["ok"]["degrees"]
        .as_f64()
        .unwrap_or_else(|| panic!("{text}: {v}"))
}

/// The problem the core gives, or "accepted".
fn problem(text: &str, axis: &str) -> String {
    let v = call(text, axis);
    if v.get("ok").is_some() {
        return "accepted".into();
    }
    assert_eq!(v["error"]["code"], "InvalidArgument", "{v}");
    v["error"]["message"].as_str().unwrap().to_string()
}

/// As vitest's `toBeCloseTo(want, 9)`: within half of 10⁻⁹.
fn close(got: f64, want: f64) {
    assert!((got - want).abs() < 5e-10, "{got} is not {want}");
}

#[test]
fn decimal_degrees_plain_signed_and_with_a_hemisphere_letter() {
    assert_eq!(value("26.8467", "latitude"), 26.8467);
    assert_eq!(value(" -33.5 ", "latitude"), -33.5);
    assert_eq!(value("33.5 S", "latitude"), -33.5);
    assert_eq!(value("80.9462° E", "longitude"), 80.9462);
    assert_eq!(value("77.2090w", "longitude"), -77.209);
}

#[test]
fn dms_lucknow_26_50_48_12_n() {
    // 26 + 50/60 + 48.12/3600 = 26.8467
    close(value("26°50'48.12\"N", "latitude"), 26.8467);
    close(value("26° 50′ 48.12″ N", "latitude"), 26.8467);
    close(value("26 50 48.12 N", "latitude"), 26.8467);
}

#[test]
fn dms_80_56_46_32_e() {
    // 80 + 56/60 + 46.32/3600 = 80.9462
    close(value("80°56'46.32\"E", "longitude"), 80.9462);
}

#[test]
fn dms_a_southern_or_western_letter_turns_the_sign() {
    close(value("33°30'0\"S", "latitude"), -33.5);
    close(value("0°30'W", "longitude"), -0.5);
}

#[test]
fn refused_with_a_reason_a_person_can_act_on() {
    let cases = [
        ("", "latitude", "Type the latitude"),
        ("abc", "latitude", "not a latitude"),
        ("91", "latitude", "between -90 and 90"),
        ("181", "longitude", "between -180 and 180"),
        ("26° 61′ N", "latitude", "minutes"),
        ("26° 50′ 60″ N", "latitude", "seconds"),
        ("26.5 E", "latitude", "N or S"),
        ("80.5 N", "longitude", "E or W"),
        ("-26.5 N", "latitude", "either a minus sign or"),
    ];
    for (text, axis, words) in cases {
        let p = problem(text, axis);
        assert!(p.contains(words), "{text} as a {axis}: {p}");
    }
}

/// The messages are the screen's own words, unchanged, so the person sees the same text.
#[test]
fn the_problem_texts_are_the_screens_words() {
    assert_eq!(problem("", "latitude"), "Type the latitude.");
    assert_eq!(
        problem(" abc ", "latitude"),
        "“abc” is not a latitude. Type degrees, such as 26.8467 or 26° 50′ 48″ N."
    );
    assert_eq!(
        problem("x1", "longitude"),
        "“x1” is not a longitude. Type degrees, such as 80.9462 or 80° 56′ 46″ E."
    );
    assert_eq!(
        problem("26.5 E", "latitude"),
        "A latitude ends in N or S, not E."
    );
    assert_eq!(
        problem("-26.5 N", "latitude"),
        "Use either a minus sign or S, not both."
    );
    assert_eq!(
        problem("26.5 50 N", "latitude"),
        "With minutes, the degrees are a whole number."
    );
    assert_eq!(
        problem("26° 61′ N", "latitude"),
        "The minutes are a whole number from 0 to 59."
    );
    assert_eq!(
        problem("26° 50′ 60″ N", "latitude"),
        "The seconds run from 0 to less than 60."
    );
    assert_eq!(
        problem("181", "longitude"),
        "A longitude is between -180 and 180 degrees."
    );
}

#[test]
fn a_request_that_cannot_be_read_is_an_invalid_argument() {
    let v: Value = serde_json::from_str(&read_coordinate(
        &json!({"text": "1", "axis": "altitude"}).to_string(),
    ))
    .unwrap();
    assert_eq!(v["error"]["code"], "InvalidArgument");
}
