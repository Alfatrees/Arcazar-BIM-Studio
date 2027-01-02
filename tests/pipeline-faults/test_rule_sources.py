"""B1.31 V16, D-226: a share of 0 that can be bought is accepted only where the sheet itself gives
no ratio above the base. The sheets are planted."""

import sys
from pathlib import Path
from typing import Any

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools" / "rule-sources"))

from rule_sources import nothing_to_buy  # noqa: E402

BELOW_12 = {"road_width": [None, 12], "value": 0}
FROM_12 = {"road_width": [12, 24], "value": 0}


def _sheet(base: list[dict[str, Any]], most: list[dict[str, Any]] | None) -> dict[str, Any]:
    values = [{"key": "far.base", "rows": base}]
    if most is not None:
        values.append({"key": "far.max", "rows": most})
    return {"values": values}


def _row(value: Any, low: int | None, high: int | None, area: str | None = None) -> dict[str, Any]:
    return {"road_width": [low, high], "value": value} | ({"area_class": area} if area else {})


def test_nothing_above_the_base_is_a_share_of_0():
    steps = _sheet(
        [_row(2, None, 12), _row(2, 12, 24)],
        [_row(2, None, 12), _row(4, 12, 24)],
    )
    assert nothing_to_buy(steps, BELOW_12)
    assert nothing_to_buy(_sheet([_row(1.2, 18, None)], [_row(1.2, 18, None)]), FROM_12)
    assert nothing_to_buy(_sheet([_row(0.2, 12, None)], None), FROM_12)


@pytest.mark.parametrize("most", [4, 2.01, "no_restriction"])
def test_a_ratio_above_the_base_refuses_the_0(most):
    sheet = _sheet([_row(2, None, 12), _row(2, 12, 24)], [_row(2, None, 12), _row(most, 12, 24)])
    assert not nothing_to_buy(sheet, FROM_12)


def test_one_kind_of_area_with_more_refuses_the_0():
    base = [_row(2, 12, 24, "built_up"), _row(2.5, 12, 24, "non_built_up")]
    same = [_row(2, 12, 24, "built_up"), _row(2.5, 12, 24, "non_built_up")]
    assert nothing_to_buy(_sheet(base, same), FROM_12)
    more = [same[0], _row(5, 12, 24, "non_built_up")]
    assert not nothing_to_buy(_sheet(base, more), FROM_12)


def test_a_sheet_without_a_base_proves_nothing():
    assert not nothing_to_buy({"values": []}, BELOW_12)
