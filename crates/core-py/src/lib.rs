//! The Python binding of the core's entry point, module `core_py`. Each method passes JSON
//! text to `core-api` and returns its JSON text answer unchanged; see `core_api` for the
//! shapes. Built by maturin with the `python` feature.

#[cfg(feature = "python")]
mod python {
    use pyo3::exceptions::PyValueError;
    use pyo3::prelude::*;

    /// One open project option.
    #[pyclass(module = "core_py")]
    struct Project {
        inner: core_api::Project,
    }

    #[pymethods]
    impl Project {
        /// Opens a project option. Raises `ValueError` with the error JSON text.
        #[staticmethod]
        fn open(request: &str) -> PyResult<Self> {
            core_api::Project::open(request)
                .map(|inner| Self { inner })
                .map_err(PyValueError::new_err)
        }

        /// The answer to `open`.
        fn opened(&self) -> String {
            self.inner.opened()
        }

        /// Applies one command.
        fn apply(&mut self, request: &str) -> String {
            self.inner.apply(request)
        }

        /// Undoes the last command still in effect.
        fn undo(&mut self, request: &str) -> String {
            self.inner.undo(request)
        }

        /// Redoes the last undone command.
        fn redo(&mut self, request: &str) -> String {
            self.inner.redo(request)
        }

        /// Answers a named question.
        fn query(&self, request: &str) -> String {
            self.inner.query(request)
        }

        /// The state hash.
        fn state_hash(&self) -> String {
            self.inner.state_hash()
        }

        /// A saved state.
        fn save_state(&self) -> String {
            self.inner.save_state()
        }

        /// A new option from the present state.
        fn branch(&mut self, request: &str) -> String {
            self.inner.branch(request)
        }
    }

    /// Runs a command script on an empty model; answers with the step count and state hash.
    #[pyfunction]
    fn run_script(request: &str) -> String {
        core_api::run_script(request)
    }

    /// Checks a catalogue's office and project layers over the standard (B0.11, D-095).
    #[pyfunction]
    fn check_layers(request: &str) -> String {
        core_api::check_layers(request)
    }

    /// The Python module `core_py`.
    #[pymodule]
    fn core_py(module: &Bound<'_, PyModule>) -> PyResult<()> {
        module.add_class::<Project>()?;
        module.add_function(wrap_pyfunction!(run_script, module)?)?;
        module.add_function(wrap_pyfunction!(check_layers, module)?)
    }
}
