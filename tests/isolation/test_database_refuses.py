"""V8: the database refuses cross-project access by itself (R8). Direct queries as the
server's role, `arcazar_app`, with no server in between.

Three cases: no settings; A's account with A2's project; B's account with A1's project. In each,
no row of A1 is returned from any table; with no settings, no row at all (log section 1, item 2).
"""

import asyncio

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
