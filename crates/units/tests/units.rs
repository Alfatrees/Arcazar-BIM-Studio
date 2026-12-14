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
    assert_eq!(drawing(3.81, Quantity::Length, &feet_inches()), "12′-6″");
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
    assert_eq!(drawing(3.81635, Quantity::Length, &u), "12′-6 1/4″");
    // 12 ft 6 1/2 in = 150.5 in × 0.0254 = 3.8227 m.
    assert_eq!(drawing(3.8227, Quantity::Length, &u), "12′-6 1/2″");
    // To the whole inch, 150.25 in rounds to 150 in.
    u.inch_fraction = 1;
    assert_eq!(drawing(3.81635, Quantity::Length, &u), "12′-6″");
    // 12 ft exactly = 3.6576 m: zero inches are shown.
    assert_eq!(drawing(3.6576, Quantity::Length, &feet_inches()), "12′-0″");
    // 3.6575 m = 143.996 in, which rounds up to 144 in: 12′ 0″, never 11′ 12″.
    assert_eq!(drawing(3.6575, Quantity::Length, &feet_inches()), "12′-0″");
    // Under a foot: 6 in = 0.1524 m; and below zero.
    assert_eq!(drawing(0.1524, Quantity::Length, &feet_inches()), "0′-6″");
    assert_eq!(drawing(-0.1524, Quantity::Length, &feet_inches()), "−0′-6″");
    // A thousand feet = 304.8 m: the feet are grouped.
    assert_eq!(
        drawing(304.8, Quantity::Length, &feet_inches()),
        "1,000′-0″"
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
    // A field shows feet and inches to the project's fraction, never finer than 1/8 in
    // (D-125 item 1; it showed 1/16 before): 3.811 524 m = 150.06 in, nearest 150 in eighths
    // (1,200.48 eighths), where 1/16 would give 150 1/16 in.
    assert_eq!(f(3.811524, &feet_inches()), "12′-6″");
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
    // Formatting then reading gives the value within half the last digit a field shows
    // (fields show one decimal more than drawings): length per unit, in metres; area 3
    // decimals of the area unit, so 0.0005 × its factor in m² (ft²: 0.0005 × 0.09290304).
    let cases = [0.0, 0.3, 1.0, 2.75, 12.5, 37.123, 104.999, 999.0];
    // Fields show feet and inches to 1/8 in at the finest (D-125 item 1), so half the last
    // digit is 1/16 in = 0.001 587 5 m.
    let half_inch_16 = 0.0254 / 16.0;
    for (u, length_tol, area_tol) in [
        (metric(), 0.0005, 0.0005),
        // Square feet show two decimals in fields too (R51), so half the last digit is
        // 0.005 ft².
        (feet_inches(), half_inch_16, 0.005 * 0.092_903_04),
        (choice(LengthUnit::Mm, AreaUnit::M2), 0.000_05, 0.0005),
        (choice(LengthUnit::Cm, AreaUnit::M2), 0.000_05, 0.0005),
        (
            choice(LengthUnit::Ft, AreaUnit::Ft2),
            0.0005 * 0.3048,
            0.005 * 0.092_903_04,
        ),
    ] {
        for v in cases {
            let shown = format(v, Quantity::Length, &u, Context::Field).unwrap();
            let back = parse(&shown, Quantity::Length, &u).unwrap();
            assert!(
                (back - v).abs() <= length_tol + 1e-12,
                "{v} m shown {shown} read {back}, tolerance {length_tol}"
            );
            let shown = format(v * 10.0, Quantity::Area, &u, Context::Field).unwrap();
            let back = parse(&shown, Quantity::Area, &u).unwrap();
            assert!(
                (back - v * 10.0).abs() <= area_tol + 1e-12,
                "{shown} read {back}, tolerance {area_tol}"
            );
        }
    }
}

// The early review of modules B2 and F (log, section 8) ---------------------------------

#[test]
fn review_1_a_comma_after_the_point_is_refused_not_a_crash() {
    for t in ["12.5,", "1.234,5", "0.5,1", "12.50, m"] {
        for q in [Quantity::Length, Quantity::Area] {
            let e = parse(t, q, &metric()).unwrap_err();
            assert_eq!(e.code, "core.units.unreadable", "{t:?}");
        }
    }
}

#[test]
fn review_2_a_length_too_large_for_inches_is_not_shown_wrong() {
    // 1e20 m is 3.9e21 inches: beyond 2^53, so no exact inch count exists.
    for v in [1e20, 1e300] {
        let e = format(v, Quantity::Length, &feet_inches(), Context::Drawing).unwrap_err();
        assert_eq!(e.code, "core.units.not_a_number");
    }
    // A large real length still shows. 10 km: 10,000 / 0.0254 = 393,700.787 in; × 8 =
    // 3,149,606.30, rounded to 3,149,606 eighths; 32,808 ft × 96 eighths = 3,149,568; the
    // remaining 38 eighths are 4 in and 6/8 = 4 3/4 in.
    assert_eq!(
        format(10_000.0, Quantity::Length, &feet_inches(), Context::Drawing).unwrap(),
        "32,808′-4 3/4″"
    );
}

#[test]
fn review_3_feet_and_two_inches_typed_together_read_as_a_length() {
    // 12 ft 2 in = 146 in × 0.0254 = 3.7084 m; 5 ft 2 in = 62 in = 1.5748 m.
    reads("12ft2in", Quantity::Length, &feet_inches(), 3.7084);
    reads("5ft2", Quantity::Length, &feet_inches(), 1.5748);
    // In an area field the 2 still belongs to the unit: 5 ft² = 0.464 515 2 m².
    reads("5ft2", Quantity::Area, &metric(), 0.464_515_2);
    // And a length field still names an area typed into it.
    let e = parse("12 m2", Quantity::Length, &metric()).unwrap_err();
    assert_eq!(
        e.message,
        "12 m2 is an area; this field takes a length, such as 12.5 m."
    );
}

#[test]
fn review_4_inches_of_twelve_or_more_after_feet_are_refused() {
    for t in ["12' 15\"", "12' 12\"", "12ft 12.5in"] {
        let e = parse(t, Quantity::Length, &feet_inches()).unwrap_err();
        assert_eq!(e.code, "core.units.unreadable", "{t}");
    }
    // Inches alone may be any number: 150″ = 3.81 m.
    reads("150\"", Quantity::Length, &feet_inches(), 3.81);
    // 11 7/8 in after feet is fine: 12 ft 11 7/8 in = 155.875 in = 3.959 225 m.
    reads("12' 11 7/8\"", Quantity::Length, &feet_inches(), 3.959_225);
}

#[test]
fn review_5_feet_and_inches_in_an_area_field_are_named_a_length() {
    let e = parse("12' 6\"", Quantity::Area, &metric()).unwrap_err();
    assert_eq!(
        e.message,
        "12' 6\" is a length; this field takes an area, such as 200 m²."
    );
}

#[test]
fn review_6_an_unknown_inch_fraction_falls_back_to_an_eighth() {
    // 12 ft 6 1/4 in = 3.816 35 m shows to 1/8 in whatever odd fraction is asked.
    for f in [0, 3, 5, u32::MAX] {
        let mut u = feet_inches();
        u.inch_fraction = f;
        assert_eq!(
            drawing(3.81635, Quantity::Length, &u),
            "12′-6 1/4″",
            "fraction {f}"
        );
    }
}

// V20 ------------------------------------------------------------------------------------

#[test]
fn v20_unreadable_text_is_refused_in_words() {
    let e = parse("12 ft 6 x", Quantity::Length, &feet_inches()).unwrap_err();
    assert_eq!(e.code, "core.units.unreadable");
    assert_eq!(
        e.message,
        "12 ft 6 x is not a length I can read. Try 12.5 m or 12′-6″."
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

#[test]
fn d1_commas_out_of_place_are_named() {
    // B0.11 D1 (D-097): the Properties panel reads through `parse`, and a person who typed
    // "1,5" is told the commas are the problem (the B0.5 reader's message, kept).
    for (t, q) in [
        ("1,5", Quantity::Length),
        ("1,5 m", Quantity::Length),
        ("12,34", Quantity::Area),
    ] {
        let e = parse(t, q, &metric()).unwrap_err();
        assert_eq!(e.code, "core.units.unreadable", "{t:?}");
        assert!(e.message.contains("commas"), "{t:?}: {}", e.message);
    }
    // Commas in their places, and other faults, are not blamed on commas.
    let e = parse("1,500 furlongs", Quantity::Length, &metric()).unwrap_err();
    assert!(!e.message.contains("commas"), "{}", e.message);
}

#[test]
fn review_close_a_value_too_large_for_its_unit_is_not_shown_as_infinity() {
    // Review of the close: finiteness was checked before scaling. 1e306 m × 1,000 = 1e309 mm,
    // beyond f64's largest value (about 1.8e308); 1.7e308 m² / 0.092 903 04 = 1.8e309 ft².
    let mm = choice(LengthUnit::Mm, AreaUnit::M2);
    let e = format(1e306, Quantity::Length, &mm, Context::Drawing).unwrap_err();
    assert_eq!(e.code, "core.units.not_a_number");
    let e = format(1.7e308, Quantity::Area, &feet_inches(), Context::Drawing).unwrap_err();
    assert_eq!(e.code, "core.units.not_a_number");
    // An ordinary value still shows: 12.5 m = 12,500 mm.
    assert_eq!(drawing(12.5, Quantity::Length, &mm), "12,500 mm");
}

// V42 (B0.18, R51, D-125 item 1): feet and inches as architects write them ----------------

/// True when the text has a decimal point followed by a foot or inch mark or word, such as
/// "12.5 ft", "6.25 in", "12.5′" or "6.5″". A square-foot area ("125.00 ft²") is an area,
/// not decimal feet, and is not counted.
fn has_decimal_feet_or_inches(text: &str) -> bool {
    let c: Vec<char> = text.chars().collect();
    (0..c.len()).any(|i| {
        if c[i] != '.' {
            return false;
        }
        let mut j = i + 1;
        while j < c.len() && c[j].is_ascii_digit() {
            j += 1;
        }
        while j < c.len() && c[j] == ' ' {
            j += 1;
        }
        let rest: String = c[j..].iter().collect();
        (rest.starts_with("ft") && !rest.starts_with("ft²"))
            || rest.starts_with("in")
            || rest.starts_with('′')
            || rest.starts_with('″')
            || rest.starts_with('\'')
            || rest.starts_with('"')
    })
}

#[test]
fn v42_feet_and_inches_as_architects_write_them() {
    let mut shown = Vec::new();
    for context in [Context::Drawing, Context::Field] {
        let at = |v: f64, fraction: u32| {
            let mut u = feet_inches();
            u.inch_fraction = fraction;
            format(v, Quantity::Length, &u, context).unwrap()
        };
        // 3.81 / 0.0254 = 150 in = 12 ft 6 in.
        assert_eq!(at(3.81, 8), "12′-6″", "{context:?}");
        // 3.8227 / 0.0254 = 150.5 in = 12 ft 6 1/2 in.
        assert_eq!(at(3.8227, 8), "12′-6 1/2″", "{context:?}");
        // 0.1524 / 0.0254 = 6 in: under a foot, 0′-6″.
        assert_eq!(at(0.1524, 8), "0′-6″", "{context:?}");
        // 3.811524 / 0.0254 = 150.06 in; × 8 = 1,200.48 eighths, nearest 1,200 = 150 in. At a
        // saved 1/16 it would be 960.96 sixteenths = 150 1/16 in, so 1/16 is not used: still
        // shown to the eighth, 12′-6″.
        assert_eq!(at(3.811524, 8), "12′-6″", "{context:?}");
        assert_eq!(at(3.811524, 16), "12′-6″", "{context:?} saved 1/16");
        // One length 0.30734 / 0.0254 = 12.1 in; × 8 = 96.8, nearest 97 eighths = 12 1/8 in.
        let one = 0.30734;
        assert_eq!(at(one, 8), "1′-0 1/8″", "{context:?}");
        // The sum of three stored lengths, 0.92202 m = 36.3 in; × 8 = 290.4, nearest 290
        // eighths = 36 1/4 in = 3′-0 1/4″, rounded once. Adding three shown values
        // (3 × 12 1/8 = 36 3/8 in) would give 3′-0 3/8″.
        let sum = one + one + one;
        assert_eq!(at(sum, 8), "3′-0 1/4″", "{context:?}");
        for v in [3.81, 3.8227, 0.1524, 3.811524, one, sum] {
            shown.push(at(v, 8));
            shown.push(at(v, 16));
        }
    }
    // A 3.048 by 3.81 m rectangle: 10 ft × 12.5 ft = 125 ft² (11.6129 m² / 0.09290304).
    let area = format(
        3.048 * 3.81,
        Quantity::Area,
        &feet_inches(),
        Context::Drawing,
    )
    .unwrap();
    assert_eq!(area, "125.00 ft²");
    shown.push(area);
    for t in &shown {
        assert!(
            !has_decimal_feet_or_inches(t),
            "{t} has decimal feet or inches"
        );
    }
}

#[test]
fn v42_minus_sign_before_the_feet_and_grouped_feet() {
    // −(12 ft 6 1/2 in) = −3.8227 m; 1,000 ft 6 in = 304.8 + 0.1524 = 304.9524 m.
    assert_eq!(
        drawing(-3.8227, Quantity::Length, &feet_inches()),
        "−12′-6 1/2″"
    );
    assert_eq!(
        drawing(304.9524, Quantity::Length, &feet_inches()),
        "1,000′-6″"
    );
}

#[test]
fn v42_feet_and_inches_are_read_back_as_shown() {
    let fi = feet_inches();
    // 12 ft 6 1/2 in = 150.5 in × 0.0254 = 3.8227 m, typed in the hyphen form.
    for t in [
        "12'-6 1/2\"",
        "12′-6 1/2″",
        "12' - 6 1/2\"",
        "12′ -6 1/2″",
        "12'- 6 1/2\"",
    ] {
        reads(t, Quantity::Length, &fi, 3.8227);
    }
    // 0 ft 6 in = 0.1524 m; 12 ft 0 in = 3.6576 m; −12 ft 6 in = −3.81 m.
    reads("0′-6″", Quantity::Length, &fi, 0.1524);
    reads("12′-0″", Quantity::Length, &fi, 3.6576);
    reads("−12′-6″", Quantity::Length, &fi, -3.81);
    // 1,000 ft 6 in = 304.9524 m.
    reads("1,000′-6″", Quantity::Length, &fi, 304.9524);
    // A hyphen with nothing after it, or two, is refused.
    for t in ["12'-", "12'--6\"", "12'-6\"-"] {
        let e = parse(t, Quantity::Length, &fi).unwrap_err();
        assert_eq!(e.code, "core.units.unreadable", "{t}");
    }
}

#[test]
fn v42_every_shown_length_reads_back_to_its_eighth() {
    // What is shown reads back within half an eighth of an inch: 1/16 in = 0.0015875 m.
    let fi = feet_inches();
    for v in [
        0.0, 0.1524, 0.30734, 3.81, 3.8227, 3.811524, 12.5, 304.9524, -3.8227,
    ] {
        let shown = format(v, Quantity::Length, &fi, Context::Field).unwrap();
        let back = parse(&shown, Quantity::Length, &fi).unwrap();
        assert!(
            (back - v).abs() <= 0.0254 / 16.0 + 1e-12,
            "{v} m shown {shown} read {back}, tolerance 1/16 in"
        );
    }
}

#[test]
fn v42_square_feet_have_two_decimals_in_fields_too() {
    // R51: areas in square feet are shown with two decimals, on drawings and in fields.
    // 3.048 × 3.81 m = 11.6129 m² / 0.09290304 = 125 ft².
    for c in [Context::Drawing, Context::Field] {
        for q in [Quantity::Area, Quantity::PlotArea] {
            assert_eq!(
                format(3.048 * 3.81, q, &feet_inches(), c).unwrap(),
                "125.00 ft²",
                "{q:?} {c:?}"
            );
        }
    }
    // Square metres keep one more digit in a field: 125 m² → "125.000 m²".
    assert_eq!(
        format(125.0, Quantity::Area, &metric(), Context::Field).unwrap(),
        "125.000 m²"
    );
}

#[test]
fn v42_the_refusals_give_the_example_as_shown() {
    // R51: the example in a refusal is written as lengths are shown, 12′-6″.
    let e = parse("", Quantity::Length, &feet_inches()).unwrap_err();
    assert_eq!(e.message, "Type a length, such as 12.5 m or 12′-6″.");
}
