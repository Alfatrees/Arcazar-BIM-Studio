"""D-150 P2: the decision index has one line per record, with its date and what supersedes it."""

import importlib.util
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
_spec = importlib.util.spec_from_file_location(
    "decision_index", ROOT / "tools" / "decision-index" / "decision_index.py"
)
assert _spec is not None and _spec.loader is not None
index: Any = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(index)

LOG = """# Decision log

## D-001: Old style, with a table

| | |
| --- | --- |
| Date | 2026-12-06 |

## D-002: New style | with a bar

**Date.** 2026-12-20. **Package.** B0.6.

Supersedes D-001.

## D-003: Plain date line

Date: 2026-12-11. Package: B0.11.
"""


def test_each_record_gives_one_line_with_its_date_and_what_supersedes_it() -> None:
    assert index.entries(LOG) == [
        ("D-001", "2026-12-06", "Old style, with a table"),
        ("D-002", "2026-12-20", "New style | with a bar"),
        ("D-003", "2026-12-11", "Plain date line"),
    ]
    assert index.superseded(LOG) == {"D-001": "D-002"}
    text = index.render(LOG, "2026-12-20")
    assert "| D-001 | 2026-12-06 | Old style, with a table | D-002 |" in text
    assert "| D-002 | 2026-12-20 | New style / with a bar |  |" in text


def test_the_committed_index_is_up_to_date() -> None:
    log = (ROOT / "docs" / "decisions" / "decision-log.md").read_text(encoding="utf-8")
    dates = [d for _, d, _ in index.entries(log) if d]
    wanted = index.render(log, max(dates))
    have = (ROOT / "docs" / "decisions" / "index.md").read_text(encoding="utf-8")
    assert have.replace("\r\n", "\n") == wanted, "run `just decision-index` and commit"
