"""B1.22 V11: the copy of a person's present projects into a new data folder (`localdb.present`)."""

import base64
import hashlib
import json
import secrets
from collections.abc import Iterator
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest
from api.auth.this_computer import ThisComputer, make_code
from api.desktop import settings_of
from api.gateway import keys
from localdb import Local, _sql
from localdb.folder import FREE_BYTES, Disk, Folder, FolderError
from localdb.present import Person, copy_from, present_home
from provider_kit import KEY
from server_kit import Caller, create_project, set_info

ISSUER, AUDIENCE = "https://issuer.invalid", "arcazar"
SEAL = base64.b64encode(secrets.token_bytes(32)).decode()
# Three persons: how many projects, and how many options beside the first of each.
PERSONS = {"Asha": (2, 2), "प्रकाश": (3, 1), "Ravi": (1, 1)}


def _client(settings: Any, **more: Any) -> Any:
    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - tests drive the HTTP layer

    return TestClient(create_app(settings, **more))


@pytest.fixture(scope="module")
def old(tmp_path_factory: pytest.TempPathFactory) -> Iterator[tuple[Path, dict[str, Any]]]:
    """An earlier data folder: 3 persons, 12 options, 20 uploads, a sealed key; and its states."""
    from api.auth.local_issuer import LocalIssuer

    db = Local(tmp_path_factory.mktemp("earlier") / "data")
    db.init()
    issuer = LocalIssuer(ISSUER, AUDIENCE)
    states: dict[str, Any] = {}
    uploads = 0
    settings = replace(db.settings(ISSUER, AUDIENCE), seal_key=SEAL)
    try:
        with _client(settings, key_source=issuer.key_source()) as client:
            for name, (projects, branches) in PERSONS.items():
                token = issuer.token(name, email="x@example.org", name=name)
                a = Caller(client, token)
                for n in range(projects):
                    project = create_project(a, f"{name} {n}")
                    a.ok("POST", f"/projects/{project}/commands", json={"command": set_info("X")})
                    options = a.ok("GET", f"/projects/{project}/options")["options"]
                    if n < branches:
                        made = a.ok("POST", f"/projects/{project}/options", json={"name": "Two"})
                        options.append(made["option"])
                    if name == "Asha" and n == 0:
                        for more in ("Three", "Four"):
                            made = a.ok("POST", f"/projects/{project}/options", json={"name": more})
                            options.append(made["option"])
                    for _ in range(4 if uploads < 12 else 3):
                        if uploads < 20:
                            a.ok(
                                "POST",
                                f"/projects/{project}/uploads?name=f{uploads}.txt",
                                content=f"data {uploads}".encode(),
                            )
                            uploads += 1
                    states.setdefault(name, {})[project] = _states(a, project, options)
                if name == "Asha":
                    with pytest.MonkeyPatch.context() as no_network:
                        no_network.setattr(keys, "_tested", _good)
                        a.ok("PUT", "/ai/keys/anthropic", json={"key": KEY})
    finally:
        db.stop()
    assert sum(len(o) for p in states.values() for o in p.values()) == 12 and uploads == 20
    yield db.home, states


async def _good(settings: Any, key: str) -> str:
    return "ok"


def _states(a: Caller, project: str, options: list[dict[str, Any]]) -> dict[str, str]:
    return {
        o["id"]: a.ok("GET", f"/projects/{project}/state?option={o['id']}")["state_hash"]
        for o in options
    }


def _sums(folder: Path) -> dict[str, str]:
    return {
        p.relative_to(folder).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in folder.rglob("*")
        if p.is_file()
    }


@pytest.fixture
def new(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[Folder]:
    import localdb.folder

    good = Disk("fixed", "NTFS", 20 * FREE_BYTES)
    monkeypatch.setattr(localdb.folder, "disk_of", lambda _: good)
    monkeypatch.setattr("localdb.present.disk_of", lambda _: good)
    made = Folder(tmp_path / "Arcazar परीक्षा")
    yield made
    made.stop()


def _named(name: str) -> Any:
    return lambda found: next(p.user for p in found if p.name == name)


@pytest.mark.database
def test_v11_the_copy_holds_everything_and_the_old_folder_is_as_it_was(
    old: tuple[Path, dict[str, Any]], new: Folder, monkeypatch: pytest.MonkeyPatch
) -> None:
    home, states = old
    before, shown, steps = _sums(home), [], []

    def choose(found: list[Person]) -> str | None:
        shown.extend((p.name, p.projects) for p in found)
        chosen: str = _named("Asha")(found)
        return chosen

    assert copy_from(new, home, choose, steps.append)
    assert shown == [("प्रकाश", 3), ("Asha", 2), ("Ravi", 1)] and steps == ["copying"]
    assert _sums(home) == before
    new.open(steps.append)
    assert steps[1:] == ["database", "tables"] and new.durable() == []
    # Every option of every person, and every file, as they were.
    files = {k.removeprefix("files/"): v for k, v in before.items() if k.startswith("files/")}
    assert files and _sums(new.files) == files
    for row in _sql(new.dsn(), "SELECT storage_path, checksum FROM app.uploads"):
        assert files[row["storage_path"]] == row["checksum"].removeprefix("sha256:")
    # The person of this computer signs in as always, sees their own projects, and no others.
    monkeypatch.setattr("localdb.seal_key", lambda: SEAL)
    secret = secrets.token_bytes(32)
    here = ThisComputer(secret, lambda: new.read("person"), lambda p: new.change(person=p))
    settings = settings_of(new, 47000)
    with _client(settings, this_computer=here) as client:
        signed = client.post("/api/v1/desktop/session", json={"code": make_code(secret)}).json()
        assert signed["name"] == "Asha"
        a = Caller(client, signed["token"])
        listed = {p["id"] for p in a.ok("GET", "/projects")["projects"]}
        assert listed == set(states["Asha"])
        for project, options in states["Asha"].items():
            assert _states(a, project, [{"id": o} for o in options]) == options
        assert a("GET", f"/projects/{next(iter(states['Ravi']))}/state").status_code == 404
        account = a.ok("GET", "/me")["account"]
        opened = client.portal.call(_key, client.app, settings, account)
        assert opened == KEY


async def _key(app: Any, settings: Any, account: str) -> str:
    async with app.state.services.db.tx(account, None) as c:
        return await keys.read(c, settings, account, "anthropic")


@pytest.mark.database
def test_v11_a_copy_that_is_not_wanted_or_cut_leaves_nothing(
    old: tuple[Path, dict[str, Any]], new: Folder, monkeypatch: pytest.MonkeyPatch
) -> None:
    assert not copy_from(new, old[0], lambda _: None)
    assert not copy_from(new, old[0], lambda _: "")
    with pytest.raises(FolderError, match="not among those"):
        copy_from(new, old[0], lambda _: "0" * 32)

    def switched_off(_: list[Person]) -> str:
        raise KeyboardInterrupt

    with pytest.raises(KeyboardInterrupt):
        copy_from(new, old[0], switched_off)
    with monkeypatch.context() as nobody:
        nobody.setattr("localdb.present.persons", lambda _: [])
        with pytest.raises(FolderError, match="holds no project yet"):
            copy_from(new, old[0], lambda _: None)
    assert not new.made() and not new.data.exists() and not new.files.exists()
    # The folder can still be the one of an ordinary first start, and is then not copied over.
    new.open()
    with pytest.raises(FolderError, match="already holds projects"):
        copy_from(new, old[0], _named("Ravi"))
    assert new.durable() == []


@pytest.mark.database
def test_v11_a_running_or_foreign_folder_is_refused(
    old: tuple[Path, dict[str, Any]], new: Folder, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The folder of the application, which holds the data folder, will do as well.
    assert present_home(old[0].parent) == old[0] == present_home(old[0])
    (tmp_path / "pictures").mkdir()
    with pytest.raises(FolderError) as error:
        copy_from(new, tmp_path / "pictures", lambda _: None)
    assert error.value.code == "infra.localdb.no_projects"
    earlier = Local(old[0])
    earlier.start()
    try:
        with pytest.raises(FolderError) as error:
            copy_from(new, old[0], lambda _: None)
        assert error.value.code == "infra.localdb.old_running"
    finally:
        earlier.stop()
    monkeypatch.setattr("localdb.present.disk_of", lambda _: Disk("fixed", "NTFS", FREE_BYTES))
    with pytest.raises(FolderError, match="The copy needs"):
        copy_from(new, old[0], lambda _: None)
    assert not new.home.exists()


@pytest.mark.database
def test_v11_the_start_asks_whose_projects_they_are(
    old: tuple[Path, dict[str, Any]], tmp_path: Path
) -> None:
    """The same through `python -m api.desktop`, as the window does it."""
    import os
    import subprocess
    import sys

    import httpx

    root = Path(__file__).resolve().parents[2]
    resources = tmp_path / "program/resources"
    (resources / "apps/web/dist").mkdir(parents=True)
    (resources / "apps/web/dist/index.html").write_text("the page", encoding="utf-8")
    for name in ("packs", "infra"):
        (resources / name).symlink_to(root / name, target_is_directory=True)
    secret = secrets.token_bytes(32)
    process = subprocess.Popen(
        [sys.executable, "-m", "api.desktop", "--data", str(tmp_path / "mine")]
        + ["--copy-from", str(old[0])],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        encoding="utf-8",
        env={**os.environ, "ARCAZAR_RESOURCES": str(resources)},
    )
    assert process.stdin is not None and process.stdout is not None
    try:
        print(secret.hex(), file=process.stdin, flush=True)
        said = [json.loads(process.stdout.readline())["state"]]
        asked = json.loads(process.stdout.readline())
        chosen = next(p for p in asked["persons"] if p["name"] == "प्रकाश")
        assert chosen["projects"] == 3
        print(chosen["user"], file=process.stdin, flush=True)
        for line in process.stdout:
            said.append(json.loads(line)["state"])
            if said[-1] in ("ready", "failed"):
                address = json.loads(line).get("address", line)
                break
        assert said == ["copying", "database", "tables", "server", "ready"], address
        signed = httpx.post(
            f"{address}/api/v1/desktop/session", json={"code": make_code(secret)}
        ).json()
        assert signed["name"] == "प्रकाश"
    finally:
        process.stdin.close()
        assert process.wait(30) == 0
        process.stdout.close()
