# crates

The Rust workspace: the geometry layer and the project core. All calculation lives here, following `docs/core-build-plan/11-technology.md` § 11.6.

| Crate | Since | What it does |
| --- | --- | --- |
| `core-model` | B0.14 | The project model, rebuilt once in B0.14 in place of B0.3's `model`: objects, commands with versioned schemas, the history log with its change sets, undo and redo, saved states, options, texts by reference, measures and the state hash. The catalogue's files are in `core-model/catalogue/`. |
| `core-graph` | B0.14 | The design graph: seven stored links read from the model and three computed links. |
| `core-authority` | B0.14 | Orders one project's commands: checks version, head and base; refuses a stale command not declared rebasable. No input or output. |
| `core-api` | B0.3, rebuilt in B0.14 | The single entry point of the core: JSON text in, JSON text out. The shapes in `core-api/src/shapes.rs` are the one definition of every request and answer; `core-cli schema` writes them as `core-api/schema/core-api.schema.json`, and `just types` generates the TypeScript and Python types from it. |
| `core-wasm`, `core-py`, `core-cli` | B0.3 | The browser, Python and command-line builds of the entry point. Thin wrappers that pass text through. |
| `geom2d` | B0.2 | Our own 2D geometry: shapes with arcs, measures, containment, offsets, setbacks, union and difference, triangles. The only crate that uses i_overlay, cavalier_contours and earcut, each from one module named `lib_*.rs`. |
| `spatial` | B0.2 | The index for snapping and selection. The only crate that uses rstar. |

The rule that a geometry library is used only by its wrapper crate is checked by `just licences` (`deny.toml`, `[bans]`). Every tolerance is in `geom2d`'s `tolerance` module. Mathematical functions go through libm, so the native and WebAssembly builds give the same numbers.
