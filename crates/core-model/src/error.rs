//! Errors: a code and a message a person can act on.

use std::fmt;

/// The error codes of the entry point (specification section 5).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub enum ErrorCode {
    /// No command of that name.
    UnknownCommand,
    /// No object with that identity.
    UnknownIdentity,
    /// The identity is in use, or was used before.
    DuplicateIdentity,
    /// An argument is missing, of the wrong type or out of range.
    InvalidArgument,
    /// An outline is not valid, or the geometry cannot be computed.
    InvalidGeometry,
    /// The parent cannot hold an object of that kind.
    WrongParent,
    /// Nothing to undo.
    NothingToUndo,
    /// Nothing to redo.
    NothingToRedo,
    /// The format version of the command is not known.
    UnsupportedFormatVersion,
    /// A drawing does not say its unit of length, and none was given (B0.5). Ask the person.
    UnitsNeeded,
    /// The bytes given are not a drawing the reader understands (B0.5).
    UnreadableFile,
}

impl ErrorCode {
    /// The code's name, as it crosses the boundary.
    #[must_use]
    pub fn as_str(self) -> &'static str {
        match self {
            Self::UnknownCommand => "UnknownCommand",
            Self::UnknownIdentity => "UnknownIdentity",
            Self::DuplicateIdentity => "DuplicateIdentity",
            Self::InvalidArgument => "InvalidArgument",
            Self::InvalidGeometry => "InvalidGeometry",
            Self::WrongParent => "WrongParent",
            Self::NothingToUndo => "NothingToUndo",
            Self::NothingToRedo => "NothingToRedo",
            Self::UnsupportedFormatVersion => "UnsupportedFormatVersion",
            Self::UnitsNeeded => "UnitsNeeded",
            Self::UnreadableFile => "UnreadableFile",
        }
    }
}

/// An error: a code and a message a person can act on.
#[derive(Debug, Clone, PartialEq)]
pub struct ModelError {
    /// The code.
    pub code: ErrorCode,
    /// What is wrong, in plain words.
    pub message: String,
    /// The module's own code, `<module>.<error>` (plan 14), such as
    /// `core.catalogue.wrong_type`, where the module gives one.
    pub module_code: Option<&'static str>,
    /// The numbers behind the message, when a screen may need to write them in other units
    /// (B0.18, D-127 item 2), such as `{"quantity": "length", "value": 120, "above": 0,
    /// "at_most": 100}` in metres. `None` for most errors.
    pub detail: Option<serde_json::Value>,
}

impl ModelError {
    /// An error with `code` and `message`.
    pub fn new(code: ErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
            module_code: None,
            detail: None,
        }
    }

    /// The same error, carrying the module's own code `<module>.<error>`.
    #[must_use]
    pub fn with_module_code(mut self, module_code: &'static str) -> Self {
        self.module_code = Some(module_code);
        self
    }

    /// The same error, carrying the numbers behind its message.
    #[must_use]
    pub fn with_detail(mut self, detail: serde_json::Value) -> Self {
        self.detail = Some(detail);
        self
    }
}

impl fmt::Display for ModelError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}: {}", self.code.as_str(), self.message)
    }
}

impl std::error::Error for ModelError {}

/// Shorthand for an `InvalidArgument` error.
pub(crate) fn invalid(message: impl Into<String>) -> ModelError {
    ModelError::new(ErrorCode::InvalidArgument, message)
}
