//! B0.6 module C, `core.model`: the rule commands `rules.attach`, `rules.set_facts`,
//! `rules.confirm`, `rules.correct`, `rules.update` and `rules.detach`, the project's `rules`
//! part and the rule results derived from the model (R5, R8, R9 in part, R23 in part; checks
//! V5 and V9, model halves).
//!
//! Plot F2 of B0.2 is 30 × 40 m, edge 0 (y = 0) the front on a 12 m road, edge 2 the rear,
//! edges 1 and 3 the sides. On `TEST-A` (front 6 m, rear 3 m, sides 3 m) its envelope runs
//! from x = 3 to 27 and y = 6 to 37 (specification table 8.4).
#![allow(clippy::disallowed_methods)]

mod common;

use common::{agent, apply, author, empty, raw};
use core_model::rules::{self, RuleResults};
use core_model::{Context, Session};
use core_rules::{Amount, Outcome, Status};
use serde_json::{Value, json};

const TOL: f64 = 1e-6;

fn sheet(id: &str) -> Value {
    let path = format!(
        "{}/../../tests/rules/sheets/{id}.json",
        env!("CARGO_MANIFEST_DIR")
    );
    serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap()
}

/// A shipped sheet, with the values the second reading verified (B0.26).
fn up_sheet() -> Value {
    let path = format!(
        "{}/../../packs/rule-sheets/up/da-residential-plotted-single-unit.json",
        env!("CARGO_MANIFEST_DIR")
    );
    serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap()
}

fn plot_f2() -> Value {
    json!({"name": "site.set_plot", "version": 1, "args": {
        "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
        "edges": [{"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
                  {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]}})
}

fn attach(s: &Value) -> Value {
    json!({"name": "rules.attach", "version": 1, "args": {"sheet": s, "authority": null}})
}

fn block(id: &str, centre: [f64; 2], w: f64, d: f64, floors: u32) -> Value {
    json!({"name": "block.add", "version": 2, "args": {"id": id, "parent": "site", "name": "b",
        "footprint": {"box": {"centre": centre, "width": w, "depth": d, "rotation": 0.0}},
        "floors": floors, "floor_height": 3.0, "base_level": 0.0}})
}

const B1: &str = "0193d0000000700080000000000000b1";

/// F2 with `TEST-A` attached.
fn on_test_a() -> Session {
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    apply(&mut s, &attach(&sheet("TEST-A")), 2);
    s
}

fn results(s: &Session) -> RuleResults {
    rules::results(s.model()).unwrap_or_else(|e| panic!("{e}"))
}

fn refused(s: &mut Session, c: &Value) -> core_model::ModelError {
    let before = s.state_hash();
    let e = s
        .apply(raw(c), &Context::new(author(), 9))
        .expect_err("the command is refused");
    assert_eq!(s.state_hash(), before, "a refused command changes nothing");
    e
}

fn close(actual: f64, expected: f64, what: &str) {
    assert!(
        (actual - expected).abs() <= TOL,
        "{what}: expected {expected}, got {actual} (tolerance {TOL})"
    );
}

// ---- the model part ----

#[test]
fn rules_part_is_not_written_when_empty_so_old_states_hash_as_before() {
    let p = serde_json::to_value(&core_model::Model::default().project).unwrap();
    assert!(p.get("rules").is_none(), "{p}");
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    let before = s.state_hash();
    apply(&mut s, &attach(&sheet("TEST-A")), 2);
    assert_ne!(s.state_hash(), before);
    apply(
        &mut s,
        &json!({"name": "rules.detach", "version": 1, "args": {}}),
        3,
    );
    assert!(s.model().project.rules.is_none());
    assert_eq!(s.state_hash(), before, "attach then detach leaves no trace");
}

#[test]
fn attach_keeps_the_sheet_and_undo_removes_it() {
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    let before = s.state_hash();
    apply(&mut s, &attach(&sheet("TEST-A")), 2);
    let a = s.model().project.rules.as_ref().unwrap();
    let kept = &a.attached.as_ref().unwrap().sheet;
    assert_eq!(kept.header.id, "TEST-A");
    assert_eq!(kept.header.version, "1");
    assert_eq!(
        s.history().last().unwrap().command.as_ref().unwrap().name,
        "rules.attach"
    );
    s.undo(&Context::new(author(), 3)).unwrap();
    assert_eq!(s.state_hash(), before);
    s.redo(&Context::new(author(), 4)).unwrap();
    assert!(s.model().project.rules.is_some());
}

#[test]
fn attach_refuses_a_faulty_sheet_a_second_sheet_and_a_state_wide_sheet_without_authority() {
    let mut s = on_test_a();
    // A second sheet: update or detach first.
    let e = refused(&mut s, &attach(&sheet("TEST-B")));
    assert_eq!(e.module_code, Some("core.model.rules_already_attached"));
    // A faulty sheet: a negative setback.
    let mut s = empty();
    let mut bad = sheet("TEST-A");
    bad["values"][0]["value"] = json!(-6.0);
    let e = refused(&mut s, &attach(&bad));
    assert_eq!(e.module_code, Some("core.rules.sheet_invalid"));
    // The message is not echoed on failure: a model error is not written to a log.
    assert!(
        e.message.contains("setback.front"),
        "the fault names the value setback.front"
    );
    // A state-wide sheet names its authority at attach (D-147 item 1).
    let e = refused(&mut s, &attach(&up_sheet()));
    assert_eq!(e.module_code, Some("core.model.rules_authority_needed"));
    apply(
        &mut s,
        &json!({"name": "rules.attach", "version": 1,
                "args": {"sheet": up_sheet(), "authority": "Lucknow Development Authority"}}),
        5,
    );
    let a = s
        .model()
        .project
        .rules
        .as_ref()
        .unwrap()
        .attached
        .as_ref()
        .unwrap();
    assert_eq!(
        a.authority.as_deref(),
        Some("Lucknow Development Authority")
    );
}

// ---- V5: advice, not refusal (table 8.4) ----

#[test]
fn v5_a1_a_block_inside_the_envelope_passes_every_limit() {
    let mut s = on_test_a();
    apply(&mut s, &block(B1, [15.0, 20.0], 10.0, 20.0, 4), 3);
    let r = results(&s);
    // Envelope 24 × 31 = 744 m².
    close(r.envelope.as_ref().unwrap().area, 744.0, "envelope area");
    assert_eq!(r.blocks.len(), 1);
    assert_eq!(r.check.blocks[0].outcome, Outcome::Pass);
    close(r.check.blocks[0].area_outside, 0.0, "area outside");
    // Coverage 10 × 20 = 200 of 0.4 × 1200 = 480 m².
    close(r.check.coverage.used, 200.0, "coverage");
    close(r.check.coverage.limit.unwrap(), 480.0, "coverage limit");
    assert_eq!(r.check.coverage.outcome, Outcome::Pass);
    // Built-up 200 × 4 = 800 of 1.5 × 1200 = 1800 m².
    close(r.check.far.used, 800.0, "built-up");
    close(r.check.far.base.unwrap(), 1800.0, "built-up limit");
    assert_eq!(r.check.far.outcome, Outcome::Pass);
    // Height 4 × 3 = 12 of 15 m.
    close(r.check.height.used, 12.0, "height");
    close(r.check.height.limit.unwrap(), 15.0, "height limit");
    assert_eq!(r.check.height.outcome, Outcome::Pass);
}

#[test]
fn v5_a2_a_block_outside_the_envelope_is_applied_and_marked() {
    let mut s = on_test_a();
    // The box reaches y = 12 − 10 = 2, under the front line y = 6: 10 × 4 = 40 m² outside.
    let applied = s
        .apply(
            raw(&block(B1, [15.0, 12.0], 10.0, 20.0, 4)),
            &Context::new(author(), 3),
        )
        .expect("advice, not refusal: the command applies");
    assert_eq!(applied.entry.command.as_ref().unwrap().name, "block.add");
    let r = results(&s);
    assert_eq!(r.blocks[0].as_str(), B1);
    assert_eq!(r.check.blocks[0].outcome, Outcome::Fail);
    close(r.check.blocks[0].area_outside, 40.0, "area outside");
}

#[test]
fn v5_a3_six_floors_exceed_the_height_and_stay_within_built_up() {
    let mut s = on_test_a();
    apply(&mut s, &block(B1, [15.0, 20.0], 10.0, 20.0, 6), 3);
    let r = results(&s);
    // 6 × 3 = 18 m over 15 m; 200 × 6 = 1200 m² within 1800 m².
    close(r.check.height.used, 18.0, "height");
    assert_eq!(r.check.height.outcome, Outcome::Fail);
    close(r.check.far.used, 1200.0, "built-up");
    assert_eq!(r.check.far.outcome, Outcome::Pass);
    assert_eq!(r.check.blocks[0].outcome, Outcome::Pass);
}

#[test]
fn v5_a4_coverage_and_built_up_over_their_limits_are_both_marked() {
    let mut s = on_test_a();
    // x 5 to 25, y 9 to 34: inside the envelope. 20 × 25 = 500 m² over 480 m²;
    // 500 × 4 = 2000 m² over 1800 m².
    apply(&mut s, &block(B1, [15.0, 21.5], 20.0, 25.0, 4), 3);
    let r = results(&s);
    assert_eq!(r.check.blocks[0].outcome, Outcome::Pass);
    close(r.check.coverage.used, 500.0, "coverage");
    assert_eq!(r.check.coverage.outcome, Outcome::Fail);
    close(r.check.far.used, 2000.0, "built-up");
    assert_eq!(r.check.far.outcome, Outcome::Fail);
}

#[test]
fn results_say_why_when_there_is_no_sheet_or_no_plot() {
    let s = empty();
    let e = rules::results(s.model()).unwrap_err();
    assert_eq!(e.code, "core.rules.no_sheet");
    let mut s = empty();
    apply(&mut s, &attach(&sheet("TEST-A")), 1);
    let e = rules::results(s.model()).unwrap_err();
    assert_eq!(e.code, "core.rules.plot_invalid");
}

// ---- V9: confirm and correct ----

fn confirm(key: &str) -> Value {
    json!({"name": "rules.confirm", "version": 1,
           "args": {"key": key, "name": "A. Designer", "date": "2026-12-20"}})
}

fn value_of<'a>(s: &'a Session, key: &str) -> &'a core_rules::Value {
    let a = s
        .model()
        .project
        .rules
        .as_ref()
        .unwrap()
        .attached
        .as_ref()
        .unwrap();
    a.sheet.values.iter().find(|v| v.key == key).unwrap()
}

#[test]
fn v9_confirm_sets_status_name_and_date_and_undo_restores() {
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    apply(&mut s, &attach(&sheet("TEST-C")), 2);
    assert_eq!(value_of(&s, "coverage.max").status, Status::Unverified);
    assert!(results(&s).permissible.coverage_area.trace.unverified);
    let before = s.state_hash();
    apply(&mut s, &confirm("coverage.max"), 3);
    let v = value_of(&s, "coverage.max");
    assert_eq!(v.status, Status::Confirmed);
    assert_eq!(v.confirmed_by.as_deref(), Some("A. Designer"));
    assert_eq!(v.confirmed_on.as_deref(), Some("2026-12-20"));
    assert!(!results(&s).permissible.coverage_area.trace.unverified);
    assert_eq!(
        s.history().last().unwrap().command.as_ref().unwrap().name,
        "rules.confirm"
    );
    s.undo(&Context::new(author(), 4)).unwrap();
    assert_eq!(s.state_hash(), before);
    assert_eq!(value_of(&s, "coverage.max").status, Status::Unverified);
}

#[test]
fn v9_correct_records_old_and_new_and_moves_the_envelope_and_undo_restores() {
    let mut s = on_test_a();
    let before = s.state_hash();
    apply(
        &mut s,
        &json!({"name": "rules.correct", "version": 1, "args": {"key": "setback.front",
            "row": null, "value": 7.5, "name": "A. Designer", "date": "2026-12-20",
            "note": "read again in the gazette"}}),
        3,
    );
    let a = s
        .model()
        .project
        .rules
        .as_ref()
        .unwrap()
        .attached
        .as_ref()
        .unwrap();
    assert_eq!(a.corrections.len(), 1);
    let c = &a.corrections[0];
    assert_eq!(c.key, "setback.front");
    assert_eq!(c.before, Amount::Number(6.0));
    assert_eq!(c.after, Amount::Number(7.5));
    assert_eq!(c.by, "A. Designer");
    let v = value_of(&s, "setback.front");
    assert_eq!(v.value, Some(Amount::Number(7.5)));
    assert_eq!(v.status, Status::Confirmed);
    // Envelope 24 × (37 − 7.5) = 24 × 29.5 = 708 m².
    close(results(&s).envelope.unwrap().area, 708.0, "envelope area");
    s.undo(&Context::new(author(), 4)).unwrap();
    assert_eq!(s.state_hash(), before);
    close(
        results(&s).envelope.unwrap().area,
        744.0,
        "envelope area after undo",
    );
}

#[test]
fn confirm_and_correct_are_a_persons_and_refuse_what_changes_nothing() {
    let mut s = on_test_a();
    for c in [
        confirm("setback.front"),
        json!({"name": "rules.correct", "version": 1, "args": {"key": "setback.front",
            "row": null, "value": 7.5, "name": "x", "date": "2026-12-20", "note": null}}),
    ] {
        let before = s.state_hash();
        let e = s
            .apply(raw(&c), &Context::new(agent(), 5))
            .expect_err("an agent cannot confirm or correct a value");
        assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
        assert_eq!(s.state_hash(), before);
    }
    // A verified value needs no confirmation; an unknown key, a bad date and the same value
    // are refused.
    let e = refused(&mut s, &confirm("setback.front"));
    assert_eq!(e.module_code, Some("core.model.rules_nothing_to_change"));
    let e = refused(&mut s, &confirm("setback.middle"));
    assert_eq!(e.module_code, Some("core.model.rules_no_such_value"));
    let e = refused(
        &mut s,
        &json!({"name": "rules.confirm", "version": 1,
                "args": {"key": "setback.front", "name": "A", "date": "20 Dec"}}),
    );
    assert_eq!(e.code, core_model::ErrorCode::InvalidArgument);
    let e = refused(
        &mut s,
        &json!({"name": "rules.correct", "version": 1, "args": {"key": "setback.front",
            "row": null, "value": 6.0, "name": "A", "date": "2026-12-20", "note": null}}),
    );
    assert_eq!(e.module_code, Some("core.model.rules_nothing_to_change"));
    // No sheet: nothing to confirm.
    let mut s = empty();
    let e = refused(&mut s, &confirm("setback.front"));
    assert_eq!(e.module_code, Some("core.rules.no_sheet"));
}

// ---- R9 in part: update to a newer version ----

fn version_2() -> Value {
    let mut v = sheet("TEST-A");
    v["header"]["version"] = json!("2");
    // The rear setback becomes 4 m.
    v["values"][1]["value"] = json!(4.0);
    v
}

#[test]
fn update_shows_what_will_change_then_replaces_the_version() {
    let mut s = on_test_a();
    apply(&mut s, &confirm_after_correct(), 3);
    let new: core_rules::Sheet = serde_json::from_value(version_2()).unwrap();
    let preview = rules::update_preview(s.model(), &new).unwrap();
    let keys: Vec<&str> = preview.iter().map(|c| c.key.as_str()).collect();
    assert_eq!(keys, vec!["setback.front", "setback.rear"]);
    let rear = preview.iter().find(|c| c.key == "setback.rear").unwrap();
    assert_eq!(rear.before, Some(Amount::Number(3.0)));
    assert_eq!(rear.after, Some(Amount::Number(4.0)));
    // The front was corrected in this project: the update drops the correction.
    assert!(
        preview
            .iter()
            .find(|c| c.key == "setback.front")
            .unwrap()
            .loses_confirmation
    );
    let before = s.state_hash();
    apply(
        &mut s,
        &json!({"name": "rules.update", "version": 1, "args": {"sheet": version_2()}}),
        4,
    );
    let a = s
        .model()
        .project
        .rules
        .as_ref()
        .unwrap()
        .attached
        .as_ref()
        .unwrap();
    assert_eq!(a.sheet.header.version, "2");
    assert!(a.corrections.is_empty());
    // Envelope (30 − 6) × (40 − 6 − 4) = 24 × 30 = 720 m².
    close(results(&s).envelope.unwrap().area, 720.0, "envelope area");
    s.undo(&Context::new(author(), 5)).unwrap();
    assert_eq!(s.state_hash(), before);
}

fn confirm_after_correct() -> Value {
    json!({"name": "rules.correct", "version": 1, "args": {"key": "setback.front",
        "row": null, "value": 7.5, "name": "A. Designer", "date": "2026-12-20", "note": null}})
}

#[test]
fn update_refuses_another_sheet_or_the_same_version() {
    let mut s = on_test_a();
    let e = refused(
        &mut s,
        &json!({"name": "rules.update", "version": 1, "args": {"sheet": sheet("TEST-A")}}),
    );
    assert_eq!(e.module_code, Some("core.model.rules_nothing_to_change"));
    let e = refused(
        &mut s,
        &json!({"name": "rules.update", "version": 1, "args": {"sheet": sheet("TEST-B")}}),
    );
    assert_eq!(e.module_code, Some("core.model.rules_other_sheet"));
}

// ---- the authority, and another sheet (B0.20) ----

fn govern(s: Value, authority: &str) -> Value {
    json!({"name": "rules.govern", "version": 1, "args": {"sheet": s, "authority": authority}})
}

#[test]
fn b020_another_authority_keeps_the_sheet_and_every_correction_and_undo_is_one_step() {
    let mut s = on_test_a();
    apply(&mut s, &confirm_after_correct(), 3);
    let before = s.state_hash();
    let had = s.model().project.rules.clone().unwrap().attached.unwrap();
    assert_eq!(had.corrections.len(), 1);
    apply(&mut s, &govern(Value::Null, " Kanpur "), 4);
    let now = s.model().project.rules.clone().unwrap().attached.unwrap();
    assert_eq!(now.authority.as_deref(), Some("Kanpur"));
    assert_eq!(
        (&now.sheet, &now.corrections),
        (&had.sheet, &had.corrections)
    );
    s.undo(&Context::new(author(), 5)).unwrap();
    assert_eq!(s.state_hash(), before);
}

#[test]
fn b020_another_sheet_replaces_the_first_in_one_step() {
    let mut s = on_test_a();
    apply(&mut s, &confirm_after_correct(), 3);
    let before = s.state_hash();
    apply(&mut s, &govern(sheet("TEST-B"), "Kanpur"), 4);
    let now = s.model().project.rules.clone().unwrap().attached.unwrap();
    assert_eq!(
        now.sheet.header.id,
        sheet("TEST-B")["header"]["id"].as_str().unwrap()
    );
    assert!(now.corrections.is_empty());
    s.undo(&Context::new(author(), 5)).unwrap();
    assert_eq!(s.state_hash(), before);
}

#[test]
fn b020_govern_refuses_an_agent_the_same_choice_a_version_and_a_project_without_a_sheet() {
    let mut s = on_test_a();
    apply(&mut s, &govern(Value::Null, "Kanpur"), 3);
    let nothing = Some("core.model.rules_nothing_to_change");
    assert_eq!(
        refused(&mut s, &govern(Value::Null, "Kanpur")).module_code,
        nothing
    );
    assert_eq!(
        refused(&mut s, &govern(version_2(), "Agra")).module_code,
        nothing
    );
    refused(&mut s, &govern(Value::Null, "  "));
    let before = s.state_hash();
    let e = s
        .apply(raw(&govern(Value::Null, "Agra")), &Context::new(agent(), 9))
        .expect_err("only a person names the authority");
    assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
    assert_eq!(s.state_hash(), before);
    let mut bare = empty();
    refused(&mut bare, &govern(sheet("TEST-A"), "Kanpur"));
}

// ---- site facts ----

#[test]
fn set_facts_are_kept_and_reach_the_rules() {
    let mut s = on_test_a();
    apply(
        &mut s,
        &json!({"name": "rules.set_facts", "version": 1, "args": {"facts": {
            "area_class": "built_up", "side_two": [3], "layout": "new_layout",
            "building_type": "single_unit", "circle_rate": 25000.0}}}),
        3,
    );
    let f = &s.model().project.rules.as_ref().unwrap().facts;
    assert_eq!(f.side_two, vec![3]);
    assert_eq!(f.circle_rate, Some(25000.0));
    let r = results(&s);
    assert_eq!(r.site.area_class, Some(core_rules::AreaClass::BuiltUp));
    assert_eq!(r.site.circle_rate, Some(25000.0));
    assert!(r.site.edges[3].side_two);
    assert!(!r.site.edges[1].side_two);
    // Facts stay when the sheet is detached.
    apply(
        &mut s,
        &json!({"name": "rules.detach", "version": 1, "args": {}}),
        4,
    );
    let p = s.model().project.rules.as_ref().unwrap();
    assert!(p.attached.is_none());
    assert_eq!(p.facts.circle_rate, Some(25000.0));
}

#[test]
fn set_facts_refuses_an_edge_that_is_not_a_side_and_a_bad_circle_rate() {
    let mut s = on_test_a();
    for facts in [
        json!({"side_two": [0]}),
        json!({"side_two": [7]}),
        json!({"side_two": [1, 1]}),
        json!({"circle_rate": -1.0}),
    ] {
        let e = refused(
            &mut s,
            &json!({"name": "rules.set_facts", "version": 1, "args": {"facts": facts}}),
        );
        assert_eq!(e.code, core_model::ErrorCode::InvalidArgument, "{facts}");
    }
    // Detach twice: the second has nothing to detach.
    let detach = json!({"name": "rules.detach", "version": 1, "args": {}});
    apply(&mut s, &detach, 4);
    let e = refused(&mut s, &detach);
    assert_eq!(e.module_code, Some("core.model.rules_nothing_to_change"));
}

// ---- review of module C, round 1 ----

/// `id` with every value unverified, as research gives it.
fn unverified(id: &str) -> Value {
    let mut v = sheet(id);
    for x in v["values"].as_array_mut().unwrap() {
        x["status"] = json!("unverified");
    }
    v
}

/// The shipped sheet as it stood before the second reading: every value unverified.
fn up_unread() -> Value {
    let mut v = up_sheet();
    for x in v["values"].as_array_mut().unwrap() {
        let x = x.as_object_mut().unwrap();
        x["status"] = json!("unverified");
        x.remove("confirmed_by");
        x.remove("confirmed_on");
    }
    v
}

fn attach_up(sheet: &Value) -> Value {
    json!({"name": "rules.attach", "version": 1,
           "args": {"sheet": sheet, "authority": "Lucknow Development Authority"}})
}

#[test]
fn review_an_agent_cannot_attach_or_update_a_sheet_marked_checked() {
    // The UP sheet as research gives it: every value unverified, assurance A1.
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    let before = s.state_hash();
    let forge = |field: &str, to: Value| {
        let mut v = up_unread();
        v["values"][0][field] = to;
        v
    };
    for (what, forged) in [
        ("confirmed", forge("status", json!("confirmed"))),
        ("verified", forge("status", json!("verified"))),
        ("community", forge("status", json!("community"))),
        ("a confirmer", forge("confirmed_by", json!("A. Designer"))),
        ("assurance A2", forge("assurance", json!("A2"))),
        ("a test sheet", unverified("TEST-C")),
        // Nor one that says a second reading verified its values: the core cannot tell it from
        // a forged one (B0.26).
        ("the second reading", up_sheet()),
    ] {
        let e = s
            .apply(raw(&attach_up(&forged)), &Context::new(agent(), 2))
            .expect_err("from an agent every value is unverified, A0 or A1");
        assert_eq!(
            e.module_code,
            Some("core.model.rules_need_a_person"),
            "{what}"
        );
        assert_eq!(s.state_hash(), before, "{what}");
    }
    // The sheet as research gives it, an agent may attach.
    s.apply(raw(&attach_up(&up_unread())), &Context::new(agent(), 3))
        .unwrap();
    let mut v2 = forge("status", json!("confirmed"));
    v2["header"]["version"] = json!("99");
    let e = s
        .apply(
            raw(&json!({"name": "rules.update", "version": 1, "args": {"sheet": v2}})),
            &Context::new(agent(), 4),
        )
        .expect_err("a forged confirmation in an update is refused");
    assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
}

#[test]
fn review_an_agent_cannot_drop_a_persons_correction_by_an_update_or_a_detach() {
    let mut s = on_test_a();
    apply(&mut s, &confirm_after_correct(), 3);
    let before = s.state_hash();
    for c in [
        json!({"name": "rules.update", "version": 1, "args": {"sheet": version_2()}}),
        json!({"name": "rules.detach", "version": 1, "args": {}}),
    ] {
        let e = s
            .apply(raw(&c), &Context::new(agent(), 4))
            .expect_err("only a person drops a person's correction");
        assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
        assert_eq!(s.state_hash(), before);
    }
    // A person may.
    apply(
        &mut s,
        &json!({"name": "rules.detach", "version": 1, "args": {}}),
        5,
    );
}

#[test]
fn review_a_sketch_with_floors_and_no_floor_height_counts_as_in_the_site_figures() {
    let mut s = on_test_a();
    // A sketch box 10 × 20 with 4 floors and no floor height: built-up 200 × 4 = 800 m²,
    // coverage 200 m², as the site's figures count it; no height yet, so 0 m.
    apply(
        &mut s,
        &json!({"name": "sketch.add", "version": 1, "args": {"id": B1, "parent": "site",
            "label": "s", "target_area": null, "shape": {"box": {"centre": [15.0, 20.0],
            "width": 10.0, "depth": 20.0, "rotation": 0.0, "floors": 4, "floor_height": null}}}}),
        3,
    );
    let r = results(&s);
    assert_eq!(r.blocks.len(), 1);
    close(r.check.far.used, 800.0, "built-up");
    close(r.check.coverage.used, 200.0, "coverage");
    close(r.check.height.used, 0.0, "height");
}

#[test]
fn review_a_date_that_does_not_exist_is_refused_and_side_two_is_kept_in_order() {
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    apply(&mut s, &attach(&sheet("TEST-C")), 2);
    for date in ["2026-02-31", "2026-04-31", "2025-02-29"] {
        let e = refused(
            &mut s,
            &json!({"name": "rules.confirm", "version": 1,
                    "args": {"key": "coverage.max", "name": "A", "date": date}}),
        );
        assert_eq!(e.code, core_model::ErrorCode::InvalidArgument, "{date}");
    }
    // 2028 is a leap year.
    apply(
        &mut s,
        &json!({"name": "rules.confirm", "version": 1,
                "args": {"key": "coverage.max", "name": "A", "date": "2028-02-29"}}),
        3,
    );
    // Sides 1 and 3 given in either order give the same state.
    let facts = |order: Value| json!({"name": "rules.set_facts", "version": 1, "args": {"facts": {"side_two": order}}});
    let (mut a, mut b) = (on_test_a(), on_test_a());
    apply(&mut a, &facts(json!([3, 1])), 3);
    apply(&mut b, &facts(json!([1, 3])), 3);
    assert_eq!(a.state_hash(), b.state_hash());
    assert_eq!(
        a.model().project.rules.as_ref().unwrap().facts.side_two,
        vec![1, 3]
    );
}

#[test]
fn review_v9_correction_keeps_its_date_and_note_in_the_history() {
    let mut s = on_test_a();
    apply(
        &mut s,
        &json!({"name": "rules.correct", "version": 1, "args": {"key": "setback.front",
            "row": null, "value": 7.5, "name": "A. Designer", "date": "2026-12-20",
            "note": "read again in the gazette"}}),
        3,
    );
    assert_eq!(
        s.history().last().unwrap().command.as_ref().unwrap().name,
        "rules.correct"
    );
    let a = s
        .model()
        .project
        .rules
        .as_ref()
        .unwrap()
        .attached
        .as_ref()
        .unwrap();
    assert_eq!(a.corrections[0].on, "2026-12-20");
    assert_eq!(
        a.corrections[0].note.as_deref(),
        Some("read again in the gazette")
    );
}

#[test]
fn review_an_agent_cannot_update_or_detach_a_sheet_with_checked_values() {
    // TEST-A's values are verified: the owner's check, which an agent does not drop.
    let mut s = on_test_a();
    let before = s.state_hash();
    let e = s
        .apply(
            raw(&json!({"name": "rules.detach", "version": 1, "args": {}})),
            &Context::new(agent(), 3),
        )
        .expect_err("an agent does not drop verified values");
    assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
    assert_eq!(s.state_hash(), before);
}

#[test]
fn b026_a_person_may_confirm_what_the_second_reading_verified() {
    // Decided after the review of B0.26: Claude's reading is no person's check, so a person may
    // still make theirs. It is then their work; an agent may not. Undo gives back Claude's.
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    apply(&mut s, &attach_up(&up_sheet()), 2);
    let key = "coverage.max";
    let before = value_of(&s, key).clone();
    assert!(before.is_second_reading());
    let e = s
        .apply(raw(&confirm(key)), &Context::new(agent(), 3))
        .expect_err("an agent cannot confirm a value");
    assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
    apply(&mut s, &confirm(key), 4);
    let now = value_of(&s, key);
    assert_eq!(now.status, core_rules::Status::Confirmed);
    assert!(!now.is_second_reading());
    let detach = raw(&json!({"name": "rules.detach", "version": 1, "args": {}}));
    let e = s
        .apply(detach, &Context::new(agent(), 5))
        .expect_err("the value is a person's work now");
    assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
    s.undo(&Context::new(author(), 6)).unwrap();
    assert_eq!(value_of(&s, key), &before);
}

#[test]
fn b026_values_verified_by_the_second_reading_are_no_persons_work() {
    // The shipped sheet names "Claude, second reading": nobody confirmed anything in the project,
    // so nothing of a person's is dropped when the sheet goes, and no confirmation is lost.
    let detach = raw(&json!({"name": "rules.detach", "version": 1, "args": {}}));
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    apply(&mut s, &attach_up(&up_sheet()), 2);
    let mut newer = up_sheet();
    newer["header"]["version"] = json!("99");
    let newer = serde_json::from_value(newer).unwrap();
    let lost = |s: &Session| -> Vec<String> {
        let changes = rules::update_preview(s.model(), &newer).unwrap();
        let mine = changes.into_iter().filter(|c| c.loses_confirmation);
        mine.map(|c| c.key).collect()
    };
    assert_eq!(lost(&s), Vec::<String>::new());
    // One value a person confirms is theirs, and stops the agent.
    apply(&mut s, &confirm("setback.front"), 3);
    assert_eq!(lost(&s), ["setback.front"]);
    let e = s
        .apply(detach.clone(), &Context::new(agent(), 4))
        .expect_err("only a person drops a person's confirmation");
    assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
    s.undo(&Context::new(author(), 5)).unwrap();
    s.apply(detach, &Context::new(agent(), 6))
        .expect("a sheet nobody has worked on may go");
}

/// Review finding 7 of module J: a drag's transform with a number that is not finite is refused
/// by the core itself, not only by the JSON reader (which cannot carry one); a turn by a
/// quarter and a doubling are read again as the moved footprint's area: 10 × 20 m doubled on
/// both axes is 20 × 40 = 800 m² a floor, × 4 floors = 3200 m² of floor area.
#[test]
fn a_block_moved_by_a_drag_is_read_again_and_a_transform_that_is_not_finite_is_refused() {
    let mut s = on_test_a();
    apply(&mut s, &block(B1, [15.0, 12.0], 10.0, 20.0, 4), 3);
    for bad in [f64::NAN, f64::INFINITY] {
        let e = rules::blocks_moved(s.model(), B1, [1.0, 0.0, 0.0, 1.0, bad, 0.0])
            .expect_err("refused");
        assert_eq!(
            e.module_code,
            Some("core.model.rules_transform_invalid"),
            "{e}"
        );
    }
    let e = rules::blocks_moved(
        s.model(),
        "0193d0000000700080000000000000ff",
        [1.0, 0.0, 0.0, 1.0, 0.0, 0.0],
    )
    .expect_err("refused");
    assert_eq!(e.module_code, Some("core.model.rules_not_counted"), "{e}");
    let doubled = rules::blocks_moved(s.model(), B1, [2.0, 0.0, 0.0, 2.0, 0.0, 0.0]).unwrap();
    close(
        doubled[0].floor_area,
        3200.0,
        "floor area of the doubled block",
    );
}

#[test]
fn b020_a_sheet_saved_before_the_orders_is_read_as_it_was() {
    // B0.20: version 2 of `rules.attach` and `rules.update` adds optional fields to the sheet
    // (a row's source and amending order, a source's order number). A version 1 command is read
    // as it is: the same state, and no upgrade entry in the history.
    let command = |name: &str, version: u32, s: Value| match name {
        "rules.attach" => {
            json!({"name": name, "version": version, "args": {"sheet": s, "authority": null}})
        }
        _ => json!({"name": name, "version": version, "args": {"sheet": s}}),
    };
    let run = |version: u32| {
        let mut s = empty();
        apply(&mut s, &plot_f2(), 1);
        apply(
            &mut s,
            &command("rules.attach", version, sheet("TEST-A")),
            2,
        );
        apply(&mut s, &command("rules.update", version, version_2()), 3);
        (s.state_hash(), s.history().len(), s.upgrades().len())
    };
    assert_eq!(run(1), run(2));
    assert_eq!(run(2), run(3));
    assert_eq!((run(1).1, run(1).2), (3, 0));
    // Version 2 carries the new fields into the project's copy.
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    let mut new = sheet("TEST-A");
    new["header"]["sources"][0]["order"] = json!("Order 1");
    apply(&mut s, &command("rules.attach", 2, new), 2);
    let kept = s
        .model()
        .project
        .rules
        .as_ref()
        .unwrap()
        .attached
        .as_ref()
        .unwrap();
    assert_eq!(
        kept.sheet.header.sources[0].order.as_deref(),
        Some("Order 1")
    );
}

#[test]
fn b022_the_newest_versions_carry_conditions_corrections_and_the_larger_setback() {
    // B0.22: `rules.attach` and `rules.update` version 3, `rules.govern` version 2.
    let path = format!(
        "{}/../../packs/rule-sheets/up/da-commercial-office.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let office: Value = serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
    let mut newer = office.clone();
    newer["header"]["version"] = json!("99");
    let mut s = empty();
    apply(&mut s, &plot_f2(), 1);
    let attach = json!({"name": "rules.attach", "version": 3,
        "args": {"sheet": office, "authority": "Lucknow"}});
    apply(&mut s, &attach, 2);
    apply(
        &mut s,
        &json!({"name": "rules.update", "version": 3, "args": {"sheet": newer}}),
        3,
    );
    let shop = json!({"name": "rules.govern", "version": 2,
        "args": {"sheet": sheet("TEST-B"), "authority": "Kanpur"}});
    apply(&mut s, &shop, 4);
    s.undo(&Context::new(author(), 5)).unwrap();
    let kept = s.model().project.rules.clone().unwrap().attached.unwrap();
    // Nothing the sheet says is lost on the way in.
    assert_eq!(
        serde_json::to_value(&kept.sheet).unwrap()["header"]["corrects"],
        newer["header"]["corrects"]
    );
    let rear = kept
        .sheet
        .values
        .iter()
        .find(|v| v.key == "setback.rear")
        .unwrap();
    assert_eq!(rear.method, Some(core_rules::Method::Largest));
    assert!(rear.rows.iter().flatten().any(|r| r.condition.is_some()));
}

// ---- B0.27 T4: a person's answers to the open questions (R12, R13) ----

fn answer(question: &str, reading: Option<&str>, front: Option<f64>, source: &str) -> Value {
    let figures: Vec<Value> = front
        .map(|x| json!({"sheet": "TEST-A", "key": "setback.front", "value": x}))
        .into_iter()
        .collect();
    json!({"name": "rules.answer", "version": 1, "args": {"question": question, "reading": reading,
        "answer": "The authority said so.", "source": source, "name": " A. Architect ",
        "date": "2026-12-26", "figures": figures}})
}

const LETTER: &str = "Letter of the authority, page 2";

fn answers(s: &Session) -> Vec<core_model::rules::RuleAnswer> {
    s.model().project.rule_answers.clone()
}

/// `TEST-A` has the front 6 m. Answered 4.5, then 5: the last one holds, both stay, the
/// sheet is as it was, and each undo takes one answer back.
#[test]
fn b027_an_answer_moves_the_envelope_says_so_and_every_earlier_one_stays() {
    let mut s = on_test_a();
    let sheet_before = s.model().project.rules.as_ref().unwrap().attached.clone();
    apply(&mut s, &answer("front", Some("a"), Some(4.5), LETTER), 3);
    let e = results(&s).envelope.unwrap();
    close(e.setbacks[0], 4.5, "the front after the first answer");
    let used = e
        .trace
        .used
        .iter()
        .find(|u| u.key == "setback.front")
        .unwrap();
    let by = used.by_answer.as_ref().unwrap();
    assert_eq!(
        (by.by.as_str(), by.on.as_str(), by.source.as_str()),
        ("A. Architect", "2026-12-26", LETTER)
    );
    apply(&mut s, &answer("front", Some("b"), Some(5.0), LETTER), 4);
    close(
        results(&s).envelope.unwrap().setbacks[0],
        5.0,
        "after the second",
    );
    assert_eq!(answers(&s).len(), 2, "the first answer stays");
    let r = s.model().project.rules.as_ref().unwrap();
    assert_eq!(r.attached, sheet_before, "the sheet is not changed");
    s.undo(&Context::new(author(), 5)).unwrap();
    close(
        results(&s).envelope.unwrap().setbacks[0],
        4.5,
        "after one undo",
    );
    s.undo(&Context::new(author(), 6)).unwrap();
    close(results(&s).envelope.unwrap().setbacks[0], 6.0, "after two");
    assert!(answers(&s).is_empty());
}

#[test]
fn b027_an_answer_without_a_reading_is_kept_and_the_sheet_stands_again() {
    let mut s = on_test_a();
    apply(&mut s, &answer("front", Some("a"), Some(4.5), LETTER), 3);
    apply(&mut s, &answer("front", None, None, LETTER), 4);
    close(
        results(&s).envelope.unwrap().setbacks[0],
        6.0,
        "the sheet's own",
    );
    assert_eq!(answers(&s).len(), 2);
}

#[test]
fn b027_an_answer_needs_its_words_its_source_its_author_and_a_person() {
    let mut s = on_test_a();
    let good = answer("front", Some("a"), Some(4.5), LETTER);
    for (field, bad) in [
        ("source", json!("  ")),
        ("answer", json!("")),
        ("name", json!(" ")),
        ("question", json!("")),
        ("date", json!("2026-02-30")),
        ("answer", json!("x".repeat(2001))),
        ("source", json!("x".repeat(501))),
        (
            "figures",
            json!([{"sheet": "TEST-A", "key": "setback.front", "value": -1.0}]),
        ),
        (
            "figures",
            json!([{"sheet": "TEST-A", "key": "no.such", "value": 1.0}]),
        ),
    ] {
        let mut c = good.clone();
        c["args"][field] = bad;
        refused(&mut s, &c);
    }
    let before = s.state_hash();
    let e = s
        .apply(raw(&good), &Context::new(agent(), 9))
        .expect_err("an agent cannot answer");
    assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
    assert_eq!(s.state_hash(), before);
    apply(&mut s, &good, 3);
    let e = refused(&mut s, &good);
    assert_eq!(e.module_code, Some("core.model.rules_nothing_to_change"));
}

/// A person's own correction is theirs: 7 m stands over the answer's 4.5.
#[test]
fn b027_a_corrected_value_stays_and_an_answer_outlives_the_sheet() {
    let mut s = on_test_a();
    apply(&mut s, &answer("front", Some("a"), Some(4.5), LETTER), 3);
    apply(
        &mut s,
        &json!({"name": "rules.correct", "version": 1, "args": {"key": "setback.front", "row": null,
            "value": 7.0, "name": "P", "date": "2026-12-26", "note": null}}),
        4,
    );
    close(
        results(&s).envelope.unwrap().setbacks[0],
        7.0,
        "the correction",
    );
    apply(
        &mut s,
        &json!({"name": "rules.detach", "version": 1, "args": {}}),
        5,
    );
    assert_eq!(answers(&s).len(), 1, "the answer is the project's");
    apply(&mut s, &attach(&sheet("TEST-A")), 6);
    close(
        results(&s).envelope.unwrap().setbacks[0],
        4.5,
        "answered again",
    );
}

/// The house of the Hindi order: 15 m until a person answers, then 17.5 m, never verified.
#[test]
fn b027_without_an_answer_the_careful_height_stands() {
    let mut s = empty();
    let mut plot = plot_f2();
    plot["args"]["outline"] = json!([
        [0.0, 0.0, 0.0],
        [10.0, 0.0, 0.0],
        [10.0, 20.0, 0.0],
        [0.0, 20.0, 0.0]
    ]);
    apply(&mut s, &plot, 1);
    let path = format!(
        "{}/../../packs/rule-sheets/up/da-residential-plotted-multi-unit.json",
        env!("CARGO_MANIFEST_DIR")
    );
    let up: Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
    apply(
        &mut s,
        &json!({"name": "rules.attach", "version": 3,
            "args": {"sheet": up, "authority": "Lucknow Development Authority"}}),
        2,
    );
    let height = |s: &Session| results(s).permissible.height;
    assert_eq!(height(&s).value, Some(Amount::Number(15.0)));
    assert!(height(&s).trace.unverified);
    let mut a = answer("small-multi-unit-height", Some("17-5"), None, LETTER);
    a["args"]["figures"] = json!([{"sheet": "IN-UP-DA-2025-residential-plotted-multi-unit",
        "key": "height.max", "plot_area": [null, 300], "value": 17.5}]);
    apply(&mut s, &a, 3);
    let h = height(&s);
    assert_eq!(h.value, Some(Amount::Number(17.5)));
    assert!(h.trace.used[0].by_answer.is_some() && !h.trace.unverified);
    assert_ne!(h.trace.used[0].status, Status::Verified);
}

/// B0.26 F14: clause 4.1.1 allows a single dwelling three storeys beside its stilts. Four floors
/// may be the stilt floor and three; five are over it however they are counted, at 15 m as well.
#[test]
fn f14_more_floors_than_the_bye_law_allows_are_said() {
    let mut plot = plot_f2();
    plot["args"]["outline"] = json!([
        [0.0, 0.0, 0.0],
        [10.0, 0.0, 0.0],
        [10.0, 20.0, 0.0],
        [0.0, 20.0, 0.0]
    ]);
    for (floors, said) in [(3, None), (4, Some(false)), (5, Some(true))] {
        let mut s = empty();
        apply(&mut s, &plot, 1);
        apply(&mut s, &block(B1, [5.0, 10.0], 6.0, 6.0, floors), 2);
        let mut up = attach(&up_sheet());
        up["args"]["authority"] = json!("Test authority");
        apply(&mut s, &up, 3);
        let r = results(&s);
        assert_eq!(r.check.height.outcome, Outcome::Pass, "{floors}");
        let found: Vec<_> = r
            .storeys
            .iter()
            .map(|x| (x.floors, x.most, x.over))
            .collect();
        let wanted: Vec<_> = said.map(|over| (floors, 3, over)).into_iter().collect();
        assert_eq!(found, wanted);
    }
    // From 300 m² the condition names its own clause, not that of the 15 m.
    let mut s = empty();
    let mut larger = plot_f2();
    larger["args"]["outline"] = json!([
        [0.0, 0.0, 0.0],
        [16.0, 0.0, 0.0],
        [16.0, 25.0, 0.0],
        [0.0, 25.0, 0.0]
    ]);
    apply(&mut s, &larger, 1);
    apply(&mut s, &block(B1, [8.0, 12.0], 6.0, 6.0, 5), 2);
    let mut up = attach(&up_sheet());
    up["args"]["authority"] = json!("Test authority");
    apply(&mut s, &up, 3);
    assert_eq!(
        results(&s).storeys[0].said,
        "5 floors, and 3 are allowed beside a stilt floor (clause 4.1.1)"
    );
    // A sheet that names no number of floors says nothing of them.
    let mut s = on_test_a();
    apply(&mut s, &block(B1, [15.0, 20.0], 10.0, 10.0, 9), 3);
    assert!(results(&s).storeys.is_empty());
}

/// B0.26 F13: what stands outside the plot covers none of it, for the check as for the figure.
#[test]
fn f13_the_check_and_the_figure_give_one_coverage() {
    let mut s = on_test_a();
    // 10 by 10 m, 2 m of it beyond the side at x = 30.
    apply(&mut s, &block(B1, [27.0, 20.0], 10.0, 10.0, 1), 3);
    close(results(&s).check.coverage.used, 80.0, "coverage");
}
