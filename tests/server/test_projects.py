"""V3: a project can be created, listed, opened, renamed, archived and deleted, and deleting
removes its rows and files (R3). Run with `pytest tests/server -k projects`.
"""

from pathlib import Path
from typing import Any

import pytest
from server_kit import create_project, set_info

pytestmark = pytest.mark.database

TABLES = ("projects", "options", "commands", "snapshots", "jobs", "uploads", "exports")


def test_projects_create_list_open_rename_archive(person):
    a = person("subject-a")
    created = a.ok("POST", "/projects", json={"name": "Riverside", "location_summary": "Noida"})
    project = created["project"]
    assert project["name"] == "Riverside"
    assert project["state"] == "active"
    assert len(project["id"]) == 32
    assert project["current_option"]
    listed = a.ok("GET", "/projects")["projects"]
    assert [p["id"] for p in listed] == [project["id"]]
    opened = a.ok("GET", f"/projects/{project['id']}")["project"]
    assert opened["location_summary"] == "Noida"
    renamed = a.ok("PATCH", f"/projects/{project['id']}", json={"name": "Riverside 2"})
    assert renamed["project"]["name"] == "Riverside 2"
    archived = a.ok("PATCH", f"/projects/{project['id']}", json={"state": "archived"})
    assert archived["project"]["state"] == "archived"
    assert a.ok("GET", f"/projects/{project['id']}")["project"]["state"] == "archived"


def test_projects_bad_input_is_refused_with_the_error_shape(person):
    a = person("subject-a")
    for body in ({}, {"name": ""}, {"name": "x" * 201}, {"name": 5}):
        answer = a("POST", "/projects", json=body)
        assert answer.status_code == 422, body
        error = answer.json()["error"]
        assert error["code"] == "invalid_request" and error["message"] and error["request_id"]
    p = create_project(a, "P")
    assert a("PATCH", f"/projects/{p}", json={"state": "deleted"}).status_code == 422
    assert a("GET", "/projects/not-an-identity").status_code == 404


def test_b026_a_project_is_made_with_its_units_in_one_call(person, server_env):
    """Backlog 45: the units chosen for a new project are its first two commands, stored with it.
    A feet-and-inches project is imperial, any other metric (D-090 item 3)."""
    a = person("subject-a")
    for units, system in (("ft_in", "imperial"), ("cm", "metric")):
        p = a.ok("POST", "/projects", json={"name": "Villa", "units": units})["project"]["id"]
        entries = a.ok("GET", f"/projects/{p}/history")["entries"]
        assert [(e["sequence"], e["command"]["name"]) for e in entries] == [
            (1, "project.set_info"),
            (2, "object.set_properties"),
        ]
        assert entries[0]["command"]["args"]["units"] == units
        (line,) = entries[1]["command"]["args"]["lines"]
        assert (line["property"], line["value"]) == ("arc.project.unit_system", system)
        # The author is the person who made it, and the project goes on from there.
        assert entries[0]["author"]["person"] == a.ok("GET", "/me")["user"]
        after = a.ok("POST", f"/projects/{p}/commands", json={"command": set_info("Villa 2")})
        assert after["sequence"] == 3
        assert after["state_hash"] == a.ok("GET", f"/projects/{p}/state")["state_hash"]


def a_snapshot(file) -> bool:
    return file.is_file() and "snapshots" in file.parts


def test_b026_a_project_whose_units_are_not_stored_is_not_made(person, server_env, monkeypatch):
    """Backlog 45: no project is left without its units, whether the core refuses the unit or
    the server fails between the two commands (planted)."""
    import api.projects

    a = person("subject-a")
    # Decimal feet ("ft") are the core's, but no unit of the page's: imperial is feet and inches.
    for units in ("furlong", "ft"):
        refused = a("POST", "/projects", json={"name": "Villa", "units": units})
        assert refused.status_code == 422, refused.text
    assert [f for f in server_env.storage.rglob("*") if a_snapshot(f)] == []

    real, calls = api.projects.append, []

    async def fails_at_the_second(*args, **named):
        calls.append(args)
        if len(calls) == 2:
            raise RuntimeError("planted")
        return await real(*args, **named)

    monkeypatch.setattr(api.projects, "append", fails_at_the_second)
    assert a("POST", "/projects", json={"name": "Villa", "units": "m"}).status_code == 500
    assert len(calls) == 2
    assert a.ok("GET", "/projects")["projects"] == []
    for table in ("projects", "options", "commands", "snapshots", "elements"):
        assert server_env.admin(f"SELECT count(*) AS n FROM app.{table}") == [{"n": 0}], table


def test_b026_an_option_that_was_not_stored_leaves_nothing_in_memory(
    person, server_env, monkeypatch
):
    """Backlog 60: the new option's record goes into the model it is branched from. When storing
    the option fails (planted, after the core made it), the model kept in memory must not hold
    it: the next change's model knows no option made from it."""
    import asyncio

    import api.history.changes as changes

    a = person("subject-a")
    p = create_project(a, "P")
    path = f"/projects/{p}/commands"
    main = a.ok("POST", path, json={"command": set_info("one")})["option"]
    account = a.ok("GET", "/me")["account"]
    models = a.client.app.state.services.models

    def known(sequence: int) -> list[str] | None:
        model = models.get((account, p, main), sequence)
        if model is None:
            return None
        answer: Any = asyncio.run(model._query("options"))
        return sorted(o["name"] for o in answer["branches"])

    assert known(1) == []

    async def fails(*_: Any, **__: Any) -> None:
        raise RuntimeError("planted")

    with monkeypatch.context() as planted:
        planted.setattr(changes.register, "write_all", fails)
        assert a("POST", f"/projects/{p}/options", json={"name": "Lost"}).status_code == 500
    assert known(1) is None
    a.ok("POST", path, json={"command": set_info("two")})
    assert known(2) == []
    assert len(a.ok("GET", f"/projects/{p}/options")["options"]) == 1

    # Stored, the option is in the model, which is kept again once the change is committed.
    a.ok("POST", f"/projects/{p}/options", json={"name": "Second"})
    assert known(2) == ["Second"]


def test_projects_delete_asks_for_the_name_and_removes_rows_and_files(person, server_env):
    import asyncio

    from api.jobs.worker import run_pending

    a = person("subject-a")
    keep = create_project(a, "Keep")
    gone = create_project(a, "Gone")
    for p in (keep, gone):
        a.ok("POST", f"/projects/{p}/commands", json={"command": set_info("named")})
        a.ok("POST", f"/projects/{p}/uploads?name=f.txt", content=b"data")
        a.ok("POST", f"/projects/{p}/export", json={})
    asyncio.run(run_pending(server_env.worker_settings()))
    wrong = a("DELETE", f"/projects/{gone}", json={"confirm_name": "gone"})
    assert wrong.status_code == 422
    assert wrong.json()["error"]["code"] == "name_does_not_match"
    a.ok("DELETE", f"/projects/{gone}", json={"confirm_name": "Gone"})
    assert a("GET", f"/projects/{gone}").status_code == 404
    for table in TABLES:
        left = server_env.admin(
            f"SELECT count(*) AS n FROM app.{table} WHERE project_id = $1::uuid", gone
        )
        kept = server_env.admin(
            f"SELECT count(*) AS n FROM app.{table} WHERE project_id = $1::uuid", keep
        )
        assert left[0]["n"] == 0, table
        assert kept[0]["n"] > 0, table
    files = [p.as_posix() for p in Path(server_env.storage).rglob("*") if p.is_file()]
    assert not [f for f in files if f"/projects/{gone}/" in f]
    assert [f for f in files if f"/projects/{keep}/" in f]
    events = server_env.admin(
        "SELECT event FROM app.audit_log WHERE project_id = $1::uuid ORDER BY event_id", gone
    )
    assert [e["event"] for e in events][0] == "project_created"
    assert [e["event"] for e in events][-1] == "project_deleted"


def test_v13_each_project_gets_the_next_number_of_its_account(person, server_env):
    """B0.13 V13 (R15): numbers count from 1 within each account, a deleted project's number is
    not given again, concurrent creations get different numbers, and the key stays the random
    identifier. Expected numbers: A's projects are its 1st, 2nd (deleted) and 3rd, so 1 and 3;
    B's is its 1st, so 1; the 10 concurrent ones are A's 4th to 13th, so 4 to 13 in some order.
    A barrier sends the 10 at the same moment (B0.26), so the counter's row lock is what keeps
    them apart."""
    import threading
    from concurrent.futures import ThreadPoolExecutor

    a, b = person("subject-a"), person("subject-b")
    a1 = a.ok("POST", "/projects", json={"name": "A one"})["project"]
    b1 = b.ok("POST", "/projects", json={"name": "B one"})["project"]
    assert (a1["project_number"], b1["project_number"]) == (1, 1)
    a2 = a.ok("POST", "/projects", json={"name": "A two"})["project"]
    assert a2["project_number"] == 2
    a.ok("DELETE", f"/projects/{a2['id']}", json={"confirm_name": "A two"})
    a3 = a.ok("POST", "/projects", json={"name": "A three"})["project"]
    assert a3["project_number"] == 3

    together = threading.Barrier(10, timeout=30)

    def make(n: int) -> dict[str, Any]:
        together.wait()
        made: dict[str, Any] = a.ok("POST", "/projects", json={"name": f"A at once {n}"})["project"]
        return made

    with ThreadPoolExecutor(10) as pool:
        made = list(pool.map(make, range(10)))
    numbers = sorted(p["project_number"] for p in made)
    assert numbers == list(range(4, 14)), numbers

    listed = {p["id"]: p["project_number"] for p in a.ok("GET", "/projects")["projects"]}
    assert listed == {p["id"]: p["project_number"] for p in [a1, a3, *made]}
    assert a.ok("GET", f"/projects/{a3['id']}")["project"]["project_number"] == 3
    assert [p["project_number"] for p in b.ok("GET", "/projects")["projects"]] == [1]

    keys = server_env.admin(
        "SELECT replace(project_id::text, '-', '') AS id, project_number FROM app.projects"
    )
    for p in [a1, b1, a3, *made]:
        assert len(p["id"]) == 32 and p["id"] != str(p["project_number"])
        assert {"id": p["id"], "project_number": p["project_number"]} in keys
    assert a("GET", "/projects/3").status_code == 404


class _Counting:
    """A test double of one core model: delegates every call to the real one, and counts the
    calls inside it at once (`most`), with a short sleep inside to widen the window."""

    guard = __import__("threading").Lock()

    def __init__(self, inner, pause=0.005):
        self._inner = inner
        self._pause = pause
        self.inside = 0
        self.most = 0
        self.calls = 0

    def __getattr__(self, name):
        import time

        method = getattr(self._inner, name)

        def call(*args):
            with self.guard:
                self.inside += 1
                self.calls += 1
                self.most = max(self.most, self.inside)
            try:
                time.sleep(self._pause)
                return method(*args)
            finally:
                with self.guard:
                    self.inside -= 1

        return call


def _with_texts(value: Any, texts: dict[str, dict[str, str]]) -> Any:
    """`value` with each text reference ({"text_id", "version"}) replaced by its text."""
    if isinstance(value, dict):
        if set(value) == {"text_id", "version"}:
            return texts[value["text_id"]][str(value["version"])]
        return {k: _with_texts(v, texts) for k, v in value.items()}
    if isinstance(value, list):
        return [_with_texts(v, texts) for v in value]
    return value


def test_v21_concurrent_applies_on_one_option_never_meet_in_the_core(
    person, server_env, monkeypatch
):
    """B0.13 V21 (R23): 20 applies sent at once on one option. The core never sees two calls on
    one model at once (the counter of every model's test double stays at most 1), and the final
    state hash equals the hash of the same 20 commands applied one by one, in the order the
    server stored them, to a fresh model of the same project and option in the real core. A
    barrier sends the 20 at the same moment (B0.26)."""
    import json
    import threading
    from concurrent.futures import ThreadPoolExecutor
    from types import SimpleNamespace

    import api.core

    real = api.core.core_py
    doubles: list[_Counting] = []

    def open_project(text):
        double = _Counting(real.Project.open(text))
        doubles.append(double)
        return double

    monkeypatch.setattr(
        api.core,
        "core_py",
        SimpleNamespace(Project=SimpleNamespace(open=open_project), check_layers=real.check_layers),
    )
    a = person("subject-a")
    project = create_project(a, "At once")

    together = threading.Barrier(20, timeout=30)

    def send(n: int) -> Any:
        together.wait()
        return a.ok("POST", f"/projects/{project}/commands", json={"command": set_info(f"n{n}")})

    with ThreadPoolExecutor(20) as pool:
        answers = list(pool.map(send, range(20)))
    assert sorted(x["sequence"] for x in answers) == list(range(1, 21))
    most = max(d.most for d in doubles)
    print(
        f"V21: {len(doubles)} models opened, {sum(d.calls for d in doubles)} core calls, "
        f"most at once on one model {most}; limit 1"
    )
    assert most <= 1

    state = a.ok("GET", f"/projects/{project}/state")
    entries = a.ok("GET", f"/projects/{project}/history")["entries"]
    assert [e["sequence"] for e in entries] == list(range(1, 21))
    one_by_one = real.Project.open(json.dumps({"project": project, "option": state["option"]}))
    # Since B0.14 a stored command holds each free text by reference (R14), and the server
    # keeps the texts in their own table (T12, D-139), so the command is made again as it was
    # sent, on the base the server made it on.
    texts: dict[str, dict[str, str]] = {}
    for row in server_env.admin(
        "SELECT text_id, version, text FROM app.texts WHERE project_id = $1::uuid", project
    ):
        texts.setdefault(row["text_id"], {})[str(row["version"])] = row["text"]
    for entry in entries:
        command = _with_texts(entry["command"], texts)
        request = {"command": command, "author": entry["author"], "time": entry["time"]}
        if "base" in entry:
            request["base"] = entry["base"]
        made = json.loads(one_by_one.apply(json.dumps(request)))["ok"]["entry"]
        # The texts and undo steps the core hands out with an entry are stored apart (T12).
        made = {k: v for k, v in made.items() if k not in ("texts", "stacks")}
        assert made == entry
    expected = str(one_by_one.state_hash())
    last = next(x for x in answers if x["sequence"] == 20)
    assert state["state_hash"] == expected
    assert last["state_hash"] == expected


def test_calls_on_one_model_wait_their_turn_and_calls_on_two_models_run_together():
    """Module `server.app` (R21, R23): `api.core.Model` calls are awaited and run on worker
    threads; two calls on one model never meet in the core, while calls on two models run at
    the same time. Each double sleeps 0.2 s inside a call, so two calls of one model would
    overlap if they were not serialised, and calls of the two models overlap when they are
    not blocked by one another (both doubles count at once through `everywhere`)."""
    import asyncio
    import threading

    from api.core import Model

    guard = threading.Lock()
    everywhere = {"inside": 0, "most": 0}

    class Inner:
        def __init__(self):
            self.inside = 0
            self.most = 0

        def state_hash(self):
            import time

            with guard:
                self.inside += 1
                self.most = max(self.most, self.inside)
                everywhere["inside"] += 1
                everywhere["most"] = max(everywhere["most"], everywhere["inside"])
            time.sleep(0.2)
            with guard:
                self.inside -= 1
                everywhere["inside"] -= 1
            return "h"

    x, y = Inner(), Inner()
    mx, my = Model(x, {}), Model(y, {})

    async def go():
        return await asyncio.gather(
            mx.state_hash(), mx.state_hash(), my.state_hash(), my.state_hash()
        )

    assert asyncio.run(go()) == ["h"] * 4
    assert (x.most, y.most) == (1, 1)
    assert everywhere["most"] == 2
