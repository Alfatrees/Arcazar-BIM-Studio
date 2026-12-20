"""B0.6 module G (`server.projects`): after each stored change of an option with a rule sheet
attached, the server asks the core for the rule results and stores them with the core version
and the sheet's identifier and version (R17, R27; V19, V28). A result sent by a browser is
never stored: no route takes one.

The expected figures are worked by hand (tests/fixtures/rules-contract.json, case V13-results):
plot F2, 30 x 40 m = 1200 m2, road 12 m, sheet TEST-A (front 6 m, sides and rear 3 m, FAR 1.5):
envelope (30 - 3 - 3) x (40 - 6 - 3) = 24 x 31 = 744 m2; base floor area 1.5 x 1200 = 1800 m2;
block A2, 10 x 20 m centred at (15, 12), four floors: 200 x 4 = 800 m2 built up; it reaches
y = 2 where the envelope starts at y = 6, so 10 x 4 = 40 m2 lies outside it.
"""

import copy
import json
from pathlib import Path

import pytest
from server_kit import create_project

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]
TEST_A = json.loads((ROOT / "tests" / "rules" / "sheets" / "TEST-A.json").read_text("utf-8"))
PLOT = {
    "name": "site.set_plot",
    "version": 1,
    "args": {
        "outline": [[0.0, 0.0, 0.0], [30.0, 0.0, 0.0], [30.0, 40.0, 0.0], [0.0, 40.0, 0.0]],
        "edges": [
            {"role": "front", "road_width": 12.0},
            {"role": "side", "road_width": None},
            {"role": "rear", "road_width": None},
            {"role": "side", "road_width": None},
        ],
    },
}
BLOCK = {
    "name": "block.add",
    "version": 2,
    "args": {
        "id": "0193d0000000700080000000000000b1",
        "parent": "site",
        "name": "A2",
        "footprint": {
            "box": {"centre": [15.0, 12.0], "width": 10.0, "depth": 20.0, "rotation": 0.0}
        },
        "floors": 4,
        "floor_height": 3.0,
        "base_level": 0.0,
    },
}
ATTACH = {"name": "rules.attach", "version": 1, "args": {"sheet": TEST_A, "authority": None}}


def send(caller, project, command):
    return caller.ok("POST", f"/projects/{project}/commands", json={"command": command})


def stored(server_env, project):
    return server_env.admin(
        "SELECT sequence, core_version, sheet_key, sheet_version, state, result::text AS result,"
        " error_code FROM app.project_rule_result WHERE project_id = $1::uuid ORDER BY sequence",
        project,
    )


def test_v19_the_stored_result_is_the_cores_own_with_its_versions(person, server_env):
    import core_py

    a = person("results-a")
    project = create_project(a, "Results")
    send(a, project, PLOT)
    assert stored(server_env, project) == [], "no sheet attached: nothing to compute"
    attached = send(a, project, ATTACH)
    added = send(a, project, BLOCK)
    rows = stored(server_env, project)
    assert [r["sequence"] for r in rows] == [attached["sequence"], added["sequence"]]
    engine = json.loads(core_py.engine())["ok"]["engine"]
    for row in rows:
        assert row["state"] == "computed" and row["error_code"] is None, row
        assert (row["core_version"], row["sheet_key"], row["sheet_version"]) == (
            engine,
            "TEST-A",
            "1",
        )
    result = json.loads(rows[-1]["result"])
    # The hand-worked figures above; tolerance 0.01 m2 (quality gates, areas).
    assert abs(result["envelope"]["area"] - 744.0) <= 0.01, result["envelope"]
    assert abs(result["check"]["far"]["base"] - 1800.0) <= 0.01, result["check"]["far"]
    assert abs(result["check"]["far"]["used"] - 800.0) <= 0.01, result["check"]["far"]
    block = result["check"]["blocks"][0]
    assert abs(block["area_outside"] - 40.0) <= 0.01 and block["outcome"] == "fail", block
    # A browser cannot send a result: a command carrying one is refused, nothing is stored.
    claimed = copy.deepcopy(BLOCK)
    claimed["args"]["id"] = "0193d0000000700080000000000000b2"
    claimed["result"] = {"far": {"used": 1.0}, "outcome": "pass"}
    refused = a("POST", f"/projects/{project}/commands", json={"command": claimed})
    assert refused.status_code == 422, refused.text
    body = {"command": BLOCK, "results": {"far": {"used": 1.0}, "outcome": "pass"}}
    assert a("POST", f"/projects/{project}/commands", json=body).status_code == 422
    assert len(stored(server_env, project)) == 2


def test_v19_undo_and_redo_store_their_own_results(person, server_env):
    a = person("results-a")
    project = create_project(a, "Undo")
    for command in (PLOT, ATTACH, BLOCK):
        send(a, project, command)
    undone = a.ok("POST", f"/projects/{project}/undo", json={})
    rows = stored(server_env, project)
    assert rows[-1]["sequence"] == undone["sequence"], rows
    # Without the block nothing is built: 0 m2 used of the base 1800 m2.
    assert abs(json.loads(rows[-1]["result"])["check"]["far"]["used"]) <= 0.01
    # Redo brings the block back: 800 m2 used again (review of module G, finding 6a).
    redone = a.ok("POST", f"/projects/{project}/redo", json={})
    rows = stored(server_env, project)
    assert rows[-1]["sequence"] == redone["sequence"], rows
    assert abs(json.loads(rows[-1]["result"])["check"]["far"]["used"] - 800.0) <= 0.01


def test_v28_a_core_failure_keeps_the_change_and_stores_not_computed(
    person, server_env, monkeypatch
):
    from api.core import CoreError, Model

    a = person("results-a")
    project = create_project(a, "Planted")
    send(a, project, PLOT)

    async def planted(self):
        raise CoreError("Internal", "planted", "core.rules.planted_fault")

    monkeypatch.setattr(Model, "rule_results", planted)
    answer = a("POST", f"/projects/{project}/commands", json={"command": ATTACH})
    assert answer.status_code == 200, answer.text
    problem = answer.json()["problem"]
    assert problem == {
        "code": "server.projects.rules_not_computed",
        "message": "The rule results could not be computed: core.rules.planted_fault."
        " Your change was saved.",
    }
    history = a.ok("GET", f"/projects/{project}/history?after=0")["entries"]
    assert history[-1]["command"]["name"] == "rules.attach"
    rows = stored(server_env, project)
    assert len(rows) == 1, rows
    assert rows[0]["state"] == "not_computed" and rows[0]["result"] is None, rows[0]
    assert rows[0]["error_code"] == "core.rules.planted_fault"
    assert rows[0]["sequence"] == answer.json()["sequence"]


def test_review_1_a_sheet_attached_before_the_plot_is_no_failure(person, server_env):
    """Review of module G, finding 1: attaching first and drawing the plot later is ordinary
    work. The row says not computed, naming the missing plot, and no problem is shown."""
    a = person("results-a")
    project = create_project(a, "Sheet first")
    attached = send(a, project, ATTACH)
    assert "problem" not in attached, attached
    rows = stored(server_env, project)
    assert [(r["state"], r["error_code"]) for r in rows] == [
        ("not_computed", "core.rules.plot_invalid")
    ]
    assert "problem" not in send(a, project, PLOT)
    assert stored(server_env, project)[-1]["state"] == "computed"


def test_review_2_after_a_detach_the_newest_row_says_no_sheet(person, server_env):
    """Review of module G, finding 2: once a sheet is detached, the newest row must not be the
    old sheet's result. It says not computed, `core.rules.no_sheet`, with no problem shown."""
    a = person("results-a")
    project = create_project(a, "Detach")
    send(a, project, PLOT)
    send(a, project, ATTACH)
    detached = send(a, project, {"name": "rules.detach", "version": 1, "args": {}})
    assert "problem" not in detached, detached
    last = stored(server_env, project)[-1]
    assert last["sequence"] == detached["sequence"], last
    assert (last["state"], last["error_code"], last["sheet_key"]) == (
        "not_computed",
        "core.rules.no_sheet",
        None,
    )
    # A project that never had a sheet still stores nothing.
    other = create_project(a, "Never")
    send(a, other, PLOT)
    assert stored(server_env, other) == []


def test_review_6b_a_result_that_cannot_be_stored_keeps_the_change(person, server_env, monkeypatch):
    """Review of module G, finding 6b: a failed insert keeps the change and says so."""
    from api.history import rule_results

    a = person("results-a")
    project = create_project(a, "Not stored")
    send(a, project, PLOT)
    # A core version longer than the table's 50 characters makes the insert fail.
    monkeypatch.setattr(rule_results, "_engine", "9" * 51)
    answer = send(a, project, ATTACH)
    assert answer["problem"] == {
        "code": "server.projects.rules_not_stored",
        "message": "The rule results could not be stored. Your change was saved.",
    }
    history = a.ok("GET", f"/projects/{project}/history?after=0")["entries"]
    assert history[-1]["command"]["name"] == "rules.attach"
    assert stored(server_env, project) == []
