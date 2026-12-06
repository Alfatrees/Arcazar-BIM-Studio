---
id: LIBRARIES
title: "Register of third-party libraries"
type: register
status: living
owner: Prakash
updated: 2026-12-06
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
| [i_overlay](https://github.com/iShape-Rust/iOverlay) | Union, difference, intersection and offset of polygons | MIT or Apache-2.0 | Core | B0.2 | planned | | Clipper2 behind the same interface |
| [geo](https://github.com/georust/geo) | Containment, distance, repair and other 2D algorithms | MIT or Apache-2.0 | Core | B0.2 | planned | | Our own code for the few functions used |
| [cavalier_contours](https://github.com/jbuckmccready/cavalier_contours) | Offsets of outlines with true arcs | MIT or Apache-2.0 | Core | B0.2 | planned | | Flatten arcs to a stated tolerance and use i_overlay |
| [earcut](https://github.com/georust/earcut) | Triangulation of polygons | MIT or Apache-2.0, from an ISC original | Core | B0.2 | planned | | Another triangulator behind the same interface |
| [rstar](https://github.com/georust/rstar) | Spatial index for snapping and selection | MIT or Apache-2.0 | Core | B0.2 | planned | | A grid index of our own |
| [Clipper2](https://github.com/AngusJohnson/Clipper2) | Independent cross-check of polygon results, and the fallback engine | BSL-1.0 | Tests in B0. Core only if it becomes the fallback. | B0.2 | planned, test only | | Not needed: it is the route out for others |
| [dxf-rs](https://github.com/ixmilia/dxf-rs) | Reads and writes DXF | MIT | Core | B0.5 import, B2 export | planned | | Another DXF library, or a narrow reader of our own |
| [PyO3](https://github.com/PyO3/pyo3) | Lets Python call the Rust core | MIT or Apache-2.0 | Server | B0.4 | planned | | Call the command-line build of the core |
| [Three.js](https://github.com/mrdoob/three.js) | Draws 3D and 2D views | MIT | Browser | B0.5 | planned | | None planned: it is the base of the display layer |
| [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) | Map display | BSD-3-Clause | Browser | B0.5 | planned | | Another renderer of open vector tiles |
| React | Screens | MIT | Browser | B0.5 | planned | | None planned |
| ReportLab (open-source edition) | Typesets PDF reports | BSD | Server | B0.8 | planned | | Another PDF library behind the documents interface |
| [openpyxl](https://openpyxl.readthedocs.io/) | Reads and writes Excel files | MIT | Server | B0.8 | planned | | Another spreadsheet library behind the documents interface |
| pypdf | Reads PDF documents such as bye-laws | BSD-3-Clause | Server | B0.6 | planned | | Another PDF reader |
| python-docx | Writes Word documents | MIT | Server | B1 | planned | | Another Word library |
| [That Open components](https://github.com/ThatOpen/engine_components) | Ready BIM viewer parts on Three.js | MIT | Browser | B2, B3 | planned | | Our own parts on Three.js |
| [three-edge-projection](https://github.com/gkjohnson/three-edge-projection) | Visible edges of a 3D model as flat lines | MIT | Browser or server | B2 prototype | planned | | Our own hidden-line method |
| [Manifold](https://github.com/elalish/manifold) | Cuts and joins solids | Apache-2.0 | Core | B3 | planned | | Restrict cuts to 2D before extrusion |
| [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) | Preview path tracing in the browser | MIT | Browser | B3 | planned | | Cloud renderer only |
| [web-ifc](https://github.com/ThatOpen/engine_web-ifc) | Reads and writes IFC in the browser | MPL-2.0, used unmodified | Browser | B3 | planned | | ifc-lite, or IFC on the server only |
| [IfcOpenShell](https://github.com/IfcOpenShell/IfcOpenShell) | Independent IFC reader for checking exports | LGPL-3.0, server only, unmodified | Server | B3 | planned | | A second independent reader |
| [parry](https://github.com/dimforge/parry) | Intersection and distance tests | Apache-2.0 | Core | B4 | planned | | Manifold for the same tests |
| Blender Cycles | Studio rendering | Apache-2.0. Blender itself is GPL and runs only as a separate program on our servers. | Render servers | B5 | planned | | Another offline renderer reading the same render scene |
| [Truck](https://github.com/ricosjp/truck) | Exact solids with curved surfaces | Apache-2.0 | Core | Later | watched | | Not used |
| [ifc-lite](https://github.com/louistrue/ifc-lite) | IFC engine in Rust | MPL-2.0 | Browser | Trialled in B3 | watched | | Not used |

## Development and build tools

These build and test the product. They are not shipped to users, but their licences are recorded for completeness. Work package B0.1 confirms each choice and fills in the versions.

| Tool | Purpose | Licence | Status | Version |
| --- | --- | --- | --- | --- |
| just | One command runner for people, Claude and the pipeline | CC0-1.0 | planned | |
| Rust toolchain, Cargo, rustfmt, Clippy | Build, format and lint the core | MIT or Apache-2.0 | planned | |
| wasm-bindgen and wasm-pack | Build the core for the browser | MIT or Apache-2.0 | planned | |
| maturin | Build the Python module of the core | MIT or Apache-2.0 | planned | |
| cargo-deny | Licence and advisory check for Rust dependencies | MIT or Apache-2.0 | planned | |
| proptest | Randomised tests in Rust | MIT or Apache-2.0 | planned | |
| Node.js and pnpm | Run and manage the web build | MIT | planned | |
| TypeScript | Type checking | Apache-2.0 | planned | |
| Vite | Web build | MIT | planned | |
| Vitest | Unit tests for the web application | MIT | planned | |
| Playwright | Browser tests | Apache-2.0 | planned | |
| ESLint and Prettier | Lint and format TypeScript | MIT | planned | |
| Python and uv | Run and manage the server | PSF licence; MIT or Apache-2.0 | planned | |
| Ruff | Lint and format Python | MIT | planned | |
| mypy or Pyright | Type checking for Python | MIT | planned | |
| pytest | Tests for the server | MIT | planned | |
| A secrets scanner, such as gitleaks | Stops keys reaching the repository | MIT | planned | |
| PyYAML | Reads front matter in the pack check | MIT | in use | |

The server framework, the database driver, the migration tool, the job queue, the design component base and the agent libraries are chosen in the plans of work packages B0.4, B0.5 and B0.7, checked against the licence rules, and added here in the same change.

## Outside services

Services are not libraries, but each is a dependency with terms. Each is chosen by the owner after a short comparison in the package named.

| Service | Purpose | Chosen in | Status |
| --- | --- | --- | --- |
| Repository host with automated checks | Code, pipeline, review | B0.1 | GitHub is the default |
| Hosting for the server, PostgreSQL and object storage | Run the application | B0.4 | Open. An Indian region is preferred, so customer data can stay in India. |
| Hosted sign-in | Accounts without storing passwords | B0.4 | Open |
| Claude API | The default AI model | B0.6 | Decided: D-015 |
| Map tiles | Background map | B0.5 | Decided: D-014. OpenFreeMap in development, self-hosted Protomaps files in production. |
| Address search | Find a place by name | B0.5 | Open |
| Payments | Subscriptions and usage credits | B1 | Open |
| Cloud graphics servers | Studio rendering | B5 | Open |

## Ruled out

| Library | Licence | Why |
| --- | --- | --- |
| The Forma kernel (wrong-nebula/forma) | GPL-3.0 | Would make the whole application GPL. No source enters the repository, and the repository is not opened. |
| OpenCascade in the browser | LGPL-2.1 | Relinking duties are awkward once bundled into WebAssembly |
| xeokit | AGPL-3.0 | Needs a paid licence for a closed product |
| Bonsai, formerly BlenderBIM | GPL-3.0 | Anything built on it would have to be GPL |

## Data sources

Map and terrain data carry licences too. Each layer imported into a project records its source and licence.

| Source | Use | Licence | Condition |
| --- | --- | --- | --- |
| OpenStreetMap | Roads, buildings, land use | ODbL | Credit shown on the map and in reports. Data we improve and publish as a database stays open. |
| Overture Maps | Buildings and places | Per theme: CDLA-Permissive-2.0 or ODbL | Credit as each theme requires. Read the terms of the theme used. |
| Terrain data | Ground levels | Chosen in B1 | Recorded when chosen |
