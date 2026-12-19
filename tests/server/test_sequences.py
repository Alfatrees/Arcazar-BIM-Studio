"""V4: commands are appended with gapless sequences, also when two requests arrive together
(R4). 1,000 commands in order, then 200 from two connections at once: sequences 1 to 1,200,
with no gap and no duplicate.

"Two connections" are two separate server instances on the same database, each with its own
connection pool and its own copy of the model in memory, as two server processes would be.
"""

import threading

import pytest
from server_kit import Caller, create_project, set_info

pytestmark = pytest.mark.database


def test_sequences_are_gapless_in_order_and_at_once(server, server_env, issuer, person):
    from fastapi.testclient import TestClient  # noqa: TID251 - a second server instance

    a = person("subject-a")
    project = create_project(a, "Sequences")
    for n in range(1000):
        answer = a.ok("POST", f"/projects/{project}/commands", json={"command": set_info(f"n{n}")})
        assert answer["sequence"] == n + 1
    token = issuer.token("subject-a", email="subject-a@example.org")
    errors: list[str] = []

    def send(client, label):
        caller = Caller(client, token)
        for n in range(100):
            answer = caller(
                "POST", f"/projects/{project}/commands", json={"command": set_info(f"{label}{n}")}
            )
            if answer.status_code != 200:
                errors.append(f"{label}{n}: {answer.status_code} {answer.text}")

    with TestClient(server_env.app()) as second:
        threads = [
            threading.Thread(target=send, args=(client, label))
            for client, label in ((server, "first"), (second, "second"))
        ]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
    assert errors == []
    rows = server_env.admin(
        "SELECT sequence FROM app.commands WHERE project_id = $1::uuid ORDER BY sequence", project
    )
    assert [r["sequence"] for r in rows] == list(range(1, 1201))
    history = a.ok("GET", f"/projects/{project}/history?after=1190")["entries"]
    assert [e["sequence"] for e in history] == list(range(1191, 1201))


def test_v18_a_save_that_failed_after_its_file_was_stored_can_be_repeated(
    person, server_env, monkeypatch
):
    """V18 (R19, D-122 item 1): the save of a saved state is made to fail after its file is
    stored and its record written, before the transaction commits, as a crash would. The save
    is then repeated with a different change at the same sequence. The repeat is stored under
    its own path, named by the sha256 of its own bytes; the first file is unchanged; no record
    points at a missing file; the option goes on saving."""
    import hashlib
    import re

    import api.history.store as store
    from api.storage.local import LocalStorage

    # The core saves a state every 200 entries (`SAVE_EVERY` in crates/core-model/src/session.rs,
    # D-031 item 4), so entry 200 is the first save after the one made at creation.
    SAVE_EVERY = 200
    written: list[tuple[str, bytes]] = []
    original_put = LocalStorage.put

    async def recording_put(self, path, data):
        if "/snapshots/" in path:
            written.append((path, data))
        await original_put(self, path, data)

    monkeypatch.setattr(LocalStorage, "put", recording_put)

    a = person("subject-a")
    project = create_project(a, "Crash")
    option = a.ok("GET", f"/projects/{project}/options")["options"][0]["id"]
    for n in range(1, SAVE_EVERY):
        a.ok("POST", f"/projects/{project}/commands", json={"command": set_info(f"n{n}")})

    original_store_state = store.store_state
    crashes = [1]

    async def crashing_store_state(*args, **kw):
        await original_store_state(*args, **kw)
        if crashes:
            crashes.pop()
            raise RuntimeError("the server stopped before the save was committed")

    monkeypatch.setattr(store, "store_state", crashing_store_state)
    before = len(written)
    failed = a("POST", f"/projects/{project}/commands", json={"command": set_info("first")})
    assert failed.status_code == 500, failed.text
    assert crashes == [], "the save was not reached"
    [(first_path, first_bytes)] = written[before:]
    assert server_env.admin(
        "SELECT count(*) AS n FROM app.commands WHERE project_id = $1::uuid AND sequence = $2",
        project,
        SAVE_EVERY,
    ) == [{"n": 0}]

    # The repeat changes a stored value other than a text: since B0.14 the name is held by
    # reference and its text kept apart (R14), so a new name alone would save the same bytes
    # (D-139 item 10).
    second = set_info("second")
    second["args"]["number_format"]["decimals"] = 3
    again = a.ok("POST", f"/projects/{project}/commands", json={"command": second})
    assert again["sequence"] == SAVE_EVERY
    [(retry_path, retry_bytes)] = written[before + 1 :]
    assert retry_bytes != first_bytes
    folder = f"accounts/[0-9a-f]{{32}}/projects/{project}/snapshots/{option}/"
    digest = hashlib.sha256(retry_bytes).hexdigest()
    assert re.fullmatch(folder + f"{SAVE_EVERY}-{digest}\\.json", retry_path), retry_path
    assert retry_path != first_path
    # Read through the store: the paths run past Windows' usual limit of 260 characters.
    import asyncio

    from api.storage import StorageError

    files = LocalStorage(str(server_env.storage))

    def stored(path):
        try:
            return asyncio.run(files.get(path))
        except StorageError:
            return None

    assert stored(first_path) == first_bytes
    assert stored(retry_path) == retry_bytes

    rows = server_env.admin(
        "SELECT sequence, storage_path FROM app.snapshots WHERE project_id = $1::uuid"
        " ORDER BY sequence",
        project,
    )
    assert [r["sequence"] for r in rows] == [0, SAVE_EVERY]
    assert rows[1]["storage_path"] == retry_path
    missing = [r["storage_path"] for r in rows if stored(r["storage_path"]) is None]
    assert missing == []

    state = a.ok("GET", f"/projects/{project}/state")
    assert state["saved_sequence"] == SAVE_EVERY
    a.ok("POST", f"/projects/{project}/commands", json={"command": set_info("after")})
