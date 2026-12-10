"""B0.10: the permanent local database (`tools/localdb/localdb.py`).

Every test works in a temporary home (`ARCAZAR_LOCAL_HOME`), never in the owner's own one (V6).
"""

import importlib.util
import json
import os
import subprocess
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from server_kit import AUDIENCE, ISSUER, MIGRATIONS, Caller, create_project, run_sql, set_info

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]


def _module() -> Any:
    spec = importlib.util.spec_from_file_location("localdb", ROOT / "tools/localdb/localdb.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


localdb = _module()


@pytest.fixture
def local(tmp_path: Path) -> Iterator[Any]:
    """A permanent database set up in a temporary home; stopped at the end."""
    db = localdb.Local(tmp_path / "home")
    db.init()
    try:
        yield db
    finally:
        db.stop()


def sql(db: Any, query: str, role: str = "postgres", database: str = "arcazar") -> Any:
    return run_sql(db.dsn(role, database), query)


def setting(db: Any, name: str) -> str:
    value: str = sql(db, f"SELECT current_setting('{name}') AS v")[0]["v"]
    return value


# V1: set-up, as the cloud will be.


def test_v1_setup_matches_the_cloud_settings(local: Any) -> None:
    assert int(setting(local, "server_version_num")) // 10000 == 18
    assert setting(local, "server_encoding") == "UTF8"
    row = sql(local, "SELECT datcollate, datctype FROM pg_database WHERE datname = 'arcazar'")[0]
    assert (row["datcollate"], row["datctype"]) == ("C", "C")
    assert setting(local, "listen_addresses") == "127.0.0.1"
    methods = {r["auth_method"] for r in sql(local, "SELECT auth_method FROM pg_hba_file_rules")}
    assert methods == {"scram-sha-256"}
    roles = {
        r["rolname"]: r
        for r in sql(local, "SELECT rolname, rolsuper, rolbypassrls FROM pg_roles")
        if r["rolname"].startswith("arcazar_")
    }
    assert set(roles) == {"arcazar_owner", "arcazar_app", "arcazar_worker"}
    assert not any(r["rolsuper"] or r["rolbypassrls"] for r in roles.values())
    owner = sql(
        local, "SELECT pg_get_userbyid(datdba) AS o FROM pg_database WHERE datname = 'arcazar'"
    )
    assert owner[0]["o"] == "arcazar_owner"
    applied = {r["name"] for r in sql(local, "SELECT name FROM migrations.applied")}
    assert applied == {p.name for p in MIGRATIONS.glob("*.sql")}


def test_v1_no_password_no_entry(local: Any) -> None:
    with pytest.raises(Exception, match="password"):
        run_sql(
            local.dsn("arcazar_app", "arcazar").replace(local.password("arcazar_app"), "wrong"),
            "SELECT 1",
        )


def test_v1_a_second_set_up_is_refused(local: Any) -> None:
    with pytest.raises(localdb.LocalError, match="already"):
        local.init()


def test_v1_start_and_stop_are_harmless_when_repeated(local: Any) -> None:
    local.start()
    assert local.status()["running"]
    local.stop()
    local.stop()
    assert not local.status()["running"]
    local.start()
    assert local.status()["running"]
    assert local.status()["migrations"] == sorted(p.name for p in MIGRATIONS.glob("*.sql"))


def test_v1_migrate_applies_only_what_is_new(local: Any) -> None:
    assert local.migrate() == []


# V2 and V3: lasting data, backup and restore.


def _server(db: Any, issuer: Any) -> Any:
    from api.web import create_app
    from fastapi.testclient import TestClient  # noqa: TID251 - tests drive the HTTP layer

    return TestClient(
        create_app(db.settings(issuer=ISSUER, audience=AUDIENCE), key_source=issuer.key_source())
    )


def _made(db: Any, issuer: Any) -> tuple[str, str, bytes]:
    with _server(db, issuer) as client:
        a = Caller(client, issuer.token("owner", email="owner@example.org"))
        project = create_project(a, "Lasting")
        a.ok("POST", f"/projects/{project}/commands", json={"command": set_info("Renamed")})
        a.ok("POST", f"/projects/{project}/uploads?name=f.txt", content=b"data")
        state = a.ok("GET", f"/projects/{project}/state")["state_hash"]
        return project, state, b"data"


def _read(db: Any, issuer: Any, project: str) -> tuple[str, list[bytes]]:
    with _server(db, issuer) as client:
        a = Caller(client, issuer.token("owner", email="owner@example.org"))
        state = a.ok("GET", f"/projects/{project}/state")["state_hash"]
    files = sorted(p.read_bytes() for p in db.files.rglob("*") if p.is_file())
    return state, files


def test_v2_data_lasts_across_a_restart(local: Any, issuer: Any) -> None:
    project, state, data = _made(local, issuer)
    local.stop()
    local.start()
    again, files = _read(local, issuer, project)
    assert again == state
    assert data in files


def test_v3_backup_and_restore_give_the_same_project(
    local: Any, issuer: Any, tmp_path: Path
) -> None:
    project, state, data = _made(local, issuer)
    backup = local.backup()
    assert (backup / "arcazar.dump").stat().st_size > 0
    other = localdb.Local(tmp_path / "other")
    other.init()
    try:
        other.restore(backup)
        again, files = _read(other, issuer, project)
        assert again == state
        assert files == sorted(p.read_bytes() for p in local.files.rglob("*") if p.is_file())
        assert data in files
    finally:
        other.stop()


# V4: the check against the cloud settings.


def test_v4_check_passes_on_a_fresh_database(local: Any) -> None:
    assert local.check() == []


def test_v4_check_names_a_role_that_bypasses_row_security(local: Any) -> None:
    sql(local, "ALTER ROLE arcazar_app BYPASSRLS")
    assert any("arcazar_app" in p and "BYPASSRLS" in p for p in local.check())


def test_v4_check_names_a_table_without_row_security(local: Any) -> None:
    sql(local, "ALTER TABLE app.projects DISABLE ROW LEVEL SECURITY")
    assert any("app.projects" in p for p in local.check())


# V6: the tests never touch the owner's own database.


def test_v6_no_test_reads_the_owners_home() -> None:
    default = str(localdb.default_home())
    for path in (ROOT / "tests").rglob("*.py"):
        assert default not in path.read_text(encoding="utf-8"), path


def test_v6_the_home_follows_the_setting(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("ARCAZAR_LOCAL_HOME", str(tmp_path))
    assert localdb.home() == tmp_path


def test_the_settings_file_holds_the_passwords_and_is_never_committed(local: Any) -> None:
    settings = json.loads((local.home / "settings.json").read_text(encoding="utf-8"))
    assert set(settings["passwords"]) == {
        "postgres",
        "arcazar_owner",
        "arcazar_app",
        "arcazar_worker",
    }
    if os.name == "posix":
        # Only the owner may read the passwords.
        assert local.settings_file.stat().st_mode & 0o077 == 0
        assert local.home.stat().st_mode & 0o077 == 0
    else:
        # On Windows the project folder is inside the user's own, private profile.
        assert str(ROOT.resolve()).startswith(str(Path.home().resolve()))


# D-068: the application folder is complete in itself. The database, its files, its backups and
# PostgreSQL's programs live in its `data/` folder, which git never takes in.


def test_d068_the_default_home_is_the_projects_data_folder(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ARCAZAR_LOCAL_HOME", raising=False)
    assert localdb.default_home() == ROOT / "data"
    assert localdb.home() == ROOT / "data"


def test_d068_git_never_takes_in_the_data_folder() -> None:
    for inside in (
        "data/settings.json",
        "data/pgdata/PG_VERSION",
        "data/files/x",
        "data/backups/y",
        "data/postgresql/bin/initdb.exe",
    ):
        out = subprocess.run(["git", "check-ignore", "-q", inside], cwd=ROOT, check=False)
        assert out.returncode == 0, f"{inside} would be committed"


def test_d068_postgresql_programs_are_taken_from_the_data_folder_first(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.delenv("ARCAZAR_PG_BIN", raising=False)
    monkeypatch.setattr(localdb, "BUNDLED_PG_BIN", tmp_path)
    assert localdb._pg_bin() == tmp_path
    monkeypatch.setenv("ARCAZAR_PG_BIN", "elsewhere")
    assert localdb._pg_bin() == Path("elsewhere")


# V5 (the part a test can run): `just run` opens the permanent database through the harness.


def _harness() -> Any:
    spec = importlib.util.spec_from_file_location(
        "harness_for_run", ROOT / "tests/web/server/harness.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_v5_run_sets_up_on_first_use_then_reuses(tmp_path: Path) -> None:
    db = localdb.Local(tmp_path / "home")
    try:
        first = _harness().open_local(db)
        assert db.status()["running"]
        assert first.database_url == db.dsn("arcazar_app")
        assert first.storage == f"local:{db.files}"
        db.stop()
        again = _harness().open_local(db)
        assert again.database_url == first.database_url
        assert db.status()["running"]
    finally:
        db.stop()
