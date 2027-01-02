#!/bin/bash
# The start of a cloud session (B1.31 R1, R19, R26): what the setup could not keep.
#
#   start.sh             harmless when run again
#
# It brings the tools up to the pins of this branch, installs the dependencies, copies the
# bye-law documents to where the tools read them, puts the checks before a commit in place and
# opens the real database.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.." || exit 1

stop() {
    echo "The setup stopped at $1: $2. Mend that and run the setup again; what is done is kept." >&2
    exit 1
}
log=$(mktemp)
trap 'rm -f "$log"' EXIT
run() { # run <name> <command ...>
    local name=$1
    shift
    "$@" > "$log" 2>&1 || stop "$name" "$(grep -v '^\s*$' "$log" | tail -1)"
}

bash tools/cloud/setup.sh || exit 1
run "the Python packages" as-user uv sync --locked
run "the web packages" as-user pnpm install --frozen-lockfile
run "the bye-law documents" as-user uv run --no-sync python tools/cloud/documents.py
run "the checks before a commit" as-user uv run --no-sync python tools/hooks/install_git_hooks.py --commit
run "the core for the browser" just build-wasm
run "the real database" just data-open
echo "This machine is ready."
