"""V5: a project reopened from the server gives the same state hash as the model that produced
its history (R5).

The 500-command script of B0.3 (`tests/model/script-500.json`) is sent through the routes; the
answer of `/state` (latest saved state and the entries after it) is opened in the core, here
through its Python module. Its hash must equal the reference hash recorded in B0.3, which the
same script gives natively, in WebAssembly and in Python (B0.3 check V7). The hash does not
depend on identities, author or time (B0.4 log, section 1, item 7).
"""

import json
from pathlib import Path

import pytest
from server_kit import create_project

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]
REFERENCE = "5cfcfd0dbfb007e1c3260d58acf1391da2f22294b4d40abd6b391fca73c813c2"


def test_the_500_command_script_reopens_with_the_reference_hash(person):
    import core_py

    script = json.loads((ROOT / "tests" / "model" / "script-500.json").read_text("utf-8"))
    a = person("subject-a")
    project = create_project(a, "Replay")
    for step in script["steps"]:
        if step["op"] == "apply":
            a.ok("POST", f"/projects/{project}/commands", json={"command": step["command"]})
        else:
            a.ok("POST", f"/projects/{project}/{step['op']}", json={})
    state = a.ok("GET", f"/projects/{project}/state")
    assert state["saved_sequence"] >= 400, "saved states every 200 entries (D-031 item 4)"
    assert state["entries"] and state["entries"][0]["sequence"] == state["saved_sequence"] + 1
    request = {
        "project": project,
        "option": state["option"],
        "saved_state": state["saved_state"],
        "entries": state["entries"],
    }
    model = core_py.Project.open(json.dumps(request))
    assert model.state_hash() == REFERENCE
    assert state["state_hash"] == REFERENCE


def test_the_model_as_text_opens_with_the_servers_hash(person):
    """B1.22 R31: a page's core gets the numbers as the core wrote them, 4.0 and not 4."""
    import core_py

    a = person("subject-a")
    project = create_project(a, "Grid")
    fixture = ROOT / "apps" / "web" / "tests" / "fixtures" / "grid-rooms.json"
    for command in json.loads(fixture.read_text("utf-8"))["commands"]:
        a.ok("POST", f"/projects/{project}/commands", json={"command": command})
    told = a.ok("GET", f"/projects/{project}/state?text=true")
    parts = a.ok("GET", f"/projects/{project}/state")
    assert "saved_state" not in told and "entries" not in told
    assert json.loads(told["model"]) == {k: parts[k] for k in ("saved_state", "entries")}
    assert "[4.0, 4.0]" in told["model"]
    named = json.dumps({"project": project, "option": told["option"]})
    model = core_py.Project.open(f"{named[:-1]}, {told['model'][1:]}")
    assert model.state_hash() == told["state_hash"] == parts["state_hash"]
