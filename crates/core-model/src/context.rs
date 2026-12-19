//! What comes with a command besides its arguments: who sends it, when, on which state, and
//! the sender's identity for it (B0.14, R13, R29).

use crate::entry::Base;
use crate::id::Author;

/// The circumstances of one command, undo or redo.
#[derive(Debug, Clone, PartialEq)]
pub struct Context {
    pub(crate) author: Author,
    pub(crate) time: i64,
    pub(crate) client: Option<String>,
    pub(crate) base: Option<Base>,
    pub(crate) group: Option<String>,
}

impl Context {
    /// A change by `author` at `time`, milliseconds since 1970 in UTC, supplied by the
    /// caller: the core reads no clock.
    #[must_use]
    pub fn new(author: Author, time: i64) -> Self {
        Self {
            author,
            time,
            client: None,
            base: None,
            group: None,
        }
    }

    /// The sender's identity for this change, 32 lower-case hex digits: a second sending
    /// with the same identity returns the first result (R13).
    #[must_use]
    pub fn client(mut self, id: &str) -> Self {
        self.client = Some(id.to_string());
        self
    }

    /// The state the change was made on: the epoch and sequence the sender last saw.
    #[must_use]
    pub fn base(mut self, epoch: u64, sequence: u64) -> Self {
        self.base = Some(Base { epoch, sequence });
        self
    }

    /// The group the change is undone with, 32 lower-case hex digits: undoing one undoes
    /// the run of the actor's latest changes that share it, whole or not at all (R28).
    #[must_use]
    pub fn group(mut self, id: &str) -> Self {
        self.group = Some(id.to_string());
        self
    }

    /// The state the change was made on, if given.
    #[must_use]
    pub fn made_on(&self) -> Option<Base> {
        self.base
    }

    /// Who sends it.
    #[must_use]
    pub fn author(&self) -> &Author {
        &self.author
    }
}
