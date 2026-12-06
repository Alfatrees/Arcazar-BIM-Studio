#!/usr/bin/env python3
"""Claude Code hook, before `git commit`: the quick tests and the secrets scan must pass.

Runs `just test` and scans the staged changes for secrets. If either fails, the commit is
refused and the end of the failing output is shown to Claude. Exit code 2 refuses.
"""

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STEPS = [
    ("the quick tests", ["just", "test"]),
    (
        "the secrets scan",
        [
            "gitleaks",
            "git",
            "--pre-commit",
            "--staged",
            "--no-banner",
            "--config",
            ".gitleaks.toml",
            ".",
        ],
    ),
]


def main() -> int:
    for name, command in STEPS:
        exe = shutil.which(command[0])
        if exe is None:
            print(
                f"Commit refused: {command[0]} is not installed. Run `just setup`.", file=sys.stderr
            )
            return 2
        done = subprocess.run(
            [exe, *command[1:]],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
        if done.returncode != 0:
            tail = "\n".join((done.stdout + done.stderr).splitlines()[-40:])
            print(f"Commit refused: {name} failed.\n{tail}", file=sys.stderr)
            return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
