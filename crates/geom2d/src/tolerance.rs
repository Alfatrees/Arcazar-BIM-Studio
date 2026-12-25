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

/// The same library's own comparison of two numbers where it is given no tolerance.
pub const OFFSET_FUZZY_EPS: f64 = 1e-8;

/// An arc within this of a full turn, in radians, is a whole circle and no edge.
pub const FULL_TURN: f64 = 1e-9;

/// The least angle, in radians, that the short chord beside the tip of an arc takes.
pub const ARC_TIP: f64 = 1e-7;

/// Two directions whose cosines to a third are this near point equally far its way.
pub const DIRECTION: f64 = 1e-9;

/// A side whose sine to an edge is under this is level with it: 1 mm in 1,000 km. Turning a plot
/// moves that sine by rounding, about 1e-15 a side, and the sign of that must decide nothing.
pub const LEVEL: f64 = 1e-9;

/// The moment at which moving edges meet is found to this share of the whole move.
pub const EVENT: f64 = 1e-12;

/// The way back from a place on the earth stops once it converts to within this, in metres.
pub const PLACE_STOP: f64 = 1e-9;
/// It fails when it converts further than this from the target, in metres: 0.01 mm, ten times
/// inside the promised 0.1 mm.
pub const PLACE_FAIL: f64 = 1e-5;

/// One unit in the last place of 1.0: how finely a number of this size can be told at all.
pub const LAST_PLACE: f64 = f64::EPSILON;

/// A written figure and a computed one this near are the same figure, in the figure's own unit.
pub const FIGURE: f64 = 1e-9;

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
