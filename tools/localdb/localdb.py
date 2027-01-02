#!/usr/bin/env python3
"""The commands of the local database (`just db-*`). Their code is the package `localdb` in
`services/localdb/`, which the desktop application uses too (B1.22). It is run here as this
file's own, because the two have one name and only one of them can be imported by it."""

from pathlib import Path

_CODE = Path(__file__).resolve().parents[2] / "services/localdb/src/localdb/__init__.py"
exec(compile(_CODE.read_text(encoding="utf-8"), _CODE, "exec"))
