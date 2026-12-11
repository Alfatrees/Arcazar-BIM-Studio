"""B0.11 module E (R29, V31; D-099): the three register tools B0.7 gives agents. No database:
the definitions, and the routes they reach, are checked against `server.register`'s router.
"""

import re

import pytest
from api.routes.elements import router
from api.routes.register_tools import TOOLS, ToolError, request

PROJECT = "0193c000000070008000000000000a01"


def test_v31_there_are_exactly_the_three_tools_of_the_specification():
    assert [t.name for t in TOOLS] == ["elements.find", "elements.readiness", "elements.set"]
    for t in TOOLS:
        assert t.description
        assert t.parameters["type"] == "object"


def test_v31_no_tool_takes_a_project_or_an_account():
    for t in TOOLS:
        names = set(t.parameters.get("properties", {}))
        assert not names & {"project", "account", "account_id", "project_id"}, t.name
        with pytest.raises(ToolError):
            request(t.name, {"project": "0193c000000070008000000000000a02"}, PROJECT)


def _route_of(method: str, path: str) -> bool:
    bare = path.split("?")[0]
    for r in router.routes:
        pattern = "^" + re.sub(r"\{[^}]+\}", "[^/]+", r.path) + "$"
        if re.match(pattern, bare) and method in r.methods:
            return True
    return False


def test_v31_each_tool_reaches_a_register_route_of_the_bound_project():
    calls = [
        ("elements.find", {"kind": "block", "filter": {"needs_input": True}}),
        ("elements.find", {}),
        ("elements.readiness", {}),
        ("elements.readiness", {"element": "0193c000000070008000000000000e02"}),
        (
            "elements.set",
            {
                "lines": [
                    {
                        "element": "0193c000000070008000000000000e02",
                        "property": "arc.width",
                        "value": 12.0,
                        "changed_at": 3,
                    }
                ]
            },
        ),
    ]
    for name, args in calls:
        method, path, _ = request(name, args, PROJECT)
        assert path.startswith(f"/projects/{PROJECT}/elements"), path
        assert _route_of(method, path), (name, method, path)
    assert request(*calls[0], PROJECT)[1].endswith("?kind=block&needs_input=true")
    # The rebuild and the health check are not tools: an agent never rebuilds.
    assert all("rebuild" not in t.path for t in TOOLS)


def test_v31_bad_arguments_are_refused_before_any_route():
    for name, args in [
        ("elements.set", {"lines": []}),
        ("elements.set", {}),
        ("elements.find", {"kind": 5}),
        ("elements.rebuild", {}),
    ]:
        with pytest.raises(ToolError):
            request(name, args, PROJECT)
