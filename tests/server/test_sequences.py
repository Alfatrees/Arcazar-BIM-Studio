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
