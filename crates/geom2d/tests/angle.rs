//! B0.14 T3 (R7, D-133 note on Q2): an angle below `ANGLE` is no turn. It moves a point
//! 1 km from the turning point by `ANGLE` × 1,000 m = 1e-9 m, a thousandth of `LENGTH`, so a
//! grid turned by less is read as not turned, as `1e-12` was before.

use geom2d::tolerance::{ANGLE, LENGTH};

#[test]
fn an_angle_below_the_tolerance_moves_a_point_a_kilometre_away_by_less_than_the_length_tolerance() {
    let reach = 1_000.0;
    assert!(
        ANGLE * reach < LENGTH / 100.0,
        "{} m at 1 km",
        ANGLE * reach
    );
    assert_eq!(ANGLE, 1e-12);
}
