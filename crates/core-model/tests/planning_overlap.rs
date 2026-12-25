//! B0.26, `core.planning`: the sixth layout check, two rooms that overlap (backlog 64 and
//! 90), and a moved room with an arc, which snaps by the arc's outermost points too (backlog
//! 66). Not recorded for `core.graph`'s V14: these layouts are not B0.12's.

use core_model::planning::{self, DragHandle, Finding, GridIn, LayoutIn, Severity, SpaceIn};
use core_model::programme::relations;

fn catalogue() -> &'static core_model::catalogue::Catalogue {
    static B: std::sync::OnceLock<core_model::Bundle> = std::sync::OnceLock::new();
    B.get_or_init(core_model::Bundle::standard).catalogue()
}

fn rect(x0: f64, y0: f64, w: f64, d: f64) -> Vec<[f64; 3]> {
    vec![
        [x0, y0, 0.0],
        [x0 + w, y0, 0.0],
        [x0 + w, y0 + d, 0.0],
        [x0, y0 + d, 0.0],
    ]
}

fn space(id: &str, name: &str, outline: Vec<[f64; 3]>) -> SpaceIn {
    SpaceIn {
        id: id.to_string(),
        name: name.to_string(),
        space_type: "bedroom".to_string(),
        outline,
    }
}

fn level(spaces: Vec<SpaceIn>, above: Vec<SpaceIn>) -> LayoutIn {
    LayoutIn {
        spaces,
        below: vec![],
        above,
        footprint: None,
        upper: false,
    }
}

fn overlaps(l: &LayoutIn) -> Vec<Finding> {
    planning::layout_check(catalogue(), l, &relations(&core_model::Model::default()))
        .unwrap()
        .into_iter()
        .filter(|f| f.check == "overlap")
        .collect()
}

#[test]
fn two_rooms_that_overlap_are_a_note_naming_both() {
    // Bedroom 1 is x 0 to 4, y 0 to 3; Bedroom 2 is x 3.5 to 7.5, y 1 to 4. They share x 3.5
    // to 4 and y 1 to 3: 0.5 × 2 = 1 m², centred at (3.75, 2). Bedroom 3 touches Bedroom 1
    // along x = 0 and shares no area.
    let f = overlaps(&level(
        vec![
            space("a", "Bedroom 1", rect(0.0, 0.0, 4.0, 3.0)),
            space("b", "Bedroom 2", rect(3.5, 1.0, 4.0, 3.0)),
            space("c", "Bedroom 3", rect(-4.0, 0.0, 4.0, 3.0)),
        ],
        vec![],
    ));
    assert_eq!(f.len(), 1, "{f:#?}");
    assert_eq!(f[0].code, "core.planning.rooms_overlap");
    assert_eq!(f[0].severity, Severity::Note);
    assert_eq!(f[0].spaces, ["a", "b"]);
    assert_eq!(f[0].message, "Bedroom 1 and Bedroom 2 overlap by 1.00 m²");
    assert!(
        (f[0].point[0] - 3.75).abs() < 1e-6 && (f[0].point[1] - 2.0).abs() < 1e-6,
        "{:?}",
        f[0].point
    );
}

#[test]
fn two_rooms_that_overlap_twice_are_told_at_the_larger_place() {
    // The hall is x 0 to 10, y 0 to 2. The other room is a U whose legs, x 1 to 2 and x 6 to 9,
    // reach down to y 1: they share 1 × 1 and 3 × 1, 4 m² in all. The larger is centred at
    // (7.5, 1.5); the centre of both together, (6, 1.5), is on its edge and in neither leg.
    let u = [
        [1.0, 1.0],
        [2.0, 1.0],
        [2.0, 4.0],
        [6.0, 4.0],
        [6.0, 1.0],
        [9.0, 1.0],
        [9.0, 5.0],
        [1.0, 5.0],
    ];
    let u = u.iter().map(|&[x, y]| [x, y, 0.0]).collect();
    let f = overlaps(&level(
        vec![
            space("a", "Hall", rect(0.0, 0.0, 10.0, 2.0)),
            space("b", "Lounge", u),
        ],
        vec![],
    ));
    assert_eq!(f.len(), 1, "{f:#?}");
    assert_eq!(f[0].message, "Hall and Lounge overlap by 4.00 m²");
    assert!(
        (f[0].point[0] - 7.5).abs() < 1e-6 && (f[0].point[1] - 1.5).abs() < 1e-6,
        "{:?}",
        f[0].point
    );
}

#[test]
fn an_overlap_up_to_0_01_m2_or_on_another_level_is_no_finding() {
    let a = || space("a", "Bedroom 1", rect(0.0, 0.0, 4.0, 3.0));
    let beside = |by: f64| {
        let b = space("b", "Bedroom 2", rect(4.0 - by, 0.0, 4.0, 3.0));
        overlaps(&level(vec![a(), b], vec![])).len()
    };
    // 3 mm × 3 m = 0.009 m² is left alone; 4 mm × 3 m = 0.012 m² is told.
    assert_eq!((beside(0.003), beside(0.004)), (0, 1));
    // The same outline on the level above shares no floor with this one.
    let up = space("u", "Bedroom 4", rect(0.0, 0.0, 4.0, 3.0));
    assert_eq!(overlaps(&level(vec![a()], vec![up])), []);
}

/// `outline` dropped on a grid of 4.2 m bays across and 3.6 m along from (0, 0), with walls
/// of 0.23 m: the faces are 0.115 m off each line, so across at x 8.285 and 8.515, along at
/// y 7.085 and 7.315.
fn moved(outline: &[[f64; 3]]) -> Vec<[f64; 3]> {
    let g = GridIn::new([0.0, 0.0], vec![4.2; 3], vec![3.6; 3]);
    planning::snap_move(
        catalogue(),
        &level(vec![], vec![]),
        Some(&g),
        outline,
        &DragHandle::Move,
        0.23,
        None,
    )
    .unwrap()
}

fn lands(outline: &[[f64; 3]], dx: f64, dy: f64) {
    for (g, w) in moved(outline).iter().zip(outline) {
        assert!(
            (g[0] - w[0] - dx).abs() < 1e-9 && (g[1] - w[1] - dy).abs() < 1e-9 && g[2] == w[2],
            "{g:?} is not {w:?} moved by ({dx}, {dy})"
        );
    }
}

#[test]
fn a_moved_room_snaps_by_the_outermost_point_of_its_arc() {
    // The room x 5 to 7.5, y 4.5 to 6.5 is over 0.3 m from every face, so its corners snap
    // nowhere. Its east side as a half circle of radius 1 m reaches x = 8.5, 0.015 m short
    // of the face at 8.515: the room moves 0.015 m east.
    let mut east = rect(5.0, 4.5, 2.5, 2.0);
    east[1][2] = 1.0;
    lands(&east, 0.015, 0.0);
    // Its north side as an arc 0.5 m high (bulge 0.5 / 1.25 = 0.4) reaches y = 7, 0.085 m
    // short of the face at 7.085. The same room drawn clockwise (bulge −0.4) lands the same.
    let mut north = rect(5.0, 4.5, 2.5, 2.0);
    north[2][2] = 0.4;
    lands(&north, 0.0, 0.085);
    let clockwise = [
        [5.0, 6.5, -0.4],
        [7.5, 6.5, 0.0],
        [7.5, 4.5, 0.0],
        [5.0, 4.5, 0.0],
    ];
    lands(&clockwise, 0.0, 0.085);
}

#[test]
fn an_arc_bowing_into_the_room_offers_no_point() {
    // The north side bows in by 0.8 m to y = 7.2 (bulge −0.8 / 1.25 = −0.64) between corners
    // at y = 8, 0.685 m from the nearest face, 7.315: the room's outside is its corners, so
    // it stays, though the arc's middle is 0.115 m from two faces.
    let mut inward = rect(5.0, 4.5, 2.5, 3.5);
    inward[2][2] = -0.64;
    lands(&inward, 0.0, 0.0);
}
