"""V8: the database refuses cross-project access by itself (R8). Direct queries as the
server's role, `arcazar_app`, with no server in between.

Three cases: no settings; A's account with A2's project; B's account with A1's project. In each,
no row of A1 is returned from any table; with no settings, no row at all (log section 1, item 2).
"""

import asyncio
import uuid

import asyncpg
import pytest
from server_kit import create_project, run_sql, set_info

pytestmark = pytest.mark.database

TABLES = (
    "users",
    "projects",
    "options",
    "commands",
    "snapshots",
    "jobs",
    "uploads",
    "exports",
    "audit_log",
    # Written by the server since B0.14 T11 and T12 (backlog 102 a): the pin, the texts a
    # change writes and its undo steps.
    "project_pin",
    "texts",
    "undo_steps",
)


@pytest.fixture
def three(server, server_env, person):
    a, b = person("subject-a"), person("subject-b")
    a1 = create_project(a, "A1")
    a2 = create_project(a, "A2")
    create_project(b, "B1")
    a.ok("POST", f"/projects/{a1}/commands", json={"command": set_info("A1 named")})
    a.ok("POST", f"/projects/{a1}/uploads?name=f.txt", content=b"file")
    a.ok("POST", f"/projects/{a1}/export", json={})
    from api.jobs.worker import run_pending

    asyncio.run(run_pending(server_env.worker_settings()))
    accounts = {
        r["subject"]: r["account_id"]
        for r in server_env.admin("SELECT subject, account_id::text FROM app.users")
    }
    for table in TABLES[1:]:
        if table != "audit_log":
            assert (
                server_env.admin(
                    f"SELECT count(*) AS n FROM app.{table} WHERE project_id = $1::uuid", a1
                )[0]["n"]
                > 0
            ), f"nothing of A1 planted in {table}"
    return {"a": accounts["subject-a"], "b": accounts["subject-b"], "a1": a1, "a2": a2}


def _count(server_env, table, account, project, of):
    """Rows of `table` belonging to `of` (an account for users, else a project), seen as the
    server's role with the given account and project settings."""
    column = "account_id" if table == "users" else "project_id"
    rows = server_env.as_app(
        f"SELECT count(*) AS n FROM app.{table} WHERE {column} = $1::uuid",
        of,
        context=(account, project),
    )
    return rows[0]["n"]


def test_no_settings_sees_no_rows(three, server_env):
    for table in TABLES:
        rows = server_env.as_app(f"SELECT count(*) AS n FROM app.{table}")
        assert rows[0]["n"] == 0, table


def test_a_with_a2_sees_no_row_of_a1(three, server_env):
    for table in TABLES:
        if table == "users":
            continue
        assert _count(server_env, table, three["a"], three["a2"], three["a1"]) == 0, table


def test_b_with_a1_sees_no_row_of_a1_or_a(three, server_env):
    for table in TABLES:
        target = three["a"] if table == "users" else three["a1"]
        assert _count(server_env, table, three["b"], three["a1"], target) == 0, table


def test_the_role_cannot_bypass_or_change_the_rules(server_env, three):
    role = server_env.admin(
        "SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'arcazar_app'"
    )[0]
    assert role == {"rolsuper": False, "rolbypassrls": False}
    owned = server_env.admin(
        "SELECT count(*) AS n FROM pg_tables WHERE tableowner = 'arcazar_app'"
    )[0]["n"]
    assert owned == 0
    for table in TABLES:
        rls = server_env.admin(
            "SELECT relrowsecurity FROM pg_class WHERE oid = $1::regclass", f"app.{table}"
        )
        assert rls[0]["relrowsecurity"] is True, table
    with pytest.raises(Exception, match="must be owner"):
        server_env.as_app("ALTER TABLE app.projects DISABLE ROW LEVEL SECURITY")


def test_only_the_worker_role_can_call_the_cross_account_job_functions(server_env, three):
    """Review finding 6 (D-036): the two functions that look across accounts are the worker's
    alone. The server's role is refused them; the worker's role is no stronger than the
    server's in every other way."""
    for call in ("SELECT * FROM app.claim_job(60)", "SELECT app.expire_jobs()"):
        with pytest.raises(Exception, match="permission denied"):
            server_env.as_app(call)
    worker = server_env.admin(
        "SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles"
        " WHERE rolname = 'arcazar_worker'"
    )[0]
    assert not any(worker.values()), worker
    owned = server_env.admin(
        "SELECT count(*) AS n FROM pg_tables WHERE tableowner = 'arcazar_worker'"
    )[0]["n"]
    assert owned == 0
    # The worker's own role sees no rows without settings, exactly as the server's.
    worker_dsn = server_env.cluster.dsn(server_env.database, "arcazar_worker")
    for table in TABLES:
        assert run_sql(worker_dsn, f"SELECT count(*) AS n FROM app.{table}")[0]["n"] == 0


def test_a_row_cannot_be_written_into_another_account(three, server_env):
    sql = (
        "INSERT INTO app.projects (project_id, account_id, name, current_option) "
        "VALUES (gen_random_uuid(), $1::uuid, 'planted', gen_random_uuid()) RETURNING 1"
    )
    with pytest.raises(Exception, match="row-level security"):
        server_env.as_app(sql, three["a"], context=(three["b"], ""))


# B0.13 module A (`infra.migrations`), checks V1 and V4 to V9 (R1, R3, R5 to R9; D-105, D-117).

# The 13 tables of R1. With them, from B0.13: the account's project counter (0005) and the
# approval table (0006), so at least 13 + 1 = 14 once the counter exists (V1).
REQUIRED_TABLES = {
    "users",
    "projects",
    "options",
    "commands",
    "snapshots",
    "jobs",
    "uploads",
    "exports",
    "audit_log",
    "elements",
    "property_definitions",
    "register_state",
    "catalogue_layers",
    # B0.6 migration 0010 (R36, V38): the rule sheet library and the stored rule results.
    "rule_sheet",
    "rule_sheet_version",
    "project_rule_result",
    # B0.6 migration 0011 (R36, V38): the AI usage records.
    "ai_usage",
    # B0.8 migration 0012 (R12, V11): the feasibility reports.
    "reports",
    # B0.7 migration 0013 (R16, V17): the agents, their runs, tasks, steps, calls and tokens.
    "agents",
    "agent_runs",
    "agent_tasks",
    "agent_steps",
    "agent_calls",
    "agent_tokens",
    # B0.9 migration 0016 (R19, V14, V20): the self-audit, and what a kept repair needs.
    "job_texts",
    "audit_switch",
    "audit_marks",
    "audit_runs",
    "issues",
    "issue_messages",
    "repairs",
    "report_remakes",
    # B0.29 migration 0020 (R11 to R13, V6): the tool servers of a project.
    "tool_servers",
    "tool_server_tools",
    # B0.29 migration 0021 (R14, V7): the AI of a project, and what its last run sent.
    "project_ai",
    "ai_sent",
}
APP_TABLES = (
    "SELECT c.relname AS name, c.relrowsecurity AS on, c.relforcerowsecurity AS forced"
    " FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace"
    " WHERE n.nspname = 'app' AND c.relkind IN ('r', 'p') ORDER BY c.relname"
)


def _columns(server_env, table):
    return {
        r["column_name"]
        for r in server_env.admin(
            "SELECT column_name FROM information_schema.columns"
            " WHERE table_schema = 'app' AND table_name = $1",
            table,
        )
    }


def test_v1_every_table_has_row_level_security_forced(server_env):
    tables = server_env.admin(APP_TABLES)
    names = {t["name"] for t in tables}
    assert names >= REQUIRED_TABLES, REQUIRED_TABLES - names
    unforced = [t["name"] for t in tables if not (t["on"] and t["forced"])]
    assert unforced == [], f"row-level security not switched on and forced: {unforced}"
    assert len(tables) >= 14, f"{len(tables)} tables in schema app, expected at least 14"


def test_v4_separate_read_and_write_rules(server_env):
    policies = server_env.admin(
        "SELECT tablename, policyname, cmd, roles::text[] AS roles FROM pg_policies"
        " WHERE schemaname = 'app'"
    )
    both = [(p["tablename"], p["policyname"]) for p in policies if p["cmd"] == "ALL"]
    assert both == [], f"policies for both reading and writing (FOR ALL): {both}"
    for table in (t["name"] for t in server_env.admin(APP_TABLES)):
        if "account_id" not in _columns(server_env, table):
            continue
        # Policies that reach the server's role: for PUBLIC or for arcazar_app by name.
        cmds = {
            p["cmd"]
            for p in policies
            if p["tablename"] == table and {"public", "arcazar_app"} & set(p["roles"])
        }
        assert "SELECT" in cmds, f"app.{table} has no SELECT policy for the server's role"
        for write in ("INSERT", "UPDATE", "DELETE"):
            # A grant on the table or on any of its columns (DELETE has no column form).
            check = "has_table_privilege" if write == "DELETE" else "has_any_column_privilege"
            granted = server_env.admin(
                f"SELECT {check}('arcazar_app', $1, $2) AS g", f"app.{table}", write
            )[0]["g"]
            if granted:
                assert write in cmds, f"app.{table}: {write} is granted but has no policy"


def test_v5_office_layer_is_written_only_with_no_project_set(three, server_env):
    a, a1 = three["a"], three["a1"]
    server_env.admin(
        "INSERT INTO app.catalogue_layers (account_id, project_id, layer, version, content)"
        " VALUES ($1::uuid, NULL, 'office', 1, '{}') RETURNING version",
        a,
    )
    insert = (
        "INSERT INTO app.catalogue_layers (account_id, project_id, layer, version, content)"
        " VALUES ($1::uuid, NULL, 'office', $2, '{}') RETURNING version"
    )
    office = (
        "SELECT count(*) AS n FROM app.catalogue_layers WHERE layer = 'office' AND version = $1"
    )
    # (a) Inside project A1: the write is refused and nothing is added; the read still works.
    with pytest.raises(Exception, match="row-level security"):
        server_env.as_app(insert, a, 50, context=(a, a1))
    assert server_env.admin(office, 50)[0]["n"] == 0
    seen = server_env.as_app(
        "SELECT count(*) AS n FROM app.catalogue_layers WHERE layer = 'office'", context=(a, a1)
    )
    assert seen[0]["n"] == 1, "A's one office-layer row is readable from A's project"
    # (b) With no project set, the office-layer row is stored.
    server_env.as_app(insert, a, 51, context=(a, ""))
    assert server_env.admin(office, 51)[0]["n"] == 1


def test_v6_links_include_the_account_and_the_project(three, server_env):
    keys = server_env.admin(
        "SELECT c.conname, c.conrelid::regclass::text AS source,"
        " c.confrelid::regclass::text AS target,"
        " ARRAY(SELECT a.attname::text FROM pg_attribute a"
        "       WHERE a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)) AS columns"
        " FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace"
        " WHERE c.contype = 'f' AND n.nspname = 'app'"
    )
    both = {"account_id", "project_id"}
    carry = {
        t["name"] for t in server_env.admin(APP_TABLES) if both <= _columns(server_env, t["name"])
    }
    short = [
        (k["conname"], k["source"], k["target"], k["columns"])
        for k in keys
        if k["source"].removeprefix("app.") in carry
        and k["target"].removeprefix("app.") in carry
        and not both <= set(k["columns"])
    ]
    assert short == [], f"links without both the account and the project: {short}"
    # A command of account B naming an option of A's project A1 is refused by the link.
    option = server_env.admin(
        "SELECT option_id::text AS o FROM app.options WHERE project_id = $1::uuid", three["a1"]
    )[0]["o"]
    with pytest.raises(Exception, match="foreign key"):
        server_env.as_app(
            "INSERT INTO app.commands (account_id, project_id, option_id, sequence,"
            " author_person, kind, entry, time_ms) VALUES ($1::uuid, $2::uuid, $3::uuid, 999,"
            " gen_random_uuid(), 'command', '{}', 0) RETURNING 1",
            three["b"],
            three["a1"],
            option,
            context=(three["b"], three["a1"]),
        )
    assert (
        server_env.admin("SELECT count(*) AS n FROM app.commands WHERE sequence = 999")[0]["n"] == 0
    )


def test_v7_catalogue_layers_key_and_link_to_its_project(three, server_env, person):
    primary = server_env.admin(
        "SELECT count(*) AS n FROM pg_index"
        " WHERE indrelid = 'app.catalogue_layers'::regclass AND indisprimary"
    )
    assert primary[0]["n"] == 1, "app.catalogue_layers has no primary key"
    a, a1 = three["a"], three["a1"]
    plant = (
        "INSERT INTO app.catalogue_layers (account_id, project_id, layer, version, content)"
        " VALUES ($1::uuid, $2::uuid, $3, 1, '{}') RETURNING version"
    )
    server_env.admin(plant, a, a1, "project")
    server_env.admin(plant, a, None, "office")
    person("subject-a").ok("DELETE", f"/projects/{a1}", json={"confirm_name": "A1"})
    left = server_env.admin(
        "SELECT count(*) AS n FROM app.catalogue_layers WHERE project_id = $1::uuid", a1
    )
    assert left[0]["n"] == 0, "the deleted project's layer rows are left behind"
    office = server_env.admin(
        "SELECT count(*) AS n FROM app.catalogue_layers"
        " WHERE account_id = $1::uuid AND layer = 'office'",
        a,
    )
    assert office[0]["n"] == 1, "the office layer must stay"


def test_v8_an_export_links_to_a_job_of_its_own_project(three, server_env):
    a, a1, a2 = three["a"], three["a1"], three["a2"]
    own = server_env.admin(
        "SELECT job_id::text AS j FROM app.jobs WHERE project_id = $1::uuid", a1
    )[0]["j"]
    other = server_env.admin(
        "INSERT INTO app.jobs (job_id, account_id, project_id, kind)"
        " VALUES (gen_random_uuid(), $1::uuid, $2::uuid, 'export') RETURNING job_id::text AS j",
        a,
        a2,
    )[0]["j"]
    insert = (
        "INSERT INTO app.exports (export_id, account_id, project_id, job_id, name, size,"
        " checksum, storage_path) VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid,"
        " 'v8.zip', 1, 'x', 'p') RETURNING 1"
    )
    for job in ("00000000-0000-0000-0000-0000000000f8", other):
        with pytest.raises(Exception, match="foreign key"):
            server_env.as_app(insert, a, a1, job, context=(a, a1))
    server_env.as_app(insert, a, a1, own, context=(a, a1))
    stored = server_env.admin("SELECT job_id::text AS j FROM app.exports WHERE name = 'v8.zip'")
    assert stored == [{"j": own}]


def test_v9_no_role_bypasses_row_level_security(server_env):
    strong = server_env.admin(
        "SELECT rolname FROM pg_roles WHERE (rolsuper OR rolbypassrls)"
        " AND rolname <> 'postgres' AND rolname NOT LIKE 'pg\\_%'"
    )
    assert strong == [], strong
    owned = server_env.admin(
        "SELECT count(*) AS n FROM pg_tables WHERE schemaname = 'app' AND tableowner = 'arcazar_app'"
    )
    assert owned[0]["n"] == 0


def test_r3_job_functions_run_as_the_worker_under_its_own_policy(server_env):
    """R3 (D-122 item 1): the two job functions are SECURITY INVOKER, reading across accounts
    through a policy on app.jobs for arcazar_worker alone; the six register functions keep
    SECURITY DEFINER and run under the forced policies."""
    definer = {
        r["proname"]: r["prosecdef"]
        for r in server_env.admin(
            "SELECT p.proname, p.prosecdef FROM pg_proc p"
            " JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'app'"
        )
    }
    assert definer["claim_job"] is False and definer["expire_jobs"] is False, definer
    for name in (
        "register_guard",
        "register_upsert",
        "register_definitions",
        "register_write",
        "register_mark_stale",
        "register_replace",
    ):
        assert definer[name] is True, name
    worker = server_env.admin(
        "SELECT cmd, roles::text[] AS roles FROM pg_policies"
        " WHERE schemaname = 'app' AND tablename = 'jobs' AND 'arcazar_worker' = ANY (roles)"
    )
    assert worker and all(p["roles"] == ["arcazar_worker"] for p in worker), worker
    # The server's role is not a member of the worker's, so the worker's policy never
    # reaches it (the worker is a member of the server's role, not the other way round).
    member = server_env.admin("SELECT pg_has_role('arcazar_app', 'arcazar_worker', 'MEMBER') AS m")[
        0
    ]["m"]
    assert member is False


# B0.6 module E (`infra.migrations`), checks V17 (tables) and V38 (R16, R36; D-105).

_SHEET = (
    "INSERT INTO app.rule_sheet (account_id, sheet_key, created_by)"
    " VALUES ($1::uuid, $2, gen_random_uuid()) RETURNING sheet_id::text AS s"
)
_VERSION = (
    "INSERT INTO app.rule_sheet_version (account_id, sheet_id, version, sheet_version, content,"
    " created_by) VALUES ($1::uuid, $2::uuid, $3, $4, '{}', gen_random_uuid()) RETURNING 1"
)


def test_v38_the_library_is_read_in_any_project_of_its_account_and_written_only_outside(
    three, server_env
):
    a, b, a1 = three["a"], three["b"], three["a1"]
    # (a) Inside project A1 a sheet cannot be added; nothing is stored.
    with pytest.raises(Exception, match="row-level security"):
        server_env.as_app(_SHEET, a, "IN-A1", context=(a, a1))
    assert server_env.admin("SELECT count(*) AS n FROM app.rule_sheet")[0]["n"] == 0
    # (b) With no project set, A's own sheet and its first version are stored.
    sheet = server_env.as_app(_SHEET, a, "TEST-A", context=(a, ""))[0]["s"]
    server_env.as_app(_VERSION, a, sheet, 1, "1", context=(a, ""))
    # A version cannot be added from inside a project either.
    with pytest.raises(Exception, match="row-level security"):
        server_env.as_app(_VERSION, a, sheet, 2, "2", context=(a, a1))
    # (c) Read by A inside any of its projects, and with no project.
    for project in (a1, three["a2"], ""):
        for table in ("rule_sheet", "rule_sheet_version"):
            seen = server_env.as_app(f"SELECT count(*) AS n FROM app.{table}", context=(a, project))
            assert seen[0]["n"] == 1, (table, project)
    # (d) Never by B, nor with no settings, nor written by B into A's account.
    for context in ((b, ""), (b, a1), None):
        for table in ("rule_sheet", "rule_sheet_version"):
            seen = server_env.as_app(f"SELECT count(*) AS n FROM app.{table}", context=context)
            assert seen[0]["n"] == 0, (table, context)
    with pytest.raises(Exception, match="row-level security"):
        server_env.as_app(_SHEET, a, "PLANTED", context=(b, ""))
    with pytest.raises(Exception, match="row-level security|foreign key"):
        server_env.as_app(_VERSION, a, sheet, 2, "2", context=(b, ""))


def test_v38_a_stored_sheet_version_is_never_changed_or_removed(three, server_env):
    a = three["a"]
    sheet = server_env.as_app(_SHEET, a, "TEST-A", context=(a, ""))[0]["s"]
    server_env.as_app(_VERSION, a, sheet, 1, "1", context=(a, ""))
    for sql in (
        "UPDATE app.rule_sheet_version SET content = '{\"x\": 1}' RETURNING 1",
        "DELETE FROM app.rule_sheet_version RETURNING 1",
        "UPDATE app.rule_sheet SET sheet_key = 'other' RETURNING 1",
        "DELETE FROM app.rule_sheet RETURNING 1",
    ):
        with pytest.raises(Exception, match="permission denied"):
            server_env.as_app(sql, context=(a, ""))
    # One sheet version is stored once: the same `header.version` again is refused.
    with pytest.raises(Exception, match="rule_sheet_version_once"):
        server_env.as_app(_VERSION, a, sheet, 2, "1", context=(a, ""))


def test_v38_stored_rule_results_stay_in_their_project(three, server_env):
    a, b, a1, a2 = three["a"], three["b"], three["a1"], three["a2"]
    option = server_env.admin(
        "SELECT option_id::text AS o FROM app.options WHERE project_id = $1::uuid", a1
    )[0]["o"]
    insert = (
        "INSERT INTO app.project_rule_result (account_id, project_id, option_id, sequence,"
        " core_version, state, error_code) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, '0.6.0',"
        " 'not_computed', 'core.rules.planted') RETURNING 1"
    )
    server_env.as_app(insert, a, a1, option, 1, context=(a, a1))
    # Written in A1's name from A2 or from B: refused.
    for context in ((a, a2), (b, a1)):
        with pytest.raises(Exception, match="row-level security"):
            server_env.as_app(insert, a, a1, option, 2, context=context)
    # Read only inside A1.
    count = "SELECT count(*) AS n FROM app.project_rule_result"
    assert server_env.as_app(count, context=(a, a1))[0]["n"] == 1
    for context in ((a, a2), (a, ""), (b, a1), None):
        assert server_env.as_app(count, context=context)[0]["n"] == 0, context
    # A result names its option in its own project: another project's option is refused.
    other = server_env.admin(
        "SELECT option_id::text AS o FROM app.options WHERE project_id = $1::uuid", a2
    )[0]["o"]
    with pytest.raises(Exception, match="foreign key"):
        server_env.as_app(insert, a, a1, other, 3, context=(a, a1))
    # A result is either computed with its result, or not computed with its error code.
    half = (
        "INSERT INTO app.project_rule_result (account_id, project_id, option_id, sequence,"
        " core_version, state) VALUES ($1::uuid, $2::uuid, $3::uuid, 4, '0.6.0', 'computed')"
        " RETURNING 1"
    )
    with pytest.raises(Exception, match="check constraint"):
        server_env.as_app(half, a, a1, option, context=(a, a1))
    # Never changed or removed by the server.
    for sql in (
        "UPDATE app.project_rule_result SET sequence = 9 RETURNING 1",
        "DELETE FROM app.project_rule_result RETURNING 1",
    ):
        with pytest.raises(Exception, match="permission denied"):
            server_env.as_app(sql, context=(a, a1))


def test_ff14_the_history_is_only_ever_added_to(three, server_env, person):
    """INV-03: neither the server's role nor a role above it changes or removes a row of the
    history. A whole project is still deleted with its history."""
    place = (three["a"], three["a1"])
    before = server_env.admin("SELECT * FROM app.commands ORDER BY project_id, option_id, sequence")
    assert before
    for change in (
        "UPDATE app.commands SET entry = '{}' WHERE project_id = $1::uuid RETURNING 1",
        "DELETE FROM app.commands WHERE project_id = $1::uuid RETURNING 1",
        "UPDATE app.snapshots SET sequence = 0 WHERE project_id = $1::uuid RETURNING 1",
        "DELETE FROM app.snapshots WHERE project_id = $1::uuid RETURNING 1",
        "DELETE FROM app.options WHERE project_id = $1::uuid RETURNING 1",
    ):
        with pytest.raises(asyncpg.InsufficientPrivilegeError):
            server_env.as_app(change, three["a1"], context=place)
        with pytest.raises(asyncpg.RaiseError, match="history is only added to"):
            server_env.admin(change, three["a1"])
    for table in ("commands", "snapshots"):
        with pytest.raises(asyncpg.RaiseError, match="history is only added to"):
            server_env.admin(f"TRUNCATE app.{table}")
    after = server_env.admin("SELECT * FROM app.commands ORDER BY project_id, option_id, sequence")
    assert after == before
    person("subject-a").ok("DELETE", f"/projects/{three['a1']}", json={"confirm_name": "A1"})
    for table in ("options", "commands", "snapshots"):
        left = f"SELECT count(*) AS n FROM app.{table} WHERE project_id = $1::uuid"
        assert server_env.admin(left, three["a1"])[0]["n"] == 0, table


# B0.9 (`server.audit`), checks V14 and V29 (R14, R30; D-184).


def _plant_audit(server_env, three):
    """One row of A1 in each table of 0016 (the switch is the account's), as the superuser."""
    a, a1 = three["a"], three["a1"]
    job = server_env.admin("SELECT job_id::text AS j FROM app.jobs WHERE project_id = $1::uuid", a1)
    job = job[0]["j"]
    new = "gen_random_uuid()"
    server_env.admin(
        "INSERT INTO app.job_texts (account_id, project_id, job_id, field, text)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'planted', 'planted') RETURNING 1",
        a,
        a1,
        job,
    )
    server_env.admin(
        "INSERT INTO app.audit_switch (account_id, is_off) VALUES ($1::uuid, false) RETURNING 1", a
    )
    server_env.admin(
        "INSERT INTO app.audit_runs (account_id, project_id, audit_id, reason, whole, state)"
        f" VALUES ($1::uuid, $2::uuid, {new}, 'request', true, 'done') RETURNING 1",
        a,
        a1,
    )
    issue = server_env.admin(
        "INSERT INTO app.issues (account_id, project_id, issue_id, number, matched_by, check_id,"
        " module, kind, severity, place, evidence, repairable, state) VALUES ($1::uuid, $2::uuid,"
        f" {new}, 1, 'x', 'x', 'core.model', 'project', 'low', 'site', '{{}}', 'yes', 'open')"
        " RETURNING issue_id::text AS i",
        a,
        a1,
    )[0]["i"]
    server_env.admin(
        "INSERT INTO app.issue_messages (account_id, project_id, issue_id, state, words)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'open', 'planted') RETURNING 1",
        a,
        a1,
        issue,
    )
    repair = server_env.admin(
        "INSERT INTO app.repairs (account_id, project_id, repair_id, issue_id, asked_by, state)"
        f" VALUES ($1::uuid, $2::uuid, {new}, $3::uuid, $1::uuid, 'proposed')"
        " RETURNING repair_id::text AS r",
        a,
        a1,
        issue,
    )[0]["r"]
    server_env.admin(
        "INSERT INTO app.reports (account_id, project_id, report_id, option_id, sequence,"
        " state_hash, template_id, template_version, pdf_path, xlsx_path, manifest_path)"
        f" VALUES ($1::uuid, $2::uuid, $3::uuid, {new}, 1, 'h', 't', '1', 'p', 'x', 'm')"
        " RETURNING 1",
        a,
        a1,
        job,
    )
    server_env.admin(
        "INSERT INTO app.report_remakes (account_id, project_id, report_id, repair_id, pdf_path,"
        " xlsx_path, manifest_path) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, 'p', 'x', 'm')"
        " RETURNING 1",
        a,
        a1,
        job,
        repair,
    )
    return issue, repair, job


IN_PROJECT = (
    "job_texts",
    "audit_marks",
    "audit_runs",
    "issues",
    "issue_messages",
    "repairs",
    "report_remakes",
)


def test_v14_the_audits_tables_are_read_in_their_own_project_only(three, server_env):
    a, b, a1, a2 = three["a"], three["b"], three["a1"], three["a2"]
    _plant_audit(server_env, three)
    worker = server_env.cluster.dsn(server_env.database, "arcazar_worker")
    for table in IN_PROJECT:
        own = f"SELECT count(*) AS n FROM app.{table} WHERE project_id = $1::uuid"
        assert server_env.as_app(own, a1, context=(a, a1))[0]["n"] > 0, table
        for context in ((a, a2), (a, ""), (b, a1), None):
            assert server_env.as_app(own, a1, context=context)[0]["n"] == 0, (table, context)
            assert run_sql(worker, own, a1, context=context)[0]["n"] == 0, (table, context)
        # Nothing of A1 is written from A2 or from B.
        copy = f"INSERT INTO app.{table} SELECT * FROM jsonb_populate_record(NULL::app.{table}, $1)"
        row = server_env.admin(
            f"SELECT to_jsonb(t)::text AS r FROM app.{table} AS t WHERE project_id = $1::uuid", a1
        )[0]["r"]
        for context in ((a, a2), (b, a1)):
            with pytest.raises(Exception, match="row-level security|non-DEFAULT value"):
                server_env.as_app(copy + " RETURNING 1", row, context=context)
    # The switch is the account's own.
    switch = "SELECT count(*) AS n FROM app.audit_switch"
    assert server_env.as_app(switch, context=(a, ""))[0]["n"] == 1
    assert server_env.as_app(switch, context=(b, ""))[0]["n"] == 0
    with pytest.raises(Exception, match="row-level security"):
        server_env.as_app(
            "INSERT INTO app.audit_switch (account_id, is_off) VALUES ($1::uuid, true) RETURNING 1",
            a,
            context=(b, ""),
        )


def test_v14_what_is_due_is_named_to_the_worker_alone_and_by_identity_only(three, server_env):
    a, a1 = three["a"], three["a1"]
    worker = server_env.cluster.dsn(server_env.database, "arcazar_worker")
    due = "SELECT * FROM app.audits_due(false)"
    with pytest.raises(Exception, match="permission denied"):
        server_env.as_app(due)
    # The fixture's export asked for an audit when it ended; here the saves alone count.
    server_env.admin("UPDATE app.audit_marks SET asked = NULL RETURNING 1")
    assert run_sql(worker, due) == [], "nothing has waited a minute yet"

    def waits(first, last, project=a1):
        server_env.admin(
            "UPDATE app.audit_marks SET first_change = now() - $2::int * interval '1 second',"
            " last_change = now() - $3::int * interval '1 second' WHERE project_id = $1::uuid"
            " RETURNING 1",
            project,
            first,
            last,
        )

    named = [{"account_id": uuid.UUID(a), "project_id": uuid.UUID(a1)}]
    waits(61, 61)
    assert run_sql(worker, due) == named
    # Work that goes on is audited after ten minutes all the same.
    waits(599, 5)
    assert run_sql(worker, due) == []
    waits(601, 5)
    assert run_sql(worker, due) == named
    # The flag ends with the call: in the same transaction nothing else is open, and what the
    # function opens is that one table.
    after = run_sql(
        worker,
        "WITH d AS MATERIALIZED (SELECT * FROM app.audits_due(false))"
        " SELECT (SELECT count(*) FROM d) AS due, current_setting('app.audit_due', true) AS flag",
    )
    assert after == [{"due": 1, "flag": ""}]
    assert run_sql(worker, "SELECT count(*) AS n FROM app.audit_marks")[0]["n"] == 0
    # One queued by the worker that still waits holds the others back.
    server_env.admin("UPDATE app.audit_marks SET waiting_since = now() RETURNING 1")
    assert run_sql(worker, due) == []
    server_env.admin(
        "UPDATE app.audit_marks SET waiting_since = NULL, audited = changes RETURNING 1"
    )
    assert run_sql(worker, due) == []
    # What has ended and asks is due at once.
    server_env.admin(
        "UPDATE app.audit_marks SET asked = 'report' WHERE project_id = $1::uuid RETURNING 1", a1
    )
    assert run_sql(worker, due) == named
    server_env.admin("UPDATE app.audit_marks SET asked = NULL RETURNING 1")
    # The night's: a day after the last whole audit, and only when something changed since.
    night = "SELECT * FROM app.audits_due(true)"
    assert run_sql(worker, night) == []
    server_env.admin(
        "UPDATE app.audit_marks SET whole_at = now() - interval '25 hours'"
        " WHERE project_id = $1::uuid RETURNING 1",
        a1,
    )
    assert run_sql(worker, night) == named


def test_v29_the_worker_cannot_keep_a_repair_nor_put_a_report_in_use(three, server_env):
    a, a1 = three["a"], three["a1"]
    issue, repair, job = _plant_audit(server_env, three)
    worker = server_env.cluster.dsn(server_env.database, "arcazar_worker")
    for state in ("kept", "refused"):
        with pytest.raises(asyncpg.InsufficientPrivilegeError, match="person_only"):
            run_sql(
                worker,
                "UPDATE app.repairs SET state = $2, decided_by = $3::uuid"
                " WHERE repair_id = $1::uuid RETURNING 1",
                repair,
                state,
                a,
                context=(a, a1),
            )
        with pytest.raises(asyncpg.InsufficientPrivilegeError, match="person_only"):
            run_sql(
                worker,
                "INSERT INTO app.repairs (account_id, project_id, repair_id, issue_id, asked_by,"
                " state, decided_by) VALUES ($1::uuid, $2::uuid, gen_random_uuid(), $3::uuid,"
                " $1::uuid, $4, $1::uuid) RETURNING 1",
                a,
                a1,
                issue,
                state,
                context=(a, a1),
            )
    with pytest.raises(asyncpg.InsufficientPrivilegeError, match="person_only"):
        run_sql(
            worker,
            "INSERT INTO app.report_remakes (account_id, project_id, report_id, repair_id,"
            " pdf_path, xlsx_path, manifest_path) VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid,"
            " 'p', 'x', 'm') RETURNING 1",
            a,
            a1,
            job,
            repair,
            context=(a, a1),
        )
    states = server_env.admin("SELECT state FROM app.repairs")
    assert states == [{"state": "proposed"}]
    # The server's login, which acts on a person's request, may.
    server_env.as_app(
        "UPDATE app.repairs SET state = 'kept', decided_by = $2::uuid WHERE repair_id = $1::uuid"
        " RETURNING 1",
        repair,
        a,
        context=(a, a1),
    )
    # Who decided is not the worker's to write either; and what is decided is final, for the
    # worker, for the server and for the superuser alike.
    other = server_env.admin(
        "INSERT INTO app.repairs (account_id, project_id, repair_id, issue_id, asked_by, state)"
        " VALUES ($1::uuid, $2::uuid, gen_random_uuid(), $3::uuid, $1::uuid, 'proposed')"
        " RETURNING repair_id::text AS r",
        a,
        a1,
        issue,
    )[0]["r"]
    with pytest.raises(asyncpg.InsufficientPrivilegeError, match="person_only"):
        run_sql(
            worker,
            "UPDATE app.repairs SET decided_by = $2::uuid WHERE repair_id = $1::uuid RETURNING 1",
            other,
            a,
            context=(a, a1),
        )
    for state in ("running", "proposed", "refused", "not fixed"):
        change = "UPDATE app.repairs SET state = $2 WHERE repair_id = $1::uuid RETURNING 1"
        for act in (
            lambda: run_sql(worker, change, repair, state, context=(a, a1)),  # noqa: B023
            lambda: server_env.as_app(change, repair, state, context=(a, a1)),  # noqa: B023
            lambda: server_env.admin(change, repair, state),  # noqa: B023
        ):
            with pytest.raises(asyncpg.InsufficientPrivilegeError, match="decided"):
                act()
    kept = server_env.admin("SELECT state FROM app.repairs WHERE repair_id = $1::uuid", repair)
    assert kept == [{"state": "kept"}]
