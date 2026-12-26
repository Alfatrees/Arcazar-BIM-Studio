"""The routes of an order are asked for an invented one (D-111)."""

import pytest
from invented_order import invent_order


@pytest.fixture(autouse=True)
def _order(tmp_path_factory, monkeypatch):
    invent_order(tmp_path_factory.mktemp("order"), monkeypatch)
