//! The catalogue as data: a bundle of the catalogue's files and the standard templates,
//! named by its fingerprint (B0.14, R11, R40, Q11).
//!
//! A model is computed only from the bundle its project is pinned to. The bundle built into
//! the core, [`Bundle::standard`], is the one the application ships; another bundle comes
//! only from a test or from the file store, by its fingerprint.

use std::sync::{Arc, OnceLock};

use serde_json::Value;

use crate::canon::{canonical, sha256_hex};
use crate::catalogue::{Catalogue, SOURCES, read};
use crate::error::{ErrorCode, ModelError};
use crate::templates::{LastGood, STANDARD, TemplateSet};

/// A catalogue bundle: its files, the catalogue and templates read from them, and its
/// fingerprint. Cheap to clone; two bundles are equal when their fingerprints are.
#[derive(Clone)]
pub struct Bundle(Arc<Inner>);

struct Inner {
    files: Vec<(String, String)>,
    catalogue: Catalogue,
    templates: TemplateSet,
    fingerprint: String,
}

impl Bundle {
    /// The bundle built into the core: the catalogue and templates the application ships.
    #[must_use]
    pub fn standard() -> Self {
        static S: OnceLock<Bundle> = OnceLock::new();
        S.get_or_init(|| {
            let files = SOURCES
                .iter()
                .chain(STANDARD)
                .map(|(name, text)| ((*name).to_string(), (*text).to_string()))
                .collect();
            #[allow(clippy::expect_used)]
            Self::from_files(files).expect("the built-in bundle reads")
        })
        .clone()
    }

    /// A bundle from its files, by their paths under `crates/core-model/catalogue/`: the
    /// catalogue's files as [`SOURCES`] names them, and each template as
    /// `templates/<name>.json`, in the order the catalogue lists them: the order of the kind
    /// modules is the order shown to people.
    ///
    /// # Errors
    ///
    /// `UnreadableFile` with the catalogue's own code when a file does not read; a template
    /// that does not read is left out, as the standard set does.
    pub fn from_files(files: Vec<(String, String)>) -> Result<Self, ModelError> {
        let (templates, catalogue): (Vec<_>, Vec<_>) = files
            .iter()
            .map(|(n, t)| (n.as_str(), t.as_str()))
            .partition(|(n, _)| n.starts_with("templates/"));
        let catalogue = read(&catalogue).map_err(|e| {
            ModelError::new(ErrorCode::UnreadableFile, e.message.clone()).with_module_code(e.code())
        })?;
        let templates = TemplateSet::load(&catalogue, &templates, &[], &[], &LastGood::new());
        let fingerprint = fingerprint_of(&files)?;
        Ok(Self(Arc::new(Inner {
            files,
            catalogue,
            templates,
            fingerprint,
        })))
    }

    /// The SHA-256 of the bundle's canonical text, 64 lower-case hex digits: a JSON array
    /// of `[path, content]` for every file in order, each file's JSON in canonical form
    /// (`canon.rs`). Layout and key order inside a file do not change it; any value, and the
    /// order of the files, does.
    #[must_use]
    pub fn fingerprint(&self) -> &str {
        &self.0.fingerprint
    }

    /// The catalogue.
    #[must_use]
    pub fn catalogue(&self) -> &Catalogue {
        &self.0.catalogue
    }

    /// The standard templates, read over this bundle's catalogue.
    #[must_use]
    pub fn templates(&self) -> &TemplateSet {
        &self.0.templates
    }

    /// The files, by path, for the host to store under the fingerprint (R40).
    #[must_use]
    pub fn files(&self) -> &[(String, String)] {
        &self.0.files
    }

    /// The same bundle with one field of one property definition set to `value`: a test's
    /// way to make a changed standard bundle (V5).
    ///
    /// # Errors
    ///
    /// `InvalidArgument` when no property has that identity; otherwise as
    /// [`Bundle::from_files`].
    pub fn with_changed_property(
        &self,
        property: &str,
        field: &str,
        value: Value,
    ) -> Result<Self, ModelError> {
        let mut files = self.0.files.clone();
        let Some(at) = files.iter().position(|(n, _)| n == "properties.json") else {
            return Err(ModelError::new(
                ErrorCode::InvalidArgument,
                "the bundle has no properties.json",
            ));
        };
        let text = files[at].1.clone();
        let mut all: Value = serde_json::from_str(&text)
            .map_err(|e| ModelError::new(ErrorCode::UnreadableFile, e.to_string()))?;
        let def = all
            .as_array_mut()
            .and_then(|a| a.iter_mut().find(|p| p["id"] == property))
            .ok_or_else(|| {
                ModelError::new(
                    ErrorCode::InvalidArgument,
                    format!("no property {property} in the bundle"),
                )
            })?;
        def[field] = value;
        files[at].1 = all.to_string();
        Self::from_files(files)
    }
}

fn fingerprint_of(files: &[(String, String)]) -> Result<String, ModelError> {
    let mut all = Vec::new();
    for (name, text) in files {
        let v: Value = serde_json::from_str(text).map_err(|e| {
            ModelError::new(ErrorCode::UnreadableFile, format!("{name}: {e}"))
                .with_module_code("core.catalogue.unreadable_file")
        })?;
        all.push(Value::Array(vec![Value::String(name.clone()), v]));
    }
    Ok(sha256_hex(&canonical(&Value::Array(all))))
}

impl PartialEq for Bundle {
    fn eq(&self, other: &Self) -> bool {
        self.fingerprint() == other.fingerprint()
    }
}

impl Default for Bundle {
    fn default() -> Self {
        Self::standard()
    }
}

impl std::fmt::Debug for Bundle {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "Bundle({})", self.fingerprint())
    }
}
