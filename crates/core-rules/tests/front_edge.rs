//! V1 and V2 of B0.22 (R1, R2): no envelope without an edge facing the road, and the roles
//! proposed from the edges that have a road. Values worked by hand beside each test.

mod common;
use common::*;
use core_rules::Role::{Front, Rear, Side};
use core_rules::{Role, Site, propose_roles};

/// A site with these corners; each edge's role and road width.
fn site(corners: &[(f64, f64)], edges: &[(Role, Option<f64>)]) -> Site {
    let mut s = f2(None);
    s.outline = corners.iter().map(|&(x, y)| [x, y, 0.0]).collect();
    s.edges = edges.iter().map(|&(r, w)| edge(r, w)).collect();
    s.area_class = Some(core_rules::AreaClass::BuiltUp);
    s.building_height = Some(9.0);
    s
}

const F2: [(f64, f64); 4] = [(0.0, 0.0), (30.0, 0.0), (30.0, 40.0), (0.0, 40.0)];
const HOUSE: &str = "residential-plotted-single-unit";

#[test]
fn b022_v1_no_front_gives_no_envelope() {
    // Four sides gave (30 - 3) × (40 - 3) = 999 m². There is no front setback in it.
    let s = site(&F2, &[(Side, None); 4]);
    let e = core_rules::envelope(&up(HOUSE), &s).unwrap_err();
    assert_eq!(e.code, "core.rules.front_needed");
    assert_eq!(
        e.message,
        "Mark the edge that faces the road, then the buildable area can be worked out"
    );
    let c = core_rules::check(&up(HOUSE), &s, &[]);
    assert_eq!(c.envelope_reason, Some(e.clone()));
    // A rear alone does not help: it gave 877.5 m².
    let s = site(
        &F2,
        &[(Side, None), (Side, None), (Rear, None), (Side, None)],
    );
    assert_eq!(core_rules::envelope(&up(HOUSE), &s).unwrap_err(), e);
}

#[test]
fn b022_v1_with_a_front_the_house_agrees_with_hand() {
    // 1,200 m²: front 6, rear 6, sides 1.5 (clause 3.2.4.1).
    let mut s = site(
        &F2,
        &[
            (Front, Some(12.0)),
            (Side, None),
            (Side, None),
            (Side, None),
        ],
    );
    // Front only: 27 × (40 - 6 - 1.5) = 877.5.
    let a = |s: &Site| core_rules::envelope(&up(HOUSE), s).unwrap().area;
    close("front only", 877.5, a(&s), 1e-6);
    // Front and rear: 27 × (40 - 12) = 756.
    s.edges[2].role = Rear;
    close("front and rear", 756.0, a(&s), 1e-6);
}

#[test]
fn b022_v2_a_rectangle() {
    let s = site(
        &F2,
        &[(Side, None), (Front, None), (Side, None), (Side, None)],
    );
    assert_eq!(propose_roles(&s), [Side, Front, Side, Rear]);
    // A road width alone is enough.
    let s = site(
        &F2,
        &[(Side, Some(9.0)), (Side, None), (Side, None), (Side, None)],
    );
    assert_eq!(propose_roles(&s), [Front, Side, Rear, Side]);
}

#[test]
fn b022_v2_nothing_known_nothing_proposed() {
    let s = site(
        &F2,
        &[(Side, None), (Side, None), (Rear, None), (Side, None)],
    );
    assert_eq!(propose_roles(&s), [Side, Side, Rear, Side]);
}

#[test]
fn b022_v2_a_corner_plot_has_two_fronts() {
    // Roads on edge 0 (30 m) and edge 1 (40 m): both fronts. The longest is edge 1, so the
    // rear is edge 3 and edge 2 is a side.
    let s = site(
        &F2,
        &[
            (Front, Some(12.0)),
            (Side, Some(9.0)),
            (Side, None),
            (Side, None),
        ],
    );
    assert_eq!(propose_roles(&s), [Front, Front, Side, Rear]);
    // An edge already marked rear that has a road becomes a front.
    let s = site(
        &F2,
        &[
            (Side, None),
            (Front, Some(9.0)),
            (Side, None),
            (Rear, Some(6.0)),
        ],
    );
    assert_eq!(propose_roles(&s), [Side, Front, Side, Front]);
}

#[test]
fn b022_v2_a_plot_with_roads_on_both_ends_has_no_rear() {
    let s = site(
        &F2,
        &[
            (Front, Some(12.0)),
            (Side, None),
            (Side, Some(9.0)),
            (Side, None),
        ],
    );
    assert_eq!(propose_roles(&s), [Front, Side, Front, Side]);
}

#[test]
fn b022_v2_an_l_shape_and_a_rear_in_two_pieces() {
    // Edges 2 and 4 both face away from the front.
    let l = [
        (0.0, 0.0),
        (20.0, 0.0),
        (20.0, 12.0),
        (10.0, 12.0),
        (10.0, 30.0),
        (0.0, 30.0),
    ];
    let mut roles = [(Side, None); 6];
    roles[0] = (Front, Some(9.0));
    assert_eq!(
        propose_roles(&site(&l, &roles)),
        [Front, Side, Rear, Side, Rear, Side]
    );
    let two = [
        (0.0, 0.0),
        (30.0, 0.0),
        (30.0, 40.0),
        (14.0, 40.0),
        (0.0, 40.0),
    ];
    let mut roles = [(Side, None); 5];
    roles[0] = (Front, None);
    assert_eq!(
        propose_roles(&site(&two, &roles)),
        [Front, Side, Rear, Rear, Side]
    );
}

#[test]
fn b022_v2_a_triangle() {
    // Front along y = 0. Edge 1 runs (-5, 20), edge 2 runs (-15, -20): edge 2 is the more
    // nearly opposite (cosine -15/25 = -0.6 against -5/20.6 = -0.24).
    let t = [(0.0, 0.0), (20.0, 0.0), (15.0, 20.0)];
    let s = site(&t, &[(Front, Some(9.0)), (Side, None), (Side, None)]);
    assert_eq!(propose_roles(&s), [Front, Side, Rear]);
}

#[test]
fn b022_v2_a_symmetrical_plot_has_one_rear() {
    // Isosceles: edges 1 and 2 are equally opposite and equally long; the first is taken.
    let t = [(0.0, 0.0), (20.0, 0.0), (10.0, 20.0)];
    let s = site(&t, &[(Front, Some(9.0)), (Side, None), (Side, None)]);
    assert_eq!(propose_roles(&s), [Front, Rear, Side]);
}

#[test]
fn b022_v2_a_skewed_rear_in_two_pieces() {
    // The rear runs from (40, 37) to (0, 13), bent by about 2° at (20, 25.5): both pieces are
    // the rear, though neither is quite opposite the front.
    let p = [
        (0.0, 0.0),
        (40.0, 0.0),
        (40.0, 37.0),
        (20.0, 25.5),
        (0.0, 13.0),
    ];
    let mut roles = [(Side, None); 5];
    roles[0] = (Front, Some(9.0));
    assert_eq!(
        propose_roles(&site(&p, &roles)),
        [Front, Side, Rear, Rear, Side]
    );
}

#[test]
fn b022_v2_a_skewed_plot_with_roads_at_both_ends_has_no_rear() {
    // Corners of 65°: the sides lean, but the far end is a front too.
    let p = [(0.0, 0.0), (20.0, 0.0), (32.7, 27.2), (12.7, 27.2)];
    let s = site(
        &p,
        &[
            (Front, Some(9.0)),
            (Side, None),
            (Side, Some(6.0)),
            (Side, None),
        ],
    );
    assert_eq!(propose_roles(&s), [Front, Side, Front, Side]);
}

#[test]
fn b022_v2_a_proposal_accepted_in_part_is_offered_again() {
    // The L-shape with only one of its two rear edges marked.
    let l = [
        (0.0, 0.0),
        (20.0, 0.0),
        (20.0, 12.0),
        (10.0, 12.0),
        (10.0, 30.0),
        (0.0, 30.0),
    ];
    let mut roles = [(Side, None); 6];
    roles[0] = (Front, Some(9.0));
    roles[2] = (Rear, None);
    assert_eq!(
        propose_roles(&site(&l, &roles)),
        [Front, Side, Rear, Side, Rear, Side]
    );
}

#[test]
fn b022_v2_a_role_the_person_set_is_kept() {
    // The person marked edge 1 as the rear; edge 2, the opposite one, is not proposed.
    let s = site(
        &F2,
        &[(Front, Some(9.0)), (Rear, None), (Side, None), (Side, None)],
    );
    assert_eq!(propose_roles(&s), [Front, Rear, Side, Side]);
}

#[test]
fn b027_v3_a_slightly_bent_front_has_one_setback() {
    // The front of a plot of 1,222 m² bends by 4 degrees at half its length and only its first
    // half is marked. Before B0.27 the second half took the side's 1.5 m; now both take 6 m, and
    // the envelope says so.
    let rise = 15.0 * 4.0_f64.to_radians().tan();
    let s = site(
        &[
            (0.0, 0.0),
            (15.0, 0.0),
            (30.0, rise),
            (30.0, 41.0),
            (0.0, 41.0),
        ],
        &[
            (Front, Some(12.0)),
            (Side, None),
            (Side, None),
            (Rear, None),
            (Side, None),
        ],
    );
    let e = core_rules::envelope(&up(HOUSE), &s).unwrap();
    assert_eq!(e.setbacks, [6.0, 6.0, 1.5, 6.0, 1.5]);
    // By hand: x from 1.5 to 28.5 and y from 6 to 35, less the wedge above y = 6 under the bent
    // half's line moved in by 6 m: y = 6 / cos 4 + (x - 15) tan 4, which meets y = 6 at
    // x = 15 - 6 tan 2.
    let base = 13.5 + 6.0 * 2.0_f64.to_radians().tan();
    let wedge = base * base * 4.0_f64.to_radians().tan() / 2.0;
    close("one setback", 27.0 * 29.0 - wedge, e.area, 0.01);
}
