//! B0.14 checks V12, V13 and V14 of `core.graph`.
#![allow(clippy::disallowed_methods)]

// The model's random command generator, which draws every registry command (V13).
#[path = "../../core-model/tests/common/mod.rs"]
mod common;

use std::collections::BTreeSet;
use std::path::PathBuf;

use core_graph::{Graph, Link, Node, graph_fingerprint, refuse_derived};
use core_model::grid::Axis;
use core_model::planning::{LayoutIn, layout_check};
use core_model::programme::PairRule;
use core_model::{
    Author, BranchId, Bundle, Context, ObjectId, PersonId, ProjectId, RawCommand, Session,
};
use serde_json::{Value, json};

const BLOCK: &str = "0193c000000070008000000000000001";
const GROUND: &str = "0193c000000070008000000000000002";
const FIRST: &str = "0193c000000070008000000000000003";
const ZONE: &str = "0193c000000070008000000000000004";
const GRID: &str = "0193c000000070008000000000000005";

fn id(n: u32) -> String {
    format!("0193c0000000700080000001{n:08x}")
}

fn obj(s: &str) -> Node {
    Node::Object(ObjectId::parse(s).unwrap())
}

fn branch() -> BranchId {
    BranchId::parse("0193d000000070008000000000000002").unwrap()
}

fn apply(s: &mut Session, c: Value) {
    let raw: RawCommand = serde_json::from_value(c.clone()).unwrap();
    let who = Author::person(PersonId::parse("0193c0000000700080000000000003ea").unwrap());
    let t = s.sequence() as i64 + 1;
    if let Err(e) = s.apply(raw, &Context::new(who, t)) {
        panic!("refused: {e}\n{c}");
    }
}

fn rect(x0: f64, y0: f64, w: f64, d: f64) -> Value {
    json!([
        [x0, y0, 0.0],
        [x0 + w, y0, 0.0],
        [x0 + w, y0 + d, 0.0],
        [x0, y0 + d, 0.0]
    ])
}

fn place(s: &mut Session, n: u32, level: &str, kind: &str, o: Value) {
    apply(
        s,
        json!({"name": "space.place", "version": 1, "args": {"id": id(n), "level": level,
            "type": kind, "name": kind, "outline": o}}),
    );
}

/// The two-level house of V12, every link worked by hand beside its assertion.
fn house() -> Session {
    house_on(branch(), 0.0)
}

/// The house on `option`, its foyer moved `dy` metres north.
fn house_on(option: BranchId, dy: f64) -> Session {
    let project = ProjectId::parse("0193d000000070008000000000000001").unwrap();
    let mut s = Session::new(project, option, Bundle::standard());
    apply(
        &mut s,
        json!({"name": "zone.add", "version": 1, "args": {"id": ZONE, "parent": "site",
            "name": "Garden", "use": "landscape"}}),
    );
    apply(
        &mut s,
        json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [6.0, 5.0], "width": 12.0,
            "depth": 10.0, "rotation": 0.0}}, "floors": 2, "floor_height": 3.0, "base_level": 0.0}}),
    );
    for (lid, z) in [(GROUND, 0.0), (FIRST, 3.0)] {
        apply(
            &mut s,
            json!({"name": "level.add", "version": 1, "args": {"id": lid, "parent": BLOCK,
                "name": "L", "elevation": z}}),
        );
    }
    // Ground: foyer (0..2.1, 0..2.7), passage (2.1..3.3, 0..9), bedroom (3.3..6.6, 0..3.9).
    place(&mut s, 1, GROUND, "foyer", rect(0.0, dy, 2.1, 2.7));
    place(&mut s, 2, GROUND, "passage", rect(2.1, 0.0, 1.2, 9.0));
    place(&mut s, 3, GROUND, "bedroom", rect(3.3, 0.0, 3.3, 3.9));
    // First: staircase hall (0..3.3, 0..5.4), bedroom (3.3..6.6, 0..3.9).
    place(&mut s, 6, FIRST, "staircase_hall", rect(0.0, 0.0, 3.3, 5.4));
    place(&mut s, 7, FIRST, "bedroom", rect(3.3, 0.0, 3.3, 3.9));
    apply(
        &mut s,
        json!({"name": "programme.set", "version": 1, "args": {"programme": {"circulation": 0.3,
            "rows": [
                {"name": "Bed", "type": "bedroom", "count": 2, "size": {"area": 12.0}, "unit": "flat"},
                {"name": "Hall", "type": "foyer", "count": 1, "size": {"area": 6.0}}]}}}),
    );
    apply(
        &mut s,
        json!({"name": "adjacency.set", "version": 1, "args": {"a": "bedroom", "b": "foyer",
            "relation": "near"}}),
    );
    apply(
        &mut s,
        json!({"name": "grid.set", "version": 1, "args": {"id": GRID, "block": BLOCK,
            "origin": [0.0, 0.0], "across": [3.3, 3.3], "along": [3.9]}}),
    );
    apply(
        &mut s,
        json!({"name": "space.link", "version": 1, "args": {"id": id(3),
            "fulfils": {"row": 0, "type": "bedroom"},
            "aligned_to": [{"grid": GRID, "axis": "across", "index": 1},
                           {"grid": GRID, "axis": "along", "index": 0}]}}),
    );
    s
}

fn set(v: Vec<Node>) -> BTreeSet<Node> {
    v.into_iter().collect()
}

fn q(g: &Graph, s: &Session, k: Link, from: &Node) -> BTreeSet<Node> {
    set(g.query(s, k, from).unwrap())
}

// V12 -----------------------------------------------------------------------------------

#[test]
fn v12_each_of_the_ten_links_is_answered_with_the_ids_worked_by_hand() {
    let s = house();
    let g = Graph::new();
    // Contains: the site holds the zone and the block; the block its two levels and its
    // grid; the ground level its three rooms.
    assert_eq!(
        q(&g, &s, Link::Contains, &Node::Site),
        set(vec![obj(ZONE), obj(BLOCK)])
    );
    assert_eq!(
        q(&g, &s, Link::Contains, &obj(BLOCK)),
        set(vec![obj(GROUND), obj(FIRST), obj(GRID)])
    );
    assert_eq!(
        q(&g, &s, Link::Contains, &obj(GROUND)),
        set(vec![obj(&id(1)), obj(&id(2)), obj(&id(3))])
    );
    // OnLevel: the first floor's bedroom is on the first level.
    assert_eq!(
        q(&g, &s, Link::OnLevel, &obj(&id(7))),
        set(vec![obj(FIRST)])
    );
    // Fulfils: the ground bedroom fulfils row 0, as space.link wrote; the passage nothing.
    assert_eq!(
        q(&g, &s, Link::Fulfils, &obj(&id(3))),
        set(vec![Node::Row(0)])
    );
    assert!(q(&g, &s, Link::Fulfils, &obj(&id(2))).is_empty());
    // InDepartment: row 0 is in the unit "flat"; row 1 has none.
    assert_eq!(
        q(&g, &s, Link::InDepartment, &Node::Row(0)),
        set(vec![Node::Department("flat".into())])
    );
    assert!(q(&g, &s, Link::InDepartment, &Node::Row(1)).is_empty());
    // Requires: the project's rule bedroom-foyer pairs row 0 with row 1, both ways.
    assert_eq!(
        q(&g, &s, Link::Requires, &Node::Row(0)),
        set(vec![Node::Row(1)])
    );
    assert_eq!(
        q(&g, &s, Link::Requires, &Node::Row(1)),
        set(vec![Node::Row(0)])
    );
    // AlignedTo: the second line across and the first line along.
    let grid = ObjectId::parse(GRID).unwrap();
    assert_eq!(
        q(&g, &s, Link::AlignedTo, &obj(&id(3))),
        set(vec![
            Node::GridLine {
                grid: grid.clone(),
                axis: Axis::Across,
                index: 1
            },
            Node::GridLine {
                grid,
                axis: Axis::Along,
                index: 0
            },
        ])
    );
    // ProposedBy: every change set of this branch was proposed on it.
    assert_eq!(
        q(&g, &s, Link::ProposedBy, &Node::Entry(1)),
        set(vec![Node::Branch(branch())])
    );
    assert!(g.query(&s, Link::ProposedBy, &Node::Entry(999)).is_err());
    // AdjacentTo: foyer-passage share x = 2.1 over 2.7 m; passage-bedroom x = 3.3 over
    // 3.9 m; both at least the door's 0.9 m. Foyer and bedroom share nothing.
    assert_eq!(
        q(&g, &s, Link::AdjacentTo, &obj(&id(2))),
        set(vec![obj(&id(1)), obj(&id(3))])
    );
    assert_eq!(
        q(&g, &s, Link::AdjacentTo, &obj(&id(1))),
        set(vec![obj(&id(2))])
    );
    // ConnectsVia: the foyer (an entrance) and the passage (circulation) may be passed
    // through. The bedroom is private: D-102 lets a private room pass only to a room an
    // `adjacent` relationship pairs it with, and the library pairs bedroom with passage
    // (catalogue `spaces/adjacency.json`), so the bedroom connects to the passage alone.
    assert_eq!(
        q(&g, &s, Link::ConnectsVia, &obj(&id(2))),
        set(vec![obj(&id(1)), obj(&id(3))])
    );
    assert_eq!(
        q(&g, &s, Link::ConnectsVia, &obj(&id(1))),
        set(vec![obj(&id(2))])
    );
    assert_eq!(
        q(&g, &s, Link::ConnectsVia, &obj(&id(3))),
        set(vec![obj(&id(2))])
    );
    // Reaches: the ground bedroom from the foyer through the passage; upstairs, the
    // bedroom from the staircase hall, the upper level's entrance.
    assert_eq!(
        q(&g, &s, Link::Reaches, &obj(&id(3))),
        set(vec![obj(&id(1))])
    );
    assert_eq!(
        q(&g, &s, Link::Reaches, &obj(&id(7))),
        set(vec![obj(&id(6))])
    );
}

#[test]
fn a_link_to_an_object_that_is_gone_is_refused_and_a_level_without_entrance_says_so() {
    let mut s = house();
    let g = Graph::new();
    // The programme's rows removed: the stored Fulfils link names a row that is no more.
    apply(
        &mut s,
        json!({"name": "programme.set", "version": 1, "args": {"programme": {"circulation": 0.3,
            "rows": []}}}),
    );
    let e = g.query(&s, Link::Fulfils, &obj(&id(3))).unwrap_err();
    assert_eq!(e.module_code, Some("core.graph.unknown_object"), "{e}");
    let e = g.query(&s, Link::Contains, &obj(&id(99))).unwrap_err();
    assert_eq!(e.module_code, Some("core.graph.unknown_object"), "{e}");
    // The foyer deleted: the ground level has no entrance.
    apply(
        &mut s,
        json!({"name": "object.delete", "version": 1, "args": {"id": id(1)}}),
    );
    let e = g.query(&s, Link::Reaches, &obj(&id(3))).unwrap_err();
    assert_eq!(e.module_code, Some("core.graph.no_entrance"), "{e}");
}

#[test]
fn a_change_makes_the_computed_links_it_touches_stale() {
    let mut s = house();
    let g = Graph::new();
    assert_eq!(
        q(&g, &s, Link::AdjacentTo, &obj(&id(1))),
        set(vec![obj(&id(2))])
    );
    let before = graph_fingerprint(&s);
    // The foyer moved 5 m away: it shares no wall with the passage any more.
    apply(
        &mut s,
        json!({"name": "space.reshape", "version": 1, "args": {"id": id(1),
            "outline": rect(0.0, 20.0, 2.1, 2.7)}}),
    );
    // No `invalidate`: the versions alone show the level changed.
    assert!(q(&g, &s, Link::AdjacentTo, &obj(&id(1))).is_empty());
    assert_ne!(graph_fingerprint(&s), before);
    // `invalidate` then frees it; the answer is the same.
    g.invalidate(&s.history().last().unwrap().change);
    assert!(q(&g, &s, Link::AdjacentTo, &obj(&id(1))).is_empty());
}

#[test]
fn a_level_moved_below_the_others_loses_its_staircase_entrance() {
    let mut s = house();
    let g = Graph::new();
    assert_eq!(
        q(&g, &s, Link::Reaches, &obj(&id(7))),
        set(vec![obj(&id(6))])
    );
    // The first floor's level put 6 m below the ground level: it is now the lowest, where a
    // staircase is no entrance (D-102), and it has no foyer.
    apply(
        &mut s,
        json!({"name": "object.set_parameter", "version": 1, "args": {"id": FIRST,
            "name": "elevation", "value": -6.0}}),
    );
    let e = g.query(&s, Link::Reaches, &obj(&id(7))).unwrap_err();
    assert_eq!(e.module_code, Some("core.graph.no_entrance"), "{e}");
}

#[test]
fn one_graph_asked_of_two_options_keeps_their_answers_apart() {
    // Two options with the same commands in the same order, so every version is the same;
    // only the foyer's place differs: 0 m in the first, 20 m north in the second.
    let other = BranchId::parse("0193d000000070008000000000000003").unwrap();
    let (a, b) = (house(), house_on(other, 20.0));
    let g = Graph::new();
    assert_eq!(
        q(&g, &a, Link::AdjacentTo, &obj(&id(1))),
        set(vec![obj(&id(2))])
    );
    assert!(q(&g, &b, Link::AdjacentTo, &obj(&id(1))).is_empty());
}

// V13 -----------------------------------------------------------------------------------

const COMPUTED: [&str; 6] = [
    "AdjacentTo",
    "ConnectsVia",
    "Reaches",
    "adjacent_to",
    "connects_via",
    "reaches",
];

fn keys(v: &Value, out: &mut BTreeSet<String>) {
    match v {
        Value::Object(o) => {
            for (k, x) in o {
                out.insert(k.clone());
                keys(x, out);
            }
        }
        Value::Array(a) => a.iter().for_each(|x| keys(x, out)),
        _ => {}
    }
}

#[test]
fn v13_no_command_writes_a_computed_link_and_one_naming_it_is_refused() {
    // Every command of the house and its history: no change set holds a computed link.
    let s = house();
    let names: BTreeSet<String> = s
        .history()
        .iter()
        .filter_map(|e| e.command.as_ref().map(|c| c.name.clone()))
        .collect();
    // By hand: zone.add, block.add, level.add, space.place, programme.set, adjacency.set,
    // grid.set and space.link.
    assert_eq!(names.len(), 8, "{names:?}");
    for e in s.history() {
        let mut k = BTreeSet::new();
        keys(&e.change, &mut k);
        for c in COMPUTED {
            assert!(!k.contains(c), "entry {} holds {c}", e.sequence);
        }
        if let Some(c) = &e.command {
            refuse_derived(c).unwrap();
        }
    }
    // Every command of the registry, by its change sets: random valid commands from the
    // model's generator until each of the registry's commands has been applied; no change
    // set holds a computed link and none is refused.
    let seed = common::seed("v13", 1413);
    let mut rng = geom2d::testkit::Rng::new(seed);
    let mut n = 0u64;
    let mut drawn = BTreeSet::new();
    for case in 0..200 {
        let mut s = common::empty();
        for k in 0..60 {
            let c = common::random_command(&mut rng, &s, &mut n);
            let raw = common::raw(&c);
            refuse_derived(&raw).unwrap_or_else(|e| panic!("case {case}: {e}\n{c}"));
            let applied = s
                .apply(raw, &Context::new(common::author_of(&c), k))
                .unwrap_or_else(|e| panic!("case {case}: {e}\n{c}"));
            let mut ks = BTreeSet::new();
            keys(&applied.entry.change, &mut ks);
            for name in COMPUTED {
                assert!(!ks.contains(name), "case {case}: {c} wrote {name}");
            }
            drawn.insert(c["name"].as_str().unwrap_or_default().to_string());
        }
        if drawn.len() == core_model::COMMANDS.len() {
            break;
        }
    }
    let all: BTreeSet<String> = core_model::COMMANDS
        .iter()
        .map(|c| (*c).to_string())
        .collect();
    assert_eq!(drawn, all, "every registry command applied at least once");
    // Every command of the registry, by its recorded schema: none has a key or a choice
    // naming a computed link.
    let schemas = core_model::schema::commands();
    assert_eq!(schemas.len(), core_model::COMMANDS.len());
    for c in &schemas {
        let mut k = BTreeSet::new();
        keys(&c.schema, &mut k);
        let text = c.schema.to_string().to_lowercase();
        for name in COMPUTED {
            assert!(!k.contains(name), "{} has the key {name}", c.name);
            assert!(
                !text.contains(&format!("\"{}\"", name.to_lowercase())),
                "{} names {name}",
                c.name
            );
        }
    }
    // A hand-made command naming each computed link is refused.
    for (name, args) in [
        (
            "link.set",
            json!({"kind": "AdjacentTo", "from": id(1), "to": id(2)}),
        ),
        (
            "link.set",
            json!({"kind": "ConnectsVia", "from": id(1), "to": id(2)}),
        ),
        (
            "link.set",
            json!({"kind": "Reaches", "from": id(3), "to": id(1)}),
        ),
        ("graph.reaches.set", json!({"from": id(3)})),
    ] {
        let raw: RawCommand =
            serde_json::from_value(json!({"name": name, "version": 1, "args": args})).unwrap();
        let e = refuse_derived(&raw).unwrap_err();
        assert_eq!(
            e.module_code,
            Some("core.graph.derived_write"),
            "{name}: {e}"
        );
        assert_eq!(e.message, "A computed link cannot be written by a command");
    }
    // Free text named after a link is not a link: a room's name, a row's department, a
    // property's label and its choices. None is refused.
    for c in [
        json!({"name": "space.place", "version": 1, "args": {"id": id(9), "level": GROUND,
            "type": "bedroom", "name": "Reaches", "outline": rect(0.0, 0.0, 3.0, 3.0)}}),
        json!({"name": "programme.set", "version": 1, "args": {"programme": {"circulation": 0.3,
            "rows": [{"name": "Bed", "type": "bedroom", "count": 1, "size": {"area": 12.0},
            "unit": "Reaches"}]}}}),
        json!({"name": "property.define", "version": 1, "args": {"id": "own.route",
            "label": "Connects via", "type": "choice", "kinds": ["space"],
            "values": ["Adjacent to", "Reaches"]}}),
    ] {
        let raw: RawCommand = serde_json::from_value(c.clone()).unwrap();
        refuse_derived(&raw).unwrap_or_else(|e| panic!("{c}: {e}"));
    }
}

// V14 -----------------------------------------------------------------------------------

fn recorded() -> Vec<(String, LayoutIn, Vec<PairRule>)> {
    let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../tests/planning/layouts");
    let mut out = Vec::new();
    for f in std::fs::read_dir(&dir).unwrap() {
        let path = f.unwrap().path();
        let v: Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        out.push((
            path.file_name().unwrap().to_string_lossy().into_owned(),
            serde_json::from_value(v["layout"].clone()).unwrap(),
            serde_json::from_value(v["rules"].clone()).unwrap(),
        ));
    }
    out.sort_by(|a, b| a.0.cmp(&b.0));
    out
}

#[test]
fn v14_reaches_agrees_with_the_circulation_check_on_every_planning_test_layout() {
    let c = Bundle::standard();
    let layouts = recorded();
    // The planning tests hold 146 layouts (`just record-layouts` writes them; a planning
    // test whose layout is not recorded fails): 143 of the model's planning tests and, since
    // T9, the 3 single-room layouts of the interface's (`core-api/tests/planning.rs`).
    assert_eq!(
        layouts.len(),
        146,
        "the recorded layouts changed: run `just record-layouts`"
    );
    let (mut spaces, mut refused) = (0, 0);
    for (name, layout, rules) in &layouts {
        // A layout the planning checks refuse is refused by the graph with the same code.
        let findings = match layout_check(c.catalogue(), layout, rules) {
            Ok(f) => f,
            Err(e) => {
                let g = core_graph::reaches_in(c.catalogue(), layout, rules).unwrap_err();
                assert_eq!(g.module_code, e.module_code, "{name}");
                refused += 1;
                continue;
            }
        };
        let unreachable: BTreeSet<String> = findings
            .iter()
            .filter(|f| f.code == "core.planning.unreachable")
            .flat_map(|f| f.spaces.clone())
            .collect();
        let no_entrance = findings
            .iter()
            .any(|f| f.check == "circulation" && f.code == "core.planning.check_failed");
        match core_graph::reaches_in(c.catalogue(), layout, rules) {
            Ok(reach) => {
                assert!(!no_entrance, "{name}");
                for sp in &layout.spaces {
                    spaces += 1;
                    let reached = reach.get(&sp.id).is_some_and(|e| !e.is_empty());
                    assert_eq!(
                        reached,
                        !unreachable.contains(&sp.id),
                        "{name}: space {} ({})",
                        sp.id,
                        sp.space_type
                    );
                }
            }
            Err(e) => {
                assert!(no_entrance, "{name}: {e}");
                assert_eq!(e.module_code, Some("core.graph.no_entrance"));
            }
        }
    }
    assert!(spaces > 0);
    println!(
        "V14: {} layouts, {spaces} spaces compared, {refused} refused by both",
        layouts.len()
    );
}

/// The model's audit looks for stored computed links by the same names (B0.9, R27).
#[test]
fn the_models_list_of_computed_links_is_this_ones() {
    let mut own: Vec<String> = Link::ALL
        .iter()
        .filter(|k| k.is_computed())
        .map(|k| k.name().replace('_', "").to_lowercase())
        .collect();
    own.sort();
    let mut models = core_model::links::COMPUTED.to_vec();
    models.sort_unstable();
    assert_eq!(own, models);
}
