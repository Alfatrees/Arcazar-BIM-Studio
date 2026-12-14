"""The browser tests' server (B0.5 T9, D-048): development sign-in, the stand-in agent run, the
web application's addresses, and that the production server gains no development route."""

from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from server_kit import ROOT, ServerEnv, set_info
from web.server.harness import build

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
