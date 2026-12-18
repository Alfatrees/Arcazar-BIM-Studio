//! The server's part, as the B0.14 tests need it (V3, V4, V5, V7, V8, V27, V33).
#![allow(dead_code)]

use crate::common::project;
use core_model::{
    Applied, Author, Bundle, Context, Entry, ModelError, Opening, RawCommand, SavedState, Session,
    Stacks, Texts,
};
use serde_json::Value;

/// The branch every B0.14 test runs on: the option of the older tests, by its new name.
pub fn branch() -> core_model::BranchId {
    core_model::BranchId::parse("0193d000000070008000000000000002").unwrap()
}

/// The server's part, as the tests need it: it keeps the log, the undo steps and the texts
/// the core hands back, and opens the project again from them.
pub struct Host {
    pub bundle: Bundle,
    pub s: Session,
    pub entries: Vec<Entry>,
    pub saved: Option<SavedState>,
    pub stacks: Stacks,
    pub texts: Texts,
    pub clock: i64,
}

impl Host {
    pub fn new(bundle: Bundle) -> Self {
        Self {
            s: Session::new(project(), branch(), bundle.clone()),
            bundle,
            entries: Vec::new(),
            saved: None,
            stacks: Stacks::default(),
            texts: Texts::default(),
            clock: 0,
        }
    }

    pub fn ctx(&mut self, who: &Author) -> Context {
        self.clock += 1;
        Context::new(who.clone(), self.clock)
            .client(&format!("{:032x}", 0xC000_0000_u64 + self.clock as u64))
            .base(self.s.epoch(), self.s.sequence())
    }

    pub fn keep(&mut self, a: &Applied) {
        self.entries.push(a.entry.clone());
        self.stacks.absorb(&a.stacks);
        self.texts.absorb(&a.texts);
    }

    pub fn apply(&mut self, who: &Author, c: &Value) -> Result<Applied, ModelError> {
        let ctx = self.ctx(who);
        let raw: RawCommand = crate::common::raw(c);
        let a = self.s.apply(raw, &ctx)?;
        self.keep(&a);
        Ok(a)
    }

    pub fn undo(&mut self, who: &Author) -> Result<Applied, ModelError> {
        let ctx = self.ctx(who);
        let a = self.s.undo(&ctx)?;
        self.keep(&a);
        Ok(a)
    }

    pub fn redo(&mut self, who: &Author) -> Result<Applied, ModelError> {
        let ctx = self.ctx(who);
        let a = self.s.redo(&ctx)?;
        self.keep(&a);
        Ok(a)
    }

    /// Saves a state now, as the server does when one is due.
    pub fn save(&mut self) {
        self.saved = Some(self.s.save_state());
    }

    /// Closes the project and opens it again from what the host kept.
    pub fn reopen(&mut self) {
        let after = self.saved.as_ref().map_or(0, SavedState::sequence);
        let entries = self
            .entries
            .iter()
            .filter(|e| e.sequence > after)
            .cloned()
            .collect();
        self.s = Session::open(Opening {
            project: project(),
            branch: branch(),
            bundle: self.bundle.clone(),
            saved: self.saved.clone(),
            entries,
            stacks: self.stacks.clone(),
            texts: self.texts.clone(),
        })
        .unwrap();
    }
}
