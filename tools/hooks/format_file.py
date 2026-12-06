#!/usr/bin/env python3
"""Claude Code hook, after a file is edited: format that file.

Reads the hook's JSON from standard input. Formats Rust with rustfmt, Python with Ruff and
the web application's files with Prettier. It never stops the session: a file that cannot
be formatted is reported and left as it is.
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / "apps" / "web"
PRETTIER = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css", ".html"}


def formatter(path: Path) -> list[str] | None:
    """The command that formats `path`, or None when we do not format that kind of file."""
    if path.suffix == ".rs":
        return ["rustfmt", "--edition", "2024", str(path)]
    if path.suffix == ".py":
        return ["ruff", "format", "--quiet", str(path)]
    if path.suffix in PRETTIER and path.is_relative_to(WEB) and "wasm" not in path.parts:
        return [
            "pnpm",
            "--dir",
            str(WEB),
            "exec",
            "prettier",
            "--write",
            "--log-level",
            "warn",
            str(path),
        ]
    return None


def main() -> int:
    event = json.load(sys.stdin)
    name = event.get("tool_input", {}).get("file_path")
    if not name:
        return 0
    path = Path(name).resolve()
    command = formatter(path) if path.is_file() and path.is_relative_to(ROOT) else None
    if command is None:
        return 0
    exe = shutil.which(command[0])
    if exe is None:
        print(f"format hook: {command[0]} is not installed", file=sys.stderr)
        return 0
    done = subprocess.run(
        [exe, *command[1:]], cwd=ROOT, capture_output=True, text=True, check=False
    )
    if done.returncode != 0:
        print(f"format hook: could not format {path.name}:\n{done.stderr}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
