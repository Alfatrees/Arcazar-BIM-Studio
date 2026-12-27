"""V11: the migrations build the schema from empty, and each migration applies on top of the
one before it (R11). Forward-only files in `infra/migrations/`, run as `arcazar_owner`.
"""

import json

import asyncpg  # noqa: TID251 - the database's own refusals are the subject of these tests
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
        # B0.13 migration 0006: the approval records (R16).
        "approvals",
        # B0.14 migration 0007: texts, undo rows and the project pin (Q7, Q13, R39).
        "texts",
        "undo_steps",
        "project_pin",
        # B0.6 migration 0010: the rule sheet library and the stored rule results (R16, R36).
        "rule_sheet",
        "rule_sheet_version",
        "project_rule_result",
        # B0.6 migration 0011: the AI usage records (R14).
        "ai_usage",
        # B0.8 migration 0012: the feasibility reports.
        "reports",
        # B0.7 migration 0013: the agents, their runs, tasks, steps, calls and tokens.
        "agents",
        "agent_runs",
        "agent_tasks",
        "agent_steps",
        "agent_calls",
        "agent_tokens",
        # B0.9 migration 0016: the self-audit, and what a kept repair needs.
        "job_texts",
        "audit_switch",
        "audit_marks",
        "audit_runs",
        "issues",
        "issue_messages",
        "repairs",
        "report_remakes",
        # B0.29 migration 0019: a person's keys, their choices and caps, and what was spent.
        "ai_keys",
        "ai_settings",
        "ai_spending",
        # B0.29 migration 0020: the tool servers of a project, and what a person allowed.
        "tool_servers",
        "tool_server_tools",
        # B0.29 migration 0021: the AI of a project, and what its last run sent.
        "project_ai",
        "ai_sent",
        # B0.29 migration 0022: who put the invitation to connect an AI away.
        "ai_invitations",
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


# B0.13 module A, review of 2026-12-13: the runner checks a file without a number; job rows
# keep their identity; the project number is always the counter's; 0005 on existing data.


def test_a_file_without_a_number_is_checked_for_forcing(pg_cluster, tmp_path):
    from api.migrate import MigrationError, migrate_sync

    _copy(_files(), tmp_path)
    (tmp_path / "extra.sql").write_text(
        "CREATE TABLE app.notes (account_id uuid);\n"
        "ALTER TABLE app.notes ENABLE ROW LEVEL SECURITY;\n",
        encoding="utf-8",
    )
    name = new_database(pg_cluster, migrate=False)
    with pytest.raises(MigrationError) as raised:
        migrate_sync(pg_cluster.dsn(name, "arcazar_owner"), tmp_path)
    assert raised.value.code == "infra.migrations.not_forced"
    assert "app.notes" in str(raised.value)


def _account_and_project(dsn):
    account, project, option = (
        run_sql(dsn, "SELECT gen_random_uuid()::text AS u")[0]["u"] for _ in range(3)
    )
    run_sql(
        dsn,
        "INSERT INTO app.projects (project_id, account_id, name, current_option)"
        " VALUES ($1::uuid, $2::uuid, 'P', $3::uuid) RETURNING 1",
        project,
        account,
        option,
    )
    return account, project, option


def test_a_job_keeps_its_identity(database, pg_cluster):
    """Review item 1: no role, not even the worker during a claim, can move a job to another
    project or account, or change its id."""
    admin = pg_cluster.dsn(database)
    account, project, _ = _account_and_project(admin)
    other, elsewhere, _ = _account_and_project(admin)
    job = run_sql(
        admin,
        "INSERT INTO app.jobs (job_id, account_id, project_id, kind)"
        " VALUES (gen_random_uuid(), $1::uuid, $2::uuid, 'export') RETURNING job_id::text AS j",
        account,
        project,
    )[0]["j"]
    changes = (
        ("job_id", "gen_random_uuid()"),
        ("account_id", f"'{other}'::uuid"),
        ("project_id", f"'{elsewhere}'::uuid"),
    )
    for column, value in changes:
        with pytest.raises(Exception, match="server.jobs.identity_fixed"):
            run_sql(
                admin,
                f"UPDATE app.jobs SET {column} = {value} WHERE job_id = $1::uuid RETURNING 1",
                job,
            )
    # Its state still changes as the worker's claim changes it.
    run_sql(admin, "UPDATE app.jobs SET state = 'running' WHERE job_id = $1::uuid RETURNING 1", job)


def test_the_project_number_is_always_the_counters(database, pg_cluster):
    """Review item 7 (R15): a number sent with a new project is ignored; the server's role
    cannot change a project's number afterwards."""
    admin = pg_cluster.dsn(database)
    app = pg_cluster.dsn(database, "arcazar_app")
    account, project, _ = _account_and_project(admin)
    # The account's first project took number 1; a second one sent with 99 gets 2.
    second = run_sql(
        app,
        "INSERT INTO app.projects (project_id, account_id, name, current_option, project_number)"
        " VALUES (gen_random_uuid(), $1::uuid, 'Q', gen_random_uuid(), 99)"
        " RETURNING project_number",
        account,
        context=(account, ""),
    )
    assert second == [{"project_number": 2}]
    with pytest.raises(Exception, match="permission denied"):
        run_sql(
            app,
            "UPDATE app.projects SET project_number = 7 WHERE project_id = $1::uuid RETURNING 1",
            project,
            context=(account, project),
        )
    # A rename still works.
    run_sql(
        app,
        "UPDATE app.projects SET name = 'Renamed' WHERE project_id = $1::uuid RETURNING 1",
        project,
        context=(account, project),
    )


def test_0005_on_existing_data(pg_cluster, tmp_path):
    """Review item 2: 0005 applied to a database that already holds two accounts' work.
    Expected numbers by hand, from the creation dates below: account A's projects made on
    1, 3 and 2 January are numbered A1 = 1, A3 = 2, A2 = 3; account B's made on 5 and 4 January
    are B2 = 1, B1 = 2. Counters: A 3, B 2. Only the orphan layer row (its project is gone)
    is removed, and its removal is written to the audit log."""
    from api.migrate import migrate_sync

    files = _files()
    before = [f for f in files if f.name < FORCING]
    _copy(before, tmp_path / "before")
    _copy(files, tmp_path / "all")
    name = new_database(pg_cluster, migrate=False)
    owner, admin = pg_cluster.dsn(name, "arcazar_owner"), pg_cluster.dsn(name)
    migrate_sync(owner, tmp_path / "before")

    def uid():
        return run_sql(admin, "SELECT gen_random_uuid()::text AS u")[0]["u"]

    a, b = uid(), uid()
    made = {"A1": (a, "2026-01-01"), "A2": (a, "2026-01-03"), "A3": (a, "2026-01-02")}
    made |= {"B1": (b, "2026-01-05"), "B2": (b, "2026-01-04")}
    ids, options = {}, {}
    for label, (account, day) in made.items():
        ids[label], options[label] = uid(), uid()
        run_sql(
            admin,
            "INSERT INTO app.projects (project_id, account_id, name, current_option, created_at)"
            " VALUES ($1::uuid, $2::uuid, $3, $4::uuid, $5::text::timestamptz) RETURNING 1",
            ids[label],
            account,
            label,
            options[label],
            day,
        )
        run_sql(
            admin,
            "INSERT INTO app.options (account_id, project_id, option_id, name)"
            " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main') RETURNING 1",
            account,
            ids[label],
            options[label],
        )
    a1, o1 = ids["A1"], options["A1"]
    run_sql(
        admin,
        "INSERT INTO app.commands (account_id, project_id, option_id, sequence, author_person,"
        " kind, entry, time_ms) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, gen_random_uuid(),"
        " 'command', '{}', 0) RETURNING 1",
        a,
        a1,
        o1,
    )
    run_sql(
        admin,
        "INSERT INTO app.elements (account_id, project_id, option_id, element)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'e1') RETURNING 1",
        a,
        a1,
        o1,
    )
    job = uid()
    run_sql(
        admin,
        "INSERT INTO app.jobs (job_id, account_id, project_id, kind)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'export') RETURNING 1",
        job,
        a,
        a1,
    )
    run_sql(
        admin,
        "INSERT INTO app.exports (export_id, account_id, project_id, job_id, name, size,"
        " checksum, storage_path) VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,"
        " 'x.zip', 1, 'c', 'p') RETURNING 1",
        a,
        a1,
        job,
    )
    gone = uid()
    layer = (
        "INSERT INTO app.catalogue_layers (account_id, project_id, layer, version, content)"
        " VALUES ($1::uuid, $2::uuid, $3, 1, '{}') RETURNING 1"
    )
    run_sql(admin, layer, a, None, "office")
    run_sql(admin, layer, a, a1, "project")
    run_sql(admin, layer, a, gone, "project")  # the orphan: its project was deleted
    tables = ("projects", "options", "commands", "elements", "jobs", "exports")

    def counts():
        return {t: run_sql(admin, f"SELECT count(*) AS n FROM app.{t}")[0]["n"] for t in tables}

    held = counts()
    assert migrate_sync(owner, tmp_path / "all") == [f.name for f in files if f.name >= FORCING]
    assert counts() == held, "rows were lost"
    numbers = {
        r["name"]: r["project_number"]
        for r in run_sql(admin, "SELECT name, project_number FROM app.projects")
    }
    assert numbers == {"A1": 1, "A3": 2, "A2": 3, "B2": 1, "B1": 2}
    counters = {
        r["account"]: r["last_project_number"]
        for r in run_sql(
            admin,
            "SELECT account_id::text AS account, last_project_number FROM app.account_counters",
        )
    }
    assert counters == {a: 3, b: 2}
    layers = run_sql(
        admin,
        "SELECT layer, project_id::text AS project FROM app.catalogue_layers ORDER BY layer",
    )
    assert layers == [{"layer": "office", "project": None}, {"layer": "project", "project": a1}]
    removed = run_sql(
        admin,
        "SELECT account_id::text AS account, project_id::text AS project, detail->>'rows' AS rows"
        " FROM app.audit_log WHERE event = 'catalogue_layers_orphans_removed'",
    )
    assert removed == [{"account": a, "project": gone, "rows": "1"}]
    # The next project of account A gets 3 + 1 = 4.
    fourth = run_sql(
        pg_cluster.dsn(name, "arcazar_app"),
        "INSERT INTO app.projects (project_id, account_id, name, current_option)"
        " VALUES (gen_random_uuid(), $1::uuid, 'A4', gen_random_uuid()) RETURNING project_number",
        a,
        context=(a, ""),
    )
    assert fourth == [{"project_number": 4}]


def test_0005_refuses_a_layer_row_of_a_project_in_another_account(pg_cluster, tmp_path):
    """Review item 3: a project-layer row whose project exists in another account is not an
    orphan to delete: the link fails and 0005 does not apply."""
    from api.migrate import MigrationError, migrate_sync

    files = _files()
    _copy([f for f in files if f.name < FORCING], tmp_path / "before")
    _copy(files, tmp_path / "all")
    name = new_database(pg_cluster, migrate=False)
    owner, admin = pg_cluster.dsn(name, "arcazar_owner"), pg_cluster.dsn(name)
    migrate_sync(owner, tmp_path / "before")
    _, project, _ = _account_and_project(admin)
    stranger = run_sql(admin, "SELECT gen_random_uuid()::text AS u")[0]["u"]
    run_sql(
        admin,
        "INSERT INTO app.catalogue_layers (account_id, project_id, layer, version, content)"
        " VALUES ($1::uuid, $2::uuid, 'project', 1, '{}') RETURNING 1",
        stranger,
        project,
    )
    with pytest.raises(MigrationError, match="0005_forced.sql"):
        migrate_sync(owner, tmp_path / "all")
    left = run_sql(admin, "SELECT count(*) AS n FROM app.catalogue_layers")
    assert left[0]["n"] == 1, "the row of the wrong account must stay, not be deleted"


def test_0007_on_existing_data(pg_cluster, tmp_path):
    """B0.14 T10: 0007 applied to a database that already holds a log row. The row keeps every
    value it had, takes epoch 1 (Q9) and leaves the new columns empty; the key now names the
    epoch, so a second row with the same sequence in epoch 2 can be written beside it."""
    from api.migrate import migrate_sync

    files = _files()
    _copy([f for f in files if f.name < "0007"], tmp_path / "before")
    # Up to 0007 alone: the files after it are tested on their own.
    _copy([f for f in files if f.name < "0008"], tmp_path / "all")
    name = new_database(pg_cluster, migrate=False)
    owner, admin = pg_cluster.dsn(name, "arcazar_owner"), pg_cluster.dsn(name)
    migrate_sync(owner, tmp_path / "before")
    account, project, option, person = (
        run_sql(admin, "SELECT gen_random_uuid()::text AS u")[0]["u"] for _ in range(4)
    )
    run_sql(
        admin,
        "INSERT INTO app.projects (project_id, account_id, name, current_option)"
        " VALUES ($1::uuid, $2::uuid, 'P', $3::uuid) RETURNING 1",
        project,
        account,
        option,
    )
    run_sql(
        admin,
        "INSERT INTO app.options (account_id, project_id, option_id, name)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main') RETURNING 1",
        account,
        project,
        option,
    )
    run_sql(
        admin,
        "INSERT INTO app.commands (account_id, project_id, option_id, sequence, author_person,"
        " kind, entry, time_ms) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, $4::uuid, 'command',"
        " '{\"old\": true}', 7) RETURNING 1",
        account,
        project,
        option,
        person,
    )
    assert migrate_sync(owner, tmp_path / "all") == ["0007_model_core.sql"]
    rows = run_sql(
        admin,
        "SELECT sequence, author_person::text AS person, entry, time_ms, epoch, base_epoch,"
        " base_sequence, params_hash, engine, design_stage, change FROM app.commands",
    )
    assert rows == [
        {
            "sequence": 1,
            "person": person,
            "entry": '{"old": true}',
            "time_ms": 7,
            "epoch": 1,
            "base_epoch": None,
            "base_sequence": None,
            "params_hash": None,
            "engine": None,
            "design_stage": None,
            "change": None,
        }
    ]
    run_sql(
        admin,
        "INSERT INTO app.commands (account_id, project_id, option_id, epoch, sequence,"
        " author_person, kind, entry, time_ms) VALUES ($1::uuid, $2::uuid, $3::uuid, 2, 1,"
        " $4::uuid, 'command', '{}', 8) RETURNING 1",
        account,
        project,
        option,
        person,
    )


def test_0009_on_existing_data(pg_cluster, tmp_path):
    """B0.14 T11: 0009 applied to a database that already holds one of the project's own
    definitions (`prj.`). The row stays as it was; a catalogue definition (`arc.`) is taken
    after it, and any other family is still refused."""
    from api.migrate import migrate_sync

    files = _files()
    _copy([f for f in files if f.name < "0009"], tmp_path / "before")
    _copy([f for f in files if f.name < "0010"], tmp_path / "all")
    name = new_database(pg_cluster, migrate=False)
    owner, admin = pg_cluster.dsn(name, "arcazar_owner"), pg_cluster.dsn(name)
    migrate_sync(owner, tmp_path / "before")
    account, project, option = (
        run_sql(admin, "SELECT gen_random_uuid()::text AS u")[0]["u"] for _ in range(3)
    )
    run_sql(
        admin,
        "INSERT INTO app.projects (project_id, account_id, name, current_option)"
        " VALUES ($1::uuid, $2::uuid, 'P', $3::uuid) RETURNING 1",
        project,
        account,
        option,
    )
    run_sql(
        admin,
        "INSERT INTO app.options (account_id, project_id, option_id, name)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main') RETURNING 1",
        account,
        project,
        option,
    )
    define = (
        "INSERT INTO app.property_definitions (account_id, project_id, option_id, property_id,"
        ' definition) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, \'{"label": "L"}\') RETURNING 1'
    )
    run_sql(admin, define, account, project, option, "prj.fire_rating")
    assert migrate_sync(owner, tmp_path / "all") == ["0009_kind_definitions.sql"]
    run_sql(admin, define, account, project, option, "arc.block.floor_height")
    rows = run_sql(
        admin,
        "SELECT property_id, definition FROM app.property_definitions ORDER BY property_id",
    )
    assert rows == [
        {"property_id": "arc.block.floor_height", "definition": '{"label": "L"}'},
        {"property_id": "prj.fire_rating", "definition": '{"label": "L"}'},
    ]
    with pytest.raises(asyncpg.CheckViolationError):
        run_sql(admin, define, account, project, option, "xyz.thing")


def test_v20_0016_on_existing_data(pg_cluster, tmp_path):
    """B0.9 V20 (R19): 0016 on a database holding a project with a change and a rule result. Every
    row of the earlier tables stays as it was, the new tables are forced, a further result at the
    same change is taken and is the newest, and a change is counted from now on."""
    from api.migrate import migrate_sync

    files = _files()
    _copy([f for f in files if f.name < "0016"], tmp_path / "before")
    _copy([f for f in files if f.name < "0017"], tmp_path / "all")
    name = new_database(pg_cluster, migrate=False)
    owner, admin = pg_cluster.dsn(name, "arcazar_owner"), pg_cluster.dsn(name)
    migrate_sync(owner, tmp_path / "before")
    account, project, option = (
        run_sql(admin, "SELECT gen_random_uuid()::text AS u")[0]["u"] for _ in range(3)
    )
    where = (account, project, option)
    run_sql(
        admin,
        "INSERT INTO app.projects (account_id, project_id, name, current_option)"
        " VALUES ($1::uuid, $2::uuid, 'P', $3::uuid) RETURNING 1",
        *where,
    )
    run_sql(
        admin,
        "INSERT INTO app.options (account_id, project_id, option_id, name)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main') RETURNING 1",
        *where,
    )
    change = (
        "INSERT INTO app.commands (account_id, project_id, option_id, sequence, author_person,"
        " kind, entry, time_ms) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $1::uuid, 'command',"
        " '{}', 0) RETURNING 1"
    )
    result = (
        "INSERT INTO app.project_rule_result (account_id, project_id, option_id, sequence,"
        " core_version, state, error_code) VALUES ($1::uuid, $2::uuid, $3::uuid, 1, 'x',"
        " 'not_computed', $4) RETURNING 1"
    )
    run_sql(admin, change, *where, 1)
    run_sql(admin, result, *where, "first")
    tables = [
        r["t"]
        for r in run_sql(
            admin, "SELECT tablename::text AS t FROM pg_tables WHERE schemaname = 'app'"
        )
    ]

    def rows():
        # The two columns 0016 adds beside existing rows are left out of the comparison.
        return {
            t: run_sql(
                admin,
                "SELECT to_jsonb(r) - 'result_row' - 'state_hash' - 'result_hash' AS r"
                f" FROM app.{t} AS r ORDER BY 1",
            )
            for t in tables
        }

    before = rows()
    assert migrate_sync(owner, tmp_path / "all") == ["0016_audit.sql"]
    assert rows() == before
    unforced = run_sql(
        admin,
        "SELECT relname::text FROM pg_class WHERE relnamespace = 'app'::regnamespace"
        " AND relkind = 'r' AND NOT (relrowsecurity AND relforcerowsecurity)",
    )
    assert unforced == []
    run_sql(admin, result, *where, "second")
    newest = run_sql(
        admin,
        "SELECT error_code FROM app.project_rule_result ORDER BY sequence DESC, result_row DESC",
    )
    assert [r["error_code"] for r in newest] == ["second", "first"]
    assert run_sql(admin, "SELECT 1 FROM app.audit_marks") == []
    run_sql(admin, change, *where, 2)
    run_sql(admin, change, *where, 3)
    marks = run_sql(admin, "SELECT changes, audited, audited_whole FROM app.audit_marks")
    assert marks == [{"changes": 2, "audited": 0, "audited_whole": 0}]


def test_b026_0017_on_existing_data(pg_cluster, tmp_path):
    """B0.26 (backlog 55): 0017 on a database holding an unused approval. The approval stays, tied
    to no state, which the server reads as stale; the state of one given later cannot be
    changed."""
    from api.migrate import migrate_sync

    files = _files()
    _copy([f for f in files if f.name < "0017"], tmp_path / "before")
    _copy([f for f in files if f.name < "0018"], tmp_path / "all")
    name = new_database(pg_cluster, migrate=False)
    owner, admin = pg_cluster.dsn(name, "arcazar_owner"), pg_cluster.dsn(name)
    migrate_sync(owner, tmp_path / "before")
    account, project, option = (
        run_sql(admin, "SELECT gen_random_uuid()::text AS u")[0]["u"] for _ in range(3)
    )
    where = (account, project, option)
    run_sql(
        admin,
        "INSERT INTO app.projects (account_id, project_id, name, current_option)"
        " VALUES ($1::uuid, $2::uuid, 'P', $3::uuid) RETURNING 1",
        *where,
    )
    run_sql(
        admin,
        "INSERT INTO app.options (account_id, project_id, option_id, name)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main') RETURNING 1",
        *where,
    )

    def give(column: str = "", value: str = "") -> str:
        given: str = run_sql(
            admin,
            f"INSERT INTO app.approvals (approval_id, account_id, project_id, option_id{column},"
            f" action, person, made_by) VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid"
            f"{value}, 'register.rebuild', $1::uuid, 'person') RETURNING approval_id::text AS id",
            *where,
        )[0]["id"]
        return given

    old = give()
    everything = "SELECT to_jsonb(r) - 'given_at' AS r FROM app.approvals AS r"
    before = run_sql(admin, everything)
    assert migrate_sync(owner, tmp_path / "all") == ["0017_approval_state.sql"]
    assert run_sql(admin, everything) == before
    assert run_sql(admin, "SELECT approval_id::text AS id, given_at FROM app.approvals") == [
        {"id": old, "given_at": None}
    ]
    new = give(", given_at", ", 3")
    with pytest.raises(asyncpg.InsufficientPrivilegeError, match="server.approvals.once"):
        run_sql(
            admin,
            "UPDATE app.approvals SET given_at = 4, used_at = now()"
            " WHERE approval_id = $1::uuid RETURNING 1",
            new,
        )
    # An old one can still be marked used (the upgrade's, whose preview is its state).
    used = "UPDATE app.approvals SET used_at = now() WHERE approval_id = $1::uuid RETURNING 1"
    assert len(run_sql(admin, used, old)) == 1


def test_b027_0018_on_existing_data(pg_cluster, tmp_path):
    """B0.27 (R9 to R11): 0018 on a database holding an agent that a person changed, one that was
    proposed, and a run. No row changes. Afterwards an agent can propose a new agent and never
    write a further version of one."""
    from api.migrate import migrate_sync

    files = _files()
    _copy([f for f in files if f.name < "0018"], tmp_path / "before")
    _copy([f for f in files if f.name < "0019"], tmp_path / "all")
    name = new_database(pg_cluster, migrate=False)
    owner, admin = pg_cluster.dsn(name, "arcazar_owner"), pg_cluster.dsn(name)
    migrate_sync(owner, tmp_path / "before")
    where = tuple(run_sql(admin, "SELECT gen_random_uuid()::text AS u")[0]["u"] for _ in range(3))
    run_sql(
        admin,
        "INSERT INTO app.projects (account_id, project_id, name, current_option)"
        " VALUES ($1::uuid, $2::uuid, 'P', $3::uuid) RETURNING 1",
        *where,
    )
    run_sql(
        admin,
        "INSERT INTO app.options (account_id, project_id, option_id, name)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main') RETURNING 1",
        *where,
    )

    def add(agent: str, version: int, by: str) -> None:
        run_sql(
            admin,
            "INSERT INTO app.agents (account_id, project_id, agent_id, version, definition,"
            " enabled, made_by, person) VALUES ($1::uuid, $2::uuid, $3, $4, '{}', false, $5,"
            " $1::uuid) RETURNING 1",
            *where[:2],
            agent,
            version,
            by,
        )

    def begin(more: str = "", value: str = "") -> None:
        run_sql(
            admin,
            f"INSERT INTO app.agent_runs (account_id, project_id, run_id, person, request,"
            f" base_option, base_sequence, source, state{more}) VALUES ($1::uuid, $2::uuid,"
            f" gen_random_uuid(), $1::uuid, 'R', $3::uuid, 0, 'panel', 'finished'{value})"
            " RETURNING 1",
            *where,
        )

    add("namer", 1, "person")
    add("namer", 2, "person")
    add("counter", 1, "agent")
    begin()
    agents = "SELECT to_jsonb(r) AS r FROM app.agents AS r ORDER BY agent_id, version"
    runs = "SELECT to_jsonb(r) - 'trial' AS r FROM app.agent_runs AS r"
    before = run_sql(admin, agents), run_sql(admin, runs)
    assert migrate_sync(owner, tmp_path / "all") == ["0018_workspaces.sql"]
    assert (run_sql(admin, agents), run_sql(admin, runs)) == before
    assert run_sql(admin, "SELECT trial FROM app.agent_runs") == [{"trial": None}]

    add("counter", 2, "person")
    add("painter", 1, "agent")
    for agent, version in (("painter", 2), ("supervisor", 2)):
        with pytest.raises(asyncpg.CheckViolationError, match="an_agent_only_proposes"):
            add(agent, version, "agent")
    begin(", trial", ", 'namer'")
    with pytest.raises(asyncpg.CheckViolationError, match="trial"):
        begin(", trial", ", 'Not an id'")


SAID = "Its summary says: Three levels were added."


def _a_talk_that_is_quoted(admin):
    """A run, an issue that repeats its words, and a repair of it that a person kept: its account,
    project and run, and the tables that hold them."""
    ids = run_sql(
        admin,
        "SELECT gen_random_uuid()::text AS a, gen_random_uuid()::text AS p,"
        " gen_random_uuid()::text AS o, gen_random_uuid()::text AS r,"
        " gen_random_uuid()::text AS t, gen_random_uuid()::text AS i,"
        " gen_random_uuid()::text AS f",
    )[0]
    a, p, o, r, t, i, f = (ids[k] for k in "aportif")
    steps = json.dumps([{"step": "confirm", "words": f"The fault is there: {SAID}"}])
    into = {
        "projects (account_id, project_id, name, current_option)": (
            "$1::uuid, $2::uuid, 'P', $3::uuid",
            (a, p, o),
        ),
        "options (account_id, project_id, option_id, name)": (
            "$1::uuid, $2::uuid, $3::uuid, 'Main'",
            (a, p, o),
        ),
        "agent_runs (account_id, project_id, run_id, person, request, base_option, base_sequence,"
        " source, state)": (
            "$1::uuid, $2::uuid, $3::uuid, $1::uuid, 'R', $4::uuid, 0, 'panel', 'finished'",
            (a, p, r, o),
        ),
        "agent_tasks (account_id, project_id, task_id, run_id, number, round, role, agent_id, agent_version,"
        " title, request, state, profile)": (
            "$1::uuid, $2::uuid, $3::uuid, $4::uuid, 1, 1, 'worker', 'namer', '1', 'T', '{}', 'done', '{}'",
            (a, p, t, r),
        ),
        "issues (account_id, project_id, issue_id, number, matched_by, check_id, module, kind,"
        " severity, subject, place, evidence, repairable, state)": (
            "$1::uuid, $2::uuid, $3::uuid, 1, 'm', 'run.summary_matches_history',"
            " 'agents.runtime', 'project', 'medium', $4::uuid, 'run',"
            " jsonb_build_object('found', $5::text), 'yes', 'fixed'",
            (a, p, i, r, SAID),
        ),
        "issue_messages (account_id, project_id, issue_id, state, words)": (
            "$1::uuid, $2::uuid, $3::uuid, 'open', $4",
            (a, p, i, f"Found: {SAID}"),
        ),
        "repairs (account_id, project_id, repair_id, issue_id, asked_by, decided_by, state,"
        " before, steps)": (
            "$1::uuid, $2::uuid, $3::uuid, $4::uuid, $1::uuid, $1::uuid, 'kept',"
            " jsonb_build_object('found', $5::text), $6::jsonb",
            (a, p, f, i, SAID, steps),
        ),
    }
    for table, (values, given) in into.items():
        run_sql(admin, f"INSERT INTO app.{table} VALUES ({values}) RETURNING 1", *given)
    return a, p, r, [table.split()[0] for table in into]


def test_b029_0019_to_0023_on_existing_data(pg_cluster, tmp_path):
    """B0.29: 0019 to 0023 on a database that holds the work of an agent, an issue about it and a
    repair that a person kept. No row changes but for new, empty columns. Afterwards the words of
    the issue and of the repair can go, and nothing else of them can change."""
    from api.migrate import migrate_sync

    files = _files()
    _copy([f for f in files if f.name < "0019"], tmp_path / "before")
    _copy([f for f in files if f.name < "0024"], tmp_path / "all")
    name = new_database(pg_cluster, migrate=False)
    owner, admin = pg_cluster.dsn(name, "arcazar_owner"), pg_cluster.dsn(name)
    app = pg_cluster.dsn(name, "arcazar_app")
    migrate_sync(owner, tmp_path / "before")
    a, p, _, tables = _a_talk_that_is_quoted(admin)

    def rows():
        return {
            n: run_sql(admin, f"SELECT jsonb_strip_nulls(to_jsonb(x)) AS r FROM app.{n} x")
            for n in tables
        }

    before = rows()
    assert migrate_sync(owner, tmp_path / "all") == [
        f.name for f in files if "0019" <= f.name < "0024"
    ]
    assert rows() == before

    def change(sql: str, *given: str):
        return run_sql(app, f"UPDATE app.{sql} RETURNING 1", *given, context=(a, p))

    gone = "The words of this talk were deleted."
    other = json.dumps([{"step": "confirm", "words": "Other words."}])
    for wrong in (
        "issue_messages SET words = 'Other words.'",
        "repairs SET state = 'refused'",
        "repairs SET before = '{}'",
        "repairs SET steps = '[]'",
        f"repairs SET steps = '{other}'",
        "repairs SET act = '{}'",
    ):
        with pytest.raises(asyncpg.InsufficientPrivilegeError):
            change(wrong)
    assert rows() == before
    left = json.dumps([{"step": "confirm", "words": gone}])
    assert len(change("issue_messages SET words = $1", gone)) == 1
    found = json.dumps({"found": gone})
    assert len(change("repairs SET before = $1::jsonb, steps = $2::jsonb", found, left)) == 1


def test_b029_0023_clears_the_talks_that_were_deleted_before_it(pg_cluster, tmp_path):
    """Deleting a talk came with 0021 and left its words in the self-audit. 0023 takes them out for
    the talks deleted already, in every account, and for no other."""
    from api.migrate import migrate_sync

    files = _files()
    _copy([f for f in files if f.name < "0023"], tmp_path / "before")
    _copy([f for f in files if f.name < "0024"], tmp_path / "all")
    name = new_database(pg_cluster, migrate=False)
    owner, admin = pg_cluster.dsn(name, "arcazar_owner"), pg_cluster.dsn(name)
    migrate_sync(owner, tmp_path / "before")
    deleted = [_a_talk_that_is_quoted(admin) for _ in range(2)]
    kept = _a_talk_that_is_quoted(admin)
    run_sql(
        admin,
        "UPDATE app.agent_runs SET request = '', forgotten_at = now()"
        " WHERE run_id = ANY ($1::uuid[]) RETURNING 1",
        [d[2] for d in deleted],
    )

    def quoted():
        return {
            (table, r["p"])
            for table in ("issues", "issue_messages", "repairs")
            for r in run_sql(
                admin,
                f"SELECT project_id::text AS p FROM app.{table} x"
                " WHERE strpos(x::text, 'Three levels') > 0",
            )
        }

    assert len(quoted()) == 9
    assert migrate_sync(owner, tmp_path / "all") == ["0023_audit_words.sql"]
    assert quoted() == {(table, kept[1]) for table in ("issues", "issue_messages", "repairs")}
    assert [r["s"] for r in run_sql(admin, "SELECT state AS s FROM app.repairs")] == ["kept"] * 3


def test_b09_a_change_is_stored_when_counting_it_fails(pg_cluster):
    """The count of changes never stops a save, and several changes of one save count once."""
    name = new_database(pg_cluster)
    admin = pg_cluster.dsn(name)
    ids = [run_sql(admin, "SELECT gen_random_uuid()::text AS u")[0]["u"] for _ in range(3)]
    save = (
        "INSERT INTO app.commands (account_id, project_id, option_id, sequence, author_person,"
        " kind, entry, time_ms) SELECT '{0}', '{1}', '{2}', n, '{0}', 'command', '{{}}', 0"
        " FROM generate_series({3}, {4}) AS n;"
    )
    run_sql(
        admin,
        "INSERT INTO app.projects (account_id, project_id, name, current_option)"
        f" VALUES ('{ids[0]}', '{ids[1]}', 'P', '{ids[2]}');"
        "INSERT INTO app.options (account_id, project_id, option_id, name)"
        f" VALUES ('{ids[0]}', '{ids[1]}', '{ids[2]}', 'Main');",
    )
    run_sql(admin, save.format(*ids, 1, 50))
    assert run_sql(admin, "SELECT changes FROM app.audit_marks") == [{"changes": 1}]
    run_sql(admin, "ALTER TABLE app.audit_marks RENAME COLUMN changes TO broken")
    run_sql(admin, save.format(*ids, 51, 51))
    assert run_sql(admin, "SELECT count(*) AS n FROM app.commands") == [{"n": 51}]
