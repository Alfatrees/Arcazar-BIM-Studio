//! The browser binding. The only module that uses `wasm-bindgen`.

use wasm_bindgen::prelude::wasm_bindgen;

/// `hello_value` for JavaScript.
#[wasm_bindgen(js_name = helloValue)]
#[must_use]
pub fn hello_value() -> u32 {
    crate::hello_value()
}
