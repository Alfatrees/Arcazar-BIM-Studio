#!/usr/bin/env python3
"""Lists the work packages that can start now, one id per line.

    next_package.py [folder]

A package can start when its status is `ready` and every package it depends on is `done`, or
`in-review` whose `pending` lists only the try-out (D-114 item 1, D-121, D-122 item 1) and checks
that wait for the go-live server, each written `go-live check V<n>` (D-145), for the owner's
model key, `key check V<n>` (D-148), or for what only the owner can check, `owner check V<n>`
(D-153). An `in-review` package
whose `pending` lists anything else, or that has no `pending`, holds back the packages that depend
on it.
"""

import re
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import work_packages  # noqa: E402

# Checks that wait for something outside the work and hold back nothing (D-145, D-148, D-153).
WAITING_CHECK = re.compile(r"(go-live|key|owner) check V\d+")


def settled(meta: dict[str, Any]) -> bool:
    """Whether a package no longer holds back the packages that depend on it."""
    status = meta.get("status")
    pending = meta.get("pending")
    return status == "done" or (
        status == "in-review"
        and isinstance(pending, list)
        and bool(pending)
        and all(item == "try-out" or WAITING_CHECK.fullmatch(str(item)) for item in pending)
    )


def startable(root: Path) -> list[str]:
    """The ids of the packages that can start now."""
    packages = work_packages(root)
    return [
        ident
        for ident, meta in packages.items()
        if meta.get("status") == "ready"
        and all(settled(packages.get(dep, {})) for dep in meta.get("depends_on") or [])
    ]


def main() -> int:
    root = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    for ident in startable(root):
        print(ident)
    return 0


if __name__ == "__main__":
    sys.exit(main())
