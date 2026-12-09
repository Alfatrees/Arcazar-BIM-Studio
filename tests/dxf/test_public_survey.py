"""The public survey fixture holds the registry's vertices, and its known dimension is what
the independent calculation gives (B0.5 check V6)."""

import importlib.util
import sys
from pathlib import Path
from types import ModuleType

HERE = Path(__file__).parent


def load() -> ModuleType:
    spec = importlib.util.spec_from_file_location(
        "derive_public_survey", HERE / "derive_public_survey.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules["derive_public_survey"] = module
    spec.loader.exec_module(module)
    return module


def test_known_dimension_is_the_independent_edge_length() -> None:
    m = load()
    assert round(m.edge_lengths()[m.KNOWN_EDGE], 4) == m.KNOWN_LENGTH
    assert max(m.edge_lengths()) == m.edge_lengths()[m.KNOWN_EDGE]


def test_fixture_holds_the_registry_vertices_and_credit() -> None:
    m = load()
    lines = (HERE / "public-survey.dxf").read_text(encoding="utf-8").splitlines()
    pairs = list(zip(lines[::2], lines[1::2], strict=False))
    xs = [float(v) for code, v in pairs if code.strip() == "10"]
    ys = [float(v) for code, v in pairs if code.strip() == "20"]
    assert list(zip(xs, ys, strict=True)) == m.VERTICES
    text = "\n".join(lines)
    assert "CC BY 4.0" in text
    assert "https://services.cuzk.gov.cz/dxf/ku/600032.zip" in text
    assert f"{m.KNOWN_LENGTH} m" in text
