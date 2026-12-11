"""B0.11 module E (close; D-099): the integration checks over the server's register routes.

- V5: every case of R3 refused through the route, with history and register unchanged.
- V6: an agent's value is proposed until a person confirms it; an agent's confirm is refused.
  Until B0.7 gives agents their own tokens, the only agent path is the test harness's stand-in
  (`POST /dev/agent-command`), which stores the command through the server's own `append`.
- V8: a project defines, sets and retires "Fire zone"; another project never sees it.
- V31: the three agent tools reach only `server.register`'s routes, and `elements.set` is one
  published `object.set_properties` command.
"""

import sys
import uuid
from pathlib import Path
from typing import Any

import pytest
from server_kit import Caller, create_project

pytestmark = pytest.mark.database

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "web" / "server"))

# The helpers of `test_register.py`, repeated: test files do not import each other.


def ident() -> str:
    return uuid.uuid4().hex


def zone(z: str) -> dict[str, Any]:
    return {
        "name": "zone.add",
        "version": 1,
        "args": {"id": z, "parent": "site", "name": "Z", "use": "residential"},
    }


def block(b: str, parent: str) -> dict[str, Any]:
    return {
        "name": "block.add",
        "version": 1,
        "args": {
            "id": b,
            "parent": parent,
            "name": "Block A",
            "footprint": {
                "box": {"centre": [10.0, 10.0], "width": 10.0, "depth": 12.5, "rotation": 0.0}
            },
            "floors": 2,
            "floor_height": 3.0,
            "base_level": 0.0,
        },
    }


def apply(caller: Caller, project: str, command: dict[str, Any]) -> Any:
    return caller.ok("POST", f"/projects/{project}/commands", json={"command": command})


def rows(caller: Caller, project: str) -> Any:
    return caller.ok("GET", f"/projects/{project}/elements")


def row_of(caller: Caller, project: str, element: str) -> Any:
    return next(r for r in rows(caller, project)["rows"] if r["element"] == element)


def health(caller: Caller, project: str) -> Any:
    return caller.ok("GET", f"/projects/{project}/elements/health?check=true")


def history(caller: Caller, project: str) -> list[Any]:
    return caller.ok("GET", f"/projects/{project}/history?after=0")["entries"]


def patch(caller: Caller, project: str, lines: list[dict[str, Any]]) -> Any:
    return caller("PATCH", f"/projects/{project}/elements", json={"lines": lines})


@pytest.fixture
def site(person):
    a = person("close-a")
    p = create_project(a, "Close")
    z, b = ident(), ident()
    apply(a, p, zone(z))
    apply(a, p, block(b, z))
    return a, p, z, b


# V5 -------------------------------------------------------------------------------------


def test_v5_each_refusal_of_r3_leaves_history_and_register_unchanged(site):
    a, p, z, b = site
    before_history = history(a, p)
    before_rows = rows(a, p)["rows"]
    seen = row_of(a, p, b)["changed_at"]
    cases = [
        # (element, property, value, code): one per case of R3.
        (b, "arc.no_such_thing", 1, "core.catalogue.unknown_property"),
        (b, "arc.footprint_area", 10.0, "core.catalogue.computed"),
        (b, "arc.block.floors", "two", "core.catalogue.wrong_type"),
        (b, "arc.fire_rating", -5, "core.catalogue.out_of_range"),
        (b, "arc.space.type", "kitchen", "core.catalogue.not_applicable"),
    ]
    for element, prop, value, code in cases:
        answer = patch(
            a, p, [{"element": element, "property": prop, "value": value, "changed_at": seen}]
        )
        assert answer.status_code == 422, (prop, answer.text)
        error = answer.json()["error"]
        assert error["code"] == code, (prop, error)
        # A plain message, naming the line.
        assert error["message"].startswith("line 1:"), error["message"]
    assert history(a, p) == before_history
    assert rows(a, p)["rows"] == before_rows
    assert health(a, p)["drift"] == []


# V6 -------------------------------------------------------------------------------------


@pytest.fixture
def harness(server_env):
    """The server with the test harness's development routes: the agent stand-in."""
    from fastapi.testclient import TestClient  # noqa: TID251 - tests drive the HTTP layer
    from harness import build

    with TestClient(build(server_env.settings(), server_env.issuer, None)) as client:
        yield client


def test_v6_an_agents_value_is_proposed_until_a_person_confirms_it(harness, server_env):
    token = server_env.issuer.token("close-agent", email="close-agent@example.org")
    headers = {"authorization": f"Bearer {token}"}

    def ok(method: str, path: str, **kw: Any) -> Any:
        answer = harness.request(method, path, headers=headers, **kw)
        assert answer.status_code < 300, answer.text
        return answer.json()

    p = ok("POST", "/api/v1/projects", json={"name": "Agent"})["project"]["id"]
    z, b = ident(), ident()
    for c in (zone(z), block(b, z)):
        ok("POST", f"/api/v1/projects/{p}/commands", json={"command": c})

    def row() -> Any:
        found = ok("GET", f"/api/v1/projects/{p}/elements")["rows"]
        return next(r for r in found if r["element"] == b)

    def agent(command: dict[str, Any]) -> Any:
        return harness.post(
            "/dev/agent-command", headers=headers, json={"project": p, "command": command}
        )

    seen = row()["changed_at"]
    set_by_agent = {
        "name": "object.set_properties",
        "version": 1,
        "args": {
            "lines": [{"element": b, "property": "arc.fire_rating", "value": 120, "seen_at": seen}]
        },
    }
    answered = agent(set_by_agent)
    assert answered.status_code == 200, answered.text
    given = row()["properties"]["arc.fire_rating"]["given"]
    assert given["by"] == "agent" and given["proposed"] is True
    assert "arc.fire_rating" in row()["proposed"]

    confirm = {
        "name": "property.confirm",
        "version": 1,
        "args": {"lines": [{"element": b, "property": "arc.fire_rating"}]},
    }
    refused = agent(confirm)
    assert refused.status_code == 422, refused.text
    # The command route answers the core's code and its message (the register's edit route
    # adds the module code; the command route does not).
    assert refused.json()["error"]["message"] == "Only a person can confirm a value."
    assert row()["properties"]["arc.fire_rating"]["given"]["proposed"] is True

    ok("POST", f"/api/v1/projects/{p}/commands", json={"command": confirm})
    given = row()["properties"]["arc.fire_rating"]["given"]
    assert not given.get("proposed") and given["confirmed_by"]
    assert "arc.fire_rating" not in row()["proposed"]


# V8 -------------------------------------------------------------------------------------

FIRE_ZONE = {
    "name": "property.define",
    "version": 1,
    "args": {
        "id": "prj.fire_zone",
        "label": "Fire zone",
        "type": "choice",
        "values": ["A", "B"],
        "kinds": ["block"],
        "required_from": "lod200",
    },
}


def test_v8_a_project_defines_sets_and_retires_fire_zone_and_b_never_sees_it(site, person):
    a, p, z, b = site
    apply(a, p, FIRE_ZONE)
    seen = row_of(a, p, b)["changed_at"]
    a.ok(
        "PATCH",
        f"/projects/{p}/elements",
        json={
            "lines": [{"element": b, "property": "prj.fire_zone", "value": "A", "changed_at": seen}]
        },
    )
    assert row_of(a, p, b)["properties"]["prj.fire_zone"]["value"] == "A"

    # Project B, of another account, and project 2 of the same account: neither sees it.
    other = person("close-b")
    q = create_project(other, "Other")
    z2, b2 = ident(), ident()
    apply(other, q, zone(z2))
    apply(other, q, block(b2, z2))
    assert "prj.fire_zone" not in row_of(other, q, b2)["properties"]
    second = create_project(a, "Second")
    z3, b3 = ident(), ident()
    apply(a, second, zone(z3))
    apply(a, second, block(b3, z3))
    assert "prj.fire_zone" not in row_of(a, second, b3)["properties"]
    late = patch(
        other,
        q,
        [
            {
                "element": b2,
                "property": "prj.fire_zone",
                "value": "A",
                "changed_at": row_of(other, q, b2)["changed_at"],
            }
        ],
    )
    assert late.json()["error"]["code"] == "core.catalogue.unknown_property"
    # Nor A's project through B's account.
    assert other("GET", f"/projects/{p}/elements").status_code == 404

    apply(a, p, {"name": "property.retire", "version": 1, "args": {"id": "prj.fire_zone"}})
    assert "prj.fire_zone" not in row_of(a, p, b)["properties"]
    assert health(a, p)["drift"] == []


# V31 ------------------------------------------------------------------------------------


def test_v31_the_three_tools_reach_only_the_register_routes(site):
    from api.routes.register_tools import TOOLS, request

    a, p, z, b = site
    assert [t.name for t in TOOLS] == ["elements.find", "elements.readiness", "elements.set"]

    method, path, body = request("elements.find", {"kind": "block"}, p)
    found = a.ok(method, path, json=body)
    assert [r["element"] for r in found["rows"]] == [b]

    method, path, body = request("elements.readiness", {"element": b}, p)
    ready = a.ok(method, path, json=body)
    assert ready

    seen = row_of(a, p, b)["changed_at"]
    lines = [{"element": b, "property": "arc.width", "value": 12.0, "changed_at": seen}]
    method, path, body = request("elements.set", {"lines": lines}, p)
    answer = a.ok(method, path, json=body)
    assert answer["entry"]["command"]["name"] == "object.set_properties"
    # 12 × 12.5 = 150 m².
    assert row_of(a, p, b)["quantities"]["footprint_area"] == 150.0


def test_v31_leak_a_tool_aimed_at_another_accounts_project_finds_nothing(site, person):
    from api.routes.register_tools import TOOLS, request

    a, p, z, b = site
    other = person("close-leak")
    seen = row_of(a, p, b)["changed_at"]
    args = {
        "elements.find": {},
        "elements.readiness": {"element": b},
        "elements.set": {
            "lines": [{"element": b, "property": "arc.width", "value": 1.0, "changed_at": seen}]
        },
    }
    for t in TOOLS:
        method, path, body = request(t.name, args[t.name], p)
        assert other(method, path, json=body).status_code == 404, t.name
    # Nothing changed in A's project: 10 × 12.5 = 125 m².
    assert row_of(a, p, b)["quantities"]["footprint_area"] == 125.0


def test_the_projects_definitions_follow_the_model_and_the_drift_check_sees_them(site, server_env):
    # Review of the close: the definitions table was written but never compared with the model,
    # so a fault in it would pass every health check (R7).
    a, p, z, b = site

    def stored() -> dict[str, Any]:
        found = server_env.admin(
            "SELECT property_id, definition FROM app.property_definitions"
            f" WHERE project_id = '{p}'::uuid"
        )
        return {r["property_id"]: r["definition"] for r in found}

    def model() -> dict[str, Any]:
        state = a.ok("GET", f"/projects/{p}/elements/health?check=true")
        assert state["drift"] == [], state
        return stored()

    apply(a, p, FIRE_ZONE)
    assert "prj.fire_zone" in model()
    a.ok("POST", f"/projects/{p}/undo", json={})
    assert "prj.fire_zone" not in model()
    a.ok("POST", f"/projects/{p}/redo", json={})
    assert "prj.fire_zone" in model()
    apply(a, p, {"name": "property.retire", "version": 1, "args": {"id": "prj.fire_zone"}})
    model()
    # Changed behind the register's back: the check names the definitions.
    server_env.admin(
        "UPDATE app.property_definitions SET definition = '{}'::jsonb"
        f" WHERE project_id = '{p}'::uuid"
    )
    drift = a.ok("GET", f"/projects/{p}/elements/health?check=true")["drift"]
    assert {"element": "definitions", "fault": "different"} in drift
