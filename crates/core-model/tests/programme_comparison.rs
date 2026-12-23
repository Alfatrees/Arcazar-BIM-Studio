//! B0.15 V7: how areas count, and the programme beside the design, against sums worked by
//! hand.

mod common;

use common::{apply, empty};
use core_model::Session;
use core_model::planning::{ComparisonArgs, Stands, comparison, totals};
use core_model::programme::{AreaType, Programme};
use serde_json::{Value, json};

const BLOCK: &str = "0193c000000070008000000000000001";

fn programme(rows: Value) -> Programme {
    serde_json::from_value(json!({"circulation": 0.2, "rows": rows})).unwrap()
}

/// A building of two storeys, and rooms on them: (type, name, storey, width, depth).
fn drawn(rooms: &[(&str, &str, u32, f64, f64)]) -> Session {
    let mut s = empty();
    let mut n = 0;
    let mut go = |s: &mut Session, name: &str, args: Value| {
        n += 1;
        apply(s, &json!({"name": name, "version": 1, "args": args}), n);
    };
    go(
        &mut s,
        "block.add",
        json!({"id": BLOCK, "parent": "site", "name": "A", "footprint": {"box": {
            "centre": [0.0, 0.0], "width": 200.0, "depth": 200.0, "rotation": 0.0}},
            "floors": 2, "floor_height": 3.0, "base_level": 0.0}),
    );
    let level = |i: u32| format!("0193c0000000700080000000000001{i:02x}");
    for i in 0..2 {
        go(
            &mut s,
            "level.add",
            json!({"id": level(i), "parent": BLOCK, "name": format!("L{i}"),
                "elevation": f64::from(i) * 3.0}),
        );
    }
    for (i, (kind, name, storey, w, d)) in rooms.iter().enumerate() {
        let x = -90.0 + 20.0 * f64::from(u32::try_from(i).unwrap());
        go(
            &mut s,
            "space.place",
            json!({"id": format!("0193c0000000700080000000000002{i:02x}"), "level": level(*storey),
                "type": kind, "name": name, "outline": [[x, 0.0, 0.0], [x + w, 0.0, 0.0],
                [x + w, *d, 0.0], [x, *d, 0.0]]}),
        );
    }
    s
}

fn near(a: f64, b: f64) {
    assert!((a - b).abs() < 1e-6, "{a} is not {b}");
}

#[test]
fn v7_net_gross_and_excluded_areas() {
    let p = programme(json!([
        {"name": "Consulting", "type": "consultation_room", "count": 3, "size": {"area": 14.0}},
        {"name": "Waiting", "type": "waiting", "count": 1, "size": {"area": 20.0}},
        {"name": "Stair", "type": "staircase", "count": 1, "size": {"area": 15.0}},
        {"name": "Cars", "type": "parking_area", "count": 1, "size": {"area": 100.0}},
        {"name": "Court", "type": "courtyard", "count": 1, "size": {"area": 30.0}},
        {"name": "Old store", "type": "store", "count": 1, "size": {"area": 8.0},
         "area_type": "excluded"}]));
    let s = empty();
    let t = totals(s.model().catalogue(), &p).unwrap();
    // Net 3 × 14 + 20 = 62. Gross only 15 + 100 = 115. Circulation 0.2 × 62 = 12.4.
    // Gross 62 + 115 + 12.4 = 189.4. Efficiency 62 ÷ 189.4 = 0.327350.
    near(t.carpet, 62.0);
    near(t.gross_only, 115.0);
    near(t.outdoor, 30.0);
    near(t.excluded, 8.0);
    near(t.circulation, 12.4);
    near(t.gross, 189.4);
    let c = comparison(&p, s.model(), &ComparisonArgs::default()).unwrap();
    near(c.efficiency.unwrap(), 0.327_349_524);
}

#[test]
fn v7_a_stair_inside_a_home_and_a_server_room_are_carpet() {
    let p = programme(json!([
        {"name": "Stair", "type": "staircase_hall", "count": 1, "size": {"area": 11.0}},
        {"name": "Servers", "type": "server_room", "count": 1, "size": {"area": 9.0}}]));
    let t = totals(empty().model().catalogue(), &p).unwrap();
    near(t.carpet, 20.0);
    near(t.gross_only, 0.0);
}

#[test]
fn v7_departments_hold_the_sums_of_those_inside_them() {
    let row = |name: &str, unit: &str, area: f64| {
        json!({"name": name, "count": 1,
        "type": "consultation_room", "size": {"area": area}, "unit": unit})
    };
    let mut free = row("Free", "", 7.0);
    free.as_object_mut().unwrap().remove("unit");
    let p = programme(json!([
        row("A", "Clinical / OPD", 14.0),
        row("B", "Office", 10.0),
        row("C", "Clinical / Ward", 40.0),
        row("D", "Clinical", 6.0),
        free
    ]));
    let s = empty();
    let of = |a: &ComparisonArgs| {
        let c = comparison(&p, s.model(), a).unwrap();
        let d: Vec<(Option<String>, usize, f64)> = c
            .departments
            .iter()
            .map(|d| (d.name.clone(), d.depth, d.area.target))
            .collect();
        (d, c.all.target)
    };
    let n = |s: &str| Some(s.to_string());
    // Clinical 14 + 40 + 6 = 60; all 60 + 10 + 7 = 77.
    let (departments, all) = of(&ComparisonArgs::default());
    assert_eq!(
        departments,
        [
            (n("Clinical"), 0, 60.0),
            (n("Clinical / OPD"), 1, 14.0),
            (n("Clinical / Ward"), 1, 40.0),
            (n("Office"), 0, 10.0),
            (None, 0, 7.0),
        ]
    );
    near(all, 77.0);
    let (_, clinical) = of(&ComparisonArgs {
        department: n("Clinical"),
        ..Default::default()
    });
    near(clinical, 60.0);
}

#[test]
fn v7_the_tolerance_holds_at_its_edge() {
    // Target 100 m²; rooms of 10 m by 10.49, 10.5 and 10.51 m, and by 9.51, 9.5 and 9.49.
    let p = programme(json!([
        {"name": "Hall", "type": "meeting_room", "count": 1, "size": {"area": 100.0}}]));
    for (depth, stands) in [
        (10.49, Stands::Met),
        (10.5, Stands::Met),
        (10.51, Stands::Over),
        (9.51, Stands::Met),
        (9.5, Stands::Met),
        (9.49, Stands::Under),
    ] {
        let s = drawn(&[("meeting_room", "Hall", 0, 10.0, depth)]);
        let c = comparison(&p, s.model(), &ComparisonArgs::default()).unwrap();
        assert_eq!(c.rows[0].area.stands, stands, "{depth}");
        near(c.all.difference, 10.0 * depth - 100.0);
    }
    let wide = ComparisonArgs {
        tolerance: Some(0.1),
        ..Default::default()
    };
    let s = drawn(&[("meeting_room", "Hall", 0, 10.0, 10.51)]);
    let c = comparison(&p, s.model(), &wide).unwrap();
    assert_eq!(c.all.stands, Stands::Met);
    let c = comparison(&p, empty().model(), &wide).unwrap();
    assert_eq!(c.all.stands, Stands::NotDrawn);
}

#[test]
fn v7_a_drawn_room_counts_for_one_row_only() {
    let toilet = |unit: &str| {
        json!({"name": "Toilet", "type": "common_toilet", "count": 1,
        "size": {"area": 4.0}, "unit": unit, "level": "ground"})
    };
    let p = programme(json!([toilet("OPD"), toilet("Ward")]));
    let given = |s: &Session| -> Vec<(usize, f64)> {
        comparison(&p, s.model(), &ComparisonArgs::default())
            .unwrap()
            .rows
            .iter()
            .map(|r| (r.rooms, r.area.drawn))
            .collect()
    };
    let one = drawn(&[("common_toilet", "Toilet", 0, 2.0, 2.0)]);
    assert_eq!(given(&one), [(1, 4.0), (0, 0.0)]);
    let two = drawn(&[
        ("common_toilet", "Toilet", 0, 2.0, 2.0),
        ("common_toilet", "Toilet", 0, 2.0, 3.0),
    ]);
    assert_eq!(given(&two), [(1, 4.0), (1, 6.0)]);
    // One on the first floor fits neither row.
    let up = drawn(&[("common_toilet", "Toilet", 1, 2.0, 2.0)]);
    assert_eq!(given(&up), [(0, 0.0), (0, 0.0)]);
    // Linked to the second row, the room is the second row's.
    let mut linked = drawn(&[("common_toilet", "Toilet", 0, 2.0, 2.0)]);
    let rows = serde_json::to_value(&p).unwrap();
    apply(
        &mut linked,
        &json!({"name": "programme.set", "version": 1, "args": {"programme": rows}}),
        90,
    );
    apply(
        &mut linked,
        &json!({"name": "space.link", "version": 1, "args": {
            "id": "0193c000000070008000000000000200", "fulfils": {"row": 1, "type": "common_toilet"}}}),
        91,
    );
    assert_eq!(given(&linked), [(0, 0.0), (1, 4.0)]);
}

#[test]
fn v7_filters_and_a_storey_that_is_not_there() {
    let p = programme(json!([
        {"name": "A", "type": "store", "count": 1, "size": {"area": 5.0}, "level": "ground",
         "tags": [{"category": "Phase", "value": "1"}]},
        {"name": "B", "type": "store", "count": 1, "size": {"area": 6.0}, "level": "second",
         "tags": [{"category": "Phase", "value": "2"}]},
        {"name": "C", "type": "staircase", "count": 1, "size": {"area": 9.0}, "level": "ground"}]));
    let s = drawn(&[]);
    let names = |a: Value| -> Vec<String> {
        let a: ComparisonArgs = serde_json::from_value(a).unwrap();
        let c = comparison(&p, s.model(), &a).unwrap();
        c.rows.into_iter().map(|r| r.name).collect()
    };
    assert_eq!(
        names(json!({"tag": {"category": "Phase", "value": "2"}})),
        ["B"]
    );
    assert_eq!(names(json!({"area_type": "gross"})), ["C"]);
    assert_eq!(names(json!({"level": "ground"})), ["A", "C"]);
    let c = comparison(&p, s.model(), &ComparisonArgs::default()).unwrap();
    assert_eq!(c.rows[1].note.as_deref(), Some("No second floor yet"));
    assert_eq!(c.rows[2].area_type, AreaType::Gross);
    let storeys: Vec<_> = c
        .storeys
        .iter()
        .map(|l| (l.name.as_deref(), l.area.target))
        .collect();
    assert_eq!(storeys, [(Some("ground"), 14.0), (Some("second"), 6.0)]);
}
