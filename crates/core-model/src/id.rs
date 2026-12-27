//! Identities and authors.
//!
//! Every kind of object has its own identity type (B0.14, R8), so one kind passed where
//! another is needed does not compile (V2). A space wants a space's identity:
//!
//! ```
//! use core_model::SpaceId;
//! fn wants_space(_: SpaceId) {}
//! wants_space(SpaceId::parse("0193d000000070008000000000000001").unwrap());
//! ```
//!
//! A level's identity where a space's is needed does not compile:
//!
//! ```compile_fail
//! use core_model::{LevelId, SpaceId};
//! fn wants_space(_: SpaceId) {}
//! wants_space(LevelId::parse("0193d000000070008000000000000001").unwrap());
//! ```
//!
//! Nor a space's identity where a grid's is needed:
//!
//! ```compile_fail
//! use core_model::{GridId, SpaceId};
//! fn wants_grid(_: GridId) {}
//! wants_grid(SpaceId::parse("0193d000000070008000000000000001").unwrap());
//! ```

use std::marker::PhantomData;

use serde::{Deserialize, Serialize};

use crate::error::{ErrorCode, ModelError};

/// The kinds an identity can name. Each is a type with no value, used only to tell one
/// identity type from another (B0.14, R8).
pub mod kind {
    /// A kind of identity, with the word used for it in messages.
    pub trait Kind: 'static {
        /// The kind's name in messages, such as `space`.
        const NAME: &'static str;
    }
    /// A specific kind of object of the model: zone, block, level, space, grid or sketch.
    pub trait ObjectKind: Kind {}

    macro_rules! kinds {
        ($($(#[$doc:meta])* $t:ident = $name:literal $(, $object:ident)?;)*) => {$(
            $(#[$doc])*
            #[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
            pub enum $t {}
            impl Kind for $t {
                const NAME: &'static str = $name;
            }
            $(impl $object for $t {})?
        )*};
    }

    kinds! {
        /// A project.
        Project = "project";
        /// A branch of a project's history: an option, an agent run's work, a proposal.
        Branch = "branch";
        /// A person.
        Person = "person";
        /// An agent run.
        AgentRun = "agent run";
        /// A group of commands undone together.
        Group = "group";
        /// One sending of a change by a client, so a resend is recognised.
        Client = "client";
        /// Any object of the model, whatever its kind.
        Object = "object";
        /// A zone.
        Zone = "zone", ObjectKind;
        /// A block.
        Block = "block", ObjectKind;
        /// A level.
        Level = "level", ObjectKind;
        /// A space.
        Space = "space", ObjectKind;
        /// A planning grid.
        Grid = "grid", ObjectKind;
        /// A sketch.
        Sketch = "sketch", ObjectKind;
        /// A view that is added to the project (B0.28).
        View = "view";
    }
}

use kind::{Kind, ObjectKind};

/// A permanent identity of one kind: 128 bits, written as 32 lower-case hex digits. Created
/// by the caller and carried in the command; the core never invents one. Never reused. An
/// identity of one kind is a different type from one of another kind (R8).
pub struct Id<K: Kind> {
    text: String,
    kind: PhantomData<fn() -> K>,
}

/// A project's identity.
pub type ProjectId = Id<kind::Project>;
/// A branch's identity.
pub type BranchId = Id<kind::Branch>;
/// A person's identity.
pub type PersonId = Id<kind::Person>;
/// An agent run's identity.
pub type AgentRunId = Id<kind::AgentRun>;
/// A group's identity.
pub type GroupId = Id<kind::Group>;
/// The identity a client gives one sending of a change.
pub type ClientId = Id<kind::Client>;
/// The identity of an object of any kind.
pub type ObjectId = Id<kind::Object>;
/// A zone's identity.
pub type ZoneId = Id<kind::Zone>;
/// A block's identity.
pub type BlockId = Id<kind::Block>;
/// A level's identity.
pub type LevelId = Id<kind::Level>;
/// A space's identity.
pub type SpaceId = Id<kind::Space>;
/// The identity of an added view.
pub type ViewId = Id<kind::View>;
/// A grid's identity.
pub type GridId = Id<kind::Grid>;
/// A sketch's identity.
pub type SketchId = Id<kind::Sketch>;

impl<K: Kind> Id<K> {
    /// Reads an identity.
    ///
    /// # Errors
    ///
    /// `InvalidArgument` unless `text` is 32 lower-case hex digits.
    pub fn parse(text: &str) -> Result<Self, ModelError> {
        let hex = |b: u8| b.is_ascii_digit() || (b'a'..=b'f').contains(&b);
        if text.len() == 32 && text.bytes().all(hex) {
            Ok(Self::new(text.to_string()))
        } else {
            Err(ModelError::new(
                ErrorCode::InvalidArgument,
                format!(
                    "{} identity {text:?} is not 32 lower-case hex digits",
                    K::NAME
                ),
            ))
        }
    }

    fn new(text: String) -> Self {
        Self {
            text,
            kind: PhantomData,
        }
    }

    /// The 32 hex digits.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.text
    }
}

impl<K: ObjectKind> Id<K> {
    /// The same identity as an object of any kind.
    #[must_use]
    pub fn any(&self) -> ObjectId {
        Id::new(self.text.clone())
    }
}

impl ObjectId {
    /// Itself: an object of any kind, so code can ask `.any()` of any object identity.
    #[must_use]
    pub fn any(&self) -> ObjectId {
        self.clone()
    }
}

impl<K: ObjectKind> From<Id<K>> for ObjectId {
    fn from(id: Id<K>) -> Self {
        Id::new(id.text)
    }
}

impl<K: Kind> Clone for Id<K> {
    fn clone(&self) -> Self {
        Self::new(self.text.clone())
    }
}
impl<K: Kind> PartialEq for Id<K> {
    fn eq(&self, other: &Self) -> bool {
        self.text == other.text
    }
}
impl<K: Kind> Eq for Id<K> {}
impl<K: Kind> PartialOrd for Id<K> {
    fn partial_cmp(&self, other: &Self) -> Option<std::cmp::Ordering> {
        Some(self.cmp(other))
    }
}
impl<K: Kind> Ord for Id<K> {
    fn cmp(&self, other: &Self) -> std::cmp::Ordering {
        self.text.cmp(&other.text)
    }
}
impl<K: Kind> std::hash::Hash for Id<K> {
    fn hash<H: std::hash::Hasher>(&self, state: &mut H) {
        self.text.hash(state);
    }
}
impl<K: Kind> std::fmt::Debug for Id<K> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}:{}", K::NAME, self.text)
    }
}
impl<K: Kind> std::fmt::Display for Id<K> {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.text)
    }
}
impl<K: Kind> Serialize for Id<K> {
    fn serialize<S: serde::Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.serialize_str(&self.text)
    }
}
impl<'de, K: Kind> Deserialize<'de> for Id<K> {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        let text = String::deserialize(d)?;
        Self::parse(&text).map_err(serde::de::Error::custom)
    }
}

#[cfg(feature = "schema")]
impl<K: Kind> schemars::JsonSchema for Id<K> {
    fn schema_name() -> std::borrow::Cow<'static, str> {
        "Id".into()
    }
    fn json_schema(_: &mut schemars::SchemaGenerator) -> schemars::Schema {
        schemars::json_schema!({
            "description": "A permanent identity: 32 lower-case hex digits.",
            "type": "string",
            "pattern": "^[0-9a-f]{32}$"
        })
    }
}

/// Who made a change: a person, or an agent run started by a person.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Author {
    /// The person, or the person who started the agent run.
    pub person: PersonId,
    /// The agent run, when an agent made the change.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub agent_run: Option<AgentRunId>,
}

impl Author {
    /// A person.
    #[must_use]
    pub fn person(person: PersonId) -> Self {
        Self {
            person,
            agent_run: None,
        }
    }

    /// An agent run started by `person`.
    #[must_use]
    pub fn agent_run(run: AgentRunId, person: PersonId) -> Self {
        Self {
            person,
            agent_run: Some(run),
        }
    }
}
