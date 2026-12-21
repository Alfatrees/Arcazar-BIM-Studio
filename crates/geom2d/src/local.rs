//! Local metric coordinates at a site pin (B0.5, D-043 item 5).
//!
//! The site's grid is the plane touching the WGS84 ellipsoid at the pin: x to the east and
//! y to the north, in metres, with the origin at the pin. A place is taken to the plane by
//! geodetic → earth-centred (ECEF) → east, north, up (ENU) coordinates, keeping east and
//! north. Every place is on the ellipsoid (height 0). The way back is solved by Newton
//! iteration. At 2 km from the pin, distances in the plane differ from the geodesic by about
//! 2 parts in 100 million.

use crate::error::{ErrorCode, GeomError};
use crate::math;
use crate::types::Point2;

/// A place on the WGS84 ellipsoid: latitude and longitude in degrees, the geographic
/// convention. North and east are positive.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct GeoPoint {
    /// Degrees north of the equator, −90 to 90.
    pub latitude: f64,
    /// Degrees east of Greenwich, −180 to 180.
    pub longitude: f64,
}

impl GeoPoint {
    /// The place at this latitude and longitude, in degrees.
    #[must_use]
    pub const fn new(latitude: f64, longitude: f64) -> Self {
        Self {
            latitude,
            longitude,
        }
    }
}

/// The largest latitude of a pin, north or south, in degrees. Nearer the poles the east
/// direction turns too fast for a site grid.
pub const MAX_PIN_LATITUDE: f64 = 85.0;

/// The largest straight-line distance, in metres, from the pin to a place converted either
/// way: 100 km, the model's coordinate limit. A site is far smaller.
pub const MAX_LOCAL_DISTANCE: f64 = 100_000.0;

/// WGS84 semi-major axis, metres.
const A: f64 = 6_378_137.0;
/// WGS84 flattening.
const F: f64 = 1.0 / 298.257_223_563;
/// First eccentricity squared, f (2 − f).
const E2: f64 = F * (2.0 - F);
/// The way back stops once its place converts to within this of the target, metres.
const NEWTON_STOP: f64 = 1e-9;
/// The way back fails if its place converts further than this from the target, metres:
/// 0.01 mm, ten times inside the promised 0.1 mm.
const NEWTON_FAIL: f64 = 1e-5;
/// Most Newton steps. Two or three are enough within 100 km.
const NEWTON_STEPS: usize = 20;

/// The pin as an earth-centred point, and the unit vectors east and north there.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Enu {
    origin: [f64; 3],
    east: [f64; 3],
    north: [f64; 3],
}

impl Enu {
    fn local(&self, p: [f64; 3]) -> Point2 {
        let d = sub(p, self.origin);
        Point2::new(dot(d, self.east), dot(d, self.north))
    }
}

/// The local grid of one site pin.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct LocalFrame {
    pin: GeoPoint,
    enu: Enu,
}

/// Checks a latitude and longitude: finite, latitude within `max_latitude` degrees of the
/// equator, longitude within 180.
fn check(place: GeoPoint, max_latitude: f64) -> Result<(), GeomError> {
    if !place.latitude.is_finite() || !place.longitude.is_finite() {
        return Err(GeomError::new(
            ErrorCode::NotFinite,
            format!(
                "latitude {} and longitude {} must be finite numbers",
                place.latitude, place.longitude
            ),
        ));
    }
    if place.latitude.abs() > max_latitude || place.longitude.abs() > 180.0 {
        return Err(GeomError::new(
            ErrorCode::Unsupported,
            format!(
                "latitude {} must be within {max_latitude} degrees of the equator, and longitude {} within 180",
                place.latitude, place.longitude
            ),
        ));
    }
    Ok(())
}

/// The earth-centred coordinates, metres, of the point on the ellipsoid at this latitude
/// and longitude, in radians.
fn ecef(lat: f64, lon: f64) -> [f64; 3] {
    let (sp, cp) = (math::sin(lat), math::cos(lat));
    let n = A / math::sqrt(1.0 - E2 * sp * sp);
    [
        n * cp * math::cos(lon),
        n * cp * math::sin(lon),
        n * (1.0 - E2) * sp,
    ]
}

fn dot(a: [f64; 3], b: [f64; 3]) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

fn sub(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

fn far() -> GeomError {
    GeomError::new(
        ErrorCode::Unsupported,
        format!(
            "the point is more than {MAX_LOCAL_DISTANCE} m from the site pin; a site grid does not reach that far"
        ),
    )
}

/// The straight-line distance in metres between two places on the ellipsoid. It is shorter than
/// the way along the ground by about 1 part in 100,000 at 100 km.
///
/// # Errors
///
/// `NotFinite` or `Unsupported` for a place that is not a valid latitude and longitude.
pub fn straight_distance(a: GeoPoint, b: GeoPoint) -> Result<f64, GeomError> {
    let at = |p: GeoPoint| -> Result<[f64; 3], GeomError> {
        check(p, 90.0)?;
        Ok(ecef(p.latitude.to_radians(), p.longitude.to_radians()))
    };
    let d = sub(at(a)?, at(b)?);
    Ok(math::sqrt(dot(d, d)))
}

impl LocalFrame {
    /// The grid with its origin at `pin`.
    ///
    /// # Errors
    ///
    /// `NotFinite` for a coordinate that is not a finite number; `Unsupported` for a
    /// longitude outside −180 to 180 or a latitude beyond [`MAX_PIN_LATITUDE`].
    pub fn new(pin: GeoPoint) -> Result<Self, GeomError> {
        check(pin, MAX_PIN_LATITUDE)?;
        let (lat, lon) = (pin.latitude.to_radians(), pin.longitude.to_radians());
        let (sp, cp) = (math::sin(lat), math::cos(lat));
        let (sl, cl) = (math::sin(lon), math::cos(lon));
        Ok(Self {
            pin,
            enu: Enu {
                origin: ecef(lat, lon),
                east: [-sl, cl, 0.0],
                north: [-sp * cl, -sp * sl, cp],
            },
        })
    }

    /// The pin.
    #[must_use]
    pub fn pin(&self) -> GeoPoint {
        self.pin
    }

    /// The local coordinates of a place, in metres: x east, y north.
    ///
    /// # Errors
    ///
    /// `NotFinite` or `Unsupported` for a place that is not a valid latitude and longitude,
    /// and `Unsupported` for one further than [`MAX_LOCAL_DISTANCE`] from the pin in a
    /// straight line.
    pub fn to_local(&self, place: GeoPoint) -> Result<Point2, GeomError> {
        check(place, 90.0)?;
        let p = ecef(place.latitude.to_radians(), place.longitude.to_radians());
        let d = sub(p, self.enu.origin);
        if math::sqrt(dot(d, d)) > MAX_LOCAL_DISTANCE {
            return Err(far());
        }
        Ok(self.enu.local(p))
    }

    /// The place at local coordinates `p`, in metres. Inverse of [`LocalFrame::to_local`]:
    /// converting back gives `p` within 0.1 mm.
    ///
    /// # Errors
    ///
    /// `NotFinite` for a coordinate that is not finite; `Unsupported` for a point further
    /// than [`MAX_LOCAL_DISTANCE`] from the pin.
    pub fn to_geo(&self, p: Point2) -> Result<GeoPoint, GeomError> {
        if !p.x.is_finite() || !p.y.is_finite() {
            return Err(GeomError::new(
                ErrorCode::NotFinite,
                format!("local point ({}, {}) must be finite numbers", p.x, p.y),
            ));
        }
        if math::norm(p) > MAX_LOCAL_DISTANCE {
            return Err(far());
        }
        // First guess: north by the meridian radius M, east by the parallel's radius N cos φ.
        let lat0 = self.pin.latitude.to_radians();
        let s0 = math::sin(lat0);
        let w0 = 1.0 - E2 * s0 * s0;
        let m0 = A * (1.0 - E2) / (w0 * math::sqrt(w0));
        let n0 = A / math::sqrt(w0);
        let mut lat = lat0 + p.y / m0;
        let mut lon = self.pin.longitude.to_radians() + p.x / (n0 * math::cos(lat0));
        for _ in 0..NEWTON_STEPS {
            let q = self.enu.local(ecef(lat, lon));
            let (rx, ry) = (p.x - q.x, p.y - q.y);
            if math::sqrt(rx * rx + ry * ry) <= NEWTON_STOP {
                break;
            }
            // How the earth-centred point moves with latitude (meridian radius M) and with
            // longitude (N cos φ), seen along east and north at the pin.
            let (sp, cp) = (math::sin(lat), math::cos(lat));
            let (sl, cl) = (math::sin(lon), math::cos(lon));
            let w = 1.0 - E2 * sp * sp;
            let m = A * (1.0 - E2) / (w * math::sqrt(w));
            let n = A / math::sqrt(w);
            let d_lat = [-m * sp * cl, -m * sp * sl, m * cp];
            let d_lon = [-n * cp * sl, n * cp * cl, 0.0];
            let (j11, j12) = (dot(d_lat, self.enu.east), dot(d_lon, self.enu.east));
            let (j21, j22) = (dot(d_lat, self.enu.north), dot(d_lon, self.enu.north));
            let det = j11 * j22 - j12 * j21;
            lat += (j22 * rx - j12 * ry) / det;
            lon += (j11 * ry - j21 * rx) / det;
        }
        let miss = math::dist(p, self.enu.local(ecef(lat, lon)));
        if miss.is_nan() || miss > NEWTON_FAIL {
            return Err(GeomError::new(
                ErrorCode::Unsupported,
                format!(
                    "the place of local point ({}, {}) could not be found to 0.01 mm",
                    p.x, p.y
                ),
            ));
        }
        let lon = math::wrap_tau(lon + math::PI) - math::PI;
        Ok(GeoPoint::new(lat.to_degrees(), lon.to_degrees()))
    }
}
