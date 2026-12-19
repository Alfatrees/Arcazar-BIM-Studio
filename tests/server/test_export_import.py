"""V9: an exported project, imported into a fresh project, has the same state hash for every
option and files with identical checksums (R9).

A1 gets a history, an option branched from it with its own history, an undo, and two uploads.
It is exported by the export job, downloaded, and imported by `tools/project-import` as a new
project of the same account. Hashes are computed by the core from each option's `/state`.
"""

import asyncio
import hashlib
import json
import zipfile
from pathlib import Path

import pytest
from server_kit import approve, create_project, set_info

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]


def _hashes(caller, project):
    import core_py

    found = {}
    for option in caller.ok("GET", f"/projects/{project}/options")["options"]:
        state = caller.ok("GET", f"/projects/{project}/state?option={option['id']}")
        model = core_py.Project.open(
            json.dumps(
                {
                    "project": project,
                    "option": option["id"],
                    "saved_state": state["saved_state"],
                    "entries": state["entries"],
                }
            )
        )
        found[option["name"]] = model.state_hash()
    return found


def test_export_then_import_gives_equal_hashes_and_checksums(
    person, server_env, tool, tmp_path, monkeypatch
):
    from api.jobs.worker import run_pending

    script = json.loads((ROOT / "tests" / "model" / "script-500.json").read_text("utf-8"))
    a = person("subject-a")
    source = create_project(a, "Source")
    for step in script["steps"][:260]:
        if step["op"] == "apply":
            a.ok("POST", f"/projects/{source}/commands", json={"command": step["command"]})
        else:
            a.ok("POST", f"/projects/{source}/{step['op']}", json={})
    branch = a.ok("POST", f"/projects/{source}/options", json={"name": "Option B"})["option"]
    for n in range(5):
        a.ok(
            "POST",
            f"/projects/{source}/commands",
            json={"command": set_info(f"B{n}"), "option": branch["id"]},
        )
    a.ok("POST", f"/projects/{source}/undo", json={"option": branch["id"]})
    a.ok("POST", f"/projects/{source}/uploads?name=survey.dxf", content=b"0\nSECTION\n" * 50)
    a.ok("POST", f"/projects/{source}/uploads?name=brief.txt", content="brief ₹ text".encode())
    job = a.ok("POST", f"/projects/{source}/export", json={})["job"]["id"]
    assert asyncio.run(run_pending(server_env.worker_settings())) == 1
    archive = tmp_path / "export.zip"
    archive.write_bytes(a.ok("GET", f"/projects/{source}/jobs/{job}/result"))
    with zipfile.ZipFile(archive) as z:
        manifest = json.loads(z.read("manifest.json"))
        assert manifest["format"] == 1
        for name, digest in manifest["checksums"].items():
            assert hashlib.sha256(z.read(name)).hexdigest() == digest, name
        assert "summary.txt" in z.namelist()

    account = server_env.admin(
        "SELECT account_id::text AS a FROM app.users WHERE subject = 'subject-a'"
    )[0]["a"]
    settings = server_env.settings()
    monkeypatch.setenv("ARCAZAR_DATABASE_URL", settings.database_url)
    monkeypatch.setenv("ARCAZAR_STORAGE", settings.storage)
    monkeypatch.setenv("ARCAZAR_ISSUER", settings.issuer)
    monkeypatch.setenv("ARCAZAR_AUDIENCE", settings.audience)
    monkeypatch.setenv("ARCAZAR_JWKS_URL", "https://keys.invalid/unused-by-the-import-tool")
    done = tool("project-import", "--account", account, "--archive", archive)
    assert done.returncode == 0, done.stdout + done.stderr
    copy = json.loads(done.stdout.strip().splitlines()[-1])["project"]
    assert copy != source

    expected = _hashes(a, source)
    assert set(expected) == {"Main", "Option B"}
    assert _hashes(a, copy) == expected

    def checksums(project):
        rows = server_env.admin(
            "SELECT name, checksum, storage_path FROM app.uploads WHERE project_id = $1::uuid",
            project,
        )
        for row in rows:
            data = (Path(server_env.storage) / row["storage_path"]).read_bytes()
            assert hashlib.sha256(data).hexdigest() == row["checksum"]
        return sorted((r["name"], r["checksum"]) for r in rows)

    assert checksums(copy) == checksums(source)
    assert len(checksums(source)) == 2

    # B0.11 D-093 item 8 (review of C2, finding 6): an imported option's elements table starts
    # unbuilt and says so; a person's approved rebuild makes it the source's, with no drift.
    for option in a.ok("GET", f"/projects/{copy}/options")["options"]:
        q = f"?option={option['id']}"
        assert a.ok("GET", f"/projects/{copy}/elements/health{q}") == {
            "state": "stale",
            "reason": "The elements table of this option was never built.",
        }
        a.ok(
            "POST",
            f"/projects/{copy}/elements/rebuild",
            json={"option": option["id"], "approval": approve(a, copy, option["id"])},
        )
        h = a.ok("GET", f"/projects/{copy}/elements/health{q}&check=true")
        assert h == {"state": "ok", "reason": "", "drift": []}


def test_import_refuses_an_archive_with_a_wrong_checksum(
    person, server_env, tool, tmp_path, monkeypatch
):
    from api.jobs.worker import run_pending

    a = person("subject-a")
    source = create_project(a, "Source")
    a.ok("POST", f"/projects/{source}/uploads?name=f.txt", content=b"original")
    job = a.ok("POST", f"/projects/{source}/export", json={})["job"]["id"]
    asyncio.run(run_pending(server_env.worker_settings()))
    good = tmp_path / "good.zip"
    good.write_bytes(a.ok("GET", f"/projects/{source}/jobs/{job}/result"))
    bad = tmp_path / "bad.zip"
    with zipfile.ZipFile(good) as src, zipfile.ZipFile(bad, "w") as dst:
        for item in src.namelist():
            data = src.read(item)
            dst.writestr(item, b"tampered" if item.startswith("uploads/") else data)
    account = server_env.admin(
        "SELECT account_id::text AS a FROM app.users WHERE subject = 'subject-a'"
    )[0]["a"]
    settings = server_env.settings()
    for name, value in (
        ("ARCAZAR_DATABASE_URL", settings.database_url),
        ("ARCAZAR_STORAGE", settings.storage),
        ("ARCAZAR_ISSUER", settings.issuer),
        ("ARCAZAR_AUDIENCE", settings.audience),
        ("ARCAZAR_JWKS_URL", "https://keys.invalid/unused"),
    ):
        monkeypatch.setenv(name, value)
    done = tool("project-import", "--account", account, "--archive", bad)
    assert done.returncode != 0
    assert "checksum" in (done.stdout + done.stderr)
    assert len(a.ok("GET", "/projects")["projects"]) == 1


def test_v14_an_imported_project_gets_the_next_number_of_the_importing_account(
    person, server_env, tool, tmp_path, monkeypatch
):
    """V14 (R15): A and B each create a project; A's project is exported by the export route
    and the archive imported by account B. B's imported project gets B's next number, 2, not
    the 1 of A's project in the archive, and a random identifier of its own as its key. An
    import whose transaction fails uses no number: B's creation after it gets 3."""
    import re

    import api.export.importer as importer
    from api.jobs.worker import run_pending

    a = person("subject-a")
    b = person("subject-b")
    source = create_project(a, "Source of A")
    first_of_b = create_project(b, "First of B")
    assert a.ok("GET", f"/projects/{source}")["project"]["project_number"] == 1
    assert b.ok("GET", f"/projects/{first_of_b}")["project"]["project_number"] == 1
    a.ok("POST", f"/projects/{source}/commands", json={"command": set_info("in the archive")})
    job = a.ok("POST", f"/projects/{source}/export", json={})["job"]["id"]
    assert asyncio.run(run_pending(server_env.worker_settings())) == 1
    archive = tmp_path / "export.zip"
    archive.write_bytes(a.ok("GET", f"/projects/{source}/jobs/{job}/result"))

    account_b = server_env.admin(
        "SELECT account_id::text AS a FROM app.users WHERE subject = 'subject-b'"
    )[0]["a"].replace("-", "")
    settings = server_env.settings()
    for name, value in (
        ("ARCAZAR_DATABASE_URL", settings.database_url),
        ("ARCAZAR_STORAGE", settings.storage),
        ("ARCAZAR_ISSUER", settings.issuer),
        ("ARCAZAR_AUDIENCE", settings.audience),
        ("ARCAZAR_JWKS_URL", "https://keys.invalid/unused"),
    ):
        monkeypatch.setenv(name, value)
    done = tool("project-import", "--account", account_b, "--archive", archive)
    assert done.returncode == 0, done.stdout + done.stderr
    imported = json.loads(done.stdout.strip().splitlines()[-1])["project"]
    assert re.fullmatch(r"[0-9a-f]{32}", imported)
    assert imported not in (source, first_of_b)
    assert b.ok("GET", f"/projects/{imported}")["project"]["project_number"] == 2
    assert a.ok("GET", f"/projects/{source}")["project"]["project_number"] == 1

    async def failing_audit(*args, **kw):
        raise RuntimeError("the import's transaction fails at its last step")

    monkeypatch.setattr(importer, "audit", failing_audit)
    with pytest.raises(RuntimeError):
        asyncio.run(importer.import_archive(settings, account_b, archive.read_bytes()))
    assert len(b.ok("GET", "/projects")["projects"]) == 2

    after = b.ok("POST", "/projects", json={"name": "After the failed import"})["project"]
    assert after["project_number"] == 3
    listed = {p["id"]: p["project_number"] for p in b.ok("GET", "/projects")["projects"]}
    assert listed == {first_of_b: 1, imported: 2, after["id"]: 3}


def test_an_imported_option_with_no_entries_keeps_every_text(
    person, server_env, tool, tmp_path, monkeypatch
):
    """Review of B0.14 T12, round 2, finding 3: an option branched after a name was set, with
    no entries of its own, is imported with every text of the archive, and opens with the same
    state hash as its source."""
    from api.jobs.worker import run_pending

    a = person("subject-a")
    source = create_project(a, "Texts")
    a.ok("POST", f"/projects/{source}/commands", json={"command": set_info("Named once")})
    a.ok("POST", f"/projects/{source}/options", json={"name": "Option B"})
    job = a.ok("POST", f"/projects/{source}/export", json={})["job"]["id"]
    assert asyncio.run(run_pending(server_env.worker_settings())) == 1
    archive = tmp_path / "export.zip"
    archive.write_bytes(a.ok("GET", f"/projects/{source}/jobs/{job}/result"))
    account = server_env.admin(
        "SELECT account_id::text AS a FROM app.users WHERE subject = 'subject-a'"
    )[0]["a"]
    settings = server_env.settings()
    monkeypatch.setenv("ARCAZAR_DATABASE_URL", settings.database_url)
    monkeypatch.setenv("ARCAZAR_STORAGE", settings.storage)
    monkeypatch.setenv("ARCAZAR_ISSUER", settings.issuer)
    monkeypatch.setenv("ARCAZAR_AUDIENCE", settings.audience)
    monkeypatch.setenv("ARCAZAR_JWKS_URL", "https://keys.invalid/unused-by-the-import-tool")
    done = tool("project-import", "--account", account, "--archive", archive)
    assert done.returncode == 0, done.stdout + done.stderr
    copy = json.loads(done.stdout.strip().splitlines()[-1])["project"]

    def texts(project):
        return sorted(
            (r["text_id"], r["version"], r["text"])
            for r in server_env.admin(
                "SELECT text_id, version, text FROM app.texts WHERE project_id = $1::uuid",
                project,
            )
        )

    assert ("Named once" in [t[2] for t in texts(source)]) and texts(copy) == texts(source)
    assert _hashes(a, copy) == _hashes(a, source)
