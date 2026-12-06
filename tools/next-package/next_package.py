#!/usr/bin/env python3
"""Lists the work packages that can start now, one id per line.

    next_package.py [folder]

A package can start when its status is `ready` and every package it depends on is `done`.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import work_packages  # noqa: E402


def startable(root: Path) -> list[str]:
    """The ids of the packages that can start now."""
    packages = work_packages(root)
    return [
        ident
        for ident, meta in packages.items()
        if meta.get("status") == "ready"
        and all(
            packages.get(dep, {}).get("status") == "done" for dep in meta.get("depends_on") or []
        )
    ]


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    for ident in startable(root):
        print(ident)
    return 0


if __name__ == "__main__":
    sys.exit(main())
