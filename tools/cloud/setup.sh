#!/bin/bash
# The setup of a cloud machine (B1.31 D1): an ordinary user, PostgreSQL 18 and the pinned tools.
#
#   setup.sh             installs what is missing; run again, it changes nothing that is right
#
# It runs as the administrator, before a session starts, and only downloads: the build and the
# database belong to the start of a session (start.sh). Everything stands in /opt/arcazar, where
# the ordinary user `arcazar` can read it. It holds no key and starts nothing that costs money.
set -uo pipefail

REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
BASE=/opt/arcazar
OWNER=${ARCAZAR_USER:-arcazar}
JUST=1.59.0
UV=0.13.13
GITLEAKS=8.30.1
WASM_BINDGEN=0.2.130
CARGO_DENY=0.22.3
POSTGRES=18
NODE=$(tr -d '[:space:]' < "$REPO/.node-version")
PYTHON=$(tr -d '[:space:]' < "$REPO/.python-version")
PNPM=$(sed -nE 's/.*"packageManager": "pnpm@([0-9.]+).*/\1/p' "$REPO/package.json")
GITHUB=https://github.com
LOGS=$(mktemp -d)

[ "$(id -u)" = 0 ] || exec sudo -E ARCAZAR_USER="${ARCAZAR_USER:-$(id -un)}" bash "$0" "$@"

fetch() { curl -sSfL --retry 4 --retry-all-errors "$1"; }

# Each step checks first whether its work is done already.
step_user() {
    id "$OWNER" > /dev/null 2>&1 || useradd -m -s /bin/bash "$OWNER"
    mkdir -p "$BASE/bin" "$BASE/cargo" "$BASE/rustup" "$BASE/python" "$BASE/uv-cache"
}
step_just() {
    [ "$("$BASE/bin/just" --version 2> /dev/null)" = "just $JUST" ] && return
    fetch "$GITHUB/casey/just/releases/download/$JUST/just-$JUST-x86_64-unknown-linux-musl.tar.gz" |
        tar xz -C "$BASE/bin" just
}
step_uv() {
    "$BASE/bin/uv" --version 2> /dev/null | grep -q "^uv $UV " ||
        fetch "$GITHUB/astral-sh/uv/releases/download/$UV/uv-x86_64-unknown-linux-gnu.tar.gz" |
        tar xz -C "$BASE/bin" --strip-components=1 || return
    UV_PYTHON_INSTALL_DIR="$BASE/python" "$BASE/bin/uv" python install --no-bin "$PYTHON"
}
step_gitleaks() {
    [ "$("$BASE/bin/gitleaks" version 2> /dev/null)" = "$GITLEAKS" ] && return
    local file="gitleaks_${GITLEAKS}_linux_x64.tar.gz" at="$GITHUB/gitleaks/gitleaks/releases/download/v$GITLEAKS"
    fetch "$at/$file" > "$LOGS/$file" &&
        (cd "$LOGS" && fetch "$at/gitleaks_${GITLEAKS}_checksums.txt" | grep " $file\$" | sha256sum -c -) &&
        tar xz -C "$BASE/bin" -f "$LOGS/$file" gitleaks
}
step_cargo_tools() {
    local at
    if [ "$("$BASE/bin/wasm-bindgen" --version 2> /dev/null)" != "wasm-bindgen $WASM_BINDGEN" ]; then
        at=wasm-bindgen-$WASM_BINDGEN-x86_64-unknown-linux-musl
        fetch "$GITHUB/wasm-bindgen/wasm-bindgen/releases/download/$WASM_BINDGEN/$at.tar.gz" |
            tar xz -C "$BASE/bin" --strip-components=1 "$at/wasm-bindgen" || return
    fi
    if [ "$("$BASE/bin/cargo-deny" --version 2> /dev/null)" != "cargo-deny $CARGO_DENY" ]; then
        at=cargo-deny-$CARGO_DENY-x86_64-unknown-linux-musl
        fetch "$GITHUB/EmbarkStudios/cargo-deny/releases/download/$CARGO_DENY/$at.tar.gz" |
            tar xz -C "$BASE/bin" --strip-components=1 "$at/cargo-deny"
    fi
}
step_rust() {
    export CARGO_HOME="$BASE/cargo" RUSTUP_HOME="$BASE/rustup"
    [ -x "$CARGO_HOME/bin/rustup" ] ||
        fetch https://static.rust-lang.org/rustup/dist/x86_64-unknown-linux-gnu/rustup-init > "$LOGS/rustup-init" &&
        { [ ! -f "$LOGS/rustup-init" ] || { chmod +x "$LOGS/rustup-init" &&
            "$LOGS/rustup-init" -y --no-modify-path --profile minimal --default-toolchain none; }; } || return
    (cd "$REPO" && "$CARGO_HOME/bin/rustup" toolchain install && "$CARGO_HOME/bin/cargo" fetch --locked)
}
step_node() {
    if [ "$("$BASE/node/bin/node" --version 2> /dev/null)" != "v$NODE" ]; then
        rm -rf "$BASE/node" && mkdir "$BASE/node" &&
            fetch "https://nodejs.org/dist/v$NODE/node-v$NODE-linux-x64.tar.xz" |
            tar xJ -C "$BASE/node" --strip-components=1 || return
    fi
    export PATH="$BASE/node/bin:$PATH"
    [ "$("$BASE/node/bin/pnpm" --version 2> /dev/null)" = "$PNPM" ] ||
        npm install --global --prefix "$BASE/node" "pnpm@$PNPM"
}
step_postgresql() {
    [ -x "/usr/lib/postgresql/$POSTGRES/bin/postgres" ] && return
    export DEBIAN_FRONTEND=noninteractive
    local key=/usr/share/keyrings/postgresql.asc
    fetch https://www.postgresql.org/media/keys/ACCC4CF8.asc > "$key" &&
        echo "deb [signed-by=$key] https://apt.postgresql.org/pub/repos/apt $(. /etc/os-release && echo "$VERSION_CODENAME")-pgdg main" \
            > /etc/apt/sources.list.d/pgdg.list &&
        apt-get update -q &&
        # Only the programs are used. Debian's own cluster is not made: ours has its own folder.
        apt-get install -y -q postgresql-common &&
        sed -i 's/^#\?create_main_cluster.*/create_main_cluster = false/' /etc/postgresql-common/createcluster.conf &&
        apt-get install -y -q "postgresql-$POSTGRES"
}
step_commands() {
    # `just` and `as-user` for every shell of the session; both hand over to the ordinary user.
    install -m 755 "$REPO/tools/cloud/as-user" /usr/local/bin/as-user &&
        printf '#!/bin/sh\nexec as-user just "$@"\n' > /usr/local/bin/just && chmod 755 /usr/local/bin/just
}

stop() {
    echo "The setup stopped at $1: $2. Mend that and run the setup again; what is done is kept." >&2
    exit 1
}
run() { # run <name> <step>
    "step_$2" > "$LOGS/$2.log" 2>&1 ||
        stop "$1" "$(grep -v '^\s*$' "$LOGS/$2.log" | tail -1)"
}

trap 'rm -rf "$LOGS"' EXIT
began=$SECONDS
run "the ordinary user" user
names=("the command just" "uv and Python" "the secrets scanner" "the cargo tools" "Rust" "Node and pnpm" "PostgreSQL $POSTGRES")
steps=(just uv gitleaks cargo_tools rust node postgresql)
jobs=()
for i in "${!steps[@]}"; do
    (run "${names[$i]}" "${steps[$i]}") 2> "$LOGS/${steps[$i]}.said" &
    jobs+=($!)
done
failed=""
for i in "${!steps[@]}"; do
    wait "${jobs[$i]}" || failed+="$(cat "$LOGS/${steps[$i]}.said")"$'\n'
done
[ -z "$failed" ] || { printf '%s' "$failed" >&2; exit 1; }
run "the commands" commands
chown -R "$OWNER" "$BASE"
echo "$OWNER" > "$BASE/user"
echo "The setup is complete: PostgreSQL $("/usr/lib/postgresql/$POSTGRES/bin/postgres" --version | grep -oE '[0-9]+\.[0-9]+' | head -1), $((SECONDS - began)) s."
