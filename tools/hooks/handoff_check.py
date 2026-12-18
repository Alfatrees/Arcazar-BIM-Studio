#!/usr/bin/env python3
"""Claude Code hook, before a session stops: the hand-off must be up to date.

When a work package is in progress and a file was changed after its log or after the
status file of its phase, Claude is told to update them before stopping. It asks once:
when Claude has already been sent back by this hook, the stop is allowed.
"""

import json
import sys
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import list_files, work_packages  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]


def log_path(ident: str, meta: dict[str, Any]) -> Path:
    """Where a package's log is kept: `docs/records/<phase>/` (D-131 item 8)."""
    return ROOT / "docs" / "records" / str(meta["phase"]) / f"{ident}.log.md"


def stale() -> list[str]:
    """The hand-off files that are older than the newest other file."""
    records = []
    for ident, meta in work_packages(ROOT).items():
        if meta.get("status") == "in-progress":
            records.append(log_path(ident, meta))
            records.append(ROOT / "docs" / "status" / f"{meta['phase']}.md")
    if not records:
        return []
    others = [ROOT / rel for rel in list_files(ROOT) if ROOT / rel not in records]
    newest = max((path.stat().st_mtime for path in others), default=0.0)
    return [
        path.relative_to(ROOT).as_posix()
        for path in records
        if not path.exists() or path.stat().st_mtime < newest
    ]


def main() -> int:
    event = json.load(sys.stdin)
    if event.get("stop_hook_active"):
        return 0
    behind = stale()
    if not behind:
        return 0
    print(
        "Before stopping, bring the hand-off up to date (docs/process/session-protocol.md). "
        "These files are older than the work: " + ", ".join(behind),
        file=sys.stderr,
    )
    return 2


if __name__ == "__main__":
    sys.exit(main())
