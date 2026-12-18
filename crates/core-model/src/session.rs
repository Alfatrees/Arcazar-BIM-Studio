//! One open option of a project: the model, its derived values and its history (D4).
//!
//! The history only grows. Undo and redo are entries of their own. Each command's change
//! set is kept on the undo stack; undo applies it backward, redo forward (D-030 item 5).
//! A saved state holds the model and both stacks, so undo works after opening from one.

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::canon::{canonical, canonical_table, sha256_hex_of};
use crate::change::Change;
use crate::command::Command;
use crate::derived::{Counters, Derived, SITE};
use crate::entry::{Entry, EntryKind, RawCommand};
use crate::error::{ErrorCode, ModelError, invalid};
use crate::id::{Author, BranchId, ObjectId, ProjectId};
use crate::object::{Body, Model, Parent, SketchShape};
use crate::property::{self, MILESTONE, PropertyReading, RecRef};
use crate::registry::Registry;

/// A saved state is due after every this many entries (specification section 5).
pub const SAVE_EVERY: u64 = 200;

/// The format of a saved state. Format 2 (B0.11, D-088 item 10) adds the positions of the
/// last change of each element and property; format 1 still opens, without them. Format 3
/// (B0.12, D-102 item 7) may hold space outlines, grids, the programme and the adjacency
/// changes; formats 1 and 2 hold none and open unchanged.
const SAVED_FORMAT: u32 = 3;

/// The history position of the last change, by element (`project`, `site` or an identity).
type ChangedAt = BTreeMap<String, u64>;
/// The history position of the last change, by element, then by property.
type PropertyChangedAt = BTreeMap<String, BTreeMap<String, u64>>;

/// One undoable step: the sequence of the command entry and its change set.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
struct Step {
    sequence: u64,
    change: Change,
}

/// A saved state: the model, every identity used, and the undo and redo stacks, as they
/// were after the entry `sequence`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SavedState {
    format: u32,
    project: ProjectId,
    option: BranchId,
    sequence: u64,
    model: Model,
    undo: Vec<Step>,
    redo: Vec<Step>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    changed: ChangedAt,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    property_changed: PropertyChangedAt,
}

impl SavedState {
    /// The sequence of the last entry it includes; 0 for an option's first state.
    #[must_use]
    pub fn sequence(&self) -> u64 {
        self.sequence
    }

    /// The option it belongs to.
    #[must_use]
    pub fn option(&self) -> &BranchId {
        &self.option
    }
}

/// An option: a branch of the project's history (R5).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct OptionRecord {
    /// The option's identity.
    pub id: BranchId,
    /// Its name.
    pub name: String,
    /// The option it branched from.
    pub parent: Option<BranchId>,
    /// The parent's sequence it branched at.
    pub branched_at: u64,
}

/// The result of an applied command, undo or redo.
#[derive(Debug, Clone, PartialEq)]
pub struct Applied {
    /// The new history entry.
    pub entry: Entry,
    /// What changed: `project`, `site`, then object identities.
    pub changed: Vec<String>,
    /// The elements whose register row changes: those changed, those whose computed values
    /// were worked out again, and every element when the design phase or the project's
    /// definitions change (D-088 item 9).
    pub elements: Vec<String>,
    /// Derived values recomputed: (object identity or `site`, value name).
    pub recomputed: Vec<(String, String)>,
    /// True when a saved state is due.
    pub save_state_due: bool,
}

/// A short description of one object.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ObjectInfo {
    /// The identity.
    pub id: String,
    /// `zone`, `block`, `level`, `space` or `sketch`.
    pub kind: String,
    /// The parent's identity, or `site`.
    pub parent: String,
    /// For blocks and sketches: `box`, `bubble` or `free`.
    pub shape: Option<String>,
    /// For sketches: whether `sketch.promote` to a block would be accepted.
    pub promotable: bool,
}

/// One project option, open: the model, its derived values and its history.
#[derive(Debug, Clone)]
pub struct Session {
    project: ProjectId,
    option: BranchId,
    registry: Registry,
    model: Model,
    derived: Derived,
    sequence: u64,
    /// The sequence before the latest operation, so a saved state is due when that
    /// operation passed a multiple of `SAVE_EVERY`, even an `open` that added several.
    before: u64,
    history: Vec<Entry>,
    undo: Vec<Step>,
    redo: Vec<Step>,
    changed: ChangedAt,
    property_changed: PropertyChangedAt,
    /// The canonical text of each object, kept with the model: made whole on open, then
    /// remade only for the objects a change touches, so the state hash after a change costs
    /// what the change touched, not the model's size (D-094).
    texts: BTreeMap<ObjectId, String>,
}

/// The canonical text of every object of `model`.
fn texts_of(model: &Model) -> BTreeMap<ObjectId, String> {
    model
        .objects
        .iter()
        .map(|(id, o)| (id.clone(), canonical(&json!(o))))
        .collect()
}

impl Session {
    /// An empty model in `project` and `option`, with the standard registry.
    #[must_use]
    pub fn new(project: ProjectId, option: BranchId) -> Self {
        let model = Model::default();
        let derived = Derived::empty();
        Self {
            project,
            option,
            registry: Registry::standard(),
            model,
            derived,
            sequence: 0,
            before: 0,
            history: Vec::new(),
            undo: Vec::new(),
            redo: Vec::new(),
            changed: ChangedAt::new(),
            property_changed: PropertyChangedAt::new(),
            texts: BTreeMap::new(),
        }
    }

    /// Opens from an optional saved state and the entries after it, with the standard
    /// registry. See [`Session::open_with`].
    ///
    /// # Errors
    ///
    /// As [`Session::open_with`].
    pub fn open(
        project: ProjectId,
        option: BranchId,
        saved: Option<SavedState>,
        entries: Vec<Entry>,
    ) -> Result<(Self, Vec<Entry>), ModelError> {
        Self::open_with(Registry::standard(), project, option, saved, entries)
    }

    /// Opens from an optional saved state and the entries after it, replaying them in
    /// order. Returns the model and the `upgrade` entries to append to the history: one for
    /// each entry written in an older format version that has none yet (R6).
    ///
    /// # Errors
    ///
    /// `InvalidArgument` when the saved state or an entry belongs to another project or
    /// option, or a sequence is out of order; otherwise the error of the first entry that
    /// cannot be replayed.
    pub fn open_with(
        registry: Registry,
        project: ProjectId,
        option: BranchId,
        saved: Option<SavedState>,
        entries: Vec<Entry>,
    ) -> Result<(Self, Vec<Entry>), ModelError> {
        let mut s = Self::new(project, option);
        s.registry = registry;
        if let Some(st) = saved {
            if !(1..=SAVED_FORMAT).contains(&st.format) {
                return Err(invalid(format!(
                    "saved state format {} is not known",
                    st.format
                )));
            }
            if st.project != s.project || st.option != s.option {
                return Err(invalid(
                    "the saved state belongs to another project or option",
                ));
            }
            s.derived = Derived::rebuild(&st.model)?;
            s.texts = texts_of(&st.model);
            s.model = st.model;
            s.sequence = st.sequence;
            s.before = st.sequence;
            s.undo = st.undo;
            s.redo = st.redo;
            s.changed = st.changed;
            s.property_changed = st.property_changed;
        }
        let upgraded: BTreeSet<u64> = entries.iter().filter_map(|e| e.upgrade_of).collect();
        let mut pending = Vec::new();
        for e in entries {
            if e.project != s.project || e.option != s.option {
                return Err(invalid(format!(
                    "entry {} belongs to another project or option",
                    e.sequence
                )));
            }
            if e.sequence != s.sequence + 1 {
                return Err(invalid(format!(
                    "entry {} follows entry {}; sequences have no gaps",
                    e.sequence, s.sequence
                )));
            }
            let at = |err: ModelError| {
                ModelError::new(err.code, format!("entry {}: {}", e.sequence, err.message))
            };
            match e.kind {
                EntryKind::Command => {
                    let raw = e
                        .command
                        .as_ref()
                        .ok_or_else(|| invalid(format!("entry {} has no command", e.sequence)))?;
                    let (cmd, up) = s.registry.read(raw).map_err(at)?;
                    let change = cmd.plan(&s.model, &e.author).map_err(at)?;
                    s.commit(change, e.sequence).map_err(at)?;
                    if let Some(up) = up
                        && !upgraded.contains(&e.sequence)
                    {
                        pending.push((e.clone(), up));
                    }
                }
                EntryKind::Undo => {
                    s.step_back(e.sequence).map_err(at)?;
                }
                EntryKind::Redo => {
                    s.step_forward(e.sequence).map_err(at)?;
                }
                EntryKind::Upgrade => {}
            }
            s.sequence = e.sequence;
            s.history.push(e);
        }
        let mut out = Vec::new();
        for (original, up) in pending {
            s.sequence += 1;
            let entry = Entry {
                project: s.project.clone(),
                option: s.option.clone(),
                sequence: s.sequence,
                author: original.author.clone(),
                kind: EntryKind::Upgrade,
                command: Some(up),
                upgrade_of: Some(original.sequence),
                time: original.time,
            };
            s.history.push(entry.clone());
            out.push(entry);
        }
        s.derived.counters.clear();
        Ok((s, out))
    }

    /// Applies the change set to the model and regenerates, as history entry `seq`. On a
    /// geometry error the change is taken back and the model is as before. Returns the
    /// elements whose row changed, and notes `seq` as their last change.
    fn run(&mut self, change: &Change, forward: bool, seq: u64) -> Result<Vec<String>, ModelError> {
        // Counters of this change only, merged in on success. Setting the table aside
        // instead of copying it keeps each step's cost independent of the table's size.
        let mut before = std::mem::take(&mut self.derived.counters);
        change.apply(&mut self.model, forward);
        if let Err(e) = self.derived.regenerate(&self.model, change, forward) {
            change.apply(&mut self.model, !forward);
            // The model is back as it was. If regenerating its values fails too, rebuild
            // them all from it; if even that fails, say so rather than keep stale values.
            if self
                .derived
                .regenerate(&self.model, change, !forward)
                .is_err()
            {
                self.derived = Derived::rebuild(&self.model)?;
            }
            self.derived.counters = before;
            return Err(e);
        }
        let mut targets: Vec<String> = Vec::new();
        for (k, n) in std::mem::take(&mut self.derived.counters) {
            if targets.last() != Some(&k.0) {
                targets.push(k.0.clone());
            }
            *before.entry(k).or_insert(0) += n;
        }
        self.derived.counters = before;
        // Only on success: a change taken back leaves the model, and so its texts, as before.
        for c in &change.objects {
            match self.model.objects.get(&c.id) {
                Some(o) => {
                    self.texts.insert(c.id.clone(), canonical(&json!(o)));
                }
                None => {
                    self.texts.remove(&c.id);
                }
            }
        }
        Ok(self.note_changes(change, forward, seq, targets))
    }

    /// Notes `seq` as the last change of every element and property the change touched,
    /// and returns the elements whose row changed (D-088 items 5 and 9).
    fn note_changes(
        &mut self,
        change: &Change,
        forward: bool,
        seq: u64,
        targets: Vec<String>,
    ) -> Vec<String> {
        let mut out: Vec<String> = Vec::new();
        let add = |out: &mut Vec<String>, e: &str| {
            if !out.iter().any(|x| x == e) {
                out.push(e.to_string());
            }
        };
        let mut every = change.definitions.is_some();
        let mut touched: Vec<(String, Vec<String>)> = Vec::new();
        if let Some((b, a)) = &change.project {
            let (old, new) = orient(forward, b, a);
            let props = property::differ(
                self.model.catalogue(),
                Some(RecRef::Project(old)),
                Some(RecRef::Project(new)),
            );
            every |= props.iter().any(|p| p == MILESTONE);
            touched.push(("project".to_string(), props));
        }
        if let Some((b, a)) = &change.site {
            let (old, new) = orient(forward, b, a);
            touched.push((
                "site".to_string(),
                property::differ(
                    self.model.catalogue(),
                    Some(RecRef::Site(old)),
                    Some(RecRef::Site(new)),
                ),
            ));
        }
        for c in &change.objects {
            let (old, new) = orient(forward, &c.before, &c.after);
            touched.push((
                c.id.as_str().to_string(),
                property::differ(
                    self.model.catalogue(),
                    old.as_ref().map(RecRef::Object),
                    new.as_ref().map(RecRef::Object),
                ),
            ));
        }
        for (e, props) in touched {
            add(&mut out, &e);
            let at = self.property_changed.entry(e).or_default();
            for p in props {
                at.insert(p, seq);
            }
        }
        for t in &targets {
            add(&mut out, t);
        }
        if every {
            add(&mut out, "project");
            add(&mut out, "site");
            for id in self.model.objects.keys() {
                add(&mut out, id.as_str());
            }
        }
        for e in &out {
            self.changed.insert(e.clone(), seq);
        }
        out
    }

    fn commit(&mut self, change: Change, sequence: u64) -> Result<Vec<String>, ModelError> {
        let elements = self.run(&change, true, sequence)?;
        self.undo.push(Step { sequence, change });
        self.redo.clear();
        Ok(elements)
    }

    fn step_back(&mut self, seq: u64) -> Result<(Change, Vec<String>), ModelError> {
        let step = self
            .undo
            .pop()
            .ok_or_else(|| ModelError::new(ErrorCode::NothingToUndo, "there is nothing to undo"))?;
        let elements = match self.run(&step.change, false, seq) {
            Ok(e) => e,
            Err(e) => {
                self.undo.push(step);
                return Err(e);
            }
        };
        let change = step.change.clone();
        self.redo.push(step);
        Ok((change, elements))
    }

    fn step_forward(&mut self, seq: u64) -> Result<(Change, Vec<String>), ModelError> {
        let step = self
            .redo
            .pop()
            .ok_or_else(|| ModelError::new(ErrorCode::NothingToRedo, "there is nothing to redo"))?;
        let elements = match self.run(&step.change, true, seq) {
            Ok(e) => e,
            Err(e) => {
                self.redo.push(step);
                return Err(e);
            }
        };
        let change = step.change.clone();
        self.undo.push(step);
        Ok((change, elements))
    }

    fn record(
        &mut self,
        kind: EntryKind,
        command: Option<RawCommand>,
        author: Author,
        time: i64,
        (change, elements): (&Change, Vec<String>),
        fresh: Counters,
    ) -> Applied {
        self.before = self.sequence;
        self.sequence += 1;
        let entry = Entry {
            project: self.project.clone(),
            option: self.option.clone(),
            sequence: self.sequence,
            author,
            kind,
            command,
            upgrade_of: None,
            time,
        };
        self.history.push(entry.clone());
        let recomputed = fresh.keys().cloned().collect();
        for (k, n) in fresh {
            *self.derived.counters.entry(k).or_insert(0) += n;
        }
        Applied {
            entry,
            changed: change.changed(),
            elements,
            recomputed,
            save_state_due: self.save_state_due(),
        }
    }

    /// Runs `f` with fresh counters; returns its result and what it recomputed, leaving
    /// the counters as they were.
    fn counted<T>(
        &mut self,
        f: impl FnOnce(&mut Self) -> Result<T, ModelError>,
    ) -> Result<(T, Counters), ModelError> {
        let saved = std::mem::take(&mut self.derived.counters);
        let result = f(self);
        let fresh = std::mem::replace(&mut self.derived.counters, saved);
        result.map(|t| (t, fresh))
    }

    /// Applies one command: validated first, then applied completely, or refused with the
    /// model unchanged (R9). The new entry carries `author` and `time` as given.
    ///
    /// # Errors
    ///
    /// The error that explains why the command was refused.
    pub fn apply(
        &mut self,
        command: RawCommand,
        author: Author,
        time: i64,
    ) -> Result<Applied, ModelError> {
        let (cmd, _) = self.registry.read(&command)?;
        let change = match &cmd {
            // Out-of-date lines are judged only here, at first apply, in line order with
            // every other fault (D-088 items 5 and 6).
            Command::SetProperties(a) => {
                let fresh = |e: &str, p: &str, seen_at: u64| {
                    (self.property_changed_at(e, p) > seen_at)
                        .then(|| self.property(e, p).map_or(Value::Null, |r| r.value))
                };
                let set = property::plan_set(&self.model, a, &author, Some(&fresh))?;
                crate::command::follow_blocks(&self.model, set)?
            }
            _ => cmd.plan(&self.model, &author)?,
        };
        let seq = self.sequence + 1;
        let (elements, fresh) = self.counted(|s| s.commit(change.clone(), seq))?;
        Ok(self.record(
            EntryKind::Command,
            Some(command),
            author,
            time,
            (&change, elements),
            fresh,
        ))
    }

    /// Applies one command given as JSON text `{name, version, args}`.
    ///
    /// # Errors
    ///
    /// `InvalidArgument` for text that is not such an object; otherwise as [`Session::apply`].
    pub fn apply_text(
        &mut self,
        text: &str,
        author: Author,
        time: i64,
    ) -> Result<Applied, ModelError> {
        let command: RawCommand = serde_json::from_str(text).map_err(|e| {
            invalid(format!(
                "a command is JSON text {{name, version, args}}: {e}"
            ))
        })?;
        self.apply(command, author, time)
    }

    /// Undoes the last command still in effect.
    ///
    /// # Errors
    ///
    /// `NothingToUndo`.
    pub fn undo(&mut self, author: Author, time: i64) -> Result<Applied, ModelError> {
        let seq = self.sequence + 1;
        let ((change, elements), fresh) = self.counted(|s| s.step_back(seq))?;
        Ok(self.record(
            EntryKind::Undo,
            None,
            author,
            time,
            (&change, elements),
            fresh,
        ))
    }

    /// The sequence of the command entry an undo would act on now, if any.
    #[must_use]
    pub fn undo_target(&self) -> Option<u64> {
        self.undo.last().map(|s| s.sequence)
    }

    /// The sequence of the command entry a redo would act on now, if any.
    #[must_use]
    pub fn redo_target(&self) -> Option<u64> {
        self.redo.last().map(|s| s.sequence)
    }

    /// Redoes the last undone command.
    ///
    /// # Errors
    ///
    /// `NothingToRedo`.
    pub fn redo(&mut self, author: Author, time: i64) -> Result<Applied, ModelError> {
        let seq = self.sequence + 1;
        let ((change, elements), fresh) = self.counted(|s| s.step_forward(seq))?;
        Ok(self.record(
            EntryKind::Redo,
            None,
            author,
            time,
            (&change, elements),
            fresh,
        ))
    }

    /// The canonical form of the model: project, site, objects and derived values. The
    /// used identities and the undo stacks are not part of it.
    #[must_use]
    pub fn canonical(&self) -> String {
        let mut out = Vec::new();
        self.write_canonical(&mut |piece| out.extend_from_slice(piece));
        String::from_utf8(out).unwrap_or_default()
    }

    /// Writes the canonical form in pieces, in order: the same text as the canonical form of
    /// the whole model taken as one value, with each object's text as kept (D-094). The
    /// members in key order: `definitions` (only once a project defines a property, so older
    /// state hashes stay; D-088 item 1), `derived`, `objects`, `project`, `site`.
    fn write_canonical(&self, put: &mut dyn FnMut(&[u8])) {
        put(b"{");
        if !self.model.definitions.is_empty() {
            put(b"\"definitions\":");
            put(canonical(&json!(self.model.definitions)).as_bytes());
            put(b",");
        }
        put(b"\"derived\":");
        put(canonical_table(&self.derived.values).as_bytes());
        put(b",\"objects\":{");
        // In identity order, which is the order of the text: an identity is 32 lower-case
        // hex digits, written as it is.
        for (i, (id, text)) in self.texts.iter().enumerate() {
            if i > 0 {
                put(b",");
            }
            put(b"\"");
            put(id.as_str().as_bytes());
            put(b"\":");
            put(text.as_bytes());
        }
        put(b"},\"project\":");
        put(canonical(&json!(self.model.project)).as_bytes());
        put(b",\"site\":");
        put(canonical(&json!(self.model.site)).as_bytes());
        put(b"}");
    }

    /// SHA-256 of the canonical form of the model, as 64 hex digits (R1).
    #[must_use]
    pub fn state_hash(&self) -> String {
        sha256_hex_of(|put| self.write_canonical(put))
    }

    /// A saved state of the present model (R2).
    #[must_use]
    pub fn save_state(&self) -> SavedState {
        SavedState {
            format: SAVED_FORMAT,
            project: self.project.clone(),
            option: self.option.clone(),
            sequence: self.sequence,
            model: self.model.clone(),
            undo: self.undo.clone(),
            redo: self.redo.clone(),
            changed: self.changed.clone(),
            property_changed: self.property_changed.clone(),
        }
    }

    /// True when the last entry's sequence is a multiple of 200.
    #[must_use]
    pub fn save_state_due(&self) -> bool {
        self.sequence / SAVE_EVERY > self.before / SAVE_EVERY
    }

    /// A new option starting from the present state: its record, and its first saved
    /// state, at sequence 0 with an empty undo stack (D-030 item 6).
    ///
    /// # Errors
    ///
    /// `InvalidArgument` when `id` is this option's own identity.
    pub fn branch(
        &self,
        id: BranchId,
        name: &str,
    ) -> Result<(OptionRecord, SavedState), ModelError> {
        if id == self.option {
            return Err(invalid("a new option needs its own identity"));
        }
        let record = OptionRecord {
            id: id.clone(),
            name: name.to_string(),
            parent: Some(self.option.clone()),
            branched_at: self.sequence,
        };
        let state = SavedState {
            format: SAVED_FORMAT,
            project: self.project.clone(),
            option: id,
            sequence: 0,
            model: self.model.clone(),
            undo: Vec::new(),
            redo: Vec::new(),
            changed: ChangedAt::new(),
            property_changed: PropertyChangedAt::new(),
        };
        Ok((record, state))
    }

    /// The entries of this option read or written since it was opened.
    #[must_use]
    pub fn history(&self) -> &[Entry] {
        &self.history
    }

    /// The project.
    #[must_use]
    pub fn project(&self) -> &ProjectId {
        &self.project
    }

    /// The option.
    #[must_use]
    pub fn option(&self) -> &BranchId {
        &self.option
    }

    /// The sequence of the last entry.
    #[must_use]
    pub fn sequence(&self) -> u64 {
        self.sequence
    }

    /// The rebuild counters since the last call, by (object identity or `site`, value
    /// name), and resets them (V3).
    pub fn take_counters(&mut self) -> Counters {
        std::mem::take(&mut self.derived.counters)
    }

    /// A derived value of an object (by identity) or of the site (`site`). Areas in m²,
    /// lengths in metres, ratios without unit.
    #[must_use]
    pub fn value(&self, target: &str, name: &str) -> Option<f64> {
        self.derived
            .values
            .get(target)
            .and_then(|m| m.get(name))
            .copied()
    }

    /// All derived values of an object or of the site, by name.
    #[must_use]
    pub fn values(&self, target: &str) -> Vec<(String, f64)> {
        self.derived
            .values
            .get(target)
            .map(|m| m.iter().map(|(k, v)| ((*k).to_string(), *v)).collect())
            .unwrap_or_default()
    }

    /// The model's records.
    #[must_use]
    pub fn model(&self) -> &Model {
        &self.model
    }

    /// One object.
    #[must_use]
    pub fn object(&self, id: &str) -> Option<ObjectInfo> {
        let id = ObjectId::parse(id).ok()?;
        self.model.objects.get(&id).map(|o| info(&id, o))
    }

    /// Every object, in identity order.
    #[must_use]
    pub fn objects(&self) -> Vec<ObjectInfo> {
        self.model
            .objects
            .iter()
            .map(|(id, o)| info(id, o))
            .collect()
    }

    /// True when the site has a plot.
    #[must_use]
    pub fn has_plot(&self) -> bool {
        self.model.site.plot.is_some()
    }

    /// Every property of element `element` (`project`, `site` or an object's identity): the
    /// catalogue's, in its order, then the project's own. Values in SI units (B0.11, R2).
    ///
    /// # Errors
    ///
    /// `core.model.unknown_element` when there is no such element.
    pub fn properties(&self, element: &str) -> Result<Vec<PropertyReading>, ModelError> {
        property::readings(&self.model, element, |name| self.value(element, name))
    }

    /// The element's properties as the Properties panel shows them, in the project's units,
    /// with the history position they were read at: the `seen_at` of an edit made from them
    /// (B0.11 D1, D-097).
    ///
    /// # Errors
    ///
    /// `core.model.unknown_element` when there is no such element.
    pub fn shown_properties(
        &self,
        element: &str,
    ) -> Result<(u64, Vec<crate::ShownProperty>), ModelError> {
        let readings = self.properties(element)?;
        let shown = crate::answer::shown(&self.model, readings, &self.unit_choice())?;
        Ok((self.sequence(), shown))
    }

    /// Reads the text a person typed for one property of an element into the value an
    /// `object.set_properties` line carries (B0.11 D1, D-097).
    ///
    /// # Errors
    ///
    /// `core.model.unknown_element`, `core.catalogue.unknown_property`,
    /// `core.model.unreadable_answer` or `core.units.unreadable`.
    pub fn read_answer(
        &self,
        element: &str,
        property: &str,
        text: &str,
    ) -> Result<serde_json::Value, ModelError> {
        self.properties(element)?;
        let def = crate::answer::definition(&self.model, property)?;
        crate::answer::read(&def, text, &self.unit_choice())
    }

    /// One property of an element, if the element exists and has it.
    #[must_use]
    pub fn property(&self, element: &str, id: &str) -> Option<PropertyReading> {
        self.properties(element)
            .ok()?
            .into_iter()
            .find(|r| r.id == id)
    }

    /// The history position of the last entry that changed the element's register row; 0
    /// when none since the option began or since a format 1 saved state (D-088 item 9).
    #[must_use]
    pub fn changed_at(&self, element: &str) -> u64 {
        self.changed.get(element).copied().unwrap_or(0)
    }

    /// The history position of the last entry that changed one property of an element, or
    /// who gave it; 0 when none (D-088 item 5).
    #[must_use]
    pub fn property_changed_at(&self, element: &str, property: &str) -> u64 {
        self.property_changed
            .get(element)
            .and_then(|m| m.get(property))
            .copied()
            .unwrap_or(0)
    }

    /// The project's choice of units, for showing and reading values (`core.units`,
    /// D-090).
    #[must_use]
    pub fn unit_choice(&self) -> units::UnitChoice {
        property::unit_choice(&self.model)
    }

    /// The site's name as a target: `site`.
    #[must_use]
    pub fn site_target() -> &'static str {
        SITE
    }
}

/// `(before, after)` of a change step: as recorded going forward, swapped going back.
fn orient<T>(forward: bool, before: T, after: T) -> (T, T) {
    if forward {
        (before, after)
    } else {
        (after, before)
    }
}

fn info(id: &ObjectId, o: &crate::object::Object) -> ObjectInfo {
    let promotable = matches!(
        &o.body,
        Body::Sketch {
            shape: SketchShape::Box {
                floors: Some(_),
                floor_height: Some(_),
                ..
            } | SketchShape::Free {
                floors: Some(_),
                floor_height: Some(_),
                ..
            },
            ..
        }
    ) && o.parent == Parent::Site;
    ObjectInfo {
        id: id.as_str().to_string(),
        kind: o.body.kind().to_string(),
        parent: o.parent.as_str().to_string(),
        shape: o.body.shape_kind().map(str::to_string),
        promotable,
    }
}
