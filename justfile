# Commands for people, for Claude and for the pipeline. Run `just` to list them.
# Each line is one call to a tool or to one of our own scripts, so the same recipe
# runs on Windows and on Linux. On Windows the recipes run in cmd, because PowerShell's
# default settings refuse the script that starts pnpm.

set windows-shell := ["cmd.exe", "/c"]

wasm_file := "target/wasm32-unknown-unknown/release/core_wasm.wasm"

# List the commands
default:
    @just --list --unsorted

# Install the toolchains and dependencies at their pinned versions
setup:
    rustup toolchain install
    cargo install --locked wasm-bindgen-cli@0.2.130 cargo-deny@0.22.3
    uv sync --locked
    pnpm install --frozen-lockfile
    pnpm --dir apps/web exec playwright install chromium firefox webkit
    uv run python tools/hooks/install_git_hooks.py

# Build the core for the browser and put it where the web application reads it
build-wasm:
    cargo build --locked -p core-wasm --target wasm32-unknown-unknown --release
    wasm-bindgen --target web --out-dir apps/web/src/wasm {{ wasm_file }}

# Build the core natively and to WebAssembly, the web application and the server
build: build-wasm
    cargo build --locked --workspace
    uv sync --locked
    pnpm --dir apps/web run build
    uv run python tools/notices/notices.py

# The window of the installed application, from the sources; on Windows (B1.22)
desktop: build-wasm
    pnpm --dir apps/web run build
    cargo run --locked --manifest-path apps/desktop/shell/Cargo.toml

# The folder of the installed application, which runs from wherever it is put; on Windows (B1.22)
desktop-pack folder="dist/Arcazar": build-wasm
    pnpm --dir apps/web run build
    uv run --no-project --with meson==1.13.1 --with ninja==1.13.2 python apps/desktop/postgresql/build.py dist/postgresql
    cargo build --locked --release --manifest-path apps/desktop/shell/Cargo.toml
    uv run python apps/desktop/pack.py {{ folder }} --postgresql dist/postgresql --shell apps/desktop/shell/target/release/arcazar.exe
    uv run python apps/desktop/inventory.py {{ folder }} --out dist/inventory.json

# Format all three languages
fmt:
    cargo fmt --all
    uv run ruff format .
    uv run ruff check --fix --select I .
    pnpm --dir apps/web run fmt

# Fail if formatting would change anything
fmt-check:
    cargo fmt --all --check
    uv run ruff format --check .
    pnpm --dir apps/web run fmt-check

# B0.2 check V14: every public item of the geometry layer documented; any warning fails
[env("RUSTDOCFLAGS", "-D missing_docs -D warnings")]
docs:
    cargo doc --locked --no-deps -p geom2d -p spatial

# Lint and type-check all three languages
lint: build-wasm docs
    cargo clippy --locked --workspace --all-targets -- -D warnings
    cargo clippy --locked -p core-py --features python -- -D warnings
    cargo clippy --locked -p core-wasm --target wasm32-unknown-unknown -- -D warnings
    cargo clippy --locked -p geom2d --all-targets --features crosscheck,slow,wasm-check -- -D warnings
    cargo clippy --locked -p geom2d --features wasm-check --target wasm32-unknown-unknown -- -D warnings
    uv run ruff check .
    uv run mypy
    pnpm --dir apps/web run lint
    pnpm --dir apps/web run typecheck

# Tier 1 and 2: unit tests in all three languages
test: build-wasm
    cargo test --locked --workspace -- --nocapture
    uv run pytest -m "not slow and not database and not speed" -s
    pnpm --dir apps/web run test

# B0.4: the tests that need PostgreSQL (D-033); set ARCAZAR_PG_BIN if its programs are not found
test-db:
    uv run pytest -m "database and not speed" -v

# B0.4 check V14: the server's speed budget, measured on this machine
bench-server:
    uv run pytest -m speed -s

# Tier 3: everything, including browser tests and the slow fault tests. The pictures (`just
# pictures`) are judged on GitHub's machines alone (D-181).
test-all: test test-db test-slow
    pnpm --dir apps/web run build
    pnpm --dir apps/web run e2e

# The slow geometry, model and tooling tests (part of tier 3)
test-slow: geometry-same same-hash
    cargo test --locked -p geom2d --features crosscheck,slow --test crosscheck --test fuzz -- --nocapture
    cargo test --locked -p core-model --features slow --test fuzz --test replay_facts -- --nocapture
    uv run pytest -m slow

# One module's tests (D-066). Examples: `just test-crate core-model`, `just test-py tests/model`,
# `just test-web src/state`, `just e2e tests/tools/plan.spec.ts`, `just e2e --shard=1/3`
test-crate crate:
    cargo test --locked -p {{ crate }}

test-py *paths:
    uv run pytest -q {{ paths }}

test-web *paths:
    pnpm --dir apps/web exec vitest run {{ paths }}

e2e *args: build-wasm
    pnpm --dir apps/web exec playwright test --project=chromium {{ args }}

# Removes leftovers of earlier work: empty agent folders, merged branches, stray test databases (D-131)
clean-local *args:
    uv run python tools/clean-local/clean_local.py {{ args }}

# Writes the one-line decision index from the decision log (D-150 P2); `--check` fails if it is stale
decision-index *args:
    uv run python tools/decision-index/decision_index.py {{ args }}

# Records the planning tests' layouts again for core.graph's V14, after a layout changes (B0.14)
record-layouts:
    uv run python -c "import os, shutil, subprocess, sys; shutil.rmtree('tests/planning/layouts', ignore_errors=True); sys.exit(subprocess.call(['cargo', 'test', '--locked', '-p', 'core-model', '--test', 'planning', '--test', 'planning_model'], env={**os.environ, 'RECORD_LAYOUTS': '1'}) or subprocess.call(['cargo', 'test', '--locked', '-p', 'core-api', '--test', 'planning'], env={**os.environ, 'RECORD_LAYOUTS': '1'}))"

# Records the browser tests' prepared models again through the screen (D-131 item 5)
record-fixtures: build-wasm
    pnpm --dir apps/web exec playwright test --config record-fixtures.config.ts

# The browser tests that measure time (V10, V11, V19), alone and one at a time (D-066)
e2e-timing: build-wasm
    pnpm --dir apps/web run e2e-timing

# B0.23 V16: the screens against their approved pictures. Judged on GitHub's machines; on another
# kind of computer the first run makes that computer's own pictures, which are not committed.
pictures *args: build-wasm
    pnpm --dir apps/web exec playwright test --project=pictures {{ args }}

# One module's own tests, then the quick tests of the modules that depend on it (D-076).
# Example: `just test-module core.catalogue`. `just modules` checks the module register.
test-module id *flags:
    uv run python tools/modules/modules.py test {{ id }} {{ flags }}

# A server module's own Python tests, while no module that depends on it can be loaded (B1.22).
test-alone id:
    uv run python tools/modules/modules.py alone {{ id }}

modules:
    uv run python tools/modules/modules.py check

# Which checks the changes since main need, from `tools/changes/changes.py` (D-066)
affected base="origin/main":
    uv run python tools/changes/changes.py --base {{ base }}

# B0.5 check V20: the smoke test of the main flow in Firefox and WebKit (Safari's engine)
browsers: build-wasm
    pnpm --dir apps/web run e2e-browsers

# B0.5 check V19 with the graphics card, headless: judges the frame threshold (D-060). Fails if
# the browser draws in software. B0.28 V10 with it: how fast each view appears. Not in the pipeline, which has no graphics card.
large-gpu: build-wasm
    pnpm --dir apps/web run e2e-gpu

# B0.2 check V15, B0.3 check V12 and B0.21 check V9: the speed budgets, measured natively. Fails when one is exceeded.
bench:
    cargo bench --locked -p geom2d -p spatial -p core-model -p core-api --bench speed

# B0.2 check V12: the fixture set natively and in WebAssembly, compared byte for byte
geometry-same:
    cargo run --locked -p geom2d --release --features testkit --example fixture_bytes -- tests/geometry/fixtures.json target/geometry-same/native.bin
    cargo build --locked -p geom2d --target wasm32-unknown-unknown --release --features wasm-check
    wasm-bindgen --target nodejs --out-dir target/geometry-same/pkg target/wasm32-unknown-unknown/release/geom2d.wasm
    node tests/geometry/run_wasm.mjs target/geometry-same tests/geometry/fixtures.json

# B0.3 check V7: the 500-command script through the command line, the WebAssembly build in
# Node and the Python module; the three state hashes must be equal
same-hash:
    cargo build --locked -p core-cli --release
    cargo build --locked -p core-wasm --target wasm32-unknown-unknown --release
    wasm-bindgen --target nodejs --out-dir target/same-hash/pkg {{ wasm_file }}
    uv run python tests/model/same_hash.py target/release/core-cli{{ if os() == "windows" { ".exe" } else { "" } }} tests/model/script-500.json target/same-hash/pkg

# Regenerate the core's JSON Schema and the TypeScript and Python types from it (B0.3, D8)
types:
    cargo run --locked -q -p core-cli -- schema > crates/core-api/schema/core-api.schema.json
    uv run python tools/typegen/typegen.py write

# B0.3 check V10: the schema and the generated types are up to date. Fails on any difference.
types-check:
    cargo build --locked -q -p core-cli
    cargo run --locked -q -p core-cli -- schema > target/core-api.schema.json
    uv run python tools/typegen/typegen.py check target/core-api.schema.json

# Licence check for all three ecosystems
licences:
    cargo deny --locked check bans licenses sources
    cargo deny --manifest-path apps/desktop/shell/Cargo.toml --locked check bans licenses sources
    uv run python tools/licence/licence.py web --dir .
    uv run python tools/licence/licence.py python

# The repository's protections at GitHub are still on (FF-08): every night, and before a merge
settings *args:
    uv run python tools/daily-guards/daily_guards.py settings {{ args }}

# No known fault in the locked libraries (FF-06): every night
advisories:
    uv run python tools/daily-guards/daily_guards.py advisories

# Forbidden source scan
forbidden:
    uv run python tools/forbidden-source/forbidden_source.py

# B0.6 V23/V40: every quotation of the UP sheets found on its page of the archived official text
# (local only: the archive is kept outside the repository). `--fetch` also checks each link.
rule-sources *args:
    uv run python tools/rule-sources/rule_sources.py {{ args }}

# Rebuild the UP sheets from the checked extract (local only, like the archive)
up-sheets:
    uv run python tools/rule-sources/build_up_sheets.py

# Secrets scan of everything committed
secrets:
    gitleaks git --no-banner --config .gitleaks.toml --log-opts=HEAD .

# Register check
register:
    uv run python tools/register-check/register_check.py

# Fail on a skipped or ignored test
skipped:
    uv run python tools/skipped-tests/skipped_tests.py

# The agents' scored tasks (B0.7), with the record kept in docs/records/B0/evidence/
eval $ARCAZAR_EVAL_RECORD=("docs/records/B0/evidence/B0.7-eval-" + datetime("%Y-%m-%d") + ".json"):
    uv run --no-sync pytest -q tests/agent-evals

# Report the compressed size of the core's WebAssembly file
size: build-wasm
    uv run python tools/size/size.py apps/web/src/wasm/core_wasm_bg.wasm

# Check the front matter and references of the pack
pack-check:
    uv run python tools/pack-check/pack_check.py
    uv run python tools/decision-index/decision_index.py --check

# List the work packages that can start now
next-package:
    uv run python tools/next-package/next_package.py

# Print the one-page status summary
status-report:
    uv run python tools/status-report/status_report.py

# Everything the pipeline runs, on to the end with a table; `just check --failed` redoes the failed (D-066)
check *args:
    uv run python tools/check/check.py {{ args }}

# Merge a pull request. Refuses one whose checks are not all green (D-017), and any merge while
# a protection of the repository is off (B0.17, FF-08)
merge number: (settings "--here")
    uv run python tools/merge/merge.py {{ number }}

# Run the web application locally
web: build-wasm
    pnpm --dir apps/web run dev

# B0.5: builds the application, starts the real server with a throw-away database and a test
# sign-in (any name), and opens http://localhost:4173. Ctrl+C stops it; what was made is then
# thrown away. Needs PostgreSQL's programs (ARCAZAR_PG_BIN, see infra/README.md).
# Try the whole application on this computer, in your own browser
try $VITE_SIGN_IN="development": build-wasm
    pnpm --dir apps/web run build-dev
    uv run --no-sync python tests/web/server/harness.py --port 4173 --web apps/web/dist-dev --open

# B0.10: the whole application on the permanent local database (D-067). Your projects stay
# between runs. Sign-in is a named test person, as in `just try`, until the sign-in service is
# deployed. Ctrl+C stops the application; the database keeps running until `just db-stop`.
run $VITE_SIGN_IN="development": build-wasm
    pnpm --dir apps/web run build-dev
    uv run --no-sync python tests/web/server/harness.py --port 4173 --web apps/web/dist-dev --open --local

# B0.25: as `just run`, on your permanent projects, with your own Claude plan in place of the
# scripted model. Needs Claude Code, signed in. No key is used; it stops at the plan's limit.
run-own-plan $VITE_SIGN_IN="development": build-wasm
    pnpm --dir apps/web run build-dev
    uv run --no-sync python tests/web/server/harness.py --port 4173 --web apps/web/dist-dev --open --local --own-plan

# B0.10: the permanent local database: set up, start, stop, state, migrations, backup, restore,
# and a check against the cloud settings (D-067)
db-init:
    uv run --no-sync python tools/localdb/localdb.py init

db-start:
    uv run --no-sync python tools/localdb/localdb.py start

db-stop:
    uv run --no-sync python tools/localdb/localdb.py stop

db-status:
    uv run --no-sync python tools/localdb/localdb.py status

db-migrate:
    uv run --no-sync python tools/localdb/localdb.py migrate

db-backup:
    uv run --no-sync python tools/localdb/localdb.py backup

db-restore folder:
    uv run --no-sync python tools/localdb/localdb.py restore "{{ folder }}"

db-check:
    uv run --no-sync python tools/localdb/localdb.py check

# B1.31: the owner's real projects, kept in `project-data/`. `data-open` opens them on this
# machine, `data-check` compares every project and option with `figures.json`, `data-figures`
# writes those figures anew after a change that rightly alters one, and `data-publish` puts a
# cleaned and searched backup of this machine's database in their place (it commits nothing).
data-open:
    uv run --no-sync python tools/localdb/realdata.py open

data-check:
    uv run --no-sync python tools/localdb/realdata.py check

data-figures:
    uv run --no-sync python tools/localdb/realdata.py figures

data-publish:
    uv run --no-sync python tools/localdb/realdata.py publish

# B0.11 (D-096): rebuild every option's elements table from its history. Asks you first: a
# rebuild needs a person's approval (D-079).
db-rebuild-elements:
    uv run --no-sync python tools/localdb/localdb.py rebuild-elements

# B0.11 (R11): the catalogue's IDS 1.0 files, one per stage, into `folder` (by default the
# application's own data folder, which git never takes in)
ids folder="data/ids":
    uv run --no-sync python -c "import pathlib, sys; pathlib.Path(sys.argv[1]).mkdir(parents=True, exist_ok=True)" "{{ folder }}"
    cargo run -q --locked -p core-model --example ids -- "{{ folder }}"

# Run the server locally. Until B0.4 it prints the state hash of an empty project from the core.
server:
    uv run python -m hello
