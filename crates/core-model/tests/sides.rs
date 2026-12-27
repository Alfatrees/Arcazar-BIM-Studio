//! B0.27 V1, V2 and V4 (R1 to R4, R6, R8): the front a person marks, the letters and roles that
//! follow, corrections, a second road, corners split and joined, and old plots left as they are.
//! Every role below was written down from the drawing before the test was run.
#![allow(clippy::disallowed_methods)]

mod common;

use common::{agent, apply, author, empty, raw};
use core_model::sides::{PlotSides, sides};
use core_model::{Context, Role, Session};
use serde_json::{Value, json};

type Pt = (f64, f64);

fn plot(p: &[Pt]) -> Value {
    let outline: Vec<_> = p.iter().map(|&(x, y)| [x, y, 0.0]).collect();
    let edges: Vec<_> = p
        .iter()
        .map(|_| json!({"role": "side", "road_width": null}))
        .collect();
    json!({"name": "site.set_plot", "version": 1, "args": {"outline": outline, "edges": edges}})
}

fn front(edge: usize, road: Option<f64>) -> Value {
    json!({"name": "site.set_front", "version": 1, "args": {"edge": edge, "road_width": road}})
}

fn side(edge: usize, role: Option<&str>, road: Option<f64>) -> Value {
    json!({"name": "site.set_side", "version": 1,
           "args": {"edge": edge, "role": role, "road_width": road}})
}

fn bend(vertex: usize, joined: Option<bool>) -> Value {
    json!({"name": "site.set_bend", "version": 1, "args": {"vertex": vertex, "joined": joined}})
}

/// A project with this plot and these commands after it.
fn with(p: &[Pt], commands: &[Value]) -> Session {
    let mut s = empty();
    apply(&mut s, &plot(p), 1);
    for (i, c) in commands.iter().enumerate() {
        apply(&mut s, c, 2 + i as i64);
    }
    s
}

fn read(s: &Session) -> PlotSides {
    sides(s.model())
}

/// `A front, B side, C rear` and on; `?` where the role is not known.
fn said(s: &Session) -> String {
    let all: Vec<String> = read(s)
        .sides
        .iter()
        .map(|x| {
            let role = match x.role {
                Some(Role::Front) => "front",
                Some(Role::Rear) => "rear",
                Some(Role::Side) => "side",
                None => "?",
            };
            format!("{} {role}", x.letter)
        })
        .collect();
    all.join(", ")
}

fn stored(s: &Session) -> Vec<Role> {
    let p = s.model().site.plot.as_ref().unwrap();
    p.edges.iter().map(|e| e.role).collect()
}

fn refused(s: &mut Session, c: &Value, who: core_model::Author) -> core_model::ModelError {
    let before = s.state_hash();
    let e = s
        .apply(raw(c), &Context::new(who, 99))
        .expect_err("refused");
    assert_eq!(s.state_hash(), before, "a refused command changes nothing");
    e
}

const F2: [Pt; 4] = [(0.0, 0.0), (30.0, 0.0), (30.0, 40.0), (0.0, 40.0)];
const FIVE: [Pt; 5] = [
    (0.0, 0.0),
    (20.0, 0.0),
    (24.0, 15.0),
    (18.0, 30.0),
    (0.0, 27.0),
];
const NINE: [Pt; 9] = [
    (0.0, 0.0),
    (30.0, 0.0),
    (36.0, 8.0),
    (36.0, 22.0),
    (28.0, 30.0),
    (12.0, 31.0),
    (4.0, 28.0),
    (-3.0, 20.0),
    (-5.0, 9.0),
];

#[test]
fn b027_v1_letters_begin_at_the_front_and_go_one_way_on_every_heading() {
    for (p, want) in [
        (&F2[..], "A front, B side, C rear, D side"),
        (&FIVE[..], "A front, B side, C side, D rear, E side"),
        // D and F look half away; E, the far side, faces the front.
        (
            &NINE[..],
            "A front, B side, C side, D side, E rear, F side, G side, H side, I side",
        ),
    ] {
        let n = p.len();
        for step in 0..24 {
            let (sin, cos) = (f64::from(step) * 15.0).to_radians().sin_cos();
            let q: Vec<Pt> = p
                .iter()
                .map(|&(x, y)| (x * cos - y * sin, x * sin + y * cos))
                .collect();
            let s = with(&q, &[front(0, Some(9.0))]);
            assert_eq!(said(&s), want, "turned {step}");
            let lengths: Vec<f64> = read(&s).sides.iter().map(|x| x.length).collect();
            // Given clockwise, the front is the edge from the second corner to the first.
            let back: Vec<Pt> = q.iter().rev().copied().collect();
            let t = with(&back, &[front(n - 2, Some(9.0))]);
            assert_eq!(said(&t), want, "clockwise, turned {step}");
            for (a, b) in read(&t).sides.iter().zip(&lengths) {
                assert!(
                    (a.length - b).abs() < 1e-9,
                    "{}: {} and {b}",
                    a.letter,
                    a.length
                );
            }
        }
        // Another front: A moves with it.
        let s = with(p, &[front(0, None), front(1, None)]);
        assert_eq!(read(&s).sides[0].edges, [1]);
        assert_eq!(read(&s).sides[0].letter, "A");
    }
}

#[test]
fn b027_v2_the_five_reference_sites_from_their_front_alone() {
    let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../tests/reference-sites");
    let mut seen = 0;
    for entry in std::fs::read_dir(&dir).unwrap() {
        let path = entry.unwrap().path();
        let name = path.file_name().unwrap().to_string_lossy().to_string();
        if !name.starts_with("site-") {
            continue;
        }
        seen += 1;
        let text = std::fs::read_to_string(&path).unwrap();
        let start = text.find("```json").unwrap() + 7;
        let end = start + text[start..].find("```").unwrap();
        let data: Value = serde_json::from_str(&text[start..end]).unwrap();
        let site = &data["site"];
        let p: Vec<Pt> = site["outline"]
            .as_array()
            .unwrap()
            .iter()
            .map(|v| (v[0].as_f64().unwrap(), v[1].as_f64().unwrap()))
            .collect();
        let written: Vec<Role> = site["edges"]
            .as_array()
            .unwrap()
            .iter()
            .map(|e| serde_json::from_value(e["role"].clone()).unwrap())
            .collect();
        // The front, then a second road, as a person would say it. On the corner site the rear is
        // written opposite the longer of its two roads: that one is the front.
        let long = |i: usize| {
            let (a, b) = (p[i], p[(i + 1) % p.len()]);
            (b.0 - a.0).hypot(b.1 - a.1)
        };
        let mut fronts: Vec<usize> = (0..p.len())
            .filter(|&i| written[i] == Role::Front)
            .collect();
        fronts.sort_by(|&a, &b| long(b).total_cmp(&long(a)));
        let road = |i: usize| site["edges"][i]["road_width"].as_f64();
        let mut commands = vec![front(fronts[0], road(fronts[0]))];
        commands.extend(fronts[1..].iter().map(|&i| side(i, Some("front"), road(i))));
        let s = with(&p, &commands);
        assert_eq!(stored(&s), written, "{name}");
        assert!(!read(&s).rear_needed, "{name}");
    }
    assert_eq!(seen, 5);
}

#[test]
fn b027_v2_a_rear_that_is_not_clear_is_not_guessed() {
    // A triangle comes to a point; a plot with a pointed back has two sides that face the front
    // equally.
    let triangle = [(0.0, 0.0), (30.0, 0.0), (12.0, 28.0)];
    let mut s = with(&triangle, &[front(0, Some(9.0))]);
    assert_eq!(said(&s), "A front, B ?, C ?");
    assert!(read(&s).rear_needed && !read(&s).front_needed);
    let sheet: Value = serde_json::from_str(
        &std::fs::read_to_string(format!(
            "{}/../../tests/rules/sheets/TEST-A.json",
            env!("CARGO_MANIFEST_DIR")
        ))
        .unwrap(),
    )
    .unwrap();
    let attach =
        json!({"name": "rules.attach", "version": 1, "args": {"sheet": sheet, "authority": null}});
    apply(&mut s, &attach, 10);
    let r = core_model::rules::results(s.model()).unwrap();
    assert!(r.envelope.is_none(), "no envelope by guessing");
    let why = r.check.envelope_reason.unwrap();
    assert_eq!(why.code, "core.rules.rear_needed");
    assert_eq!(
        why.message,
        "The rear side is not clear on this plot. Mark it."
    );
    // The person says which: the other is a side, and there is an envelope.
    apply(&mut s, &side(1, Some("rear"), None), 11);
    assert_eq!(said(&s), "A front, B rear, C side");
    assert!(
        core_model::rules::results(s.model())
            .unwrap()
            .envelope
            .is_some()
    );
    // Or that there is none.
    let s = with(
        &triangle,
        &[
            front(0, None),
            side(1, Some("side"), None),
            side(2, Some("side"), None),
        ],
    );
    assert_eq!(said(&s), "A front, B side, C side");
    let pointed = [
        (0.0, 0.0),
        (20.0, 0.0),
        (20.0, 20.0),
        (10.0, 30.0),
        (0.0, 20.0),
    ];
    assert_eq!(
        said(&with(&pointed, &[front(0, None)])),
        "A front, B side, C ?, D ?, E side"
    );
}

#[test]
fn b027_v2_roads_on_two_sides() {
    // A corner plot: the second road stands on a side, and the bye-law has a rule for it.
    let s = with(
        &F2,
        &[front(0, Some(12.0)), side(1, Some("side"), Some(9.0))],
    );
    assert_eq!(said(&s), "A front, B side, C rear, D side");
    let b = &read(&s).sides[1];
    assert_eq!((b.road_width, b.worked_out), (Some(9.0), false));
    // A road at the far end: the plot has two fronts and no rear.
    let s = with(
        &F2,
        &[front(0, Some(12.0)), side(2, Some("front"), Some(9.0))],
    );
    assert_eq!(said(&s), "A front, B side, C front, D side");
}

#[test]
fn b027_v2_a_correction_is_kept_undone_and_done_again() {
    let mut s = with(&FIVE, &[front(0, Some(9.0)), side(2, Some("rear"), None)]);
    let corrected = "A front, B side, C rear, D side, E side";
    assert_eq!(said(&s), corrected);
    let c = read(&s).sides[2].clone();
    assert!(!c.worked_out);
    assert_eq!(c.by.as_deref(), Some(author().person.as_str()));
    assert!(
        read(&s).sides[1].worked_out,
        "B was worked out, and says so"
    );
    s.undo(&Context::new(author(), 50)).unwrap();
    assert_eq!(said(&s), "A front, B side, C side, D rear, E side");
    s.redo(&Context::new(author(), 51)).unwrap();
    assert_eq!(said(&s), corrected);
    // The plot moved and turned, or with one corner moved, keeps it.
    let moved: Vec<Pt> = FIVE.iter().map(|&(x, y)| (100.0 - y, 50.0 + x)).collect();
    apply(&mut s, &plot(&moved), 60);
    assert_eq!(said(&s), corrected);
    let mut wider = moved.clone();
    wider[1].1 += 2.0;
    apply(&mut s, &plot(&wider), 61);
    assert_eq!(said(&s), corrected);
    // Drawn again from another corner, the sides are found by their lines.
    let mut again = wider.clone();
    again.rotate_left(2);
    apply(&mut s, &plot(&again), 62);
    assert_eq!(said(&s), corrected);
    // Another plot altogether: nothing is carried over, and the front is asked for again.
    let other: Vec<Pt> = F2.iter().map(|&(x, y)| (x + 900.0, y + 7.0)).collect();
    apply(&mut s, &plot(&other), 63);
    assert!(read(&s).front_needed);
    assert!(s.model().site.plot.as_ref().unwrap().marks.is_none());
    // Back to the role worked out.
    let s = with(
        &FIVE,
        &[
            front(0, None),
            side(2, Some("rear"), None),
            side(2, None, None),
        ],
    );
    assert_eq!(said(&s), "A front, B side, C side, D rear, E side");
}

#[test]
fn b027_v2_corners_split_and_joined_by_hand() {
    // The front bends by 5.4 degrees at (20, 0): two sides, and the bend is shown.
    let rise = 20.0 * 5.4_f64.to_radians().tan();
    let p = [
        (0.0, 0.0),
        (20.0, 0.0),
        (40.0, rise),
        (40.0, 40.0),
        (0.0, 40.0),
    ];
    let mut s = with(&p, &[front(0, Some(9.0))]);
    assert_eq!(read(&s).sides.len(), 5);
    let b = read(&s).bends;
    assert_eq!(
        (b.len(), b[0].vertex, b[0].joined, b[0].by.clone()),
        (1, 1, false, None)
    );
    assert!((b[0].degrees.unwrap() - 5.4).abs() < 1e-9);
    apply(&mut s, &bend(1, Some(true)), 5);
    assert_eq!(said(&s), "A front, B side, C rear, D side");
    assert_eq!(
        stored(&s)[..2],
        [Role::Front, Role::Front],
        "both edges are the front"
    );
    let b = read(&s).bends;
    assert!(b.len() == 1 && b[0].joined && b[0].by.is_some(), "{b:?}");
    apply(&mut s, &bend(1, None), 6);
    assert_eq!(read(&s).sides.len(), 5);
    // A straight side split at a corner on it.
    let p = [
        (0.0, 0.0),
        (30.0, 0.0),
        (30.0, 20.0),
        (30.0, 40.0),
        (0.0, 40.0),
    ];
    let s = with(&p, &[front(0, None), bend(2, Some(false))]);
    assert_eq!(said(&s), "A front, B side, C side, D rear, E side");
}

#[test]
fn b027_v4_an_old_plot_is_not_touched() {
    let old = json!({"name": "site.set_plot", "version": 1, "args": {
        "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
        "edges": [{"role": "front", "road_width": 12.0}, {"role": "side", "road_width": 9.0},
                  {"role": "side", "road_width": null}, {"role": "side", "road_width": null}]}});
    let mut s = empty();
    apply(&mut s, &old, 1);
    let site = serde_json::to_value(&s.model().site).unwrap();
    assert!(
        site["plot"].get("marks").is_none(),
        "nothing new is stored: {site}"
    );
    // The roles are those stored, with no rear, since nobody accepted one.
    assert_eq!(said(&s), "A front, B side, C side, D side");
    assert!(!read(&s).sides[2].worked_out && !read(&s).rear_needed);
    // The first mark takes over what was marked, and works out the rest.
    apply(&mut s, &front(0, Some(12.0)), 2);
    assert_eq!(said(&s), "A front, B side, C rear, D side");
    assert_eq!(read(&s).sides[1].road_width, Some(9.0));
    // The command of before B0.27 still marks an edge on it, for its whole side.
    let edge = json!({"name": "site.set_edge", "version": 1,
                      "args": {"index": 3, "role": "rear", "road_width": null}});
    apply(&mut s, &edge, 3);
    assert_eq!(said(&s), "A front, B side, C side, D rear");
}

#[test]
fn b027_only_a_person_marks_and_what_does_not_exist_is_refused() {
    let mut s = with(&F2, &[]);
    for c in [
        front(0, None),
        side(1, Some("rear"), None),
        bend(1, Some(true)),
    ] {
        let e = refused(&mut s, &c, agent());
        assert_eq!(e.module_code, Some("core.model.sides_need_a_person"), "{e}");
    }
    for c in [
        front(4, None),
        side(9, Some("rear"), None),
        bend(4, Some(true)),
    ] {
        assert!(
            refused(&mut s, &c, author())
                .message
                .contains("does not exist")
        );
    }
    refused(&mut s, &side(1, None, Some(9.0)), author());
    refused(&mut s, &front(0, Some(-1.0)), author());
    let mut s = empty();
    assert!(
        refused(&mut s, &front(0, None), author())
            .message
            .contains("no plot")
    );
}

#[test]
fn b027_v2_the_front_stays_on_its_line_when_the_plot_is_drawn_again() {
    // From the second fresh review: the same land from every start and both ways round.
    let square = [(0.0, 0.0), (20.0, 0.0), (20.0, 20.0), (0.0, 20.0)];
    for p in [&F2[..], &square[..]] {
        let n = p.len();
        for start in 0..n {
            for back in [false, true] {
                let mut again: Vec<Pt> = p.to_vec();
                again.rotate_left(start);
                if back {
                    again.reverse();
                }
                let mut s = with(p, &[front(0, Some(9.0))]);
                if start > 0 || back {
                    apply(&mut s, &plot(&again), 60);
                }
                let a = &read(&s).sides[0];
                assert!(!read(&s).front_needed);
                assert_eq!((a.role, a.road_width), (Some(Role::Front), Some(9.0)));
                assert!(
                    a.at[1].abs() < 1e-9,
                    "{start} {back}: the front is at {:?}",
                    a.at
                );
            }
        }
        // Moved by exactly its own width, it keeps its sides in their order.
        let mut s = with(p, &[front(0, Some(9.0))]);
        let moved: Vec<Pt> = p.iter().map(|&(x, y)| (x + p[1].0, y)).collect();
        apply(&mut s, &plot(&moved), 60);
        assert_eq!(read(&s).sides[0].edges, [0]);
    }
    // A side drawn 1 m further out keeps its second road.
    let mut s = with(
        &F2,
        &[front(0, Some(12.0)), side(1, Some("side"), Some(9.0))],
    );
    let wider = [
        (0.0, 0.0),
        (31.0, 0.0),
        (31.0, 40.0),
        (15.0, 41.0),
        (0.0, 40.0),
    ];
    apply(&mut s, &plot(&wider), 60);
    assert_eq!(read(&s).sides[1].road_width, Some(9.0));
}

#[test]
fn b027_v2_roles_given_with_a_new_plot_stand() {
    let mut s = with(&F2, &[front(0, Some(12.0))]);
    let mut given = plot(&F2);
    given["args"]["edges"][2] = json!({"role": "front", "road_width": 9.0});
    apply(&mut s, &given, 60);
    let a = read(&s).sides[0].clone();
    assert_eq!((a.edges, a.road_width), (vec![2], Some(9.0)));
    // The same roles as before say nothing new: the marks stay, with who made them.
    let mut s = with(&F2, &[front(0, Some(12.0))]);
    let mut same = plot(&F2);
    same["args"]["edges"] =
        serde_json::to_value(&s.model().site.plot.as_ref().unwrap().edges).unwrap();
    for x in same["args"]["outline"].as_array_mut().unwrap() {
        x[0] = json!(x[0].as_f64().unwrap() + 5.0);
    }
    apply(&mut s, &same, 60);
    assert!(read(&s).sides[0].by.is_some());
}

#[test]
fn b027_v2_a_front_taken_back_leaves_the_other_as_the_front() {
    for role in [Some("side"), None] {
        let s = with(
            &F2,
            &[
                front(0, Some(12.0)),
                side(1, Some("front"), Some(9.0)),
                side(0, role, None),
            ],
        );
        assert_eq!(said(&s), "A front, B side, C rear, D side", "{role:?}");
        assert_eq!(read(&s).sides[0].edges, [1]);
    }
}

#[test]
fn b027_v2_a_bent_back_and_a_narrow_triangle_are_asked_about() {
    let up = |a: f64| 15.0 * a.to_radians().tan();
    // The two halves of the back, by their angle to the front.
    for (a, b) in [(0.0, 9.0), (2.0, 12.0), (10.0, 20.0), (-6.5, 5.0)] {
        let p = [
            (0.0, 0.0),
            (30.0, 0.0),
            (30.0, 40.0 + up(a)),
            (15.0, 40.0),
            (0.0, 40.0 - up(b)),
        ];
        let s = with(&p, &[front(0, None)]);
        assert_eq!(said(&s), "A front, B side, C ?, D ?, E side", "{a} and {b}");
    }
    let narrow = [(0.0, 0.0), (10.0, 0.0), (5.0, 40.0)];
    assert_eq!(said(&with(&narrow, &[front(0, None)])), "A front, B ?, C ?");
    // A triangle with its front corner cut off by less than a metre is a triangle still.
    let splay = [(0.0, 0.0), (29.0, 0.0), (29.5, 0.8), (12.0, 28.0)];
    assert!(read(&with(&splay, &[front(0, None)])).rear_needed);
}

#[test]
fn b027_v2_a_rear_of_before_is_nobodys_mark_and_goes_with_its_front() {
    let mut old = plot(&F2);
    old["args"]["edges"] = json!([
        {"role": "front", "road_width": 12.0}, {"role": "side", "road_width": null},
        {"role": "rear", "road_width": null}, {"role": "side", "road_width": null}]);
    let mut s = empty();
    apply(&mut s, &old, 1);
    apply(&mut s, &side(3, Some("side"), Some(6.0)), 2);
    let c = read(&s).sides[2].clone();
    assert_eq!(
        (c.role, c.by, c.worked_out),
        (Some(Role::Rear), None, false)
    );
    apply(&mut s, &side(3, None, None), 3);
    apply(&mut s, &front(1, None), 4);
    assert_eq!(said(&s), "A front, B side, C rear, D side");
    assert_eq!(read(&s).sides[2].edges, [3]);
}

#[test]
fn b027_v2_a_front_joined_with_a_second_road_keeps_its_own_road() {
    let s = with(
        &F2,
        &[
            front(0, Some(12.0)),
            side(1, Some("rear"), Some(9.0)),
            bend(1, Some(true)),
        ],
    );
    let a = &read(&s).sides[0];
    assert_eq!((a.role, a.road_width), (Some(Role::Front), Some(12.0)));
    // A corner nobody decided has nothing to take back.
    let mut s = with(&F2, &[]);
    refused(&mut s, &bend(1, None), author());
}

#[test]
fn b027_v2_marks_made_before_the_front_are_kept_when_the_plot_changes() {
    // From the check of 2026-12-26: a second road and a split, marked before any front.
    let p = [
        (0.0, 0.0),
        (30.0, 0.0),
        (30.0, 20.0),
        (30.0, 40.0),
        (0.0, 40.0),
    ];
    let mut s = with(
        &p,
        &[side(0, Some("side"), Some(9.0)), bend(2, Some(false))],
    );
    let mut wider = p.to_vec();
    wider[4].1 += 2.0;
    apply(&mut s, &plot(&wider), 60);
    let now = read(&s);
    assert!(now.front_needed);
    assert_eq!(now.sides.len(), 5, "the split is kept");
    assert!(now.bends.iter().any(|b| b.vertex == 2 && b.by.is_some()));
    let road: Vec<f64> = now.sides.iter().filter_map(|x| x.road_width).collect();
    assert_eq!(road, [9.0], "the road is kept");
    // Nothing is worked out before there is a front to work it out from.
    assert!(now.sides.iter().all(|x| !x.worked_out));
    // A plot elsewhere is another plot.
    let other: Vec<Pt> = F2.iter().map(|&(x, y)| (x + 900.0, y + 7.0)).collect();
    apply(&mut s, &plot(&other), 61);
    assert!(s.model().site.plot.as_ref().unwrap().marks.is_none());
    // So is the plot next door, which lies at the other side of the edge with the road.
    for back in [false, true] {
        let mut s = with(&F2, &[side(1, Some("side"), Some(9.0))]);
        let mut next = [(30.0, 0.0), (70.0, 0.0), (70.0, 40.0), (30.0, 40.0)];
        if back {
            next.reverse();
        }
        apply(&mut s, &plot(&next), 62);
        assert!(read(&s).sides.iter().all(|x| x.road_width.is_none()));
    }
}

#[test]
fn b027_v4_a_plot_stored_before_the_sides_keeps_its_fingerprint() {
    // The stored form of a plot of before B0.27, written by hand: opened and written again it is
    // the same, letter for letter.
    let old = r#"{"outline":[[0.0,0.0,0.0],[30.0,0.0,0.0],[30.0,40.0,0.0],[0.0,40.0,0.0]],"edges":[{"role":"front","road_width":12.0},{"role":"side","road_width":9.0},{"role":"rear","road_width":null},{"role":"side","road_width":null}]}"#;
    let read: core_model::Plot = serde_json::from_str(old).unwrap();
    assert_eq!(serde_json::to_string(&read).unwrap(), old);
}

/// `plot`, corrected by hand: for each edge, the edges of the plot before that it came from.
fn corrected(p: &[Pt], from: &[&[usize]]) -> Value {
    let mut c = plot(p);
    c["args"]["from_edges"] = json!(from);
    c["version"] = json!(2);
    c
}

/// The role and the road of each edge.
fn roads(s: &Session) -> Vec<(Role, Option<f64>)> {
    let p = s.model().site.plot.as_ref().unwrap();
    p.edges.iter().map(|e| (e.role, e.road_width)).collect()
}

const FRONT: (Role, Option<f64>) = (Role::Front, Some(9.0));
const SIDE: (Role, Option<f64>) = (Role::Side, None);
const REAR: (Role, Option<f64>) = (Role::Rear, None);

/// 30 by 40 m.
const HELD: [Pt; 4] = [(0.0, 0.0), (30.0, 0.0), (30.0, 40.0), (0.0, 40.0)];

#[test]
fn b027_v12_a_front_bent_in_its_middle_stays_the_front_on_both_halves() {
    // Pulled out 1 m the halves turn 3.8 degrees each, 7.6 in all: two sides. Pulled out 3 m each
    // half turns 11.3 degrees and is no longer on the front's old line.
    for out in [1.0, 3.0] {
        let mut s = with(&HELD, &[front(0, Some(9.0))]);
        let bent = [HELD[0], (15.0, -out), HELD[1], HELD[2], HELD[3]];
        apply(
            &mut s,
            &corrected(&bent, &[&[0], &[0], &[1], &[2], &[3]]),
            9,
        );
        assert_eq!(roads(&s), [FRONT, FRONT, SIDE, REAR, SIDE], "{out} m out");
        assert!(!read(&s).front_needed);
    }
}

#[test]
fn b027_v12_a_front_whose_every_corner_moved_stays_the_front() {
    // Turned by 20 degrees, 25 m away and longer.
    let mut s = with(
        &HELD,
        &[front(1, Some(9.0)), side(0, Some("front"), Some(6.0))],
    );
    let (sin, cos) = 20.0_f64.to_radians().sin_cos();
    let moved = HELD.map(|(x, y)| {
        let (x, y) = (x * 1.2, y * 1.1);
        (25.0 + x * cos - y * sin, x * sin + y * cos)
    });
    apply(&mut s, &corrected(&moved, &[&[0], &[1], &[2], &[3]]), 9);
    let second = (Role::Front, Some(6.0));
    assert_eq!(roads(&s)[..2], [second, FRONT]);
    assert_eq!(
        read(&s).sides[0].road_width,
        Some(9.0),
        "letter A stays at the front"
    );
}

#[test]
fn b027_v12_a_corner_taken_out_at_either_end_of_the_front_keeps_it() {
    let five = [
        (0.0, 0.0),
        (30.0, 0.0),
        (36.0, 12.0),
        (30.0, 40.0),
        (0.0, 40.0),
    ];
    let mut s = with(&five, &[front(0, Some(9.0))]);
    let end = [five[0], five[2], five[3], five[4]];
    apply(&mut s, &corrected(&end, &[&[0, 1], &[2], &[3], &[4]]), 9);
    assert_eq!(roads(&s)[0], FRONT);
    let mut s = with(&five, &[front(0, Some(9.0))]);
    let start = [five[1], five[2], five[3], five[4]];
    apply(&mut s, &corrected(&start, &[&[1], &[2], &[3], &[4, 0]]), 9);
    assert_eq!(roads(&s)[3], FRONT);
    assert_eq!(roads(&s).iter().filter(|r| **r == FRONT).count(), 1);
}

#[test]
fn b027_v12_the_front_does_not_pass_to_a_neighbour() {
    // The front is the east side. A corner is added on the south side and the north-east one taken
    // out: as many corners as before, half of them in their old order.
    let mut s = with(&HELD, &[front(1, Some(9.0))]);
    let now = [HELD[0], (15.0, 0.0), HELD[1], HELD[3]];
    apply(&mut s, &corrected(&now, &[&[0], &[0], &[1, 2], &[3]]), 9);
    let found = roads(&s);
    assert_eq!(found[2], FRONT);
    assert!(found[0].0 != Role::Front && found[1].0 != Role::Front);
}

#[test]
fn b027_v12_a_corner_joined_by_hand_stays_joined_where_it_still_is() {
    // The corner at (15, -2) bends 15 degrees and was read as one side by hand.
    let bent = [HELD[0], (15.0, -2.0), HELD[1], HELD[2], HELD[3]];
    let mut s = with(&bent, &[bend(1, Some(true)), front(0, Some(9.0))]);
    let more = [
        HELD[0],
        (15.0, -2.0),
        HELD[1],
        (32.0, 20.0),
        HELD[2],
        HELD[3],
    ];
    apply(
        &mut s,
        &corrected(&more, &[&[0], &[1], &[2], &[2], &[3], &[4]]),
        9,
    );
    assert_eq!(read(&s).sides[0].edges, [0, 1]);
    assert_eq!(roads(&s)[..3], [FRONT, FRONT, SIDE]);
    // Taken out, the decision goes with it.
    apply(
        &mut s,
        &corrected(&HELD, &[&[0, 1], &[2, 3], &[4], &[5]]),
        10,
    );
    assert_eq!(roads(&s), [FRONT, SIDE, REAR, SIDE]);
    assert!(read(&s).bends.is_empty());
}

#[test]
fn b027_v12_a_plot_marked_edge_by_edge_keeps_its_roles_too() {
    let mut c = plot(&HELD);
    c["args"]["edges"][0] = json!({"role": "front", "road_width": 9.0});
    c["args"]["edges"][2] = json!({"role": "rear", "road_width": null});
    let mut s = empty();
    apply(&mut s, &c, 1);
    let bent = [HELD[0], (15.0, -3.0), HELD[1], HELD[2], HELD[3]];
    apply(
        &mut s,
        &corrected(&bent, &[&[0], &[0], &[1], &[2], &[3]]),
        2,
    );
    assert_eq!(roads(&s), [FRONT, FRONT, SIDE, REAR, SIDE]);
    // The corner between the front and the east side taken out: the joined side is the front.
    let cut = [HELD[0], (15.0, -3.0), HELD[2], HELD[3]];
    apply(&mut s, &corrected(&cut, &[&[0], &[1, 2], &[3], &[4]]), 3);
    assert_eq!(roads(&s), [FRONT, FRONT, REAR, SIDE]);
}

#[test]
fn b027_v12_marks_never_pile_up_over_many_corrections() {
    // Each new side is said to come from every old one, ten times: still one mark for a side.
    let mut s = with(
        &HELD,
        &[front(0, Some(9.0)), side(1, Some("side"), Some(6.0))],
    );
    let all: &[usize] = &[0, 1, 2, 3];
    for i in 0..10 {
        apply(&mut s, &corrected(&HELD, &[all, all, all, all]), 9 + i);
    }
    let marks = s.model().site.plot.as_ref().unwrap().marks.clone().unwrap();
    assert_eq!(marks.sides.len(), 4);
}

#[test]
fn b027_v12_edges_that_cannot_be_read_are_refused() {
    let mut s = with(&HELD, &[front(0, None)]);
    let who = author;
    refused(
        &mut s,
        &corrected(&HELD, &[&[0, 0], &[1], &[2], &[3]]),
        who(),
    );
    for from in [&[&[0][..], &[1], &[2]][..], &[&[0], &[1], &[2], &[4]]] {
        refused(&mut s, &corrected(&HELD, from), who());
    }
    let mut early = corrected(&HELD, &[&[0], &[1], &[2], &[3]]);
    early["version"] = json!(1);
    refused(&mut s, &early, who());
    let mut both = corrected(&HELD, &[&[0], &[1], &[2], &[3]]);
    both["args"]["edges"][1] = json!({"role": "front", "road_width": null});
    refused(&mut s, &both, who());
    refused(
        &mut empty(),
        &corrected(&HELD, &[&[0], &[0], &[0], &[0]]),
        who(),
    );
}
