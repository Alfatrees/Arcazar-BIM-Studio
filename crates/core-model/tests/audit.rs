//! B0.9 V18, V26 and V27: the core's audit of a state and its history (R17, R27, R28).
//!
//! The base is plot F2 (30 × 40 m), sheet `TEST-A` and the element A1 (20 × 20 m, two
//! floors of 3 m). A fault is one more entry whose change set holds the wrong fact, as an
//! older version with a fault would have written it.

mod common;

use common::{author, option, project, raw};
use core_model::audit::{Audit, AuditInput, CHECKS, Check, Earlier, State, audit, audit_with};
use core_model::{Bundle, Context, Entry, ModelError, RawCommand, Session};
use core_rules::Sheet;
use geom2d::testkit::Rng;
use serde_json::{Value, json};

const A1: &str = "0193d0000000700080000000000000b1";
const LEVEL: &str = "0193d0000000700080000000000000b2";
const GONE: &str = "0193d0000000700080000000000000ff";

fn sheet() -> Value {
    let path = concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../tests/rules/sheets/TEST-A.json"
    );
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

/// F2: 30 m along x, 40 m along y; edge 0 is the front on a road of 12 m.
fn plot() -> Value {
    json!({
        "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
        "edges": [
            {"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
            {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}
        ]
    })
}

struct Base {
    s: Session,
    entries: Vec<Entry>,
}

impl Base {
    fn new() -> Self {
        let mut b = Self {
            s: common::empty(),
            entries: Vec::new(),
        };
        b.go("site.set_plot", 1, plot());
        b.go(
            "rules.attach",
            3,
            json!({"sheet": sheet(), "authority": null}),
        );
        b.go(
            "block.add",
            2,
            json!({"id": A1, "parent": "site", "name": "A1", "floors": 2,
                "floor_height": 3.0, "base_level": 0.0, "footprint": {"box": {
                    "centre": [15.0, 20.0], "width": 20.0, "depth": 20.0, "rotation": 0.0}}}),
        );
        b
    }

    fn go(&mut self, name: &str, version: u32, args: Value) {
        let c = raw(&json!({"name": name, "version": version, "args": args}));
        let done = self
            .s
            .apply(c, &Context::new(author(), 1))
            .unwrap_or_else(|e| panic!("{name}: {}", e.message));
        self.entries.push(done.entry);
    }

    /// The record of an object as it stands.
    fn object(&self, id: &str) -> Value {
        json!(self.s.model().objects[&core_model::ObjectId::parse(id).unwrap()])
    }

    /// One more entry, whose change set is `change`.
    fn plant(&mut self, change: Value) {
        let mut e = self.entries.last().unwrap().clone();
        e.sequence += 1;
        e.change = change;
        self.entries.push(e);
    }

    fn plant_object(&mut self, id: &str, after: Value) {
        let before = self.object(id);
        self.plant(json!({"objects": [{"id": id, "before": before, "after": after}]}));
    }

    fn plant_sheet(&mut self, edit: impl Fn(&mut Value)) {
        let before = json!(self.s.model().project);
        let mut after = before.clone();
        edit(&mut after["rules"]["attached"]["sheet"]);
        self.plant(json!({"project": [before, after]}));
    }

    fn input(&self) -> AuditInput {
        let last = self.entries.last().map_or(0, |e| e.sequence);
        AuditInput {
            project: project(),
            branch: option(),
            bundle: Bundle::standard(),
            saved: None,
            entries: self.entries.iter().map(|e| json!(e)).collect(),
            texts: self.s.texts().clone(),
            earlier: None,
            sequences: Some((1..=last).collect()),
            last,
            library: Some(serde_json::from_value::<Sheet>(sheet()).unwrap()),
            scope: None,
        }
    }
}

/// The findings, as (check, place).
fn found(a: &Audit) -> Vec<(String, String)> {
    a.checks
        .iter()
        .flat_map(|c| {
            c.findings
                .iter()
                .map(|f| (c.check.to_string(), f.place.clone()))
        })
        .collect()
}

/// The one finding of the audit, which must be of `check` at `place`.
fn only(a: &Audit, check: &str, place: &str) -> core_model::audit::Finding {
    assert_eq!(found(a), [(check.to_string(), place.to_string())]);
    a.checks
        .iter()
        .flat_map(|c| c.findings.clone())
        .next()
        .unwrap()
}

/// The model after the finding's command, which must be accepted.
fn repaired(b: &Base, c: &RawCommand) -> Session {
    let mut s = opened(b);
    s.apply(c.clone(), &Context::new(author(), 2))
        .unwrap_or_else(|e| panic!("{}: {}", c.name, e.message));
    s
}

fn opened(b: &Base) -> Session {
    Session::open(core_model::Opening {
        project: project(),
        branch: option(),
        bundle: Bundle::standard(),
        saved: None,
        entries: b.entries.clone(),
        stacks: Default::default(),
        texts: b.s.texts().clone(),
    })
    .unwrap()
}

fn clean_after(b: &Base, c: &RawCommand) {
    let s = repaired(b, c);
    let mut i = b.input();
    i.saved = Some(json!(s.save_state()));
    i.entries = Vec::new();
    i.texts = s.texts().clone();
    i.last = s.sequence();
    i.sequences = Some((1..=i.last).collect());
    assert_eq!(found(&audit(i).unwrap()), []);
    // V6: undone as the newest change, it gives back exactly what stood before it, a part
    // without its parent among it.
    let mut s = s;
    s.undo(&Context::new(author(), 3)).unwrap();
    assert_eq!(s.state_hash(), opened(b).state_hash());
    // Behind a later change the guard of B0.14 V27 stands: its missing parent is named.
    if c.name == "object.reparent" {
        let mut s = repaired(b, c);
        let rename = json!({"name": "object.set_parameter", "version": 1,
            "args": {"id": A1, "name": "name", "value": "Main"}});
        s.apply(raw(&rename), &Context::new(author(), 3)).unwrap();
        s.undo(&Context::new(author(), 4)).unwrap();
        let e = s.undo(&Context::new(author(), 5)).unwrap_err();
        assert_eq!(e.module_code, Some("core.model.undo_conflict"));
    }
}

#[test]
fn v18_a_sound_project_has_no_finding_and_every_check_runs() {
    let b = Base::new();
    let a = audit(b.input()).unwrap();
    assert_eq!(found(&a), []);
    assert_eq!(a.checks.len(), CHECKS.len());
    assert!(a.checks.iter().all(|c| c.state == State::Done), "{a:?}");
    assert_eq!(a.sequence, 3);
    assert!(a.opens);
}

#[test]
fn v18_a_gap_in_the_boundary_is_closed_with_a_straight_edge() {
    let bearings = json!({"method": "bearings", "misclosure": 0.0, "closing": "none"});
    for entry in [bearings, Value::Null] {
        let mut b = Base::new();
        // The last corner stands 0.5 m from the first, and the edge between them is missing.
        let before = json!(b.s.model().site);
        let mut after = before.clone();
        after["plot"]["outline"] = json!([
            [0.0, 0.0, 0.0],
            [30.0, 0.0, 0.0],
            [30.0, 40.0, 0.0],
            [0.0, 40.0, 0.0],
            [0.0, 0.5, 0.0]
        ]);
        // Entered by bearings and distances, or nobody knows how: the repair claims nothing new.
        after["plot"]["entry"] = entry.clone();
        b.plant(json!({"site": [before, after]}));
        let f = only(&audit(b.input()).unwrap(), "geo.plot_closed", "site");
        assert!(f.found.contains("0.5 m"), "{}", f.found);
        assert_eq!(f.since, Some(4));
        let c = f.command.unwrap();
        let s = repaired(&b, &c);
        let p = s.model().site.plot.clone().unwrap();
        assert_eq!(p.edges.len(), 5);
        if entry.is_null() {
            assert_eq!(p.entry, None);
        } else {
            let e = p.entry.unwrap();
            assert_eq!(e.method, core_model::EntryMethod::Bearings);
            assert!((e.misclosure - 0.5).abs() < 1e-9);
            assert_eq!(e.closing, core_model::PlotClosing::StraightEdge);
        }
        clean_after(&b, &c);
    }
}

#[test]
fn v18_a_crossing_boundary_names_its_edges_and_cannot_be_opened() {
    let mut b = Base::new();
    let before = json!(b.s.model().site);
    let mut after = before.clone();
    after["plot"]["outline"] = json!([
        [0.0, 0.0, 0.0],
        [30.0, 40.0, 0.0],
        [30.0, 0.0, 0.0],
        [0.0, 40.0, 0.0]
    ]);
    b.plant(json!({"site": [before, after]}));
    let a = audit(b.input()).unwrap();
    let f = only(&a, "geo.plot_valid", "site");
    // Corner 1 to 2 and corner 3 to 4 are the two diagonals.
    assert!(f.found.contains("sides 1 and 3"), "{}", f.found);
    assert!(f.command.is_none() && f.needs.is_some());
    assert_eq!(f.since, Some(4));
    assert!(!a.opens);
}

#[test]
fn v18_a_width_of_zero_and_zero_floors() {
    let mut b = Base::new();
    let mut r = b.object(A1);
    r["footprint"]["box"]["width"] = json!(0.0);
    b.plant_object(A1, r);
    let a = audit(b.input()).unwrap();
    let f = only(&a, "geo.footprint_valid", A1);
    assert!(f.found.contains("width"), "{}", f.found);
    assert_eq!(f.name.as_deref(), Some("A1"));
    assert!(!a.opens);

    let mut b = Base::new();
    let mut r = b.object(A1);
    r["floors"] = json!(0);
    b.plant_object(A1, r);
    let a = audit(b.input()).unwrap();
    let f = only(&a, "int.values_possible", A1);
    assert!(f.found.contains('0') && f.command.is_none(), "{}", f.found);
    assert!(a.opens);
}

#[test]
fn v18_a_missing_parent_goes_back_to_the_site_and_a_level_left_behind_goes() {
    let mut b = Base::new();
    let mut r = b.object(A1);
    r["parent"] = json!(GONE);
    b.plant_object(A1, r);
    let f = only(&audit(b.input()).unwrap(), "int.parent_exists", A1);
    clean_after(&b, &f.command.unwrap());

    // The element and its upper level are removed; its ground level stays behind.
    let mut b = Base::new();
    let levels: Vec<(String, Value)> =
        b.s.model()
            .objects
            .iter()
            .filter(|(_, o)| o.body.kind() == "level")
            .map(|(id, o)| (id.as_str().to_string(), json!(o)))
            .collect();
    assert_eq!(levels.len(), 2);
    b.plant(json!({"objects": [
        {"id": A1, "before": b.object(A1), "after": null},
        {"id": levels[1].0, "before": levels[1].1, "after": null}
    ]}));
    let f = only(
        &audit(b.input()).unwrap(),
        "int.children_valid",
        &levels[0].0,
    );
    clean_after(&b, &f.command.unwrap());
}

#[test]
fn v18_a_gap_in_the_history_is_named_and_the_model_waits_for_it() {
    let mut b = Base::new();
    b.go(
        "level.add",
        1,
        json!({"id": LEVEL, "parent": A1, "name": "Mezzanine", "elevation": 1.5}),
    );
    let mut i = b.input();
    i.entries.remove(1);
    i.sequences = Some(vec![1, 3, 4]);
    let a = audit(i).unwrap();
    let f = only(&a, "int.history_gapless", "history");
    assert!(f.found.contains("change 2"), "{}", f.found);
    assert_eq!(f.since, Some(2));
    let waits = a
        .checks
        .iter()
        .find(|c| c.check == "geo.plot_valid")
        .unwrap();
    assert_eq!(waits.state, State::NotRun);
    assert_eq!(waits.waits_for.as_deref(), Some("int.history_gapless"));
    // The last entry missing is a gap too.
    let mut i = b.input();
    i.entries.pop();
    i.sequences = Some(vec![1, 2, 3]);
    only(&audit(i).unwrap(), "int.history_gapless", "history");
}

#[test]
fn v18_a_saved_state_is_held_against_the_replay() {
    let b = Base::new();
    let good = json!(b.s.save_state());
    let with = |saved: Value| {
        let mut i = b.input();
        i.earlier = Some(Earlier {
            saved: None,
            entries: std::mem::take(&mut i.entries),
        });
        i.saved = Some(saved);
        audit(i).unwrap()
    };
    assert_eq!(found(&with(good.clone())), []);
    // One figure changed: found, and the other checks work from the replay.
    let mut bad = good.clone();
    bad["model"]["objects"][A1]["floors"] = json!(0);
    let a = with(bad.clone());
    let f = only(&a, "int.snapshot_matches_replay", "saved state 3");
    assert_eq!(f.found, "It differs in floors of A1");
    assert_eq!(a.restored.as_ref(), Some(&good));
    // A state that is no state at all is found the same way.
    only(
        &with(json!("\u{0}\u{1}")),
        "int.snapshot_matches_replay",
        "saved state 3",
    );
    // Nothing before it to replay: found by its own fingerprint, and nothing to restore.
    let mut i = b.input();
    i.entries = Vec::new();
    i.saved = Some(bad);
    let a = audit(i).unwrap();
    only(&a, "int.snapshot_matches_replay", "saved state 3");
    assert!(a.restored.is_none());
}

/// The session that wrote an element's saved state goes on after it was deleted, saved and
/// brought back; the state it writes then is what the replay from the earlier one gives.
#[test]
fn v18_an_element_deleted_saved_and_brought_back_is_no_damage() {
    let mut b = Base::new();
    let line = |value: Value, seen: u64| {
        json!({"lines": [{"element": A1, "property": "arc.fire_rating", "value": value,
            "seen_at": seen}]})
    };
    b.go("object.set_properties", 1, line(json!(120), 3));
    b.go("object.set_properties", 1, line(json!(null), 4));
    b.go("object.delete", 1, json!({"id": A1}));
    let early = json!(b.s.save_state());
    let back = b.s.undo(&Context::new(author(), 2)).unwrap();
    b.entries.push(back.entry);
    let mut i = b.input();
    i.saved = Some(json!(b.s.save_state()));
    i.earlier = Some(Earlier {
        saved: Some(early),
        entries: i.entries.split_off(6),
    });
    i.entries = Vec::new();
    assert_eq!(found(&audit(i).unwrap()), []);
}

/// The change since which a fault stands is known from a saved state as from the history.
#[test]
fn v18_a_saved_state_tells_since_when_too() {
    let mut b = Base::new();
    let mut r = b.object(A1);
    r["parent"] = json!(GONE);
    b.plant_object(A1, r);
    let whole = only(&audit(b.input()).unwrap(), "int.parent_exists", A1);
    assert_eq!(whole.since, Some(4));
    let mut i = b.input();
    i.saved = Some(json!(opened(&b).save_state()));
    i.entries = Vec::new();
    let again = only(&audit(i).unwrap(), "int.parent_exists", A1);
    assert_eq!(again.since, Some(4));
}

#[test]
fn v18_rule_values_without_a_source_or_changed_from_the_library() {
    let mut b = Base::new();
    b.plant_sheet(|s| {
        s["values"][0]["source"] = json!("");
        s["values"][0]["clause"] = json!("");
    });
    let f = only(
        &audit(b.input()).unwrap(),
        "rule.value_has_source",
        "setback.front",
    );
    assert!(f.partly && f.needs.is_some());
    let s = repaired(&b, &f.command.unwrap());
    let at = s.model().project.rules.clone().unwrap().attached.unwrap();
    assert_eq!(at.sheet.values[0].status, core_rules::Status::Unverified);

    let mut b = Base::new();
    b.plant_sheet(|s| s["values"][0]["value"] = json!(3));
    let f = only(
        &audit(b.input()).unwrap(),
        "rule.verified_unchanged",
        "setback.front",
    );
    assert!(f.expected.contains('6') && f.found.contains('3'), "{f:?}");
    clean_after(&b, &f.command.unwrap());

    // Without the library's copy the comparison says so, and finds nothing.
    let mut i = b.input();
    i.library = None;
    let a = audit(i).unwrap();
    assert_eq!(found(&a), []);
    let c = a
        .checks
        .iter()
        .find(|c| c.check == "rule.verified_unchanged");
    assert_eq!(c.unwrap().state, State::NotRun);
    // A value the designer corrected openly is no fault.
    let mut b = Base::new();
    b.go(
        "rules.correct",
        1,
        json!({"key": "setback.front", "row": null, "value": 5, "name": "Tester",
            "date": "2026-12-24", "note": null}),
    );
    assert_eq!(found(&audit(b.input()).unwrap()), []);
}

/// A room on the ground level of A1.
fn with_room(b: &mut Base) -> String {
    let room = "0193d0000000700080000000000000b7";
    let ground =
        b.s.model()
            .objects
            .iter()
            .find(|(_, o)| matches!(&o.body, core_model::Body::Level { floor: Some(0), .. }))
            .unwrap()
            .0
            .as_str()
            .to_string();
    b.go(
        "space.add",
        1,
        json!({"id": room, "parent": ground, "name": "Kitchen", "target_area": 12.0}),
    );
    room.to_string()
}

#[test]
fn v26_a_stored_computed_relation_is_found() {
    let mut b = Base::new();
    let room = with_room(&mut b);
    let mut r = b.object(&room);
    r["adjacent_to"] = json!([GONE]);
    b.plant_object(&room, r);
    let f = only(&audit(b.input()).unwrap(), "int.no_computed_link", &room);
    assert!(f.found.contains("adjacent_to") && f.command.is_none());
}

#[test]
fn v27_a_link_to_something_of_another_project_is_found() {
    let mut b = Base::new();
    let room = with_room(&mut b);
    let mut r = b.object(&room);
    r["aligned_to"] = json!([{"grid": GONE, "axis": "across", "index": 0}]);
    b.plant_object(&room, r);
    let f = only(
        &audit(b.input()).unwrap(),
        "int.links_inside_project",
        &room,
    );
    assert!(f.found.contains(GONE) && f.command.is_none());
}

#[test]
fn v18_what_cannot_be_read_is_an_error_and_never_a_panic() {
    let b = Base::new();
    let good = json!(b.s.save_state()).to_string();
    let mut rng = Rng::new(9);
    for n in 0..500 {
        let mut bytes = good.clone().into_bytes();
        if n % 2 == 0 {
            bytes = (0..200).map(|_| rng.int(0, 255) as u8).collect();
        } else {
            for _ in 0..4 {
                let i = rng.int(0, bytes.len() - 1);
                bytes[i] = rng.int(0, 255) as u8;
            }
        }
        let text = String::from_utf8_lossy(&bytes).to_string();
        let mut i = b.input();
        i.entries = Vec::new();
        i.saved = Some(serde_json::from_str(&text).unwrap_or(Value::String(text)));
        match audit(i) {
            Err(e) => assert_eq!(e.module_code, Some("core.model.unreadable_state")),
            // A change that still reads is found, or changed nothing that counts.
            Ok(_) => assert!(n % 2 == 1),
        }
    }
}

#[test]
fn v18_a_check_that_fails_is_reported_and_the_others_answer() {
    fn fails(
        _: &core_model::audit::View<'_>,
    ) -> Result<Vec<core_model::audit::Finding>, ModelError> {
        Err(ModelError::new(
            core_model::ErrorCode::InvalidArgument,
            "planted",
        ))
    }
    fn panics(
        _: &core_model::audit::View<'_>,
    ) -> Result<Vec<core_model::audit::Finding>, ModelError> {
        panic!("planted")
    }
    let b = Base::new();
    let before = b.s.state_hash();
    let mut checks = CHECKS.to_vec();
    checks.insert(0, Check::new("test.fails", fails));
    checks.insert(1, Check::new("test.panics", panics));
    let a = audit_with(b.input(), &checks).unwrap();
    for c in &a.checks[..2] {
        assert_eq!(c.state, State::Failed);
        let e = c.error.as_ref().unwrap();
        assert_eq!(e.code, "core.model.check_failed");
        assert_eq!(
            e.message,
            format!("Check {} could not finish: planted.", c.check)
        );
    }
    assert!(a.checks[2..].iter().all(|c| c.state == State::Done));
    assert_eq!(b.s.state_hash(), before);
}

#[test]
fn v11_only_what_changed_is_checked_again() {
    let mut b = Base::new();
    let room = with_room(&mut b);
    let all = audit(b.input()).unwrap();
    // A1, its two levels and the room.
    assert_eq!(all.counts["int.parent_exists"], 4);
    let mut i = b.input();
    i.scope = Some([room].into());
    let one = audit(i).unwrap();
    for c in [
        "geo.footprint_valid",
        "int.parent_exists",
        "int.children_valid",
        "int.values_possible",
    ] {
        assert_eq!(one.counts[c], 1, "{c}");
    }
}

#[test]
fn the_two_commands_are_a_persons() {
    let mut b = Base::new();
    let agent = Context::new(common::agent(), 1);
    let value = sheet()["values"][0].clone();
    for (name, args) in [
        ("rules.mark_unverified", json!({"key": "setback.front"})),
        (
            "rules.restore",
            json!({"key": "setback.front", "value": value}),
        ),
    ] {
        let c = raw(&json!({"name": name, "version": 1, "args": args}));
        let e = b.s.apply(c, &agent).unwrap_err();
        assert_eq!(e.module_code, Some("core.model.rules_need_a_person"));
    }
    b.go("rules.mark_unverified", 1, json!({"key": "setback.front"}));
    let hash = b.s.state_hash();
    b.s.undo(&Context::new(author(), 2)).unwrap();
    assert_ne!(b.s.state_hash(), hash);
    // Another value under this key is refused.
    let mut other = value;
    other["key"] = json!("setback.rear");
    let c = raw(&json!({"name": "rules.restore", "version": 1,
        "args": {"key": "setback.front", "value": other}}));
    assert!(b.s.apply(c, &Context::new(author(), 3)).is_err());
}
