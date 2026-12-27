//! B0.28 T2 (R1, R9, R11, R12, R14; V8, V9): views, section lines, locks and sets of layers kept
//! with the project. "Low" is 10 by 6 m about (10, 20), 2 floors of 3 m.

#![allow(clippy::disallowed_methods)]

mod common;

use core_model::views::{ViewKind, views};
use core_model::{Applied, Context, ModelError, Session};
use serde_json::{Value, json};

const WHO: &str = "0193d000000070008000000000000003";
const RUN: &str = "0193d000000070008000000000000004";
const LOW: &str = "0193d0000000700080000000000000a1";
const CUT: &str = "0193d0000000700080000000000000c1";
const CUT2: &str = "0193d0000000700080000000000000c2";

fn by(author: &Value) -> Context {
    Context::new(serde_json::from_value(author.clone()).unwrap(), 1)
}

fn person() -> Context {
    by(&json!({"person": WHO}))
}

fn agent() -> Context {
    by(&json!({"person": WHO, "agent_run": RUN}))
}

fn send(s: &mut Session, who: &Context, name: &str, args: &Value) -> Result<Applied, ModelError> {
    let version = if name == "block.add" { 2 } else { 1 };
    let c = json!({"name": name, "version": version, "args": args});
    s.apply_text(&c.to_string(), who)
}

fn ok(s: &mut Session, name: &str, args: &Value) {
    if let Err(e) = send(s, &person(), name, args) {
        panic!("{name}: {e}");
    }
}

fn code(r: Result<Applied, ModelError>) -> String {
    let e = r.expect_err("refused");
    e.module_code
        .map_or_else(|| e.message.clone(), str::to_string)
}

fn session() -> Session {
    let mut s = common::empty();
    ok(
        &mut s,
        "block.add",
        &json!({"id": LOW, "parent": "site", "name": "Low",
        "footprint": {"box": {"centre": [10.0, 20.0], "width": 10.0, "depth": 6.0, "rotation": 0.0}},
        "floors": 2, "floor_height": 3.0, "base_level": 0.0}),
    );
    s
}

fn names(s: &Session) -> Vec<String> {
    views(s.model()).into_iter().map(|v| v.name).collect()
}

fn section(name: &str) -> Value {
    json!({"key": CUT, "name": name, "place": {"section": [[10.0, 0.0], [10.0, 40.0]]},
        "settings": {"scale": 50, "depth": 12.0}})
}

#[test]
fn b028_v9_a_project_without_kept_views_is_stored_as_before() {
    let s = session();
    let project = serde_json::to_value(&s.model().project).unwrap();
    for field in ["views", "locked_layers", "layer_sets"] {
        assert!(project.get(field).is_none(), "{field}");
    }
}

#[test]
fn b028_v7_a_section_is_added_changed_deleted_and_each_is_undone() {
    let mut s = session();
    let before = s.state_hash();
    ok(&mut s, "view.set", &section("Through the stair"));
    let all = views(s.model());
    let cut = all.iter().find(|v| v.key == CUT).unwrap();
    assert_eq!(
        (cut.kind, cut.name.as_str()),
        (ViewKind::Section, "Through the stair")
    );
    assert_eq!(cut.line, Some([[10.0, 0.0], [10.0, 40.0]]));
    assert_eq!(
        (cut.settings.scale, cut.settings.depth),
        (Some(50), Some(12.0))
    );
    // Sections stand after the elevations and before the 3D view.
    let kinds: Vec<ViewKind> = all.iter().map(|v| v.kind).collect();
    assert!(kinds.is_sorted_by_key(|k| *k as u8), "{kinds:?}");
    let mut other = section("Moved");
    other["place"] = json!({"section": [[12.0, 0.0], [12.0, 40.0]]});
    ok(&mut s, "view.set", &other);
    assert!(names(&s).contains(&"Moved".to_string()));
    ok(&mut s, "view.delete", &json!({"key": CUT}));
    assert!(!names(&s).contains(&"Moved".to_string()));
    for _ in 0..3 {
        s.undo(&person()).unwrap();
    }
    assert_eq!(s.state_hash(), before);
}

#[test]
fn b028_v7_a_view_every_project_has_keeps_its_settings_and_gives_them_back() {
    let mut s = session();
    ok(
        &mut s,
        "view.set",
        &json!({"key": "elevation.south", "name": "Street side",
        "settings": {"style": "wireframe", "grid": false}}),
    );
    let v = views(s.model())
        .into_iter()
        .find(|v| v.key == "elevation.south")
        .unwrap();
    assert_eq!(
        (v.name.as_str(), v.settings.grid),
        ("Street side", Some(false))
    );
    ok(&mut s, "view.delete", &json!({"key": "elevation.south"}));
    let v = views(s.model())
        .into_iter()
        .find(|v| v.key == "elevation.south")
        .unwrap();
    assert_eq!(
        (v.name.as_str(), v.settings.grid),
        ("South elevation", None)
    );
}

#[test]
fn b028_a_view_whose_level_is_gone_leaves_the_list_and_comes_back() {
    let mut s = session();
    let level = views(s.model())
        .into_iter()
        .find(|v| v.name == "Level 1")
        .unwrap();
    ok(
        &mut s,
        "view.set",
        &json!({"key": level.key, "name": "First floor", "settings": {}}),
    );
    ok(&mut s, "object.delete", &json!({"id": LOW}));
    assert!(!names(&s).contains(&"First floor".to_string()));
    s.undo(&person()).unwrap();
    assert!(names(&s).contains(&"First floor".to_string()));
}

#[test]
fn b028_what_cannot_be_kept_is_refused_with_its_reason() {
    let mut s = session();
    ok(&mut s, "view.set", &section("Stair"));
    let mut twin = section("Stair");
    twin["key"] = json!(CUT2);
    assert_eq!(
        code(send(&mut s, &person(), "view.set", &twin)),
        "core.model.view_name_in_use"
    );
    let with = |change: fn(&mut Value)| {
        let mut v = section("Other");
        v["key"] = json!(CUT2);
        change(&mut v);
        v
    };
    for (args, expected) in [
        (
            with(|v| v["place"] = json!({"section": [[1.0, 1.0], [1.0, 1.0]]})),
            "core.model.view_no_line",
        ),
        (with(|v| v["place"] = Value::Null), "core.model.no_view"),
        (with(|v| v["name"] = json!("  ")), "core.model.view_no_name"),
        (
            with(|v| v["settings"] = json!({"scale": 5})),
            "core.model.view_setting",
        ),
        (
            with(|v| v["settings"] = json!({"depth": 0.0})),
            "core.model.view_setting",
        ),
        (
            with(|v| v["settings"] = json!({"cut_height": -1.0})),
            "core.model.view_setting",
        ),
        (
            with(|v| v["settings"] = json!({"layers": {"hidden": ["stairs"]}})),
            "core.model.no_layer",
        ),
        (
            json!({"key": "elevation.Z", "settings": {}}),
            "core.model.no_view",
        ),
        (
            json!({"key": "plan.site", "place": {"section": [[0.0, 0.0], [9.0, 0.0]]}, "settings": {}}),
            "core.model.view_fixed",
        ),
    ] {
        let before = s.state_hash();
        assert_eq!(
            code(send(&mut s, &person(), "view.set", &args)),
            expected,
            "{args}"
        );
        assert_eq!(s.state_hash(), before);
    }
    let gone = send(&mut s, &person(), "view.delete", &json!({"key": CUT2}));
    assert_eq!(code(gone), "core.model.no_view");
}

#[test]
fn b028_v8_a_section_through_an_element_runs_along_or_across_it_and_an_agent_may_add_it() {
    // "Low" is longer along x: a section along it lies at y = 20, one across it at x = 10. There is
    // nothing else, so each reaches 1 m beyond the element.
    let mut s = session();
    for (key, way, name, line) in [
        (
            CUT,
            "along",
            "Section through Low",
            [[4.0, 20.0], [16.0, 20.0]],
        ),
        (
            CUT2,
            "across",
            "Section through Low 2",
            [[10.0, 16.0], [10.0, 24.0]],
        ),
    ] {
        send(
            &mut s,
            &agent(),
            "view.add_section",
            &json!({"id": key, "through": LOW, "way": way}),
        )
        .unwrap();
        let v = views(s.model()).into_iter().find(|v| v.key == key).unwrap();
        assert_eq!(v.name, name);
        let got = v.line.unwrap();
        for (g, e) in got.iter().flatten().zip(line.iter().flatten()) {
            assert!((g - e).abs() < 1e-9, "{way}: {got:?}");
        }
    }
    let twice = json!({"id": CUT, "through": LOW, "way": "along"});
    assert_eq!(
        code(send(&mut s, &agent(), "view.add_section", &twice)),
        "core.model.view_in_use"
    );
}

#[test]
fn b028_v8_what_only_a_person_does() {
    let mut s = session();
    ok(&mut s, "view.set", &section("Stair"));
    for (name, args) in [
        ("view.set", section("Renamed")),
        ("view.delete", json!({"key": CUT})),
        ("layer.lock", json!({"layer": "blocks", "locked": true})),
        ("layer.lock", json!({"layer": "blocks", "locked": false})),
        (
            "layer.keep_set",
            json!({"name": "Mine", "states": {"hidden": ["map"]}}),
        ),
    ] {
        let r = send(&mut s, &agent(), name, &args);
        assert_eq!(code(r), "core.model.view_needs_a_person", "{name}");
    }
    // Nor may an agent lift a lock by taking a person's step back.
    ok(
        &mut s,
        "layer.lock",
        &json!({"layer": "blocks", "locked": true}),
    );
    assert_eq!(code(s.undo(&agent())), "core.model.view_needs_a_person");
}

#[test]
fn b028_v8_a_locked_layer_is_changed_by_nobody_until_a_person_unlocks_it() {
    let mut s = session();
    // The lock of the layer above holds for all below it.
    for layer in ["blocks", "sketches"] {
        ok(
            &mut s,
            "layer.lock",
            &json!({"layer": layer, "locked": true}),
        );
        let before = s.state_hash();
        for who in [person(), agent()] {
            for (name, args) in [
                (
                    "object.set_parameter",
                    json!({"id": LOW, "name": "floors", "value": 3}),
                ),
                (
                    "object.set_properties",
                    json!({"lines": [{"element": LOW, "property": "arc.block.floor_height", "value": 4.0, "seen_at": 1000}]}),
                ),
                ("object.delete", json!({"id": LOW})),
                (
                    "block.add",
                    json!({"id": CUT, "parent": "site", "name": "New",
                    "footprint": {"box": {"centre": [50.0, 0.0], "width": 5.0, "depth": 5.0, "rotation": 0.0}},
                    "floors": 1, "floor_height": 3.0, "base_level": 0.0}),
                ),
            ] {
                let r = send(&mut s, &who, name, &args);
                assert_eq!(code(r), "core.model.layer_locked", "{layer} {name}");
            }
        }
        assert_eq!(s.state_hash(), before);
        ok(
            &mut s,
            "layer.lock",
            &json!({"layer": layer, "locked": false}),
        );
        ok(
            &mut s,
            "object.set_parameter",
            &json!({"id": LOW, "name": "floors", "value": 3}),
        );
    }
    // The plot has its own layer.
    ok(
        &mut s,
        "layer.lock",
        &json!({"layer": "boundary", "locked": true}),
    );
    let plot = json!({"outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0]],
        "edges": [{"role": "side"}, {"role": "side"}, {"role": "side"}]});
    assert_eq!(
        code(send(&mut s, &person(), "site.set_plot", &plot)),
        "core.model.layer_locked"
    );
    ok(
        &mut s,
        "site.set_location",
        &json!({"latitude": 1.0, "longitude": 2.0, "north_angle": 0.0}),
    );
    let none = send(
        &mut s,
        &person(),
        "layer.lock",
        &json!({"layer": "stairs", "locked": true}),
    );
    assert_eq!(code(none), "core.model.no_layer");
}

#[test]
fn b028_v8_a_set_of_layers_is_kept_by_name_and_dropped() {
    let mut s = session();
    let states = json!({"hidden": ["map"], "faded": ["blocks"], "solo": "sketches"});
    ok(
        &mut s,
        "layer.keep_set",
        &json!({"name": "Rooms only", "states": states}),
    );
    assert_eq!(
        serde_json::to_value(&s.model().project.layer_sets).unwrap(),
        json!([{"name": "Rooms only", "states": states}])
    );
    ok(
        &mut s,
        "layer.keep_set",
        &json!({"name": "Rooms only", "states": null}),
    );
    assert!(s.model().project.layer_sets.is_empty());
    let none = send(
        &mut s,
        &person(),
        "layer.keep_set",
        &json!({"name": "Rooms only", "states": null}),
    );
    assert_eq!(code(none), "core.model.no_layer_set");
}

fn block(s: &mut Session, id: &str, at: [f64; 2], turned: f64) {
    ok(
        s,
        "block.add",
        &json!({"id": id, "parent": "site", "name": id,
        "footprint": {"box": {"centre": at, "width": 10.0, "depth": 6.0, "rotation": turned}},
        "floors": 2, "floor_height": 3.0, "base_level": 0.0}),
    );
}

fn plot(s: &mut Session, points: &[[f64; 2]], from: Option<Value>) {
    let outline: Vec<_> = points.iter().map(|p| [p[0], p[1], 0.0]).collect();
    let edges: Vec<_> = points.iter().map(|_| json!({"role": "side"})).collect();
    let mut args = json!({"outline": outline, "edges": edges});
    let mut version = 1;
    if let Some(from) = from {
        args["from_edges"] = from;
        version = 2;
    }
    let c = json!({"name": "site.set_plot", "version": version, "args": args});
    s.apply_text(&c.to_string(), &person()).unwrap();
}

const SQUARE: [[f64; 2]; 4] = [[0.0, 0.0], [30.0, 0.0], [30.0, 40.0], [0.0, 40.0]];

/// The view a person called this.
fn called(s: &Session, name: &str) -> core_model::views::View {
    views(s.model())
        .into_iter()
        .find(|v| v.name == name)
        .unwrap_or_else(|| panic!("no view {name}: {:?}", names(s)))
}

#[test]
fn b028_a_plan_keeps_its_name_when_elements_come_and_go() {
    // The same height, twenty other elements, each with an identity of its own.
    for i in 0..20 {
        let mut s = session();
        let key = called(&s, "Level 1").key;
        ok(
            &mut s,
            "view.set",
            &json!({"key": key, "name": "First floor", "settings": {"scale": 50}}),
        );
        let other = format!("0193d00000007000800000000000{i:02}ff");
        block(&mut s, &other, [40.0, 20.0], 0.0);
        let v = called(&s, "First floor");
        assert_eq!((v.key.as_str(), v.settings.scale), (key.as_str(), Some(50)));
        // Set again with both there, and the first one deleted.
        ok(
            &mut s,
            "view.set",
            &json!({"key": key, "name": "First floor", "settings": {"scale": 20}}),
        );
        ok(&mut s, "object.delete", &json!({"id": LOW}));
        assert_eq!(called(&s, "First floor").settings.scale, Some(20));
        assert_eq!(s.model().project.views.len(), 1);
    }
}

#[test]
fn b028_an_elevation_stays_with_its_side_when_the_front_moves_or_a_corner_is_added() {
    let mut s = common::empty();
    plot(&mut s, &SQUARE, None);
    ok(
        &mut s,
        "site.set_front",
        &json!({"edge": 0, "road_width": 9.0}),
    );
    let front = called(&s, "Front elevation A");
    ok(
        &mut s,
        "view.set",
        &json!({"key": front.key, "name": "Street side", "settings": {}}),
    );
    ok(
        &mut s,
        "site.set_front",
        &json!({"edge": 2, "road_width": 9.0}),
    );
    assert_eq!(called(&s, "Street side").looks, front.looks);
    // A corner on the last side becomes the first corner of the outline: every edge has a new number.
    let five = [
        [0.0, 20.0],
        [0.0, 0.0],
        [30.0, 0.0],
        [30.0, 40.0],
        [0.0, 40.0],
    ];
    plot(&mut s, &five, Some(json!([[3], [0], [1], [2], [3]])));
    assert_eq!(called(&s, "Street side").looks, front.looks);
    s.undo(&person()).unwrap();
    assert_eq!(called(&s, "Street side").looks, front.looks);
    // The same land drawn again keeps it; another plot has other sides.
    plot(&mut s, &SQUARE, None);
    assert_eq!(called(&s, "Street side").looks, front.looks);
    plot(
        &mut s,
        &[[100.0, 100.0], [180.0, 110.0], [120.0, 190.0]],
        None,
    );
    assert!(!names(&s).contains(&"Street side".to_string()));
    assert!(s.model().project.views.is_empty());
}

#[test]
fn b028_an_added_elevation_looks_from_its_line() {
    let mut s = session();
    let args = json!({"key": CUT, "name": "From the lane",
        "place": {"elevation": [[0.0, 0.0], [20.0, 0.0]]}, "settings": {}});
    ok(&mut s, "view.set", &args);
    let v = called(&s, "From the lane");
    assert_eq!(
        (v.kind, v.line),
        (ViewKind::Elevation, Some([[0.0, 0.0], [20.0, 0.0]]))
    );
    let kinds: Vec<u8> = views(s.model()).iter().map(|v| v.kind as u8).collect();
    assert!(kinds.is_sorted(), "{kinds:?}");
}

#[test]
fn b028_no_two_views_show_the_same_name() {
    let mut s = session();
    for (key, name) in [
        ("elevation.south", "Street"),
        ("elevation.north", "South elevation"),
    ] {
        ok(
            &mut s,
            "view.set",
            &json!({"key": key, "name": name, "settings": {}}),
        );
    }
    ok(
        &mut s,
        "view.set",
        &json!({"key": "plan.site", "name": "Level 2", "settings": {}}),
    );
    ok(
        &mut s,
        "object.set_parameter",
        &json!({"id": LOW, "name": "floors", "value": 3}),
    );
    ok(&mut s, "view.delete", &json!({"key": "elevation.south"}));
    let mut all = names(&s);
    let count = all.len();
    all.sort();
    all.dedup();
    assert_eq!(all.len(), count, "{all:?}");
}

#[test]
fn b028_v8_the_lock_of_the_plot_covers_its_front_and_the_properties_of_the_site() {
    let mut s = common::empty();
    plot(&mut s, &SQUARE, None);
    ok(
        &mut s,
        "layer.lock",
        &json!({"layer": "site", "locked": true}),
    );
    let road = json!({"lines": [{"element": "site", "property": "arc.site.road_width",
        "value": 12.0, "seen_at": 1000}]});
    // An agent for the property, a person for the front, which only a person marks.
    for (who, name, args) in [
        (agent(), "object.set_properties", road),
        (
            person(),
            "site.set_front",
            json!({"edge": 0, "road_width": null}),
        ),
    ] {
        assert_eq!(
            code(send(&mut s, &who, name, &args)),
            "core.model.layer_locked",
            "{name}"
        );
    }
    // The envelope follows the rules: there is nothing of it to lock.
    let r = send(
        &mut s,
        &person(),
        "layer.lock",
        &json!({"layer": "envelope", "locked": true}),
    );
    assert_eq!(code(r), "core.model.layer_follows");
}

#[test]
fn b028_v8_an_agent_takes_back_its_own_section_and_no_view_of_a_person() {
    let mut s = session();
    ok(&mut s, "view.set", &section("Mine"));
    assert_eq!(code(s.undo(&agent())), "core.model.view_needs_a_person");
    s.undo(&person()).unwrap();
    assert_eq!(code(s.redo(&agent())), "core.model.view_needs_a_person");
    let args = json!({"id": CUT2, "through": LOW, "way": "along"});
    send(&mut s, &agent(), "view.add_section", &args).unwrap();
    s.undo(&agent()).unwrap();
    s.redo(&agent()).unwrap();
    assert!(names(&s).contains(&"Section through Low".to_string()));
}

#[test]
fn b028_names_of_views_and_sets_are_held_by_reference() {
    let mut s = session();
    ok(&mut s, "view.set", &section("SecretView"));
    ok(
        &mut s,
        "layer.keep_set",
        &json!({"name": "SecretSet", "states": {"hidden": ["map"]}}),
    );
    let stored = serde_json::to_string(&s.save_state()).unwrap();
    for word in ["SecretView", "SecretSet"] {
        assert!(!stored.contains(word), "{word} stands in the saved state");
    }
}

#[test]
fn b028_a_section_through_a_turned_element_a_long_name_and_the_limits() {
    let mut s = common::empty();
    plot(&mut s, &SQUARE, None);
    let long = "0193d0000000700080000000000000b1";
    block(&mut s, long, [10.0, 20.0], std::f64::consts::FRAC_PI_2);
    ok(
        &mut s,
        "object.set_parameter",
        &json!({"id": long, "name": "name", "value": "x".repeat(5000)}),
    );
    let args = json!({"id": CUT, "through": long, "way": "along"});
    send(&mut s, &agent(), "view.add_section", &args).unwrap();
    let v = views(s.model()).into_iter().find(|v| v.key == CUT).unwrap();
    // Turned by a quarter its longer side runs north; the plot lengthens the line to -1 and 41.
    let expected = [10.0, -1.0, 10.0, 41.0];
    for (g, e) in v.line.unwrap().iter().flatten().zip(expected) {
        assert!((g - e).abs() < 1e-9, "{:?}", v.line);
    }
    assert!(v.name.chars().count() <= 200);
    ok(
        &mut s,
        "view.set",
        &json!({"key": CUT, "name": v.name, "place": {"section": v.line}, "settings": {"scale": 50}}),
    );
    for i in 1..200 {
        let args = json!({"id": format!("0193d00000007000800000000001{i:04}"), "through": long, "way": "across"});
        send(&mut s, &agent(), "view.add_section", &args).unwrap();
    }
    let args = json!({"id": CUT2, "through": long, "way": "across"});
    assert_eq!(
        code(send(&mut s, &agent(), "view.add_section", &args)),
        "core.model.view_too_many"
    );
}

#[test]
fn b028_a_view_with_nothing_kept_leaves_the_project_as_it_was() {
    let mut s = session();
    let before = s.state_hash();
    ok(
        &mut s,
        "view.set",
        &json!({"key": "elevation.north", "settings": {"grid": false}}),
    );
    ok(
        &mut s,
        "view.set",
        &json!({"key": "elevation.north", "settings": {}}),
    );
    assert_eq!(s.state_hash(), before);
}

// The second review of T2 ------------------------------------------------------------------

/// Every plan has a key and a name of its own, and its key finds it.
fn each_found(s: &Session) {
    let all = views(s.model());
    let mut keys: Vec<_> = all.iter().map(|v| v.key.clone()).collect();
    keys.sort();
    keys.dedup();
    assert_eq!(keys.len(), all.len(), "{:?}", names(s));
    for v in &all {
        let found = core_model::views::find(s.model(), &v.key).unwrap();
        assert_eq!(found.name, v.name);
    }
}

#[test]
fn b028_two_plans_that_part_never_share_a_name_or_settings() {
    let (second, third) = (
        "0193d00000007000800000000000b2ff",
        "0193d00000007000800000000000c3ff",
    );
    let taller = |s: &mut Session, id: &str| {
        ok(
            s,
            "object.set_parameter",
            &json!({"id": id, "name": "floor_height", "value": 4.0}),
        );
    };
    for gone in [false, true] {
        let mut s = session();
        block(&mut s, second, [40.0, 20.0], 0.0);
        block(&mut s, third, [70.0, 20.0], 0.0);
        let key = called(&s, "Level 1").key;
        ok(
            &mut s,
            "view.set",
            &json!({"key": key, "name": "First floor", "settings": {"scale": 50}}),
        );
        if gone {
            // The element whose level gave the plan its key.
            let owner = [LOW, second, third].into_iter().find(|id| {
                let mut t = s.clone();
                ok(&mut t, "object.delete", &json!({"id": id}));
                !t.model().objects.keys().any(|l| key.ends_with(l.as_str()))
            });
            ok(&mut s, "object.delete", &json!({"id": owner.unwrap()}));
        }
        let left: Vec<_> = [LOW, second, third]
            .into_iter()
            .filter(|id| s.model().objects.keys().any(|o| o.as_str() == *id))
            .collect();
        taller(&mut s, left[1]);
        each_found(&s);
        let first = called(&s, "First floor");
        assert_eq!(first.settings.scale, Some(50));
        // The one that parted is named by itself, by any of its levels.
        let other = views(s.model())
            .into_iter()
            .find(|v| v.kind == ViewKind::Plan && !v.levels.is_empty() && v.up == Some(4.0))
            .unwrap();
        let (one, two) = if first.up == Some(4.0) {
            let three = views(s.model())
                .into_iter()
                .find(|v| v.up == Some(3.0))
                .unwrap();
            (first, three)
        } else {
            (first, other)
        };
        let level = two.levels[0].as_str().to_string();
        ok(
            &mut s,
            "view.set",
            &json!({"key": format!("plan.{level}"), "name": "The other", "settings": {"scale": 20}}),
        );
        assert_eq!(called(&s, "First floor").up, one.up);
        assert_eq!(called(&s, "First floor").settings.scale, Some(50));
        assert_eq!(called(&s, "The other").settings.scale, Some(20));
        each_found(&s);
    }
}

#[test]
fn b028_a_name_with_spaces_at_its_ends_is_held_by_reference_and_opens_again() {
    let mut s = session();
    ok(&mut s, "view.set", &section(" SecretView "));
    ok(
        &mut s,
        "layer.keep_set",
        &json!({"name": "SecretSet ", "states": {"hidden": ["map"]}}),
    );
    let stored = serde_json::to_string(&s.history()).unwrap();
    for word in ["SecretView", "SecretSet"] {
        assert!(!stored.contains(word), "{word} stands in the history");
    }
    assert_eq!(called(&s, "SecretView").settings.scale, Some(50));
}

#[test]
fn b028_a_view_whose_name_got_a_number_is_changed_under_its_own_name() {
    let mut s = common::empty();
    let args = |scale: u32| {
        json!({"key": CUT, "name": "Side elevation B",
            "place": {"elevation": [[0.0, -10.0], [30.0, -10.0]]}, "settings": {"scale": scale}})
    };
    ok(&mut s, "view.set", &args(100));
    plot(&mut s, &SQUARE, None);
    ok(&mut s, "site.set_front", &json!({"edge": 0}));
    assert_eq!(called(&s, "Side elevation B (2)").key, CUT);
    ok(&mut s, "view.set", &args(50));
    let v = called(&s, "Side elevation B (2)");
    assert_eq!(
        (v.own_name.as_deref(), v.settings.scale),
        (Some("Side elevation B"), Some(50))
    );
}

#[test]
fn b028_an_elevation_goes_with_the_longest_part_of_its_side() {
    let mut s = common::empty();
    plot(&mut s, &SQUARE, None);
    ok(&mut s, "site.set_front", &json!({"edge": 0}));
    ok(
        &mut s,
        "view.set",
        &json!({"key": "elevation.0", "name": "Street side", "settings": {}}),
    );
    // The street side gets a cut corner of 2.8 m first, and 28 m after it.
    let cut = [
        [0.0, 0.0],
        [2.0, -2.0],
        [30.0, 0.0],
        [30.0, 40.0],
        [0.0, 40.0],
    ];
    plot(&mut s, &cut, Some(json!([[0], [0], [1], [2], [3]])));
    assert_eq!(called(&s, "Street side").key, "elevation.1");
}

#[test]
fn b028_two_elevations_whose_sides_meet_both_stay_where_there_is_room() {
    let mut s = common::empty();
    let bent = [
        [0.0, 0.0],
        [2.0, -0.03],
        [30.0, 0.0],
        [30.0, 40.0],
        [0.0, 40.0],
    ];
    plot(&mut s, &bent, None);
    for (edge, name) in [(0, "Street side"), (4, "Lane side")] {
        ok(
            &mut s,
            "view.set",
            &json!({"key": format!("elevation.{edge}"), "name": name, "settings": {}}),
        );
    }
    // The corner (0, 0) goes: the lane now runs to (2, -0.03), the street from there.
    let four = [[2.0, -0.03], [30.0, 0.0], [30.0, 40.0], [0.0, 40.0]];
    plot(&mut s, &four, Some(json!([[1], [2], [3], [4, 0]])));
    assert_eq!(called(&s, "Street side").key, "elevation.0");
    assert_eq!(called(&s, "Lane side").key, "elevation.3");
}

#[test]
fn b028_at_most_100_sets_and_a_section_through_what_has_no_name() {
    let mut s = session();
    let set = |i: usize| json!({"name": format!("Set {i}"), "states": {"hidden": ["map"]}});
    for i in 0..100 {
        ok(&mut s, "layer.keep_set", &set(i));
    }
    // One that is there may still be changed.
    ok(
        &mut s,
        "layer.keep_set",
        &json!({"name": "Set 5", "states": {"hidden": ["grid"]}}),
    );
    let more = send(&mut s, &person(), "layer.keep_set", &set(100));
    assert_eq!(code(more), "core.model.view_too_many");
    ok(
        &mut s,
        "object.set_parameter",
        &json!({"id": LOW, "name": "name", "value": ""}),
    );
    ok(
        &mut s,
        "view.add_section",
        &json!({"id": CUT, "through": LOW, "way": "along"}),
    );
    assert!(
        names(&s).contains(&"Section".to_string()),
        "{:?}",
        names(&s)
    );
}

#[test]
fn b028_v8_layers_shown_and_hidden_again_leave_nothing_behind() {
    let mut s = session();
    let before = s.state_hash();
    let key = views(s.model())[0].key.clone();
    let args =
        json!({"key": key, "settings": {"layers": {"hidden": [], "faded": [], "solo": null}}});
    ok(&mut s, "view.set", &args);
    assert_eq!(s.state_hash(), before);
}
