//! Errors of the readers.

use std::fmt;

/// What went wrong, as a code another program can act on.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum InteropErrorCode {
    /// The bytes are not a drawing this reader understands.
    UnreadableFile,
    /// The drawing does not say its unit of length, and none was given. Ask the person.
    UnitsNeeded,
}

impl InteropErrorCode {
    /// The code as text: `UnreadableFile` or `UnitsNeeded`.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::UnreadableFile => "UnreadableFile",
            Self::UnitsNeeded => "UnitsNeeded",
        }
    }
}

/// An error with a code and a message a person can act on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct InteropError {
    /// The kind of error.
    pub code: InteropErrorCode,
    /// What was wrong, in words.
    pub message: String,
}

impl InteropError {
    /// An error with this code and message.
    #[must_use]
    pub fn new(code: InteropErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}

impl fmt::Display for InteropError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {}", self.code.as_str(), self.message)
    }
}

impl std::error::Error for InteropError {}
