//! B0.23 R7 (D-182): the figures inside the core's own sentences, and a rate for each square
//! metre, in the project's units. Every expected text is worked by hand from 1 ft = 0.3048 m,
//! 1 in = 0.0254 m and 1 ft² = 0.092 903 04 m².

use units::{
    AreaUnit, Context, Grouping, LengthUnit, Quantity, UnitChoice, format, in_units, parse,
};

const FEET: UnitChoice = UnitChoice {
    length: LengthUnit::FtIn,
    area: AreaUnit::Ft2,
    plot_area: AreaUnit::Ft2,
    inch_fraction: 8,
    grouping: Grouping::International,
};
const METRES: UnitChoice = UnitChoice {
    length: LengthUnit::M,
    area: AreaUnit::M2,
    plot_area: AreaUnit::M2,
    ..FEET
};

#[test]
fn r7_the_figures_of_a_sentence_are_in_feet() {
    // 5 ÷ 0.09290304 = 53.82; 9.5 ÷ 0.09290304 = 102.26. 2 m = 78.74 in = 6 ft 6.74 in, to an
    // eighth 6 3/4; 2.4 m = 94.488 in = 7 ft 10.488 in, to an eighth 10 1/2.
    assert_eq!(
        in_units(
            "Living room is under the reference minimum: 5.00 m² against 9.50 m², 2.00 m wide \
             against 2.40 m (NBC 2016 Part 3, 12.2.1 and 12.2.2)",
            &FEET
        ),
        "Living room is under the reference minimum: 53.82 ft² against 102.26 ft², 6′-6 3/4″ wide \
         against 7′-10 1/2″ (NBC 2016 Part 3, 12.2.1 and 12.2.2)"
    );
    // 2000 ÷ 0.09290304 = 21,527.82. A full stop after the unit stays.
    assert_eq!(in_units("Up to 2,000 m².", &FEET), "Up to 21,527.82 ft².");
    assert_eq!(in_units("up to 2000 m2", &FEET), "up to 21,527.82 ft²");
    // 300 mm = 11.811 in, to an eighth 11 3/4 (0.811 × 8 = 6.49).
    assert_eq!(in_units("a wall of 300 mm", &FEET), "a wall of 0′-11 3/4″");
}

#[test]
fn r7_both_ends_of_a_range_are_in_feet() {
    // 11 m = 433.071 in = 36 ft 1.071 in: 1 1/8. 15 m = 590.551 in = 49 ft 2.551 in: 2 1/2.
    let ends = |join: &str| format!("36′-1 1/8″{join}49′-2 1/2″");
    for join in ["–", " to ", " by ", " to below ", " to <", "/"] {
        assert_eq!(in_units(&format!("11{join}15 m"), &FEET), ends(join));
    }
    assert_eq!(
        in_units("between 11 and 15 m high", &FEET),
        format!("between {} high", ends(" and "))
    );
    // Without "between", the first number may count something else.
    assert_eq!(
        in_units("edges 11 and 15 m of road", &FEET),
        "edges 11 and 49′-2 1/2″ of road"
    );
}

#[test]
fn r7_units_as_a_bye_law_writes_them() {
    // 750 ÷ 0.09290304 = 8,072.93; 3000 ÷ 0.09290304 = 32,291.73. 12 m = 472.441 in = 39 ft
    // 4.441 in: 4 1/2.
    assert_eq!(
        in_units("750-3000 sqm -> 12 m", &FEET),
        "8,072.93 ft²-32,291.73 ft² -> 39′-4 1/2″"
    );
    assert_eq!(
        in_units("750 sq m or 12 metres", &FEET),
        "8,072.93 ft² or 39′-4 1/2″"
    );
    assert_eq!(in_units("≥12m", &FEET), "≥39′-4 1/2″");
}

#[test]
fn r7_words_in_quotation_marks_stay_as_they_were_written() {
    let said = "You wrote \"12 m\", and no check covers it";
    assert_eq!(in_units(said, &FEET), said);
    // A single mark opens no quotation.
    assert_eq!(
        in_units("a 5\" pipe, 12 m long", &FEET),
        "a 5\" pipe, 39′-4 1/2″ long"
    );
}

#[test]
fn r7_what_is_no_length_or_area_stays() {
    for same in [
        "Clause 3.2.4 may apply; 4 floors, FAR 1.75, 40.0%",
        "Room m2 of level 3 more",
        "A2 m of road",
        "12 minutes",
        "9 m/s",
        "1,5 m",
        "",
        "m² 5",
    ] {
        assert_eq!(in_units(same, &FEET), same);
    }
    // A project in a metric unit keeps the core's own words.
    assert_eq!(in_units("9.50 m² and 2 m", &METRES), "9.50 m² and 2 m");
}

#[test]
fn r7_a_rate_is_for_each_unit_of_area_of_the_project() {
    let show = |u: &UnitChoice, c| format(10_000.0, Quantity::RupeesPerArea, u, c).unwrap();
    // 10,000 × 0.09290304 = 929.0304.
    assert_eq!(show(&FEET, Context::Drawing), "₹929.03/ft²");
    assert_eq!(show(&METRES, Context::Drawing), "₹10,000.00/m²");
    let read = |text: &str, u: &UnitChoice| parse(text, Quantity::RupeesPerArea, u);
    for (text, u) in [
        ("929.0304", &FEET),
        ("₹929.0304/ft²", &FEET),
        // A rate published for a square metre may be typed as it is published.
        ("10,000/m²", &FEET),
        ("10000 per m2", &FEET),
        ("10,000", &METRES),
    ] {
        let v = read(text, u).unwrap_or_else(|e| panic!("{text}: {}", e.message));
        assert!((v - 10_000.0).abs() < 1e-6, "{text}: {v}");
    }
    for bad in ["", "ten", "-5", "5/m", "5 m²", "5//m²", "1e400"] {
        let e = read(bad, &FEET).expect_err(bad);
        assert_eq!(e.code, "core.units.unreadable", "{bad}");
    }
}
