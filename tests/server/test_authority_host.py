"""B0.14 T12 (`server.app`, `server.projects`): the server hosts the authority, one session and
one lock per open project, inserts only on the predecessor it read, and stores the log's new
fields, the texts and the undo steps beside the entries, in the command's transaction (R5, R6,
R20, R37; checks V16, V17, V7 server, V4 server, V33 server; the handshake of R18).

Sizes are the specification's: 100 runs (V16), 510 commands and 500 undos (V4).
"""

import asyncio
import json
import os
import uuid
from pathlib import Path
from typing import Any

import core_py
import pytest
from server_kit import Caller, create_project, set_info

pytestmark = pytest.mark.database


def _client() -> str:
    return uuid.uuid4().hex


def _account(server_env, subject: str = "subject-a") -> str:
    return server_env.admin(
        "SELECT replace(account_id::text, '-', '') AS a FROM app.users WHERE subject = $1",
        subject,
    )[0]["a"]


def _option(server_env, project: str) -> str:
    return server_env.admin(
        "SELECT replace(current_option::text, '-', '') AS o FROM app.projects"
        " WHERE project_id = $1::uuid",
        project,
    )[0]["o"]


def _sequences(server_env, project: str) -> list[int]:
    rows = server_env.admin(
        "SELECT sequence FROM app.commands WHERE project_id = $1::uuid ORDER BY sequence",
        project,
    )
    return [r["sequence"] for r in rows]


def _params_hash(args: Any) -> str:
    answer = json.loads(core_py.params_hash(json.dumps({"args": args})))
    assert "ok" in answer, answer
    return str(answer["ok"]["params_hash"])


def _snapshot_files(server_env, project: str) -> list[Path]:
    from api.storage.local import long_form

    rows = server_env.admin(
        "SELECT storage_path FROM app.snapshots WHERE project_id = $1::uuid ORDER BY sequence",
        project,
    )
    # On Windows the long form, as the local store writes them: these paths pass its 260
    # characters. Elsewhere the path as it is.
    paths = [str(Path(server_env.storage) / r["storage_path"]) for r in rows]
    return [Path(long_form(p) if os.name == "nt" else p) for p in paths]


# V16: two writers on one predecessor.


def test_v16_two_writers_on_one_predecessor_exactly_one_insert_succeeds(person, server_env):
    from api.db import Database
    from api.errors import ApiError
    from api.history import store
    from api.storage import make_storage

    a = person("subject-a")
    project = create_project(a, "Two writers")
    a.ok("POST", f"/projects/{project}/commands", json={"command": set_info("start")})
    account, option = _account(server_env), _option(server_env, project)
    settings = server_env.settings()
    storage = make_storage(settings.storage, settings.s3_region)

    async def writer(db, name: str, made: Any):
        """Reads the head, makes its change on it, awaits `made()` if given, then inserts."""
        async with db.tx(account, project) as c:
            head = await c.fetchval(
                "SELECT last_sequence FROM app.options WHERE option_id = $1::uuid", option
            )
            model, _ = await store.open_model(c, storage, account, project, option, head)
            answer = await model.submit(
                set_info(name), _person, 1, base={"epoch": 1, "sequence": head}
            )
            if made is not None:
                await made()
            await store.insert_entry(c, account, project, answer["entry"])
            await store.keep_undo(c, account, project, option, answer["stacks"])
            await store.keep_texts(c, account, project, answer["texts"])
            return answer["entry"]["sequence"]

    async def attempt(db, name, made=None):
        try:
            return await writer(db, name, made)
        except ApiError as error:
            assert error.code == "server.projects.predecessor_moved", error.code
            assert error.status == 409
            return None

    _person = server_env.admin(
        "SELECT replace(user_id::text, '-', '') AS u FROM app.users WHERE subject = 'subject-a'"
    )[0]["u"]

    async def runs() -> None:
        # Two databases, so each writer has a connection of its own, as two servers would.
        one, two = Database(settings.database_url), Database(settings.database_url)
        await one.open()
        await two.open()
        try:
            for run in range(100):
                if run % 2:
                    # The second writer pauses between reading the head and inserting, while
                    # the first reads, inserts and commits.
                    read, go = asyncio.Event(), asyncio.Event()

                    async def pause(read=read, go=go) -> None:
                        read.set()
                        await go.wait()

                    paused = asyncio.create_task(attempt(two, f"p{run}", pause))
                    await read.wait()
                    first = await attempt(one, f"f{run}")
                    go.set()
                    results = [first, await paused]
                else:
                    # Both read the head and make their change before either inserts.
                    both = asyncio.Barrier(2)
                    results = list(
                        await asyncio.gather(
                            attempt(one, f"x{run}", both.wait), attempt(two, f"y{run}", both.wait)
                        )
                    )
                won = [r for r in results if r is not None]
                assert len(won) == 1, (run, results)
                # The losing session reloads from the log, and its next command succeeds.
                again = await attempt(one if results[0] is None else two, f"again{run}")
                assert again == won[0] + 1, (run, again, won)
        finally:
            await one.close()
            await two.close()

    asyncio.run(runs())
    sequences = _sequences(server_env, project)
    assert sequences == list(range(1, len(sequences) + 1))
    assert len(sequences) == 1 + 100 * 2


# V17: one transaction, effects after commit.


def test_v17_a_fault_before_commit_stores_nothing_and_writes_no_file(
    server_env, issuer, monkeypatch
):
    """A command that writes a text and an undo step fails after its change set is written
    and before commit. Its only possible file, a saved state, is named by its content and safe
    to repeat (host duty 3; B0.13 V18 proves it, D-139), so the fault is planted on a command
    that is not due one: then nothing at all may be written."""
    from api import register
    from fastapi.testclient import TestClient  # noqa: TID251 - a server that answers 500

    def counts(project: str) -> dict[str, Any]:
        return {
            "commands": _sequences(server_env, project),
            **{
                table: server_env.admin(
                    f"SELECT count(*) AS n FROM app.{table} WHERE project_id = $1::uuid", project
                )[0]["n"]
                for table in ("texts", "undo_steps", "snapshots", "elements")
            },
            "files": sorted(str(p) for p in Path(server_env.storage).rglob("*")),
        }

    with TestClient(server_env.app(), raise_server_exceptions=False) as client:
        a = Caller(client, issuer.token("subject-a", email="subject-a@example.org"))
        project = create_project(a, "Fault")
        base = f"/projects/{project}"
        for n in range(10):
            a.ok("POST", f"{base}/commands", json={"command": set_info(f"n{n}")})
        before = counts(project)

        async def planted(*args: Any, **kw: Any) -> None:
            raise RuntimeError("planted fault after the change set, before commit")

        monkeypatch.setattr(register, "write", planted)
        failed = a("POST", f"{base}/commands", json={"command": set_info("the 11th")})
        assert failed.status_code == 500, failed.text
        assert counts(project) == before
        monkeypatch.undo()
        # The session was dropped: the next command is the 11th, with its text and undo step.
        done = a.ok("POST", f"{base}/commands", json={"command": set_info("the 11th")})
        assert done["sequence"] == 11
        after = counts(project)
        assert (after["texts"], after["undo_steps"]) == (
            before["texts"] + 1,
            before["undo_steps"] + 1,
        )


def test_v17_a_fault_before_commit_leaves_the_approval_unused_and_the_pin_unmoved(
    server_env, issuer, monkeypatch
):
    from api import register
    from fastapi.testclient import TestClient  # noqa: TID251 - a server that answers 500

    office = (
        '{"layer": "office", "layer_version": 1, "space_types": '
        '{"kitchen": {"presets": {"M": [3.0, DEPTH]}}}}'
    )
    with TestClient(server_env.app(), raise_server_exceptions=False) as client:
        a = Caller(client, issuer.token("subject-a", email="subject-a@example.org"))
        a.ok(
            "PUT",
            "/library/office",
            json={"file": "office.json", "text": office.replace("DEPTH", "3.5")},
        )
        project = create_project(a, "Upgrade fault")
        a.ok(
            "PUT",
            "/library/office",
            json={"file": "office.json", "text": office.replace("DEPTH", "4.0")},
        )
        preview = a.ok("GET", f"/projects/{project}/library/upgrade")
        approval = a.ok(
            "POST",
            f"/projects/{project}/approvals",
            json={"action": "library.upgrade", "object": preview["fingerprint"]},
        )["approval"]["id"]

        def pin():
            return server_env.admin(
                "SELECT office_version FROM app.project_pin WHERE project_id = $1::uuid", project
            )[0]["office_version"]

        async def planted(*args: Any, **kw: Any) -> None:
            raise RuntimeError("planted fault after the change set, before commit")

        monkeypatch.setattr(register, "write", planted)
        failed = a("POST", f"/projects/{project}/library/upgrade", json={"approval": approval})
        assert failed.status_code == 500, failed.text
        assert pin() == 1
        assert _sequences(server_env, project) == []
        assert (
            server_env.admin(
                "SELECT used_at FROM app.approvals WHERE approval_id = $1::uuid", approval
            )[0]["used_at"]
            is None
        )
        monkeypatch.undo()
        a.ok("POST", f"/projects/{project}/library/upgrade", json={"approval": approval})
        assert pin() == 2


# V7 (server): epoch and parameter hash.


def test_v7_every_stored_entry_has_its_epoch_and_parameter_hash_and_a_resend_is_checked(
    person, server_env
):
    a = person("subject-a")
    project = create_project(a, "Epoch and hash")
    base = f"/projects/{project}"
    first = _client()
    sent = set_info("first")
    a.ok("POST", f"{base}/commands", json={"command": sent, "client": first})
    # 200 more, so the first lies before the saved state the server's model opens from.
    for n in range(200):
        a.ok("POST", f"{base}/commands", json={"command": set_info(f"n{n}"), "client": _client()})
    a.ok("POST", f"{base}/undo", json={"client": _client()})
    rows = server_env.admin(
        "SELECT sequence, kind, epoch, params_hash, arguments, entry, client_id"
        " FROM app.commands WHERE project_id = $1::uuid ORDER BY sequence",
        project,
    )
    assert len(rows) == 202
    for row in rows:
        entry = json.loads(row["entry"])
        assert row["epoch"] == entry["epoch"] == 1
        assert row["params_hash"] == entry["params_hash"]
        assert len(row["params_hash"]) == 64
    assert rows[0]["params_hash"] == _params_hash(sent["args"])
    assert rows[-1]["params_hash"] == _params_hash(None)
    # The client id is kept beside the entry, not in it (B0.5's check, D-139).
    assert rows[0]["client_id"] == first
    assert "client_id" not in json.loads(rows[0]["entry"])

    # The same client id and the same values: the stored result, nothing new stored.
    again = a("POST", f"{base}/commands", json={"command": set_info("first"), "client": first})
    assert again.status_code == 409, again.text
    assert again.json()["error"]["code"] == "already_stored"
    stored = json.loads(rows[0]["entry"])
    assert again.json()["error"]["details"] == {"sequence": 1, "entry": stored}
    # The same client id and other values: refused.
    other = a("POST", f"{base}/commands", json={"command": set_info("other"), "client": first})
    assert other.status_code == 422, other.text
    assert other.json()["error"]["module"] == "core.model.params_mismatch"
    assert len(_sequences(server_env, project)) == 202


# V4 (server): bounded undo, kept outside saved states, surviving a reopening.


def test_v4_undo_is_bounded_kept_beside_the_saved_states_and_survives_reopening(server_env, issuer):
    from fastapi.testclient import TestClient  # noqa: TID251 - a fresh server reopens

    def caller(client, subject):
        return Caller(client, issuer.token(subject, email=f"{subject}@example.org"))

    with TestClient(server_env.app()) as client:
        a = caller(client, "subject-a")
        project = create_project(a, "Undo")
        # An account holds one person (`users_account_id_key`) and agent runs come with B0.7,
        # so the two actors in turn are the core's half of V4 (`crates/core-model`, D-134:
        # one pair of stacks per branch, whoever made the change); here one person.
        b = a
        base = f"/projects/{project}"
        for n in range(510):
            (a if n % 2 == 0 else b).ok(
                "POST", f"{base}/commands", json={"command": set_info(f"n{n}")}
            )
        before = a.ok("GET", f"{base}/state")["state_hash"]
        for n in range(10):
            (a if n % 2 == 0 else b).ok("POST", f"{base}/undo", json={})
    files = _snapshot_files(server_env, project)
    assert len(files) == 3  # at 0, 200 and 400
    for path in files:
        saved = json.loads(path.read_bytes())
        assert "stacks" not in saved and "texts" not in saved, path
    rows = server_env.admin(
        "SELECT stack, count(*) AS n FROM app.undo_steps WHERE project_id = $1::uuid"
        " GROUP BY stack ORDER BY stack",
        project,
    )
    # 510 steps pushed, the oldest 10 trimmed at 500; then 10 undone: 500 - 10 = 490 left to
    # undo and 10 to redo.
    assert {r["stack"]: r["n"] for r in rows} == {"redo": 10, "undo": 490}

    # A fresh server: nothing in memory; the undo steps come from their rows.
    with TestClient(server_env.app()) as client:
        a = b = caller(client, "subject-a")
        for n in range(10):
            (b if n % 2 == 0 else a).ok("POST", f"{base}/redo", json={})
        assert a.ok("GET", f"{base}/state")["state_hash"] == before
        for n in range(500):
            (a if n % 2 == 0 else b).ok("POST", f"{base}/undo", json={})
        refused = a("POST", f"{base}/undo", json={})
        assert refused.status_code == 422, refused.text
        assert refused.json()["error"]["code"] == "NothingToUndo"


# V33 (server): the design stage of every stored command.


def test_v33_every_stored_command_carries_the_design_stage_of_its_entry(person, server_env):
    a = person("subject-a")
    project = create_project(a, "Stages")
    base = f"/projects/{project}"
    a.ok("POST", f"{base}/commands", json={"command": set_info("one")})
    a.ok("POST", f"{base}/commands", json={"command": set_info("two")})
    stage = {"name": "project.set_stage", "version": 1, "args": {"stage": "P2"}}
    a.ok("POST", f"{base}/commands", json={"command": stage})
    a.ok("POST", f"{base}/commands", json={"command": set_info("three")})
    rows = server_env.admin(
        "SELECT design_stage, entry FROM app.commands WHERE project_id = $1::uuid"
        " ORDER BY sequence",
        project,
    )
    assert [r["design_stage"] for r in rows] == ["P0", "P0", "P0", "P2"]
    assert [json.loads(r["entry"])["design_stage"] for r in rows] == ["P0", "P0", "P0", "P2"]


# The other new fields, the texts and the undo rows.


def test_the_log_columns_texts_and_undo_rows_are_written_with_the_entry(person, server_env):
    a = person("subject-a")
    project = create_project(a, "Columns")
    base = f"/projects/{project}"
    a.ok("POST", f"{base}/commands", json={"command": set_info("Shanti Kunj")})
    row = server_env.admin(
        "SELECT engine, base_epoch, base_sequence, change, entry FROM app.commands"
        " WHERE project_id = $1::uuid AND sequence = 1",
        project,
    )[0]
    entry = json.loads(row["entry"])
    assert row["engine"] == entry["engine"] == json.loads(core_py.engine())["ok"]["engine"]
    assert (row["base_epoch"], row["base_sequence"]) == (1, 0)
    assert json.loads(row["change"]) == entry["change"]
    # The entry is stored without its texts and its undo steps: they have their own rows.
    assert "texts" not in entry and "stacks" not in entry
    assert "Shanti Kunj" not in row["entry"]
    texts = server_env.admin("SELECT text FROM app.texts WHERE project_id = $1::uuid", project)
    assert [t["text"] for t in texts] == ["Shanti Kunj"]
    undo = server_env.admin(
        "SELECT stack, position, step FROM app.undo_steps WHERE project_id = $1::uuid",
        project,
    )
    assert [(u["stack"], u["position"], json.loads(u["step"])["sequence"]) for u in undo] == [
        ("undo", 1, 1)
    ]
    # The browser still opens with the texts and the undo steps (until T13 hands them apart).
    state = a.ok("GET", f"{base}/state")
    model = core_py.Project.open(
        json.dumps(
            {
                "project": project,
                "option": state["option"],
                "saved_state": state["saved_state"],
                "entries": state["entries"],
            }
        )
    )
    shown = json.loads(model.query(json.dumps({"name": "project"})))["ok"]
    assert shown["name"] == "Shanti Kunj"
    assert json.loads(model.query(json.dumps({"name": "steps"})))["ok"]["undo"] == 1


def test_two_commands_sent_to_one_branch_at_once_keep_both_texts(server, server_env, issuer):
    import threading

    from fastapi.testclient import TestClient  # noqa: TID251 - a second server instance

    token = issuer.token("subject-a", email="subject-a@example.org")
    a = Caller(server, token)
    project = create_project(a, "At once")
    errors: list[str] = []

    def send(client, label):
        caller = Caller(client, token)
        for n in range(20):
            answer = caller(
                "POST", f"/projects/{project}/commands", json={"command": set_info(f"{label}{n}")}
            )
            if answer.status_code != 200:
                errors.append(answer.text)

    with TestClient(server_env.app()) as second:
        threads = [
            threading.Thread(target=send, args=(c, label))
            for c, label in ((server, "first"), (second, "second"))
        ]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
    assert errors == []
    texts = {
        r["text"]
        for r in server_env.admin("SELECT text FROM app.texts WHERE project_id = $1::uuid", project)
    }
    assert texts == {f"{label}{n}" for label in ("first", "second") for n in range(20)}


# The authority: the base a command was made on.


def test_a_command_on_an_older_base_that_touches_a_changed_object_is_refused(person, server_env):
    a = person("subject-a")
    project = create_project(a, "Base")
    base = f"/projects/{project}"
    z = uuid.uuid4().hex
    zone = {
        "name": "zone.add",
        "version": 1,
        "args": {"id": z, "parent": "site", "name": "Z", "use": "residential"},
    }
    a.ok("POST", f"{base}/commands", json={"command": zone})
    delete = {"name": "object.delete", "version": 1, "args": {"id": z}}
    rename = {
        "name": "object.set_parameter",
        "version": 1,
        "args": {"id": z, "name": "name", "value": "Y"},
    }
    # Made on the state after the zone (1); the rename is then stored at 2.
    a.ok("POST", f"{base}/commands", json={"command": rename, "base": {"epoch": 1, "sequence": 1}})
    refused = a(
        "POST", f"{base}/commands", json={"command": delete, "base": {"epoch": 1, "sequence": 1}}
    )
    assert refused.status_code == 422, refused.text
    assert refused.json()["error"]["module"] == "core.authority.stale_base"
    assert _sequences(server_env, project) == [1, 2]
    # Made on the current state, it is applied.
    a.ok("POST", f"{base}/commands", json={"command": delete, "base": {"epoch": 1, "sequence": 2}})


# One session and one lock per open project; the handshake.


def test_one_lock_per_open_project():
    from api.history.cache import ModelCache

    cache = ModelCache()
    one = cache.lock("a" * 32, "b" * 32)
    assert cache.lock("a" * 32, "b" * 32) is one
    assert cache.lock("a" * 32, "c" * 32) is not one


def test_the_handshake_accepts_this_engine_and_refuses_another(person):
    a = person("subject-a")
    project = create_project(a, "Handshake")
    engine = json.loads(core_py.engine())["ok"]["engine"]
    major, minor, _ = engine.split(".")
    ok = a.ok("POST", f"/projects/{project}/handshake", json={"engine": engine})
    assert ok["engine"] == engine
    other = f"{major}.{int(minor) + 1}.0"
    refused = a("POST", f"/projects/{project}/handshake", json={"engine": other})
    assert refused.status_code == 409, refused.text
    error = refused.json()["error"]
    assert error["code"] == "core.api.engine_mismatch"
    assert (
        error["message"]
        == f"This page runs engine {other} and the server {engine}. Reload the page"
    )
    # Not in another person's project.
    b = person("subject-b")
    assert b("POST", f"/projects/{project}/handshake", json={"engine": engine}).status_code == 404


def test_a_resend_naming_another_command_or_an_entry_without_a_hash_is_refused(person, server_env):
    """Review of T12, round 2, findings 1 and 2: the same client id with the same arguments but
    another command (here another version) is a different change; and a client id whose stored
    entry has no parameter hash (written before B0.14) is refused plainly, not with a fault."""
    a = person("subject-a")
    project = create_project(a, "Resends")
    base = f"/projects/{project}"
    first = _client()
    a.ok("POST", f"{base}/commands", json={"command": set_info("x"), "client": first})
    other = {**set_info("x"), "version": 2}
    refused = a("POST", f"{base}/commands", json={"command": other, "client": first})
    assert refused.status_code == 422, refused.text
    assert refused.json()["error"]["module"] == "core.model.params_mismatch"

    old = _client()
    server_env.admin(
        "INSERT INTO app.commands (account_id, project_id, option_id, sequence, author_person,"
        " kind, command, format_version, entry, time_ms, client_id)"
        " SELECT account_id, project_id, option_id, 999, $2::uuid, 'command',"
        " 'project.set_info', 1, '{}', 0, $3 FROM app.options WHERE project_id = $1::uuid",
        project,
        server_env.admin("SELECT user_id::text AS u FROM app.users WHERE subject = 'subject-a'")[0][
            "u"
        ],
        old,
    )
    answer = a("POST", f"{base}/commands", json={"command": set_info("x"), "client": old})
    assert answer.status_code == 422, answer.text
    assert answer.json()["error"]["module"] == "core.model.params_mismatch"
