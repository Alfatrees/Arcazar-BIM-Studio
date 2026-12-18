//! The tolerance policy of the whole core (deliverable D3).
//!
//! Every comparison of lengths, areas, positions and angles in the core uses the values here.
//! No other crate defines a tolerance of its own: it asks this module. Units are metres,
//! square metres and radians.

/// Two points closer than this are the same point, in metres.
pub const LENGTH: f64 = 1e-6;

/// Two areas closer than this are equal, for straight-edged shapes, in square metres.
pub const AREA: f64 = 1e-6;

/// An angle smaller than this, in radians, is no turn: it moves a point 1 km away by 1e-9 m,
/// far below [`LENGTH`] (B0.14, R7).
pub const ANGLE: f64 = 1e-12;

/// Largest distance, in metres, between an arc and the chords that replace it before union,
/// difference and intersection. Called the boolean tolerance.
pub const BOOLEAN_SAGITTA: f64 = 1e-4;

/// Default largest distance, in metres, between an arc and the chords drawn for it on the
/// screen. The caller may ask for another value.
pub const DISPLAY_SAGITTA: f64 = 1e-3;

/// Display data is single precision (B0.5): within 1 km of the origin a coordinate holds
/// to 6.1e-5 m. Display positions are compared with model values within this, in metres.
pub const DISPLAY_POSITION: f64 = 1e-4;

/// A mitre corner of an offset may reach this many times the offset distance from the
/// original corner. Beyond it the corner is cut square.
pub const MITRE_LIMIT: f64 = 4.0;

/// Largest distance, in metres, between an arc and its chords when a mitre offset with arcs
/// cannot keep its arcs and falls back to straight edges (D-029).
pub const FALLBACK_SAGITTA: f64 = 1e-5;

/// Largest coordinate accepted, in metres from the origin. A shape further out is refused
/// with [`crate::ErrorCode::Unsupported`]: project coordinates are local, and beyond this the
/// length tolerance would be lost in rounding.
pub const MAX_COORDINATE: f64 = 1e7;

/// Units per metre of the integer grid used by union, difference and intersection: 2^32.
/// One unit is about 2.3e-10 m, so rounding to the grid moves an area by far less than
/// [`AREA`].
pub const GRID_SCALE: f64 = 4_294_967_296.0;

/// An arc whose sagitta is below this, in metres, is treated as a straight edge.
pub const STRAIGHT_SAGITTA: f64 = 1e-9;

/// Most chords one arc may be flattened into. A request that needs more is refused.
pub const MAX_CHORDS_PER_ARC: usize = 1_000_000;

/// Tolerances given to the offset library (cavalier_contours) instead of its defaults, which
/// suit drawings in units near 1 and not metres: positions equal within 1e-9 m, offset
/// distance checked within 1e-8 m, and pieces joined within 1e-8 m.
pub const OFFSET_POSITION_EPS: f64 = 1e-9;
/// See [`OFFSET_POSITION_EPS`].
pub const OFFSET_DISTANCE_EPS: f64 = 1e-8;
/// See [`OFFSET_POSITION_EPS`].
pub const OFFSET_JOIN_EPS: f64 = 1e-8;

/// True when two lengths, in metres, are equal within [`LENGTH`].
#[must_use]
pub fn same_length(a: f64, b: f64) -> bool {
    (a - b).abs() <= LENGTH
}

/// True when two areas, in square metres, are equal within [`AREA`].
#[must_use]
pub fn same_area(a: f64, b: f64) -> bool {
    (a - b).abs() <= AREA
}
