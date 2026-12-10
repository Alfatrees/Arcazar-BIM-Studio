"""`tests/core/misclosure.json` is exactly what `derive_misclosure.py` derives today, and
the derived values are those printed in table 8.2 of the B0.5 specification."""

import importlib.util
import json
import sys
from pathlib import Path
from types import ModuleType

HERE = Path(__file__).parent


def load() -> ModuleType:
    spec = importlib.util.spec_from_file_location(
        "derive_misclosure", HERE / "derive_misclosure.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules["derive_misclosure"] = module
    spec.loader.exec_module(module)
    return module


def test_misclosure_json_is_what_the_script_derives() -> None:
    m = load()
    assert m.OUT.read_text(encoding="utf-8") == m.render(m.derive())


def test_misclosure_values_match_table_8_2() -> None:
    data = json.loads(load().OUT.read_text(encoding="utf-8"))
    assert abs(data["misclosure"] - 0.100) < 1e-9
    # Compass rule by hand: T = 139.9 m; the point after 30 m moves down 0.1 × 30 / 139.9.
    assert abs(data["compass"][1][1] - (-0.1 * 30 / 139.9)) < 1e-12
    assert abs(data["compass"][3][1] - (40 - 0.1 * 100 / 139.9)) < 1e-12
    assert data["compass"][0] == [0.0, 0.0]
    assert len(data["straight_edge"]) == 5
