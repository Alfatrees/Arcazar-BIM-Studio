//! Errors of the geometry layer.

use std::fmt;

/// What went wrong, as a code another program can act on.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ErrorCode {
    /// An outline does not close. Reserved for readers of open polylines, such as the DXF
    /// reader of B0.5: an [`crate::Outline`] is always closed, so this layer never returns it.
    NotClosed,
    /// An outline has fewer than three vertices, or two vertices and no arc.
    TooFewVertices,
    /// An outline crosses or touches itself, or two regions of a shape overlap.
    SelfIntersecting,
    /// Two successive vertices are closer than the length tolerance.
    ZeroLengthEdge,
    /// A hole lies outside its outer outline, or touches it.
    HoleOutside,
    /// Two holes overlap, touch, or one lies inside the other.
    HolesOverlap,
    /// A coordinate, bulge, distance or tolerance is not a finite number.
    NotFinite,
    /// A per-edge offset was given a number of distances different from the number of edges.
    EdgeCountMismatch,
    /// The input is valid but this operation does not support it. The message says why.
    Unsupported,
}

/// An error with a code and a message a person can act on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GeomError {
    /// The kind of error.
    pub code: ErrorCode,
    /// What was wrong, in words, naming the outline or edge where possible.
    pub message: String,
}

impl GeomError {
    /// An error with this code and message.
    #[must_use]
    pub fn new(code: ErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}

impl fmt::Display for GeomError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{:?}: {}", self.code, self.message)
    }
}

impl std::error::Error for GeomError {}
