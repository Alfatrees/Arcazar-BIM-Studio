---
id: LIBRARIES
title: "Register of third-party libraries"
type: register
status: living
owner: Prakash
updated: 2027-01-02
summary: "Every library the product uses or plans to use: purpose, licence, where it runs, the phase it enters and the route out. Updated in the same change that adds or upgrades a library."
read_when: "Before adding, upgrading or replacing any library."
---
# Register of third-party libraries

## How to use this file

1. Before adding a library, look here first. Prefer one already listed.
2. A new library is added to this file in the same change that adds it to the code, with every column filled.
3. The `Version` column is filled when the library is first installed, and updated on every upgrade. The lock files hold the exact versions. This file holds the human record.
4. The licence is read on the library's own repository or package page on the day it is added, not taken from this table. A licence can change between versions.
5. The pipeline fails if a direct dependency is missing from this file, or if any dependency, direct or indirect, has a licence outside the allowed groups in `docs/process/engineering-rules.md`.

**Status values:** `planned` (chosen in the plan, not yet installed), `in use`, `test only`, `watched` (not used, reviewed when its phase arrives), `ruled out`.

## Product libraries

| Library | Purpose | Licence | Runs in | Enters | Status | Version | Route out |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [i_overlay](https://github.com/iShape-Rust/iOverlay) | Union, difference, intersection and offset of polygons | MIT or Apache-2.0 | Core | B0.2 | in use, in `geom2d` only | 9.2.1 | Clipper2 behind the same interface |
| [geo](https://github.com/georust/geo) | Containment, distance, repair and other 2D algorithms | MIT or Apache-2.0 | Core | Not used in B0.2 (D-026) | watched | | Our own code for the few functions used |
| [cavalier_contours](https://github.com/jbuckmccready/cavalier_contours) | Offsets of outlines with true arcs | MIT or Apache-2.0 | Core | B0.2 | in use, in `geom2d` only | 0.9.0 | Flatten arcs to a stated tolerance and use i_overlay |
| [earcut](https://github.com/georust/earcut) | Triangulation of polygons | MIT or Apache-2.0, from an ISC original | Core | B0.2 | in use, in `geom2d` only | 0.4.12 | Another triangulator behind the same interface |
| [rstar](https://github.com/georust/rstar) | Spatial index for snapping and selection | MIT or Apache-2.0 | Core | B0.2 | in use, in `spatial` only | 0.14.0 | A grid index of our own |
| [Clipper2](https://github.com/AngusJohnson/Clipper2) | Independent cross-check of polygon results, and the fallback engine | BSL-1.0. The Rust binding `clipper2` and its `clipper2c-sys` are MIT or Apache-2.0. | Tests in B0, native only, behind the `crosscheck` feature. Core only if it becomes the fallback. | B0.2 | test only | binding 0.6.1, with clipper2c-sys 0.2.1 bundling Clipper2 2.0.1 | Not needed: it is the route out for others |
| [rust_decimal](https://github.com/paupino/rust-decimal) | Decimal fixed-point arithmetic (28 significant digits) for legal figures in the rule language (plan § 9.2) | MIT (LICENSE read at source 2026-12-20: "MIT License", Copyright (c) 2016 Paul Mason, no further terms) | Core, native and WebAssembly | B0.6 | in use, in `core-rules` only | 1.43.0 | Our own fixed-point integer type behind the same interface |
| [pdf-writer](https://github.com/typst/pdf-writer) | Writes the report's PDF: pages, text runs, lines, shapes, embedded fonts (B0.8 revision 2, D-159). Licence read in the crate's metadata and its LICENSE files, 2026-12-21: MIT or Apache-2.0. No dependencies of its own beyond bitflags, itoa, memchr and ryu (MIT or Apache-2.0) | MIT or Apache-2.0 | Core, server build only | B0.8 | in use, in `interop`'s `pdf` module only (the `pdf` feature, left out of the browser's core) | 0.16.0 | ReportLab in the server, behind the documents interface, as before |
| [read-fonts](https://github.com/googlefonts/fontations) | Reads the report font's letters and widths, to measure and place text, in place of ttf-parser, which is no longer looked after (B1.22 R39, D-159). Licence read 2027-01-02 at its source and in the 0.39.2 package: MIT or Apache-2.0 | MIT or Apache-2.0 | Core, server build only | B1.22 | in use, in `interop`'s `pdf` module only | 0.39.2, the version that subsetter brings | skrifa, which builds on it and brings drawing that we do not need |
| [subsetter](https://github.com/typst/subsetter) | Keeps only the letters a report prints when its font is embedded (D-159). Licence read 2026-12-21: MIT or Apache-2.0. Brings read-fonts 0.39.2, write-fonts 0.48.1, skrifa 0.42.1, font-types 0.11.3, kurbo 0.13.2, polycool 0.4.0, bytemuck 1.25.2, rustc-hash 2.1.5 (each MIT or Apache-2.0); `cargo deny check licenses` passes with them | MIT or Apache-2.0 | Core, server build only | B0.8 | in use, in `interop`'s `pdf` module only | 0.2.6 | Embedding the whole font (126 kB a file) |
| [quick-xml](https://github.com/tafia/quick-xml) | Reads the XML inside an XLSX file (B0.15, D-183). Licence read in the crate's LICENSE-MIT.md, 2026-12-23: MIT. Brings memchr alone (MIT or Unlicense, used under MIT) | MIT | Core | B0.15 | in use, in `interop`'s tables only | 0.42.0 | roxmltree |
| [miniz_oxide](https://github.com/Frommi/miniz_oxide) | Packs and unpacks the parts of an XLSX file, with a limit on what comes out (B0.15, D-183). Licence read in the crate's LICENSE files, 2026-12-23: MIT, Zlib or Apache-2.0. Brings adler2 alone (0BSD, MIT or Apache-2.0) | MIT, Zlib or Apache-2.0 | Core | B0.15 | in use, in `interop`'s tables only | 0.9.1 | flate2 |
| [zip](https://github.com/zip-rs/zip2) | In the tests alone: packs and opens files as a second program would, to check our own container (B0.15, D-183 item 16). Never in the core: it brings random numbers. Licence read 2026-12-23: MIT | MIT | Tests | B0.15 | test only, in `interop` | 9.10.1 | Files saved by a spreadsheet program |
| [libm](https://github.com/rust-lang/compiler-builtins/tree/main/libm) | The one library of mathematical functions, the same in the native and browser builds (B0.2) | MIT | Core | B0.2 | in use | 0.2.16 | A port of another correctly rounded library |
| [num-traits](https://github.com/rust-num/num-traits) | Number traits, so cavalier_contours can run on our own libm-backed number type | MIT or Apache-2.0 | Core | B0.2 | in use, in `geom2d` only | 0.2.19 | Not needed once cavalier_contours is replaced |
| [dxf-rs](https://github.com/ixmilia/dxf-rs) | Reads and writes DXF | MIT | Core | Not used in B0.5 (D-049): it reads the clock and draws random numbers on every load, which the core may not do. B0.5 reads DXF with a narrow reader of our own in `interop`. Reviewed again for B2 export. | watched | | A narrow reader of our own (in use for B0.5 import) |
| [geographiclib-rs](https://github.com/georust/geographiclib-rs) | Independent geodesic distances on WGS84, the reference for check V3 of B0.5 (D-044). Licence read on its own repository, 2026-12-10: MIT. Default features off, so it brings in no other crate. | MIT | Tests only, in `geom2d`'s tests | B0.5 | test only | 0.2.7 | Karney's published test data |
| [serde](https://github.com/serde-rs/serde) | Reads and writes the model's data shapes: commands, entries, saved states (B0.3) | MIT or Apache-2.0 | Core | B0.3 | in use, on shape types in `model` and `core-api` only | 1.0.230 | Hand-written readers for the same shapes |
| [sha2](https://github.com/RustCrypto/hashes) | SHA-256 of the model's canonical form: the state hash (B0.3); the rule language's result fingerprints (B0.6) | MIT or Apache-2.0 | Core | B0.3 | in use, in `model`'s hash module and `core-rules`' fingerprints | 0.11.3 | Any other SHA-256 implementation |
| [serde_json](https://github.com/serde-rs/json) | The canonical JSON text of the model and of the entry point; numbers read back exactly (`float_roundtrip`) (B0.3) | MIT or Apache-2.0 | Core | B0.3 | in use, on the shape types of `model` and `core-api` only: command arguments, the canonical form, saved states and the entry point's text; and in `core-cli` for its error text (D-031) | 1.0.157 | Our own writer and reader for the small subset used |
| [schemars](https://github.com/GREsau/schemars) | The JSON Schema of every request, answer and command argument of the entry point, from which the TypeScript and Python types are generated (B0.3, check V10). Licence read in the crate's LICENSE file, 2026-12-08: MIT. Its own dependencies (schemars_derive MIT; dyn-clone, ref-cast, serde_derive_internals MIT or Apache-2.0) pass `cargo deny`. | MIT | Core | B0.3 | in use, behind the `schema` feature of `model` and `core-api`, switched on only by `core-cli`: never in the browser or Python builds | 1.2.3 | Write the schema by hand from the same types, checked by the same test |
| [PyO3](https://github.com/PyO3/pyo3) | Lets Python call the Rust core | MIT or Apache-2.0 | Server | B0.1 | in use | 0.30.1 | Call the command-line build of the core |
| [wasm-bindgen](https://github.com/wasm-bindgen/wasm-bindgen) | Lets the browser call the Rust core. Also, in `geom2d`'s test-only `wasm-check` feature, runs the fixture set under WebAssembly for check V12 of B0.2. | MIT or Apache-2.0 | Browser | B0.1 | in use | 0.2.130 | Hand-written WebAssembly imports and exports |
| [FastAPI](https://github.com/fastapi/fastapi) | The server's web framework: routes, request checks, its own route list (B0.4, D-033). Brings Starlette 1.10.0 (BSD-3-Clause) and pydantic 2.14.4 (MIT). Licences read in each package's metadata, 2026-12-09. | MIT | Server | B0.4 | in use, in `api/web.py` and `api/routes/` only | 0.165.2 | Starlette alone, or Litestar, rewriting only the routes |
| [uvicorn](https://github.com/encode/uvicorn) | Serves the application over HTTP (B0.4) | BSD-3-Clause | Server | B0.4 | in use, in `api/__main__.py` only | 0.56.0 | Any other ASGI server |
| [mcp](https://github.com/modelcontextprotocol/python-sdk) | The Model Context Protocol, by which a person's own assistant uses a project's tools (B0.7, D-170). Brings mcp-types (MIT), httpx2 and httpcore2 (BSD-3-Clause), jsonschema, jsonschema-specifications, referencing, rpds-py and attrs (MIT), python-multipart (Apache-2.0), sse-starlette (BSD-3-Clause), truststore (MIT); on Windows only, pywin32 (PSF-2.0 and BSD, with one unused part under LGPL-2.1), which is never in the server's image. Licences read in each package's metadata, and pywin32's in its licence files, 2026-12-22. | MIT | Server | B0.7 | in use, in `api/agents/tool_server.py`; its client in `api/agents/server_client.py` only (B0.29), and in the tests | 2.4.0 | The protocol written by hand: three requests in JSON |
| [httpx2](https://github.com/pydantic/httpx2) | The connection under the client of `mcp`, where an address is judged and the connection goes to the address that was judged (B0.29 R12). Came with `mcp` in B0.7; named itself since it is used directly. Licence read in the packages' metadata, 2026-12-27. | BSD-3-Clause | Server | B0.29 | in use, in `api/agents/server_client.py` only, and in the tests | 2.18.1 | Python's own `http.client`, as `api/research/sources.py` has it |
| [httpcore2](https://github.com/pydantic/httpx2) | The layer under httpx2 that opens the connection: the only place where the address that is used can be chosen (B0.29 R12). Licence read in the package's metadata, 2026-12-27. | BSD-3-Clause | Server | B0.29 | in use, in `api/agents/server_client.py` only | 2.18.1 | As for httpx2 |
| [asyncpg](https://github.com/MagicStack/asyncpg) | PostgreSQL driver (B0.4, D-033). Chosen over psycopg 3, which is LGPL-3.0. | Apache-2.0 | Server | B0.4 | in use, in `api/db.py` only | 0.32.0 | psycopg 3 behind the same module |
| [anthropic](https://github.com/anthropics/anthropic-sdk-python) | Calls to Claude by a person's own key (B0.29 R9). With `httpx2` and `httpcore2` 2.18.1 (BSD-3-Clause), `jiter` 0.21.0 and `docstring_parser` 0.18.0 (MIT). | Apache-2.0 | Server | B0.29 | in use, in `api/gateway/claude_api.py` only | 2.25.0 | the plain HTTP interface behind the same file |
| [keyring](https://github.com/jaraco/keyring) | Reads what seals the keys of persons from the secret store of the computer (B0.29 R4). With `jaraco.classes`, `jaraco.context`, `jaraco.functools`, `more-itertools` (MIT) and `pywin32-ctypes` (BSD-3-Clause). In the installed application since B1.22, not in the hosted server. | MIT | Local tools, desktop | B0.29 | in use, in the package `localdb` only | 25.7.0 | the Windows interface called directly |
| [tauri](https://github.com/tauri-apps/tauri) | The window of the installed application: shows our own screens in Windows' web component, and lets the page call the named commands of the shell (D-213, B1.22). Licence read 2027-01-02 in the package of this version. Brings 228 crates, all of the allowed group but five under MPL-2.0, unmodified: cssparser 0.38.0, cssparser-macros 0.7.1, dtoa-short 0.3.5, selectors 0.41.0, option-ext 0.2.0, each an exception by name in `apps/desktop/shell/deny.toml` | MIT or Apache-2.0 | Desktop | B1.22 | in use, in `apps/desktop/shell` only | 2.13.1 | Electron (D-213) |
| [tauri-plugin-single-instance](https://github.com/tauri-apps/plugins-workspace) | A second start brings the open window forward (B1.22 R21). Licence read 2027-01-02 in the package of this version | MIT or Apache-2.0 | Desktop | B1.22 | in use, in `apps/desktop/shell` only | 2.5.5 | A named lock of Windows, called directly |
| [hmac](https://github.com/RustCrypto/MACs) | The seal of the one-time code by which a window signs in (B1.22 R10), with sha2. Licence read 2027-01-02 in the package of this version | MIT or Apache-2.0 | Desktop | B1.22 | in use, in `apps/desktop/shell` only | 0.13.0 | Any other HMAC |
| [getrandom](https://github.com/rust-random/getrandom) | Random numbers of Windows, for the secret and the codes (B1.22 R10). Licence read 2027-01-02 in the package of this version | MIT or Apache-2.0 | Desktop | B1.22 | in use, in `apps/desktop/shell` only | 0.4.4 | The Windows interface called directly |
| [rfd](https://github.com/PolyMeilex/rfd) | The question for a folder, and a plain message where no window can open (B1.22 R14). Licence read 2027-01-02 in the package of this version | MIT | Desktop | B1.22 | in use, in `apps/desktop/shell` only | 0.18.0 | The Windows interface called directly |
| [windows-sys](https://github.com/microsoft/windows-rs) | The job of Windows that ends all our programs with the window, and opening a folder or an address (B1.22 R20, R24). Licence read 2027-01-02 in the package of this version | MIT or Apache-2.0 | Desktop | B1.22 | in use, in `apps/desktop/shell` only | 0.61.2 | None needed: it only names Windows' own functions |
| [PyJWT](https://github.com/jpadilla/pyjwt) | Checks sign-in tokens against the sign-in service's public keys (B0.4). With `cryptography` 51.0.1 (Apache-2.0 or BSD-3-Clause) for RSA. | MIT | Server | B0.4 | in use, in `api/auth/` only | 2.15.1 | Authlib, or joserfc |
| [cryptography](https://github.com/pyca/cryptography) | Seals the keys of persons with AES-256-GCM (B0.29 R4); PyJWT uses it for RSA. Here since B0.4 through PyJWT. Licence read in the package's metadata, 2026-12-27. | Apache-2.0 or BSD-3-Clause | Server | B0.4 | in use, in `api/auth/seal.py` and `api/auth/local_issuer.py` only | 51.0.1 | PyNaCl behind the same file |
| [boto3](https://github.com/boto/boto3) | S3 file storage for the deployment (B0.4, D-033). Brings botocore 1.44.21 and s3transfer 0.19.3 (Apache-2.0). | Apache-2.0 | Server | B0.4 | in use, in `api/storage/s3.py` only | 1.44.21 | Hand-written signed S3 requests |
| [google-cloud-storage](https://github.com/googleapis/python-storage) | Google Cloud Storage file storage for the deployment, and Google sign-in credentials for waking the worker on Cloud Run (D-037). Brings google-api-core 2.46.0, google-auth 2.63.4, google-cloud-core 2.9.0, google-crc32c 1.9.1, google-resumable-media 2.11.0, googleapis-common-protos 1.76.0, proto-plus 1.29.0 (all Apache-2.0), protobuf 7.36.2 (BSD-3-Clause), pyasn1 0.6.5 and pyasn1-modules 0.4.2 (BSD-2-Clause), and requests 2.34.2 (Apache-2.0) with urllib3, idna and charset-normalizer (MIT or BSD). | Apache-2.0 | Server | B0.4 | in use, in `api/storage/gcs.py` and `api/jobs/waker.py` only | 3.18.0 | Hand-written requests to the Cloud Storage JSON interface |
| [Three.js](https://github.com/mrdoob/three.js) (`three`) | Draws the plan window's model and the 3D view (B0.5 T17 to T19, D-044). Licence read on its LICENSE page on 2026-12-10: "The MIT License", copyright 2010-2026 three.js authors. | MIT | Browser | B0.5 | in use, in `src/concept-canvas/` and `src/viewport3d/` only | 0.187.0 | None planned: it is the base of the display layer |
| [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) (`maplibre-gl`) | Draws the map behind the plan window, the site pin and the plot outline (B0.5 T13, D-044). Licence read on its LICENSE.txt page for v6.21.0, 2026-12-10: BSD-3-Clause, with the bundled notices of Mapbox GL JS (BSD-3-Clause), glfx.js (MIT) and d3-color (ISC-style BSD). Its worker file is served beside the page. | BSD-3-Clause | Browser | B0.5 | in use, in `src/map/` only | 6.21.0 | Another renderer of open vector tiles behind the same `MapHandle` |
| [React](https://github.com/facebook/react) (`react`, `react-dom`) | Draws the screens (B0.5, D-044). Licence read in the package, 2026-12-10. | MIT | Browser | B0.5 | in use; may be imported anywhere in `apps/web` (the brief's one exception to the wrapper rule) | 19.3.1 | Preact, which keeps the same component interface |
| [Zustand](https://github.com/pmndrs/zustand) | The shell's state store, and remembering the theme, styles, density, motion and units in the browser (B0.5) | MIT | Browser | B0.5 | in use, in `src/shell/store.ts`, `src/shell/useShell.ts` and the tooltip store only | 5.1.0 | React's own context and a small store of our own |
| [idb](https://github.com/jakearchibald/idb) | The browser's own storage (IndexedDB) for the command queue, so changes made offline survive a reload (B0.5 T11, D-044). Licence read in the package's LICENSE file, 2026-12-10: ISC. No dependencies of its own. | ISC | Browser | B0.5 | in use, in `src/state/idbQueue.ts` only | 8.0.4 | The browser's IndexedDB calls written by hand in the same module |
| [Geist Sans](https://github.com/vercel/geist-font) (`@fontsource/geist-sans`) | The interface font (B0.5, D-044). Allowed for fonts only by the licence policy. | OFL-1.1 | Browser | B0.5 | in use, imported only in `src/main.tsx` and `src/design/gallery.tsx` | 5.3.1 | The system font, through the `--font-family` token |
| [Geist Sans](https://github.com/vercel/geist-font) TrueType files (Regular, SemiBold) | The report's font, embedded in each PDF (D-154 item 7); has every character the report prints (₹, ′, ″, ², −). Its licence file is beside it | OFL-1.1 | Server | B0.8 | in use, in `packs/report-templates/feasibility-1/fonts/` only | from the `main` branch, 2026-12-21 | Noto Sans (OFL-1.1) |
| [openpyxl](https://openpyxl.readthedocs.io/) | Writes and reads the report's spreadsheet (licence read 2026-12-21: MIT text). Brings et-xmlfile 2.0.0 (MIT, read the same day) | MIT | Server | B0.8 | in use, in `api.documents` only | 3.1.5 | Another spreadsheet library behind the documents interface |
| [pypdf](https://github.com/py-pdf/pypdf) | Reads the text of PDF documents such as bye-laws, for the research source check (licence read 2026-12-20: BSD 3-Clause text; no other runtime dependency on Python 3.14) | BSD-3-Clause | Server | B0.6 | in use, in `api.documents.reader` only; the research source check reads PDFs through it (B0.8 R21) | 7.4.2 | Another PDF reader behind the same function |
| python-docx | Writes Word documents | MIT | Server | B1 | planned | | Another Word library |
| [That Open components](https://github.com/ThatOpen/engine_components) | Ready BIM viewer parts on Three.js | MIT | Browser | B2, B3 | planned | | Our own parts on Three.js |
| [three-edge-projection](https://github.com/gkjohnson/three-edge-projection) | Visible edges of a 3D model as flat lines | MIT | Browser or server | B2 prototype | planned | | Our own hidden-line method |
| [Manifold](https://github.com/elalish/manifold) | Fallback only: cuts and joins solids where our own sweep-and-clip kernel cannot (D-109). A pure-Rust port is the candidate; the B3 trial decides, and its licence is read then | Apache-2.0 | Core | B3 | planned | | Our own sweep-and-clip kernel, which is the primary kernel (D-109) |
| [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) | Preview path tracing in the browser | MIT | Browser | B3 | planned | | Cloud renderer only |
| [web-ifc](https://github.com/ThatOpen/engine_web-ifc) | Reads and writes IFC in the browser | MPL-2.0, used unmodified | Browser | B3 | planned | | ifc-lite, or IFC on the server only |
| [IfcOpenShell](https://github.com/IfcOpenShell/IfcOpenShell) | Independent IFC reader for checking exports | LGPL-3.0, server only, unmodified | Server | B3 | planned | | A second independent reader |
| [parry](https://github.com/dimforge/parry) | Intersection and distance tests | Apache-2.0 | Core | B4 | planned | | Manifold for the same tests |
| Blender Cycles | Studio rendering | Apache-2.0. Blender itself is GPL and runs only as a separate program on our servers. | Render servers | B5 | planned | | Another offline renderer reading the same render scene |
| [Truck](https://github.com/ricosjp/truck) | Exact solids with curved surfaces | Apache-2.0 | Core | Later | watched | | Not used |
| [ifc-lite](https://github.com/louistrue/ifc-lite) | IFC engine in Rust | MPL-2.0 | Browser | Trialled in B3 | watched | | Not used |
| [Claude Code](https://code.claude.com/docs/en/legal-and-compliance) | On the owner's own computer alone: his agents think with his own Claude plan (B0.25, D-192). Not a library: a separate program that he installed and signed in to. We start it, unmodified, and neither ship nor offer it | Proprietary, Anthropic's terms, read 2026-12-25 | The owner's computer; refused by a deployed server | B0.25 | in use, in `gateway/claude_code.py` only | 2.1.358 | The scripted model; later a provider with a key |

## Read ahead for B1 (B0.16)

None of these is in the product. Each was read at its own source on 2026-12-24, five of the rows a second time by another reader. When one is added, its licence is read again on that day and it moves to the table above. "Record" means that the licence of what it brings was taken from the package record and not opened. This is no legal advice.

| Item, version read | Licence as read, and where | What it brings | May we use it? | Status |
| --- | --- | --- | --- | --- |
| OR-Tools 9.15.6755 (CP-SAT) | Apache-2.0; [LICENSE at v9.15](https://github.com/google/or-tools/blob/v9.15/LICENSE) | The ready-built package holds CBC, CLP, CGL, OSI and CoinUtils, **EPL-2.0**, and loads them even for CP-SAT alone; Eigen (MPL-2.0); the rest permissive. With numpy, pandas, protobuf, absl-py (record) | **Not the ready-built package.** A build of our own without those parts (`USE_COINOR=OFF`, a documented choice; not tried) would keep to the policy | watched |
| HiGHS (`highspy` 1.16.1) | MIT; LICENSE.txt at v1.16.1. Read: [LICENSE](https://github.com/ERGO-Code/HiGHS/blob/v1.16.1/LICENSE.txt) | numpy (record) | Yes | watched |
| krilla 0.8.2 | MIT or Apache-2.0; its LICENSE files. One method is adapted from an MPL-2.0 project, as its notice says. Read: [LICENSE_MIT](https://github.com/LaurenzV/krilla/blob/main/LICENSE_MIT) | Permissive (record) | Yes, unmodified, behind our interface | watched |
| harfrust 0.16.2 | MIT; LICENSE. Read: [LICENSE](https://github.com/harfbuzz/harfrust/blob/main/LICENSE) | Permissive; Unicode-3.0 data (record) | Yes | watched |
| rustybuzz 0.20.1 | MIT; LICENSE. Read: [LICENSE](https://github.com/harfbuzz/rustybuzz/blob/main/LICENSE) | As harfrust | Yes, but nothing new for two years: harfrust is preferred | watched |
| Base UI (`@base-ui/react` 1.10.0) | MIT; LICENSE in the package. Read: [the package](https://registry.npmjs.org/@base-ui/react/1.10.0) | MIT (record) | Yes | planned |
| python-docx 1.2.0 with lxml 6.2.1 | MIT; BSD-3-Clause. Read: [python-docx](https://github.com/python-openxml/python-docx/blob/v1.2.0/LICENSE), [lxml](https://github.com/lxml/lxml/blob/lxml-6.2.1/LICENSE.txt) | libxml2, libxslt (MIT), iconv (LGPL-2.1) inside lxml | Yes, on the server only, unmodified | planned |
| pdf.js (`pdfjs-dist` 6.5.438) | Apache-2.0; LICENSE at v6.5.438. Read: [LICENSE](https://github.com/mozilla/pdf.js/blob/v6.5.438/LICENSE) | Permissive, except **four Liberation Sans font files under GPL v2** with font exceptions | Yes, if the four files `standard_fonts/LiberationSans-*.ttf` are never shipped | watched |
| pypdfium2 5.16.0 | Apache-2.0 or BSD-3-Clause; PDFium BSD. Read: [its page](https://github.com/pypdfium2-team/pypdfium2) | FreeType, ICU, libjpeg-turbo and others, permissive as far as opened | Yes, with its notices kept | watched |
| petgraph 0.8.3; salsa 0.29.0 | MIT or Apache-2.0; their LICENSE files. Read: [petgraph](https://github.com/petgraph/petgraph/blob/master/LICENSE-MIT), [salsa](https://github.com/salsa-rs/salsa/blob/master/LICENSE-MIT) | Permissive (record) | Yes | watched |
| pgvector 1.0.0; pg_textsearch 1.7.0 | PostgreSQL Licence; LICENSE at each version. Read: [pgvector](https://github.com/pgvector/pgvector/blob/v1.0.0/LICENSE), [pg_textsearch](https://github.com/timescale/pg_textsearch/blob/v1.7.0/LICENSE) | PostgreSQL, in use | Yes | watched |
| DBOS 3.9.0 | MIT; LICENSE. Its control program Conductor is not free: production use needs a paid key. Read: [LICENSE](https://github.com/dbos-inc/dbos-transact-py/blob/3.9.0/LICENSE), [Conductor](https://dbos.dev/conductor-license) | psycopg (LGPL-3.0) | The library yes, on the server only; not Conductor. It is not in use (D-166) | watched |
| Noto Sans Devanagari 2.007 | OFL-1.1; OFL.txt. Read: [OFL.txt](https://github.com/notofonts/devanagari/blob/main/OFL.txt) | Nothing | Yes, with OFL.txt beside it | planned |
| Uniclass tables | CC BY-ND 4.0; [the download page](https://uniclass.thenbs.com/download) | — | **Not settled.** CC BY-ND 4.0 is not in the table of our licence rules, so it needs a decision record; and NBS must say whether another arrangement in a database counts as altering | watched |
| OmniClass tables | "Using CSI standards in your end-user product or software requires a license". Read: [CSI licensing](https://crosswalk.squarespace.com/licensing) | — | **No,** without a licence from CSI | ruled out |
| ICE carbon data, Educational V5.0 | No commercial use, and none in software. Read: [terms](https://circularecology.com/terms-of-use.html) | — | **No.** A paid version exists | ruled out |
| India Construction Materials Database (IFC), 2017 | Copyrighted; free for education and non-commercial use. Read: the methodology report on edgebuildings.com | — | Not settled: written permission is needed | watched |
| ÖKOBAUDAT (Germany) | Free of charge and without restrictions; unmodified, source named. Read: [data users](https://www.oekobaudat.de/en/guidance/data-users.html); not asked for, found beside the ICE data | — | Yes; German values, not Indian | watched |
| Copernicus GLO-30 terrain | Free, worldwide, commercial use included. Read: the COP-DEM licences (PDF, June 2025) on dataspace.copernicus.eu | — | Yes, with its credit and liability lines | planned |
| SRTM terrain | Its official pages refused the reader. Read: earthdata.nasa.gov and usgs.gov, both refused | — | Not settled, and not needed beside GLO-30 | watched |
| EPW weather files (onebuilding, ISHRAE) | No licence found; "All Rights Reserved". Read: climate.onebuilding.org and the 2015 archive of onebuilding.org | — | Not settled: written permission is needed | watched |
| PVGIS | No restriction; commercial software may use its results. Read: the usage conditions of PVGIS on the pages of the EU Joint Research Centre | — | Yes, credited | watched |
| Open-Meteo | The free service is for non-commercial use only; the data CC BY 4.0. Read: [terms](https://open-meteo.com/en/terms), [licence](https://open-meteo.com/en/licence) | — | **Not the free service.** The paid one yes, credited | watched |
| Razorpay 2.0.2; Stripe 17.2.0 (Python) | MIT; their LICENSE files. Read: [razorpay](https://github.com/razorpay/razorpay-python/blob/master/LICENSE), [stripe](https://github.com/stripe/stripe-python/blob/master/LICENSE) | requests, and certifi (MPL-2.0) (record) | Yes, certifi unmodified | watched |

**The credit GLO-30 asks for:** "© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved." When adapted it begins with "produced using Copernicus WorldDEM-30". Beside it: "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30".

## Development and build tools

These build and test the product. They are not shipped to users, but their licences are recorded for completeness. Each version and licence was read on the tool's own page or in its own package record on 2026-12-06, in work package B0.1.

| Tool | Purpose | Licence | Status | Version |
| --- | --- | --- | --- | --- |
| just | One command runner for people, Claude and the pipeline | CC0-1.0 | in use | 1.59.0 |
| Rust toolchain, Cargo, rustfmt, Clippy | Build, format and lint the core | MIT or Apache-2.0 | in use | 1.100.1 |
| rustup | Installs the pinned Rust toolchain | MIT or Apache-2.0 | in use | 1.29.3 |
| Visual Studio Community, C++ workload | The linker Rust needs on Windows. Never shipped. See D-019. | Microsoft Visual Studio Community licence, used as an individual | in use | 2026 (18.12.1) |
| wasm-bindgen command-line tool | Turns the WebAssembly build of the core into a module the browser loads | MIT or Apache-2.0 | in use | 0.2.130 |
| wasm-pack | Wrapper around the WebAssembly build. Not needed: the two steps are called directly. | MIT or Apache-2.0 | ruled out for now | |
| maturin | Build the Python module of the core | MIT or Apache-2.0 | in use | 1.16.0 |
| cargo-deny | Licence check for Rust dependencies | MIT or Apache-2.0 | in use | 0.22.3 |
| proptest | Randomised tests in Rust. Not added in B0.2: a seeded generator of our own runs the same in both builds (D-026). | MIT or Apache-2.0 | watched | |
| serde_json | Reads the geometry fixture file in tests and in the test kit (B0.2). From B0.3 also the canonical JSON text of the model and the entry point, with exact number reading (`float_roundtrip`), so it is listed under product libraries as well. | MIT or Apache-2.0 | in use | 1.0.157 |
| Node.js | Runs the web build | MIT | in use | 24.21.0 |
| pnpm | Manages the web packages, and lists their licences | MIT | in use | 12.26.0 |
| TypeScript (`typescript`) | Type checking | Apache-2.0 | in use | 6.0.3 |
| `@types/node` | Types of Node's own modules, for the tests | MIT | in use | 24.19.4 |
| Vite | Web build | MIT | in use | 8.4.1 |
| Vitest | Unit tests for the web application | MIT | in use | 5.1.2 |
| Playwright (`@playwright/test`) | Browser tests | Apache-2.0 | in use | 1.65.2 |
| `@vitejs/plugin-react` | Vite's React support: JSX and fast refresh (B0.5) | MIT | in use | 6.3.1 |
| `@types/react`, `@types/react-dom` | Types of React, for the type check (B0.5) | MIT | in use | 19.3.3, 19.3.0 |
| `@types/three` | Types of Three.js, for the type check (B0.5 module E). Brings, for types only and never shipped: `@dimforge/rapier3d-compat` 0.12.0 (Apache-2.0), `@tweenjs/tween.js` 23.1.3, `@types/stats.js`, `@types/webxr` 0.5.24, `fflate` 0.8.4 and `meshoptimizer` 1.1.1 (all MIT) | MIT | in use | 0.187.0 |
| `@axe-core/playwright`, with `axe-core` | Contrast check in the browser tests (B0.5, check V13 and V22). Used unmodified, in tests only; allowed by an MPL-2.0 exception in `tools/licence/policy.json`. | MPL-2.0 | test only | 4.14.1, 4.14.x |
| Claude skill `frontend-design` | Design guidance for Claude when it builds screens (B0.5, D3), copied into `.claude/skills/frontend-design/` with its licence file | Apache-2.0 | in use | plugin 1.1.1 |
| Claude skill `ui-ux-pro-max` | Design guidance and a searchable design reference for Claude (B0.5, D3), copied into `.claude/skills/ui-ux-pro-max/` with its licence file | MIT | in use | 2.13.0 |
| ESLint (`eslint`, `@eslint/js`) | Lint TypeScript | MIT | in use | 10.16.0, 10.0.1 |
| typescript-eslint | TypeScript rules for ESLint | MIT | in use | 8.74.0 |
| Prettier | Format TypeScript | MIT | in use | 3.10.2 |
| Python | Runs the server and our own scripts. Installed by uv. | PSF-2.0 | in use | 3.14.10 |
| uv (`uv_build`) | Manages Python and its packages, and builds our Python packages | MIT or Apache-2.0 | in use | 0.13.13 |
| Ruff | Lint and format Python | MIT | in use | 0.17.6 |
| mypy | Type checking for Python. Chosen over Pyright: it is a plain Python package that uv pins. | MIT | in use | 2.4.1 |
| pytest | Tests for the server and for our own scripts | MIT | in use | 9.2.0 |
| PyYAML | Reads front matter in the pack scripts | MIT | in use | 6.0.4 |
| types-PyYAML | Type information for PyYAML, for mypy | Apache-2.0 | in use | 6.0.12.20261206 |
| httpx | The test client's HTTP layer, for the server's tests (B0.4) | BSD-3-Clause | test only | 0.29.0 |
| anyio | Runs the server's code in the tests (B0.4) | MIT | test only | 4.16.0 |
| moto (`moto[s3]`) | An in-memory stand-in for S3, so storage is tested with no account or network (B0.4) | Apache-2.0 | test only | 5.2.7 |
| xmlschema | Checks the core's IDS files against buildingSMART's IDS 1.0 schema, with no network (B0.11 V11, D-087). Licence read in its repository's LICENSE on 2026-12-10. | MIT | test only | 4.3.2 |
| elementpath | XPath for xmlschema; comes with it (B0.11, D-087). Licence read in its repository's LICENSE on 2026-12-10. | MIT | test only | 5.1.4 |
| PostgreSQL | The database. Its programs run a throwaway server for the database tests (B0.4, D-033) and the permanent local database of `just run` (B0.10, D-067); installed on the pipeline machine from the PostgreSQL project's own package archive. The installed application carries our own build of 18.7 from the official sources (B1.22, `apps/desktop/postgresql/build.py`), without the parts that would bring LGPL; only zlib 1.4 (Zlib licence) is in it. | PostgreSQL License | in use | 18 |
| tauri-build | Puts the icon, the manifest and the list of allowed commands into the window's program (B1.22). Licence read 2027-01-02 in the package. | MIT or Apache-2.0 | in use | 2.8.1 |
| Meson, Ninja, winflexbison | Build our PostgreSQL on GitHub's Windows machine; never shipped (B1.22). Licences: Apache-2.0; Apache-2.0; GPL-3.0 tools whose output carries Bison's exception. | tools of the builder | in use | 1.13.1, 1.13.2, as Chocolatey gives it |
| pip-licenses | Lists the licences of Python packages for the licence check | MIT | in use | 6.0.1 |
| gitleaks | Stops keys reaching the repository. It now receives security fixes only: see the backlog. | MIT | in use | 8.30.1 |
| GitHub command-line tool | Pull requests, `just merge` and the main guard | MIT | in use | 2.106.1 |

Actions used by the pipeline on GitHub. They run only on GitHub's machines.

| Action | Purpose | Licence | Status | Version |
| --- | --- | --- | --- | --- |
| actions/checkout | Fetches the code | MIT | in use | v7 |
| actions/setup-node | Installs Node | MIT | in use | v7 |
| actions/cache | Keeps build output between runs | MIT | in use | v6 |
| actions/upload-artifact | Keeps the notices file of each build | MIT | in use | v7 |
| astral-sh/setup-uv | Installs uv | MIT | in use | v10.4.2 |
| pnpm/action-setup | Installs pnpm | MIT | in use | v6 |
| taiki-e/install-action | Installs just and the cargo tools as ready-built programs | MIT or Apache-2.0 | in use | v2.90.16 |

The server framework, the database driver, the migration tool and the job queue were chosen in B0.4 (D-033): FastAPI, asyncpg, numbered SQL files with our own runner, and jobs in PostgreSQL. The design component base and the agent libraries are chosen in the plans of B0.5 and B0.7, checked against the licence rules, and added here in the same change.

## Outside services

Services are not libraries, but each is a dependency with terms. Each is chosen by the owner after a short comparison in the package named.

| Service | Purpose | Chosen in | Status |
| --- | --- | --- | --- |
| Repository host with automated checks | Code, pipeline, review | B0.1 | GitHub is the default |
| Hosting for the server, PostgreSQL and object storage | Run the application | B0.4 | Decided: D-037 (replaces the hosting part of D-033 and D-035). Google Cloud, Mumbai (asia-south1): Cloud Run, Cloud SQL for PostgreSQL, Cloud Storage, Secret Manager. Project `arcazar-test` opened by the owner. |
| Hosted sign-in | Accounts without storing passwords | B0.4 | Decided: D-037 (replaces the sign-in part of D-033). Google Identity Platform, email and password. |
| Claude API | The default AI model | B0.6 | Decided: D-015 |
| Map tiles | Background map | B0.5 | Decided: D-014. OpenFreeMap in development, self-hosted Protomaps files in production. |
| Address search | Find a place by name | B0.5 | Decided: D-044. Photon (komoot), called from the browser behind the `AddressSearch` interface in `src/map/address-search.ts`; at most one request a second, after a pause in typing; credited "© OpenStreetMap contributors". |
| Payments | Subscriptions and usage credits | B1 | Open |
| Cloud graphics servers | Studio rendering | B5 | Open |

## Ruled out

| Library | Licence | Why |
| --- | --- | --- |
| The Forma kernel (wrong-nebula/forma) | GPL-3.0 | Would make the whole application GPL. No source enters the repository, and the repository is not opened. |
| OpenCascade in the browser | LGPL-2.1 | Relinking duties are awkward once bundled into WebAssembly |
| xeokit | AGPL-3.0 | Needs a paid licence for a closed product |
| Bonsai, formerly BlenderBIM | GPL-3.0 | Anything built on it would have to be GPL |
| ReportLab and Pillow | BSD-3-Clause, MIT-CMU | Wrote the report's PDF until B0.8 revision 2; removed 2026-12-22 when the core took the PDF over (D-155, D-159) |

## Data sources

Map and terrain data carry licences too. Each layer imported into a project records its source and licence.

| Source | Use | Licence | Condition |
| --- | --- | --- | --- |
| OpenStreetMap | Roads, buildings, land use | ODbL | Credit shown on the map and in reports. Data we improve and publish as a database stays open. |
| Overture Maps | Buildings and places | Per theme: CDLA-Permissive-2.0 or ODbL | Credit as each theme requires. Read the terms of the theme used. |
| geoBoundaries gbOpen, India, first-level units (2011), from DataMeet | The outline of Uttar Pradesh in `packs/rule-sheets/places.json`, thinned to 100 m, to find the state a site's pin lies in (B0.20) | CC BY 2.5 IN, read in the metadata file of the data on 2026-12-22 | Credit geoBoundaries and DataMeet; the file names them. Up to 3.3 km from two other maps, so within 3.5 km of the edge the person is asked. |
| Wikidata | The coordinates of the authorities' towns in the same file (B0.20) | CC0 1.0 | None. Each entry links its item. Used only to list authorities by distance. |
| Terrain data | Ground levels | Chosen in B1 | Recorded when chosen |
| ČÚZK, the Czech Office for Surveying, Mapping and Cadastre | One parcel (303/14, from the public cadastral DXF file 600032) as the test fixture `tests/dxf/public-survey.dxf` for check V6 of B0.5 (D-043) | CC BY 4.0, read in the geoportal metadata record on 2026-12-10 | Test data only. Credit "CUZK (Czech Office for Surveying, Mapping and Cadastre)" kept in the fixture's comments and here. |
| buildingSMART International, IFC 4.3 property and quantity set names | The IFC names (`Pset_…`, `Qto_…` and their properties) that the B0.11 property catalogue maps each property to, for export and IDS files (D-070) | CC BY-ND 4.0, read in the IFC 4.3 development repository's LICENSE.md on 2026-12-10 | Names used as identifiers, unmodified, with attribution in the catalogue (`crates/core-model/catalogue/catalogue.json`, "about"). Our own sets are named `Arcazar_…`, never `Pset_` or `Qto_`. |
| buildingSMART International, IDS 1.0 schema (`ids.xsd`) | The schema the B0.11 IDS files are checked against (V11, D-087), kept as `tests/catalogue/ids-1.0.xsd` | CC BY-ND 4.0, read in the IDS repository's LICENSE on 2026-12-10 | Test data only, unmodified, with its source, licence and SHA-256 in `tests/catalogue/README.md`. |
| BIMForum LOD Specification 2025 | Read for the meaning of the levels of development only (D-070) | CC BY-NC-ND 4.0 (Part I), CC BY-NC 4.0 (Part II) | Not used: no text or table is copied into the product. |
