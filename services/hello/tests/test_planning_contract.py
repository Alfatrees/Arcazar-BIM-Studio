"""B0.12 check V16: the Python binding answers the shared planning requests as the file says.

The WebAssembly binding runs the same file in `apps/web/src/planning-contract.test.ts`; both
compare with the expected answers and codes written by hand in the file.
"""

import json
from pathlib import Path
from typing import Any

import core_py

FIXTURE = Path(__file__).resolve().parents[3] / "tests" / "fixtures" / "planning-contract.json"
TOLERANCE = 1e-9


def _matches(expected: object, actual: object) -> bool:
    """Every key the file names has the same value; numbers within the tolerance."""
    if isinstance(expected, dict):
        return isinstance(actual, dict) and all(
            k in actual and _matches(v, actual[k]) for k, v in expected.items()
        )
    if isinstance(expected, list):
        return (
            isinstance(actual, list)
            and len(expected) == len(actual)
            and all(_matches(e, a) for e, a in zip(expected, actual, strict=True))
        )
    if isinstance(expected, float | int) and not isinstance(expected, bool):
        return isinstance(actual, float | int) and abs(expected - actual) <= TOLERANCE
    return expected == actual


def test_planning_contract_in_python() -> None:
    f = json.loads(FIXTURE.read_text(encoding="utf-8"))
    project = core_py.Project.open(json.dumps(f["open"]))
    time = 1_765_000_000_000

    def apply(command: dict[str, Any]) -> dict[str, Any]:
        nonlocal time
        time += 1
        answer: dict[str, Any] = json.loads(
            project.apply(json.dumps({"command": command, "author": f["author"], "time": time}))
        )
        return answer

    for command in f["setup"]:
        assert "ok" in apply(command), command
    for case in f["cases"]:
        answer: dict[str, Any] | None = apply(case["apply"]) if "apply" in case else None
        if "query" in case and (answer is None or "ok" in answer):
            answer = json.loads(project.query(json.dumps(case["query"])))
        assert answer is not None, case["about"]
        print(f"{case['check']}: {json.dumps(answer)[:200]}")
        if "error" in case:
            assert "error" in answer, case["about"]
            assert answer["error"].get("module") == case["error"], answer
        else:
            assert "ok" in answer, (case["about"], answer)
            expected = case.get("expect", case.get("expect_list"))
            assert _matches(expected, answer["ok"]), (case["about"], answer["ok"])
