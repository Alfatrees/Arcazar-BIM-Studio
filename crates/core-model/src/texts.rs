//! Free text held outside the model, by reference (B0.14, R14).
//!
//! Everything the core stores or hands out holds a [`TextRef`], an id and a version, in
//! place of each free text: saved states, change sets, undo steps and both fingerprints.
//! The text behind it lives here, kept by the host beside the model. An open session keeps
//! the text beside each reference, for reading.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::canon::sha256_hex;
use crate::change::Change;
use crate::error::{ErrorCode, ModelError};
use crate::planning::known_storey;

/// A reference to one version of one text: the id stays while the text is edited, and the
/// version counts its edits from 1.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
#[serde(deny_unknown_fields)]
pub struct TextRef {
    /// The text's id, 32 lower-case hex digits, made from its branch, owner and field.
    #[serde(rename = "text_id")]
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

    /// The latest version of each text id held.
    fn latest(&self) -> BTreeMap<String, u64> {
        self.texts
            .iter()
            .filter_map(|(id, v)| v.keys().next_back().map(|n| (id.clone(), *n)))
            .collect()
    }

    /// True when it holds no text.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.texts.is_empty()
    }
}

/// The id of the text of `field` of `owner` (`project`, `site` or an identity) on `branch`.
pub(crate) fn text_id(branch: &str, owner: &str, field: &str) -> String {
    sha256_hex(&format!("{branch}/{owner}/{field}"))[..32].to_string()
}

/// The kinds of record that hold free text.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Record {
    /// An object.
    Object,
    /// The project's parameters.
    Project,
    /// The site's parameters.
    Site,
    /// The project's own property definitions.
    Definitions,
}

/// The places of free text in a record's JSON, present in it: (JSON pointer, field name).
/// A name, a zone's use, a sketch's label, the value of a text property, what a person typed
/// in a programme row, and the label of a property the project defines. `is_text` says whether a property
/// holds text.
pub(crate) fn places(
    record: Record,
    v: &Value,
    is_text: &dyn Fn(&str) -> bool,
) -> Vec<(String, String)> {
    let mut out = Vec::new();
    let mut here = |pointer: String, field: String| {
        if v.pointer(&pointer)
            .is_some_and(|x| !x.is_null() && x.as_str() != Some(""))
        {
            out.push((pointer, field));
        }
    };
    match record {
        Record::Definitions => {
            for id in v.as_object().into_iter().flat_map(serde_json::Map::keys) {
                here(format!("/{id}/label"), format!("definitions/{id}/label"));
            }
            return out;
        }
        Record::Object => {
            for f in ["name", "use", "label"] {
                here(format!("/{f}"), f.to_string());
            }
        }
        Record::Project => {
            here("/name".to_string(), "name".to_string());
            // What a person calls the views and the sets of layers (B0.28).
            let views = v.get("views").and_then(Value::as_object);
            for key in views.into_iter().flat_map(serde_json::Map::keys) {
                here(format!("/views/{key}/name"), format!("views/{key}/name"));
            }
            let sets = v.get("layer_sets").and_then(Value::as_array);
            for i in 0..sets.map_or(0, Vec::len) {
                here(
                    format!("/layer_sets/{i}/name"),
                    format!("layer_sets/{i}/name"),
                );
            }
            let rows = v
                .pointer("/programme/rows")
                .and_then(Value::as_array)
                .map_or(0, Vec::len);
            for i in 0..rows {
                let row = format!("programme/rows/{i}");
                for f in ["name", "unit", "notes"] {
                    here(format!("/{row}/{f}"), format!("{row}/{f}"));
                }
                // A storey the application knows is its own word; any other is a person's.
                let level = v.pointer(&format!("/{row}/level"));
                if !level.and_then(Value::as_str).is_some_and(known_storey) {
                    here(format!("/{row}/level"), format!("{row}/level"));
                }
                let tags = v
                    .pointer(&format!("/{row}/tags"))
                    .and_then(Value::as_array)
                    .map_or(0, Vec::len);
                for t in 0..tags {
                    for f in ["category", "value"] {
                        here(
                            format!("/{row}/tags/{t}/{f}"),
                            format!("{row}/tags/{t}/{f}"),
                        );
                    }
                }
            }
        }
        Record::Site => {}
    }
    for id in v
        .get("properties")
        .and_then(Value::as_object)
        .into_iter()
        .flat_map(serde_json::Map::keys)
    {
        if is_text(id) {
            here(
                format!("/properties/{id}/value"),
                format!("properties/{id}"),
            );
        }
    }
    out
}

/// The reference a JSON value holds, if it is one.
pub(crate) fn as_ref(v: &Value) -> Option<TextRef> {
    let o = v.as_object()?;
    if o.len() == 2 && o.contains_key("text_id") && o.contains_key("version") {
        serde_json::from_value(v.clone()).ok()
    } else {
        None
    }
}

/// Each text of `shown` paired with the reference at the same place in `hidden`, its
/// stored form.
pub(crate) fn refs_by_text(hidden: &Value, shown: &Value, out: &mut BTreeMap<String, Value>) {
    if let (Some(_), Value::String(t)) = (as_ref(hidden), shown) {
        out.insert(t.clone(), hidden.clone());
        return;
    }
    match (hidden, shown) {
        (Value::Object(h), Value::Object(s)) => {
            for (k, hv) in h {
                if let Some(sv) = s.get(k) {
                    refs_by_text(hv, sv, out);
                }
            }
        }
        (Value::Array(h), Value::Array(s)) => {
            for (hv, sv) in h.iter().zip(s) {
                refs_by_text(hv, sv, out);
            }
        }
        _ => {}
    }
}

/// The argument fields that hold free text, at any depth: a name, a zone's use, a label,
/// a test label's text.
const FREE_TEXT_ARGUMENTS: &[&str] = &["name", "use", "label", "text"];

/// The parameters of `object.set_parameter` whose value is free text.
const FREE_TEXT_PARAMETERS: &[&str] = &["name", "use", "label"];

/// A command's arguments stored with each free text the change wrote replaced by its
/// reference (R14). Only free-text fields are looked at: an identity, a parent, a type or a
/// code is never replaced, even when it equals a text, so replacing a text behind its
/// reference never makes a command unreadable. `object.set_parameter`'s `name` is the
/// parameter, and its `value` is free text when the parameter is; each line of
/// `object.set_properties` has its `value` looked at.
pub(crate) fn hide_arguments(command: &str, args: &mut Value, refs: &BTreeMap<String, Value>) {
    let swap = |x: &mut Value| {
        if let Some(r) = x.as_str().and_then(|t| refs.get(t)) {
            *x = r.clone();
        }
    };
    match command {
        "object.set_parameter" => {
            let free = args
                .get("name")
                .and_then(Value::as_str)
                .is_some_and(|n| FREE_TEXT_PARAMETERS.contains(&n));
            if free && let Some(x) = args.get_mut("value") {
                swap(x);
            }
        }
        "object.set_properties" => {
            if let Some(lines) = args.get_mut("lines").and_then(Value::as_array_mut) {
                for x in lines.iter_mut().filter_map(|l| l.get_mut("value")) {
                    swap(x);
                }
            }
        }
        // The spaces at the ends of these names are not kept (B0.28).
        "view.set" | "layer.keep_set" => {
            if let Some(x) = args.get_mut("name")
                && let Some(r) = x.as_str().and_then(|t| refs.get(t.trim()))
            {
                *x = r.clone();
            }
        }
        // Only here: another command's `unit` or `value` is no free text (B0.15).
        "programme.set" => {
            let rows = args
                .pointer_mut("/programme/rows")
                .and_then(Value::as_array_mut);
            for r in rows.into_iter().flatten() {
                for f in ["name", "unit", "notes"] {
                    r.get_mut(f).into_iter().for_each(swap);
                }
                r.get_mut("level")
                    .into_iter()
                    .filter(|l| !l.as_str().is_some_and(known_storey))
                    .for_each(swap);
                let tags = r.get_mut("tags").and_then(Value::as_array_mut);
                for t in tags.into_iter().flatten() {
                    for f in ["category", "value"] {
                        t.get_mut(f).into_iter().for_each(swap);
                    }
                }
            }
        }
        _ => hide_free_text(args, &swap),
    }
}

/// Each free-text field of `v`, at any depth, passed to `swap`.
fn hide_free_text(v: &mut Value, swap: &dyn Fn(&mut Value)) {
    match v {
        Value::Object(o) => {
            for (k, x) in o.iter_mut() {
                if FREE_TEXT_ARGUMENTS.contains(&k.as_str()) && x.is_string() {
                    swap(x);
                } else {
                    hide_free_text(x, swap);
                }
            }
        }
        Value::Array(a) => a.iter_mut().for_each(|x| hide_free_text(x, swap)),
        _ => {}
    }
}

/// The JSON of a reference.
pub(crate) fn ref_json(r: &TextRef) -> Value {
    serde_json::json!({"text_id": r.id, "version": r.version})
}

/// The records of a model's JSON: (kind, owner, pointer).
fn model_records(v: &Value) -> Vec<(Record, String, String)> {
    let mut out = vec![
        (
            Record::Project,
            "project".to_string(),
            "/project".to_string(),
        ),
        (Record::Site, "site".to_string(), "/site".to_string()),
        (
            Record::Definitions,
            "definitions".to_string(),
            "/definitions".to_string(),
        ),
    ];
    for id in v
        .get("objects")
        .and_then(Value::as_object)
        .into_iter()
        .flat_map(serde_json::Map::keys)
    {
        out.push((Record::Object, id.clone(), format!("/objects/{id}")));
    }
    out
}

/// The records of a change set's JSON: (kind, owner, pointer before, pointer after).
fn change_records(v: &Value) -> Vec<(Record, String, String, String)> {
    let mut out = Vec::new();
    for (r, k) in [
        (Record::Project, "project"),
        (Record::Site, "site"),
        (Record::Definitions, "definitions"),
    ] {
        if v.get(k).is_some_and(|x| !x.is_null()) {
            out.push((r, k.to_string(), format!("/{k}/0"), format!("/{k}/1")));
        }
    }
    let n = v
        .get("objects")
        .and_then(Value::as_array)
        .map_or(0, Vec::len);
    for i in 0..n {
        if let Some(id) = v
            .pointer(&format!("/objects/{i}/id"))
            .and_then(Value::as_str)
        {
            out.push((
                Record::Object,
                id.to_string(),
                format!("/objects/{i}/before"),
                format!("/objects/{i}/after"),
            ));
        }
    }
    out
}

/// What an open session knows of its texts: the store the host gave it with every text
/// written since, the reference each place holds now, and the latest version of each text
/// id, so a new version never takes a number already used.
#[derive(Debug, Clone, Default)]
pub(crate) struct Book {
    store: Texts,
    /// By (owner, field).
    current: BTreeMap<(String, String), TextRef>,
    last: BTreeMap<String, u64>,
}

impl Book {
    /// A book over the host's store.
    pub(crate) fn new(store: Texts) -> Self {
        let last = store.latest();
        Self {
            store,
            current: BTreeMap::new(),
            last,
        }
    }

    /// The store.
    pub(crate) fn store(&self) -> &Texts {
        &self.store
    }

    /// The reference the place holds now.
    pub(crate) fn current(&self, owner: &str, field: &str) -> Option<&TextRef> {
        self.current.get(&(owner.to_string(), field.to_string()))
    }

    /// Each free text of one record replaced by the reference its place holds now. A text
    /// with no reference stays as it is: every text enters through a recorded change, which
    /// gives it one, so none is lost if that ever fails.
    pub(crate) fn hide(
        &self,
        record: Record,
        owner: &str,
        v: &mut Value,
        is_text: &dyn Fn(&str) -> bool,
    ) {
        for (pointer, field) in places(record, v, is_text) {
            if let (Some(r), Some(x)) = (self.current(owner, &field), v.pointer_mut(&pointer)) {
                *x = ref_json(r);
            }
        }
    }

    /// The JSON of a model with each free text replaced by its reference.
    pub(crate) fn hide_model(&self, v: &mut Value, is_text: &dyn Fn(&str) -> bool) {
        for (record, owner, pointer) in model_records(v) {
            if let Some(x) = v.pointer_mut(&pointer) {
                self.hide(record, &owner, x, is_text);
            }
        }
    }

    /// The stored form of a change just made, with the texts it wrote: before, each text
    /// is the reference its place held; after, the same reference when the text is
    /// unchanged, otherwise the next version of this branch's id for the place.
    pub(crate) fn write_change(
        &mut self,
        branch: &str,
        change: &Change,
        is_text: &dyn Fn(&str) -> bool,
    ) -> (Value, Texts) {
        let mut v = serde_json::to_value(change).unwrap_or(Value::Null);
        let mut written = Texts::default();
        for (record, owner, before, after) in change_records(&v) {
            if let Some(b) = v.pointer_mut(&before) {
                for (pointer, field) in places(record, b, is_text) {
                    let text = b
                        .pointer(&pointer)
                        .and_then(Value::as_str)
                        .map(str::to_string);
                    let r = match (self.current(&owner, &field).cloned(), text) {
                        (Some(r), _) => r,
                        (None, Some(t)) => self.next(branch, &owner, &field, &t, &mut written),
                        (None, None) => continue,
                    };
                    if let Some(x) = b.pointer_mut(&pointer) {
                        *x = ref_json(&r);
                    }
                }
            }
            if let Some(a) = v.pointer_mut(&after) {
                for (pointer, field) in places(record, a, is_text) {
                    let Some(t) = a
                        .pointer(&pointer)
                        .and_then(Value::as_str)
                        .map(str::to_string)
                    else {
                        continue;
                    };
                    let r = match self.current(&owner, &field) {
                        Some(r) if self.store.text(r) == Some(t.as_str()) => r.clone(),
                        _ => self.next(branch, &owner, &field, &t, &mut written),
                    };
                    if let Some(x) = a.pointer_mut(&pointer) {
                        *x = ref_json(&r);
                    }
                }
            }
        }
        (v, written)
    }

    /// The next version of this branch's id for the place, holding `text`; the place now
    /// holds it.
    fn next(
        &mut self,
        branch: &str,
        owner: &str,
        field: &str,
        text: &str,
        written: &mut Texts,
    ) -> TextRef {
        let id = text_id(branch, owner, field);
        let n = self.last.entry(id.clone()).or_insert(0);
        *n += 1;
        let r = TextRef { id, version: *n };
        self.store.replace(&r, text);
        written.replace(&r, text);
        self.current
            .insert((owner.to_string(), field.to_string()), r.clone());
        r
    }

    /// Every reference in `v` replaced by its text.
    ///
    /// # Errors
    ///
    /// `core.model.text_missing` for a reference whose text the store does not hold.
    pub(crate) fn show(&self, v: &mut Value) -> Result<(), ModelError> {
        if let Some(r) = as_ref(v) {
            let t = self.store.text(&r).ok_or_else(|| {
                ModelError::new(
                    ErrorCode::InvalidArgument,
                    format!(
                        "the text {} version {} is not held, so it cannot be read",
                        r.id, r.version
                    ),
                )
                .with_module_code("core.model.text_missing")
            })?;
            *v = Value::String(t.to_string());
            return Ok(());
        }
        match v {
            Value::Array(a) => a.iter_mut().try_for_each(|x| self.show(x)),
            Value::Object(o) => o.values_mut().try_for_each(|x| self.show(x)),
            _ => Ok(()),
        }
    }

    /// Notes the references of one stored record as the ones its places hold now.
    fn learn(&mut self, record: Record, owner: &str, v: &Value, is_text: &dyn Fn(&str) -> bool) {
        for (pointer, field) in places(record, v, is_text) {
            if let Some(r) = v.pointer(&pointer).and_then(as_ref) {
                let n = self.last.entry(r.id.clone()).or_insert(0);
                *n = (*n).max(r.version);
                self.current.insert((owner.to_string(), field), r);
            }
        }
    }

    /// Notes the references of a stored model.
    pub(crate) fn learn_model(&mut self, v: &Value, is_text: &dyn Fn(&str) -> bool) {
        for (record, owner, pointer) in model_records(v) {
            if let Some(x) = v.pointer(&pointer) {
                self.learn(record, &owner, x, is_text);
            }
        }
    }

    /// Notes the references a stored change set leaves its places holding.
    pub(crate) fn learn_change(&mut self, v: &Value, is_text: &dyn Fn(&str) -> bool) {
        for (record, owner, _, after) in change_records(v) {
            if let Some(x) = v.pointer(&after) {
                self.learn(record, &owner, x, is_text);
            }
        }
    }
}
