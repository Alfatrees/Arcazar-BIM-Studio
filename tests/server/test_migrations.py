"""V11: the migrations build the schema from empty, and each migration applies on top of the
one before it (R11). Forward-only files in `infra/migrations/`, run as `arcazar_owner`.
"""

import pytest
from server_kit import MIGRATIONS, new_database, run_sql

pytestmark = pytest.mark.database


def _files():
    files = sorted(MIGRATIONS.glob("*.sql"))
    assert files, "no migration files"
    return files


def test_migrations_build_the_schema_from_empty(pg_cluster):
    from api.migrate import migrate_sync

    name = new_database(pg_cluster, migrate=False)
    owner = pg_cluster.dsn(name, "arcazar_owner")
    applied = migrate_sync(owner, MIGRATIONS)
    assert applied == [f.name for f in _files()]
    tables = {
        r["tablename"]
        for r in run_sql(
            pg_cluster.dsn(name), "SELECT tablename FROM pg_tables WHERE schemaname = 'app'"
        )
    }
    assert tables == {
        "users",
        "projects",
        "options",
        "commands",
        "snapshots",
        "jobs",
        "uploads",
        "exports",
        "audit_log",
        # B0.11 migration 0004 (D-092).
        "elements",
        "property_definitions",
        "catalogue_layers",
        "register_state",
    }
    assert migrate_sync(owner, MIGRATIONS) == [], "a second run applies nothing"


def test_each_migration_applies_on_the_schema_left_by_the_one_before(pg_cluster, tmp_path):
    from api.migrate import migrate_sync

    files = _files()
    for count in range(1, len(files) + 1):
        folder = tmp_path / f"upto{count}"
        folder.mkdir()
        for f in files[:count]:
            (folder / f.name).write_bytes(f.read_bytes())
        name = new_database(pg_cluster, migrate=False)
        owner = pg_cluster.dsn(name, "arcazar_owner")
        if count > 1:
            before = tmp_path / f"before{count}"
            before.mkdir()
            for f in files[: count - 1]:
                (before / f.name).write_bytes(f.read_bytes())
            assert migrate_sync(owner, before) == [f.name for f in files[: count - 1]]
        assert migrate_sync(owner, folder) == [files[count - 1].name]


def test_a_changed_migration_that_was_applied_is_refused(pg_cluster, tmp_path):
    from api.migrate import MigrationError, migrate_sync

    files = _files()
    for f in files:
        (tmp_path / f.name).write_bytes(f.read_bytes())
    name = new_database(pg_cluster, migrate=False)
    owner = pg_cluster.dsn(name, "arcazar_owner")
    migrate_sync(owner, tmp_path)
    first = tmp_path / files[0].name
    first.write_text(first.read_text("utf-8") + "\n-- changed\n", encoding="utf-8")
    with pytest.raises(MigrationError, match=files[0].name):
        migrate_sync(owner, tmp_path)


def test_a_failing_migration_leaves_nothing_half_done(pg_cluster, tmp_path):
    from api.migrate import MigrationError, migrate_sync

    for f in _files():
        (tmp_path / f.name).write_bytes(f.read_bytes())
    (tmp_path / "9999_broken.sql").write_text(
        "CREATE TABLE app.half (x int);\nSELECT * FROM app.no_such_table;\n", encoding="utf-8"
    )
    name = new_database(pg_cluster, migrate=False)
    owner = pg_cluster.dsn(name, "arcazar_owner")
    with pytest.raises(MigrationError, match="9999_broken.sql"):
        migrate_sync(owner, tmp_path)
    left = run_sql(
        pg_cluster.dsn(name), "SELECT count(*) AS n FROM pg_tables WHERE tablename = 'half'"
    )
    assert left[0]["n"] == 0


def test_a_failing_migration_names_its_number_and_module_code(pg_cluster, tmp_path):
    """B0.11 C1 (D-092 item 5): `infra.migrations.failed` "Migration 0004 did not apply:
    <reason>." The reason names the file and the kind of fault, never the database's text."""
    from api.migrate import MigrationError, migrate_sync

    (tmp_path / "0004_broken.sql").write_text("SELECT * FROM app.no_such_table;\n", "utf-8")
    name = new_database(pg_cluster, migrate=False)
    with pytest.raises(MigrationError) as raised:
        migrate_sync(pg_cluster.dsn(name, "arcazar_owner"), tmp_path)
    assert raised.value.code == "infra.migrations.failed"
    assert str(raised.value) == (
        "Migration 0004 did not apply: 0004_broken.sql failed with UndefinedTableError."
    )
