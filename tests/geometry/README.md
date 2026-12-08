# tests/geometry

The test shapes and expected answers of B0.2, section 8 of `docs/specs/B0/B0.2-geometry-layer.md`.

| File | From |
| --- | --- |
| `derive_expected.py` | Written in B0.2. Builds every shape and computes every expected value from a formula: areas of rectangles, triangles and circle segments, offsets of rectangles, mitre points, distances. It never calls the geometry code it checks. |
| `fixtures.json` | Written by `derive_expected.py`. Do not edit by hand: change the script and run `uv run python tests/geometry/derive_expected.py`. |
| `test_derive_expected.py` | Checks that `fixtures.json` is exactly what the script derives today, and that the values printed in the specification come out of the formulas. |

The Rust tests in `crates/geom2d/tests/` and `crates/spatial/tests/` read `fixtures.json`. Random tests print their seed; set `GEOM_SEED` to replay one.
