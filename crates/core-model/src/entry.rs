//! Commands as stored, and history entries.

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::id::{Author, BranchId, ClientId, GroupId, ProjectId};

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

/// The state a command was made on: the epoch and sequence the sender last saw (B0.14).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Base {
    /// The epoch, from 1.
    pub epoch: u64,
    /// The sequence of the last entry seen; 0 for none.
    pub sequence: u64,
}

/// One history entry (specification section 5; B0.14 R13, R36). It carries its change set,
/// so opening replays it as a fact and plans nothing again (R9).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Entry {
    /// The project. Set by the server, never by the caller's payload.
    pub project: ProjectId,
    /// The option.
    pub option: BranchId,
    /// The epoch: 1, raised only by a restore (B0.14 Q9).
    pub epoch: u64,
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
    /// The SHA-256 of the canonical arguments as sent, 64 hex digits; of `null` for an
    /// undo or redo (R13).
    pub params_hash: String,
    /// The sender's identity for this change, so a resend is recognised (R13).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub client_id: Option<ClientId>,
    /// The state the change was made on, as the sender gave it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub base: Option<Base>,
    /// The group it is undone with, if any.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group: Option<GroupId>,
    /// The engine version that made it, such as `0.14.0`.
    pub engine: String,
    /// The project's design stage when the change was made, `P0` to `P13` (R36).
    pub design_stage: String,
    /// What it changed: the facts opening replays, as stored, with each free text
    /// replaced by its [`TextRef`](crate::TextRef) (R14). `null` for an `upgrade` entry.
    pub change: serde_json::Value,
    /// Milliseconds since 1970 in UTC, supplied by the caller.
    pub time: i64,
}
