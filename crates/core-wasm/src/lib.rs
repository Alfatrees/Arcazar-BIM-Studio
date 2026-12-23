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

    /// Submits one command made on a base, through the authority (B0.14).
    pub fn submit(&mut self, request: &str) -> String {
        self.inner.submit(request)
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

    /// The display data of the present model, for the plan and 3D windows.
    #[must_use]
    pub fn display(&self) -> DisplayData {
        DisplayData {
            inner: self.inner.display(),
        }
    }
}

/// Display data: flat arrays for the graphics card, and their index as JSON text.
#[wasm_bindgen]
pub struct DisplayData {
    inner: core_api::DisplayData,
}

#[wasm_bindgen]
impl DisplayData {
    /// x, y, z of every vertex, metres, as a `Float32Array`.
    #[must_use]
    pub fn positions(&self) -> Vec<f32> {
        self.inner.positions.clone()
    }

    /// Three vertex indices per triangle, as a `Uint32Array`.
    #[must_use]
    pub fn indices(&self) -> Vec<u32> {
        self.inner.indices.clone()
    }

    /// x0, y0, z0, x1, y1, z1 of every line segment, metres, as a `Float32Array`.
    #[must_use]
    pub fn lines(&self) -> Vec<f32> {
        self.inner.lines.clone()
    }

    /// `{"ok": DisplayIndex}`: which objects the arrays hold, and where.
    #[must_use]
    pub fn index(&self) -> String {
        self.inner.index.clone()
    }
}

/// Places to local coordinates at a site pin.
#[wasm_bindgen(js_name = toLocal)]
#[must_use]
pub fn to_local(request: &str) -> String {
    core_api::to_local(request)
}

/// Local coordinates back to places.
#[wasm_bindgen(js_name = toGeo)]
#[must_use]
pub fn to_geo(request: &str) -> String {
    core_api::to_geo(request)
}

/// A typed latitude or longitude read as degrees, or the plain-words problem with it.
#[wasm_bindgen(js_name = readCoordinate)]
#[must_use]
pub fn read_coordinate(request: &str) -> String {
    core_api::read_coordinate(request)
}

/// A north angle typed in degrees, as the radians `site.set_location` stores.
#[wasm_bindgen(js_name = northAngle)]
#[must_use]
pub fn north_angle(request: &str) -> String {
    core_api::north_angle(request)
}

/// The lengths between points clicked with the Measure tool, and their total.
#[wasm_bindgen]
#[must_use]
pub fn measure(request: &str) -> String {
    core_api::measure(request)
}

/// An angle given in degrees or radians, answered in both.
#[wasm_bindgen]
#[must_use]
pub fn angle(request: &str) -> String {
    core_api::angle(request)
}

/// A length or an area as typed in a field, in metres or square metres.
#[wasm_bindgen(js_name = readQuantity)]
#[must_use]
pub fn read_quantity(request: &str) -> String {
    core_api::read_quantity(request)
}

/// A length or an area as text in the project's units (D-127 item 4): `quantity` is
/// `length`, `area` or `plot_area`, `units` the JSON of the project's `UnitChoice`, `context`
/// `drawing` or `field`. Answers `{"ok": "12′-6 1/2″"}`; see `core_api::format_quantity`.
#[wasm_bindgen(js_name = formatQuantity)]
#[must_use]
pub fn format_quantity(value: f64, quantity: &str, units: &str, context: &str) -> String {
    core_api::format_quantity(value, quantity, units, context)
}

/// Text typed in a field, read in the project's units (D-127 items 4 and 5): answers
/// `{"ok": {"value": metres}}`; see `core_api::parse_quantity`.
#[wasm_bindgen(js_name = parseQuantity)]
#[must_use]
pub fn parse_quantity(text: &str, quantity: &str, units: &str) -> String {
    core_api::parse_quantity(text, quantity, units)
}

/// A sentence of the core with its lengths and areas in the project's units (D-182): answers
/// `{"ok": "53.82 ft² against 102.26 ft²"}`; see `core_api::in_units`.
#[wasm_bindgen(js_name = inUnits)]
#[must_use]
pub fn in_units(text: &str, units: &str) -> String {
    core_api::in_units(text, units)
}

/// A traverse from sides and interior angles.
#[wasm_bindgen(js_name = traverseSidesAngles)]
#[must_use]
pub fn traverse_sides_angles(request: &str) -> String {
    core_api::traverse_sides_angles(request)
}

/// A traverse from bearings and distances.
#[wasm_bindgen(js_name = traverseBearings)]
#[must_use]
pub fn traverse_bearings(request: &str) -> String {
    core_api::traverse_bearings(request)
}

/// A traverse made into an outline: as typed, by a straight edge, or by the compass rule.
#[wasm_bindgen(js_name = closeTraverse)]
#[must_use]
pub fn close_traverse(request: &str) -> String {
    core_api::close_traverse(request)
}

/// An outline moved by distances east and north, metres, its arcs kept (Move plot).
#[wasm_bindgen(js_name = translateOutline)]
#[must_use]
pub fn translate_outline(request: &str) -> String {
    core_api::translate_outline(request)
}

/// The closed outlines of a DXF drawing given as bytes (a `Uint8Array`).
#[wasm_bindgen(js_name = readDxf)]
#[must_use]
pub fn read_dxf(bytes: &[u8], request: &str) -> String {
    core_api::read_dxf(bytes, request)
}

/// The closed outlines of a DXF drawing given as text.
#[wasm_bindgen(js_name = readDxfText)]
#[must_use]
pub fn read_dxf_text(text: &str, request: &str) -> String {
    core_api::read_dxf(text.as_bytes(), request)
}

/// The cells of a CSV or XLSX file given as bytes (a `Uint8Array`), or of pasted text (B0.15).
#[wasm_bindgen(js_name = readTable)]
#[must_use]
pub fn read_table(bytes: &[u8], request: &str) -> String {
    core_api::read_table(bytes, request)
}

/// The bytes of a CSV or XLSX file of the programme (B0.15).
///
/// # Errors
///
/// The message, for a request that cannot be read.
#[wasm_bindgen(js_name = writeTable)]
pub fn write_table(request: &str) -> Result<Vec<u8>, String> {
    core_api::write_table(request).map_err(|e| e.message)
}

/// A rule question asked without a project (B0.6 module D): see `core_api::rules`.
#[wasm_bindgen]
#[must_use]
pub fn rules(request: &str) -> String {
    core_api::rules(request)
}

/// Runs a command script on an empty model; answers with the step count and state hash.
#[wasm_bindgen(js_name = runScript)]
#[must_use]
pub fn run_script(request: &str) -> String {
    core_api::run_script(request)
}

/// The engine version and every command version it writes (B0.14, R18).
#[wasm_bindgen]
#[must_use]
pub fn engine() -> String {
    core_api::engine()
}

/// Whether this engine works with a peer's (B0.14, R18). Called by the server with the
/// page's engine; see `core_api::accepts`.
#[wasm_bindgen]
#[must_use]
pub fn accepts(request: &str) -> String {
    core_api::accepts(request)
}
