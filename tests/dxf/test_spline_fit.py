"""`spline-fit.dxf` holds exactly the fit vertices and frame points of
`derive_spline_fit.py`, with their flags, and the expected area is the shoelace area of the fit
vertices (B0.5 review, finding 8)."""

import importlib.util
import sys
from pathlib import Path
from types import ModuleType

HERE = Path(__file__).parent


def load() -> ModuleType:
    spec = importlib.util.spec_from_file_location(
        "derive_spline_fit", HERE / "derive_spline_fit.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules["derive_spline_fit"] = module
    spec.loader.exec_module(module)
    return module


def vertices() -> list[tuple[float, float, int]]:
    """The VERTEX entities of the fixture: x, y and flag."""
    lines = (HERE / "spline-fit.dxf").read_text(encoding="utf-8").splitlines()
    pairs = list(zip(lines[::2], lines[1::2], strict=True))
    found: list[tuple[float, float, int]] = []
    current: dict[str, str] | None = None
    for code, value in pairs:
        code = code.strip()
        if code == "0":
            if current is not None:
                found.append((float(current["10"]), float(current["20"]), int(current["70"])))
            current = {} if value == "VERTEX" else None
        elif current is not None:
            current[code] = value
    return found


def test_area_of_the_fit_vertices_is_196() -> None:
    assert load().shoelace(load().FIT) == 196.0


def test_fixture_holds_the_fit_vertices_and_frame_points() -> None:
    m = load()
    found = vertices()
    assert [(x, y) for x, y, f in found if f == 8] == m.FIT
    assert sorted((x, y) for x, y, f in found if f == 16) == sorted(m.FRAME)
    assert len(found) == len(m.FIT) + len(m.FRAME)
