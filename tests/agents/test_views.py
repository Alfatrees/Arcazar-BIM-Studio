"""B0.28 V8 and V9 on the server (R11, R12, R14): an agent at a locked layer, the section an agent
adds, and the views, locks and sets of two projects and two people."""

import pytest
from agent_kit import task
from server_kit import create_project

pytestmark = pytest.mark.database

TOOLS = ["object", "object.set_parameter", "layers", "views", "view.drawing", "view.add_section"]


def _locked(on, layer="blocks"):
    return {"name": "layer.lock", "version": 1, "args": {"layer": layer, "locked": on}}


def _viewer(agents):
    """An option with one element of 10 by 8 m about (15, 20), 2 floors of 3 m, and the token of
    an agent at work on it that has the tools above."""
    body = {"name": "Viewer", "purpose": "Reads the views.", "tools": TOOLS}
    made = agents.a.ok("POST", f"/projects/{agents.project}/agents", json=body)
    agents.site()
    element = "0193d00000007000800000000000000c"
    args = {
        "id": element,
        "parent": "site",
        "name": "One",
        "footprint": {"box": {"centre": [15, 20], "width": 10, "depth": 8, "rotation": 0}},
        "floors": 2,
        "floor_height": 3.0,
        "base_level": 0.0,
    }
    path = f"/projects/{agents.project}/options"
    option = agents.a.ok("POST", path, json={"name": "Views"})["option"]["id"]
    agents.command({"name": "block.add", "version": 2, "args": args}, option)
    run = agents.start(task(agent=made["agent"]["id"]))
    agents.env.admin(
        "UPDATE app.agent_tasks SET option_id = $1::uuid"
        " WHERE number > 0 AND project_id = $2::uuid RETURNING 1",
        option,
        agents.project,
    )
    return element, option, agents.token(run, 1)


def test_v8_an_agent_neither_changes_nor_unlocks_a_locked_layer(agents):
    element, option, one = _viewer(agents)
    agents.command(_locked(True), option)
    before = agents.state(option)["state_hash"]
    answer = agents.door(one, 1, 1, "layers").json()
    assert answer["result"]["locked"] == ["blocks"], answer
    agents.door(one, 1, 2, "object", id=element)
    change = {"id": element, "name": "floors", "value": 5}
    refused = agents.door(one, 1, 3, "object.set_parameter", **change).json()
    assert refused["state"] == "refused", refused
    assert refused["result"]["error"] == {
        "code": "core.model.layer_locked",
        "message": "the layer Elements is locked; a person can unlock it in the Layers panel",
    }
    # The lock is a person's: it is offered to no agent, and one that asks for it is refused.
    unlock = agents.door(one, 1, 4, "layer.lock", layer="blocks", locked=False).json()
    assert unlock["state"] == "refused", unlock
    assert unlock["result"]["error"]["code"] == "agents.runtime.tool_not_allowed"
    asked = {"name": "Locksmith", "purpose": "Unlocks.", "tools": ["layer.lock"]}
    made = agents.a("POST", f"/projects/{agents.project}/agents", json=asked)
    assert made.status_code >= 400, made.text
    assert agents.state(option)["state_hash"] == before
    # Once a person has unlocked it the same change is made.
    agents.command(_locked(False), option)
    agents.door(one, 1, 5, "object", id=element)
    done = agents.door(one, 1, 6, "object.set_parameter", **change).json()
    assert done["state"] == "done", done


def test_v8_an_agent_reads_the_views_and_adds_a_section(agents):
    element, option, one = _viewer(agents)
    agents.door(one, 1, 1, "object", id=element)
    made = agents.door(one, 1, 2, "view.add_section", through=element, way="along").json()
    assert made["state"] == "done", made
    views = agents.door(one, 1, 3, "views").json()["result"]
    cut = next(v for v in views if v["kind"] == "section")
    # Through the middle of the element at (15, 20), along x, its longest side: y stays 20.
    assert [p[1] for p in cut["line"]] == pytest.approx([20.0, 20.0], abs=1e-9)
    drawing = agents.door(one, 1, 4, "view.drawing", key=cut["key"]).json()["result"]
    # It is 10 m wide and 2 floors of 3 m high: what is cut of it spans 10 m and ends at 6 m.
    areas = [a for a in drawing["areas"] if a["of"] == element and a["state"] == "cut"]
    points = [p for a in areas for p in (a["from"], a["to"])]
    across, up = zip(*points, strict=True)
    assert max(across) - min(across) == pytest.approx(10.0, abs=1e-6)
    assert (min(up), max(up)) == pytest.approx((0.0, 6.0), abs=1e-6)
    assert agents.history(option)[-1]["author"]["agent_run"]


def test_v9_views_locks_and_sets_stay_in_their_project(agents):
    """A1 and A2 of one person, and B: nothing that A1 keeps of its views shows elsewhere."""
    _, option, one = _viewer(agents)
    a1 = agents.project
    agents.command(_locked(True), option)
    mark = "MARKset"
    agents.command(
        {
            "name": "layer.keep_set",
            "version": 1,
            "args": {"name": mark, "states": {"hidden": ["map"]}},
        },
        option,
    )
    kept = agents.door(one, 1, 1, "layers").json()["result"]
    assert (kept["locked"], [s["name"] for s in kept["sets"]]) == (["blocks"], [mark])
    agents.project = create_project(agents.a, "A2")
    _, _, other = _viewer(agents)
    assert agents.door(other, 1, 1, "layers").json()["result"] == {"locked": [], "sets": []}
    views = agents.door(other, 1, 2, "views").json()["result"]
    assert mark not in str(views) and all(v["kind"] != "section" for v in views)
    # Another person's lock of a layer of A1 finds no project.
    b = agents.person("agents-b")
    path = f"/projects/{a1}/options/{option}"
    assert b("GET", path).status_code == 404
    answer = b("POST", f"{path}/commands", json={"command": _locked(False)})
    assert answer.status_code == 404 and mark not in answer.text
