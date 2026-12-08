//! The browser binding of the core's entry point. Each method passes JSON text to
//! `core-api` and returns its JSON text answer unchanged; see `core_api` for the shapes.

use wasm_bindgen::prelude::wasm_bindgen;

/// One open project option.
#[wasm_bindgen]
pub struct Project {
    inner: core_api::Project,
}

#[wasm_bindgen]
impl Project {
    /// Opens a project option. Throws the error JSON text if it cannot be opened.
    ///
    /// # Errors
    ///
    /// The error JSON text of `core_api::Project::open`.
    pub fn open(request: &str) -> Result<Project, String> {
        core_api::Project::open(request).map(|inner| Self { inner })
    }

    /// The answer to `open`.
    #[must_use]
    pub fn opened(&self) -> String {
        self.inner.opened()
    }

    /// Applies one command.
    pub fn apply(&mut self, request: &str) -> String {
        self.inner.apply(request)
    }

    /// Undoes the last command still in effect.
    pub fn undo(&mut self, request: &str) -> String {
        self.inner.undo(request)
    }

    /// Redoes the last undone command.
    pub fn redo(&mut self, request: &str) -> String {
        self.inner.redo(request)
    }

    /// Answers a named question.
    #[must_use]
    pub fn query(&self, request: &str) -> String {
        self.inner.query(request)
    }

    /// The state hash.
    #[wasm_bindgen(js_name = stateHash)]
    #[must_use]
    pub fn state_hash(&self) -> String {
        self.inner.state_hash()
    }

    /// A saved state.
    #[wasm_bindgen(js_name = saveState)]
    #[must_use]
    pub fn save_state(&self) -> String {
        self.inner.save_state()
    }

    /// A new option from the present state.
    pub fn branch(&mut self, request: &str) -> String {
        self.inner.branch(request)
    }
}

/// Runs a command script on an empty model; answers with the step count and state hash.
#[wasm_bindgen(js_name = runScript)]
#[must_use]
pub fn run_script(request: &str) -> String {
    core_api::run_script(request)
}
