# Commands for people, for Claude and for the pipeline. Run `just` to list them.
# Each line is one call to a tool or to one of our own scripts, so the same recipe
# runs on Windows and on Linux. On Windows the recipes run in cmd, because PowerShell's
# default settings refuse the script that starts pnpm.

set windows-shell := ["cmd.exe", "/c"]

wasm_file := "target/wasm32-unknown-unknown/release/core_hello.wasm"

# List the commands
default:
    @just --list --unsorted

# Install the toolchains and dependencies at their pinned versions
setup:
    rustup toolchain install
    cargo install --locked wasm-bindgen-cli@0.2.130 cargo-deny@0.22.3
    uv sync --locked
    pnpm install --frozen-lockfile
    pnpm --dir apps/web exec playwright install chromium
    uv run python tools/hooks/install_git_hooks.py

# Build the core for the browser and put it where the web application reads it
build-wasm:
    cargo build --locked -p core-hello --target wasm32-unknown-unknown --release --features wasm
    wasm-bindgen --target web --out-dir apps/web/src/wasm {{ wasm_file }}

# Build the core natively and to WebAssembly, the web application and the server
build: build-wasm
    cargo build --locked --workspace
    uv sync --locked
    pnpm --dir apps/web run build
    uv run python tools/notices/notices.py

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

# Lint and type-check all three languages
lint: build-wasm
    cargo clippy --locked --workspace --all-targets -- -D warnings
    cargo clippy --locked -p core-hello --features python -- -D warnings
    cargo clippy --locked -p core-hello --features wasm --target wasm32-unknown-unknown -- -D warnings
    uv run ruff check .
    uv run mypy
    pnpm --dir apps/web run lint
    pnpm --dir apps/web run typecheck

# Tier 1 and 2: unit tests in all three languages
test: build-wasm
    cargo test --locked --workspace -- --nocapture
    uv run pytest -m "not slow" -s
    pnpm --dir apps/web run test

# Tier 3: everything, including browser tests and the slow fault tests
test-all: test
    uv run pytest -m slow
    pnpm --dir apps/web run build
    pnpm --dir apps/web run e2e

# Licence check for all three ecosystems
licences:
    cargo deny --locked check bans licenses sources
    uv run python tools/licence/licence.py web --dir .
    uv run python tools/licence/licence.py python

# Forbidden source scan
forbidden:
    uv run python tools/forbidden-source/forbidden_source.py

# Secrets scan of everything committed
secrets:
    gitleaks git --no-banner --config .gitleaks.toml --log-opts=HEAD .

# Register check
register:
    uv run python tools/register-check/register_check.py

# Fail on a skipped or ignored test
skipped:
    uv run python tools/skipped-tests/skipped_tests.py

# Report the compressed size of the core's WebAssembly file
size: build-wasm
    uv run python tools/size/size.py apps/web/src/wasm/core_hello_bg.wasm

# Check the front matter and references of the pack
pack-check:
    uv run python tools/pack-check/pack_check.py

# List the work packages that can start now
next-package:
    uv run python tools/next-package/next_package.py

# Print the one-page status summary
status-report:
    uv run python tools/status-report/status_report.py

# Everything the pipeline runs, in the same order
check: fmt-check lint build test-all skipped licences forbidden secrets register size pack-check

# Merge a pull request. Refuses one whose checks are not all green (D-017).
merge number:
    uv run python tools/merge/merge.py {{ number }}

# Run the web application locally
web: build-wasm
    pnpm --dir apps/web run dev

# Run the server locally. In B0.1 it prints the value from the core; the server arrives with B0.4.
server:
    uv run python -m hello
