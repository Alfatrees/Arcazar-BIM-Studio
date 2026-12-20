//! V21 (R19): room minimums, table 8.6, sheet TEST-D. A bedroom's minimum identifier in the
//! catalogue is `habitable_other`.

mod common;
use common::*;
use core_rules::Status;

#[test]
fn room_minimums_m1_to_m3() {
    let s = sheet("TEST-D");
    let m1 = core_rules::room_minimum(&s, "habitable_other");
    assert_eq!((m1.area, m1.width), (Some(10.0), Some(3.0)), "M1");
    assert!(!m1.trace.unverified);
    assert!(
        m1.trace
            .used
            .iter()
            .all(|u| u.status == Status::Verified && !u.clause.is_empty())
    );
    let m2 = core_rules::room_minimum(&s, "bathroom");
    assert_eq!((m2.area, m2.width), (Some(2.0), Some(1.2)), "M2");
    assert!(m2.trace.unverified, "M2 marked unverified");
    let m3 = core_rules::room_minimum(&s, "kitchen");
    assert_eq!((m3.area, m3.width), (None, None), "M3");
    assert_eq!(m3.reason.unwrap().code, "core.rules.no_rule");
}
