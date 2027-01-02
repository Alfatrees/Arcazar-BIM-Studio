#!/bin/bash
# Once, when the codespace is made: what the image lacks, the tools, the real database and the
# application built.
set -euo pipefail
cd "$(dirname "$0")/.."
sudo apt-get update -q
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -q build-essential curl xz-utils
bash tools/cloud/start.sh
VITE_SIGN_IN=development as-user pnpm --dir apps/web run build-dev
