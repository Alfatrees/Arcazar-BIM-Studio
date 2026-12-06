#!/usr/bin/env python3
"""Puts the pre-push hook into the clone's own hooks folder.

    install_git_hooks.py [folder]

The hook refuses a direct push to main (decision D-017). It is copied into the clone, so
it stays in force whichever commit is checked out, also one that does not hold `.githooks/`.
`just setup` runs this.
"""

import shutil
import subprocess
import sys
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[2] / ".githooks" / "pre-push"


def main() -> int:
    repo = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    git = shutil.which("git") or "git"
    subprocess.run([git, "-C", str(repo), "config", "--unset", "core.hooksPath"], check=False)
    hooks = subprocess.run(
        [git, "-C", str(repo), "rev-parse", "--git-path", "hooks"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.strip()
    target = (repo / hooks).resolve() / "pre-push"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(SOURCE.read_bytes().replace(b"\r\n", b"\n"))
    target.chmod(0o755)
    print(f"pre-push hook installed in {target}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
