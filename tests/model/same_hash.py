"""Check V7: the 500-command script gives the same state hash through the command line, the
WebAssembly build in Node and the Python module.

Usage: same_hash.py <core-cli> <script.json> <wasm-bindgen nodejs package folder>
"""

import json
import subprocess
import sys
from pathlib import Path

import core_py


def main() -> int:
    cli, script, pkg = (
        str(Path(sys.argv[1]).resolve()),
        Path(sys.argv[2]),
        Path(sys.argv[3]).resolve(),
    )
    text = script.read_text(encoding="utf-8")
    native = json.loads(
        subprocess.run(
            [cli, "run-script", str(script)], check=True, capture_output=True, text=True
        ).stdout
    )
    node_code = (
        "const fs = require('node:fs');"
        f"const core = require({json.dumps(str(pkg / 'core_wasm.js'))});"
        "process.stdout.write(core.runScript(fs.readFileSync(process.argv[1], 'utf8')));"
    )
    wasm = json.loads(
        subprocess.run(
            ["node", "-e", node_code, str(script)], check=True, capture_output=True, text=True
        ).stdout
    )
    python = json.loads(core_py.run_script(text))
    hashes = {}
    for name, answer in [("native", native), ("WebAssembly in Node", wasm), ("Python", python)]:
        ok = answer.get("ok")
        if ok is None:
            print(f"{name}: error {answer}")
            return 1
        hashes[name] = ok["state_hash"]
        print(f"{name}: {ok['steps']} steps, state hash {ok['state_hash']}")
    same = len(set(hashes.values())) == 1
    print("same hash: yes" if same else "same hash: NO")
    return 0 if same else 1


if __name__ == "__main__":
    sys.exit(main())
