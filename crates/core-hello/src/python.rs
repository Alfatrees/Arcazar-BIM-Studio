//! The Python binding. The only module that uses `pyo3`.

use pyo3::prelude::*;

/// `hello_value` for Python.
#[pyfunction]
fn hello_value() -> u32 {
    crate::hello_value()
}

/// The Python module `core_hello`.
#[pymodule]
fn core_hello(module: &Bound<'_, PyModule>) -> PyResult<()> {
    module.add_function(wrap_pyfunction!(hello_value, module)?)
}
