//! B0.12 module C, `core.planning`: the programme's totals, the adjacency score, column
//! conflicts, grid proposals, snapping and the five layout checks (checks V1, V2, V5 to V8,
//! V14 and V15). Every expected number is worked by hand beside its test and in the B0.12 log.
#![allow(clippy::disallowed_methods)]

mod common;

use common::empty;
use core_model::grid::Axis;
use core_model::planning::{
    self, DragHandle, Finding, GridIn, Inside, LayoutIn, RoomEdge, Severity, SpaceIn,
    from_template, propose,
};
use core_model::programme::relations;
use core_model::templates::GridRange;
use core_model::{ObjectId, Session};
use serde_json::json;

/// The standard bundle's catalogue (B0.14: the catalogue is data, not a global).
fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

const TOL: f64 = 1e-9;
/// A grid of no length: `grid.start` leaves its origin where it starts.
const NO_SIZE: [f64; 2] = [0.0, 0.0];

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
    let l = LayoutIn {
        spaces,
        below: vec![],
        above: vec![],
        footprint: None,
        upper: false,
    };
    common::record_layout(&l, &relations(&core_model::Model::default()));
    l
}

/// A command applied, and each level that holds a room recorded for V14 (B0.14).
fn apply(s: &mut Session, v: &serde_json::Value, time: i64) {
    common::apply(s, v, time);
    common::record_levels(s);
}

// V1 -----------------------------------------------------------------------------------

#[test]
fn v1_the_three_bedroom_house_totals_equal_the_hand_sum() {
    // Worked by hand in the B0.12 log: carpet 86.67 + 82.53 = 169.20 m²; balcony 4.50 m²
    // outdoor; circulation 10% = 16.92 m²; gross 186.12 m²; 18 spaces.
    let out = from_template(&core_model::Bundle::standard(), "house-3bed", 1).unwrap();
    let t = &out.totals;
    assert_eq!(t.spaces, 18);
    assert!((t.carpet - 169.20).abs() < 1e-6, "carpet {}", t.carpet);
    assert!((t.outdoor - 4.50).abs() < 1e-6, "outdoor {}", t.outdoor);
    assert!((t.circulation - 16.92).abs() < 1e-6);
    assert!((t.gross - 186.12).abs() < 1e-6);
    // Two copies: every count and area doubles.
    let two = from_template(&core_model::Bundle::standard(), "house-3bed", 2).unwrap();
    assert_eq!(two.totals.spaces, 36);
    assert!((two.totals.carpet - 338.40).abs() < 1e-6);
    assert_eq!(out.programme.template.as_deref(), Some("house-3bed"));
}

#[test]
fn v1_an_unknown_template_or_no_copies_is_a_planning_error() {
    let e = from_template(&core_model::Bundle::standard(), "castle", 1).unwrap_err();
    assert_eq!(e.module_code, Some("core.planning.invalid_input"));
    let e = from_template(&core_model::Bundle::standard(), "house-3bed", 0).unwrap_err();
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
    let rel = relations(&core_model::Model::default());
    let s = planning::adjacency_score(catalogue(), &kitchen_and_dining(1.2), &rel).unwrap();
    assert_eq!(pair_met(&s, "kitchen", "dining"), Some(true));
    let s = planning::adjacency_score(catalogue(), &kitchen_and_dining(0.6), &rel).unwrap();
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
    let sc = planning::adjacency_score(catalogue(), &kitchen_and_dining(1.2), &rel).unwrap();
    // Touching, so "apart" is not met.
    assert_eq!(pair_met(&sc, "kitchen", "dining"), Some(false));
}

// B0.18 T22, fault F22 -------------------------------------------------------------------

/// A kitchen at x 0.115–3.885 and a dining room from x = `x0` to 8, both y 0.115–5.
fn kitchen_and_dining_across_a_wall(x0: f64) -> LayoutIn {
    level(vec![
        space("k", "Kitchen", "kitchen", rect(0.115, 0.115, 3.77, 4.885)),
        space("d", "Dining", "dining", rect(x0, 0.115, 8.0 - x0, 4.885)),
    ])
}

fn says_share_a_wall(f: &[Finding]) -> bool {
    f.iter()
        .any(|x| x.code == "core.planning.adjacency_not_met" && x.spaces.contains(&"k".into()))
}

#[test]
fn f22_rooms_either_side_of_a_shared_wall_count_as_adjacent() {
    // Grid line at x = 4 carries a 230 mm wall, its faces at 4 − 0.115 = 3.885 and
    // 4 + 0.115 = 4.115. The kitchen's right side lies on one face and the dining room's left
    // side on the other, facing each other along 4.885 m (y 0.115–5), more than a door's
    // 0.9 m: the library's "kitchen adjacent to dining" is met, no finding.
    let rel = relations(&core_model::Model::default());
    let wall = kitchen_and_dining_across_a_wall(4.0 + WALL / 2.0);
    assert_eq!(
        pair_met(
            &planning::adjacency_score(catalogue(), &wall, &rel).unwrap(),
            "kitchen",
            "dining"
        ),
        Some(true)
    );
    let f = checked(&wall, &rel).unwrap();
    assert!(!says_share_a_wall(&f), "{f:#?}");
    // 1 m apart (dining from 3.885 + 1 = 4.885): no shared wall, the finding stands.
    let apart = kitchen_and_dining_across_a_wall(4.885);
    assert_eq!(
        pair_met(
            &planning::adjacency_score(catalogue(), &apart, &rel).unwrap(),
            "kitchen",
            "dining"
        ),
        Some(false)
    );
    let f = checked(&apart, &rel).unwrap();
    assert!(says_share_a_wall(&f), "{f:#?}");
}

fn kitchen_dining_met(l: &LayoutIn) -> Option<bool> {
    let rel = relations(&core_model::Model::default());
    pair_met(
        &planning::adjacency_score(catalogue(), l, &rel).unwrap(),
        "kitchen",
        "dining",
    )
}

#[test]
fn f22_a_short_touch_and_a_side_across_the_wall_add_up() {
    // Kitchen x 0–4, y 0–5. The dining room touches its right side (x = 4) for y 0–0.5,
    // 0.5 m, then steps out one wall to x = 4.23 for y 0.5–1.1, 0.6 m across the wall. Each
    // alone is under a door's 0.9 m; together 0.5 + 0.6 = 1.1 m: adjacent.
    let l = level(vec![
        space("k", "Kitchen", "kitchen", rect(0.0, 0.0, 4.0, 5.0)),
        space(
            "d",
            "Dining",
            "dining",
            vec![
                [4.0, 0.0, 0.0],
                [8.0, 0.0, 0.0],
                [8.0, 1.1, 0.0],
                [4.0 + WALL, 1.1, 0.0],
                [4.0 + WALL, 0.5, 0.0],
                [4.0, 0.5, 0.0],
            ],
        ),
    ]);
    assert_eq!(kitchen_dining_met(&l), Some(true));
}

#[test]
fn f22_turned_rooms_either_side_of_a_wall_count_as_adjacent() {
    // The F22 pair turned 0.5 rad about the origin: a point (x, y) goes to
    // (x cos 0.5 − y sin 0.5, x sin 0.5 + y cos 0.5). Turning keeps the 0.23 m between the
    // facing sides and their 4.885 m facing length: adjacent. 1 m apart: not.
    let (c, s) = (0.5_f64.cos(), 0.5_f64.sin());
    let turn = |o: Vec<[f64; 3]>| -> Vec<[f64; 3]> {
        o.iter()
            .map(|p| [p[0] * c - p[1] * s, p[0] * s + p[1] * c, 0.0])
            .collect()
    };
    let pair = |x0: f64| {
        level(vec![
            space(
                "k",
                "Kitchen",
                "kitchen",
                turn(rect(0.115, 0.115, 3.77, 4.885)),
            ),
            space(
                "d",
                "Dining",
                "dining",
                turn(rect(x0, 0.115, 8.0 - x0, 4.885)),
            ),
        ])
    };
    assert_eq!(kitchen_dining_met(&pair(4.0 + WALL / 2.0)), Some(true));
    assert_eq!(kitchen_dining_met(&pair(4.885)), Some(false));
}

#[test]
fn f22_only_the_length_the_sides_face_counts() {
    // Kitchen x 0.115–3.885, y 0.115–5; dining room from x = 4.115, y from `y0` to 8: its
    // 4.0 m or 3.8 m left side faces the kitchen's right side only over y0–5. From y0 = 4.0
    // that is 5 − 4.0 = 1.0 m, over a door's 0.9 m: adjacent. From 4.2, 5 − 4.2 = 0.8 m:
    // not, though the dining room's side is 3.8 m long.
    let pair = |y0: f64| {
        level(vec![
            space("k", "Kitchen", "kitchen", rect(0.115, 0.115, 3.77, 4.885)),
            space("d", "Dining", "dining", rect(4.115, y0, 3.885, 8.0 - y0)),
        ])
    };
    assert_eq!(kitchen_dining_met(&pair(4.0)), Some(true));
    assert_eq!(kitchen_dining_met(&pair(4.2)), Some(false));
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
    let c =
        planning::conflicts(catalogue(), &bedroom_at(4.2, 3.6), &v5_grid(), WALL, COLUMN).unwrap();
    assert!(c.is_empty(), "{c:?}");
}

#[test]
fn v5_moved_one_way_the_columns_stay_in_its_own_walls() {
    // x 5.4 to 9.6, y 3.6 to 7.2: the crossings (8.4, 3.6) and (8.4, 7.2) lie on its bottom
    // and top edges, 0 m inside, so within half the wall plus half the column. 0.
    let c =
        planning::conflicts(catalogue(), &bedroom_at(5.4, 3.6), &v5_grid(), WALL, COLUMN).unwrap();
    assert!(c.is_empty(), "{c:?}");
}

#[test]
fn v5_moved_both_ways_one_column_stands_inside() {
    // x 5.4 to 9.6, y 4.8 to 8.4. Crossings inside: only (8.4, 7.2), line 3 and line C.
    // Its distances to the edges: 8.4 − 5.4 = 3.0, 9.6 − 8.4 = 1.2, 7.2 − 4.8 = 2.4,
    // 8.4 − 7.2 = 1.2. Nearest 1.2 m > 0.115 + 0.115 = 0.23 m. One conflict, required
    // (a bedroom keeps columns out: `column_free` required).
    let c =
        planning::conflicts(catalogue(), &bedroom_at(5.4, 4.8), &v5_grid(), WALL, COLUMN).unwrap();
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
    let c =
        planning::conflicts(catalogue(), &bedroom_at(4.4, 3.8), &v5_grid(), WALL, COLUMN).unwrap();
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
        planning::conflicts(catalogue(), &park, &v5_grid(), WALL, COLUMN)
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
    let c = planning::conflicts(catalogue(), &living, &v5_grid(), WALL, COLUMN).unwrap();
    assert_eq!(c.len(), 1);
    assert_eq!(c[0].severity, Severity::Preferred);
}

// V6 -----------------------------------------------------------------------------------

#[test]
fn v6_a_three_bedroom_house_gets_residential_bays_on_300_mm_the_same_every_time() {
    let p = from_template(&core_model::Bundle::standard(), "house-3bed", 1)
        .unwrap()
        .programme;
    let a = propose(
        catalogue(),
        &p,
        GridRange::Residential,
        Some([12.0, 15.0]),
        WALL,
    )
    .unwrap();
    let b = propose(
        catalogue(),
        &p,
        GridRange::Residential,
        Some([12.0, 15.0]),
        WALL,
    )
    .unwrap();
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
    let p = from_template(&core_model::Bundle::standard(), "office-floor", 1)
        .unwrap()
        .programme;
    let a = propose(catalogue(), &p, GridRange::Office, None, WALL).unwrap();
    assert!(
        a.iter()
            .all(|x| (6.0 - TOL..=9.0 + TOL).contains(&x.across))
    );
    let a = propose(catalogue(), &p, GridRange::Parking, None, WALL).unwrap();
    assert!(a.iter().all(|x| (7.5 - TOL..=8.4 + TOL).contains(&x.along)));
}

// V7 -----------------------------------------------------------------------------------

#[test]
fn v7_an_edge_80_mm_off_a_line_snaps_115_mm_from_it() {
    // Line 2 is at x = 4.2. An edge dropped at 4.28 has two places half a 230 mm wall off
    // the line: 4.315 (0.035 away) and 4.085 (0.195 away). It goes to 4.315: 0.115 m from it.
    let s = planning::snap(
        catalogue(),
        &level(vec![]),
        &v5_grid(),
        Axis::Across,
        4.28,
        WALL,
        None,
        None,
    )
    .unwrap();
    assert!((s.at - 4.315).abs() < TOL, "{}", s.at);
    assert!(((s.at - 4.2) - 0.115).abs() < TOL);
}

#[test]
fn v7_an_edge_snaps_onto_a_nearer_space_edge_and_a_far_edge_stays() {
    // Another space's edge at x = 6.0: an edge at 6.05 goes to it (0.05 away), not to a
    // line's wall face (the nearest, 8.4 − 0.115 = 8.285, is far).
    let l = level(vec![space("a", "A", "bedroom", rect(2.5, 0.0, 3.5, 3.0))]);
    let s = planning::snap(
        catalogue(),
        &l,
        &v5_grid(),
        Axis::Across,
        6.05,
        WALL,
        None,
        None,
    )
    .unwrap();
    assert!((s.at - 6.0).abs() < TOL, "{}", s.at);
    // Nothing within 0.3 m of 6.5: it stays.
    let s = planning::snap(
        catalogue(),
        &level(vec![]),
        &v5_grid(),
        Axis::Across,
        6.5,
        WALL,
        None,
        None,
    )
    .unwrap();
    assert!((s.at - 6.5).abs() < TOL);
}

#[test]
fn f14_an_edge_told_where_its_room_lies_snaps_to_the_wall_face_on_that_side() {
    // B0.18 T22, fault F14. Bay 2 to 3 of the V5 grid across: lines at x 4.2 and 8.4. A room's
    // west edge (the room lies towards the higher x) goes to 4.2 + 0.23 / 2 = 4.315 and its east
    // edge (the room lies lower) to 8.4 − 0.115 = 8.285, whether clicked on the line, 0.05 m
    // inside or 0.05 m outside it: 8.285 − 4.315 = 3.97 m, the bay less a wall, every time.
    // Along, lines at y 3.6 and 7.2: south edge 3.715, north edge 7.085, 3.37 m.
    let none = level(vec![]);
    let g = v5_grid();
    let at = |axis, x, inside, span| {
        planning::snap(
            catalogue(),
            &none,
            &g,
            axis,
            x,
            WALL,
            None,
            Some(RoomEdge { inside, span }),
        )
        .unwrap()
        .at
    };
    for d in [0.0, 0.05, -0.05] {
        let (w, e) = (
            at(Axis::Across, 4.2 + d, Inside::Higher, [3.6, 7.2]),
            at(Axis::Across, 8.4 - d, Inside::Lower, [3.6, 7.2]),
        );
        assert!(
            (w - 4.315).abs() < TOL && (e - 8.285).abs() < TOL,
            "{d}: {w} to {e}"
        );
        let (s, n) = (
            at(Axis::Along, 3.6 + d, Inside::Higher, [4.2, 8.4]),
            at(Axis::Along, 7.2 - d, Inside::Lower, [4.2, 8.4]),
        );
        assert!(
            (s - 3.715).abs() < TOL && (n - 7.085).abs() < TOL,
            "{d}: {s} to {n}"
        );
    }
}

#[test]
fn f14_a_room_beside_one_in_the_next_bay_is_still_the_bay_less_a_wall() {
    // B0.18 T22, review of #139. V5 grid: lines across at x 0, 4.2, 8.4, 12.6; along at y 0,
    // 3.6, 7.2. A kitchen seated in bay 2 to 3, A to B: x 4.315 to 8.285, y 0.115 to 3.485.
    // A room drawn in bay 3 to 4 beside it: its west edge clicked on line 3 (8.4) is as near the
    // face 8.4 + 0.115 = 8.515 as the kitchen's east edge 8.285; that edge lies across line 3
    // from the room, within half a wall of it, so it is not offered: 8.515. Clicked 0.02 m
    // outside the line (8.38) it still goes to 8.515. Its east edge on line 4 (12.6) goes to
    // 12.485: 12.485 − 8.515 = 3.97 m, the bay less a wall.
    let g = v5_grid();
    let edge = |l: &LayoutIn, axis, at, inside, span| {
        planning::snap(
            catalogue(),
            l,
            &g,
            axis,
            at,
            WALL,
            None,
            Some(RoomEdge { inside, span }),
        )
        .unwrap()
        .at
    };
    let kitchen = level(vec![space(
        "k",
        "Kitchen",
        "kitchen",
        rect(4.315, 0.115, 3.97, 3.37),
    )]);
    for at in [8.4, 8.38] {
        let w = edge(&kitchen, Axis::Across, at, Inside::Higher, [0.0, 3.6]);
        assert!((w - 8.515).abs() < TOL, "west edge from {at}: {w}");
    }
    let e = edge(&kitchen, Axis::Across, 12.6, Inside::Lower, [0.0, 3.6]);
    assert!((e - 12.485).abs() < TOL, "{e}");
    // The other way: a room seated in bay 3 to 4 (x 8.515 to 12.485), the kitchen drawn after
    // it in bay 2 to 3. Its east edge clicked on line 3, or 0.02 m outside it (8.42), goes to
    // 8.285, not onto the room's west edge 8.515 across the line.
    let room = level(vec![space(
        "r",
        "Room",
        "bedroom",
        rect(8.515, 0.115, 3.97, 3.37),
    )]);
    for at in [8.4, 8.42] {
        let e = edge(&room, Axis::Across, at, Inside::Lower, [0.0, 3.6]);
        assert!((e - 8.285).abs() < TOL, "east edge from {at}: {e}");
    }
    // Along: the kitchen (y 0.115 to 3.485) and a room drawn above it in row B to C, its south
    // edge clicked on line B (3.6): 3.715, not the kitchen's north edge 3.485; drawn the other
    // way, a kitchen's north edge on line B below a room seated at y 3.715 goes to 3.485.
    let s = edge(&kitchen, Axis::Along, 3.6, Inside::Higher, [4.2, 8.4]);
    assert!((s - 3.715).abs() < TOL, "{s}");
    let above = level(vec![space(
        "r",
        "Room",
        "bedroom",
        rect(4.315, 3.715, 3.97, 3.37),
    )]);
    let n = edge(&above, Axis::Along, 3.6, Inside::Lower, [4.2, 8.4]);
    assert!((n - 3.485).abs() < TOL, "{n}");
}

#[test]
fn f14_another_space_s_edge_is_offered_only_where_it_runs_beside_the_edge() {
    // A space from x 2.5 to 6.0, y 0 to 3. A west edge at x 6.05 running from y 1 to 2 runs
    // beside its east edge (y 0 to 3): it goes onto it, 6.0. The same edge running from y 5 to
    // 7 does not: the nearest wall faces are 4.315 and 8.285, more than 0.3 m off, so it stays.
    let g = v5_grid();
    let l = level(vec![space("a", "A", "bedroom", rect(2.5, 0.0, 3.5, 3.0))]);
    let at = |span| {
        planning::snap(
            catalogue(),
            &l,
            &g,
            Axis::Across,
            6.05,
            WALL,
            None,
            Some(RoomEdge {
                inside: Inside::Higher,
                span,
            }),
        )
        .unwrap()
        .at
    };
    assert!((at([1.0, 2.0]) - 6.0).abs() < TOL, "{}", at([1.0, 2.0]));
    assert!((at([5.0, 7.0]) - 6.05).abs() < TOL, "{}", at([5.0, 7.0]));
    // The screen's case: a kitchen in bay 2 to 3, A to B (x 4.315 to 8.285, y 0.115 to 3.485).
    // A room in the next bay, 3 to 4 (x 8.4 to 12.6), its south edge clicked on line B (3.6):
    // the kitchen's north edge 3.485 is as near as the face 3.715, but runs beside x 4.315 to
    // 8.285 only, so the face on the room's side wins: 3.715.
    let k = level(vec![space(
        "k",
        "Kitchen",
        "kitchen",
        rect(4.315, 0.115, 3.97, 3.37),
    )]);
    let s = planning::snap(
        catalogue(),
        &k,
        &g,
        Axis::Along,
        3.6,
        WALL,
        None,
        Some(RoomEdge {
            inside: Inside::Higher,
            span: [8.4, 12.6],
        }),
    )
    .unwrap();
    assert!((s.at - 3.715).abs() < TOL, "{}", s.at);
    // Not a pair of numbers: a planning error, never a panic.
    let e = planning::snap(
        catalogue(),
        &l,
        &g,
        Axis::Across,
        6.05,
        WALL,
        None,
        Some(RoomEdge {
            inside: Inside::Higher,
            span: [f64::NAN, 1.0],
        }),
    )
    .unwrap_err();
    assert_eq!(e.module_code, Some("core.planning.invalid_input"));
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

/// The layout check, through which every planning test checks a layout; with
/// `RECORD_LAYOUTS=1` the layout is also recorded for `core.graph`'s check V14 (B0.14).
fn checked(
    layout: &LayoutIn,
    rel: &[core_model::programme::PairRule],
) -> Result<Vec<Finding>, core_model::ModelError> {
    common::record_layout(layout, rel);
    planning::layout_check(catalogue(), layout, rel)
}

fn ground_check(s: &Session) -> Vec<Finding> {
    let input = LayoutIn::from_model(s.model(), &ObjectId::parse(GROUND).unwrap()).unwrap();
    checked(&input, &relations(s.model())).unwrap()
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
    let rel = relations(&core_model::Model::default());
    let codes = [
        planning::adjacency_score(catalogue(), &crossed, &rel).map(|_| ()),
        planning::conflicts(catalogue(), &crossed, &v5_grid(), WALL, COLUMN).map(|_| ()),
        planning::conflicts(catalogue(), &bedroom_at(0.0, 0.0), &zero, WALL, COLUMN).map(|_| ()),
        planning::snap(
            catalogue(),
            &crossed,
            &v5_grid(),
            Axis::Across,
            1.0,
            WALL,
            None,
            None,
        )
        .map(|_| ()),
        planning::snap(
            catalogue(),
            &level(vec![]),
            &zero,
            Axis::Across,
            1.0,
            WALL,
            None,
            None,
        )
        .map(|_| ()),
        checked(&crossed, &rel).map(|_| ()),
        propose(
            catalogue(),
            &from_template(&core_model::Bundle::standard(), "house-3bed", 1)
                .unwrap()
                .programme,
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

// B0.18 T22, fault F12 -------------------------------------------------------------------

/// Block 20 m by 15 m from the origin (box centre 10, 7.5), one ground level, a kitchen
/// with corner `(k, k)` to `(4, 5)` and a living room 4 m by 4 m at x 8–12, y 5–9.
fn f12_house(k: f64) -> Session {
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [10.0, 7.5], "width": 20.0,
            "depth": 15.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
        1,
    );
    apply(
        &mut s,
        &json!({"name": "level.add", "version": 1, "args": {"id": GROUND, "parent": BLOCK,
            "name": "L", "elevation": 0.0}}),
        2,
    );
    place(
        &mut s,
        1,
        GROUND,
        "kitchen",
        "Kitchen",
        rect(k, k, 4.0 - k, 5.0 - k),
    );
    place(
        &mut s,
        2,
        GROUND,
        "living_room",
        "Living room",
        rect(8.0, 5.0, 4.0, 4.0),
    );
    s
}

#[test]
fn f12_a_corner_room_has_outside_walls_and_a_middle_room_has_none() {
    // The kitchen's sides x = 0 (5 m) and y = 0 (4 m) lie on the block's outline: two
    // outside walls, so no daylight finding. The living room is 8 m from x = 0, 5 m from
    // y = 0, 20 − 12 = 8 m from x = 20 and 15 − 9 = 6 m from y = 15: no outside wall, one
    // `required` daylight finding naming it.
    let f = ground_check(&f12_house(0.0));
    assert!(!has(&f, "daylight", &id(1)), "{f:#?}");
    let lr: Vec<&Finding> = f
        .iter()
        .filter(|x| x.check == "daylight" && x.spaces == [id(2)])
        .collect();
    assert_eq!(lr.len(), 1, "{f:#?}");
    assert_eq!(lr[0].severity, Severity::Required);
}

#[test]
fn f12_a_room_snapped_to_the_inside_face_of_an_outside_wall_has_that_wall() {
    // As the plan snaps it (R7, V7): the outside wall's centre on the outline, the room's
    // sides half a 230 mm wall inside, at x = 0.115 and y = 0.115. Its sides still face the
    // outside, so no daylight finding. Moved one more wall's width in (0.115 + 0.23 =
    // 0.345 m), a 0.23 m strip lies between it and the outside wall: the finding is back.
    let half = WALL / 2.0;
    let f = ground_check(&f12_house(half));
    assert!(!has(&f, "daylight", &id(1)), "{f:#?}");
    let f = ground_check(&f12_house(half + WALL));
    assert!(has(&f, "daylight", &id(1)), "{f:#?}");
}

/// The F12 house turned: a 20 m by 15 m box centred at (10, 7.5), turned 0.5 rad, and the
/// kitchen from block-local corner (−10 + k, −7.5 + k) to (−6, −2.5), turned with it: a
/// local point (x, y) lies at (10 + x cos 0.5 − y sin 0.5, 7.5 + x sin 0.5 + y cos 0.5).
fn f12_turned_house(k: f64) -> Session {
    let (c, s) = (0.5_f64.cos(), 0.5_f64.sin());
    let at = |x: f64, y: f64| [10.0 + x * c - y * s, 7.5 + x * s + y * c, 0.0];
    let mut ses = empty();
    apply(
        &mut ses,
        &json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "House", "footprint": {"box": {"centre": [10.0, 7.5], "width": 20.0,
            "depth": 15.0, "rotation": 0.5}}, "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
        1,
    );
    apply(
        &mut ses,
        &json!({"name": "level.add", "version": 1, "args": {"id": GROUND, "parent": BLOCK,
            "name": "L", "elevation": 0.0}}),
        2,
    );
    let (x0, y0) = (-10.0 + k, -7.5 + k);
    place(
        &mut ses,
        1,
        GROUND,
        "kitchen",
        "Kitchen",
        vec![at(x0, y0), at(-6.0, y0), at(-6.0, -2.5), at(x0, -2.5)],
    );
    ses
}

#[test]
fn f12_on_a_turned_block_a_snapped_room_still_has_its_outside_walls() {
    // Turned 0.5 rad, the kitchen's two outer sides lie 0.115 m inside the outline, on the
    // outside wall's inside face: no daylight finding. 0.345 m in: the finding is back.
    let half = WALL / 2.0;
    let f = ground_check(&f12_turned_house(half));
    assert!(!has(&f, "daylight", &id(1)), "{f:#?}");
    let f = ground_check(&f12_turned_house(half + WALL));
    assert!(has(&f, "daylight", &id(1)), "{f:#?}");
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

// B0.18 V6 (R6): totals of own rows ------------------------------------------------------

/// The totals of the house-3bed template, written on 2026-12-14 by the unchanged code of
/// main (60528d8), before B0.18 T2. The repair must leave them exactly as they were.
const HOUSE_3BED_TOTALS_BEFORE: &str = r#"
{"rows":[{"type":"foyer","label":"Foyer","count":1,"width":2.1,"depth":2.7,"area":5.670000000000001,"outdoor":false,"level":"ground","unit":null},{"type":"living_room","label":"Living room","count":1,"width":4.2,"depth":5.4,"area":22.680000000000003,"outdoor":false,"level":"ground","unit":null},{"type":"dining","label":"Dining","count":1,"width":3.0,"depth":3.6,"area":10.8,"outdoor":false,"level":"ground","unit":null},{"type":"kitchen","label":"Kitchen","count":1,"width":2.7,"depth":3.6,"area":9.72,"outdoor":false,"level":"ground","unit":null},{"type":"utility","label":"Utility and wash area","count":1,"width":1.5,"depth":2.4,"area":3.5999999999999996,"outdoor":false,"level":"ground","unit":null},{"type":"bedroom","label":"Bedroom","count":1,"width":3.3,"depth":3.9,"area":12.87,"outdoor":false,"level":"ground","unit":null},{"type":"common_toilet","label":"Common toilet","count":1,"width":1.5,"depth":2.4,"area":3.5999999999999996,"outdoor":false,"level":"ground","unit":null},{"type":"puja_room","label":"Puja room","count":1,"width":1.5,"depth":2.1,"area":3.1500000000000004,"outdoor":false,"level":"ground","unit":null},{"type":"staircase_hall","label":"Staircase hall","count":1,"width":2.7,"depth":5.4,"area":14.580000000000002,"outdoor":false,"level":"ground","unit":null},{"type":"staircase_hall","label":"Staircase hall","count":1,"width":2.7,"depth":5.4,"area":14.580000000000002,"outdoor":false,"level":"first","unit":null},{"type":"master_bedroom","label":"Master bedroom","count":1,"width":4.2,"depth":4.5,"area":18.900000000000002,"outdoor":false,"level":"first","unit":null},{"type":"attached_toilet","label":"Attached toilet","count":2,"width":1.8,"depth":2.7,"area":9.72,"outdoor":false,"level":"first","unit":null},{"type":"bedroom","label":"Bedroom","count":1,"width":3.3,"depth":3.9,"area":12.87,"outdoor":false,"level":"first","unit":null},{"type":"dressing","label":"Dressing","count":1,"width":1.8,"depth":2.7,"area":4.86,"outdoor":false,"level":"first","unit":null},{"type":"family_lounge","label":"Family lounge","count":1,"width":3.6,"depth":4.5,"area":16.2,"outdoor":false,"level":"first","unit":null},{"type":"passage","label":"Passage","count":1,"width":1.2,"depth":4.5,"area":5.3999999999999995,"outdoor":false,"level":"first","unit":null},{"type":"balcony","label":"Balcony","count":1,"width":1.5,"depth":3.0,"area":4.5,"outdoor":true,"level":"first","unit":null}],"spaces":18,"carpet":169.20000000000002,"outdoor":4.5,"circulation":16.92,"gross":186.12}"#;

/// The programme of B0.18 V4: three own rows and no template.
fn own_programme() -> serde_json::Value {
    json!({"circulation": 0.3, "rows": [
        {"name": "Puja room", "type": "puja_room", "count": 1, "size": {"area": 6.5}},
        {"name": "Study", "type": "study", "count": 2, "size": {"area": 12.0}},
        {"name": "Store", "type": "store", "count": 1, "size": {"area": 4.0}}]})
}

#[test]
fn v6_own_rows_require_area_times_count_and_count_the_rooms_made_from_them() {
    // The V8 house's block and ground level, the programme of V4, one Study placed at
    // 3.6 × 3.4 m = 12.24 m², and a room of the same type with another name (not made from
    // the Study row: a room made from an own row carries its name and type).
    let mut s = v8_house(false);
    apply(
        &mut s,
        &json!({"name": "programme.set", "version": 1, "args": {"programme": own_programme()}}),
        11,
    );
    place(
        &mut s,
        20,
        GROUND,
        "study",
        "Study",
        rect(4.0, 4.0, 3.6, 3.4),
    );
    place(
        &mut s,
        21,
        GROUND,
        "study",
        "Library",
        rect(8.0, 4.0, 2.0, 2.0),
    );
    let p = s.model().project.programme.clone().unwrap();
    let t = planning::totals_placed(&p, s.model()).unwrap();
    // Required: Puja room 6.5 × 1 = 6.5; Study 12 × 2 = 24.0; Store 4 × 1 = 4.0 m².
    let want = [
        ("Puja room", 6.5, 0.0),
        ("Study", 24.0, 12.24),
        ("Store", 4.0, 0.0),
    ];
    assert_eq!(t.rows.len(), 3);
    for (r, (name, area, placed)) in t.rows.iter().zip(want) {
        assert_eq!(r.name.as_deref(), Some(name));
        assert!((r.area - area).abs() < 0.01, "{name}: required {}", r.area);
        let got = r.placed.expect("an own row is counted against");
        assert!((got - placed).abs() < 0.01, "{name}: placed {got}");
    }
    // Carpet 6.5 + 24 + 4 = 34.5 m²; circulation 30% = 10.35 m²; gross 44.85 m²; 4 spaces.
    assert_eq!(t.spaces, 4);
    assert!((t.carpet - 34.5).abs() < 1e-9, "carpet {}", t.carpet);
    assert!((t.gross - 44.85).abs() < 1e-9, "gross {}", t.gross);
    // The totals without the model give the same required areas.
    let plain = planning::totals(catalogue(), &p).unwrap();
    for (a, b) in plain.rows.iter().zip(&t.rows) {
        assert!((a.area - b.area).abs() < 1e-12);
    }
}

#[test]
fn v6_the_house_3bed_totals_equal_those_before_the_repair() {
    let before: serde_json::Value = serde_json::from_str(HOUSE_3BED_TOTALS_BEFORE).unwrap();
    let out = from_template(&core_model::Bundle::standard(), "house-3bed", 1).unwrap();
    assert_eq!(serde_json::to_value(&out.totals).unwrap(), before);
    // Read with a model that has rooms drawn, template rows are not counted per row: their
    // totals stay as before (the drawn area per type is `placed`, as today).
    let s = v8_house(true);
    let t = planning::totals_placed(&out.programme, s.model()).unwrap();
    assert_eq!(serde_json::to_value(&t).unwrap(), before);
}

// B0.18 V7 (R7): the grid starts at a block's corner or edge ------------------------------

#[test]
fn v7_a_grid_start_near_a_corner_or_an_edge_moves_onto_it() {
    // A block from (1, 1) to (21, 26): centre (11, 13.5), 20 m by 25 m.
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "Block", "footprint": {"box": {"centre": [11.0, 13.5], "width": 20.0,
            "depth": 25.0, "rotation": 0.0}}, "floors": 1, "floor_height": 3.0, "base_level": 0.0}}),
        1,
    );
    let f = planning::block_footprint(s.model(), &ObjectId::parse(BLOCK).unwrap()).unwrap();
    let near = |a: [f64; 2], b: [f64; 2]| (a[0] - b[0]).hypot(a[1] - b[1]) < 0.001;
    // (1.2, 1.1) is √(0.2² + 0.1²) = 0.224 m from the corner (1, 1): within 0.3 m.
    let g = planning::grid_start(&f, [1.2, 1.1], NO_SIZE, 0.0).unwrap();
    assert!(near(g.at, [1.0, 1.0]), "{g:?}");
    assert!(g.to.as_deref().unwrap_or("").contains("corner"), "{g:?}");
    // (10, 1.25) is 0.25 m from the edge y = 1 and 9 m from any corner: the nearest point of
    // that edge is (10, 1).
    let g = planning::grid_start(&f, [10.0, 1.25], NO_SIZE, 0.0).unwrap();
    assert!(near(g.at, [10.0, 1.0]), "{g:?}");
    assert!(g.to.as_deref().unwrap_or("").contains("edge"), "{g:?}");
    // (10, 10) is 9 m from the nearest edge: it stays where it was clicked.
    let g = planning::grid_start(&f, [10.0, 10.0], NO_SIZE, 0.0).unwrap();
    assert!(near(g.at, [10.0, 10.0]), "{g:?}");
    assert_eq!(g.to, None);
    // Just outside 0.3 m of the edge (0.31 m), it stays too; outside the block, 0.2 m off
    // the edge x = 21, it moves onto it.
    let g = planning::grid_start(&f, [10.0, 1.31], NO_SIZE, 0.0).unwrap();
    assert!(near(g.at, [10.0, 1.31]), "{g:?}");
    let g = planning::grid_start(&f, [21.2, 13.0], NO_SIZE, 0.0).unwrap();
    assert!(near(g.at, [21.0, 13.0]), "{g:?}");
    // A point that is not a number is a planning error, never a panic.
    let e = planning::grid_start(&f, [f64::NAN, 1.0], NO_SIZE, 0.0).unwrap_err();
    assert_eq!(e.module_code, Some("core.planning.invalid_input"));
    // Something that is not a block has no footprint.
    let e = planning::block_footprint(s.model(), &ObjectId::parse(GROUND).unwrap()).unwrap_err();
    assert_eq!(e.module_code, Some("core.planning.invalid_input"));
}

#[test]
fn f11_a_grid_started_at_any_corner_of_a_block_grows_over_it() {
    // B0.18 T22, fault F11. The block from (1, 1) to (21, 26), its middle (11, 13.5); a grid
    // 12 m across (4, 4, 4) and 15 m along (5, 5, 5). Started at a corner, the grid's origin
    // (its lowest x and y) is moved back by its length on each axis on which the corner lies
    // past the middle: north-west (1, 26) gives (1, 26 − 15) = (1, 11); north-east (21, 26)
    // gives (21 − 12, 11) = (9, 11); south-east (21, 1) gives (9, 1); south-west stays (1, 1).
    let f = block_footprint_of([11.0, 13.5], 20.0, 25.0, 0.0);
    let size = [12.0, 15.0];
    let near = |a: [f64; 2], b: [f64; 2]| (a[0] - b[0]).hypot(a[1] - b[1]) < 0.001;
    for (click, start, origin) in [
        ([1.2, 25.9], [1.0, 26.0], [1.0, 11.0]),
        ([20.9, 25.8], [21.0, 26.0], [9.0, 11.0]),
        ([20.8, 1.1], [21.0, 1.0], [9.0, 1.0]),
        ([1.1, 1.2], [1.0, 1.0], [1.0, 1.0]),
    ] {
        let g = planning::grid_start(&f, click, size, 0.0).unwrap();
        assert!(near(g.at, start), "{click:?}: {g:?}");
        assert!(near(g.origin, origin), "{click:?}: {g:?}");
    }
    // With no length given, the origin is where it starts.
    let g = planning::grid_start(&f, [1.2, 25.9], NO_SIZE, 0.0).unwrap();
    assert!(near(g.origin, [1.0, 26.0]), "{g:?}");
}

#[test]
fn f11_a_grid_started_at_the_middle_grows_towards_the_higher_x_and_y() {
    // The block from (1, 1) to (21, 26), its middle (11, 13.5), 9 m or more from every edge:
    // the grid starts there and, at the middle on both axes, grows towards the higher x and y:
    // its origin is (11, 13.5).
    let f = block_footprint_of([11.0, 13.5], 20.0, 25.0, 0.0);
    let g = planning::grid_start(&f, [11.0, 13.5], [12.0, 15.0], 0.0).unwrap();
    assert!(
        (g.origin[0] - 11.0).abs() < 0.001 && (g.origin[1] - 13.5).abs() < 0.001,
        "{g:?}"
    );
}

#[test]
fn f11_a_turned_grid_grows_over_a_turned_block_along_its_own_axes() {
    // A 10 m by 6 m block centred at (5, 5), turned 30°; its grid turned 30° too, 4 m across
    // and 3 m along. In the block's own axes a point (u, v) is at centre + (u cos θ − v sin θ,
    // u sin θ + v cos θ). Started at the corner (u, v) = (5, 3), past the middle on both of
    // the grid's axes, it grows back along both: its origin is (5 − 4, 3 − 3) = (1, 0) in the
    // block's axes. Started at the corner (−5, −3), it stays there.
    let (c, t) = ([5.0, 5.0], std::f64::consts::PI / 6.0);
    let f = block_footprint_of(c, 10.0, 6.0, t);
    let at = |u: f64, v: f64| {
        [
            c[0] + u * t.cos() - v * t.sin(),
            c[1] + u * t.sin() + v * t.cos(),
        ]
    };
    let near = |a: [f64; 2], b: [f64; 2]| (a[0] - b[0]).hypot(a[1] - b[1]) < 0.001;
    let g = planning::grid_start(&f, at(5.0, 3.0), [4.0, 3.0], t).unwrap();
    assert!(
        near(g.origin, at(1.0, 0.0)),
        "{g:?} against {:?}",
        at(1.0, 0.0)
    );
    let g = planning::grid_start(&f, at(-5.0, -3.0), [4.0, 3.0], t).unwrap();
    assert!(near(g.origin, at(-5.0, -3.0)), "{g:?}");
}

/// A block of `width` by `depth` m centred at `centre`, turned by `rotation` radians, read
/// back as the footprint `grid.start` uses.
fn block_footprint_of(centre: [f64; 2], width: f64, depth: f64, rotation: f64) -> Vec<[f64; 3]> {
    let mut s = empty();
    apply(
        &mut s,
        &json!({"name": "block.add", "version": 1, "args": {"id": BLOCK, "parent": "site",
            "name": "Block", "footprint": {"box": {"centre": centre, "width": width,
            "depth": depth, "rotation": rotation}}, "floors": 1, "floor_height": 3.0,
            "base_level": 0.0}}),
        1,
    );
    planning::block_footprint(s.model(), &ObjectId::parse(BLOCK).unwrap()).unwrap()
}

#[test]
fn v7_on_a_turned_block_the_start_moves_onto_its_corner_and_its_edge() {
    // A 10 m by 6 m block centred at (5, 5), turned 30° counter-clockwise. A point at
    // (u, v) in the block's own axes is at centre + (u cos θ − v sin θ, u sin θ + v cos θ).
    let (c, w, d, t) = ([5.0, 5.0], 10.0, 6.0, std::f64::consts::PI / 6.0);
    let f = block_footprint_of(c, w, d, t);
    let at = |u: f64, v: f64| {
        [
            c[0] + u * t.cos() - v * t.sin(),
            c[1] + u * t.sin() + v * t.cos(),
        ]
    };
    let near = |a: [f64; 2], b: [f64; 2]| (a[0] - b[0]).hypot(a[1] - b[1]) < 0.001;
    // The corner (u, v) = (5, 3). A click 0.2 m beyond it along the outward diagonal, whose
    // unit vector in the block's axes is (5, 3) / √34, is 0.2 m from the corner.
    let k = 0.2 / 34f64.sqrt();
    let g = planning::grid_start(&f, at(5.0 + 5.0 * k, 3.0 + 3.0 * k), NO_SIZE, 0.0).unwrap();
    assert!(near(g.at, at(5.0, 3.0)), "{g:?} against {:?}", at(5.0, 3.0));
    assert_eq!(g.to.as_deref(), Some("the corner of the element"));
    // The right edge u = 5, at v = 0.5 (near its middle): a click 0.2 m outside it, at
    // (5.2, 0.5), is 2.5 m from the nearest corner (5, 3); the nearest point of the edge is
    // (5, 0.5).
    let g = planning::grid_start(&f, at(5.2, 0.5), NO_SIZE, 0.0).unwrap();
    assert!(near(g.at, at(5.0, 0.5)), "{g:?} against {:?}", at(5.0, 0.5));
    assert_eq!(g.to.as_deref(), Some("the edge of the element"));
}

#[test]
fn v7_exactly_0_3_m_from_a_corner_snaps_and_0_302_m_does_not() {
    // The block from (1, 1) to (21, 26). Outward from the corner (1, 1) along the diagonal
    // (−1, −1) / √2: at distance r the point is (1 − r/√2, 1 − r/√2). Its nearest point on
    // either edge is the corner itself, so its distance to the block is r.
    let f = block_footprint_of([11.0, 13.5], 20.0, 25.0, 0.0);
    let off = |r: f64| {
        let s = r / std::f64::consts::SQRT_2;
        [1.0 - s, 1.0 - s]
    };
    let near = |a: [f64; 2], b: [f64; 2]| (a[0] - b[0]).hypot(a[1] - b[1]) < 0.001;
    // r = 0.3 m: "within 0.3 m", so it starts at the corner.
    let g = planning::grid_start(&f, off(0.3), NO_SIZE, 0.0).unwrap();
    assert!(near(g.at, [1.0, 1.0]), "{g:?}");
    assert_eq!(g.to.as_deref(), Some("the corner of the element"));
    // r = 0.302 m: outside, so it stays where it was clicked.
    let g = planning::grid_start(&f, off(0.302), NO_SIZE, 0.0).unwrap();
    assert!(near(g.at, off(0.302)), "{g:?}");
    assert_eq!(g.to, None);
}

// B0.18 T22 (fault C6): a dragged room's moved edges travel together to where they snap ------
//
// The V5 grid from (0, 0): lines across at x 0, 4.2, 8.4, 12.6 and along at y 0, 3.6, 7.2,
// 10.8. With 0.23 m walls an edge snaps half a wall, 0.115 m, off a line: the faces along are
// at y 3.485, 3.715, 7.085, 7.315 and so on; across at x 4.085, 4.315, 8.285, 8.515.
// A room seated in the bay 2 to 3, B to C, is x 4.315 to 8.285, y 3.715 to 7.085. The core
// answers the outline the room lands on; each corner is compared within TOL.

fn lands(got: &[[f64; 3]], want: &[[f64; 3]]) {
    assert_eq!(got.len(), want.len(), "{got:?}");
    for (g, w) in got.iter().zip(want) {
        assert!(
            (g[0] - w[0]).abs() < TOL && (g[1] - w[1]).abs() < TOL && g[2] == w[2],
            "{got:?} against {want:?}"
        );
    }
}

fn drag(l: &LayoutIn, g: Option<&GridIn>, moved: &[[f64; 3]], h: DragHandle) -> Vec<[f64; 3]> {
    planning::snap_move(catalogue(), l, g, moved, &h, WALL, Some("r")).unwrap()
}

#[test]
fn t22_a_room_moved_0_2_m_off_its_bay_goes_back_by_the_travel_that_seats_both_edges() {
    // Dragged 0.2 m north: y 3.915 to 7.285. The south edge is offered −0.2 (onto 3.715) and
    // the north edge +0.03 (onto 7.315). Moved −0.2 both edges sit on faces (3.715 and 7.085);
    // moved +0.03 only the north one does (3.945 is 0.23 from 3.715): −0.2. Across, the edges
    // are on the faces 4.315 and 8.285 already: no travel. It lands y 3.715 to 7.085.
    let g = v5_grid();
    let got = drag(
        &level(vec![]),
        Some(&g),
        &rect(4.315, 3.915, 3.97, 3.37),
        DragHandle::Move,
    );
    lands(&got, &rect(4.315, 3.715, 3.97, 3.37));
}

#[test]
fn t22_an_edge_within_the_core_length_of_a_place_counts_as_seated() {
    // The same room 3.3700005 m deep (0.5 µm more, under the core's 1 µm LENGTH): y 3.915 to
    // 7.2850005. Moved −0.2 the north edge is at 7.0850005, 0.5 µm from 7.085: seated, so −0.2
    // still seats two edges against one for +0.0299995.
    let g = v5_grid();
    let got = drag(
        &level(vec![]),
        Some(&g),
        &rect(4.315, 3.915, 3.97, 3.370_000_5),
        DragHandle::Move,
    );
    lands(&got, &rect(4.315, 3.715, 3.97, 3.370_000_5));
    // The review's case across, on the browser test's grid from (1, 27): lines across at
    // x 1, 5.2, 9.4, 13.6, faces at 9.515, 13.485 and 13.715. A room 3.9700005 m wide dropped
    // at x 9.715 to 13.6850005: moved −0.2 its edges are at 9.515 and 13.4850005 (0.5 µm off
    // 13.485): both seated, against one for +0.0299995 (13.715). It lands 9.515 to 13.485.
    let g = GridIn::new([1.0, 27.0], vec![4.2, 4.2, 4.2], vec![3.6, 3.6, 3.6]);
    let got = drag(
        &level(vec![]),
        Some(&g),
        &rect(9.715, 30.715, 3.970_000_5, 3.37),
        DragHandle::Move,
    );
    lands(&got, &rect(9.515, 30.715, 3.970_000_5, 3.37));
}

#[test]
fn t22_a_room_dropped_more_than_0_3_m_from_every_place_stays() {
    // x 5.0 to 7.5: 0.685 m from 4.315 and 0.785 m from 8.285. y 4.5 to 6.5: 0.785 m from
    // 3.715 and 0.585 m from 7.085. Nothing within 0.3 m: it lands as dropped. Without a grid,
    // or on a turned grid (snapping to one comes later), a room lands as dropped too.
    let g = v5_grid();
    let far = rect(5.0, 4.5, 2.5, 2.0);
    lands(
        &drag(&level(vec![]), Some(&g), &far, DragHandle::Move),
        &far,
    );
    let near = rect(4.315, 3.915, 3.97, 3.37);
    lands(&drag(&level(vec![]), None, &near, DragHandle::Move), &near);
    let mut turned = v5_grid();
    turned.rotation = 0.3;
    lands(
        &drag(&level(vec![]), Some(&turned), &near, DragHandle::Move),
        &near,
    );
}

#[test]
fn t22_the_moved_room_is_left_out_of_the_places_it_snaps_to() {
    // Room r stood at x 5.0 to 7.5 (far from every face, as above) and is dragged 0.2 m east:
    // x 5.2 to 7.7. Its own old edges, 5.0 and 7.5, are 0.2 m away; nothing else is within
    // 0.3 m (8.285 is 0.585 from 7.7). Left out, it stays as dropped; counted (exclude none),
    // it would go back −0.2 m onto its old place.
    let g = v5_grid();
    let l = level(vec![space(
        "r",
        "Room",
        "bedroom",
        rect(5.0, 4.5, 2.5, 2.0),
    )]);
    let moved = rect(5.2, 4.5, 2.5, 2.0);
    lands(&drag(&l, Some(&g), &moved, DragHandle::Move), &moved);
    let counted = planning::snap_move(
        catalogue(),
        &l,
        Some(&g),
        &moved,
        &DragHandle::Move,
        WALL,
        None,
    )
    .unwrap();
    lands(&counted, &rect(5.0, 4.5, 2.5, 2.0));
}

#[test]
fn t22_a_side_drag_snaps_only_the_side_and_only_square_to_it() {
    // The north side (corners 2 and 3, side 2) of a room x 4.4 to 7.5, y 3.715, dragged to
    // y 7.285: 0.03 m from the face 7.315 and 0.2 m from 7.085. It goes +0.03 to 7.315.
    // Nothing moves across, though the west edge, 4.4, is 0.085 m from the face 4.315; the
    // south side stays.
    let g = v5_grid();
    let moved = rect(4.4, 3.715, 3.1, 3.57);
    let got = drag(&level(vec![]), Some(&g), &moved, DragHandle::Side(2));
    lands(&got, &rect(4.4, 3.715, 3.1, 3.6));
    // The same side with its two ends one rounding unit apart (7.285 and the next number up,
    // far under LENGTH): still a side along x, still snapped to 7.315, each end by +0.03.
    let mut uneven = moved.clone();
    uneven[3][1] = f64::from_bits(7.285f64.to_bits() + 1);
    let got = drag(&level(vec![]), Some(&g), &uneven, DragHandle::Side(2));
    assert!(
        (got[2][1] - 7.315).abs() < TOL && (got[3][1] - 7.315).abs() < TOL,
        "{got:?}"
    );
    assert_eq!((got[2][0], got[3][0]), (7.5, 4.4));
}

#[test]
fn t22_a_corner_drag_does_not_bend_a_straight_side() {
    // D-130 N1. The room x 4.4 to 7.5, y 3.715 to 7.285 (its north side placed with Snap off,
    // 0.03 m off the face 7.315). Corner 2 is dragged east along that side to (8.35, 7.285):
    // its y still lines up with corner 3's (7.285), so y does not snap and the north side
    // stays straight; its x, 8.35, lines up with no neighbour (corner 1 is at x 7.5) and goes
    // to the face 8.285 (0.065 off; 8.515 is 0.165). It lands at (8.285, 7.285).
    let g = v5_grid();
    let mut cornered = rect(4.4, 3.715, 3.1, 3.57);
    cornered[2] = [8.35, 7.285, 0.0];
    let got = drag(&level(vec![]), Some(&g), &cornered, DragHandle::Corner(2));
    let mut want = cornered.clone();
    want[2] = [8.285, 7.285, 0.0];
    lands(&got, &want);
    // Dragged off both its neighbours' lines, to (8.35, 7.6): x goes to 8.285 as above and y
    // to the face 7.315 (0.285 off, within 0.3 m; 7.085 is 0.515 off). It lands (8.285, 7.315).
    cornered[2] = [8.35, 7.6, 0.0];
    let got = drag(&level(vec![]), Some(&g), &cornered, DragHandle::Corner(2));
    want[2] = [8.285, 7.315, 0.0];
    lands(&got, &want);
}

#[test]
fn t22_a_snap_that_would_spoil_the_shape_leaves_the_room_as_dropped() {
    // D-130 N2. The seated room x 4.315 to 8.285, y 3.715 to 7.085; corner 2 dragged to
    // (4.45, 7.085). Its y lines up with corner 3's: no snap that way. Its x, 4.45, is 0.135 m
    // from the face 4.315, where corner 3 stands: snapped, corners 2 and 3 would meet and the
    // north side would have no length, which is no shape. The room lands as dropped.
    let g = v5_grid();
    let mut dropped = rect(4.315, 3.715, 3.97, 3.37);
    dropped[2] = [4.45, 7.085, 0.0];
    let got = drag(&level(vec![]), Some(&g), &dropped, DragHandle::Corner(2));
    lands(&got, &dropped);
}

#[test]
fn t22_the_wrap_around_side_a_vertical_side_and_a_slanting_side() {
    // D-130 N3. The room x 4.4 to 7.5, y 3.715 to 7.315. Side 3 runs from corner 3 back to
    // corner 0, the west side at x 4.4: a vertical side, it moves across, and 4.4 goes to the
    // face 4.315 (0.085 off; 4.085 is 0.315 off). Its y stays.
    let g = v5_grid();
    let room = rect(4.4, 3.715, 3.1, 3.6);
    let got = drag(&level(vec![]), Some(&g), &room, DragHandle::Side(3));
    lands(&got, &rect(4.315, 3.715, 3.185, 3.6));
    // Side 1, the east side, corners 1 and 2, dragged to x 8.35: vertical, it goes to 8.285.
    let mut east = room.clone();
    east[1][0] = 8.35;
    east[2][0] = 8.35;
    let got = drag(&level(vec![]), Some(&g), &east, DragHandle::Side(1));
    let mut want = east.clone();
    want[1][0] = 8.285;
    want[2][0] = 8.285;
    lands(&got, &want);
    // A slanting side: corner 2 at (8.35, 7.285) and corner 3 at (4.4, 7.315); side 2 shares
    // neither x nor y, so it does not snap, though 8.35 is 0.065 m from the face 8.285.
    let mut slant = room.clone();
    slant[2] = [8.35, 7.285, 0.0];
    let got = drag(&level(vec![]), Some(&g), &slant, DragHandle::Side(2));
    lands(&got, &slant);
}

#[test]
fn t22_ties_go_to_the_shorter_travel_then_the_lower() {
    // A room x 4.25 to 8.32 (no faces along within 0.3 m: y 5.0 to 6.0, 1.285 from 3.715 and
    // 1.085 from 7.085). West edge 4.25 is offered +0.065 (4.315; 4.085 is 0.165 off); east
    // edge 8.32 is offered −0.035 (8.285; 8.515 is 0.195 off). Moved +0.065 only the west edge
    // is seated (8.385 is 0.1 from 8.285); moved −0.035 only the east (4.215 is 0.1 from
    // 4.315). One each: the shorter, −0.035, wins: x 4.215 to 8.285.
    let g = v5_grid();
    let got = drag(
        &level(vec![]),
        Some(&g),
        &rect(4.25, 5.0, 4.07, 1.0),
        DragHandle::Move,
    );
    lands(&got, &rect(4.215, 5.0, 4.07, 1.0));
    // x 4.25 to 8.35: offered +0.065 (west, onto 4.315) and −0.065 (east, onto 8.285); each
    // seats one edge (8.415 is 0.1 from 8.515; 4.185 is 0.1 from 4.085), as short as each
    // other: the lower, −0.065, wins: x 4.185 to 8.285.
    let got = drag(
        &level(vec![]),
        Some(&g),
        &rect(4.25, 5.0, 4.1, 1.0),
        DragHandle::Move,
    );
    lands(&got, &rect(4.185, 5.0, 4.1, 1.0));
}

#[test]
fn t22_bad_corners_and_handles_are_planning_errors() {
    let g = v5_grid();
    let ok = rect(4.315, 3.915, 3.97, 3.37);
    let mut nan = ok.clone();
    nan[1][0] = f64::NAN;
    for (outline, h) in [
        (nan, DragHandle::Move),
        (ok.clone(), DragHandle::Corner(4)),
        (ok.clone(), DragHandle::Side(4)),
        (vec![], DragHandle::Move),
    ] {
        let e = planning::snap_move(
            catalogue(),
            &level(vec![]),
            Some(&g),
            &outline,
            &h,
            WALL,
            None,
        )
        .unwrap_err();
        assert_eq!(e.module_code, Some("core.planning.invalid_input"), "{h:?}");
    }
}

/// B0.18 T22, fault F17 of Claude's try-out, decided in D-130: a programme row that names a
/// level counts only the rooms on the storey in that position among the block's levels,
/// ordered by elevation. "ground" is the first storey at or above ground level (elevation 0
/// or more, lowest first); "first" the next one up, "second" the one after; "basement" the
/// highest storey below ground. A row with no level counts rooms on every storey. A row whose
/// storey does not exist counts nothing and says so plainly. Areas worked by hand beside each
/// check.
mod f17_programme_levels {
    use super::apply;
    use super::common::empty;
    use core_model::planning::placed_rows;
    use core_model::programme::Programme;
    use core_model::{Body, ObjectId, Parent, Session};
    use serde_json::{Value, json};

    const BLOCK: &str = "0193d000000070008000000000000c01";
    const BASEMENT: &str = "0193d000000070008000000000000c02";

    /// The block's levels, lowest first, as the block makes them: one per floor.
    fn levels(s: &Session) -> Vec<String> {
        let parent = Parent::Object(ObjectId::parse(BLOCK).unwrap());
        let mut out: Vec<(String, f64)> = s
            .model()
            .objects
            .iter()
            .filter(|(_, o)| o.parent == parent)
            .filter_map(|(id, o)| match &o.body {
                Body::Level { elevation, .. } => Some((id.as_str().to_string(), *elevation)),
                _ => None,
            })
            .collect();
        out.sort_by(|a, b| a.1.total_cmp(&b.1));
        out.into_iter().map(|(id, _)| id).collect()
    }

    fn rect(x0: f64, y0: f64, w: f64, d: f64) -> Value {
        json!([
            [x0, y0, 0.0],
            [x0 + w, y0, 0.0],
            [x0 + w, y0 + d, 0.0],
            [x0, y0 + d, 0.0]
        ])
    }

    fn place(s: &mut Session, n: u32, level: &str, outline: Value, time: i64) {
        apply(
            s,
            &json!({"name": "space.place", "version": 1, "args": {
                "id": format!("0193d000000070008000000000000d{n:02}"), "level": level,
                "type": "bedroom", "name": "Bedroom", "outline": outline}}),
            time,
        );
    }

    /// A block of 12 m by 10 m from (4, 5) to (16, 15), 2 floors of 3 m from 0: Ground at 0 m and
    /// Level 1 at 3 m. A bedroom of 3.6 × 4.2 = 15.12 m² on Ground; one of 3.0 × 4.0 = 12.00 m² on
    /// Level 1.
    fn house() -> Session {
        let mut s = empty();
        apply(
            &mut s,
            &json!({"name": "block.add", "version": 2, "args": {
                "id": BLOCK, "parent": "site", "name": "House",
                "footprint": {"box": {"centre": [10.0, 10.0], "width": 12.0, "depth": 10.0,
                    "rotation": 0.0}},
                "floors": 2, "floor_height": 3.0, "base_level": 0.0}}),
            1,
        );
        let l = levels(&s);
        assert_eq!(l.len(), 2, "two floors make two levels");
        place(&mut s, 1, &l[0], rect(5.0, 6.0, 3.6, 4.2), 2);
        place(&mut s, 2, &l[1], rect(5.0, 6.0, 3.0, 4.0), 3);
        s
    }

    fn programme() -> Programme {
        let row = |level: Option<&str>| match level {
            Some(l) => json!({"type": "bedroom", "count": 1, "size": [3.6, 4.2], "level": l}),
            None => json!({"type": "bedroom", "count": 1, "size": [3.6, 4.2]}),
        };
        serde_json::from_value(json!({"circulation": 0.1, "rows": [
            row(Some("ground")), row(Some("first")), row(None), row(Some("second")),
            row(Some("basement"))]}))
        .unwrap()
    }

    fn close(g: f64, want: f64, what: &str) {
        assert!(
            (g - want).abs() < 0.01,
            "{what}: expected {want} m², got {g} m²"
        );
    }

    #[test]
    fn f17_each_level_row_counts_only_its_own_storey() {
        let s = house();
        let t = placed_rows(&programme(), s.model());
        // Bedroom, ground: only the 15.12 m² room on Ground.
        close(t[0].placed, 15.12, "Bedroom, ground");
        assert_eq!(t[0].note, None);
        // Bedroom, first: only the 12.00 m² room on Level 1.
        close(t[1].placed, 12.0, "Bedroom, first");
        assert_eq!(t[1].note, None);
    }

    #[test]
    fn f17_a_row_with_no_level_counts_every_storey() {
        let s = house();
        let t = placed_rows(&programme(), s.model());
        // 15.12 + 12.00 = 27.12 m².
        close(t[2].placed, 27.12, "Bedroom");
        assert_eq!(t[2].note, None);
    }

    #[test]
    fn f17_a_missing_storey_counts_nothing_and_says_so() {
        let s = house();
        let t = placed_rows(&programme(), s.model());
        // The block has two storeys: no second floor and nothing below ground.
        close(t[3].placed, 0.0, "Bedroom, second");
        assert_eq!(t[3].note.as_deref(), Some("No second floor yet"));
        close(t[4].placed, 0.0, "Bedroom, basement");
        assert_eq!(t[4].note.as_deref(), Some("No basement yet"));
    }

    #[test]
    fn f17_the_basement_is_the_highest_storey_below_ground() {
        let mut s = house();
        // A level at −3 m under the block, and a bedroom of 2.0 × 3.0 = 6.00 m² on it. Ground stays
        // the level at 0 m: the lowest at or above ground level.
        apply(
            &mut s,
            &json!({"name": "level.add", "version": 1, "args": {"id": BASEMENT, "parent": BLOCK,
                "name": "Basement", "elevation": -3.0}}),
            4,
        );
        place(&mut s, 3, BASEMENT, rect(5.0, 6.0, 2.0, 3.0), 5);
        let t = placed_rows(&programme(), s.model());
        close(t[4].placed, 6.0, "Bedroom, basement");
        assert_eq!(t[4].note, None);
        close(t[0].placed, 15.12, "Bedroom, ground");
        close(t[1].placed, 12.0, "Bedroom, first");
        // No level: 15.12 + 12.00 + 6.00 = 33.12 m².
        close(t[2].placed, 33.12, "Bedroom");
    }

    const SAME: &str = "0193d000000070008000000000000c03";
    const SECOND_BLOCK: &str = "0193d000000070008000000000000c04";

    /// A programme of one bedroom row on each level word given.
    fn rows(words: &[&str]) -> Programme {
        let rows: Vec<Value> = words
            .iter()
            .map(|w| json!({"type": "bedroom", "count": 1, "size": [3.6, 4.2], "level": w}))
            .collect();
        serde_json::from_value(json!({"circulation": 0.1, "rows": rows})).unwrap()
    }

    #[test]
    fn f17_levels_at_the_same_elevation_share_one_storey() {
        // D-130: a second level at 0 m under the block is the ground storey too, not "first".
        // A bedroom of 2.0 × 2.0 = 4.00 m² on it. Ground: 15.12 + 4.00 = 19.12 m²; first stays
        // the 12.00 m² room on Level 1 at 3 m; no second floor.
        let mut s = house();
        apply(
            &mut s,
            &json!({"name": "level.add", "version": 1, "args": {"id": SAME, "parent": BLOCK,
                "name": "Ground, east", "elevation": 0.0}}),
            4,
        );
        place(&mut s, 4, SAME, rect(10.0, 6.0, 2.0, 2.0), 5);
        let t = placed_rows(&rows(&["ground", "first", "second"]), s.model());
        close(t[0].placed, 19.12, "Bedroom, ground");
        close(t[1].placed, 12.0, "Bedroom, first");
        assert_eq!(t[1].note, None);
        close(t[2].placed, 0.0, "Bedroom, second");
        assert_eq!(t[2].note.as_deref(), Some("No second floor yet"));
    }

    #[test]
    fn f17_a_row_counts_its_storey_in_every_block() {
        // A second block of 2 floors of 3 m, from (24, 5) to (36, 15): its Ground at 0 m and its
        // Level 1 at 3 m. A bedroom of 3.0 × 3.0 = 9.00 m² on its Level 1. First: the house's
        // 12.00 m² and this 9.00 m² = 21.00 m²; ground: the house's 15.12 m² alone.
        let mut s = house();
        apply(
            &mut s,
            &json!({"name": "block.add", "version": 2, "args": {
                "id": SECOND_BLOCK, "parent": "site", "name": "Annexe",
                "footprint": {"box": {"centre": [30.0, 10.0], "width": 12.0, "depth": 10.0,
                    "rotation": 0.0}},
                "floors": 2, "floor_height": 3.0, "base_level": 0.0}}),
            4,
        );
        let parent = Parent::Object(ObjectId::parse(SECOND_BLOCK).unwrap());
        let upper = s
            .model()
            .objects
            .iter()
            .find(|(_, o)| {
                o.parent == parent
                    && matches!(o.body, Body::Level { elevation, .. } if (elevation - 3.0).abs() < 1e-9)
            })
            .map(|(id, _)| id.as_str().to_string())
            .unwrap();
        place(&mut s, 5, &upper, rect(25.0, 6.0, 3.0, 3.0), 5);
        let t = placed_rows(&rows(&["ground", "first"]), s.model());
        close(t[0].placed, 15.12, "Bedroom, ground");
        close(t[1].placed, 21.0, "Bedroom, first");
    }

    #[test]
    fn f17_level_words_match_in_any_case_and_an_unknown_word_says_so() {
        // "Ground" and "FIRST" are the ground and first storeys: 15.12 and 12.00 m². A word that
        // names no storey counts nothing and says so in its own words.
        let s = house();
        let t = placed_rows(
            &rows(&["Ground", "FIRST", "Second", "mezzanine"]),
            s.model(),
        );
        close(t[0].placed, 15.12, "Bedroom, Ground");
        close(t[1].placed, 12.0, "Bedroom, FIRST");
        close(t[2].placed, 0.0, "Bedroom, Second");
        assert_eq!(t[2].note.as_deref(), Some("No second floor yet"));
        close(t[3].placed, 0.0, "Bedroom, mezzanine");
        assert_eq!(t[3].note.as_deref(), Some("No such level: mezzanine"));
    }

    #[test]
    fn f17_with_no_levels_at_all_rows_count_nothing_and_say_nothing() {
        // D-130: a project with no level yet has no storeys to name: every row reads 0.00 m²
        // with no note, as before the repair.
        let s = empty();
        let t = placed_rows(
            &rows(&["ground", "first", "basement", "mezzanine"]),
            s.model(),
        );
        for (i, r) in t.iter().enumerate() {
            close(r.placed, 0.0, &format!("row {i}"));
            assert_eq!(r.note, None, "row {i}");
        }
    }

    #[test]
    fn f17_an_own_row_counts_drawn_rooms_of_its_type_whatever_their_name() {
        // tryout-c C2: an own row "Study" (study, 12 m², no level) and a study drawn on Ground
        // with the Room tool, which names it by its type ("Study or home office"), 3.6 × 4.2 =
        // 15.12 m². Area targets counts it against the row, as it counts template rows: by type
        // and storey (D-130); a row with no level counts every storey. The row's own `placed`
        // (R6, V6) still counts only rooms of its name: none here.
        let mut s = house();
        let ground = levels(&s)[0].clone();
        apply(
            &mut s,
            &json!({"name": "space.place", "version": 1, "args": {
                "id": "0193d000000070008000000000000d20", "level": ground,
                "type": "study", "name": "Study or home office",
                "outline": rect(10.0, 6.0, 3.6, 4.2)}}),
            4,
        );
        let p: Programme = serde_json::from_value(json!({"circulation": 0.1, "rows": [
            {"name": "Study", "type": "study", "count": 1, "size": {"area": 12.0}}]}))
        .unwrap();
        close(placed_rows(&p, s.model())[0].placed, 15.12, "Study");
        let t = core_model::planning::totals_placed(&p, s.model()).unwrap();
        assert_eq!(t.rows[0].placed, Some(0.0), "R6: rooms named Study only");
    }
}
