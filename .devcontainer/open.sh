#!/bin/bash
# At every start of the codespace: the application on the permanent database, as `just run` does.
# It answers on port 4173 of the machine itself; GitHub hands the port to its owner alone.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data
# The one address, beside the machine's own, that the application answers to (B1.22 R11).
export ARCAZAR_FORWARDED_ADDRESS="https://${CODESPACE_NAME}-4173.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
nohup as-user uv run --no-sync python tests/web/server/harness.py --port 4173 \
    --web apps/web/dist-dev --local > data/application.log 2>&1 &
