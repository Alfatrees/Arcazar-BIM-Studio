//! Commands as stored, and history entries.

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::id::{Author, BranchId, ProjectId};

/// A command as it crosses the boundary and is stored: name, format version, arguments.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct RawCommand {
    /// The command name, such as `block.add`.
    pub name: String,
    /// The format version of the arguments, from 1.
    pub version: u32,
    /// The arguments, an object.
    pub args: Value,
}

/// The kind of a history entry.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "lowercase")]
pub enum EntryKind {
    /// A command.
    Command,
    /// An undo of the last command still in effect.
    Undo,
    /// A redo of the last undone command.
    Redo,
    /// An audit record: an older entry was read through its upgrade step. It never changes
    /// the model.
    Upgrade,
}

/// One history entry (specification section 5).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Entry {
    /// The project. Set by the server, never by the caller's payload.
    pub project: ProjectId,
    /// The option.
    pub option: BranchId,
    /// Position in the option's history, from 1, with no gaps.
    pub sequence: u64,
    /// Who made the change.
    pub author: Author,
    /// Command, undo, redo or upgrade.
    pub kind: EntryKind,
    /// The command with its format version: for kind `command` as given, for kind
    /// `upgrade` as upgraded. Empty for undo and redo.
    pub command: Option<RawCommand>,
    /// For kind `upgrade`: the sequence of the entry that was upgraded.
    #[serde(default)]
    pub upgrade_of: Option<u64>,
    /// Milliseconds since 1970 in UTC, supplied by the caller.
    pub time: i64,
}
