# crates

The Rust workspace: the geometry layer and the project core. All calculation lives here, following `docs/plan/11-technology.md` § 11.6.

| Crate | Since | What it does |
| --- | --- | --- |
| `core-hello` | B0.1 | Proves that the same Rust function can be called from a Rust test, from the browser and from Python. |
| `geom2d` | B0.2 | Our own 2D geometry: shapes with arcs, measures, containment, offsets, setbacks, union and difference, triangles. The only crate that uses i_overlay, cavalier_contours and earcut, each from one module named `lib_*.rs`. |
| `spatial` | B0.2 | The index for snapping and selection. The only crate that uses rstar. |

The rule that a geometry library is used only by its wrapper crate is checked by `just licences` (`deny.toml`, `[bans]`). Every tolerance is in `geom2d`'s `tolerance` module. Mathematical functions go through libm, so the native and WebAssembly builds give the same numbers.
