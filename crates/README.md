# crates

The Rust workspace: the geometry layer and the project core. All calculation lives here, following `docs/core-build-plan/11-technology.md` § 11.6.

| Crate | Since | What it does |
| --- | --- | --- |
| `model` | B0.3 | The project model: objects, commands, history with undo, redo, saved states and options, the dependency graph, measures and the state hash. |
| `core-api` | B0.3 | The single entry point of the core: JSON text in, JSON text out. The shapes in `core-api/src/shapes.rs` are the one definition of every request and answer; `core-cli schema` writes them as `core-api/schema/core-api.schema.json`, and `just types` generates the TypeScript and Python types from it. |
| `core-wasm`, `core-py`, `core-cli` | B0.3 | The browser, Python and command-line builds of the entry point. Thin wrappers that pass text through. |
| `geom2d` | B0.2 | Our own 2D geometry: shapes with arcs, measures, containment, offsets, setbacks, union and difference, triangles. The only crate that uses i_overlay, cavalier_contours and earcut, each from one module named `lib_*.rs`. |
| `spatial` | B0.2 | The index for snapping and selection. The only crate that uses rstar. |

The rule that a geometry library is used only by its wrapper crate is checked by `just licences` (`deny.toml`, `[bans]`). Every tolerance is in `geom2d`'s `tolerance` module. Mathematical functions go through libm, so the native and WebAssembly builds give the same numbers.
