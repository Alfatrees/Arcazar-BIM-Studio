//! V6 (R6): each result names its values; changing one value to unverified marks every result
//! that used it, and only those.

mod common;
use common::*;
use core_rules::{Block, Status};

#[test]
fn trace_results_name_their_values() {
    let (s, site) = (sheet("TEST-A"), f2(None));
    let e = core_rules::envelope(&s, &site).unwrap();
    let keys: Vec<&str> = e.trace.used.iter().map(|u| u.key.as_str()).collect();
    for k in ["setback.front", "setback.rear", "setback.side"] {
        assert!(keys.contains(&k), "envelope names {k}: {keys:?}");
    }
    for u in &e.trace.used {
        assert!(!u.clause.is_empty() && !u.source.is_empty());
    }
    let p = core_rules::permissible(&s, &site);
    assert_eq!(p.base_floor_area.trace.used[0].key, "far.base");
    assert_eq!(p.base_floor_area.trace.used[0].clause, "T-far.base");
    assert_eq!(p.height.trace.used[0].key, "height.max");
}

#[test]
fn trace_one_unverified_value_marks_every_result_that_used_it() {
    let site = f2(None);
    let block = Block {
        footprint: boxed(15.0, 20.0, 10.0, 20.0),
        height: 12.0,
        floor_area: 800.0,
    };
    for key in ["setback.front", "far.base", "coverage.max", "height.max"] {
        let mut s = sheet("TEST-A");
        s.values.iter_mut().find(|v| v.key == key).unwrap().status = Status::Unverified;
        let e = core_rules::envelope(&s, &site).unwrap();
        let p = core_rules::permissible(&s, &site);
        let c = core_rules::check(&s, &site, std::slice::from_ref(&block));
        let uses = |k: &[&str]| k.contains(&key);
        assert_eq!(
            e.trace.unverified,
            uses(&["setback.front"]),
            "envelope, {key}"
        );
        assert_eq!(
            p.base_floor_area.trace.unverified,
            uses(&["far.base"]),
            "built-up, {key}"
        );
        assert_eq!(
            p.coverage_area.trace.unverified,
            uses(&["coverage.max"]),
            "coverage, {key}"
        );
        assert_eq!(
            p.height.trace.unverified,
            uses(&["height.max"]),
            "height, {key}"
        );
        assert_eq!(
            c.far.trace.unverified,
            uses(&["far.base"]),
            "FAR check, {key}"
        );
        assert_eq!(
            c.height.trace.unverified,
            uses(&["height.max"]),
            "height check, {key}"
        );
    }
}
