//! Undo and redo, per actor, kept by the host outside saved states (B0.14, R10).
//!
//! The core hands back, with each change, what it did to the actor's two stacks; the host
//! keeps them, trimmed to [`UNDO_LIMIT`] steps, and gives them back on opening.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::id::{Author, GroupId};

/// The most undo steps kept per actor per branch.
pub const UNDO_LIMIT: usize = 500;

/// One undoable step: the sequence of the command entry, its group, and its change set as
/// first applied.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Step {
    /// The sequence of the command entry.
    pub sequence: u64,
    /// The group it is undone with, if any.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub group: Option<GroupId>,
    /// Its change set as first applied, as stored, with each free text replaced by its
    /// [`TextRef`](crate::TextRef) (R14).
    pub change: serde_json::Value,
}

/// One actor's two stacks; the last step is the next to undo or redo.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct ActorStacks {
    /// Steps to undo, oldest first.
    pub undo: Vec<Step>,
    /// Steps to redo, oldest first.
    pub redo: Vec<Step>,
}

/// One change to an actor's stacks.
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

/// What one change did to its actor's stacks, for the host to keep.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct StackEffect {
    /// The actor: `person:<id>`, or `agent:<id>` for an agent run.
    pub actor: String,
    /// The changes, in order.
    pub ops: Vec<StackOp>,
}

/// Every actor's stacks on one branch.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Stacks {
    actors: BTreeMap<String, ActorStacks>,
}

/// The actor an author's stacks belong to: the agent run when there is one, else the person.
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
        if effect.ops.is_empty() {
            return;
        }
        let s = self.actors.entry(effect.actor.clone()).or_default();
        for op in &effect.ops {
            match op {
                StackOp::PushUndo { step } => {
                    s.undo.push(step.clone());
                    if s.undo.len() > UNDO_LIMIT {
                        let extra = s.undo.len() - UNDO_LIMIT;
                        s.undo.drain(..extra);
                    }
                }
                StackOp::PopUndo { count } => {
                    let keep = s.undo.len().saturating_sub(*count);
                    s.undo.truncate(keep);
                }
                StackOp::PushRedo { step } => s.redo.push(step.clone()),
                StackOp::PopRedo { count } => {
                    let keep = s.redo.len().saturating_sub(*count);
                    s.redo.truncate(keep);
                }
                StackOp::ClearRedo => s.redo.clear(),
            }
        }
    }

    /// One actor's stacks, if it has any.
    #[must_use]
    pub fn actor(&self, actor: &str) -> Option<&ActorStacks> {
        self.actors.get(actor)
    }
}
