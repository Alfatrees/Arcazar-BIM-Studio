//! The straight distance between two places (B0.20), against closed forms on the WGS84
//! ellipsoid: a = 6,378,137 m, b = a (1 - 1/298.257223563) = 6,356,752.3142 m.

use geom2d::ErrorCode;
use geom2d::local::{GeoPoint, straight_distance};

fn d(a: (f64, f64), b: (f64, f64)) -> f64 {
    straight_distance(GeoPoint::new(a.0, a.1), GeoPoint::new(b.0, b.1)).unwrap()
}

#[test]
fn along_the_equator_it_is_a_chord_of_the_circle() {
    // 2 a sin(0.5 degrees) = 111,318.0781 m.
    let chord = 2.0 * 6_378_137.0 * 0.5_f64.to_radians().sin();
    assert!((d((0.0, 80.0), (0.0, 81.0)) - chord).abs() < 1e-6);
    assert_eq!(d((26.85, 80.95), (26.85, 80.95)), 0.0);
}

#[test]
fn from_the_equator_to_the_pole_it_is_the_hypotenuse_of_the_half_axes() {
    let b = 6_378_137.0 * (1.0 - 1.0 / 298.257_223_563);
    let expected = (6_378_137.0_f64 * 6_378_137.0 + b * b).sqrt();
    assert!((d((0.0, 0.0), (90.0, 0.0)) - expected).abs() < 1e-6);
}

#[test]
fn a_place_that_is_none_is_refused() {
    let good = GeoPoint::new(0.0, 0.0);
    let code = |p| straight_distance(good, p).unwrap_err().code;
    assert_eq!(code(GeoPoint::new(91.0, 0.0)), ErrorCode::Unsupported);
    assert_eq!(code(GeoPoint::new(f64::NAN, 0.0)), ErrorCode::NotFinite);
}
