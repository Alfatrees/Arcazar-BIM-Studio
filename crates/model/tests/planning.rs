//! B0.12 module C, `core.planning`: the programme's totals, the adjacency score, column
//! conflicts, grid proposals, snapping and the five layout checks (checks V1, V2, V5 to V8,
//! V14 and V15). Every expected number is worked by hand beside its test and in the B0.12 log.
#![allow(clippy::disallowed_methods)]

mod common;

use common::{apply, empty};
use model::grid::Axis;
use model::planning::{self, Finding, GridIn, LayoutIn, Severity, SpaceIn, from_template, propose};
use model::programme::relations;
use model::templates::GridRange;
use model::{Id, Session};
use serde_json::json;

const TOL: f64 = 1e-9;

fn rect(x0: f64, y0: f64, w: f64, d: f64) -> Vec<[f64; 3]> {
    vec![
        [x0, y0, 0.0],
        [x0 + w, y0, 0.0],
        [x0 + w, y0 + d, 0.0],
        [x0, y0 + d, 0.0],
    ]
}

fn space(id: &str, name: &str, kind: &str, outline: Vec<[f64; 3]>) -> SpaceIn {
    SpaceIn {
        id: id.to_string(),
        name: name.to_string(),
        space_type: kind.to_string(),
        outline,
    }
}

fn level(spaces: Vec<SpaceIn>) -> LayoutIn {
    LayoutIn {
        spaces,
        below: vec![],
        above: vec![],
        footprint: None,
        upper: false,
    }
}

// V1 -----------------------------------------------------------------------------------

#[test]
fn v1_the_three_bedroom_house_totals_equal_the_hand_sum() {
    // Worked by hand in the B0.12 log: carpet 86.67 + 82.53 = 169.20 m²; balcony 4.50 m²
    // outdoor; circulation 10% = 16.92 m²; gross 186.12 m²; 18 spaces.
    let out = from_template("house-3bed", 1).unwrap();
    let t = &out.totals;
    assert_eq!(t.spaces, 18);
    assert!((t.carpet - 169.20).abs() < 1e-6, "carpet {}", t.carpet);
    assert!((t.outdoor - 4.50).abs() < 1e-6, "outdoor {}", t.outdoor);
    assert!((t.circulation - 16.92).abs() < 1e-6);
    assert!((t.gross - 186.12).abs() < 1e-6);
    // Two copies: every count and area doubles.
    let two = from_template("house-3bed", 2).unwrap();
    assert_eq!(two.totals.spaces, 36);
    assert!((two.totals.carpet - 338.40).abs() < 1e-6);
    assert_eq!(out.programme.template.as_deref(), Some("house-3bed"));
}

#[test]
fn v1_an_unknown_template_or_no_copies_is_a_planning_error() {
    let e = from_template("castle", 1).unwrap_err();
    assert_eq!(e.module_code, Some("core.planning.invalid_input"));
    let e = from_template("house-3bed", 0).unwrap_err();
    assert_eq!(e.module_code, Some("core.planning.invalid_input"));
}

// V2 -----------------------------------------------------------------------------------

fn kitchen_and_dining(shared: f64) -> LayoutIn {
    // The kitchen is 2.7 m by 3.6 m at the origin; the dining room stands against its right
    // side from y = 0, `shared` m of it touching, so they share `shared` m.
    level(vec![
        space("k", "Kitchen", "kitchen", rect(0.0, 0.0, 2.7, 3.6)),
        space("d", "Dining", "dining", rect(2.7, 3.6 - shared, 3.0, 3.6)),
    ])
}

fn pair_met(score: &planning::Score, a: &str, b: &str) -> Option<bool> {
    let is = |p: &&planning::PairResult| (p.a == a && p.b == b) || (p.a == b && p.b == a);
    if score.met.iter().any(|p| is(&p)) {
        Some(true)
    } else if score.not_met.iter().any(|p| is(&p)) {
        Some(false)
    } else {
        None
    }
}

#[test]
fn v2_kitchen_and_dining_sharing_1_2_m_is_met_and_0_6_m_is_not() {
    let rel = relations(&model::Model::default());
    let s = planning::adjacency_score(&kitchen_and_dining(1.2), &rel).unwrap();
    assert_eq!(pair_met(&s, "kitchen", "dining"), Some(true));
    let s = planning::adjacency_score(&kitchen_and_dining(0.6), &rel).unwrap();
    assert_eq!(pair_met(&s, "kitchen", "dining"), Some(false));
}

#[test]
fn v2_the_matrix_starts_from_the_library_and_can_be_changed() {
    let mut s = empty();
    // The library pairs kitchen and dining as adjacent; the project makes them apart.
    apply(
        &mut s,
        &json!({"name": "adjacency.set", "version": 1, "args": {"a": "kitchen", "b": "dining",
            "relation": "apart"}}),
        1,
    );
    let rel = relations(s.model());
    let sc = planning::adjacency_score(&kitchen_and_dining(1.2), &rel).unwrap();
    // Touching, so "apart" is not met.
    assert_eq!(pair_met(&sc, "kitchen", "dining"), Some(false));
}

// V5 -----------------------------------------------------------------------------------

/// Grid 4.2 m across by 3.6 m along, three bays each way, from the origin: lines across at
/// x = 0, 4.2, 8.4, 12.6 (1 to 4), along at y = 0, 3.6, 7.2, 10.8 (A to D).
fn v5_grid() -> GridIn {
    GridIn::new([0.0, 0.0], vec![4.2, 4.2, 4.2], vec![3.6, 3.6, 3.6])
}

const WALL: f64 = 0.23;
const COLUMN: [f64; 2] = [0.23, 0.45];

fn bedroom_at(x0: f64, y0: f64) -> LayoutIn {
    level(vec![space(
        "b2",
        "Bedroom 2",
        "bedroom",
        rect(x0, y0, 4.2, 3.6),
    )])
}

#[test]
fn v5_a_bedroom_between_lines_has_no_conflict() {
    // x 4.2 to 8.4, y 3.6 to 7.2: the four crossings are its corners, 0 m inside. 0.
    let c = planning::conflicts(&bedroom_at(4.2, 3.6), &v5_grid(), WALL, COLUMN).unwrap();
    assert!(c.is_empty(), "{c:?}");
}

#[test]
fn v5_moved_one_way_the_columns_stay_in_its_own_walls() {
    // x 5.4 to 9.6, y 3.6 to 7.2: the crossings (8.4, 3.6) and (8.4, 7.2) lie on its bottom
    // and top edges, 0 m inside, so within half the wall plus half the column. 0.
    let c = planning::conflicts(&bedroom_at(5.4, 3.6), &v5_grid(), WALL, COLUMN).unwrap();
    assert!(c.is_empty(), "{c:?}");
}

#[test]
fn v5_moved_both_ways_one_column_stands_inside() {
    // x 5.4 to 9.6, y 4.8 to 8.4. Crossings inside: only (8.4, 7.2), line 3 and line C.
    // Its distances to the edges: 8.4 − 5.4 = 3.0, 9.6 − 8.4 = 1.2, 7.2 − 4.8 = 2.4,
    // 8.4 − 7.2 = 1.2. Nearest 1.2 m > 0.115 + 0.115 = 0.23 m. One conflict, required
    // (a bedroom keeps columns out: `column_free` required).
    let c = planning::conflicts(&bedroom_at(5.4, 4.8), &v5_grid(), WALL, COLUMN).unwrap();
    assert_eq!(c.len(), 1, "{c:?}");
    let k = &c[0];
    assert_eq!(k.grid, "C-3");
    assert_eq!(k.space, "b2");
    assert_eq!(k.severity, Severity::Required);
    assert!((k.point[0] - 8.4).abs() < TOL && (k.point[1] - 7.2).abs() < TOL);
    assert!((k.distance - 1.2).abs() < 1e-9, "{}", k.distance);
    assert_eq!(
        k.message,
        "Column at grid C-3 stands inside Bedroom 2, 1.2 m from its edge"
    );
}

#[test]
fn v5_a_crossing_inside_the_wall_zone_is_not_counted() {
    // Moved 0.2 m both ways: x 4.4 to 8.6, y 3.8 to 7.4. The crossing (8.4, 7.2) is
    // 8.6 − 8.4 = 0.2 m and 7.4 − 7.2 = 0.2 m from the edges: 0.2 ≤ 0.23, hidden in the wall.
    let c = planning::conflicts(&bedroom_at(4.4, 3.8), &v5_grid(), WALL, COLUMN).unwrap();
    assert!(c.is_empty(), "{c:?}");
}

#[test]
fn v5_a_parking_area_counts_none_and_a_living_room_is_preferred() {
    // A parking area over nine crossings: its type allows columns. 0.
    let park = level(vec![space(
        "p",
        "Parking",
        "parking_area",
        rect(1.0, 1.0, 11.0, 9.0),
    )]);
    assert!(
        planning::conflicts(&park, &v5_grid(), WALL, COLUMN)
            .unwrap()
            .is_empty()
    );
    // A living room over the crossing (8.4, 7.2), moved as the bedroom: preferred.
    let living = level(vec![space(
        "l",
        "Living",
        "living_room",
        rect(5.4, 4.8, 4.2, 3.6),
    )]);
    let c = planning::conflicts(&living, &v5_grid(), WALL, COLUMN).unwrap();
    assert_eq!(c.len(), 1);
    assert_eq!(c[0].severity, Severity::Preferred);
}

// V6 -----------------------------------------------------------------------------------

#[test]
fn v6_a_three_bedroom_house_gets_residential_bays_on_300_mm_the_same_every_time() {
    let p = from_template("house-3bed", 1).unwrap().programme;
    let a = propose(&p, GridRange::Residential, Some([12.0, 15.0]), WALL).unwrap();
    let b = propose(&p, GridRange::Residential, Some([12.0, 15.0]), WALL).unwrap();
    assert_eq!(a, b);
    assert!(!a.is_empty());
    let first = &a[0];
    for bay in [first.across, first.along] {
        assert!((3.0 - TOL..=5.4 + TOL).contains(&bay), "{bay}");
        // On the 300 mm module: bay / 0.3 is a whole number.
        let n = bay / 0.3;
        assert!((n - n.round()).abs() < 1e-6, "{bay} is not on 300 mm");
    }
    // Ranked: no later proposal fits more required rooms than the first.
    assert!(a.iter().all(|x| x.fitted <= first.fitted));
}

#[test]
fn v6_the_ranges_are_the_specifications() {
    let p = from_template("office-floor", 1).unwrap().programme;
    let a = propose(&p, GridRange::Office, None, WALL).unwrap();
    assert!(
        a.iter()
            .all(|x| (6.0 - TOL..=9.0 + TOL).contains(&x.across))
    );
    let a = propose(&p, GridRange::Parking, None, WALL).unwrap();
    assert!(a.iter().all(|x| (7.5 - TOL..=8.4 + TOL).contains(&x.along)));
}

// V7 -----------------------------------------------------------------------------------

#[test]
fn v7_an_edge_80_mm_off_a_line_snaps_115_mm_from_it() {
    // Line 2 is at x = 4.2. An edge dropped at 4.28 has two places half a 230 mm wall off
    // the line: 4.315 (0.035 away) and 4.085 (0.195 away). It goes to 4.315: 0.115 m from it.
    let s = planning::snap(&level(vec![]), &v5_grid(), Axis::Across, 4.28, WALL, None).unwrap();
    assert!((s.at - 4.315).abs() < TOL, "{}", s.at);
    assert!(((s.at - 4.2) - 0.115).abs() < TOL);
}

#[test]
fn v7_an_edge_snaps_onto_a_nearer_space_edge_and_a_far_edge_stays() {
    // Another space's edge at x = 6.0: an edge at 6.05 goes to it (0.05 away), not to a
    // line's wall face (the nearest, 8.4 − 0.115 = 8.285, is far).
    let l = level(vec![space("a", "A", "bedroom", rect(2.5, 0.0, 3.5, 3.0))]);
    let s = planning::snap(&l, &v5_grid(), Axis::Across, 6.05, WALL, None).unwrap();
    assert!((s.at - 6.0).abs() < TOL, "{}", s.at);
    // Nothing within 0.3 m of 6.5: it stays.
    let s = planning::snap(&level(vec![]), &v5_grid(), Axis::Across, 6.5, WALL, None).unwrap();
    assert!((s.at - 6.5).abs() < TOL);
}

// V8 and V15: a hand-drawn two-level house ------------------------------------------------

const BLOCK: &str = "0193c000000070008000000000000001";
const GROUND: &str = "0193c000000070008000000000000002";
const FIRST: &str = "0193c000000070008000000000000003";

fn id(n: u32) -> String {
    format!("0193c0000000700080000001{n:08x}")
}

fn place(s: &mut Session, n: u32, level: &str, kind: &str, name: &str, o: Vec<[f64; 3]>) {
    apply(
        s,
        &json!({"name": "space.place", "version": 1, "args": {"id": id(n), "level": level,
            "type": kind, "name": name, "outline": o}}),
        10,
    );
}

/// Block 12 m by 10 m from the origin. Ground: foyer (entrance) x 0–2.1, y 0–2.7; passage
/// x 2.1–3.3, y 0–9.0 (shares 2.7 m with the foyer); Bedroom 1 x 3.3–6.6, y 0–3.9 (shares
/// 3.9 m with the passage); Bedroom 2 x 6.6–9.9, y 0–3.9 (touches only Bedroom 1); kitchen
/// 2.0 by 2.0 at x 3.3–5.3, y 3.9–5.9 (shares 2.0 m with the passage). First: staircase hall
/// x 0–3.3, y 0–5.4; toilet x 3.3–4.8, y 0–2.4, over Bedroom 1.
fn v8_house(with_foyer: bool) -> Session {
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [6.0, 5.0], "width": 12.0,
            "depth": 10.0, "rotation": 0.0}}, "floors": 2, "floor_height": 3.0, "base_level": 0.0}}),
        1,
    );
    for (lid, z) in [(GROUND, 0.0), (FIRST, 3.0)] {
        apply(
            &mut s,
            &json!({"name": "level.add", "version": 1, "args": {"id": lid, "parent": BLOCK,
                "name": "L", "elevation": z}}),
            2,
        );
    }
    if with_foyer {
        place(
            &mut s,
            1,
            GROUND,
            "foyer",
            "Foyer",
            rect(0.0, 0.0, 2.1, 2.7),
        );
    }
    place(
        &mut s,
        2,
        GROUND,
        "passage",
        "Passage",
        rect(2.1, 0.0, 1.2, 9.0),
    );
    place(
        &mut s,
        3,
        GROUND,
        "bedroom",
        "Bedroom 1",
        rect(3.3, 0.0, 3.3, 3.9),
    );
    place(
        &mut s,
        4,
        GROUND,
        "bedroom",
        "Bedroom 2",
        rect(6.6, 0.0, 3.3, 3.9),
    );
    place(
        &mut s,
        5,
        GROUND,
        "kitchen",
        "Kitchen",
        rect(3.3, 3.9, 2.0, 2.0),
    );
    place(
        &mut s,
        6,
        FIRST,
        "staircase_hall",
        "Stair",
        rect(0.0, 0.0, 3.3, 5.4),
    );
    place(
        &mut s,
        7,
        FIRST,
        "common_toilet",
        "Toilet",
        rect(3.3, 0.0, 1.5, 2.4),
    );
    s
}

fn ground_check(s: &Session) -> Vec<Finding> {
    let input = LayoutIn::from_model(s.model(), &Id::parse(GROUND).unwrap()).unwrap();
    planning::layout_check(&input, &relations(s.model())).unwrap()
}

fn has(f: &[Finding], check: &str, space: &str) -> bool {
    f.iter()
        .any(|x| x.check == check && x.spaces.iter().any(|s| *s == space))
}

#[test]
fn v8_the_checks_report_and_never_stop_an_edit() {
    let mut s = v8_house(true);
    let f = ground_check(&s);
    // Bedroom 2 touches only Bedroom 1, a private room it is not the en-suite of.
    assert!(has(&f, "circulation", &id(4)), "{f:#?}");
    assert!(!has(&f, "circulation", &id(3)));
    assert!(!has(&f, "circulation", &id(5)));
    // The toilet above stands over Bedroom 1.
    assert!(has(&f, "wet_stacking", &id(3)), "{f:#?}");
    assert!(has(&f, "wet_stacking", &id(7)));
    // The kitchen is 2.0 × 2.0 = 4.0 m², under the reference 5.0 m² (NBC 2016 Part 3,
    // 12.3.2): a note, marked as reference.
    let k = f
        .iter()
        .find(|x| x.check == "minimums" && x.spaces.iter().any(|s| *s == id(5)))
        .expect("the kitchen is under its minimum");
    assert_eq!(k.severity, Severity::Note);
    assert!(k.reference);
    // No check stops an edit: the next command goes in.
    place(
        &mut s,
        8,
        GROUND,
        "store",
        "Store",
        rect(5.3, 3.9, 1.8, 2.4),
    );
}

#[test]
fn v15_with_the_entrance_removed_circulation_fails_alone() {
    let s = v8_house(false);
    let f = ground_check(&s);
    let failed: Vec<&Finding> = f
        .iter()
        .filter(|x| x.code == "core.planning.check_failed")
        .collect();
    assert_eq!(failed.len(), 1, "{f:#?}");
    assert_eq!(failed[0].check, "circulation");
    assert!(
        failed[0]
            .message
            .starts_with("The circulation check could not run: "),
        "{}",
        failed[0].message
    );
    // The wet-stacking and minimum findings are still reported.
    assert!(has(&f, "wet_stacking", &id(3)));
    assert!(has(&f, "minimums", &id(5)));
}

// V14 ----------------------------------------------------------------------------------

#[test]
fn v14_bad_input_gives_a_planning_error_and_editing_goes_on() {
    let bow = vec![
        [0.0, 0.0, 0.0],
        [4.0, 4.0, 0.0],
        [4.0, 0.0, 0.0],
        [0.0, 4.0, 0.0],
    ];
    let crossed = level(vec![space("x", "X", "bedroom", bow)]);
    let zero = GridIn::new([0.0, 0.0], vec![4.2, 0.0], vec![3.6]);
    let rel = relations(&model::Model::default());
    let codes = [
        planning::adjacency_score(&crossed, &rel).map(|_| ()),
        planning::conflicts(&crossed, &v5_grid(), WALL, COLUMN).map(|_| ()),
        planning::conflicts(&bedroom_at(0.0, 0.0), &zero, WALL, COLUMN).map(|_| ()),
        planning::snap(&crossed, &v5_grid(), Axis::Across, 1.0, WALL, None).map(|_| ()),
        planning::snap(&level(vec![]), &zero, Axis::Across, 1.0, WALL, None).map(|_| ()),
        planning::layout_check(&crossed, &rel).map(|_| ()),
        propose(
            &from_template("house-3bed", 1).unwrap().programme,
            GridRange::Residential,
            Some([0.0, 10.0]),
            WALL,
        )
        .map(|_| ()),
    ];
    for (i, r) in codes.into_iter().enumerate() {
        let e = r.expect_err("refused");
        let c = e.module_code.unwrap_or("");
        assert!(
            c.starts_with("core.planning."),
            "case {i}: {c} {}",
            e.message
        );
    }
    // Editing goes on.
    let mut s = v8_house(true);
    place(
        &mut s,
        9,
        GROUND,
        "store",
        "Store",
        rect(5.3, 3.9, 1.8, 2.4),
    );
}

#[test]
fn placed_area_per_type_is_the_sum_of_the_drawn_outlines() {
    // The V8 house: two bedrooms 3.3 × 3.9 = 12.87 each, 25.74; kitchen 2.0 × 2.0 = 4.0;
    // passage 1.2 × 9.0 = 10.8; foyer 2.1 × 2.7 = 5.67; staircase hall 3.3 × 5.4 = 17.82;
    // common toilet 1.5 × 2.4 = 3.6.
    let s = v8_house(true);
    let p = planning::placed(s.model());
    let near = |t: &str, v: f64| (p[t] - v).abs() < 1e-9;
    assert!(near("bedroom", 25.74), "{p:?}");
    assert!(near("kitchen", 4.0));
    assert!(near("passage", 10.8));
    assert!(near("foyer", 5.67));
    assert!(near("staircase_hall", 17.82));
    assert!(near("common_toilet", 3.6));
    assert_eq!(p.len(), 6);
}
