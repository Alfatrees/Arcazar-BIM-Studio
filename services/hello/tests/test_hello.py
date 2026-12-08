"""The Python route into the core gives the hash of the shared fixture, and the fixture's hash
is the SHA-256 of its hand-written canonical text."""

import hashlib
import json
from pathlib import Path

from hello import empty_state_hash

FIXTURE = Path(__file__).resolve().parents[3] / "tests" / "fixtures" / "core-api.json"


def test_fixture_hash_is_sha256_of_its_canonical_text() -> None:
    f = json.loads(FIXTURE.read_text(encoding="utf-8"))
    assert hashlib.sha256(f["empty_canonical"].encode()).hexdigest() == f["empty_hash"]


def test_empty_project_hash_matches_the_shared_fixture() -> None:
    expected = json.loads(FIXTURE.read_text(encoding="utf-8"))["empty_hash"]
    actual = empty_state_hash()
    print(f"empty project state hash from Python: {actual}")
    assert actual == expected
