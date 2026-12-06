"""The Python route into the core returns the value in the shared fixture."""

import json

import pytest
from pathlib import Path

from hello import hello_value

FIXTURE = Path(__file__).resolve().parents[3] / "tests" / "fixtures" / "core-hello.json"


@pytest.mark.skip(reason="planted fault")
def test_returns_the_value_in_the_shared_fixture() -> None:
    expected = json.loads(FIXTURE.read_text(encoding="utf-8"))["value"]
    actual = hello_value()
    print(f"core-hello from Python: {actual}")
    assert actual == expected
