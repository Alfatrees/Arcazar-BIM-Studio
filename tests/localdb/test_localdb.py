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
    files = sorted(data for _, data in _tree(db.files))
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
        assert files == sorted(data for _, data in _tree(local.files))
        # Each file is back at its own place, not only its bytes (review finding 5).
        assert _tree(other.files) == _tree(local.files)
        assert data in files
    finally:
        other.stop()


def _tree(folder: Path) -> list[tuple[str, bytes]]:
    # Walked in the long-path form, so a file whose path passes 260 characters on Windows is
    # listed too (B0.13 T8); `rglob` would leave it out without a word.
    root = _long(folder)
    found = []
    for top, _folders, names in os.walk(root):
        for name in names:
            path = Path(top) / name
            found.append((path.relative_to(root).as_posix(), path.read_bytes()))
    return sorted(found)


# Review of B0.10 (gate G5): restore, set-up, the password statement, stop and backup names.


def test_restore_refuses_a_backup_without_its_files_and_keeps_the_database(
    local: Any, issuer: Any
) -> None:
    project, state, _ = _made(local, issuer)
    backup = local.backup()
    (backup / "files.zip").unlink()
    with pytest.raises(localdb.LocalError, match="files.zip"):
        local.restore(backup)
    again, files = _read(local, issuer, project)
    assert again == state
    assert b"data" in files


def test_restore_keeps_the_database_and_files_when_the_dump_is_broken(
    local: Any, issuer: Any
) -> None:
    project, state, _ = _made(local, issuer)
    backup = local.backup()
    (backup / "arcazar.dump").write_bytes(b"not a dump")
    before = _tree(local.files)
    with pytest.raises(localdb.LocalError, match="pg_restore"):
        local.restore(backup)
    again, _ = _read(local, issuer, project)
    assert again == state
    assert _tree(local.files) == before


def test_a_failed_setup_can_be_run_again(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    def broken(self: Any) -> list[str]:
        raise RuntimeError("planted migration fault")

    db = localdb.Local(tmp_path / "home")
    with monkeypatch.context() as m:
        m.setattr(localdb.Local, "migrate", broken)
        with pytest.raises(localdb.LocalError, match="planted migration fault"):
            db.init()
    assert not db.running()
    db.init()
    try:
        assert db.check() == []
    finally:
        db.stop()


def test_a_failing_password_statement_never_reaches_the_server_log(local: Any) -> None:
    marker = "f00dfeedcafe0123456789abcdef4242"
    with pytest.raises(Exception):  # noqa: B017, PT011 - any refusal; the log is what is checked
        localdb._set_password(local.dsn("postgres", "postgres"), "no_such_role", marker)
    assert marker not in (local.home / "server.log").read_text(encoding="utf-8", errors="replace")


def test_a_stop_that_fails_says_so_in_plain_words(
    local: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    import sys

    monkeypatch.setattr(localdb, "_program", lambda name: sys.executable)
    monkeypatch.setattr(localdb.Local, "running", lambda self: True)
    with pytest.raises(localdb.LocalError, match="did not stop"):
        local.stop()


def test_two_backups_in_one_second_are_both_kept(local: Any) -> None:
    first = local.backup()
    second = local.backup()
    assert first != second
    assert (first / "arcazar.dump").exists() and (second / "arcazar.dump").exists()


def _long(path: Path) -> Path:
    """Windows' long-path form, so a test can write a file whose full path passes 260
    characters; elsewhere the path itself."""
    return Path("\\\\?\\" + str(path.resolve())) if os.name == "nt" else path


def _deep(files: Path) -> str:
    """A saved state's path in the server's form (B0.13 R19), behind a padding folder so the
    full path passes 260 characters in any test folder."""
    rel = (
        f"padding-{'p' * 60}/accounts/{'a' * 32}/projects/{'b' * 32}/snapshots/{'c' * 32}"
        f"/1000-{'e' * 64}.json"
    )
    assert len(str(files / rel)) > 260
    return rel


def test_a_backup_holds_a_file_whose_path_passes_260_characters(local: Any) -> None:
    """B0.13 T8: a content-named saved state's path can pass Windows' 260 characters; the
    backup must hold it, not skip it without a word."""
    import zipfile

    rel = _deep(local.files)
    target = _long(local.files / rel)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(b"a saved state")
    backup = local.backup()
    with zipfile.ZipFile(backup / "files.zip") as archive:
        assert archive.read(rel) == b"a saved state"


def test_a_backup_that_cannot_read_a_file_fails_and_says_which(
    local: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    """B0.13 T8: a file the backup cannot read stops the backup with its name; it is never
    left out without a word."""
    import zipfile

    rel = _deep(local.files)
    target = _long(local.files / rel)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(b"a saved state")
    original = zipfile.ZipFile.write

    def write(self: Any, filename: Any, arcname: Any = None, *args: Any, **kw: Any) -> None:
        if arcname == rel:
            raise PermissionError("the file is held open by another program")
        original(self, filename, arcname, *args, **kw)

    monkeypatch.setattr(zipfile.ZipFile, "write", write)
    with pytest.raises(localdb.LocalError) as refused:
        local.backup()
    assert rel in str(refused.value)


def test_a_backup_that_fails_for_any_reason_leaves_no_backup_folder(
    local: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Review of T8: a full disk while the archive is written leaves no half backup behind."""
    import zipfile

    before = set(local.backups.iterdir()) if local.backups.exists() else set()

    def full_disk(self: Any, *args: Any, **kw: Any) -> None:
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(zipfile.ZipFile, "__init__", full_disk)
    with pytest.raises(OSError):
        local.backup()
    after = set(local.backups.iterdir()) if local.backups.exists() else set()
    assert after == before


def test_a_backup_leaves_out_a_save_cut_short_before_its_name(local: Any) -> None:
    """Review of T8: a `.partial` file is a save that never took its name (a crash between
    writing and linking); it is not project data and is left out of the backup."""
    import zipfile

    kept = "accounts/a/projects/b/snapshots/c/1-x.json"
    for rel, data in ((kept, b"kept"), (kept + ".0123456789abcdef.partial", b"cut")):
        (local.files / rel).parent.mkdir(parents=True, exist_ok=True)
        (local.files / rel).write_bytes(data)
    with zipfile.ZipFile(local.backup() / "files.zip") as archive:
        assert archive.namelist() == [kept]


def test_the_long_path_form_of_a_share_and_of_a_prefixed_path() -> None:
    assert localdb.long_form("\\\\server\\share\\f") == "\\\\?\\UNC\\server\\share\\f"
    assert localdb.long_form("\\\\?\\C:\\x\\f") == "\\\\?\\C:\\x\\f"
    assert localdb.long_form("C:\\x\\f") == "\\\\?\\C:\\x\\f"


# V4: the check against the cloud settings.


def test_v4_check_passes_on_a_fresh_database(local: Any) -> None:
    assert local.check() == []


def test_v4_check_names_a_role_that_bypasses_row_security(local: Any) -> None:
    sql(local, "ALTER ROLE arcazar_app BYPASSRLS")
    assert any("arcazar_app" in p and "BYPASSRLS" in p for p in local.check())


def test_v4_check_names_a_table_without_row_security(local: Any) -> None:
    sql(local, "ALTER TABLE app.projects DISABLE ROW LEVEL SECURITY")
    assert any("app.projects" in p for p in local.check())


def test_v12_check_names_exactly_the_table_whose_forcing_was_removed(local: Any) -> None:
    """B0.13 V12 (R10): the check reads forcing, not only whether security is switched on."""
    assert local.check() == []
    sql(local, "ALTER TABLE app.options NO FORCE ROW LEVEL SECURITY")
    assert local.check() == ["table app.options has row-level security not forced"]


# V6: the tests never touch the owner's own database.


def test_v6_no_test_reads_the_owners_home() -> None:
    default = str(localdb.default_home())
    for path in (ROOT / "tests").rglob("*.py"):
        assert default not in path.read_text(encoding="utf-8"), path


def test_v6_every_test_runs_away_from_the_owners_home() -> None:
    # The test session moves the home to a temporary folder before any test runs
    # (`tests/conftest.py`), so no test can reach `data/` by leaving the setting out
    # (review finding 4).
    assert os.environ.get("ARCAZAR_LOCAL_HOME")
    assert localdb.home() != localdb.default_home()
    assert not localdb.home().resolve().is_relative_to(localdb.default_home().resolve())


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


# B0.11 module C5 (D-096), V10: the register's check and rebuild on the local database.


def _register_project(db: Any, issuer: Any) -> tuple[str, str, str]:
    """A project with a zone and a block, made through the server: their rows are stored."""
    zone, block = "0193e000000070008000000000000a01", "0193e000000070008000000000000a02"
    with _server(db, issuer) as client:
        a = Caller(client, issuer.token("owner", email="owner@example.org"))
        project = create_project(a, "Register")
        for command in (
            {
                "name": "zone.add",
                "version": 1,
                "args": {"id": zone, "parent": "site", "name": "Z", "use": "residential"},
            },
            {
                "name": "block.add",
                "version": 1,
                "args": {
                    "id": block,
                    "parent": zone,
                    "name": "Block A",
                    "footprint": {
                        "box": {
                            "centre": [10.0, 10.0],
                            "width": 10.0,
                            "depth": 12.5,
                            "rotation": 0.0,
                        }
                    },
                    "floors": 2,
                    "floor_height": 3.0,
                    "base_level": 0.0,
                },
            },
        ):
            a.ok("POST", f"/projects/{project}/commands", json={"command": command})
    return project, zone, block


def test_v10_the_check_names_a_corrupt_row_and_a_rebuild_repairs_it(
    local: Any, issuer: Any, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    project, zone, block = _register_project(local, issuer)
    assert local.register_drift() == []
    # One row changed behind the register's back, another removed.
    sql(local, f"UPDATE app.elements SET name = 'Tampered' WHERE element = '{block}'")
    sql(local, f"DELETE FROM app.elements WHERE element = '{zone}'")
    assert local.register_drift() == sorted(
        [
            f"infra.localdb.drift: Project {project}, element {block}: the register differs in name.",
            f"infra.localdb.drift: Project {project}, element {zone}: the register differs in row.",
        ]
    )
    # `db-check` names them and fails.
    monkeypatch.setenv("ARCAZAR_LOCAL_HOME", str(local.home))
    assert localdb.main(["check"]) == 1
    out = capsys.readouterr().out
    assert f"element {block}: the register differs in name." in out
    # A rebuild needs a person's approval (D-079): without it nothing changes.
    with pytest.raises(localdb.LocalError, match="needs your approval"):
        local.rebuild_elements(approved=False)
    assert len(local.register_drift()) == 2
    assert local.rebuild_elements(approved=True) == 1  # one option rebuilt
    assert local.register_drift() == []
    assert localdb.main(["check"]) == 0


def test_v10_rebuild_asks_the_person_at_the_keyboard(
    local: Any, issuer: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    _register_project(local, issuer)
    monkeypatch.setenv("ARCAZAR_LOCAL_HOME", str(local.home))
    monkeypatch.setattr("builtins.input", lambda prompt: "no")
    assert localdb.main(["rebuild-elements"]) == 1
    monkeypatch.setattr("builtins.input", lambda prompt: "yes")
    assert localdb.main(["rebuild-elements"]) == 0


def test_a_rebuild_uses_the_options_last_change_as_it_stands_when_rebuilding(
    local: Any, issuer: Any, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Review of the close: the list of options was read before the rebuild's transaction, so a
    # change stored in between was left out, and the table was marked up to date. Here the list
    # is one change behind, as if a change landed between reading it and rebuilding.
    project, zone, block = _register_project(local, issuer)
    stale = [{**o, "last": o["last"] - 1} for o in local._options()]
    monkeypatch.setattr(local, "_options", lambda: stale)
    assert local.rebuild_elements(approved=True) == 1
    monkeypatch.undo()
    # The rebuild reads the option's last change inside its own transaction: no drift.
    assert local.register_drift() == []


def test_the_check_names_project_definitions_that_differ_from_the_model(
    local: Any, issuer: Any
) -> None:
    # Review of the close: `db-check` compared rows only (R7 covers the definitions too).
    project, zone, block = _register_project(local, issuer)
    sql(
        local,
        "INSERT INTO app.property_definitions"
        " (account_id, project_id, option_id, property_id, definition)"
        " SELECT p.account_id, p.project_id, p.current_option, 'prj.ghost', '{}'::jsonb"
        f" FROM app.projects p WHERE p.project_id = '{project}'::uuid",
    )
    assert local.register_drift() == [
        f"infra.localdb.drift: Project {project}, element definitions:"
        " the register differs in definition."
    ]
    assert local.rebuild_elements(approved=True) == 1
    assert local.register_drift() == []


class _Store:
    """A stand-in for the secret store of the operating system."""

    def __init__(self, works: bool = True) -> None:
        self.kept: dict[tuple[str, str], str] = {}
        self.works = works

    def get_password(self, service: str, name: str) -> str | None:
        if not self.works:
            from keyring.errors import NoKeyringError

            raise NoKeyringError
        return self.kept.get((service, name))

    def set_password(self, service: str, name: str, value: str) -> None:
        self.kept[(service, name)] = value


def test_b029_the_sealing_key_is_made_once_and_stands_in_the_secret_store_only() -> None:
    from api.auth.seal import key_of

    store = _Store()
    first = localdb.seal_key(store)
    assert len(key_of(first)) == 32
    assert localdb.seal_key(store) == first
    assert list(store.kept.values()) == [first]
    assert localdb.seal_key(_Store()) != first
    # Without a store there is no key, and nothing falls back to a file.
    assert localdb.seal_key(_Store(works=False)) == ""
