# Trials

Throw-away work of work package B0.16. Nothing here is part of the application: no part of it imports this folder, the pipeline does not build it, and its libraries are in no lock file. The folder is removed when B1.6 and B2.2 have read the report.

- `layout/`: two proposers of room layouts, compared. `cases.json` holds the problems, `judge.py` the tests that no proposer shares, `packer/` our own packer in Rust, `cp_sat.py` the one on Google's CP-SAT.
- `walls/`: joints of walls, the rooms between them, the time of an edit, and a page to draw on.

What they found: `docs/records/B0/B0.16-report.md`.

Run, from the repository root: `uv run pytest trials/layout/test_trial.py`; `cargo build --release --manifest-path trials/layout/packer/Cargo.toml`; `uv run --with ortools==9.15.6755 python trials/layout/run.py`; `cargo test` and `cargo run --release --example edits` in `trials/walls`. The page needs `cargo build --release --target wasm32-unknown-unknown` and `wasm-bindgen --target web --out-dir pkg` there, and a local web server.
