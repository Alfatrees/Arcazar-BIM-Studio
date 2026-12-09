//! B0.5 check V3 (R3): local coordinates at a site pin against geodesic distances from an
//! independent library, geographiclib-rs (D-043 item 5).
//!
//! At Lucknow, Delhi and a point at 60° N, places are put at 100 m, 500 m and 2 km from the
//! pin in eight directions by the geodesic "direct" problem. Their local distance from the
//! origin must equal the geodesic distance within 1 part in 10,000, and converting
//! local → geographic → local must return within 1 mm.

use geographiclib_rs::{DirectGeodesic, Geodesic, InverseGeodesic};
use geom2d::local::{GeoPoint, LocalFrame, MAX_LOCAL_DISTANCE};
use geom2d::{ErrorCode, Point2};

/// The three pins of V3.
const PINS: [(&str, f64, f64); 3] = [
    ("Lucknow", 26.8467, 80.9462),
    ("Delhi", 28.6139, 77.2090),
    ("60 N", 60.0, 10.0),
];
const DISTANCES: [f64; 3] = [100.0, 500.0, 2000.0];
/// 1 part in 10,000 (R3).
const RELATIVE: f64 = 1e-4;
/// 1 mm (R3).
const ROUND_TRIP: f64 = 1e-3;

fn geodesic_place(g: &Geodesic, pin: (f64, f64), azimuth: f64, distance: f64) -> GeoPoint {
    let (lat, lon): (f64, f64) = g.direct(pin.0, pin.1, azimuth, distance);
    GeoPoint::new(lat, lon)
}

fn len(p: Point2) -> f64 {
    p.x.hypot(p.y)
}

#[test]
fn local_distance_from_the_pin_agrees_with_the_geodesic() {
    let g = Geodesic::wgs84();
    let mut worst: f64 = 0.0;
    for (name, lat, lon) in PINS {
        let frame = LocalFrame::new(GeoPoint::new(lat, lon)).unwrap();
        for d in DISTANCES {
            for k in 0..8 {
                let azimuth = 45.0 * f64::from(k);
                let place = geodesic_place(&g, (lat, lon), azimuth, d);
                let p = frame.to_local(place).unwrap();
                let rel = (len(p) - d).abs() / d;
                worst = worst.max(rel);
                assert!(
                    rel <= RELATIVE,
                    "{name}, {d} m at {azimuth}°: local {} m, geodesic {d} m, {rel:e} relative",
                    len(p)
                );
                // x is east and y is north: the direction seen from the pin is the azimuth.
                let seen = p.x.atan2(p.y).to_degrees().rem_euclid(360.0);
                let off = ((seen - azimuth + 180.0).rem_euclid(360.0) - 180.0).abs();
                assert!(off < 0.06, "{name}, {d} m at {azimuth}°: seen at {seen}°");
            }
        }
    }
    println!("V3 local vs geodesic, worst relative difference: {worst:e}");
}

#[test]
fn local_distance_between_two_places_agrees_with_the_geodesic() {
    // Two places away from the pin: the grid keeps distances between any two points of
    // the site, not only from the origin.
    let g = Geodesic::wgs84();
    let mut worst: f64 = 0.0;
    for (name, lat, lon) in PINS {
        let frame = LocalFrame::new(GeoPoint::new(lat, lon)).unwrap();
        for k in 0..8 {
            let a_az = 45.0 * f64::from(k);
            let a = geodesic_place(&g, (lat, lon), a_az, 2000.0);
            let b = geodesic_place(&g, (lat, lon), a_az + 100.0, 1500.0);
            let s: f64 = g.inverse(a.latitude, a.longitude, b.latitude, b.longitude);
            let (pa, pb) = (frame.to_local(a).unwrap(), frame.to_local(b).unwrap());
            let local = (pa.x - pb.x).hypot(pa.y - pb.y);
            let rel = (local - s).abs() / s;
            worst = worst.max(rel);
            assert!(
                rel <= RELATIVE,
                "{name}, pair {k}: local {local} m, geodesic {s} m"
            );
        }
    }
    println!("V3 between two places, worst relative difference: {worst:e}");
}

#[test]
fn local_round_trip_returns_within_1_mm() {
    let g = Geodesic::wgs84();
    let mut worst: f64 = 0.0;
    for (name, lat, lon) in PINS {
        let frame = LocalFrame::new(GeoPoint::new(lat, lon)).unwrap();
        for d in DISTANCES {
            for k in 0..8 {
                let azimuth = 45.0 * f64::from(k) + 10.0;
                // local → geographic → local
                let rad = azimuth.to_radians();
                let p = Point2::new(d * rad.sin(), d * rad.cos());
                let place = frame.to_geo(p).unwrap();
                let back = frame.to_local(place).unwrap();
                let e = (back.x - p.x).hypot(back.y - p.y);
                worst = worst.max(e);
                assert!(e <= ROUND_TRIP, "{name}: {p:?} came back as {back:?}");
                // geographic → local → geographic, measured on the ellipsoid
                let start = geodesic_place(&g, (lat, lon), azimuth, d);
                let again = frame.to_geo(frame.to_local(start).unwrap()).unwrap();
                let s: f64 = g.inverse(
                    start.latitude,
                    start.longitude,
                    again.latitude,
                    again.longitude,
                );
                worst = worst.max(s);
                assert!(s <= ROUND_TRIP, "{name}: {start:?} came back {s} m away");
            }
        }
    }
    println!("V3 round trip, worst error: {worst:e} m");
}

#[test]
fn local_origin_is_the_pin() {
    let pin = GeoPoint::new(26.8467, 80.9462);
    let frame = LocalFrame::new(pin).unwrap();
    assert_eq!(frame.pin(), pin);
    let o = frame.to_local(pin).unwrap();
    assert!(len(o) < 1e-9, "{o:?}");
    let back = frame.to_geo(Point2::new(0.0, 0.0)).unwrap();
    assert!((back.latitude - pin.latitude).abs() < 1e-12);
    assert!((back.longitude - pin.longitude).abs() < 1e-12);
}

#[test]
fn local_across_the_date_line() {
    // A pin beside the 180° meridian: a place just across it has longitude −179.99…
    let g = Geodesic::wgs84();
    let frame = LocalFrame::new(GeoPoint::new(-17.0, 179.999)).unwrap();
    let place = geodesic_place(&g, (-17.0, 179.999), 90.0, 500.0);
    assert!(place.longitude < 0.0, "{place:?}");
    let p = frame.to_local(place).unwrap();
    assert!((len(p) - 500.0).abs() <= 500.0 * RELATIVE, "{p:?}");
    let back = frame.to_geo(p).unwrap();
    assert!((-180.0..=180.0).contains(&back.longitude), "{back:?}");
    let s: f64 = g.inverse(
        place.latitude,
        place.longitude,
        back.latitude,
        back.longitude,
    );
    assert!(s <= ROUND_TRIP);
}

#[test]
fn local_refuses_bad_input() {
    let code = |r: Result<LocalFrame, geom2d::GeomError>| r.unwrap_err().code;
    assert_eq!(
        code(LocalFrame::new(GeoPoint::new(f64::NAN, 0.0))),
        ErrorCode::NotFinite
    );
    assert_eq!(
        code(LocalFrame::new(GeoPoint::new(89.0, 0.0))),
        ErrorCode::Unsupported
    );
    assert_eq!(
        code(LocalFrame::new(GeoPoint::new(10.0, 181.0))),
        ErrorCode::Unsupported
    );
    let frame = LocalFrame::new(GeoPoint::new(26.8467, 80.9462)).unwrap();
    assert_eq!(
        frame.to_local(GeoPoint::new(91.0, 0.0)).unwrap_err().code,
        ErrorCode::Unsupported
    );
    // The far side of the earth, and a place beyond the limit.
    assert_eq!(
        frame
            .to_local(GeoPoint::new(-26.8467, -99.0538))
            .unwrap_err()
            .code,
        ErrorCode::Unsupported
    );
    assert_eq!(
        frame
            .to_geo(Point2::new(MAX_LOCAL_DISTANCE * 1.01, 0.0))
            .unwrap_err()
            .code,
        ErrorCode::Unsupported
    );
    assert_eq!(
        frame
            .to_geo(Point2::new(f64::INFINITY, 0.0))
            .unwrap_err()
            .code,
        ErrorCode::NotFinite
    );
}
