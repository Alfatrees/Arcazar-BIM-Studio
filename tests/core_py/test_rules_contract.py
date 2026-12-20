"""B0.6 module D (V13, Python third): the Python module answers the shared rule requests of
`tests/fixtures/rules-contract.json` as the file says.

The native build runs the same file in `crates/core-api/tests/rules.rs` and the WebAssembly
build in `apps/web/src/rules-contract.test.ts`; all three compare with the answers written by
hand in the file.
"""

import json
from pathlib import Path
from typing import Any

import core_py

ROOT = Path(__file__).resolve().parents[2]
TOLERANCE = 1e-9


def _text(path: str) -> str:
    return (ROOT / path).read_text(encoding="utf-8")


def _fill(v: Any, sites: dict[str, Any]) -> Any:
    """Replaces `{"$sheet": id}`, `{"$sheet_text": id}`, `{"$pack": id}`, `{"$site": name}`."""
    if isinstance(v, list):
        return [_fill(x, sites) for x in v]
    if not isinstance(v, dict):
        return v
    if len(v) == 1:
        ((k, x),) = v.items()
        if k == "$sheet":
            return json.loads(_text(f"tests/rules/sheets/{x}.json"))
        if k == "$sheet_text":
            return _text(f"tests/rules/sheets/{x}.json")
        if k == "$pack":
            return json.loads(_text(f"tests/rules/packs/{x}.json"))
        if k == "$site":
            return sites[x]
        if k == "$pack_with":
            pack = json.loads(_text(f"tests/rules/packs/{x['pack']}.json"))
            *path, last = x["pointer"].split("/")[1:]
            at = pack
            for step in path:
                at = at[int(step)] if isinstance(at, list) else at[step]
            at[int(last) if isinstance(at, list) else last] = x["value"]
            return pack
    return {k: _fill(x, sites) for k, x in v.items()}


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
        return (
            isinstance(actual, float | int)
            and not isinstance(actual, bool)
            and abs(expected - actual) <= TOLERANCE
        )
    return expected == actual


def _judge(case: dict[str, Any], answer: dict[str, Any] | None) -> None:
    assert answer is not None, case["about"]
    print(f"{case['check']}: {json.dumps(answer)[:200]}")
    if "error" in case:
        assert "error" in answer, (case["about"], answer)
        assert answer["error"].get("module") == case["error"], answer
        return
    assert "ok" in answer, (case["about"], answer)
    if "expect_all" in case:
        assert answer["ok"], case["about"]
        for item in answer["ok"]:
            assert _matches(case["expect_all"], item), (case["about"], item)
    else:
        assert _matches(case["expect"], answer["ok"]), (case["about"], answer["ok"])


def test_rules_contract_in_python() -> None:
    f = json.loads(_text("tests/fixtures/rules-contract.json"))
    sites = f["sites"]
    for case in f["sheet_cases"]:
        request = _fill(case["request"], sites)
        _judge(case, json.loads(core_py.rules(json.dumps(request))))
    project = core_py.Project.open(json.dumps(f["open"]))
    time = 0

    def apply(command: dict[str, Any]) -> dict[str, Any]:
        nonlocal time
        time += 1
        answer: dict[str, Any] = json.loads(
            project.apply(
                json.dumps({"command": _fill(command, sites), "author": f["author"], "time": time})
            )
        )
        return answer

    for command in f["setup"]:
        assert "ok" in apply(command), command
    for case in f["project_cases"]:
        answer = apply(case["apply"]) if "apply" in case else None
        if "query" in case and (answer is None or "ok" in answer):
            answer = json.loads(project.query(json.dumps(_fill(case["query"], sites))))
        _judge(case, answer)
