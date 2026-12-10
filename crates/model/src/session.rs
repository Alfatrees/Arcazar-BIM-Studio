//! One open option of a project: the model, its derived values and its history (D4).
//!
//! The history only grows. Undo and redo are entries of their own. Each command's change
//! set is kept on the undo stack; undo applies it backward, redo forward (D-030 item 5).
//! A saved state holds the model and both stacks, so undo works after opening from one.

use std::collections::BTreeSet;

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::canon::{canonical, sha256_hex};
use crate::change::Change;
use crate::derived::{Counters, Derived, SITE};
use crate::entry::{Entry, EntryKind, RawCommand};
use crate::error::{ErrorCode, ModelError, invalid};
use crate::id::{Author, Id};
use crate::object::{Body, Model, Parent, SketchShape};
use crate::registry::Registry;

/// A saved state is due after every this many entries (specification section 5).
pub const SAVE_EVERY: u64 = 200;

/// The format of a saved state.
const SAVED_FORMAT: u32 = 1;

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
    project: Id,
    option: Id,
    sequence: u64,
    model: Model,
    undo: Vec<Step>,
    redo: Vec<Step>,
}

impl SavedState {
    /// The sequence of the last entry it includes; 0 for an option's first state.
    #[must_use]
    pub fn sequence(&self) -> u64 {
        self.sequence
    }

    /// The option it belongs to.
    #[must_use]
    pub fn option(&self) -> &Id {
        &self.option
    }
}

/// An option: a branch of the project's history (R5).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct OptionRecord {
    /// The option's identity.
    pub id: Id,
    /// Its name.
    pub name: String,
    /// The option it branched from.
    pub parent: Option<Id>,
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
    project: Id,
    option: Id,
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
}

impl Session {
    /// An empty model in `project` and `option`, with the standard registry.
    #[must_use]
    pub fn new(project: Id, option: Id) -> Self {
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
        }
    }

    /// Opens from an optional saved state and the entries after it, with the standard
    /// registry. See [`Session::open_with`].
    ///
    /// # Errors
    ///
    /// As [`Session::open_with`].
    pub fn open(
        project: Id,
        option: Id,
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
        project: Id,
        option: Id,
        saved: Option<SavedState>,
        entries: Vec<Entry>,
    ) -> Result<(Self, Vec<Entry>), ModelError> {
        let mut s = Self::new(project, option);
        s.registry = registry;
        if let Some(st) = saved {
            if st.format != SAVED_FORMAT {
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
            s.model = st.model;
            s.sequence = st.sequence;
            s.before = st.sequence;
            s.undo = st.undo;
            s.redo = st.redo;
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
                    let change = cmd.plan(&s.model).map_err(at)?;
                    s.commit(change, e.sequence).map_err(at)?;
                    if let Some(up) = up
                        && !upgraded.contains(&e.sequence)
                    {
                        pending.push((e.clone(), up));
                    }
                }
                EntryKind::Undo => {
                    s.step_back().map_err(at)?;
                }
                EntryKind::Redo => {
                    s.step_forward().map_err(at)?;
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

    /// Applies the change set to the model and regenerates. On a geometry error the
    /// change is taken back and the model is as before.
    fn run(&mut self, change: &Change, forward: bool) -> Result<(), ModelError> {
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
        for (k, n) in std::mem::take(&mut self.derived.counters) {
            *before.entry(k).or_insert(0) += n;
        }
        self.derived.counters = before;
        Ok(())
    }

    fn commit(&mut self, change: Change, sequence: u64) -> Result<(), ModelError> {
        self.run(&change, true)?;
        self.undo.push(Step { sequence, change });
        self.redo.clear();
        Ok(())
    }

    fn step_back(&mut self) -> Result<Change, ModelError> {
        let step = self
            .undo
            .pop()
            .ok_or_else(|| ModelError::new(ErrorCode::NothingToUndo, "there is nothing to undo"))?;
        if let Err(e) = self.run(&step.change, false) {
            self.undo.push(step);
            return Err(e);
        }
        let change = step.change.clone();
        self.redo.push(step);
        Ok(change)
    }

    fn step_forward(&mut self) -> Result<Change, ModelError> {
        let step = self
            .redo
            .pop()
            .ok_or_else(|| ModelError::new(ErrorCode::NothingToRedo, "there is nothing to redo"))?;
        if let Err(e) = self.run(&step.change, true) {
            self.redo.push(step);
            return Err(e);
        }
        let change = step.change.clone();
        self.undo.push(step);
        Ok(change)
    }

    fn record(
        &mut self,
        kind: EntryKind,
        command: Option<RawCommand>,
        author: Author,
        time: i64,
        change: &Change,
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
        let change = cmd.plan(&self.model)?;
        let seq = self.sequence + 1;
        let ((), fresh) = self.counted(|s| s.commit(change.clone(), seq))?;
        Ok(self.record(
            EntryKind::Command,
            Some(command),
            author,
            time,
            &change,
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
        let (change, fresh) = self.counted(Self::step_back)?;
        Ok(self.record(EntryKind::Undo, None, author, time, &change, fresh))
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
        let (change, fresh) = self.counted(Self::step_forward)?;
        Ok(self.record(EntryKind::Redo, None, author, time, &change, fresh))
    }

    /// The canonical form of the model: project, site, objects and derived values. The
    /// used identities and the undo stacks are not part of it.
    #[must_use]
    pub fn canonical(&self) -> String {
        let derived: serde_json::Map<String, Value> = self
            .derived
            .values
            .iter()
            .map(|(k, v)| (k.clone(), json!(v)))
            .collect();
        let v = json!({
            "project": self.model.project,
            "site": self.model.site,
            "objects": self.model.objects,
            "derived": derived,
        });
        canonical(&v)
    }

    /// SHA-256 of the canonical form of the model, as 64 hex digits (R1).
    #[must_use]
    pub fn state_hash(&self) -> String {
        sha256_hex(&self.canonical())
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
    pub fn branch(&self, id: Id, name: &str) -> Result<(OptionRecord, SavedState), ModelError> {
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
    pub fn project(&self) -> &Id {
        &self.project
    }

    /// The option.
    #[must_use]
    pub fn option(&self) -> &Id {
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
        let id = Id::parse(id).ok()?;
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

    /// The site's name as a target: `site`.
    #[must_use]
    pub fn site_target() -> &'static str {
        SITE
    }
}

fn info(id: &Id, o: &crate::object::Object) -> ObjectInfo {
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
