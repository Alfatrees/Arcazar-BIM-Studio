"""D4: the fixture file is what the derivation script derives, and matches the specification.

The printed values of section 8 of the specification are compared to the script's full
precision, to the number of decimals printed there.
"""

import importlib.util
import json
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("derive_expected", HERE / "derive_expected.py")
assert spec and spec.loader
derive_expected = importlib.util.module_from_spec(spec)
spec.loader.exec_module(derive_expected)

DATA = derive_expected.derive()


def by_id(table: str) -> dict:
    return {row["id"]: row for row in DATA[table]}


def test_fixture_file_is_the_derivation():
    assert json.loads((HERE / "fixtures.json").read_text(encoding="utf-8")) == json.loads(
        derive_expected.render()
    )


# Values exactly as printed in section 8 of the specification, with their decimals.
PRINTED_MEASURES = {
    "F5": (891, 115.2125, 4),
    "F6": (78.539816, 31.415927, 6),
    "F7": (239.269908, 65.707963, 6),
}


@pytest.mark.parametrize("ident", sorted(PRINTED_MEASURES))
def test_measures_match_the_specification(ident):
    area, perimeter, decimals = PRINTED_MEASURES[ident]
    row = by_id("measures")[ident]
    assert round(row["area"], decimals) == area
    assert round(row["perimeter"], decimals) == perimeter


def test_f5_sides_and_angles_match_the_specification():
    assert [round(s, 4) for s in DATA["f5_sides"]] == [30, 18.9737, 25.2389, 17, 24]
    angles = DATA["f5_angles_from_vertex_1"]
    assert [round(a, 4) for a in angles] == [108.4349, 105.2551, 118.2374, 118.0725, 90]
    assert sum(angles) == pytest.approx(540, abs=1e-9)


PRINTED_OFFSETS = {
    "O3": 143.141593,
    "O6": 48.858407,
    "O7": 578.505816,
    "O8": 50.265482,
    "O9": 113.097336,
    "O10": 177.132741,
}


@pytest.mark.parametrize("ident", sorted(PRINTED_OFFSETS))
def test_offset_areas_match_the_specification(ident):
    assert round(by_id("offsets")[ident]["area"], 6) == PRINTED_OFFSETS[ident]


def test_per_edge_values_match_the_specification():
    rows = by_id("per_edge")
    assert round(rows["E3"]["area"], 6) == 502.492649
    assert round(rows["E4"]["area"], 6) == 423.479482
    printed = {
        "E3": [(3, 6), (28.8377, 6), (32.4293, 16.7749), (14.8287, 28.5086), (3, 22.2)],
        "E4": [(3, 9), (29.8377, 9), (32.4293, 16.7749), (14.8287, 28.5086), (3, 22.2)],
    }
    for ident, points in printed.items():
        got = [(round(x, 4), round(y, 4)) for x, y in rows[ident]["vertices"]]
        assert got == points


def test_b7_and_centroids_match_the_specification():
    assert round(by_id("booleans")["B7"]["area"], 6) == 19.634954
    centroids = by_id("centroids")
    assert [round(v, 6) for v in centroids["C4"]["point"]] == [16.090909, 13.838384]
    assert round(centroids["C5"]["point"][0], 6) == 11.989521
