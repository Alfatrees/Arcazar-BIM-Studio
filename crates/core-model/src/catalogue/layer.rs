//! The catalogue's office and project layers over the Arcazar standard (D-074, B0.11 module A5).
//!
//! What a project uses is resolved in three layers: the standard built into the core, then the
//! office's own library, then the project's changes. The project wins, then the office, then the
//! standard. A layer may change a space type's sizes and colour, add its own space types and
//! relationships, and change the stage a kind requires a property from. A faulty layer is
//! refused alone, with its file and line; the layers below it stay in use.

use std::collections::BTreeMap;

use serde::Deserialize;

use super::{Adjacency, Catalogue, SpaceType};

/// The layer format this core reads.
pub const LAYER_VERSION: u32 = 1;

/// A catalogue error, with its module code (`core.catalogue.<error>`) and a message a person
/// can act on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CatalogueError {
    code: &'static str,
    /// What is wrong: `<file>, line <n>: <fault>` for a file.
    pub message: String,
}

impl CatalogueError {
    pub(crate) fn new(code: &'static str, message: String) -> Self {
        Self { code, message }
    }

    /// The code, such as `core.catalogue.unreadable_file`.
    #[must_use]
    pub fn code(&self) -> &'static str {
        self.code
    }
}

/// The catalogue a project uses, resolved from its layers.
#[derive(Debug, Clone)]
pub struct Resolved {
    /// The resolved catalogue. Its `catalogue_version` is the project's recorded version.
    pub catalogue: Catalogue,
    /// The catalogue version the project was made with, or the standard's when there is no
    /// readable project layer. Moving to a newer version is an explicit, reviewed step.
    pub recorded_version: String,
    /// The version of the standard built into this core.
    pub standard_version: String,
    /// The layers refused, each with its file and line. Empty when every layer was used.
    pub refused: Vec<CatalogueError>,
    /// Notes on the layers used: references, not faults, such as a size under a space type's
    /// reference minimum, each with its file (D-100). Such a layer is kept.
    pub notes: Vec<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct LayerFile {
    layer: String,
    layer_version: u32,
    catalogue_version: Option<String>,
    #[serde(default)]
    space_types: BTreeMap<String, SpaceTypeChange>,
    #[serde(default)]
    new_space_types: Vec<SpaceType>,
    #[serde(default)]
    adjacency: Vec<Adjacency>,
    #[serde(default)]
    required_from: Vec<StageChange>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct SpaceTypeChange {
    presets: Option<BTreeMap<String, [f64; 2]>>,
    colour: Option<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct StageChange {
    kind: String,
    property: String,
    stage: String,
}

/// Resolves the catalogue a project uses: `standard`, then the `office` layer, then the
/// `project` layer, each given as its file name and text. A layer that does not read, or whose
/// changes would leave the catalogue inconsistent, is refused alone and listed in `refused`.
#[must_use]
pub fn resolve(
    standard: &Catalogue,
    office: Option<(&str, &str)>,
    project: Option<(&str, &str)>,
) -> Resolved {
    let standard_version = standard.catalogue_version.clone();
    let mut catalogue = standard.clone();
    let mut recorded_version = standard_version.clone();
    let mut refused = Vec::new();
    let mut notes = Vec::new();
    for (expected, layer) in [("office", office), ("project", project)] {
        let Some((file, text)) = layer else { continue };
        match apply(&catalogue, expected, text) {
            Ok((next, version)) => {
                let before = catalogue.notes();
                notes.extend(
                    next.notes()
                        .into_iter()
                        .filter(|n| !before.contains(n))
                        .map(|n| format!("{file}: {n}")),
                );
                catalogue = next;
                if let Some(v) = version {
                    recorded_version = v;
                }
            }
            Err(fault) => refused.push(fault.into_error(file, text)),
        }
    }
    catalogue.catalogue_version.clone_from(&recorded_version);
    Resolved {
        catalogue,
        recorded_version,
        standard_version,
        refused,
        notes,
    }
}

/// A fault in a layer: a known line, or a word to look for in the text to find it.
struct Fault {
    line: Option<usize>,
    near: Vec<String>,
    what: String,
}

impl Fault {
    fn at(near: &[&str], what: String) -> Self {
        Self {
            line: None,
            near: near.iter().map(|s| (*s).to_string()).collect(),
            what,
        }
    }

    fn into_error(self, file: &str, text: &str) -> CatalogueError {
        let line = self
            .line
            .unwrap_or_else(|| self.near.iter().find_map(|w| line_of(text, w)).unwrap_or(1));
        CatalogueError {
            code: "core.catalogue.unreadable_file",
            message: format!("{file}, line {line}: {}", self.what),
        }
    }
}

/// The line on which `word` first appears as a JSON string or a bare value.
fn line_of(text: &str, word: &str) -> Option<usize> {
    let quoted = format!("\"{word}\"");
    let at = text.find(&quoted).or_else(|| {
        text.match_indices(word).map(|(i, _)| i).find(|&i| {
            let before = text[..i].chars().next_back();
            let after = text[i + word.len()..].chars().next();
            !before.is_some_and(char::is_alphanumeric) && !after.is_some_and(char::is_alphanumeric)
        })
    })?;
    Some(text[..at].matches('\n').count() + 1)
}

fn apply(
    base: &Catalogue,
    expected: &str,
    text: &str,
) -> Result<(Catalogue, Option<String>), Fault> {
    let f: LayerFile = serde_json::from_str(text).map_err(|e| Fault {
        line: Some(e.line().max(1)),
        near: Vec::new(),
        what: e.to_string(),
    })?;
    if f.layer != expected {
        return Err(Fault::at(
            &["layer"],
            format!("this is a {} layer, given as the {expected} layer", f.layer),
        ));
    }
    if f.layer_version != LAYER_VERSION {
        return Err(Fault::at(
            &["layer_version"],
            format!(
                "layer version {} cannot be read; this core reads version {LAYER_VERSION}",
                f.layer_version
            ),
        ));
    }
    match (expected, &f.catalogue_version) {
        ("project", None) => {
            return Err(Fault::at(
                &["layer"],
                "a project layer records its catalogue_version".to_string(),
            ));
        }
        ("office", Some(_)) => {
            return Err(Fault::at(
                &["catalogue_version"],
                "an office layer does not record a catalogue version; its project does".to_string(),
            ));
        }
        _ => {}
    }
    let mut c = base.clone();
    for (id, change) in &f.space_types {
        let Some(t) = c.spaces.types.iter_mut().find(|t| &t.id == id) else {
            return Err(Fault::at(&[id], format!("{id} is not a space type")));
        };
        if let Some(presets) = &change.presets {
            for (size, wd) in presets {
                t.presets.insert(size.clone(), *wd);
            }
        }
        if let Some(colour) = &change.colour {
            t.colour.clone_from(colour);
        }
    }
    c.spaces.types.extend(f.new_space_types.iter().cloned());
    for r in &f.adjacency {
        if let Some(old) = c
            .spaces
            .adjacency
            .iter_mut()
            .find(|o| (o.a == r.a && o.b == r.b) || (o.a == r.b && o.b == r.a))
        {
            *old = r.clone();
        } else {
            c.spaces.adjacency.push(r.clone());
        }
    }
    for s in &f.required_from {
        if c.stage_index(&s.stage).is_none() {
            return Err(Fault::at(
                &[&s.stage],
                format!("{} is not a stage", s.stage),
            ));
        }
        let Some(k) = c.kinds.iter_mut().find(|k| k.kind == s.kind) else {
            return Err(Fault::at(&[&s.kind], format!("{} is not a kind", s.kind)));
        };
        let Some(u) = k.properties.iter_mut().find(|u| u.id == s.property) else {
            return Err(Fault::at(
                &[&s.property],
                format!("{} does not apply to a {}", s.property, s.kind),
            ));
        };
        u.required_from = Some(s.stage.clone());
    }
    let before = base.problems();
    if let Some(p) = c.problems().into_iter().find(|p| !before.contains(p)) {
        let words: Vec<&str> = p
            .split(|ch: char| !(ch.is_alphanumeric() || ch == '_' || ch == '#' || ch == '.'))
            .filter(|w| !w.is_empty())
            .collect();
        let near: Vec<&str> = words
            .iter()
            .copied()
            .filter(|w| w.len() > 1 && text.contains(&format!("\"{w}\"")))
            .collect();
        return Err(Fault::at(&near, p.clone()));
    }
    Ok((c, f.catalogue_version))
}

/// One resolved value that differs between two catalogues: its path, such as
/// `space_types/kitchen/presets/M`, and its two values (`null` where it is absent).
#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct LayerChange {
    /// Where it is: `space_types/<id>/<field>…`, `adjacency/<a>/<b>` or
    /// `kinds/<kind>/<property>/<field>`.
    pub path: String,
    /// The value before.
    pub old: serde_json::Value,
    /// The value after.
    pub new: serde_json::Value,
}

/// Every resolved value a layer can change that differs between `from` and `to`, in the
/// order of their paths (B0.14, R33): the space types, their relationships and the stage a
/// kind requires each property from. A list of numbers, such as a size pair, counts as one
/// value.
#[must_use]
pub fn changes(from: &Catalogue, to: &Catalogue) -> Vec<LayerChange> {
    let mut out = Vec::new();
    walk(&mut out, String::new(), &layered(from), &layered(to));
    out
}

/// What a layer can change, as one value keyed by stable identities.
fn layered(c: &Catalogue) -> serde_json::Value {
    use serde_json::{Map, Value, json};
    let mut types = Map::new();
    for t in &c.spaces.types {
        types.insert(t.id.clone(), json!(t));
    }
    let mut pairs = Map::new();
    for a in &c.spaces.adjacency {
        pairs.insert(
            format!("{}/{}", a.a, a.b),
            Value::String(a.relation.clone()),
        );
    }
    let mut kinds = Map::new();
    for k in &c.kinds {
        let mut uses = Map::new();
        for u in &k.properties {
            uses.insert(u.id.clone(), json!(u));
        }
        kinds.insert(k.kind.clone(), Value::Object(uses));
    }
    json!({"space_types": types, "adjacency": pairs, "kinds": kinds})
}

fn walk(out: &mut Vec<LayerChange>, at: String, old: &serde_json::Value, new: &serde_json::Value) {
    use serde_json::Value;
    if old == new {
        return;
    }
    let (Value::Object(a), Value::Object(b)) = (old, new) else {
        out.push(LayerChange {
            path: at,
            old: old.clone(),
            new: new.clone(),
        });
        return;
    };
    let keys: std::collections::BTreeSet<&String> = a.keys().chain(b.keys()).collect();
    for k in keys {
        let path = if at.is_empty() {
            k.clone()
        } else {
            format!("{at}/{k}")
        };
        let none = Value::Null;
        walk(
            out,
            path,
            a.get(k).unwrap_or(&none),
            b.get(k).unwrap_or(&none),
        );
    }
}
