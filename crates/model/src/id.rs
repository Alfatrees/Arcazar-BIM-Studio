//! Identities and authors.

use serde::{Deserialize, Serialize};

use crate::error::{ErrorCode, ModelError};

/// A permanent identity: 128 bits, written as 32 lower-case hex digits. Created by the
/// caller and carried in the command; the core never invents one. Never reused.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(try_from = "String", into = "String")]
pub struct Id(String);

impl Id {
    /// Reads an identity.
    ///
    /// # Errors
    ///
    /// `InvalidArgument` unless `text` is 32 lower-case hex digits.
    pub fn parse(text: &str) -> Result<Self, ModelError> {
        let hex = |b: u8| b.is_ascii_digit() || (b'a'..=b'f').contains(&b);
        if text.len() == 32 && text.bytes().all(hex) {
            Ok(Self(text.to_string()))
        } else {
            Err(ModelError::new(
                ErrorCode::InvalidArgument,
                format!("identity {text:?} is not 32 lower-case hex digits"),
            ))
        }
    }

    /// The 32 hex digits.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

#[cfg(feature = "schema")]
impl schemars::JsonSchema for Id {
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

impl TryFrom<String> for Id {
    type Error = ModelError;
    fn try_from(s: String) -> Result<Self, ModelError> {
        Self::parse(&s)
    }
}

impl From<Id> for String {
    fn from(id: Id) -> Self {
        id.0
    }
}

/// Who made a change: a person, or an agent run started by a person.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct Author {
    /// The person, or the person who started the agent run.
    pub person: Id,
    /// The agent run, when an agent made the change.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub agent_run: Option<Id>,
}

impl Author {
    /// A person.
    #[must_use]
    pub fn person(person: Id) -> Self {
        Self {
            person,
            agent_run: None,
        }
    }

    /// An agent run started by `person`.
    #[must_use]
    pub fn agent_run(run: Id, person: Id) -> Self {
        Self {
            person,
            agent_run: Some(run),
        }
    }
}
