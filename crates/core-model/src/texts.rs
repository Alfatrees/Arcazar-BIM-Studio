//! Free text held outside the model, by reference (B0.14, R14).
//!
//! The model holds a [`TextRef`], an id and a version; the text behind it lives here, kept
//! by the host beside the model, outside saved states and fingerprints.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

/// A reference to one version of one text: the id stays while the text is edited, and the
/// version counts its edits from 1.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct TextRef {
    /// The text's id, 32 lower-case hex digits, made from its owner and field.
    pub id: String,
    /// Its version, from 1.
    pub version: u64,
}

/// Texts by reference.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Texts {
    texts: BTreeMap<String, BTreeMap<u64, String>>,
}

impl Texts {
    /// Takes in the texts one change wrote.
    pub fn absorb(&mut self, written: &Texts) {
        for (id, versions) in &written.texts {
            let at = self.texts.entry(id.clone()).or_default();
            for (v, t) in versions {
                at.insert(*v, t.clone());
            }
        }
    }

    /// The text behind a reference, if it is held.
    #[must_use]
    pub fn text(&self, r: &TextRef) -> Option<&str> {
        self.texts
            .get(&r.id)
            .and_then(|v| v.get(&r.version))
            .map(String::as_str)
    }

    /// Puts `text` behind the reference, in place of any text there.
    pub fn replace(&mut self, r: &TextRef, text: &str) {
        self.texts
            .entry(r.id.clone())
            .or_default()
            .insert(r.version, text.to_string());
    }

    /// True when it holds no text.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.texts.is_empty()
    }
}
