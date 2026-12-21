//! B0.8 module A (`core.units`): checks V26, V16 and the core half of V9. Every expected text
//! is written by hand from the card: area, length and ratio to two decimals; coverage as a
//! percentage to one decimal; rupee amounts to two decimals with ₹; international grouping
//! 1,234,567 and Indian grouping 12,34,567.

use units::{AreaUnit, Context, Grouping, LengthUnit, Quantity, UnitChoice, format};

fn metric(grouping: Grouping) -> UnitChoice {
    UnitChoice {
        length: LengthUnit::M,
        area: AreaUnit::M2,
        plot_area: AreaUnit::M2,
        inch_fraction: 8,
        grouping,
    }
}

fn shown(v: f64, q: Quantity, g: Grouping) -> String {
    format(v, q, &metric(g), Context::Drawing).unwrap_or_else(|e| panic!("{v}: {}", e.message))
}

#[test]
fn v26_v9_each_kind_in_both_groupings() {
    use Grouping::{Indian, International};
    // P10: a plot of 123,456.78 m².
    assert_eq!(
        shown(123_456.78, Quantity::PlotArea, International),
        "123,456.78 m²"
    );
    assert_eq!(
        shown(123_456.78, Quantity::PlotArea, Indian),
        "1,23,456.78 m²"
    );
    assert_eq!(shown(123_456.78, Quantity::Area, Indian), "1,23,456.78 m²");
    assert_eq!(shown(12.345, Quantity::Length, International), "12.35 m");
    // A floor area ratio: 800 ÷ 1200 = 0.6667, two decimals, no unit.
    assert_eq!(
        shown(800.0 / 1200.0, Quantity::Ratio, International),
        "0.67"
    );
    assert_eq!(shown(2.5, Quantity::Ratio, Indian), "2.50");
    // Coverage as a share: 200 ÷ 1200 = 0.16667 is 16.7 %, one decimal.
    assert_eq!(
        shown(200.0 / 1200.0, Quantity::Percent, International),
        "16.7%"
    );
    assert_eq!(shown(0.4, Quantity::Percent, Indian), "40.0%");
    // The purchasable FAR charge of B0.6's try-out: (150 ÷ 1.75) × 40,000 × 0.4.
    let charge = 150.0 / 1.75 * 40_000.0 * 0.4;
    assert_eq!(
        shown(charge, Quantity::Rupees, International),
        "₹1,371,428.57"
    );
    assert_eq!(shown(charge, Quantity::Rupees, Indian), "₹13,71,428.57");
}

#[test]
fn v16_a_value_that_is_not_a_number_is_refused_with_its_code() {
    for q in [
        Quantity::Ratio,
        Quantity::Percent,
        Quantity::Rupees,
        Quantity::Area,
    ] {
        for v in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
            let e = format(v, q, &metric(Grouping::Indian), Context::Drawing)
                .expect_err("not a number");
            assert_eq!(e.code, "core.units.not_a_number", "{q:?} {v}");
        }
    }
    // A share so large that a percentage of it is not finite.
    let e = format(
        f64::MAX,
        Quantity::Percent,
        &metric(Grouping::International),
        Context::Drawing,
    )
    .expect_err("too large");
    assert_eq!(e.code, "core.units.not_a_number");
}
