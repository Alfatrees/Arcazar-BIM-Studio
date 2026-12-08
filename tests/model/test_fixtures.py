"""The derived fixtures of B0.3 are exactly what their scripts derive today, and the
specification's printed values come out of the formulas."""

import importlib.util
import json
import math
import sys
from pathlib import Path
from types import ModuleType

HERE = Path(__file__).parent


def load(name: str) -> ModuleType:
    spec = importlib.util.spec_from_file_location(name, HERE / f"{name}.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def test_script_500_is_what_make_script_derives() -> None:
    m = load("make_script")
    assert (HERE / "script-500.json").read_text(encoding="utf-8") == m.render(m.build())


def test_script_500_has_500_steps_and_60_undo_or_redo() -> None:
    steps = json.loads((HERE / "script-500.json").read_text(encoding="utf-8"))["steps"]
    assert len(steps) == 500
    assert sum(1 for s in steps if s["op"] != "apply") == 60
    names = {s["command"]["name"] for s in steps if s["op"] == "apply"}
    every = {
        "project.set_info",
        "site.set_location",
        "site.set_plot",
        "site.set_edge",
        "zone.add",
        "block.add",
        "level.add",
        "space.add",
        "sketch.add",
        "object.set_parameter",
        "object.transform",
        "object.set_outline",
        "object.reparent",
        "object.delete",
        "sketch.promote",
    }
    assert names == every


def test_measures_is_what_derive_measures_derives() -> None:
    m = load("derive_measures")
    assert (HERE / "measures.json").read_text(encoding="utf-8") == m.render()


def test_measures_match_the_specification_table() -> None:
    cases = {
        c["id"]: c
        for c in json.loads((HERE / "measures.json").read_text(encoding="utf-8"))["cases"]
    }
    assert round(cases["M1"]["site"]["ground_coverage"], 6) == 0.166667
    assert round(cases["M1"]["site"]["far_achieved"], 6) == 0.666667
    assert cases["M2"]["site"]["built_up_area"] == 1000.0
    assert round(cases["M2"]["site"]["far_achieved"], 6) == 0.833333
    assert cases["M3"]["site"]["ground_coverage"] == 0.25
    radius = next(iter(cases["M5"]["objects"].values()))["radius"]
    assert round(radius, 6) == 3.989423
    assert math.isclose(radius, math.sqrt(50 / math.pi))
