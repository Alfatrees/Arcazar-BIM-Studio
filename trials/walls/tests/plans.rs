//! V8 and V12 of B0.16. Every expected value is worked by hand beside its test.

use walls::{Door, Point, Side, Wall, area, chain, close, delete, follow, plan, split};

const AREA: f64 = 1e-6;

fn wall(id: &str, a: Point, b: Point, thickness: f64) -> Wall {
    Wall {
        id: id.into(),
        a,
        b,
        thickness,
    }
}

fn near(found: f64, hand: f64) {
    assert!((found - hand).abs() < AREA, "found {found}, by hand {hand}");
}

/// The floor the walls cover, for a plan of one group of walls.
fn covered(w: &[Wall]) -> f64 {
    let p = plan(w).unwrap();
    p.outlines.iter().map(|o| area(o)).sum::<f64>() - p.rooms.iter().map(|r| area(r)).sum::<f64>()
}

#[test]
fn v8_an_l() {
    // 3 m and 2 m of centre line, 0.2 m thick: with a mitre, 5 × 0.2.
    near(
        covered(&[
            wall("a", [0.0, 0.0], [3.0, 0.0], 0.2),
            wall("b", [0.0, 0.0], [0.0, 2.0], 0.2),
        ]),
        1.0,
    );
}

#[test]
fn v8_a_t() {
    // The host 4 × 0.2; the other 0.1 thick from the host's face: (2 − 0.1) × 0.1.
    near(
        covered(&[
            wall("a", [0.0, 0.0], [4.0, 0.0], 0.2),
            wall("b", [2.0, 0.0], [2.0, 2.0], 0.1),
        ]),
        0.99,
    );
}

#[test]
fn v8_a_crossing() {
    // Two walls of 4 × 0.2 less the square they share, 0.2 × 0.2.
    near(
        covered(&[
            wall("a", [0.0, 0.0], [4.0, 0.0], 0.2),
            wall("b", [2.0, -2.0], [2.0, 2.0], 0.2),
        ]),
        1.56,
    );
}

#[test]
fn v8_an_acute_angle() {
    // Two walls of 3 m at 30°, 0.2 thick: the mitre adds outside what it takes inside, 6 × 0.2.
    let end = [3.0 * 3.0_f64.sqrt() / 2.0, 1.5];
    near(
        covered(&[
            wall("a", [0.0, 0.0], [3.0, 0.0], 0.2),
            wall("b", [0.0, 0.0], end, 0.2),
        ]),
        1.2,
    );
}

#[test]
fn v8_two_thicknesses() {
    // The wall along, 0.2 thick, runs to the far face of the other: (3 + 0.05) × 0.2; the wall up,
    // 0.1 thick, starts at its face: (2 − 0.1) × 0.1.
    near(
        covered(&[
            wall("a", [0.0, 0.0], [3.0, 0.0], 0.2),
            wall("b", [0.0, 0.0], [0.0, 2.0], 0.1),
        ]),
        0.8,
    );
}

/// The plan of section 8.4 drawn by the inner face of its outside walls, with the wall between.
fn two_rooms(between: f64) -> Vec<Wall> {
    let inner = [[0.0, 0.0], [6.715, 0.0], [6.715, 4.2], [0.0, 4.2]];
    // Drawn anticlockwise, the inner face is the wall's left face.
    let mut w = chain(&inner, true, 0.23, Side::Left, "out").unwrap();
    w.push(wall("between", [between, -0.115], [between, 4.315], 0.115));
    w
}

fn rooms(w: &[Wall]) -> Vec<Vec<Point>> {
    let mut r = plan(w).unwrap().rooms;
    r.sort_by(|a, b| {
        let west = |p: &Vec<Point>| p.iter().map(|q| q[0]).fold(f64::MAX, f64::min);
        west(a).total_cmp(&west(b))
    });
    r
}

#[test]
fn v8_the_plan_of_two_rooms() {
    // 3.60 × 4.20 and 3.00 × 4.20 clear; outside 7.175 × 4.66; walls 5.7155 m².
    let w = two_rooms(3.6575);
    let r = rooms(&w);
    assert_eq!(r.len(), 2);
    near(area(&r[0]), 15.12);
    near(area(&r[1]), 12.60);
    near(area(&plan(&w).unwrap().outlines[0]), 7.175 * 4.66);
    near(covered(&w), 5.7155);
}

#[test]
fn v8_the_three_readings_of_the_line_give_one_plan() {
    let centre = [
        [-0.115, -0.115],
        [6.83, -0.115],
        [6.83, 4.315],
        [-0.115, 4.315],
    ];
    let outer = [[-0.23, -0.23], [6.945, -0.23], [6.945, 4.43], [-0.23, 4.43]];
    for (points, side) in [(centre, Side::Centre), (outer, Side::Right)] {
        let mut w = chain(&points, true, 0.23, side, "out").unwrap();
        w.push(wall("between", [3.6575, -0.115], [3.6575, 4.315], 0.115));
        let r = rooms(&w);
        near(area(&r[0]), 15.12);
        near(area(&r[1]), 12.60);
    }
}

#[test]
fn v12_a_wall_moved_keeps_rooms_and_door() {
    let door = Door {
        wall: "between".into(),
        from: 1.0,
        width: 0.9,
    };
    let (before, after) = (rooms(&two_rooms(3.6575)), rooms(&two_rooms(3.9575)));
    // 0.3 m to the right: 3.90 × 4.20 and 2.70 × 4.20.
    near(area(&after[0]), 16.38);
    near(area(&after[1]), 11.34);
    assert_eq!(follow(&before, &after).unwrap(), [Some(0), Some(1)]);
    // The door names its wall and a distance along it, so nothing of it changes, and it still
    // stands within its wall.
    let host = &two_rooms(3.9575)[4];
    assert_eq!(door.wall, host.id);
    assert!(door.from + door.width <= host.b[1] - host.a[1]);
}

#[test]
fn v12_a_wall_split_keeps_rooms_and_the_door_goes_with_its_part() {
    let mut w = two_rooms(3.6575);
    let old = w.pop().unwrap();
    let door = Door {
        wall: "between".into(),
        from: 2.5,
        width: 0.9,
    };
    let (parts, doors) = split(&old, 2.0, std::slice::from_ref(&door)).unwrap();
    w.extend(parts);
    assert_eq!(
        doors,
        [Door {
            wall: "betweenb".into(),
            from: 0.5,
            width: 0.9
        }]
    );
    let (before, after) = (rooms(&two_rooms(3.6575)), rooms(&w));
    near(area(&after[0]), 15.12);
    near(area(&after[1]), 12.60);
    assert_eq!(follow(&before, &after).unwrap(), [Some(0), Some(1)]);
    // Cut through the door: refused.
    assert!(split(&old, 3.0, &[door]).is_err());
}

#[test]
fn v12_a_wall_deleted_joins_two_rooms_and_the_larger_stays() {
    let w = two_rooms(3.6575);
    let doors = [("between", 1.0), ("out1", 2.0)].map(|(wall, from)| Door {
        wall: wall.into(),
        from,
        width: 0.9,
    });
    let before = rooms(&w);
    let (w, kept, gone) = delete(&w, &doors, "between");
    // The door goes with its wall; the one in the outside wall stays.
    assert_eq!(
        (kept, gone),
        (vec![doors[1].clone()], vec![doors[0].clone()])
    );
    let after = rooms(&w);
    assert_eq!(after.len(), 1);
    // (3.60 + 0.115 + 3.00) × 4.20.
    near(area(&after[0]), 28.203);
    assert_eq!(follow(&before, &after).unwrap(), [Some(0), None]);
}

#[test]
fn v12_a_host_that_moves_leaves_the_wall_that_meets_it_behind() {
    // The top wall goes up by 0.3 m and the wall between is not told: it ends in the open, and
    // the two rooms are one. B2.2 has to carry the ends that meet a wall along with it.
    let mut w = two_rooms(3.6575);
    // The chain runs along the bottom, up the right, back along the top and down the left.
    w[1].b[1] += 0.3;
    w[2].a[1] += 0.3;
    w[2].b[1] += 0.3;
    w[3].a[1] += 0.3;
    assert_eq!(rooms(&w).len(), 1);
    w[4].b[1] += 0.3;
    let r = rooms(&w);
    // 3.60 × 4.50 and 3.00 × 4.50.
    near(area(&r[0]), 16.2);
    near(area(&r[1]), 13.5);
}

#[test]
fn v12_a_chain_that_misses_its_start() {
    // Said beforehand: up to 10 mm it closes by itself; 20 and 100 mm are told and left open.
    let drawn = |miss: f64| [[0.0, 0.0], [4.0, 0.0], [4.0, 3.0], [0.0, 3.0], [0.0, miss]];
    let p = close(&drawn(0.005), 0.010).unwrap();
    let r = rooms(&chain(&p, true, 0.2, Side::Centre, "w").unwrap());
    near(area(&r[0]), 3.8 * 2.8);
    for miss in [0.02, 0.1] {
        let missed = close(&drawn(miss), 0.010).unwrap_err();
        assert!((missed - miss).abs() < 1e-9);
        let open = chain(&drawn(miss), false, 0.2, Side::Centre, "w").unwrap();
        assert_eq!(rooms(&open).len(), 0);
    }
}

#[test]
fn v12_a_line_without_length_is_refused() {
    let p = [[0.0, 0.0], [0.0, 0.0], [1.0, 0.0]];
    assert_eq!(
        chain(&p, false, 0.2, Side::Centre, "w").unwrap_err(),
        "core.topology.bad_line"
    );
}
