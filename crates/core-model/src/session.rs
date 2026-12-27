//! One open branch of a project: the model, its derived values and its history (D4; B0.14).
//!
//! The history only grows, and each entry carries its change set: opening replays those as
//! facts and plans no command again (R9). Undo and redo are entries of their own, stepping
//! back through the branch whoever made the change (D-134); the branch's stacks live with
//! the host, outside saved states (R10), and an undo changes only what still holds the
//! step's value, or nothing (R28).

use std::collections::{BTreeMap, BTreeSet};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::bundle::Bundle;
use crate::canon::{canonical, canonical_table, sha256_hex, sha256_hex_of};
use crate::change::{Change, ObjectChange};
use crate::command::Command;
use crate::context::Context;
use crate::derived::{Counters, Derived, SITE};
use crate::entry::{Entry, EntryKind, RawCommand};
use crate::error::{ErrorCode, ModelError, invalid};
use crate::id::{BranchId, ClientId, GroupId, ObjectId, ProjectId};
use crate::marks::{self, PropertyChangedAt};
use crate::object::{Body, Model, Parent, SketchShape};
use crate::property::{self, MILESTONE, PropertyReading, RecRef};
use crate::registry::Registry;
use crate::stacks::{StackEffect, StackOp, Stacks, Step, actor_of};
use crate::texts::{Book, Record, TextRef, Texts, hide_arguments, refs_by_text};
use crate::undo::{self, Conflict};

/// A saved state is due after every this many entries (specification section 5).
pub const SAVE_EVERY: u64 = 200;

/// The format of a saved state. Format 4 (B0.14) holds no undo data, carries the epoch,
/// the pin and the stored-state fingerprint; formats 1 to 3 are refused (R16, D-115). Format 5
/// (B0.9, D-186) differs from it only in how [`marks`] writes the marks of the properties.
const SAVED_FORMAT: u32 = 5;
/// The oldest format that is still read.
const OLDEST_READ: u32 = 4;

/// The engine version that makes entries: the interface's version (B0.14 Q12).
pub const ENGINE: &str = "0.14.0";

/// The epoch of every project: raised only by a restore, which B0 does not build (Q9).
pub const FIRST_EPOCH: u64 = 1;

/// The history position of the last change, by element (`project`, `site` or an identity).
type ChangedAt = BTreeMap<String, u64>;

/// The catalogue a project is pinned to (R11).
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct Pin {
    /// The fingerprint of the standard bundle, 64 hex digits.
    pub standard: String,
    /// Its `catalogue_version`.
    pub catalogue_version: String,
}

/// A saved state: the model and what goes with it, as it was after the entry `sequence`.
/// It holds no undo data (R10). An older format is read only far enough to refuse it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[cfg_attr(feature = "schema", derive(schemars::JsonSchema))]
pub struct SavedState {
    format: u32,
    project: ProjectId,
    option: BranchId,
    #[serde(default)]
    epoch: u64,
    sequence: u64,
    #[serde(default)]
    pin: Pin,
    model: Value,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    changed: ChangedAt,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty", with = "marks")]
    #[cfg_attr(feature = "schema", schemars(with = "marks::Marks"))]
    property_changed: PropertyChangedAt,
    #[serde(default)]
    fingerprint: String,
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

    /// Its format.
    #[must_use]
    pub fn format(&self) -> u32 {
        self.format
    }
}

/// What a branch is opened from, all kept by the host.
#[derive(Debug, Clone)]
pub struct Opening {
    /// The project.
    pub project: ProjectId,
    /// The branch.
    pub branch: BranchId,
    /// The bundle of the project's pin: the model is computed only from it.
    pub bundle: Bundle,
    /// The latest saved state, if any.
    pub saved: Option<SavedState>,
    /// The entries after it, in order.
    pub entries: Vec<Entry>,
    /// The branch's undo and redo steps.
    pub stacks: Stacks,
    /// The texts behind the model's references.
    pub texts: Texts,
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
    /// The new history entry, for the host to store.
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
    /// What it did to the branch's undo and redo stacks, for the host to keep.
    pub stacks: StackEffect,
    /// The texts it wrote, for the host to keep.
    pub texts: Texts,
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

/// One project branch, open: the model, its derived values and its history.
#[derive(Debug, Clone)]
pub struct Session {
    project: ProjectId,
    option: BranchId,
    registry: Registry,
    model: Model,
    derived: Derived,
    epoch: u64,
    sequence: u64,
    /// The sequence before the latest operation, so a saved state is due when that
    /// operation passed a multiple of `SAVE_EVERY`, even an `open` that added several.
    before: u64,
    history: Vec<Entry>,
    stacks: Stacks,
    book: Book,
    changed: ChangedAt,
    property_changed: PropertyChangedAt,
    /// The canonical text of each object, kept with the model: made whole on open, then
    /// remade only for the objects a change touches, so the state hash after a change costs
    /// what the change touched, not the model's size (D-094).
    texts: BTreeMap<ObjectId, String>,
    pin: Pin,
    /// Where in the history each client identity's entry is.
    clients: BTreeMap<ClientId, usize>,
    /// The `upgrade` entries opening appended, for the host to store.
    upgrades: Vec<Entry>,
}

/// The canonical text of every object of `model`.
fn texts_of(model: &Model) -> BTreeMap<ObjectId, String> {
    model
        .objects
        .iter()
        .map(|(id, o)| (id.clone(), canonical(&json!(o))))
        .collect()
}

fn coded(code: ErrorCode, module_code: &'static str, message: impl Into<String>) -> ModelError {
    ModelError::new(code, message).with_module_code(module_code)
}

/// The parameter hash of an undo or redo, which has no arguments.
fn no_params() -> String {
    sha256_hex("null")
}

/// True when property `p` holds free text: a catalogue property or one the project
/// defines, of type `text`.
pub(crate) fn holds_text(m: &Model, p: &str) -> bool {
    m.catalogue()
        .property(p)
        .map(|d| d.data_type == "text")
        .or_else(|| m.definitions.get(p).map(|d| d.data_type == "text"))
        .unwrap_or(false)
}

/// A context's client identity and group, read, and the stored result of a resend.
type Sent = (Option<ClientId>, Option<GroupId>, Option<Applied>);

/// What one change made, gathered before it is recorded.
struct Made {
    kind: EntryKind,
    command: Option<RawCommand>,
    params_hash: String,
    client: Option<ClientId>,
    group: Option<GroupId>,
    stage: String,
    change: Change,
    elements: Vec<String>,
    fresh: Counters,
    stacks: StackEffect,
}

impl Session {
    /// An empty model in `project` and `option`, computed from `bundle`, which becomes its
    /// pin, with the standard registry.
    #[must_use]
    pub fn new(project: ProjectId, option: BranchId, bundle: Bundle) -> Self {
        let pin = Pin {
            standard: bundle.fingerprint().to_string(),
            catalogue_version: bundle.catalogue().catalogue_version.clone(),
        };
        let model = Model {
            bundle,
            ..Model::default()
        };
        Self {
            project,
            option,
            registry: Registry::standard(),
            model,
            derived: Derived::empty(),
            epoch: FIRST_EPOCH,
            sequence: 0,
            before: 0,
            history: Vec::new(),
            stacks: Stacks::default(),
            book: Book::default(),
            changed: ChangedAt::new(),
            property_changed: PropertyChangedAt::new(),
            texts: BTreeMap::new(),
            pin,
            clients: BTreeMap::new(),
            upgrades: Vec::new(),
        }
    }

    /// The same session with another registry of commands.
    #[must_use]
    pub fn with_registry(mut self, registry: Registry) -> Self {
        self.registry = registry;
        self
    }

    /// Opens a branch with the standard registry. See [`Session::open_with`].
    ///
    /// # Errors
    ///
    /// As [`Session::open_with`].
    pub fn open(opening: Opening) -> Result<Self, ModelError> {
        Self::open_with(Registry::standard(), opening)
    }

    /// Opens a branch: the saved state, then the entries after it replayed as facts, in
    /// order. Plans no command again and reads no catalogue (R9). An entry written in an
    /// older format version of its command is read through the registry's upgrade step,
    /// and an `upgrade` entry is appended for it once, for the host to store
    /// ([`Session::upgrades`]).
    ///
    /// # Errors
    ///
    /// `core.model.old_format` for a saved state of format 1, 2 or 3;
    /// `core.model.bundle_mismatch` when the saved state is pinned to another bundle;
    /// `core.model.fingerprint_mismatch` when the saved model is not the one it was saved
    /// as; `InvalidArgument` when the saved state or an entry belongs to another project,
    /// branch or epoch, or a sequence is out of order; otherwise the error of the first entry
    /// that cannot be replayed.
    pub fn open_with(registry: Registry, opening: Opening) -> Result<Self, ModelError> {
        let Opening {
            project,
            branch,
            bundle,
            saved,
            entries,
            stacks,
            texts,
        } = opening;
        let mut s = Self::new(project, branch, bundle).with_registry(registry);
        s.book = Book::new(texts);
        if let Some(st) = saved {
            s.load(st)?;
        }
        s.stacks = stacks;
        let mut pending = Vec::new();
        let upgraded: std::collections::BTreeSet<u64> =
            entries.iter().filter_map(|e| e.upgrade_of).collect();
        for e in entries {
            if e.project != s.project || e.option != s.option || e.epoch != s.epoch {
                return Err(invalid(format!(
                    "entry {} belongs to another project, branch or epoch",
                    e.sequence
                )));
            }
            if e.sequence != s.sequence + 1 {
                return Err(invalid(format!(
                    "entry {} follows entry {}; sequences have no gaps",
                    e.sequence, s.sequence
                )));
            }
            let at = |err: ModelError| ModelError {
                message: format!("entry {}: {}", e.sequence, err.message),
                ..err
            };
            if e.kind == EntryKind::Command {
                let raw = e
                    .command
                    .as_ref()
                    .ok_or_else(|| invalid(format!("entry {} has no command", e.sequence)))?;
                // The stored arguments hold references; the command is read with its texts.
                let mut shown = raw.clone();
                s.book.show(&mut shown.args).map_err(at)?;
                let (_, up) = s.registry.read(&shown).map_err(at)?;
                if let Some(up) = up
                    && !upgraded.contains(&e.sequence)
                {
                    let mut refs = BTreeMap::new();
                    refs_by_text(&raw.args, &shown.args, &mut refs);
                    pending.push((e.clone(), up, refs));
                }
            }
            if e.kind != EntryKind::Upgrade {
                let change = s.read_change(&e.change).map_err(at)?;
                s.run(&change, true, e.sequence).map_err(at)?;
                let m = &s.model;
                s.book.learn_change(&e.change, &|p| holds_text(m, p));
            }
            if let Some(c) = &e.client_id {
                s.clients.insert(c.clone(), s.history.len());
            }
            s.sequence = e.sequence;
            s.history.push(e);
        }
        for (original, mut up, refs) in pending {
            let params_hash = sha256_hex(&canonical(&up.args));
            hide_arguments(&up.name, &mut up.args, &refs);
            s.sequence += 1;
            let entry = Entry {
                project: s.project.clone(),
                option: s.option.clone(),
                epoch: s.epoch,
                sequence: s.sequence,
                author: original.author.clone(),
                kind: EntryKind::Upgrade,
                params_hash,
                command: Some(up),
                upgrade_of: Some(original.sequence),
                client_id: None,
                base: None,
                group: None,
                engine: ENGINE.to_string(),
                design_stage: s.model.project.stage.clone(),
                change: Value::Null,
                time: original.time,
            };
            s.history.push(entry.clone());
            s.upgrades.push(entry);
        }
        s.derived.counters.clear();
        Ok(s)
    }

    /// Takes in a saved state, refusing an old format, another pin or a changed model.
    fn load(&mut self, st: SavedState) -> Result<(), ModelError> {
        if st.format < OLDEST_READ {
            return Err(coded(
                ErrorCode::UnsupportedFormatVersion,
                "core.model.old_format",
                format!(
                    "This project was saved in an older format ({}) and cannot be opened. \
                     Make it again in this version",
                    st.format
                ),
            ));
        }
        if st.format > SAVED_FORMAT {
            return Err(coded(
                ErrorCode::UnsupportedFormatVersion,
                "core.model.new_format",
                format!(
                    "This project was saved by a newer version (format {}); update the \
                     application to open it",
                    st.format
                ),
            ));
        }
        if st.project != self.project || st.option != self.option {
            return Err(invalid(
                "the saved state belongs to another project or option",
            ));
        }
        if st.pin.standard != self.pin.standard {
            return Err(coded(
                ErrorCode::InvalidArgument,
                "core.model.bundle_mismatch",
                format!(
                    "This project is pinned to catalogue {} and was offered {}; it is never \
                     computed from another catalogue",
                    short(&st.pin.standard),
                    short(&self.pin.standard)
                ),
            ));
        }
        let mut shown = st.model.clone();
        self.book.show(&mut shown)?;
        let mut model: Model = serde_json::from_value(shown)
            .map_err(|e| invalid(format!("the saved model does not read: {e}")))?;
        model.bundle = self.model.bundle.clone();
        self.book.learn_model(&st.model, &|p| holds_text(&model, p));
        self.derived = Derived::rebuild(&model)?;
        self.texts = texts_of(&model);
        self.model = model;
        self.epoch = st.epoch.max(FIRST_EPOCH);
        self.sequence = st.sequence;
        self.before = st.sequence;
        self.changed = st.changed;
        self.property_changed = st.property_changed;
        // Left out where it is the newest of the element's own properties (format 5).
        marks::fill(&mut self.changed, &self.property_changed);
        self.pin = st.pin;
        // A format that is read always writes its fingerprint: one missing is a mismatch.
        if self.stored_fingerprint() != st.fingerprint {
            return Err(coded(
                ErrorCode::InvalidArgument,
                "core.model.fingerprint_mismatch",
                "The saved state does not match its fingerprint, so it cannot be opened",
            ));
        }
        Ok(())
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
            if old.is_none() || new.is_none() {
                // One that goes or comes back starts anew: a saved state holds no marks of what
                // is not there, and must open as the session that wrote it goes on.
                self.property_changed.remove(c.id.as_str());
            }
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

    /// The version of each element the change touches: the sequence of its last change.
    fn stamp(&self, change: &mut Change) {
        let mut v = BTreeMap::new();
        if change.project.is_some() || change.definitions.is_some() {
            v.insert("project".to_string(), self.changed_at("project"));
        }
        if change.site.is_some() {
            v.insert("site".to_string(), self.changed_at("site"));
        }
        for c in &change.objects {
            v.insert(c.id.as_str().to_string(), self.changed_at(c.id.as_str()));
        }
        change.versions = v;
    }

    /// A stored change set read back: each reference replaced by its text.
    fn read_change(&self, stored: &Value) -> Result<Change, ModelError> {
        let mut v = stored.clone();
        self.book.show(&mut v)?;
        serde_json::from_value(v).map_err(|e| invalid(format!("the change does not read: {e}")))
    }

    /// The reference the free text of `field` of `owner` holds now: `owner` is `project`,
    /// `site`, `definitions` or an object's identity; `field` is `name`, `use`, `label`,
    /// `properties/<id>`, `programme/rows/<n>/name` or `definitions/<id>/label` (R14).
    /// `None` when the place holds no text.
    #[must_use]
    pub fn text_ref(&self, owner: &str, field: &str) -> Option<TextRef> {
        self.book.current(owner, field).cloned()
    }

    fn record(&mut self, ctx: &Context, mut made: Made) -> Applied {
        self.before = self.sequence;
        self.sequence += 1;
        let m = &self.model;
        let (stored, written) = self
            .book
            .write_change(self.option.as_str(), &made.change, &|p| holds_text(m, p));
        // The step a command pushes takes its change set as stored.
        for op in &mut made.stacks.ops {
            if let StackOp::PushUndo { step } = op
                && step.change.is_null()
            {
                step.change = stored.clone();
            }
        }
        self.stacks.absorb(&made.stacks);
        let changed = made.change.changed();
        // The command's arguments are stored with each text the change wrote as its
        // reference; the parameter hash stays over the arguments as sent (Q7).
        let command = made.command.map(|mut c| {
            let mut refs = BTreeMap::new();
            let shown = serde_json::to_value(&made.change).unwrap_or(Value::Null);
            refs_by_text(&stored, &shown, &mut refs);
            hide_arguments(&c.name, &mut c.args, &refs);
            c
        });
        let entry = Entry {
            project: self.project.clone(),
            option: self.option.clone(),
            epoch: self.epoch,
            sequence: self.sequence,
            author: ctx.author.clone(),
            kind: made.kind,
            upgrade_of: None,
            params_hash: made.params_hash,
            client_id: made.client.clone(),
            base: ctx.base,
            group: made.group,
            engine: ENGINE.to_string(),
            design_stage: made.stage,
            command,
            change: stored,
            time: ctx.time,
        };
        if let Some(c) = made.client {
            self.clients.insert(c, self.history.len());
        }
        self.history.push(entry.clone());
        let recomputed = made.fresh.keys().cloned().collect();
        for (k, n) in made.fresh {
            *self.derived.counters.entry(k).or_insert(0) += n;
        }
        Applied {
            changed,
            entry,
            elements: made.elements,
            recomputed,
            save_state_due: self.save_state_due(),
            stacks: made.stacks,
            texts: written,
        }
    }

    /// The client identity and group of a context, read; and, for a client identity seen
    /// before, its stored result or the refusal of different values (R13).
    fn sent(&self, ctx: &Context, params_hash: &str) -> Result<Sent, ModelError> {
        let client = ctx.client.as_deref().map(ClientId::parse).transpose()?;
        let group = ctx.group.as_deref().map(GroupId::parse).transpose()?;
        if let Some(c) = &client
            && let Some(&i) = self.clients.get(c)
        {
            let e = &self.history[i];
            if e.params_hash != params_hash {
                return Err(coded(
                    ErrorCode::InvalidArgument,
                    "core.model.params_mismatch",
                    "This change was already sent with different values",
                ));
            }
            let again = Applied {
                entry: e.clone(),
                changed: self.read_change(&e.change)?.changed(),
                elements: Vec::new(),
                recomputed: Vec::new(),
                save_state_due: false,
                stacks: StackEffect::default(),
                texts: Texts::default(),
            };
            return Ok((client, group, Some(again)));
        }
        Ok((client, group, None))
    }

    /// Applies one command: validated first, then applied completely, or refused with the
    /// model unchanged (R9). The new entry carries the context's author, time, client
    /// identity, base and group. A second sending with the same client identity and the
    /// same arguments returns the first result and changes nothing. The session knows the
    /// client identities of the entries it holds, those after its saved state; the host
    /// refuses a client identity it stored before that state (R13).
    ///
    /// # Errors
    ///
    /// `core.model.params_mismatch` for a client identity sent before with other
    /// arguments; `InvalidArgument` for a client identity or group that is not 32
    /// lower-case hex digits; otherwise the error that explains why the command was refused.
    pub fn apply(&mut self, command: RawCommand, ctx: &Context) -> Result<Applied, ModelError> {
        let params_hash = sha256_hex(&canonical(&command.args));
        let (client, group, again) = self.sent(ctx, &params_hash)?;
        if let Some(a) = again {
            return Ok(a);
        }
        let author = &ctx.author;
        let mut change = self.plan(&command, author)?;
        self.stamp(&mut change);
        let stage = self.model.project.stage.clone();
        let seq = self.sequence + 1;
        let (elements, fresh) = self.counted(|s| s.run(&change, true, seq))?;
        // An approved catalogue upgrade is no undo step: the pin moves only by another
        // approved upgrade (R33, D-135). Like every change, it empties the redo stack.
        let undoable = command.name != "project.upgrade_catalogue";
        let push = undoable.then(|| StackOp::PushUndo {
            // Given its stored change set when recorded.
            step: Step {
                sequence: seq,
                actor: actor_of(author),
                group: group.clone(),
                change: Value::Null,
            },
        });
        let stacks = StackEffect {
            ops: push.into_iter().chain([StackOp::ClearRedo]).collect(),
        };
        Ok(self.record(
            ctx,
            Made {
                kind: EntryKind::Command,
                command: Some(command),
                params_hash,
                client,
                group,
                stage,
                change,
                elements,
                fresh,
                stacks,
            },
        ))
    }

    /// The change set `command` would make on the current state, changing nothing: what the
    /// authority reads to know which elements a command touches (B0.14, `core.authority`).
    /// The state's own checks run when it is applied.
    ///
    /// # Errors
    ///
    /// As [`Session::apply`], for a command refused before its change set is made.
    pub fn plan(
        &self,
        command: &RawCommand,
        author: &crate::id::Author,
    ) -> Result<Change, ModelError> {
        let (cmd, _) = self.registry.read(command)?;
        let change = match &cmd {
            // Out-of-date lines are judged only here, at first apply, in line order with
            // every other fault (D-088 items 5 and 6).
            Command::SetProperties(a) => {
                let fresh = |e: &str, p: &str, seen_at: u64| {
                    (self.property_changed_at(e, p) > seen_at)
                        .then(|| self.property(e, p).map_or(Value::Null, |r| r.value))
                };
                let set = property::plan_set(&self.model, a, author, Some(&fresh))?;
                crate::command::follow_blocks(&self.model, set)
            }
            _ => cmd.plan(&self.model, author),
        }?;
        crate::kept::unlocked(&self.model, &change)?;
        Ok(change)
    }

    /// The registry the session reads commands with.
    #[must_use]
    pub fn registry(&self) -> &Registry {
        &self.registry
    }

    /// The first result of `command` when its client identity was sent before with the same
    /// arguments, `None` when it was not: a resend is answered before any other check.
    ///
    /// # Errors
    ///
    /// As [`Session::apply`] for the client identity and group.
    pub fn resent(
        &self,
        command: &RawCommand,
        ctx: &Context,
    ) -> Result<Option<Applied>, ModelError> {
        let params_hash = sha256_hex(&canonical(&command.args));
        Ok(self.sent(ctx, &params_hash)?.2)
    }

    /// Applies one command given as JSON text `{name, version, args}`.
    ///
    /// # Errors
    ///
    /// `InvalidArgument` for text that is not such an object; otherwise as [`Session::apply`].
    pub fn apply_text(&mut self, text: &str, ctx: &Context) -> Result<Applied, ModelError> {
        let command: RawCommand = serde_json::from_str(text).map_err(|e| {
            invalid(format!(
                "a command is JSON text {{name, version, args}}: {e}"
            ))
        })?;
        self.apply(command, ctx)
    }

    /// Undoes the branch's latest step still in effect, whoever made it, or the whole run of
    /// its latest steps that share a group (D-134). Only values that still hold the step's
    /// value go back; the result is checked like any command's (R28).
    ///
    /// # Errors
    ///
    /// `NothingToUndo` when the branch has no step; `core.model.undo_conflict` naming the
    /// change in the way when a step's value no longer holds (stacks handed back out of step
    /// with the history), or the result would leave an object without its parent or with bad
    /// geometry. Nothing changes then. The newest change alone may be undone to an object
    /// without its parent, since that is how the model stood before it.
    pub fn undo(&mut self, ctx: &Context) -> Result<Applied, ModelError> {
        self.step(ctx, false)
    }

    /// Redoes the branch's last undone step, or the run of them that shares a group.
    ///
    /// # Errors
    ///
    /// `NothingToRedo` when the branch has none; otherwise as [`Session::undo`].
    pub fn redo(&mut self, ctx: &Context) -> Result<Applied, ModelError> {
        self.step(ctx, true)
    }

    /// The sequence of the command entry an undo would act on now.
    #[must_use]
    pub fn undo_target(&self) -> Option<u64> {
        self.stacks.undo.last().map(|s| s.sequence)
    }

    /// The sequence of the command entry a redo would act on now.
    #[must_use]
    pub fn redo_target(&self) -> Option<u64> {
        self.stacks.redo.last().map(|s| s.sequence)
    }

    fn step(&mut self, ctx: &Context, forward: bool) -> Result<Applied, ModelError> {
        let params_hash = no_params();
        let (client, _, again) = self.sent(ctx, &params_hash)?;
        if let Some(a) = again {
            return Ok(a);
        }
        let stack = if forward {
            self.stacks.redo.clone()
        } else {
            self.stacks.undo.clone()
        };
        let Some(top) = stack.last() else {
            return Err(if forward {
                ModelError::new(ErrorCode::NothingToRedo, "there is nothing to redo")
            } else {
                ModelError::new(ErrorCode::NothingToUndo, "there is nothing to undo")
            });
        };
        // The step, or the run of top steps that share its group, the top one first.
        let run: Vec<Step> = match &top.group {
            Some(g) => stack
                .iter()
                .rev()
                .take_while(|s| s.group.as_ref() == Some(g))
                .cloned()
                .collect(),
            None => vec![top.clone()],
        };
        let change = self.merged_run(&run, forward)?;
        let own = run.iter().all(|s| s.actor == actor_of(&ctx.author));
        crate::kept::undoable(&change, own, &ctx.author)?;
        let mut change = change;
        self.stamp(&mut change);
        let stage = self.model.project.stage.clone();
        let seq = self.sequence + 1;
        let (elements, fresh) = self
            .counted(|s| s.run(&change, true, seq))
            .map_err(|e| conflict_error(&format!("it would leave {}", e.message)))?;
        let count = run.len();
        let mut ops = vec![if forward {
            StackOp::PopRedo { count }
        } else {
            StackOp::PopUndo { count }
        }];
        for step in run {
            ops.push(if forward {
                StackOp::PushUndo { step }
            } else {
                StackOp::PushRedo { step }
            });
        }
        Ok(self.record(
            ctx,
            Made {
                kind: if forward {
                    EntryKind::Redo
                } else {
                    EntryKind::Undo
                },
                command: None,
                params_hash,
                client,
                group: None,
                stage,
                change,
                elements,
                fresh,
                stacks: StackEffect { ops },
            },
        ))
    }

    /// The one change that takes back (or puts back) every step of `run` on the model as it
    /// is now, worked out step by step and checked; the model is left as it was.
    fn merged_run(&mut self, run: &[Step], forward: bool) -> Result<Change, ModelError> {
        let mut done: Vec<Change> = Vec::new();
        let mut failed = None;
        for step in run {
            let change = match self.read_change(&step.change) {
                Ok(c) => c,
                Err(e) => {
                    for c in done.iter().rev() {
                        c.apply(&mut self.model, false);
                    }
                    return Err(e);
                }
            };
            match undo::merged(&self.model, &change, forward) {
                Ok(c) => {
                    c.apply(&mut self.model, true);
                    done.push(c);
                }
                Err(c) => {
                    failed = Some(c);
                    break;
                }
            }
        }
        let all = compose(&done);
        // Undoing the newest change gives back exactly what stood before it, which is no new
        // fault: so a repair of the self-audit can be taken back (B0.9 R6).
        let newest = !forward && run.len() == 1 && run[0].sequence == self.sequence;
        let orphan = if newest {
            None
        } else {
            undo::orphan(&self.model, &all)
        };
        for c in done.iter().rev() {
            c.apply(&mut self.model, false);
        }
        if let Some(Conflict { element }) = failed {
            let seq = self.changed_at(&element);
            return Err(conflict_error(&format!(
                "{element} was changed by change {seq} since, so this step can no longer be taken back or put back"
            )));
        }
        if let Some((child, parent)) = orphan {
            let seq = self.changed_at(child.as_str());
            return Err(conflict_error(&format!(
                "{child} (change {seq}) stands in {parent}, which it would remove"
            )));
        }
        Ok(all)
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

    /// The canonical form of the stored values only: the project's own definitions,
    /// objects, pin, project and site, members in key order (R12). Derived values are not
    /// part of it; the text behind a reference is not either, only the reference.
    fn write_stored(&self, put: &mut dyn FnMut(&[u8])) {
        let text = |p: &str| holds_text(&self.model, p);
        let hidden = |record: Record, owner: &str, v: Value| {
            let mut v = v;
            self.book.hide(record, owner, &mut v, &text);
            canonical(&v)
        };
        put(b"{");
        if !self.model.definitions.is_empty() {
            put(b"\"definitions\":");
            put(hidden(
                Record::Definitions,
                "definitions",
                json!(self.model.definitions),
            )
            .as_bytes());
            put(b",");
        }
        put(b"\"objects\":{");
        for (i, (id, o)) in self.model.objects.iter().enumerate() {
            if i > 0 {
                put(b",");
            }
            put(b"\"");
            put(id.as_str().as_bytes());
            put(b"\":");
            put(hidden(Record::Object, id.as_str(), json!(o)).as_bytes());
        }
        put(b"},\"pin\":");
        put(canonical(&json!(self.pin)).as_bytes());
        put(b",\"project\":");
        put(hidden(Record::Project, "project", json!(self.model.project)).as_bytes());
        put(b",\"site\":");
        put(hidden(Record::Site, "site", json!(self.model.site)).as_bytes());
        put(b"}");
    }

    /// The stored-state fingerprint: SHA-256 of the canonical stored values, 64 hex digits
    /// (R12, Q6). A query or a recomputation leaves it as it is.
    #[must_use]
    pub fn stored_fingerprint(&self) -> String {
        sha256_hex_of(|put| self.write_stored(put))
    }

    /// The fingerprint of the computed values: SHA-256 of their canonical table, which
    /// `core.api` combines with `core.graph`'s (D-133).
    #[must_use]
    pub fn result_values_fingerprint(&self) -> String {
        sha256_hex(&canonical_table(&self.derived.values))
    }

    /// Works every computed value out again from the stored ones.
    ///
    /// # Errors
    ///
    /// The error of a value that cannot be worked out.
    pub fn recompute(&mut self) -> Result<(), ModelError> {
        let counters = std::mem::take(&mut self.derived.counters);
        self.derived = Derived::rebuild(&self.model)?;
        self.derived.counters = counters;
        Ok(())
    }

    /// A saved state of the present model: no undo data (R10).
    #[must_use]
    pub fn save_state(&self) -> SavedState {
        self.state_at(
            self.option.clone(),
            self.sequence,
            &self.changed,
            &self.property_changed,
        )
    }

    fn state_at(
        &self,
        option: BranchId,
        sequence: u64,
        changed: &ChangedAt,
        property_changed: &PropertyChangedAt,
    ) -> SavedState {
        // Of an element that is no longer there nothing is asked, and one that comes back is
        // marked anew.
        let there: BTreeSet<&str> = self.model.objects.keys().map(ObjectId::as_str).collect();
        let stands = |e: &str| e == SITE || e == "project" || there.contains(e);
        let newest = |e: &str| property_changed.get(e).and_then(|at| at.values().max());
        SavedState {
            format: SAVED_FORMAT,
            project: self.project.clone(),
            option,
            epoch: self.epoch,
            sequence,
            pin: self.pin.clone(),
            model: {
                let mut v = serde_json::to_value(&self.model).unwrap_or(Value::Null);
                self.book
                    .hide_model(&mut v, &|p| holds_text(&self.model, p));
                v
            },
            changed: changed
                .iter()
                .filter(|(e, at)| stands(e) && newest(e) != Some(at))
                .map(|(e, at)| (e.clone(), *at))
                .collect(),
            property_changed: property_changed
                .iter()
                .filter(|(e, at)| stands(e) && !at.is_empty())
                .map(|(e, at)| (e.clone(), at.clone()))
                .collect(),
            fingerprint: self.stored_fingerprint(),
        }
    }

    /// True when the last entry's sequence is a multiple of 200.
    #[must_use]
    pub fn save_state_due(&self) -> bool {
        self.sequence / SAVE_EVERY > self.before / SAVE_EVERY
    }

    /// A new option starting from the present state: its record, and its first saved
    /// state, at sequence 0, with no undo steps (D-030 item 6).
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
        let state = self.state_at(id, 0, &ChangedAt::new(), &PropertyChangedAt::new());
        Ok((record, state))
    }

    /// The epoch.
    #[must_use]
    pub fn epoch(&self) -> u64 {
        self.epoch
    }

    /// The catalogue the project is pinned to.
    #[must_use]
    pub fn pin(&self) -> &Pin {
        &self.pin
    }

    /// The bundle the model is computed from.
    #[must_use]
    pub fn bundle(&self) -> &Bundle {
        self.model.bundle()
    }

    /// The project's design stage, `P0` to `P13`.
    #[must_use]
    pub fn stage(&self) -> &str {
        &self.model.project.stage
    }

    /// The branch's undo and redo steps.
    #[must_use]
    pub fn stacks(&self) -> &Stacks {
        &self.stacks
    }

    /// The texts behind the model's references.
    #[must_use]
    pub fn texts(&self) -> &Texts {
        self.book.store()
    }

    /// The `upgrade` entries opening appended, for the host to store.
    #[must_use]
    pub fn upgrades(&self) -> &[Entry] {
        &self.upgrades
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

/// The first characters of a fingerprint, for a message.
fn short(fingerprint: &str) -> &str {
    fingerprint.get(..12).unwrap_or(fingerprint)
}

fn conflict_error(why: &str) -> ModelError {
    coded(
        ErrorCode::InvalidArgument,
        "core.model.undo_conflict",
        format!("This cannot be undone or redone as it is: {why}"),
    )
}

/// The changes one after another as one change: each record from its first before to its
/// last after.
fn compose(changes: &[Change]) -> Change {
    let mut out = Change::default();
    for c in changes {
        if let Some((b, a)) = &c.project {
            let first = out.project.take().map_or_else(|| b.clone(), |(f, _)| f);
            out.project = Some((first, a.clone()));
        }
        if let Some((b, a)) = &c.site {
            let first = out.site.take().map_or_else(|| b.clone(), |(f, _)| f);
            out.site = Some((first, a.clone()));
        }
        if let Some((b, a)) = &c.definitions {
            let first = out.definitions.take().map_or_else(|| b.clone(), |(f, _)| f);
            out.definitions = Some((first, a.clone()));
        }
        for o in &c.objects {
            match out.objects.iter_mut().find(|x| x.id == o.id) {
                Some(x) => x.after.clone_from(&o.after),
                None => out.objects.push(ObjectChange {
                    id: o.id.clone(),
                    before: o.before.clone(),
                    after: o.after.clone(),
                }),
            }
        }
    }
    out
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
