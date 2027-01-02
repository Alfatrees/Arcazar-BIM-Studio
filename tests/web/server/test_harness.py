"""The browser tests' server (B0.5 T9, D-048): development sign-in, the stand-in agent run, the
web application's addresses, and that the production server gains no development route."""

import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from server_kit import ROOT, ServerEnv, set_info
from web.server.harness import FIXTURES, build

pytestmark = pytest.mark.database


@pytest.fixture
def web(tmp_path: Path) -> Path:
    folder = tmp_path / "dist"
    (folder / "assets").mkdir(parents=True)
    (folder / "index.html").write_text("<!doctype html><title>app</title>", encoding="utf-8")
    (folder / "assets" / "core.wasm").write_bytes(b"\0asm\1\0\0\0")
    (folder / "gallery.html").write_text("<!doctype html><title>gallery</title>", "utf-8")
    return folder


@pytest.fixture
def harness(server_env: ServerEnv, web: Path) -> Iterator[Any]:
    with TestClient(build(server_env.settings(), server_env.issuer, web)) as client:
        yield client


def sign_in(client: Any, person: str) -> dict[str, str]:
    answer = client.post("/dev/sign-in", json={"person": person})
    assert answer.status_code == 200, answer.text
    return {"Authorization": f"Bearer {answer.json()['token']}"}


def test_sign_in_gives_a_token_the_real_server_accepts(harness: Any) -> None:
    ada, bo = sign_in(harness, "ada"), sign_in(harness, "bo")
    me_ada = harness.get("/api/v1/me", headers=ada).json()
    me_bo = harness.get("/api/v1/me", headers=bo).json()
    assert me_ada["email"] == "ada@test.invalid"
    assert me_ada["account"] != me_bo["account"], "each test person has an account of their own"
    assert harness.get("/api/v1/me").status_code == 401, "the server still needs a token"


def test_sign_in_refuses_a_malformed_person(harness: Any) -> None:
    for person in ["", "../x", "a" * 41]:
        answer = harness.post("/dev/sign-in", json={"person": person})
        assert answer.status_code == 422, person


RULE = "letters, digits, spaces and hyphens"


def test_sign_in_accepts_capitals_spaces_and_hyphens(harness: Any) -> None:
    # B0.18 R31, V22 (fault 7, D-119 item 5): a person's real name signs in.
    accounts: dict[str, str] = {}
    for person in ["Prakash", "Prakash Rai", "prakash-2", "a" * 40]:
        me = harness.get("/api/v1/me", headers=sign_in(harness, person))
        assert me.status_code == 200, (person, me.text)
        assert me.json()["name"] == person
        assert " " not in me.json()["email"], "the test address stays a valid address"
        accounts[person] = me.json()["account"]
    assert len(set(accounts.values())) == 4, "each test person has an account of their own"
    again = harness.get("/api/v1/me", headers=sign_in(harness, "Prakash Rai")).json()
    assert again["account"] == accounts["Prakash Rai"], "signing in again opens the same account"


def test_v17_a_new_name_that_differs_only_in_capitals_is_refused(
    server_env: ServerEnv, web: Path
) -> None:
    # B1.22 R38: also after a restart, when the name is known from the database alone.
    people = server_env.cluster.dsn(server_env.database)

    def program() -> TestClient:
        return TestClient(build(server_env.settings(), server_env.issuer, web, people=people))

    def refused(client: Any, person: str, known: str) -> None:
        answer = client.post("/dev/sign-in", json={"person": person})
        assert answer.status_code == 409, answer.text
        assert f'"{known}" is known here' in answer.json()["error"]["message"]

    with program() as client:
        headers = sign_in(client, "Asha")
        refused(client, "asha", "Asha")  # before her first call has made her account
        asha = client.get("/api/v1/me", headers=headers).json()["account"]
    with program() as client:
        refused(client, "ASHA", "Asha")
        again = client.get("/api/v1/me", headers=sign_in(client, "Asha")).json()
        assert again["account"] == asha


def test_v17_two_people_made_before_the_rule_both_reach_their_projects(
    server_env: ServerEnv, web: Path
) -> None:
    people = server_env.cluster.dsn(server_env.database)
    made = {}
    # A program of its own for each, without the names: as before this package.
    for person in ("Ravi", "ravi"):
        with TestClient(build(server_env.settings(), server_env.issuer, web)) as client:
            project = client.post(
                "/api/v1/projects", headers=sign_in(client, person), json={"name": f"Of {person}"}
            )
            made[person] = project.json()["project"]["id"]
    with TestClient(build(server_env.settings(), server_env.issuer, web, people=people)) as client:
        for person, project in made.items():
            listed = client.get("/api/v1/projects", headers=sign_in(client, person)).json()
            assert [p["id"] for p in listed["projects"]] == [project]
        assert client.post("/dev/sign-in", json={"person": "RAVI"}).status_code == 409


def test_sign_in_refusal_names_the_rule_and_the_character(harness: Any) -> None:
    for person, character in [("Prakash!", "!"), ("Rai/2", "/"), ("Ada_Lovelace", "_")]:
        answer = harness.post("/dev/sign-in", json={"person": person})
        assert answer.status_code == 422, person
        error = answer.json()["error"]
        assert error["code"] == "invalid_person"
        assert RULE in error["message"], error["message"]
        assert f'"{character}"' in error["message"], error["message"]


def test_sign_in_refusal_names_the_rule_for_spaces_and_length(harness: Any) -> None:
    for person, named in [
        (" Prakash", "A space at the start is not allowed."),
        ("Prakash ", "A space at the end is not allowed."),
        ("a" * 41, "This name has 41."),
        ("", "This name has 0."),
    ]:
        answer = harness.post("/dev/sign-in", json={"person": person})
        assert answer.status_code == 422, repr(person)
        message = answer.json()["error"]["message"]
        assert RULE in message, repr(person)
        assert named in message, (repr(person), message)


def test_projects_stay_in_their_account(harness: Any) -> None:
    ada, bo = sign_in(harness, "ada"), sign_in(harness, "bo")
    made = harness.post("/api/v1/projects", headers=ada, json={"name": "A1"}).json()
    project = made["project"]["id"]
    listed = harness.get("/api/v1/projects", headers=bo).json()["projects"]
    assert all(p["id"] != project for p in listed)
    assert harness.get(f"/api/v1/projects/{project}", headers=bo).status_code == 404


def test_agent_command_is_authored_by_a_run_of_the_person(harness: Any) -> None:
    ada = sign_in(harness, "ada")
    project = harness.post("/api/v1/projects", headers=ada, json={"name": "A1"}).json()["project"]
    first = harness.post(
        f"/api/v1/projects/{project['id']}/commands", headers=ada, json={"command": set_info("x")}
    ).json()
    answer = harness.post(
        "/dev/agent-command",
        headers=ada,
        json={"project": project["id"], "command": set_info("by the agent")},
    )
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert body["sequence"] == first["sequence"] + 1
    author = body["entry"]["author"]
    assert author["agent_run"] == body["agent_run"]
    assert author["person"] == first["entry"]["author"]["person"]
    history = harness.get(f"/api/v1/projects/{project['id']}/history", headers=ada).json()
    assert [e["author"].get("agent_run") for e in history["entries"]] == [None, body["agent_run"]]
    state = harness.get(f"/api/v1/projects/{project['id']}/state", headers=ada).json()
    assert state["state_hash"] == body["state_hash"]
    # The server's own route goes on from the agent's entry.
    after = harness.post(
        f"/api/v1/projects/{project['id']}/commands", headers=ada, json={"command": set_info("y")}
    ).json()
    assert after["sequence"] == body["sequence"] + 1


def test_a_late_undo_never_undoes_the_agents_change(harness: Any) -> None:
    # B0.5 review, finding 3: the person's undo names their own command; an agent's command
    # came after it, so the server refuses and the agent's change stays in effect.
    ada = sign_in(harness, "ada")
    project = harness.post("/api/v1/projects", headers=ada, json={"name": "A1"}).json()["project"]
    base = f"/api/v1/projects/{project['id']}"
    mine = harness.post(f"{base}/commands", headers=ada, json={"command": set_info("mine")}).json()
    agent = harness.post(
        "/dev/agent-command",
        headers=ada,
        json={"project": project["id"], "command": set_info("by the agent")},
    ).json()
    undo = harness.post(f"{base}/undo", headers=ada, json={"target": mine["sequence"]})
    assert undo.status_code == 409, undo.text
    assert undo.json()["error"]["code"] == "undo_conflict"
    state = harness.get(f"{base}/state", headers=ada).json()
    assert state["sequence"] == agent["sequence"]
    assert state["state_hash"] == agent["state_hash"]


def test_an_undo_that_names_the_agents_change_takes_it_back(harness: Any) -> None:
    # D-134: undo steps back through the branch, whoever made the change. Once the person has
    # seen the agent's change, an undo naming it takes it back, and the next takes back the
    # person's own.
    import core_py

    ada = sign_in(harness, "ada")
    project = harness.post("/api/v1/projects", headers=ada, json={"name": "A1"}).json()["project"]
    base = f"/api/v1/projects/{project['id']}"
    mine = harness.post(f"{base}/commands", headers=ada, json={"command": set_info("mine")}).json()
    agent = harness.post(
        "/dev/agent-command",
        headers=ada,
        json={"project": project["id"], "command": set_info("by the agent")},
    ).json()

    def name_now() -> str:
        state = harness.get(f"{base}/state", headers=ada).json()
        model = core_py.Project.open(
            json.dumps(
                {
                    "project": project["id"],
                    "option": state["option"],
                    "saved_state": state["saved_state"],
                    "entries": state["entries"],
                }
            )
        )
        return str(json.loads(model.query(json.dumps({"name": "project"})))["ok"]["name"])

    undo = harness.post(f"{base}/undo", headers=ada, json={"target": agent["sequence"]})
    assert undo.status_code == 200, undo.text
    assert name_now() == "mine"
    undo = harness.post(f"{base}/undo", headers=ada, json={"target": mine["sequence"]})
    assert undo.status_code == 200, undo.text
    # Before any `project.set_info` the model's project has no name (`Project::default`,
    # `crates/core-model/src/object.rs`); the server keeps "A1" on its own row.
    assert name_now() == ""


def test_agent_command_needs_sign_in_and_the_right_account(harness: Any) -> None:
    ada, bo = sign_in(harness, "ada"), sign_in(harness, "bo")
    project = harness.post("/api/v1/projects", headers=ada, json={"name": "A1"}).json()["project"]
    body = {"project": project["id"], "command": set_info("x")}
    assert harness.post("/dev/agent-command", json=body).status_code == 401
    assert harness.post("/dev/agent-command", headers=bo, json=body).status_code == 404
    bad = {"project": project["id"], "command": {"name": "no.such", "version": 1, "args": {}}}
    refused = harness.post("/dev/agent-command", headers=ada, json=bad)
    assert refused.status_code == 422
    assert refused.json()["error"]["code"] == "UnknownCommand"


def test_the_web_application_is_served_with_its_own_addresses(harness: Any) -> None:
    assert "app" in harness.get("/").text
    assert "app" in harness.get("/projects/0123456789abcdef0123456789abcdef").text
    assert "gallery" in harness.get("/gallery.html").text
    wasm = harness.get("/assets/core.wasm")
    assert wasm.headers["content-type"] == "application/wasm"
    assert harness.get("/assets/missing.js").status_code == 404
    assert harness.get("/..%2f..%2fpyproject.toml").status_code == 404


def test_the_production_server_has_no_development_route() -> None:
    source = ROOT / "services" / "api" / "src"
    for path in source.rglob("*.py"):
        text = path.read_text(encoding="utf-8")
        assert "/dev/" not in text, f"{path} names a development route"


# --- Prepared models (D-131 item 5) ---------------------------------------------------------------


def _with_texts(value: Any, texts: dict[str, dict[str, str]]) -> Any:
    """`value` with each text reference ({"text_id", "version"}) replaced by its text."""
    if isinstance(value, dict):
        if set(value) == {"text_id", "version"}:
            return texts[value["text_id"]][str(value["version"])]
        return {k: _with_texts(v, texts) for k, v in value.items()}
    if isinstance(value, list):
        return [_with_texts(v, texts) for v in value]
    return value


def test_a_prepared_model_is_a_project_of_the_person_made_by_its_commands(harness: Any) -> None:
    ada, bo = sign_in(harness, "ada"), sign_in(harness, "bo")
    answer = harness.post("/dev/fixture", headers=ada, json={"fixture": "block"})
    assert answer.status_code == 200, answer.text
    project = answer.json()["project"]
    saved = json.loads((FIXTURES / "block.json").read_text(encoding="utf-8"))
    history = harness.get(f"/api/v1/projects/{project}/history", headers=ada).json()
    # Since B0.14 a stored command holds each free text by reference (R14), and the server
    # keeps the texts apart, handing them to the page beside the saved state (T12, D-139), so
    # they are put back to compare.
    state = harness.get(f"/api/v1/projects/{project}/state", headers=ada).json()
    texts = state["saved_state"]["texts"]["texts"]
    stored = [_with_texts(e["command"], texts) for e in history["entries"]]
    assert stored == saved["commands"]
    authors = [e["author"] for e in history["entries"]]
    assert len({a["person"] for a in authors}) == 1, "one person made it"
    assert all(a.get("agent_run") is None for a in authors), "no agent made it"
    assert harness.get(f"/api/v1/projects/{project}/state", headers=bo).status_code == 404


def test_every_prepared_model_is_accepted_by_the_core(harness: Any) -> None:
    files = sorted(FIXTURES.glob("*.json"))
    assert len(files) >= 5, files
    for path in files:
        saved = json.loads(path.read_text(encoding="utf-8"))
        assert set(saved) == {"name", "about", "commands"}, path.name
        assert len(saved["about"].strip()) > 20, f"{path.name}: say where it came from"
        who = sign_in(harness, f"f-{path.stem}"[:40])
        answer = harness.post("/dev/fixture", headers=who, json={"fixture": path.stem})
        assert answer.status_code == 200, (path.name, answer.text)
        history = harness.get(
            f"/api/v1/projects/{answer.json()['project']}/history", headers=who
        ).json()
        assert len(history["entries"]) == len(saved["commands"]), path.name


def test_a_prepared_model_needs_sign_in_and_a_known_name(harness: Any) -> None:
    ada = sign_in(harness, "ada")
    assert harness.post("/dev/fixture", json={"fixture": "empty"}).status_code == 401
    for name in ["no-such", "../empty", "Empty", ""]:
        refused = harness.post("/dev/fixture", headers=ada, json={"fixture": name})
        assert refused.status_code == 404, name
        assert refused.json()["error"]["code"] == "no_fixture", name


def test_faults_are_planted_in_a_throw_away_database_only(harness: Any) -> None:
    """B0.9: `just run` keeps a person's own projects, so no fault can be planted there."""
    answer = harness.post("/dev/planted", headers=sign_in(harness, "ada"), json={"faults": [1]})
    assert answer.status_code == 404
    assert answer.json()["error"]["code"] == "no_faults"


def test_the_local_program_asks_for_the_audits_that_are_due(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """B0.9, found in the try-out: only a deployment's worker asked, so on this computer the
    self-audit never looked by itself after a pause."""
    from api.jobs import worker
    from web.server import harness as program

    done: list[str] = []

    class Enough(BaseException):
        pass

    async def due(_: Any) -> None:
        done.append("due")

    async def jobs(_: Any) -> int:
        done.append("jobs")
        raise Enough

    monkeypatch.setattr(worker, "ask_what_is_due", due)
    monkeypatch.setattr(worker, "run_pending", jobs)
    with pytest.raises(Enough):
        program.run_jobs(None)
    assert done == ["due", "jobs"]
