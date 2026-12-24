//! The only module that uses cavalier_contours: offsets that keep arcs.
//!
//! cavalier_contours is generic over its number type. On plain `f64` it would call the
//! platform's sine, cosine and arctangent, which differ between the native and WebAssembly
//! builds. It is given [`Lf`] instead: an `f64` whose every function calls libm. Its
//! tolerances come from [`crate::tolerance`], not its defaults.

use std::cmp::Ordering;
use std::fmt;
use std::num::ParseFloatError;
use std::ops::{Add, Div, Mul, Neg, Rem, Sub};

use cavalier_contours::core::traits::{FuzzyEq, FuzzyOrd, Real};
use cavalier_contours::polyline::{PlineSource, PlineSourceMut, Polyline};
use cavalier_contours::shape_algorithms::{Shape as CShape, ShapeOffsetOptions};
use cavalier_contours::static_aabb2d_index::IndexableNum;
use num_traits::{Bounded, Num, NumCast, One, ToPrimitive, Zero};

use crate::tolerance;
use crate::types::{Shape, Vertex};

/// An `f64` whose mathematical functions all call libm.
#[derive(Clone, Copy, PartialEq, PartialOrd, Default)]
pub(crate) struct Lf(pub f64);

impl fmt::Debug for Lf {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(f)
    }
}

macro_rules! binary {
    ($tr:ident, $f:ident, $op:tt) => {
        impl $tr for Lf {
            type Output = Lf;
            #[inline]
            fn $f(self, o: Lf) -> Lf {
                Lf(self.0 $op o.0)
            }
        }
    };
}
binary!(Add, add, +);
binary!(Sub, sub, -);
binary!(Mul, mul, *);
binary!(Div, div, /);

impl Rem for Lf {
    type Output = Lf;
    #[inline]
    fn rem(self, o: Lf) -> Lf {
        Lf(libm::fmod(self.0, o.0))
    }
}

impl Neg for Lf {
    type Output = Lf;
    #[inline]
    fn neg(self) -> Lf {
        Lf(-self.0)
    }
}

impl Zero for Lf {
    fn zero() -> Self {
        Lf(0.0)
    }
    fn is_zero(&self) -> bool {
        self.0 == 0.0
    }
}

impl One for Lf {
    fn one() -> Self {
        Lf(1.0)
    }
}

impl Num for Lf {
    type FromStrRadixErr = ParseFloatError;
    fn from_str_radix(s: &str, _radix: u32) -> Result<Self, Self::FromStrRadixErr> {
        s.parse().map(Lf)
    }
}

impl ToPrimitive for Lf {
    fn to_i64(&self) -> Option<i64> {
        self.0.to_i64()
    }
    fn to_u64(&self) -> Option<u64> {
        self.0.to_u64()
    }
    fn to_f64(&self) -> Option<f64> {
        Some(self.0)
    }
    fn to_f32(&self) -> Option<f32> {
        self.0.to_f32()
    }
}

impl NumCast for Lf {
    fn from<T: ToPrimitive>(n: T) -> Option<Self> {
        n.to_f64().map(Lf)
    }
}

impl Bounded for Lf {
    fn min_value() -> Self {
        Lf(f64::MIN)
    }
    fn max_value() -> Self {
        Lf(f64::MAX)
    }
}

/// Raises to a whole power by repeated multiplication, the same in every build.
fn powi(mut base: f64, n: i32) -> f64 {
    let mut e = n.unsigned_abs();
    let mut acc = 1.0;
    while e > 0 {
        if e & 1 == 1 {
            acc *= base;
        }
        base *= base;
        e >>= 1;
    }
    if n < 0 { 1.0 / acc } else { acc }
}

impl num_traits::real::Real for Lf {
    fn min_value() -> Self {
        Lf(f64::MIN)
    }
    fn min_positive_value() -> Self {
        Lf(f64::MIN_POSITIVE)
    }
    fn epsilon() -> Self {
        Lf(crate::tolerance::LAST_PLACE)
    }
    fn max_value() -> Self {
        Lf(f64::MAX)
    }
    fn floor(self) -> Self {
        Lf(libm::floor(self.0))
    }
    fn ceil(self) -> Self {
        Lf(libm::ceil(self.0))
    }
    fn round(self) -> Self {
        Lf(libm::round(self.0))
    }
    fn trunc(self) -> Self {
        Lf(libm::trunc(self.0))
    }
    fn fract(self) -> Self {
        Lf(self.0 - libm::trunc(self.0))
    }
    fn abs(self) -> Self {
        Lf(libm::fabs(self.0))
    }
    fn signum(self) -> Self {
        Lf(self.0.signum())
    }
    fn is_sign_positive(self) -> bool {
        self.0.is_sign_positive()
    }
    fn is_sign_negative(self) -> bool {
        self.0.is_sign_negative()
    }
    fn mul_add(self, a: Self, b: Self) -> Self {
        Lf(libm::fma(self.0, a.0, b.0))
    }
    fn recip(self) -> Self {
        Lf(1.0 / self.0)
    }
    fn powi(self, n: i32) -> Self {
        Lf(powi(self.0, n))
    }
    fn powf(self, n: Self) -> Self {
        Lf(libm::pow(self.0, n.0))
    }
    fn sqrt(self) -> Self {
        Lf(libm::sqrt(self.0))
    }
    fn exp(self) -> Self {
        Lf(libm::exp(self.0))
    }
    fn exp2(self) -> Self {
        Lf(libm::exp2(self.0))
    }
    fn ln(self) -> Self {
        Lf(libm::log(self.0))
    }
    fn log(self, base: Self) -> Self {
        Lf(libm::log(self.0) / libm::log(base.0))
    }
    fn log2(self) -> Self {
        Lf(libm::log2(self.0))
    }
    fn log10(self) -> Self {
        Lf(libm::log10(self.0))
    }
    fn to_degrees(self) -> Self {
        Lf(self.0 * (180.0 / std::f64::consts::PI))
    }
    fn to_radians(self) -> Self {
        Lf(self.0 * (std::f64::consts::PI / 180.0))
    }
    fn max(self, o: Self) -> Self {
        Lf(libm::fmax(self.0, o.0))
    }
    fn min(self, o: Self) -> Self {
        Lf(libm::fmin(self.0, o.0))
    }
    fn abs_sub(self, o: Self) -> Self {
        Lf(libm::fdim(self.0, o.0))
    }
    fn cbrt(self) -> Self {
        Lf(libm::cbrt(self.0))
    }
    fn hypot(self, o: Self) -> Self {
        Lf(libm::hypot(self.0, o.0))
    }
    fn sin(self) -> Self {
        Lf(libm::sin(self.0))
    }
    fn cos(self) -> Self {
        Lf(libm::cos(self.0))
    }
    fn tan(self) -> Self {
        Lf(libm::tan(self.0))
    }
    fn asin(self) -> Self {
        Lf(libm::asin(self.0))
    }
    fn acos(self) -> Self {
        Lf(libm::acos(self.0))
    }
    fn atan(self) -> Self {
        Lf(libm::atan(self.0))
    }
    fn atan2(self, o: Self) -> Self {
        Lf(libm::atan2(self.0, o.0))
    }
    fn sin_cos(self) -> (Self, Self) {
        let (s, c) = libm::sincos(self.0);
        (Lf(s), Lf(c))
    }
    fn exp_m1(self) -> Self {
        Lf(libm::expm1(self.0))
    }
    fn ln_1p(self) -> Self {
        Lf(libm::log1p(self.0))
    }
    fn sinh(self) -> Self {
        Lf(libm::sinh(self.0))
    }
    fn cosh(self) -> Self {
        Lf(libm::cosh(self.0))
    }
    fn tanh(self) -> Self {
        Lf(libm::tanh(self.0))
    }
    fn asinh(self) -> Self {
        Lf(libm::asinh(self.0))
    }
    fn acosh(self) -> Self {
        Lf(libm::acosh(self.0))
    }
    fn atanh(self) -> Self {
        Lf(libm::atanh(self.0))
    }
}

impl FuzzyEq for Lf {
    fn fuzzy_epsilon() -> Self {
        Lf(tolerance::OFFSET_FUZZY_EPS)
    }
    fn fuzzy_eq_eps(&self, other: Self, eps: Self) -> bool {
        libm::fabs(self.0 - other.0) < eps.0
    }
    fn fuzzy_eq_zero_eps(&self, eps: Self) -> bool {
        libm::fabs(self.0) < eps.0
    }
}

impl FuzzyOrd for Lf {
    fn fuzzy_gt_eps(&self, other: Self, eps: Self) -> bool {
        self.0 + eps.0 > other.0
    }
    fn fuzzy_lt_eps(&self, other: Self, eps: Self) -> bool {
        self.0 < other.0 + eps.0
    }
}

impl IndexableNum for Lf {
    fn total_cmp(&self, other: &Self) -> Ordering {
        self.0.total_cmp(&other.0)
    }
}

impl Real for Lf {}

/// One closed loop of an offset result: its vertices, and whether it runs counter-clockwise.
pub(crate) struct Loop {
    pub vertices: Vec<Vertex>,
    pub ccw: bool,
}

/// The round offset of a valid, normalised shape by `d` metres, positive outward, as the
/// loops cavalier_contours returns. Every bulge of the input lies within −1 to 1, which is
/// what cavalier_contours needs.
pub(crate) fn round_offset(shape: &Shape, d: f64) -> Vec<Loop> {
    // Work about the shape's own centre, so the tolerances below stay above the resolution
    // of the numbers even far from the origin.
    let Some(b) = crate::measure::bounds(shape) else {
        return Vec::new();
    };
    let (cx, cy) = ((b.min.x + b.max.x) / 2.0, (b.min.y + b.max.y) / 2.0);
    let reach = (b.max.x - cx).max(b.max.y - cy) + d.abs();
    // 64 units in the last place of the largest local coordinate.
    let floor = reach * 64.0 * crate::tolerance::LAST_PLACE;
    let mut plines = Vec::new();
    for region in shape.regions() {
        for o in region.outlines() {
            let mut pl: Polyline<Lf> = Polyline::new_closed();
            for v in o.vertices() {
                pl.add(Lf(v.x - cx), Lf(v.y - cy), Lf(v.bulge));
            }
            plines.push(pl);
        }
    }
    let input = CShape::from_plines(plines);
    let options = ShapeOffsetOptions {
        pos_equal_eps: Lf(tolerance::OFFSET_POSITION_EPS.max(floor)),
        offset_dist_eps: Lf(tolerance::OFFSET_DISTANCE_EPS.max(10.0 * floor)),
        slice_join_eps: Lf(tolerance::OFFSET_JOIN_EPS.max(10.0 * floor)),
    };
    // cavalier_contours offsets a counter-clockwise loop inward for a positive distance.
    let out = input.parallel_offset(Lf(-d), &options);
    let collect = |p: &Polyline<Lf>, ccw: bool| Loop {
        vertices: p
            .iter_vertexes()
            .map(|v| Vertex::new(v.x.0 + cx, v.y.0 + cy, v.bulge.0))
            .collect(),
        ccw,
    };
    let mut loops: Vec<Loop> = out
        .ccw_plines
        .iter()
        .map(|p| collect(&p.polyline, true))
        .collect();
    loops.extend(out.cw_plines.iter().map(|p| collect(&p.polyline, false)));
    loops
}
