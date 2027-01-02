"""B1.22: the edition, the one person of this computer, the guard and the real start (V4, V5, V6,
V7 and V10, as far as no window is needed)."""

import asyncio
import json
import os
import re
import secrets
import signal
import socket
import subprocess
import sys
import time
from collections.abc import Iterator
from dataclasses import replace
from pathlib import Path
from typing import Any

import httpx
import pytest
from agent_kit import ATTACH, F2
from api import guard
from api.auth import this_computer
from api.auth.this_computer import ThisComputer, make_code
from api.config import ConfigError, Settings, forwarded_address
from api.errors import ApiError
from api.guard import Guard
from api.pages import with_pages
from api.web import create_app

ROOT = Path(__file__).resolve().parents[2]
SECRET = secrets.token_bytes(32)
PLAIN = Settings(
    database_url="postgresql://u@127.0.0.1:5432/d",
    issuer="i",
    audience="a",
    jwks_url="",
    storage="local:x",
)


def person(kept: dict[str, Any] | None = None) -> ThisComputer:
    place = {"person": kept}
    return ThisComputer(SECRET, lambda: place["person"], lambda p: place.update(person=p))


# V4: the edition.


def test_v4_own_plan_is_refused_in_the_desktop_edition_however_it_is_asked_for() -> None:
    with pytest.raises(ConfigError, match="does not offer"):
        replace(PLAIN, edition="desktop", ai_provider="claude-code")
    with pytest.raises(ConfigError, match="own computer only"):
        replace(PLAIN, edition="hosted", ai_provider="claude-code")
    assert replace(PLAIN, edition="development", ai_provider="claude-code").own_computer
    with pytest.raises(ConfigError, match="edition"):
        replace(PLAIN, edition="other")


def test_v4_a_server_that_reads_its_environment_is_hosted() -> None:
    made = Settings.from_env(
        {
            "ARCAZAR_DATABASE_URL": PLAIN.database_url,
            "ARCAZAR_STORAGE": "s3:bucket",
            "ARCAZAR_ISSUER": "i",
            "ARCAZAR_AUDIENCE": "a",
            "ARCAZAR_JWKS_URL": "https://example.invalid/jwks",
        }
    )
    assert made.edition == "hosted" and not made.own_computer


def test_v4_only_the_desktop_edition_has_the_person_of_its_computer() -> None:
    for settings, who in ((PLAIN, person()), (replace(PLAIN, edition="desktop"), None)):
        with pytest.raises(ConfigError, match="only the desktop edition"):
            create_app(settings, this_computer=who)


# V6: the one-time code.


def refused(here: ThisComputer, code: str, name: str | None = None) -> str:
    with pytest.raises(ApiError) as error:
        here.token(code, name)
    return error.value.code


def test_v6_a_code_works_once_and_for_thirty_seconds() -> None:
    here = person({"subject": "s", "name": "Asha"})
    code = make_code(SECRET)
    assert here.token(code, None)
    assert refused(here, code) == "server.accounts.code_refused"
    assert here.token(make_code(SECRET, time.time() - 29), None)
    for bad in (
        make_code(SECRET, time.time() - 31),
        make_code(SECRET, time.time() + 32),
        make_code(secrets.token_bytes(32)),
        code[:-1] + ("0" if code[-1] != "0" else "1"),
        "",
        "..",
        "a.b.c",
        "é.1.é",
    ):
        assert refused(here, bad) == "server.accounts.code_refused"


def test_v5_the_first_start_asks_for_the_name_and_keeps_it() -> None:
    here = person()
    code = make_code(SECRET)
    assert refused(here, code) == "server.accounts.name_needed"
    for bad in ("", "   ", "a" * 41, "a\nb"):
        assert refused(here, code, bad) == "server.accounts.bad_name"
    assert here.token(code, " प्रकाश ") and here.name == "प्रकाश"
    # A later window does not change it, and the identity is not the name.
    assert here.token(make_code(SECRET), "Other") and here.name == "प्रकाश"
    assert here.rename("a" * 40) == "a" * 40
    kept = here._read() or {}
    assert re.fullmatch("[0-9a-f]{32}", kept["subject"])


# V6: the guard.


async def told(scope: Any, receive: Any, send: Any) -> None:
    await send({"type": "http.response.start", "status": 200, "headers": []})
    await send({"type": "http.response.body", "body": b"ours"})


def asked(wall: Guard, **headers: str) -> int:
    async def go() -> httpx.Response:
        transport = httpx.ASGITransport(app=wall)  # type: ignore[arg-type]
        async with httpx.AsyncClient(transport=transport, base_url="http://127.0.0.1:5") as client:
            return await client.get("/x", headers=headers)

    answer = asyncio.run(go())
    assert answer.headers["content-security-policy"] == guard.POLICY
    assert answer.headers["x-frame-options"] == "DENY"
    if answer.status_code != 200:
        assert answer.json()["error"]["code"] == "server.app.wrong_caller"
    return answer.status_code


def test_v6_the_guard_serves_our_own_address_alone() -> None:
    wall = Guard(told, 5)
    assert asked(wall) == 200
    assert asked(wall, origin="http://127.0.0.1:5") == 200
    for host in ("localhost:5", "127.0.0.1", "127.0.0.1:6", "evil.example", "127.0.0.1:5.evil.x"):
        assert asked(wall, host=host) == 403
    for origin in ("null", "https://127.0.0.1:5", "http://evil.example", "http://127.0.0.1:50"):
        assert asked(wall, origin=origin) == 403


def test_v6_the_forwarded_address_of_development() -> None:
    one = "https://a-4173.app.github.dev"
    assert forwarded_address({"ARCAZAR_FORWARDED_ADDRESS": one}) == one
    assert forwarded_address({}) == ""
    for bad in ("a.example.com", "http://a.example.com", one + "/", one + " b"):
        with pytest.raises(ConfigError, match="ARCAZAR_FORWARDED_ADDRESS"):
            forwarded_address({"ARCAZAR_FORWARDED_ADDRESS": bad})
    wall = Guard(told, 5, ("127.0.0.1", "localhost"), one)
    assert asked(wall, host="a-4173.app.github.dev", origin=one) == 200
    assert asked(wall, host="localhost:5", origin=one) == 200
    for other in ("https://b-4173.app.github.dev", one + ".evil.example", "http" + one[5:]):
        assert asked(wall, origin=other) == 403
        assert asked(wall, host=other.partition("://")[2] + "x") == 403


def test_the_desktop_start_never_reads_the_forwarded_address() -> None:
    source = (ROOT / "services/api/src/api/desktop.py").read_text(encoding="utf-8")
    assert "forwarded" not in source.lower() and "from_env" not in source


def test_the_pages_are_ours_and_nothing_beside_them(tmp_path: Path) -> None:
    (tmp_path / "dist/assets").mkdir(parents=True)
    (tmp_path / "dist/index.html").write_text("the page", encoding="utf-8")
    (tmp_path / "dist/assets/a-1.wasm").write_bytes(b"\0asm")
    (tmp_path / "secret.txt").write_text("no", encoding="utf-8")

    async def go() -> None:
        transport = httpx.ASGITransport(app=with_pages(told, tmp_path / "dist"))  # type: ignore[arg-type]
        async with httpx.AsyncClient(transport=transport, base_url="http://h") as client:
            for path in ("/", "/projects/1"):
                answer = await client.get(path)
                assert answer.text == "the page" and answer.headers["cache-control"] == "no-cache"
            held = await client.get("/assets/a-1.wasm")
            assert held.headers["content-type"] == "application/wasm"
            assert "immutable" in held.headers["cache-control"]
            for path in ("/%2e%2e/secret.txt", "/x.js", "/dev/sign-in", "/assets/b.js"):
                assert (await client.get(path)).status_code == 404
            # Another computer on the network, and another place on this one, as Windows names them.
            for path in ("/%5C%5Chost%5Cshare%5Cx.png", "/C:%5Cx.png", "//host/share/x.png"):
                assert (await client.get(path)).status_code == 404
            assert (await client.post("/dev/sign-in")).status_code == 405
            assert (await client.get("/api/x")).text == "ours"

    asyncio.run(go())


# The real start.


class Started:
    """`python -m api.desktop`, started as the shell starts it."""

    def __init__(
        self, data: Path, resources: Path, secret: bytes = SECRET, more: tuple[str, ...] = ()
    ) -> None:
        self.secret = secret
        self.process = subprocess.Popen(
            [sys.executable, "-m", "api.desktop", "--data", str(data), *more],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            env={**os.environ, "ARCAZAR_RESOURCES": str(resources)},
        )
        assert self.process.stdin is not None
        self.process.stdin.write(secret.hex().encode() + b"\n")
        self.process.stdin.flush()

    def until(self, state: str) -> list[dict[str, Any]]:
        assert self.process.stdout is not None
        said: list[dict[str, Any]] = []
        for line in self.process.stdout:
            said.append(json.loads(line))
            if said[-1]["state"] in (state, "failed"):
                break
        return said

    def close(self) -> int:
        assert self.process.stdin is not None and self.process.stdout is not None
        self.process.stdin.close()
        code = self.process.wait(20)
        self.process.stdout.close()
        return code


@pytest.fixture
def place(tmp_path: Path) -> Iterator[tuple[Path, Path]]:
    """A data folder, not yet made, and a packed folder with our own files and a small page."""
    resources = tmp_path / "program" / "resources"
    (resources / "apps/web/dist").mkdir(parents=True)
    (resources / "apps/web/dist/index.html").write_text("the page", encoding="utf-8")
    for name in ("packs", "infra"):
        (resources / name).symlink_to(ROOT / name, target_is_directory=True)
    yield tmp_path / "my projects प", resources


def signed_in(started: Started, address: str, name: str | None = None) -> httpx.Client:
    client = httpx.Client(base_url=address, timeout=30)
    answer = client.post(
        "/api/v1/desktop/session", json={"code": make_code(started.secret), "name": name}
    )
    assert answer.status_code == 200, answer.text
    client.headers["authorization"] = f"Bearer {answer.json()['token']}"
    return client


@pytest.mark.database
def test_v4_v5_v6_the_first_start_the_next_one_and_what_is_left(place: tuple[Path, Path]) -> None:
    data, resources = place
    started = Started(data, resources)
    try:
        said = started.until("ready")
        assert [s["state"] for s in said] == ["making", "database", "tables", "server", "ready"]
        address = said[-1]["address"]
        assert re.fullmatch(r"http://127\.0\.0\.1:\d+", address)
        nobody = httpx.Client(base_url=address)
        assert nobody.get("/").text == "the page"
        assert nobody.get("/api/v1/me").status_code == 401
        assert nobody.get("/api/v1/me", headers={"host": "evil.example"}).status_code == 403
        # Six of the development addresses, and none of them is here.
        for name in ("sign-in", "agent-command", "fixture", "planted", "no-model", "modules-off"):
            assert nobody.get(f"/dev/{name}").status_code == 404
            assert nobody.get(f"/api/v1/dev/{name}").status_code == 401
        client = signed_in(started, address, "प्रकाश")
        assert client.get("/api/v1/me").json()["name"] == "प्रकाश"
        assert client.get("/api/v1/agent/models").status_code in (200, 404)
        assert client.get("/api/v1/switches").json()["edition"] == "desktop"
        here = client.get("/api/v1/desktop/computer").json()
        assert (here["folder"], here["address"], here["version"]) == (str(data), address, None)
        assert here["bytes"] > 10_000_000 and here["free"] > 0
        assert nobody.get("/api/v1/desktop/computer").status_code == 401
        made = client.post("/api/v1/projects", json={"name": "House"})
        assert made.status_code == 201
        assert client.put("/api/v1/desktop/person", json={"name": "P" * 41}).status_code == 422
        assert client.put("/api/v1/desktop/person", json={"name": "Asha"}).status_code == 200
        token = client.headers["authorization"].split()[1]
        listed = subprocess.run(["ps", "-eo", "args"], capture_output=True, text=True, check=True)
    finally:
        assert started.close() == 0
    # A second start keeps the address, the person and the work.
    again = Started(data, resources)
    try:
        assert again.until("ready")[-1]["address"] == address
        client = signed_in(again, address)
        assert client.get("/api/v1/me").json()["name"] == "Asha"
        assert [p["name"] for p in client.get("/api/v1/projects").json()["projects"]] == ["House"]
    finally:
        assert again.close() == 0
    # Nothing that signs a person in, and no password, is in a log or in the list of programs.
    kept = json.loads((data / "settings.json").read_text(encoding="utf-8"))
    hidden = [SECRET.hex(), token, *kept["passwords"].values()]
    for file in data.rglob("*"):
        if file.is_file() and file.name != "settings.json":
            content = file.read_bytes()
            assert not any(h.encode() in content for h in hidden), file
    assert not any(h in listed.stdout for h in hidden)
    assert not (data / "pgdata/postmaster.pid").exists()


@pytest.mark.database
def test_v7_a_taken_address_is_said_and_is_the_same_once_free(place: tuple[Path, Path]) -> None:
    data, resources = place
    started = Started(data, resources)
    address = started.until("ready")[-1]["address"]
    assert started.close() == 0
    with socket.socket() as other:
        other.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        other.bind(("127.0.0.1", int(address.rsplit(":", 1)[1])))
        other.listen()
        late = Started(data, resources)
        said = late.until("ready")
        assert said[-1]["code"] == "infra.desktop.port_taken"
        assert "Your work is safe" in said[-1]["message"]
        assert late.close() == 3
    again = Started(data, resources)
    assert again.until("ready")[-1]["address"] == address
    assert again.close() == 0


@pytest.mark.database
def test_v10_the_database_is_started_again_when_it_ends_by_itself(place: tuple[Path, Path]) -> None:
    data, resources = place
    started = Started(data, resources)
    try:
        client = signed_in(started, started.until("ready")[-1]["address"], "Asha")
        assert client.post("/api/v1/projects", json={"name": "House"}).status_code == 201
        ended = int((data / "pgdata/postmaster.pid").read_text().splitlines()[0])
        os.kill(ended, signal.SIGKILL)
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            answer = client.get("/api/v1/projects")
            if answer.status_code == 200:
                break
            time.sleep(0.2)
        # The same token goes on.
        assert [p["name"] for p in answer.json()["projects"]] == ["House"]
    finally:
        assert started.close() == 0


@pytest.mark.database
def test_v10_a_database_that_cannot_keep_its_port_ends_the_server(
    place: tuple[Path, Path],
) -> None:
    """The server's own address of it would be the old one for ever; the shell starts it anew."""
    data, resources = place
    started = Started(data, resources)
    started.until("ready")
    first = (data / "pgdata/postmaster.pid").read_text().splitlines()
    with socket.socket() as other:
        os.kill(int(first[0]), signal.SIGKILL)
        deadline = time.monotonic() + 10
        while True:
            try:
                other.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                other.bind(("127.0.0.1", int(first[3])))
                other.listen()
                break
            except OSError:
                assert time.monotonic() < deadline
                time.sleep(0.01)
        assert started.process.wait(40) == 3
    again = Started(data, resources)
    assert again.until("ready")[-1]["state"] == "ready"
    assert again.close() == 0


@pytest.mark.database
def test_v10_a_job_that_the_closing_cut_is_taken_up_at_once(place: tuple[Path, Path]) -> None:
    from localdb import _sql
    from localdb.folder import Folder

    data, resources = place
    started = Started(data, resources)
    client = signed_in(started, started.until("ready")[-1]["address"], "Asha")
    project = client.post("/api/v1/projects", json={"name": "House"}).json()["project"]["id"]
    client.post(f"/api/v1/projects/{project}/commands", json={"command": F2}).raise_for_status()
    client.post(f"/api/v1/projects/{project}/commands", json={"command": ATTACH}).raise_for_status()
    client.post(f"/api/v1/projects/{project}/reports", json={}).raise_for_status()
    assert started.close() == 0
    # As it stands when the time of the closing was over before the job was done.
    folder = Folder(data)
    folder.start()
    _sql(
        folder.dsn(),
        "UPDATE app.jobs SET state = 'running', attempts = 1, finished_at = NULL,"
        " lease_until = clock_timestamp() + interval '1 hour' WHERE kind = 'report'",
    )
    folder.stop()
    again = Started(data, resources)
    try:
        client = signed_in(again, again.until("ready")[-1]["address"])
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            report = client.get(f"/api/v1/projects/{project}/reports").json()["reports"][0]
            if report["state"] in ("done", "failed"):
                break
            time.sleep(0.2)
        assert report["state"] == "done", report
    finally:
        assert again.close() == 0


def test_a_start_without_its_secret_and_a_bad_place_are_said(
    place: tuple[Path, Path], tmp_path: Path
) -> None:
    data, resources = place
    short = Started(data, resources, secret=b"short")
    assert short.until("ready")[-1]["state"] == "failed"
    assert short.close() == 3 and not data.exists()
    (tmp_path / "full").mkdir()
    (tmp_path / "full/letter.txt").write_text("mine", encoding="utf-8")
    bad = Started(tmp_path / "full", resources)
    assert bad.until("ready")[-1]["code"] == "infra.localdb.bad_place"
    assert bad.close() == 3
    asked_of = subprocess.run(
        [sys.executable, "-m", "api.desktop", "--place", str(tmp_path / "program" / "x")],
        capture_output=True,
        text=True,
        env={**os.environ, "ARCAZAR_RESOURCES": str(resources)},
        check=True,
    )
    assert "folder of the program" in json.loads(asked_of.stdout)["faults"][0]


def test_v5_a_folder_that_was_moved_is_never_made_anew(place: tuple[Path, Path]) -> None:
    data, resources = place
    started = Started(data, resources, more=("--kept",))
    said = started.until("ready")[-1]
    assert said["code"] == "infra.localdb.folder_gone" and str(data) in said["message"]
    assert started.close() == 3 and not data.exists()


@pytest.mark.database
def test_v5_a_first_start_that_fails_leaves_its_reason_in_the_log(
    place: tuple[Path, Path], monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    data, resources = place
    monkeypatch.setenv("ARCAZAR_PG_BIN", str(tmp_path))
    started = Started(data, resources)
    assert started.until("ready")[-1]["state"] == "failed"
    assert started.close() == 3
    assert (data / "logs/server.log").stat().st_size > 0


@pytest.mark.database
def test_v5_a_broken_database_is_said_in_words(place: tuple[Path, Path]) -> None:
    data, resources = place
    first = Started(data, resources)
    first.until("ready")
    assert first.close() == 0
    kept = (data / "pgdata/PG_VERSION").rename(data / "pgdata/PG_VERSION.away")
    broken = Started(data, resources)
    said = broken.until("ready")[-1]
    assert said["code"] == "infra.desktop.cannot_start"
    for words in ("the database did not start", str(data), "do not delete it", "Try again"):
        assert words in said["message"]
    assert broken.close() == 3
    assert "did not start" in (data / "logs/server.log").read_text(encoding="utf-8")
    kept.rename(data / "pgdata/PG_VERSION")
    again = Started(data, resources)
    assert again.until("ready")[-1]["state"] == "ready"
    assert again.close() == 0


def test_the_name_rule_is_the_one_shown() -> None:
    assert "1 to 40" in this_computer.NAME_RULE
