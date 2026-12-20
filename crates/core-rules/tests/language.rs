//! V39 (R37): the rule language runs the two worked rules of plan § 9.1 with every listed
//! test; the same facts give the same fingerprint; the lint refuses a table with a gap, an
//! overlap or an unstated bound. Also V11's engine half: a sheet with its values in another
//! order gives identical results.

mod common;
use serde_json::{Value, json};

fn pack_text(id: &str) -> String {
    let path = format!(
        "{}/../../tests/rules/packs/{id}.json",
        env!("CARGO_MANIFEST_DIR")
    );
    std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("{path}: {e}"))
}

#[test]
fn language_both_worked_rules_pass_every_listed_test() {
    for id in ["TEST-WORKED-1-setbacks", "TEST-WORKED-2-far"] {
        let pack = core_rules::language::load_pack(&pack_text(id))
            .unwrap_or_else(|e| panic!("{id}: {e:?}"));
        let runs = core_rules::language::run_tests(&pack);
        assert!(!runs.is_empty(), "{id} has tests");
        for r in &runs {
            assert!(r.passed, "{id} {} {}: {}", r.rule, r.name, r.detail);
        }
        // The plan lists 3 + 1 tests for rule 1 (with the balcony) and 6 for rule 2.
        let want = if id.ends_with("setbacks") { 4 } else { 6 };
        assert_eq!(runs.len(), want, "{id}");
    }
}

#[test]
fn language_same_facts_same_fingerprint_and_the_instrument_note_is_shown() {
    let pack = core_rules::language::load_pack(&pack_text("TEST-WORKED-2-far")).unwrap();
    let facts = json!({"plot": {"area_m2": "200 m2", "edges": [{"road": "9 m"}]},
        "building": {"far_area": "450 m2"}, "site": {"circle_rate": "38500 INR/m2"}});
    let reordered = json!({"site": {"circle_rate": "38500 INR/m2"},
        "building": {"far_area": "450 m2"}, "plot": {"edges": [{"road": "9 m"}], "area_m2": "200 m2"}});
    let a = core_rules::language::evaluate(&pack, &facts);
    let b = core_rules::language::evaluate(&pack, &reordered);
    assert_eq!(a.fingerprint, b.fingerprint);
    assert_eq!(a.fingerprint.len(), 64, "SHA-256 in hex");
    assert!(
        a.results[0]
            .notes
            .iter()
            .any(|n| n.contains("9.2.3 Note-3"))
    );
    let other = json!({"plot": {"area_m2": "200 m2", "edges": [{"road": "9 m"}]},
        "building": {"far_area": "400 m2"}, "site": {"circle_rate": "38500 INR/m2"}});
    assert_ne!(
        a.fingerprint,
        core_rules::language::evaluate(&pack, &other).fingerprint
    );
    // The fee carries its rounded and unrounded amounts: (60 / 1.8) × 38,500 × 0.40
    // = 513,333.33…, rounded half up to ₹1 = 513,333.
    let fee = &a.results[0].obligations[0];
    assert_eq!(fee.amount.as_deref(), Some("513333 INR"));
    assert!(
        fee.amount_unrounded
            .as_deref()
            .is_some_and(|s| s.starts_with("513333.333"))
    );
}

/// The FAR pack with one change; the loader must refuse it, naming `at`.
fn refused(what: &str, at: &str, f: impl Fn(&mut Value)) {
    let mut v: Value = serde_json::from_str(&pack_text("TEST-WORKED-2-far")).unwrap();
    f(&mut v);
    let e = core_rules::language::load_pack(&v.to_string()).expect_err(what);
    assert!(
        e.iter().all(|e| e.code == "core.rules.pack_invalid"),
        "{what}: {e:?}"
    );
    assert!(
        e.iter().any(|e| e.message.contains(at)),
        "{what}: nothing names {at}: {e:?}"
    );
}

#[test]
fn language_lint_refuses_faulty_tables_and_rules() {
    refused("a gap", "table base", |v| {
        v["tables"]["base"]["rows"][1]["from"] = json!(160)
    });
    refused("an overlap", "table base", |v| {
        v["tables"]["base"]["rows"][1]["from"] = json!(140)
    });
    refused("an unstated bound", "table base", |v| {
        v["tables"]["base"]["rows"][2]
            .as_object_mut()
            .unwrap()
            .remove("to_inclusive");
    });
    refused("both ends inclusive at a join", "table base", |v| {
        v["tables"]["base"]["rows"][0]["to_inclusive"] = json!(true);
    });
    refused("rounding without a basis", "far.residential.plotted", |v| {
        v["rules"][0]["rounding"]
            .as_object_mut()
            .unwrap()
            .remove("basis");
    });
    refused(
        "an expression that does not parse",
        "far.residential.plotted",
        |v| {
            v["rules"][0]["check"] = json!("actual <= (max_bua");
        },
    );
    refused("an unknown function", "far.residential.plotted", |v| {
        v["rules"][0]["let"][0][1] = json!("telescope(plot.area_m2, table.base)");
    });
    refused("an unknown table", "far.residential.plotted", |v| {
        v["rules"][0]["let"][1][1] = json!("lookup(table.bases, plot.area_m2)");
    });
}

#[test]
fn language_v11_sheet_values_in_another_order_give_identical_results() {
    let s = common::sheet("TEST-T");
    let mut r = s.clone();
    r.values.reverse();
    let mut site = common::rect(10.0, 20.0, Some(9.0));
    site.circle_rate = Some(38_500.0);
    site.area_class = Some(core_rules::AreaClass::BuiltUp);
    let b = core_rules::Block {
        footprint: common::boxed(5.0, 10.0, 6.0, 10.0),
        height: 12.0,
        floor_area: 450.0,
    };
    let one =
        serde_json::to_string(&core_rules::check(&s, &site, std::slice::from_ref(&b))).unwrap();
    let two =
        serde_json::to_string(&core_rules::check(&r, &site, std::slice::from_ref(&b))).unwrap();
    assert_eq!(one, two);
}

/// A small seeded generator, so a failing case can be replayed.
struct Rng(u64);
impl Rng {
    fn pick(&mut self, n: usize) -> usize {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 % n as u64) as usize
    }
}

#[test]
fn language_broken_expressions_never_panic() {
    // No panic on bad input (rust-core rules): 1,000 expressions made of random pieces, each
    // put in the FAR rule's check, are loaded and, if they load, evaluated.
    let seed = 0x0B06_00A2_2026_1220_u64;
    println!("seed {seed:#x}");
    let pieces = [
        "plot.area_m2",
        "(",
        ")",
        "[",
        "]",
        ",",
        "+",
        "-",
        "*",
        "/",
        "<=",
        ">=",
        "==",
        "&&",
        "||",
        "!",
        "if",
        "then",
        "else",
        "in",
        "1",
        "0",
        "0.5",
        "m",
        "m2",
        "\"side1\"",
        "max(",
        "lookup(table.base,",
        "telescopic(",
        "table.base",
        ".far",
        "true",
        "building.far_area",
        "required_setback(",
        ".map(e,",
        "99999999999999999999999999",
        "/ 0 m2",
        "base_bua",
        "le",
    ];
    let text = pack_text("TEST-WORKED-2-far");
    let mut r = Rng(seed);
    let facts = json!({"plot": {"area_m2": "200 m2", "edges": [{"road": "9 m"}]},
        "building": {"far_area": "450 m2"}, "site": {"circle_rate": "38500 INR/m2"}});
    for _ in 0..1000 {
        let n = 1 + r.pick(8);
        let src: Vec<&str> = (0..n).map(|_| pieces[r.pick(pieces.len())]).collect();
        let mut v: Value = serde_json::from_str(&text).unwrap();
        v["rules"][0]["check"] = json!(src.join(" "));
        if let Ok(p) = core_rules::language::load_pack(&v.to_string()) {
            let _ = core_rules::language::evaluate(&p, &facts);
        }
    }
}

/// The FAR pack with one change, loaded and (if it loads) evaluated: must not overflow.
fn survives(what: &str, f: impl Fn(&mut Value)) {
    let mut v: Value = serde_json::from_str(&pack_text("TEST-WORKED-2-far")).unwrap();
    f(&mut v);
    let facts =
        json!({"plot": {"area_m2": "200 m2", "edges": []}, "building": {"far_area": "0 m2"}});
    match core_rules::language::load_pack(&v.to_string()) {
        Ok(p) => {
            let r = &core_rules::language::evaluate(&p, &facts).results[0];
            assert!(
                r.fault.is_some() || r.missing.is_some() || !r.report.is_empty(),
                "{what}"
            );
        }
        Err(e) => assert!(
            e.iter().all(|e| e.code == "core.rules.pack_invalid"),
            "{what}: {e:?}"
        ),
    }
}

#[test]
fn language_review_long_chains_and_deep_lets_give_an_error_not_a_crash() {
    // Fresh review of A2 (log, 2026-12-20): these overflowed the stack.
    survives("1,000 terms", |v| {
        v["rules"][0]["check"] = json!(format!("{} > 0", vec!["1"; 1000].join(" + ")))
    });
    survives("5,000 members", |v| {
        v["rules"][0]["check"] = json!(format!("plot{} > 0", ".a".repeat(5000)))
    });
    survives("500 chained lets", |v| {
        let mut lets: Vec<Value> = (1..=500)
            .map(|i| json!([format!("x{i}"), format!("x{}", i - 1)]))
            .collect();
        lets.insert(0, json!(["x0", "1 m2"]));
        v["rules"][0]["let"] = json!(lets);
        v["rules"][0]["check"] = json!("x500 > 0 m2");
    });
}

#[test]
fn language_review_a_let_named_twice_is_refused() {
    refused("a let named twice", "far.residential.plotted", |v| {
        v["rules"][0]["let"]
            .as_array_mut()
            .unwrap()
            .push(json!(["actual", "0 m2"]));
    });
}

#[test]
fn language_review_let_chains_across_rule_references_give_an_error_not_a_crash() {
    // Security review of A2: each required_setback reference started a fresh count of open
    // lets, so 8 rules × 60 chained lets could all be open at once.
    let rules: Vec<Value> = (0..8)
        .map(|i| {
            let first = if i < 7 {
                format!("required_setback(\"r{}\", \"a\")", i + 1)
            } else {
                "1 m".to_string()
            };
            let mut lets = vec![json!(["x0", first])];
            lets.extend((1..=60).map(|k| json!([format!("x{k}"), format!("x{}", k - 1)])));
            lets.push(json!(["required", "x60"]));
            json!({"id": format!("r{i}"), "clause": {"source": "S1", "ref": "test"},
                "bind": {"var": "e", "in": "items"}, "let": lets, "check": "required > 0 m",
                "tests": [{"name": "t", "given": {}, "expect": {}}]})
        })
        .collect();
    let mut v: Value = serde_json::from_str(&pack_text("TEST-WORKED-2-far")).unwrap();
    v["rules"] = json!(rules);
    let p = core_rules::language::load_pack(&v.to_string()).unwrap();
    let r = core_rules::language::evaluate(&p, &json!({"items": [{"role": "a"}]}));
    assert_eq!(r.results[0].outcome, core_rules::Outcome::NotComputable);
    assert!(
        r.results[0]
            .fault
            .as_deref()
            .unwrap_or("")
            .contains("too deeply")
    );
}

#[test]
fn language_review_deep_expressions_inside_chained_lets_give_an_error_not_a_crash() {
    // 60 chained lets, each adding to the one before through 15 nested sums: within the nesting limit
    // and the let limit one by one, but about 1,000 steps deep together.
    let mut v: Value = serde_json::from_str(&pack_text("TEST-WORKED-2-far")).unwrap();
    let mut lets: Vec<Value> = vec![json!(["x0", "1 m2"])];
    lets.extend((1..=60).map(|i| {
        json!([
            format!("x{i}"),
            format!("{}x{}{}", "0 m2 + (".repeat(15), i - 1, ")".repeat(15))
        ])
    }));
    v["rules"][0]["let"] = json!(lets);
    v["rules"][0]["check"] = json!("x60 > 0 m2");
    // Each let is within the limits, so the pack loads; working it out goes too deep.
    let p = core_rules::language::load_pack(&v.to_string()).expect("loads");
    let facts =
        json!({"plot": {"area_m2": "200 m2", "edges": []}, "building": {"far_area": "0 m2"}});
    let r = &core_rules::language::evaluate(&p, &facts).results[0];
    assert_eq!(r.outcome, core_rules::Outcome::NotComputable);
    assert!(
        r.fault.as_deref().unwrap_or("").contains("too deeply"),
        "{r:?}"
    );
}
