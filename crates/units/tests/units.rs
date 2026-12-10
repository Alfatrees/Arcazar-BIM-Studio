//! B0.11 module F (`core.units`): checks V14 and V20, and the precision of D-071. Every
//! expected value is worked by hand beside its test from the exact factors of D-071 item 4:
//! 1 ft = 0.3048 m, 1 in = 0.0254 m, 1 yd² = 0.83612736 m², 1 acre = 4046.8564224 m²,
//! 1 ha = 10,000 m².

use units::{AreaUnit, Context, Grouping, LengthUnit, Quantity, UnitChoice, format, parse};

fn choice(length: LengthUnit, area: AreaUnit) -> UnitChoice {
    UnitChoice {
        length,
        area,
        plot_area: area,
        inch_fraction: 8,
        grouping: Grouping::International,
    }
}

fn metric() -> UnitChoice {
    choice(LengthUnit::M, AreaUnit::M2)
}

fn feet_inches() -> UnitChoice {
    choice(LengthUnit::FtIn, AreaUnit::Ft2)
}

fn drawing(v: f64, q: Quantity, u: &UnitChoice) -> String {
    format(v, q, u, Context::Drawing).unwrap()
}

/// Read, and compared with the hand value within 1e-9 of it (quality gates: SI values).
fn reads(text: &str, q: Quantity, u: &UnitChoice, expected: f64) {
    let got = parse(text, q, u).unwrap_or_else(|e| panic!("{text}: {}", e.message));
    assert!(
        (got - expected).abs() <= 1e-9 * expected.abs().max(1.0),
        "{text}: expected {expected}, got {got}, tolerance 1e-9"
    );
}

// V14 ------------------------------------------------------------------------------------

#[test]
fn v14_metres_on_a_drawing_have_two_decimals() {
    assert_eq!(drawing(12.5, Quantity::Length, &metric()), "12.50 m");
}

#[test]
fn v14_feet_and_inches_from_metres() {
    // 3.81 / 0.3048 = 12.5 ft = 12 ft 6 in.
    assert_eq!(drawing(3.81, Quantity::Length, &feet_inches()), "12′ 6″");
}

#[test]
fn v14_one_acre() {
    let mut u = metric();
    u.plot_area = AreaUnit::Acre;
    assert_eq!(drawing(4046.8564224, Quantity::PlotArea, &u), "1.00 ac");
    reads("1 acre", Quantity::PlotArea, &u, 4046.8564224);
    reads("1 ac", Quantity::PlotArea, &u, 4046.8564224);
}

// D-071 item 3: drawing precision ------------------------------------------------------

#[test]
fn each_length_unit_has_its_drawing_precision() {
    // 12.5 m = 12,500 mm = 1,250 cm = 12.5 / 0.3048 = 41.0105 ft.
    assert_eq!(
        drawing(
            12.5,
            Quantity::Length,
            &choice(LengthUnit::Mm, AreaUnit::M2)
        ),
        "12,500 mm"
    );
    assert_eq!(
        drawing(
            12.5,
            Quantity::Length,
            &choice(LengthUnit::Cm, AreaUnit::M2)
        ),
        "1,250.0 cm"
    );
    assert_eq!(
        drawing(
            12.5,
            Quantity::Length,
            &choice(LengthUnit::Ft, AreaUnit::Ft2)
        ),
        "41.01 ft"
    );
    assert_eq!(
        drawing(
            3.81,
            Quantity::Length,
            &choice(LengthUnit::Ft, AreaUnit::Ft2)
        ),
        "12.50 ft"
    );
}

#[test]
fn feet_and_inches_round_to_the_projects_fraction() {
    let mut u = feet_inches();
    // 12 ft 6 1/4 in = 150.25 in × 0.0254 = 3.81635 m.
    assert_eq!(drawing(3.81635, Quantity::Length, &u), "12′ 6 1/4″");
    // 12 ft 6 1/2 in = 150.5 in × 0.0254 = 3.8227 m.
    assert_eq!(drawing(3.8227, Quantity::Length, &u), "12′ 6 1/2″");
    // To the whole inch, 150.25 in rounds to 150 in.
    u.inch_fraction = 1;
    assert_eq!(drawing(3.81635, Quantity::Length, &u), "12′ 6″");
    // 12 ft exactly = 3.6576 m: zero inches are shown.
    assert_eq!(drawing(3.6576, Quantity::Length, &feet_inches()), "12′ 0″");
    // 3.6575 m = 143.996 in, which rounds up to 144 in: 12′ 0″, never 11′ 12″.
    assert_eq!(drawing(3.6575, Quantity::Length, &feet_inches()), "12′ 0″");
    // Under a foot: 6 in = 0.1524 m; and below zero.
    assert_eq!(drawing(0.1524, Quantity::Length, &feet_inches()), "0′ 6″");
    assert_eq!(drawing(-0.1524, Quantity::Length, &feet_inches()), "−0′ 6″");
    // A thousand feet = 304.8 m: the feet are grouped.
    assert_eq!(
        drawing(304.8, Quantity::Length, &feet_inches()),
        "1,000′ 0″"
    );
}

#[test]
fn areas_have_two_decimals_in_each_unit() {
    // 125 m²; 125 / 0.09290304 = 1,345.4888 ft²; 125 / 0.83612736 = 149.4987 yd²;
    // 12,500 m² / 10,000 = 1.25 ha.
    assert_eq!(drawing(125.0, Quantity::Area, &metric()), "125.00 m²");
    assert_eq!(
        drawing(125.0, Quantity::Area, &feet_inches()),
        "1,345.49 ft²"
    );
    let mut u = metric();
    u.plot_area = AreaUnit::Yd2;
    assert_eq!(drawing(125.0, Quantity::PlotArea, &u), "149.50 yd²");
    u.plot_area = AreaUnit::Ha;
    assert_eq!(drawing(12_500.0, Quantity::PlotArea, &u), "1.25 ha");
}

#[test]
fn digits_are_grouped_as_the_project_asks() {
    let mut u = metric();
    assert_eq!(drawing(1_234_567.0, Quantity::Area, &u), "1,234,567.00 m²");
    u.grouping = Grouping::Indian;
    assert_eq!(drawing(1_234_567.0, Quantity::Area, &u), "12,34,567.00 m²");
    assert_eq!(drawing(-1_234.5, Quantity::Area, &u), "−1,234.50 m²");
}

#[test]
fn fields_show_more_digits_than_drawings() {
    let f = |v, u: &UnitChoice| format(v, Quantity::Length, u, Context::Field).unwrap();
    // 12.3456 m: to the millimetre in a field, to the centimetre on a drawing.
    assert_eq!(f(12.3456, &metric()), "12.346 m");
    assert_eq!(drawing(12.3456, Quantity::Length, &metric()), "12.35 m");
    // A field shows feet and inches to 1/16 in: 150.0625 in = 3.811 587 5 m.
    assert_eq!(f(3.8115875, &feet_inches()), "12′ 6 1/16″");
}

// Reading --------------------------------------------------------------------------------

#[test]
fn lengths_are_read_in_any_unit_and_in_the_projects_when_none_is_typed() {
    let m = metric();
    reads("12.5 m", Quantity::Length, &m, 12.5);
    reads("12500 mm", Quantity::Length, &m, 12.5);
    reads("12,500 mm", Quantity::Length, &m, 12.5);
    reads("1,250 cm", Quantity::Length, &m, 12.5);
    reads("12.5", Quantity::Length, &m, 12.5);
    reads(
        "12.5",
        Quantity::Length,
        &choice(LengthUnit::Mm, AreaUnit::M2),
        0.0125,
    );
    let fi = feet_inches();
    // 12 ft 6 in = 150 in × 0.0254 = 3.81 m, however it is typed.
    for t in [
        "12′ 6″",
        "12' 6\"",
        "12'6\"",
        "12 ft 6 in",
        "12ft 6in",
        "12.5'",
        "12.5 ft",
        "12.5",
        "150\"",
        "150 in",
    ] {
        reads(t, Quantity::Length, &fi, 3.81);
    }
    // 12 ft 6 1/2 in = 3.8227 m; 6 in = 0.1524 m; 1/2 in = 0.0127 m.
    reads("12' 6 1/2\"", Quantity::Length, &fi, 3.8227);
    reads("6\"", Quantity::Length, &fi, 0.1524);
    reads("1/2\"", Quantity::Length, &fi, 0.0127);
    reads("-12' 6\"", Quantity::Length, &fi, -3.81);
}

#[test]
fn areas_are_read_in_any_unit() {
    let m = metric();
    reads("200 m²", Quantity::Area, &m, 200.0);
    reads("200 m2", Quantity::Area, &m, 200.0);
    reads("200 sqm", Quantity::Area, &m, 200.0);
    // 2,150 ft² × 0.09290304 = 199.741536 m².
    reads("2,150 ft²", Quantity::Area, &m, 199.741_536);
    reads("2150 sq ft", Quantity::Area, &m, 199.741_536);
    reads("2150", Quantity::Area, &feet_inches(), 199.741_536);
    // Indian grouping: 12,34,567 m².
    reads("12,34,567 m²", Quantity::Area, &m, 1_234_567.0);
    // 2.5 ha = 25,000 m²; 100 yd² = 83.612736 m².
    reads("2.5 ha", Quantity::PlotArea, &m, 25_000.0);
    reads("100 yd²", Quantity::PlotArea, &m, 83.612_736);
}

#[test]
fn a_shown_value_reads_back() {
    // Formatting then reading gives the value within the shown precision: half the last
    // digit of a field (0.0005 m, 1/32 in = 0.000 793 75 m, 0.005 m²).
    let cases = [0.0, 0.3, 1.0, 2.75, 12.5, 37.123, 104.999, 999.0];
    for u in [
        metric(),
        feet_inches(),
        choice(LengthUnit::Mm, AreaUnit::M2),
        choice(LengthUnit::Cm, AreaUnit::M2),
        choice(LengthUnit::Ft, AreaUnit::Ft2),
    ] {
        for v in cases {
            let shown = format(v, Quantity::Length, &u, Context::Field).unwrap();
            let back = parse(&shown, Quantity::Length, &u).unwrap();
            assert!(
                (back - v).abs() <= 0.000_793_75 + 1e-12,
                "{v} m shown {shown} read {back}"
            );
            let shown = format(v * 10.0, Quantity::Area, &u, Context::Field).unwrap();
            let back = parse(&shown, Quantity::Area, &u).unwrap();
            assert!(
                (back - v * 10.0).abs() <= 0.005 * 0.092_903_04_f64.max(1.0),
                "{shown} read {back}"
            );
        }
    }
}

// V20 ------------------------------------------------------------------------------------

#[test]
fn v20_unreadable_text_is_refused_in_words() {
    let e = parse("12 ft 6 x", Quantity::Length, &feet_inches()).unwrap_err();
    assert_eq!(e.code, "core.units.unreadable");
    assert_eq!(
        e.message,
        "12 ft 6 x is not a length I can read. Try 12.5 m or 12′ 6″."
    );
    for t in [
        "",
        "   ",
        "abc",
        "12..5 m",
        "1,23 m",
        "12 furlongs",
        "6\" 12'",
        "1/0\"",
    ] {
        let e = parse(t, Quantity::Length, &metric()).unwrap_err();
        assert_eq!(e.code, "core.units.unreadable", "{t:?}: {}", e.message);
    }
    let e = parse("12 m²", Quantity::Length, &metric()).unwrap_err();
    assert_eq!(e.code, "core.units.unreadable");
    assert_eq!(
        e.message,
        "12 m² is an area; this field takes a length, such as 12.5 m."
    );
    let e = parse("12 m", Quantity::Area, &metric()).unwrap_err();
    assert_eq!(
        e.message,
        "12 m is a length; this field takes an area, such as 200 m²."
    );
    let e = parse("1e999 m", Quantity::Length, &metric()).unwrap_err();
    assert_eq!(e.code, "core.units.unreadable");
}

#[test]
fn v20_a_value_that_cannot_be_shown_is_refused() {
    for v in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
        let e = format(v, Quantity::Length, &metric(), Context::Drawing).unwrap_err();
        assert_eq!(e.code, "core.units.not_a_number");
        assert_eq!(e.message, "This value cannot be shown.");
    }
}
