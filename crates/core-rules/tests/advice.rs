//! V5 (R5), model half: a block outside the envelope or a site over a limit is marked; nothing
//! is refused. Table 8.4: TEST-A on F2, envelope x 3 to 27, y 6 to 37. Also the purchasable
//! FAR of D-147 item 5 on the synthetic TEST-T.

mod common;
use common::*;
use core_rules::{Block, ObligationKind, Outcome};

fn block(cx: f64, cy: f64, w: f64, d: f64, floors: f64) -> Block {
    Block {
        footprint: boxed(cx, cy, w, d),
        height: floors * 3.0,
        floor_area: w * d * floors,
    }
}

#[test]
fn advice_a1_inside_and_within_limits() {
    // Box 10 × 20 at (15, 20), 4 floors: coverage 200 of 480, built-up 800 of 1800, 12 of 15 m.
    let c = core_rules::check(
        &sheet("TEST-A"),
        &f2(None),
        &[block(15.0, 20.0, 10.0, 20.0, 4.0)],
    );
    assert_eq!(c.blocks[0].outcome, Outcome::Pass);
    close("A1 outside", 0.0, c.blocks[0].area_outside, 1e-6);
    assert_eq!(
        (c.coverage.used, c.coverage.limit, c.coverage.outcome),
        (200.0, Some(480.0), Outcome::Pass)
    );
    assert_eq!(
        (c.far.used, c.far.base, c.far.outcome),
        (800.0, Some(1800.0), Outcome::Pass)
    );
    assert_eq!(
        (c.height.used, c.height.limit, c.height.outcome),
        (12.0, Some(15.0), Outcome::Pass)
    );
}

#[test]
fn advice_a2_outside_by_40() {
    // At (15, 12) the box reaches y = 2: outside by 10 × 4 = 40 m².
    let c = core_rules::check(
        &sheet("TEST-A"),
        &f2(None),
        &[block(15.0, 12.0, 10.0, 20.0, 4.0)],
    );
    assert_eq!(c.blocks[0].outcome, Outcome::Fail);
    close("A2 outside", 40.0, c.blocks[0].area_outside, 1e-6);
}

#[test]
fn advice_a3_height_over() {
    // 6 floors: 18 m over 15 m; built-up 1200 m², within 1800.
    let c = core_rules::check(
        &sheet("TEST-A"),
        &f2(None),
        &[block(15.0, 20.0, 10.0, 20.0, 6.0)],
    );
    assert_eq!(c.height.outcome, Outcome::Fail);
    assert_eq!(c.height.used, 18.0);
    assert_eq!((c.far.used, c.far.outcome), (1200.0, Outcome::Pass));
}

#[test]
fn advice_a4_coverage_and_built_up_over() {
    // Box 20 × 25 at (15, 21.5), 4 floors: coverage 500 over 480; built-up 2000 over 1800.
    let c = core_rules::check(
        &sheet("TEST-A"),
        &f2(None),
        &[block(15.0, 21.5, 20.0, 25.0, 4.0)],
    );
    assert_eq!(c.blocks[0].outcome, Outcome::Pass, "inside the envelope");
    assert_eq!(
        (c.coverage.used, c.coverage.outcome),
        (500.0, Outcome::Fail)
    );
    assert_eq!((c.far.used, c.far.outcome), (2000.0, Outcome::Fail));
}

/// A 10 × 20 m plot (200 m²) on TEST-T, road `road`, circle rate `rate`, and one block whose
/// FAR area is `floor_area` (the footprint is kept inside the envelope).
fn purchase(floor_area: f64, road: Option<f64>, rate: Option<f64>) -> core_rules::FarCheck {
    let mut site = rect(10.0, 20.0, road);
    site.circle_rate = rate;
    site.area_class = Some(core_rules::AreaClass::NonBuiltUp);
    let b = Block {
        footprint: boxed(5.0, 10.0, 6.0, 10.0),
        height: 12.0,
        floor_area,
    };
    core_rules::check(&sheet("TEST-T"), &site, &[b]).far
}

#[test]
fn advice_purchasable_far_and_its_charge() {
    // Base 390 m², maximum 500 m² (see engine.rs). 450 m² proposed: purchasable 60 m²;
    // Le = 60 / 1.8 = 33.333…; C = Le × 38,500 × 0.40 = 513,333.33 (Appendix 16, Plot A).
    let f = purchase(450.0, Some(9.0), Some(38_500.0));
    assert_eq!(f.outcome, Outcome::PassWithConditions);
    close("purchasable", 60.0, f.purchasable, 1e-6);
    close("charge", 513_333.333_333, f.charge.unwrap(), 1e-3);
    let kinds: Vec<ObligationKind> = f.obligations.iter().map(|o| o.kind).collect();
    assert!(kinds.contains(&ObligationKind::Fee) && kinds.contains(&ObligationKind::Approval));
    let road = f
        .obligations
        .iter()
        .find(|o| o.kind == ObligationKind::SiteCondition)
        .unwrap();
    assert_eq!(road.met, Some(true));
    // 400 m²: purchasable 10 m²; C = 10 / 1.8 × 38,500 × 0.40 = 85,555.56.
    close(
        "charge 400",
        85_555.555_556,
        purchase(400.0, Some(9.0), Some(38_500.0)).charge.unwrap(),
        1e-3,
    );
    // 390 m²: at the base: pass, no charge.
    let f = purchase(390.0, Some(9.0), Some(38_500.0));
    assert_eq!((f.outcome, f.charge), (Outcome::Pass, None));
    // 510 m²: over the maximum by 10 m²: fail.
    assert_eq!(
        purchase(510.0, Some(9.0), Some(38_500.0)).outcome,
        Outcome::Fail
    );
    // No circle rate: not computable, naming it.
    let f = purchase(450.0, Some(9.0), None);
    assert_eq!(f.outcome, Outcome::NotComputable);
    assert!(f.reason.unwrap().message.contains("circle rate"));
    // Road of 6 m: purchasable FAR needs 9 m: fail, the condition not met.
    let f = purchase(450.0, Some(6.0), Some(38_500.0));
    assert_eq!(f.outcome, Outcome::Fail);
    let road = f
        .obligations
        .iter()
        .find(|o| o.kind == ObligationKind::SiteCondition)
        .unwrap();
    assert_eq!(road.met, Some(false));
}
