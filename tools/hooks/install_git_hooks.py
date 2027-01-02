#!/usr/bin/env python3
"""Puts the pre-push hook into the clone's own hooks folder.

    install_git_hooks.py [folder] [--commit]

`--commit`, which the start of a cloud session gives, installs the check before a commit as well
(B1.31 R19).

The hook refuses a direct push to main (decision D-017). It is copied into the clone, so
it stays in force whichever commit is checked out, also one that does not hold `.githooks/`.
`just setup` runs this.
"""

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PRE_PUSH = ROOT / ".githooks" / "pre-push"
PRE_COMMIT = ROOT / "tools" / "cloud" / "pre-commit"


def main() -> int:
    folders = [a for a in sys.argv[1:] if a != "--commit"]
    repo = Path(folders[0] if folders else ".").resolve()
    git = shutil.which("git") or "git"
    subprocess.run([git, "-C", str(repo), "config", "--unset", "core.hooksPath"], check=False)
    hooks = subprocess.run(
        [git, "-C", str(repo), "rev-parse", "--git-path", "hooks"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    for source in (PRE_PUSH, PRE_COMMIT) if "--commit" in sys.argv else (PRE_PUSH,):
        target = (repo / hooks).resolve() / source.name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(source.read_bytes().replace(b"\r\n", b"\n"))
        target.chmod(0o755)
        print(f"{source.name} hook installed in {target}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
