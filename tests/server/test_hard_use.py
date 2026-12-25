"""Hard use (B0.26 V4; R5): a long day of random work, and a server that stops while it saves."""

import dataclasses
import json
import os
import random
import subprocess
import sys
from pathlib import Path

import pytest
from server_kit import create_project

pytestmark = [pytest.mark.database, pytest.mark.slow]

HERE = Path(__file__).parent
SEED = 20261225
EDITS, BACK = 2000, 500


def _edits() -> list[dict]:
    """The commands of `tests/model/make_script.py`, from another seed: its first steps by hand,
    then random ones, each valid where it stands. No undo among them."""
    sys.path.insert(0, str(HERE.parent / "model"))
    import make_script

    shadow, rng = make_script.Shadow(), random.Random(SEED)
    steps = [s for s in make_script.hand_steps() if s["op"] == "apply"]
    for s in steps:
        shadow.step(s)
    shadow.next_id = 13
    while len(steps) < EDITS:
        steps.append(make_script.generated_step(rng, shadow))
        shadow.step(steps[-1])
    return [s["command"] for s in steps]


def _opened(state: dict) -> str:
    """The hash of the project opened in the core from what the server hands over."""
    import core_py

    request = {k: state[k] for k in ("option", "saved_state", "entries")}
    return core_py.Project.open(json.dumps({"project": state["project"], **request})).state_hash()


def test_2000_edits_go_back_500_steps_and_forward_and_replay_from_the_start(person, server_env):
    a = person("subject-a")
    project = create_project(a, "Hard use")
    base = f"/projects/{project}"

    def state() -> dict:
        return {**a.ok("GET", f"{base}/state"), "project": project}

    for n, command in enumerate(_edits(), 1):
        a.ok("POST", f"{base}/commands", json={"command": command})
        if n == EDITS - BACK:
            before = state()["state_hash"]
    last = state()["state_hash"]
    assert last != before
    for _ in range(BACK):
        a.ok("POST", f"{base}/undo", json={})
    assert state()["state_hash"] == before == _opened(state())
    for _ in range(BACK):
        a.ok("POST", f"{base}/redo", json={})
    assert state()["state_hash"] == last == _opened(state())
    # The whole history once more, from the empty project.
    server_env.admin("ALTER TABLE app.snapshots DISABLE TRIGGER USER")  # nobody else can
    gone = server_env.admin(
        "DELETE FROM app.snapshots WHERE sequence > 0 AND option_id = $1::uuid RETURNING 1",
        state()["option"],
    )
    assert gone
    whole = state()
    assert len(whole["entries"]) == EDITS + 2 * BACK
    assert _opened(whole) == last


@pytest.mark.parametrize("after", [7, 60, 211])
def test_a_server_killed_while_it_saves_loses_no_change_it_acknowledged(person, server_env, after):
    a = person("subject-a")
    project = create_project(a, "Killed")
    settings = server_env.settings()
    fields = {f.name: getattr(settings, f.name) for f in dataclasses.fields(settings)}
    fields["secrets"] = list(fields["secrets"])
    server = subprocess.Popen(
        [sys.executable, str(HERE / "hard_use_script.py"), json.dumps(fields), project],
        stdout=subprocess.PIPE,
        text=True,
        env={**os.environ, "PYTHONPATH": str(HERE.parent)},
    )
    assert server.stdout is not None
    said = [json.loads(server.stdout.readline()) for _ in range(after)]
    server.kill()
    said += [json.loads(line) for line in server.stdout.read().splitlines() if line.endswith("]")]
    server.wait(timeout=30)
    rows = server_env.admin(
        "SELECT sequence, client_id::text AS client FROM app.commands WHERE project_id = $1::uuid ORDER BY sequence",
        project,
    )
    stored = {r["sequence"]: r["client"].replace("-", "") for r in rows}
    assert list(stored) == list(range(1, len(stored) + 1))
    for sequence, client in said:
        assert stored[sequence] == client
    # It opens, and work goes on from there.
    state = {**a.ok("GET", f"/projects/{project}/state"), "project": project}
    assert state["sequence"] == len(stored) and _opened(state) == state["state_hash"]
    a.ok("POST", f"/projects/{project}/undo", json={})
