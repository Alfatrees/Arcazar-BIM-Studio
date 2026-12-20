//! V32: the worked UP rules on the shipped plotted-residential sheets (UP bye-laws 2025).
//! Every expected figure is worked by hand from the bye-law tables, written beside it:
//! § 3.2.2.1 (base FAR 2.0 below 150 m², 1.8 from 150 to below 300 m², maximum 2.25 / 2.50),
//! § 3.2.2 (telescopic), § 9.2.5 (C = Le × Rc × P, P = 0.40 for plotted residential),
//! Appendix 16 Plot A (200 m², circle rate ₹38,500/m²), § 3.2.4.1 (setbacks by plot area).

mod common;
use common::*;
use core_rules::{Block, Outcome};

const SHEETS: [&str; 2] = [
    "residential-plotted-single-unit",
    "residential-plotted-multi-unit",
];

fn far(use_type: &str, floor_area: f64, rate: Option<f64>) -> core_rules::FarCheck {
    // 10 × 20 m = 200 m² on a 9 m road; the footprint stays inside the envelope.
    let mut site = rect(10.0, 20.0, Some(9.0));
    site.circle_rate = rate;
    let b = Block {
        footprint: boxed(5.0, 10.0, 4.0, 8.0),
        height: 10.0,
        floor_area,
    };
    core_rules::check(&up(use_type), &site, &[b]).far
}

#[test]
fn worked_up_base_far_is_telescopic() {
    for s in SHEETS {
        // 280 m²: 150 × 2.0 + 130 × 1.8 = 300 + 234 = 534 m² (the § 3.2.2 example).
        let p = core_rules::permissible(&up(s), &rect(14.0, 20.0, Some(9.0)));
        close(
            &format!("{s} base at 280"),
            534.0,
            num(&p.base_floor_area.value),
            1e-6,
        );
        // 200 m²: 150 × 2.0 + 50 × 1.8 = 390 m²; maximum 200 × 2.50 = 500 m².
        let p = core_rules::permissible(&up(s), &rect(10.0, 20.0, Some(9.0)));
        close(
            &format!("{s} base at 200"),
            390.0,
            num(&p.base_floor_area.value),
            1e-6,
        );
        close(
            &format!("{s} max at 200"),
            500.0,
            num(&p.max_floor_area.value),
            1e-6,
        );
        assert!(
            p.base_floor_area.trace.unverified,
            "{s}: UP values are unverified"
        );
    }
}

#[test]
fn worked_up_purchasable_far_and_charge() {
    for s in SHEETS {
        // 450 m² on 200 m²: purchasable 450 − 390 = 60 m²; Le = 60 ÷ 1.8 = 33.333…;
        // C = 33.333… × 38,500 × 0.40 = 513,333.33 (Appendix 16: ₹5,13,334 as published).
        let f = far(s, 450.0, Some(38_500.0));
        assert_eq!(f.outcome, Outcome::PassWithConditions, "{s}");
        close(&format!("{s} purchasable"), 60.0, f.purchasable, 1e-6);
        close(
            &format!("{s} charge"),
            513_333.333_333,
            f.charge.unwrap(),
            1e-3,
        );
        // 510 m²: 10 m² over the maximum of 500 m²: fail.
        assert_eq!(far(s, 510.0, Some(38_500.0)).outcome, Outcome::Fail, "{s}");
        // No circle rate: not computable, naming it.
        let f = far(s, 450.0, None);
        assert_eq!(f.outcome, Outcome::NotComputable, "{s}");
        assert!(f.reason.unwrap().message.contains("circle rate"), "{s}");
    }
}

#[test]
fn worked_up_setbacks_land_in_their_rows() {
    for s in SHEETS {
        let sheet = up(s);
        // 10 × 29.999 m = 299.99 m²: the row from 150 to below 300: front 3, rear 1.5.
        let site = rect(10.0, 29.999, Some(9.0));
        close(
            &format!("{s} front 299.99"),
            3.0,
            num(&core_rules::resolve(&sheet, &site, "setback.front").value),
            1e-9,
        );
        close(
            &format!("{s} rear 299.99"),
            1.5,
            num(&core_rules::resolve(&sheet, &site, "setback.rear").value),
            1e-9,
        );
        // 10 × 30 m = 300 m²: the row from 300 to below 500: front 3, rear 3.
        let site = rect(10.0, 30.0, Some(9.0));
        close(
            &format!("{s} front 300"),
            3.0,
            num(&core_rules::resolve(&sheet, &site, "setback.front").value),
            1e-9,
        );
        close(
            &format!("{s} rear 300"),
            3.0,
            num(&core_rules::resolve(&sheet, &site, "setback.rear").value),
            1e-9,
        );
        // The trace cites the row's own clause.
        let r = core_rules::resolve(&sheet, &site, "setback.rear");
        assert_eq!(r.trace.used[0].clause, "3.2.4.1", "{s}");
    }
}
