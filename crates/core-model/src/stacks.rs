//! Undo and redo, one pair of stacks per branch, kept by the host outside saved states
//! (B0.14, R10). An undo takes back the latest change still in effect, whoever made it
//! (D-134).
//!
//! The core hands back, with each change, what it did to the branch's two stacks; the host
//! keeps them, trimmed to [`UNDO_LIMIT`] steps, and gives them back on opening.

use serde::{Deserialize, Serialize};

use crate::id::{Author, GroupId};

/// The most undo steps kept per branch.
pub const UNDO_LIMIT: usize = 500;

/// One undoable step: the sequence of the command entry, its group, and its change set as
/// first applied.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Step {
    /// The sequence of the command entry.
    pub sequence: u64,
    /// The actor who made it: `person:<id>`, or `agent:<id>` for an agent run (D-134).
    pub actor: String,
    /// The group it is undone with, if any.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group: Option<GroupId>,
    /// Its change set as first applied, as stored, with each free text replaced by its
    /// [`TextRef`](crate::TextRef) (R14).
    pub change: serde_json::Value,
}

/// One change to the branch's stacks.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(rename_all = "snake_case", tag = "op")]
pub enum StackOp {
    /// A step goes on top of the undo stack; the oldest goes when more than [`UNDO_LIMIT`].
    PushUndo {
        /// The step.
        step: Step,
    },
    /// The top `count` steps leave the undo stack.
    PopUndo {
        /// How many.
        count: usize,
    },
    /// A step goes on top of the redo stack.
    PushRedo {
        /// The step.
        step: Step,
    },
    /// The top `count` steps leave the redo stack.
    PopRedo {
        /// How many.
        count: usize,
    },
    /// The redo stack is emptied.
    ClearRedo,
}

/// What one change did to the branch's stacks, for the host to keep.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct StackEffect {
    /// The changes, in order.
    pub ops: Vec<StackOp>,
}

/// The branch's two stacks; the last step is the next to undo or redo.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Stacks {
    /// Steps to undo, oldest first.
    pub undo: Vec<Step>,
    /// Steps to redo, oldest first.
    pub redo: Vec<Step>,
}

/// The actor who makes a step: the agent run when there is one, else the person.
#[must_use]
pub fn actor_of(author: &Author) -> String {
    author.agent_run.as_ref().map_or_else(
        || format!("person:{}", author.person),
        |run| format!("agent:{run}"),
    )
}

impl Stacks {
    /// Takes in what one change did.
    pub fn absorb(&mut self, effect: &StackEffect) {
        for op in &effect.ops {
            match op {
                StackOp::PushUndo { step } => {
                    self.undo.push(step.clone());
                    if self.undo.len() > UNDO_LIMIT {
                        let extra = self.undo.len() - UNDO_LIMIT;
                        self.undo.drain(..extra);
                    }
                }
                StackOp::PopUndo { count } => {
                    let keep = self.undo.len().saturating_sub(*count);
                    self.undo.truncate(keep);
                }
                StackOp::PushRedo { step } => self.redo.push(step.clone()),
                StackOp::PopRedo { count } => {
                    let keep = self.redo.len().saturating_sub(*count);
                    self.redo.truncate(keep);
                }
                StackOp::ClearRedo => self.redo.clear(),
            }
        }
    }
}
