"""B0.5 review, findings 2, 3 and 10.

- Undo and redo act on "the last command still in effect", whoever made it. An undo or a redo
  may name the entry it means (`target`, a sequence, or `target_client`, the client id of a
  command); the server applies it only if that entry is still the one it would act on, and
  otherwise refuses with a conflict, storing nothing. Without a name it acts as before.
- Every change may carry a client id. The server stores it beside the entry (not in the
  entry, so histories and their hashes are as before), echoes it, lists it with the history,
  and refuses a second change with the same id, so a change is never stored twice.
"""

import uuid

import pytest
from server_kit import create_project, set_info

pytestmark = pytest.mark.database


def _client() -> str:
    return uuid.uuid4().hex


def test_an_undo_naming_an_entry_no_longer_last_is_refused(person):
    # Two tabs of one person stand for two authors writing to the same option.
    tab1 = person("subject-a")
    tab2 = person("subject-a")
    project = create_project(tab1, "Two authors")
    base = f"/projects/{project}"
    first = tab1.ok("POST", f"{base}/commands", json={"command": set_info("one")})
    tab2.ok("POST", f"{base}/commands", json={"command": set_info("two")})
    before = tab1.ok("GET", f"{base}/state")
    # Tab 1 saw its own command (1) as the last in effect; tab 2's command (2) came first.
    late = tab1("POST", f"{base}/undo", json={"target": first["sequence"]})
    assert late.status_code == 409, late.text
    assert late.json()["error"]["code"] == "undo_conflict"
    after = tab1.ok("GET", f"{base}/state")
    assert after["sequence"] == before["sequence"] == 2
    assert after["state_hash"] == before["state_hash"]
    # Naming the entry undo really acts on is accepted.
    undone = tab2.ok("POST", f"{base}/undo", json={"target": 2})
    assert undone["entry"]["kind"] == "undo"
    # Redo now acts on 2; naming 1 is refused, naming 2 accepted.
    wrong = tab1("POST", f"{base}/redo", json={"target": 1})
    assert wrong.status_code == 409, wrong.text
    assert wrong.json()["error"]["code"] == "redo_conflict"
    tab1.ok("POST", f"{base}/redo", json={"target": 2})
    # An undo without a name acts as before (B0.4 callers).
    plain = tab1.ok("POST", f"{base}/undo", json={})
    assert plain["entry"]["kind"] == "undo"


def test_an_undo_may_name_its_command_by_client_id(person):
    a = person("subject-a")
    project = create_project(a, "By client id")
    base = f"/projects/{project}"
    mine, theirs = _client(), _client()
    a.ok("POST", f"{base}/commands", json={"command": set_info("one"), "client": mine})
    a.ok("POST", f"{base}/commands", json={"command": set_info("two"), "client": theirs})
    refused = a("POST", f"{base}/undo", json={"target_client": mine, "client": _client()})
    assert refused.status_code == 409, refused.text
    assert refused.json()["error"]["code"] == "undo_conflict"
    unknown = a("POST", f"{base}/undo", json={"target_client": _client()})
    assert unknown.status_code == 409, unknown.text
    a.ok("POST", f"{base}/undo", json={"target_client": theirs})
    a.ok("POST", f"{base}/redo", json={"target_client": theirs})


def test_a_change_with_a_client_id_is_stored_once(person, server_env):
    a = person("subject-a")
    project = create_project(a, "Once")
    base = f"/projects/{project}"
    client = _client()
    first = a.ok("POST", f"{base}/commands", json={"command": set_info("x"), "client": client})
    assert first["client"] == client
    again = a("POST", f"{base}/commands", json={"command": set_info("x"), "client": client})
    assert again.status_code == 409, again.text
    assert again.json()["error"]["code"] == "already_stored"
    undo = _client()
    a.ok("POST", f"{base}/undo", json={"client": undo})
    assert a("POST", f"{base}/undo", json={"client": undo}).status_code == 409
    history = a.ok("GET", f"{base}/history?after=0")
    assert [e["sequence"] for e in history["entries"]] == [1, 2]
    assert history["clients"] == [
        {"sequence": 1, "client": client},
        {"sequence": 2, "client": undo},
    ]
    # The entry as stored is the core's entry, with no client id in it.
    rows = server_env.admin(
        "SELECT entry, client_id FROM app.commands WHERE project_id = $1::uuid ORDER BY sequence",
        project,
    )
    assert [r["client_id"] for r in rows] == [client, undo]
    assert all("client" not in r["entry"] for r in rows)
    bad = a("POST", f"{base}/commands", json={"command": set_info("y"), "client": "not an id"})
    assert bad.status_code == 422


def test_the_undo_guard_asks_for_the_steps_of_the_person_undoing():
    """B0.14 T9, review finding 1.1: undo is kept per person (R10), so the step the guard
    compares with is the one the undoing person's undo would act on. A history written by
    person A (an imported project keeps its authors) gives person B nothing to undo."""
    import asyncio

    from api.core import Model

    project, option = "0193d000000070008000000000000001", "0193d000000070008000000000000002"
    a, b = "0193d000000070008000000000000003", "0193d000000070008000000000000004"

    async def run() -> tuple[dict[str, int | None], dict[str, int | None]]:
        model = await Model.open(project, option)
        await model.apply(set_info("by A"), a, 1)
        return await model.steps(a), await model.steps(b)

    of_a, of_b = asyncio.run(run())
    # A made entry 1, so A's undo acts on it; B made nothing, so B has nothing to undo.
    assert of_a == {"undo": 1, "redo": None}
    assert of_b == {"undo": None, "redo": None}
