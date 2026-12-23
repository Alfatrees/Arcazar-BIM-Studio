//! The Python binding of the core's entry point, module `core_py`. Each method passes JSON
//! text to `core-api` and returns its JSON text answer unchanged; see `core_api` for the
//! shapes. Built by maturin with the `python` feature.
//!
//! Every method releases Python's lock while the core runs (B0.13, R20), so other Python
//! threads go on meanwhile. The server calls one model from one thread at a time (R23).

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
        fn open(py: Python<'_>, request: &str) -> PyResult<Self> {
            py.detach(|| core_api::Project::open(request))
                .map(|inner| Self { inner })
                .map_err(PyValueError::new_err)
        }

        /// The answer to `open`.
        fn opened(&self, py: Python<'_>) -> String {
            py.detach(|| self.inner.opened())
        }

        /// Applies one command.
        fn apply(&mut self, py: Python<'_>, request: &str) -> String {
            py.detach(|| self.inner.apply(request))
        }

        /// Submits one command made on a base, through the authority (B0.14).
        fn submit(&mut self, py: Python<'_>, request: &str) -> String {
            py.detach(|| self.inner.submit(request))
        }

        /// Undoes the last command still in effect.
        fn undo(&mut self, py: Python<'_>, request: &str) -> String {
            py.detach(|| self.inner.undo(request))
        }

        /// Redoes the last undone command.
        fn redo(&mut self, py: Python<'_>, request: &str) -> String {
            py.detach(|| self.inner.redo(request))
        }

        /// Answers a named question.
        fn query(&self, py: Python<'_>, request: &str) -> String {
            py.detach(|| self.inner.query(request))
        }

        /// The state hash.
        fn state_hash(&self, py: Python<'_>) -> String {
            py.detach(|| self.inner.state_hash())
        }

        /// A saved state.
        fn save_state(&self, py: Python<'_>) -> String {
            py.detach(|| self.inner.save_state())
        }

        /// A new option from the present state.
        fn branch(&mut self, py: Python<'_>, request: &str) -> String {
            py.detach(|| self.inner.branch(request))
        }
    }

    /// Runs a command script on an empty model; answers with the step count and state hash.
    #[pyfunction]
    fn run_script(py: Python<'_>, request: &str) -> String {
        py.detach(|| core_api::run_script(request))
    }

    /// Checks a catalogue's office and project layers over the standard (B0.11, D-095).
    #[pyfunction]
    fn check_layers(py: Python<'_>, request: &str) -> String {
        py.detach(|| core_api::check_layers(request))
    }

    /// The shipped catalogue bundle and its fingerprint, for the server to store (B0.14, R40).
    #[pyfunction]
    fn standard_bundle(py: Python<'_>) -> String {
        py.detach(core_api::standard_bundle)
    }

    /// The preview of a catalogue layer upgrade, with its fingerprint (B0.14, R33).
    #[pyfunction]
    fn preview_layers(py: Python<'_>, request: &str) -> String {
        py.detach(|| core_api::preview_layers(request))
    }

    /// The engine version and every command version it writes (B0.14, R18).
    #[pyfunction]
    fn engine(py: Python<'_>) -> String {
        py.detach(core_api::engine)
    }

    /// Whether this engine works with a peer's (B0.14, R18). Called by the server with the
    /// page's engine; see `core_api::accepts`.
    #[pyfunction]
    fn accepts(py: Python<'_>, request: &str) -> String {
        py.detach(|| core_api::accepts(request))
    }

    /// A rule question asked without a project (B0.6 module D): see `core_api::rules`. The
    /// server's sheet library checks a sheet with it.
    #[pyfunction]
    fn rules(py: Python<'_>, request: &str) -> String {
        py.detach(|| core_api::rules(request))
    }

    /// The parameter hash of a command's arguments as sent, as an entry records it (B0.14,
    /// R13): the server checks a resend with it.
    #[pyfunction]
    fn params_hash(py: Python<'_>, request: &str) -> String {
        py.detach(|| core_api::params_hash(request))
    }

    /// The read-only audit of a branch as stored (B0.9): see `core_api::audit`.
    #[pyfunction]
    fn audit(py: Python<'_>, request: &str) -> String {
        py.detach(|| core_api::audit(request))
    }

    /// The PDF writer's error as `ValueError` with the error JSON text
    /// `{"code": ..., "message": ...}`.
    fn pdf_error(e: interop::pdf::PdfError) -> PyErr {
        PyValueError::new_err(
            serde_json::json!({ "code": e.code, "message": e.message }).to_string(),
        )
    }

    /// Writes a PDF (B0.8 revision 2, D-159): `document` is the JSON text of an
    /// `interop::pdf::Document`, `fonts` maps each font name to its TrueType bytes. Returns
    /// the file's bytes; raises `ValueError` with the error JSON text.
    #[pyfunction]
    fn pdf_write(
        py: Python<'_>,
        document: &str,
        fonts: std::collections::BTreeMap<String, Vec<u8>>,
    ) -> PyResult<std::borrow::Cow<'static, [u8]>> {
        let doc: interop::pdf::Document = serde_json::from_str(document).map_err(|e| {
            PyValueError::new_err(
                serde_json::json!({
                    "code": "core.interop.pdf_page",
                    "message": format!("The document cannot be read: {e}."),
                })
                .to_string(),
            )
        })?;
        let bytes = py
            .detach(|| interop::pdf::write(&doc, &fonts))
            .map_err(pdf_error)?;
        // A borrowed-or-owned byte slice becomes Python `bytes`.
        Ok(std::borrow::Cow::Owned(bytes))
    }

    /// The width in mm of `text` set in `font` (TrueType bytes) at `size_pt`.
    #[pyfunction]
    fn pdf_text_width(py: Python<'_>, font: &[u8], size_pt: f64, text: &str) -> PyResult<f64> {
        py.detach(|| interop::pdf::text_width(font, size_pt, text))
            .map_err(pdf_error)
    }

    /// `text` broken at spaces into lines no wider than `width_mm`.
    #[pyfunction]
    fn pdf_wrap(
        py: Python<'_>,
        font: &[u8],
        size_pt: f64,
        text: &str,
        width_mm: f64,
    ) -> PyResult<Vec<String>> {
        py.detach(|| interop::pdf::wrap(font, size_pt, text, width_mm))
            .map_err(pdf_error)
    }

    /// The Python module `core_py`.
    #[pymodule]
    fn core_py(module: &Bound<'_, PyModule>) -> PyResult<()> {
        module.add_class::<Project>()?;
        module.add_function(wrap_pyfunction!(run_script, module)?)?;
        module.add_function(wrap_pyfunction!(engine, module)?)?;
        module.add_function(wrap_pyfunction!(accepts, module)?)?;
        module.add_function(wrap_pyfunction!(params_hash, module)?)?;
        module.add_function(wrap_pyfunction!(rules, module)?)?;
        module.add_function(wrap_pyfunction!(audit, module)?)?;
        module.add_function(wrap_pyfunction!(standard_bundle, module)?)?;
        module.add_function(wrap_pyfunction!(preview_layers, module)?)?;
        module.add_function(wrap_pyfunction!(pdf_write, module)?)?;
        module.add_function(wrap_pyfunction!(pdf_text_width, module)?)?;
        module.add_function(wrap_pyfunction!(pdf_wrap, module)?)?;
        module.add_function(wrap_pyfunction!(check_layers, module)?)
    }
}
