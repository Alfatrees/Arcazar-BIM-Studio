#!/usr/bin/env python3
"""Claude Code hook, after a file is edited: format that file.

Reads the hook's JSON from standard input. Formats Rust with rustfmt, Python with Ruff and
the web application's files with Prettier. It never stops the session: a file that cannot
be formatted is reported and left as it is.

    format_file.py --staged     before a commit in a cloud session (B1.31 R19): reads the names of
                                the staged files, separated by NUL, and formats them. Exit code 1
                                when that changed one: it must be staged again.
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


def format_one(path: Path) -> None:
    """Formats the file, if it is one of ours and of a kind we format."""
    command = formatter(path) if path.is_file() and path.is_relative_to(ROOT) else None
    if command is None:
        return
    exe = shutil.which(command[0])
    if exe is None:
        print(f"format hook: {command[0]} is not installed", file=sys.stderr)
        return
    done = subprocess.run(
        [exe, *command[1:]], cwd=ROOT, capture_output=True, text=True, check=False
    )
    if done.returncode != 0:
        print(f"format hook: could not format {path.name}:\n{done.stderr}", file=sys.stderr)


def staged(names: list[str]) -> int:
    changed = []
    for path in [(ROOT / name).resolve() for name in names if name]:
        before = path.read_bytes() if path.is_file() else b""
        format_one(path)
        if path.is_file() and path.read_bytes() != before:
            changed.append(path.relative_to(ROOT).as_posix())
    if changed:
        print(f"Formatted: {', '.join(changed)}. Stage them and commit again.", file=sys.stderr)
    return 1 if changed else 0


def main() -> int:
    if sys.argv[1:] == ["--staged"]:
        return staged(sys.stdin.read().split("\0"))
    event = json.load(sys.stdin)
    name = event.get("tool_input", {}).get("file_path")
    if name:
        format_one(Path(name).resolve())
    return 0


if __name__ == "__main__":
    sys.exit(main())
