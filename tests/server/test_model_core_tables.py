"""B0.14 T10 (`infra.migrations`, migration 0007): the log's new columns, the text side table,
the undo rows and the project pin (R22, R39; checks V22 and V34).

V22: each new table has row-level security switched on and forced (the runner's check and
`test_v1_every_table_has_row_level_security_forced` cover every table of schema `app`); here,
a row of A1 in each new table is seen by no other project and no other account.
V34: the pin's key begins with the account and the project, its link to its project carries
both, and it goes when the project is deleted through its route.
"""

import pytest
from server_kit import create_project

pytestmark = pytest.mark.database

NEW_TABLES = ("texts", "undo_steps", "project_pin")


def _account(server_env, project):
    return server_env.admin(
        "SELECT account_id::text AS a FROM app.projects WHERE project_id = $1::uuid", project
    )[0]["a"]


def _option(server_env, project):
    return server_env.admin(
        "SELECT option_id::text AS o FROM app.options WHERE project_id = $1::uuid", project
    )[0]["o"]


def _plant(server_env, account, project, option):
    """One row of `project` in each new table, written as the owner."""
    server_env.admin(
        "INSERT INTO app.texts (account_id, project_id, text_id, version, text)"
        " VALUES ($1::uuid, $2::uuid, '0123456789abcdef0123456789abcdef', 1, 'House')",
        account,
        project,
    )
    server_env.admin(
        "INSERT INTO app.undo_steps (account_id, project_id, option_id, actor, stack, position,"
        " step) VALUES ($1::uuid, $2::uuid, $3::uuid, 'person:p', 'undo', 1, '{}'::jsonb)",
        account,
        project,
        option,
    )
    server_env.admin(
        "INSERT INTO app.project_pin (account_id, project_id, standard_fingerprint)"
        " VALUES ($1::uuid, $2::uuid, repeat('a', 64))",
        account,
        project,
    )


@pytest.fixture
def planted(person, server_env):
    a, b = person("tables-a"), person("tables-b")
    a1, a2, b1 = create_project(a, "A1"), create_project(a, "A2"), create_project(b, "B1")
    account_a, account_b = _account(server_env, a1), _account(server_env, b1)
    _plant(server_env, account_a, a1, _option(server_env, a1))
    return {"a": account_a, "b": account_b, "a1": a1, "a2": a2, "b1": b1, "caller": a}


def _seen(server_env, table, context, project):
    rows = server_env.as_app(
        f"SELECT count(*) AS n FROM app.{table} WHERE project_id = $1::uuid",
        project,
        context=context,
    )
    return rows[0]["n"]


def test_v22_a_row_of_a_new_table_is_seen_only_in_its_own_project(planted, server_env):
    for table in NEW_TABLES:
        # In its own project it is seen: the rows are there and the rule lets them through.
        assert _seen(server_env, table, (planted["a"], planted["a1"]), planted["a1"]) == 1, table
        # Another project of the same account, and another account, see none of it.
        assert _seen(server_env, table, (planted["a"], planted["a2"]), planted["a1"]) == 0, table
        assert _seen(server_env, table, (planted["b"], planted["a1"]), planted["a1"]) == 0, table
        # With no settings, no row at all.
        assert server_env.as_app(f"SELECT count(*) AS n FROM app.{table}")[0]["n"] == 0, table


def test_v22_a_row_cannot_be_written_into_another_project(planted, server_env):
    for sql in (
        "INSERT INTO app.texts (account_id, project_id, text_id, version, text)"
        " VALUES ($1::uuid, $2::uuid, 'ffffffffffffffffffffffffffffffff', 1, 'x')",
        "INSERT INTO app.project_pin (account_id, project_id, standard_fingerprint)"
        " VALUES ($1::uuid, $2::uuid, repeat('b', 64))",
    ):
        with pytest.raises(Exception, match="row-level security"):
            server_env.as_app(
                sql + " RETURNING 1",
                planted["a"],
                planted["a2"],
                context=(planted["b"], planted["b1"]),
            )


def test_v34_the_pin_is_keyed_by_account_and_project_and_goes_with_its_project(planted, server_env):
    key = server_env.admin(
        "SELECT array_agg(a.attname ORDER BY k.n)::text[] AS columns"
        " FROM pg_index i"
        " CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY AS k(attnum, n)"
        " JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum"
        " WHERE i.indrelid = 'app.project_pin'::regclass AND i.indisprimary"
    )[0]["columns"]
    assert key[:2] == ["account_id", "project_id"], key
    links = server_env.admin(
        "SELECT confrelid::regclass::text AS target,"
        " (SELECT array_agg(a.attname ORDER BY k.n)::text[]"
        "  FROM unnest(c.conkey) WITH ORDINALITY AS k(attnum, n)"
        "  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum) AS columns,"
        " confdeltype::text AS on_delete"
        " FROM pg_constraint c"
        " WHERE c.conrelid = 'app.project_pin'::regclass AND c.contype = 'f'"
    )
    assert links == [
        {"target": "app.projects", "columns": ["account_id", "project_id"], "on_delete": "c"}
    ], links
    planted["caller"].ok("DELETE", f"/projects/{planted['a1']}", json={"confirm_name": "A1"})
    for table in NEW_TABLES:
        left = server_env.admin(
            f"SELECT count(*) AS n FROM app.{table} WHERE project_id = $1::uuid", planted["a1"]
        )
        assert left == [{"n": 0}], table


def test_the_log_has_its_new_columns_and_its_key_names_the_epoch(server_env):
    columns = {
        r["column_name"]: (r["is_nullable"], r["column_default"])
        for r in server_env.admin(
            "SELECT column_name, is_nullable, column_default FROM information_schema.columns"
            " WHERE table_schema = 'app' AND table_name = 'commands'"
        )
    }
    # Section 6.3 and the log task: epoch, base, parameter hash, engine, design stage, change
    # set. The epoch starts at 1 (Q9) and is never empty; the others are empty on a row the
    # engine before B0.14 wrote, which the core refuses to open (R16).
    assert columns["epoch"] == ("NO", "1")
    for name in (
        "base_epoch",
        "base_sequence",
        "params_hash",
        "engine",
        "design_stage",
        "change",
    ):
        assert columns[name][0] == "YES", name
    key = server_env.admin(
        "SELECT array_agg(a.attname ORDER BY k.n)::text[] AS columns"
        " FROM pg_index i"
        " CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY AS k(attnum, n)"
        " JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum"
        " WHERE i.indrelid = 'app.commands'::regclass AND i.indisprimary"
    )[0]["columns"]
    # Q8: the key becomes (account, project, option, epoch, sequence).
    assert key == ["account_id", "project_id", "option_id", "epoch", "sequence"]
