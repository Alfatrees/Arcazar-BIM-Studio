"""The hand-off hook looks for a package's log where the logs are kept since D-131 item 8:
`docs/records/<phase>/<id>.log.md`, not beside the specification."""

import importlib.util
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
_spec = importlib.util.spec_from_file_location(
    "handoff_check", ROOT / "tools" / "hooks" / "handoff_check.py"
)
assert _spec is not None and _spec.loader is not None
hook: Any = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(hook)


def test_the_log_of_a_package_is_looked_for_in_the_records_folder() -> None:
    meta = {"phase": "B0", "_path": ROOT / "docs" / "specs" / "B0" / "B0.14-model-core-once.md"}
    assert hook.log_path("B0.14", meta) == ROOT / "docs" / "records" / "B0" / "B0.14.log.md"
