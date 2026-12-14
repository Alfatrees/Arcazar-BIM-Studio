# tests/dxf

The DXF drawings of B0.5 check V6, table 8.3 of `docs/specs/B0/B0.5-web-shell-map-design-system.md`. Read by `crates/interop/tests/fixtures.rs` and `crates/interop/tests/fuzz.rs`.

| File | From |
| --- | --- |
| `f5-metres.dxf` | Written by hand in B0.5. Shape F5 of B0.2 on layer PLOT, `$INSUNITS` 6 (metres). |
| `f5-millimetres.dxf` | Written by hand. The same shape in millimetres, `$INSUNITS` 4. |
| `f7-arc.dxf` | Written by hand. Shape F7, its arc edge stored as a bulge of 1 (a half circle). |
| `known-dimension.dxf` | Written by hand in B0.18 (check V8, R8). A plot drawn 1 : 1000 too small: a closed rectangle 0.03 by 0.04 drawing units on layer PLOT, `$INSUNITS` 6. With edge 0 (0.03) known to be 30 m the factor is 30 ÷ 0.03 = 1000, so the edges are 30 m and 40 m and the area 0.0012 × 1000² = 1200 m². |
| `two-outlines.dxf` | Written by hand. F1 as an LWPOLYLINE on PLOT-A, F3 moved 50 m east as an old-style POLYLINE on PLOT-B, and loose lines, an open polyline and text that must be ignored. |
| `no-units.dxf` | Written by hand. F1 with no `$INSUNITS`: the reader must ask for the unit. |
| `hostile-text.dxf` | Written by hand. F1 with text that tries to give instructions, run a script or name system files. It must have no effect. |
| `public-survey.dxf` | Parcel 303/14 taken unchanged from the public cadastral DXF file 600032 of ČÚZK, the Czech Office for Surveying, Mapping and Cadastre, under CC BY 4.0. The credit and source are in the file's 999 comments and in `docs/libraries.md`. |
| `spline-fit.dxf` | Written in B0.5 (review, finding 8) from the vertices in `derive_spline_fit.py`. A closed spline-fit POLYLINE: six fit vertices (VERTEX flag 8) make the outline, four frame control points (flag 16) must be left out. |
| `derive_spline_fit.py` | The fixture's vertices and its expected area, 196 m², by the shoelace formula, independently of the Rust code. `test_spline_fit.py` checks the file holds exactly these vertices with their flags. |
| `derive_public_survey.py` | Computes the survey's edge lengths and area from its published coordinates, independently of the Rust code. Edge 4 (vertex 4 to vertex 0) is the known dimension: 92.6174 m. |
| `test_public_survey.py` | Checks the known dimension, that the fixture holds the script's vertices, and that the credit is in the file. |

Expected areas of the hand-written drawings come from the B0.2 formulas in `tests/geometry/derive_expected.py`.
