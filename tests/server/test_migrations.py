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
        # B0.13 migration 0005: the account's project counter (D-117 item 2).
        "account_counters",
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


# B0.13 module A (`infra.migrations`), checks V2 and V3 (R2, R4; D-105, D-122 item 1).

FORCING = "0005_forced.sql"


def _copy(files, folder):
    folder.mkdir(exist_ok=True)
    for f in files:
        (folder / f.name).write_bytes(f.read_bytes())


def test_v2_a_migration_leaving_a_table_unforced_is_refused(pg_cluster, tmp_path):
    from api.migrate import MigrationError, migrate_sync

    files = _files()
    names = [f.name for f in files]
    assert FORCING in names, f"the forcing migration {FORCING} is missing"
    # 0001 to 0004 apply although their tables are not yet forced: the check starts at 0005.
    before = [f for f in files if f.name < FORCING]
    _copy(before, tmp_path / "before")
    name = new_database(pg_cluster, migrate=False)
    owner = pg_cluster.dsn(name, "arcazar_owner")
    assert migrate_sync(owner, tmp_path / "before") == [f.name for f in before]
    # Then 0005 and every later file apply with the check.
    _copy(files, tmp_path / "all")
    assert migrate_sync(owner, tmp_path / "all") == [n for n in names if n >= FORCING]
    planted = {
        # Switched on but not forced.
        "9001_unforced.sql": (
            "notes",
            "CREATE TABLE app.notes (account_id uuid, project_id uuid);\n"
            "ALTER TABLE app.notes ENABLE ROW LEVEL SECURITY;\n",
        ),
        # Switched off.
        "9002_off.sql": ("notes_off", "CREATE TABLE app.notes_off (account_id uuid);\n"),
    }
    for file, (table, sql) in planted.items():
        folder = tmp_path / file.removesuffix(".sql")
        _copy(files, folder)
        (folder / file).write_text(sql, encoding="utf-8")
        with pytest.raises(MigrationError) as raised:
            migrate_sync(owner, folder)
        assert raised.value.code == "infra.migrations.not_forced"
        number = file.split("_", 1)[0]
        assert str(raised.value) == (
            f"Migration {number} leaves table app.{table} without forced row-level security"
        )
        admin = pg_cluster.dsn(name)
        left = run_sql(
            admin,
            "SELECT count(*) AS n FROM pg_tables WHERE schemaname = 'app' AND tablename = $1",
            table,
        )
        assert left[0]["n"] == 0, f"app.{table} was left behind"
        recorded = run_sql(
            admin, "SELECT count(*) AS n FROM migrations.applied WHERE name = $1", file
        )
        assert recorded[0]["n"] == 0, f"{file} was recorded as applied"


def _schema(dsn):
    """What a migration run builds, for comparing two databases: columns, constraints,
    indexes, policies, row-level security and functions of schema app."""
    queries = (
        "SELECT table_name, column_name, data_type, is_nullable, column_default"
        " FROM information_schema.columns WHERE table_schema = 'app'",
        "SELECT conrelid::regclass::text AS t, conname, pg_get_constraintdef(oid) AS d"
        " FROM pg_constraint WHERE connamespace = 'app'::regnamespace",
        "SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'app'",
        "SELECT tablename, policyname, cmd, roles::text[] AS roles, qual, with_check"
        " FROM pg_policies WHERE schemaname = 'app'",
        "SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class"
        " WHERE relnamespace = 'app'::regnamespace AND relkind = 'r'",
        "SELECT proname, prosecdef, pg_get_functiondef(oid) AS d FROM pg_proc"
        " WHERE pronamespace = 'app'::regnamespace",
        "SELECT name, checksum FROM migrations.applied",
    )
    return [sorted(tuple(map(str, r.values())) for r in run_sql(dsn, q)) for q in queries]


def test_v3_two_runners_at_once_apply_each_file_once(pg_cluster):
    import asyncio

    from api.migrate import migrate

    names = [f.name for f in _files()]
    single = new_database(pg_cluster)
    expected = _schema(pg_cluster.dsn(single))
    for attempt in range(10):
        name = new_database(pg_cluster, migrate=False)
        owner = pg_cluster.dsn(name, "arcazar_owner")

        async def both(dsn=owner):
            return await asyncio.gather(
                migrate(dsn, MIGRATIONS), migrate(dsn, MIGRATIONS), return_exceptions=True
            )

        first, second = asyncio.run(both())
        failed = [r for r in (first, second) if isinstance(r, BaseException)]
        assert failed == [], f"run {attempt + 1}: a runner failed: {failed!r}"
        assert sorted(first + second) == sorted(names), f"run {attempt + 1}: {first} {second}"
        assert _schema(pg_cluster.dsn(name)) == expected, f"run {attempt + 1}: schema differs"
