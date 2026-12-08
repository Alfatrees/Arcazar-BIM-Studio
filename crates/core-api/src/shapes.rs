//! Every request and answer of the entry point, defined once (D8). The TypeScript and
//! Python types are generated from these.

use std::collections::BTreeMap;

use model::{Author, Entry, Id, OptionRecord, RawCommand};
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// `open`: a project option from an optional saved state and the entries after it.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct OpenRequest {
    /// The project, set by the server.
    pub project: Id,
    /// The option, set by the server.
    pub option: Id,
    /// A saved state from `save_state` or `branch`, opaque to the caller.
    #[serde(default)]
    pub saved_state: Option<Value>,
    /// The entries after the saved state, in order.
    #[serde(default)]
    pub entries: Vec<Entry>,
}

/// The answer to `open`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct OpenAnswer {
    /// `upgrade` entries the caller appends to the stored history.
    pub upgrades: Vec<Entry>,
    /// The sequence of the last entry.
    pub sequence: u64,
    /// The state hash.
    pub state_hash: String,
}

/// `apply`: one command.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ApplyRequest {
    /// The command.
    pub command: RawCommand,
    /// Who makes the change.
    pub author: Author,
    /// Milliseconds since 1970 in UTC.
    pub time: i64,
}

/// `undo` and `redo`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct StepRequest {
    /// Who makes the change.
    pub author: Author,
    /// Milliseconds since 1970 in UTC.
    pub time: i64,
}

/// One recomputed derived value.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Recomputed {
    /// Object identity, or `site`.
    pub target: String,
    /// Value name, such as `built_up_area`.
    pub value: String,
}

/// The answer to `apply`, `undo` and `redo`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ApplyAnswer {
    /// The new history entry, for the caller to store.
    pub entry: Entry,
    /// What changed: `project`, `site`, then object identities.
    pub changed: Vec<String>,
    /// Derived values recomputed.
    pub recomputed: Vec<Recomputed>,
    /// True when a saved state is due: call `save_state` and store it.
    pub save_state_due: bool,
}

/// `query`: a named question with its arguments.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct QueryRequest {
    /// `object`, `children`, `site_totals`, `history` or `options`.
    pub name: String,
    /// Arguments: `{id}` for `object` and `children` (`site` for the site's children);
    /// `{from, limit}` for `history`; none for the others.
    #[serde(default)]
    pub args: Value,
}

/// Arguments naming one object, or `site`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct IdArgs {
    /// Object identity, or `site`.
    pub id: String,
}

/// Arguments of the `history` question.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct HistoryArgs {
    /// First sequence, default 1.
    #[serde(default)]
    pub from: Option<u64>,
    /// Most entries, default 100, at most 1000.
    #[serde(default)]
    pub limit: Option<u64>,
}

/// The answer to `object`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ObjectAnswer {
    /// The identity.
    pub id: String,
    /// `zone`, `block`, `level`, `space` or `sketch`.
    pub kind: String,
    /// Parent identity, or `site`.
    pub parent: String,
    /// The object's parameters as stored.
    pub parameters: Value,
    /// Its derived values, by name.
    pub values: BTreeMap<String, f64>,
}

/// One child in the answer to `children`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ChildInfo {
    /// The identity.
    pub id: String,
    /// Its kind.
    pub kind: String,
    /// `box`, `bubble` or `free` for blocks and sketches.
    pub shape: Option<String>,
}

/// The answer to `options`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct OptionsAnswer {
    /// This option.
    pub option: Id,
    /// Options branched from it through this handle.
    pub branches: Vec<OptionRecord>,
}

/// `branch`: a new option from the present state.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct BranchRequest {
    /// The new option's identity.
    pub option: Id,
    /// Its name.
    pub name: String,
}

/// The answer to `branch`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct BranchAnswer {
    /// The new option.
    pub option: OptionRecord,
    /// Its first saved state, to open it with.
    pub saved_state: Value,
}

/// One step of a command script.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(tag = "op", rename_all = "lowercase")]
pub enum ScriptStep {
    /// Apply a command.
    Apply {
        /// The command.
        command: RawCommand,
    },
    /// Undo.
    Undo,
    /// Redo.
    Redo,
}

/// A command script, the form of `tests/model/script-500.json`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ScriptRequest {
    /// Who makes every change.
    pub author: Author,
    /// Time of the first step, milliseconds since 1970.
    pub time_start: i64,
    /// Milliseconds between steps.
    pub time_step: i64,
    /// The steps.
    pub steps: Vec<ScriptStep>,
}

/// The answer to `run_script`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct ScriptAnswer {
    /// Steps run.
    pub steps: u64,
    /// The state hash at the end.
    pub state_hash: String,
}
