//! The one route to mathematical functions.
//!
//! Plain arithmetic and square roots give the same bits in the native and WebAssembly
//! builds. The standard library's sine, cosine, arctangent and the like do not, because each
//! build uses its platform's library. Every such function in the core is called here, and
//! each calls libm, which is the same Rust code in both builds.

use crate::types::Point2;

/// Sine of an angle in radians.
#[must_use]
pub fn sin(a: f64) -> f64 {
    libm::sin(a)
}

/// Cosine of an angle in radians.
#[must_use]
pub fn cos(a: f64) -> f64 {
    libm::cos(a)
}

/// Arctangent, in radians.
#[must_use]
pub fn atan(a: f64) -> f64 {
    libm::atan(a)
}

/// Angle of the vector `(x, y)` from the x axis, in radians, from −π to π.
#[must_use]
pub fn atan2(y: f64, x: f64) -> f64 {
    libm::atan2(y, x)
}

/// Arccosine, in radians.
#[must_use]
pub fn acos(a: f64) -> f64 {
    libm::acos(a)
}

/// Tangent of an angle in radians.
#[must_use]
pub fn tan(a: f64) -> f64 {
    libm::tan(a)
}

/// Square root. Correctly rounded in every build.
#[must_use]
pub fn sqrt(a: f64) -> f64 {
    libm::sqrt(a)
}

/// π to full double precision.
pub const PI: f64 = std::f64::consts::PI;

/// 2π to full double precision.
pub const TAU: f64 = std::f64::consts::TAU;

/// Difference `a − b`.
#[must_use]
pub fn sub(a: Point2, b: Point2) -> Point2 {
    Point2::new(a.x - b.x, a.y - b.y)
}

/// Sum `a + b`.
#[must_use]
pub fn add(a: Point2, b: Point2) -> Point2 {
    Point2::new(a.x + b.x, a.y + b.y)
}

/// `a` scaled by `k`.
#[must_use]
pub fn scale(a: Point2, k: f64) -> Point2 {
    Point2::new(a.x * k, a.y * k)
}

/// Dot product.
#[must_use]
pub fn dot(a: Point2, b: Point2) -> f64 {
    a.x * b.x + a.y * b.y
}

/// Cross product: positive when `b` turns counter-clockwise from `a`.
#[must_use]
pub fn cross(a: Point2, b: Point2) -> f64 {
    a.x * b.y - a.y * b.x
}

/// The vector turned a quarter turn clockwise: to the right of `a`.
#[must_use]
pub fn right(a: Point2) -> Point2 {
    Point2::new(a.y, -a.x)
}

/// Length of a vector.
#[must_use]
pub fn norm(a: Point2) -> f64 {
    sqrt(a.x * a.x + a.y * a.y)
}

/// Distance between two points, in metres.
#[must_use]
pub fn dist(a: Point2, b: Point2) -> f64 {
    norm(sub(a, b))
}

/// Midpoint of two points.
#[must_use]
pub fn mid(a: Point2, b: Point2) -> Point2 {
    Point2::new((a.x + b.x) / 2.0, (a.y + b.y) / 2.0)
}

/// An angle brought into `[0, 2π)`.
#[must_use]
pub fn wrap_tau(a: f64) -> f64 {
    let r = libm::fmod(a, TAU);
    if r < 0.0 { r + TAU } else { r }
}
