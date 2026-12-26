//! Our own 2D geometry interface (B0.2).
//!
//! Units are metres and radians. Coordinates are 64-bit floating-point numbers.
//! Counter-clockwise is the positive direction. Every tolerance comes from [`tolerance`].
//!
//! The third-party libraries are used only inside this crate, each from one module:
//! i_overlay for union, difference and intersection, cavalier_contours for offsets that keep
//! arcs, and earcut for triangles. Mathematical functions go through libm, so the native and
//! WebAssembly builds give the same bits.
//!
//! No function panics on any input. Bad input gives a [`GeomError`] with a code and a message.

mod arc;
mod boolean;
mod contain;
mod error;
mod flatten;
mod intersect;
mod lib_cavalier;
mod lib_earcut;
mod lib_overlay;
pub mod local;
pub mod math;
mod measure;
mod normalise;
mod offset;
mod offset_per_edge;
mod polyline;
mod sides;
pub mod survey;
pub mod tolerance;
mod triangulate;
mod types;
mod units;
mod validate;

#[cfg(feature = "testkit")]
pub mod testkit;
#[cfg(feature = "testkit")]
pub mod testkit_bytes;

pub use arc::{Arc, Edge};
pub use boolean::{difference, intersection, union};
pub use contain::{contains_point, contains_shape, distance};
pub use error::{ErrorCode, GeomError};
pub use flatten::flatten;
pub use measure::{area, bounds, centroid, perimeter, shared_boundary};
pub use normalise::normalise;
pub use offset::offset;
pub use offset_per_edge::{MAX_PIECES, offset_per_edge};
pub use polyline::{MAX_ARCS, Polyline, offset_polyline};
pub use sides::{
    Bend, ByHand, SIDE_LIMIT, Side, near_bends, setback, side_distances, sides, sides_by_hand,
};
pub use triangulate::triangulate;
pub use types::{Bounds, Containment, Join, Mesh2, Outline, Point2, Region, Shape, Vertex};
pub use units::LengthUnit;
pub use validate::validate;
