//! V20 (R18): the engine never panics on a broken or partial sheet; every error carries a
//! `core.rules.` code; a fault in one key leaves the other keys and checks computed.

mod common;
use common::*;
use core_rules::{Amount, Block, Range, Row};
use serde_json::Value;

/// A small seeded generator (xorshift), so a failing run can be repeated.
struct Rng(u64);
impl Rng {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }
    fn pick(&mut self, n: usize) -> usize {
        (self.next() % n as u64) as usize
    }
}

fn odd(r: &mut Rng) -> Value {
    let choices = [
        Value::Null,
        serde_json::json!(-1),
        serde_json::json!(1e308),
        serde_json::json!("x"),
        serde_json::json!([]),
        serde_json::json!({}),
        serde_json::json!(0),
        serde_json::json!([[null, null]]),
    ];
    choices[r.pick(choices.len())].clone()
}

/// Breaks one field of the sheet at random.
fn mutate(v: &mut Value, r: &mut Rng) {
    let n = v["values"].as_array().map_or(0, Vec::len);
    match r.pick(5) {
        0 if n > 0 => {
            let i = r.pick(n);
            let fields = [
                "key", "unit", "value", "clause", "source", "status", "rows", "method",
            ];
            // Writes only into a part that is still an object, so an earlier break in the
            // same case does not trip the generator itself.
            let (field, new) = (fields[r.pick(fields.len())], odd(r));
            if let Some(o) = v["values"][i].as_object_mut() {
                o.insert(field.to_string(), new);
            }
        }
        1 => {
            let (field, new) = (["id", "sources", "version"][r.pick(3)], odd(r));
            if let Some(o) = v["header"].as_object_mut() {
                o.insert(field.to_string(), new);
            }
        }
        2 if n > 0 => {
            let i = r.pick(n);
            v["values"].as_array_mut().unwrap().remove(i);
        }
        3 => v["format"] = odd(r),
        _ => v["values"] = odd(r),
    }
}

#[test]
fn faults_a_thousand_broken_sheets_never_panic() {
    let seed = 0x0B06_2026_1220_u64;
    println!("seed {seed:#x}");
    let mut r = Rng(seed);
    let sites = [f2(Some(12.0)), f5(), rect(10.0, 20.0, None)];
    let block = Block {
        footprint: boxed(15.0, 20.0, 10.0, 20.0),
        height: 12.0,
        floor_area: 800.0,
    };
    for case in 0..1000 {
        let id = ["TEST-A", "TEST-B", "TEST-T"][case % 3];
        let mut v: Value = serde_json::from_str(&text(id)).unwrap();
        for _ in 0..=r.pick(3) {
            mutate(&mut v, &mut r);
        }
        match core_rules::load(&v.to_string()) {
            Err(errors) => {
                assert!(!errors.is_empty(), "case {case}");
                assert!(
                    errors.iter().all(|e| e.code.starts_with("core.rules.")),
                    "case {case}"
                );
            }
            Ok(s) => {
                for site in &sites {
                    let _ = core_rules::envelope(&s, site);
                    let _ = core_rules::permissible(&s, site);
                    let c = core_rules::check(&s, site, std::slice::from_ref(&block));
                    for e in [c.envelope_reason, c.far.reason].into_iter().flatten() {
                        assert!(e.code.starts_with("core.rules."), "case {case}");
                    }
                }
            }
        }
    }
}

#[test]
fn faults_one_broken_key_leaves_the_others_computed() {
    // TEST-A with height.max broken in place (a reversed range, read past the loader): every
    // other value of G1 still matches.
    let mut s = raw("TEST-A");
    let h = s.values.iter_mut().find(|v| v.key == "height.max").unwrap();
    h.value = None;
    h.rows = Some(vec![Row {
        plot_area: Some(Range(Some(500.0), Some(100.0))),
        road_width: None,
        height: None,
        area_class: None,
        clause: None,
        page: None,
        quote_sha256: None,
        source: None,
        amended_by: None,
        condition: None,
        value: Amount::Word("garbage".into()),
    }]);
    let site = f2(None);
    let p = core_rules::permissible(&s, &site);
    assert!(p.height.value.is_none());
    assert!(p.height.reason.unwrap().code.starts_with("core.rules."));
    close("built-up", 1800.0, num(&p.base_floor_area.value), 1e-6);
    close("coverage", 480.0, num(&p.coverage_area.value), 1e-6);
    close(
        "envelope",
        744.0,
        core_rules::envelope(&s, &site).unwrap().area,
        1e-6,
    );
    // A faulty plot is reported, not a panic.
    let mut bad = f2(None);
    bad.edges.pop();
    assert_eq!(
        core_rules::envelope(&s, &bad).unwrap_err().code,
        "core.rules.plot_invalid"
    );
    bad.outline = vec![[f64::NAN, 0.0, 0.0]; 3];
    let _ = core_rules::check(&s, &bad, &[]);
}
