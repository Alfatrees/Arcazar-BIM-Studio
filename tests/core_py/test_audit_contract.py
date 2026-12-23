"""B0.9 V19 (R18): the Python module answers the shared audit requests of
`tests/fixtures/audit-contract.json` exactly as the native core does
(`crates/core-api/tests/audit.rs`)."""

import json
from pathlib import Path

import core_py

FILE = Path(__file__).resolve().parents[1] / "fixtures" / "audit-contract.json"


def test_v19_the_audit_answers_the_shared_requests() -> None:
    cases = json.loads(FILE.read_text(encoding="utf-8"))["cases"]
    assert len(cases) >= 5
    for case in cases:
        request = case["request"]
        text = request if isinstance(request, str) else json.dumps(request)
        assert json.loads(core_py.audit(text)) == case["answer"], case["name"]
