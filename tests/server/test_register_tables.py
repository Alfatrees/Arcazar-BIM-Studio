"""B0.11 module C1 (`infra.migrations`), check V9 (R10; D-092): the register's tables keep
accounts and projects apart, only the server's role writes them, and only through the three
guarded functions; the job worker reads and cannot write. Direct queries as each role, with
no server in between.
"""

import json
import re
import uuid
from pathlib import Path

import asyncpg  # noqa: TID251 - the database's own refusals are the subject of these tests
import pytest
from server_kit import new_database, run_sql

pytestmark = pytest.mark.database

ROOT = Path(__file__).resolve().parents[2]
ACCOUNT_A, ACCOUNT_B = str(uuid.UUID(int=0xA)), str(uuid.UUID(int=0xB))
A1, A2, B1 = str(uuid.UUID(int=0xA1)), str(uuid.UUID(int=0xA2)), str(uuid.UUID(int=0xB1))
OPTION = {
    A1: str(uuid.UUID(int=0xA10)),
    A2: str(uuid.UUID(int=0xA20)),
    B1: str(uuid.UUID(int=0xB10)),
}
OWNER = {A1: ACCOUNT_A, A2: ACCOUNT_A, B1: ACCOUNT_B}


def row(project: str, element: str, name: str = "Block A") -> dict:
    """A register row as the core returns it (D-091 item 2)."""
    return {
        "register_version": 1,
        "project": project,
        "option": OPTION[project],
        "element": element,
        "kind": "block",
        "parent": "site",
        "name": name,
        "layer": "Architecture",
        "target_lod": "lod100",
        "reached_lod": None,
        "missing": [
            {
                "property": "arc.block.occupancy_group",
                "label": "Occupancy group",
                "stage": "lod100",
                "suggestion": None,
                "question": "What is …?",
            }
        ],
        "proposed": [],
        "problem": None,
        "properties": {"arc.width": {"value": 10.0, "computed": False}},
        "quantities": {"footprint_area": 125.0},
        "changed_at": 3,
        "catalogue_version": "2.1.0",
    }


@pytest.fixture
def db(pg_cluster):
    name = new_database(pg_cluster)
    admin = pg_cluster.dsn(name)
    for project, account in OWNER.items():
        run_sql(
            admin,
            "INSERT INTO app.projects (project_id, account_id, name, current_option)"
            " VALUES ($1::uuid, $2::uuid, 'P', $3::uuid) RETURNING project_id",
            project,
            account,
            OPTION[project],
        )
        run_sql(
            admin,
            "INSERT INTO app.options (account_id, project_id, option_id, name)"
            " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main') RETURNING option_id",
            account,
            project,
            OPTION[project],
        )

    class Db:
        def admin(self, sql, *args):
            return run_sql(admin, sql, *args)

        def as_role(self, role, sql, *args, project=None, account=None):
            # D-123: `account` alone sets the account with no project, as the office-layer
            # route does (R6 of B0.13: office-layer rows are written only with no project set).
            if project:
                context = (OWNER[project], project)
            else:
                context = (account, "") if account else None
            return run_sql(pg_cluster.dsn(name, role), sql, *args, context=context)

    return Db()


WRITE = "SELECT app.register_write($1::uuid, $2::jsonb, $3::text[]) AS n"


def write(db, project, rows, removed=(), role="arcazar_app"):
    return db.as_role(
        role, WRITE, OPTION[project], json.dumps(rows), list(removed), project=project
    )


def test_v9_the_tables_exist_with_separation(db):
    tables = {
        r["tablename"]: r["rowsecurity"]
        for r in db.admin("SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'app'")
    }
    for t in ("elements", "property_definitions", "catalogue_layers", "register_state"):
        assert tables.get(t) is True, f"{t} missing or without row-level security"
        columns = {
            r["column_name"]
            for r in db.admin(
                "SELECT column_name FROM information_schema.columns"
                " WHERE table_schema = 'app' AND table_name = $1",
                t,
            )
        }
        assert {"account_id", "project_id"} <= columns, t


def test_v9_the_server_writes_through_the_function_and_reads_its_own_rows(db):
    assert write(db, A1, [row(A1, "e1"), row(A1, "e2")])[0]["n"] == 2
    seen = db.as_role(
        "arcazar_app",
        "SELECT element, name, quantities, missing, account_id::text AS account"
        " FROM app.elements ORDER BY element",
        project=A1,
    )
    assert [r["element"] for r in seen] == ["e1", "e2"]
    assert json.loads(seen[0]["quantities"]) == {"footprint_area": 125.0}
    # The account is stamped from the request's setting, never from the row (D-091 item 3).
    assert seen[0]["account"] == ACCOUNT_A
    # A changed row replaces the old one; a removed element goes.
    write(db, A1, [row(A1, "e1", name="Block B")], removed=["e2"])
    seen = db.as_role("arcazar_app", "SELECT element, name FROM app.elements", project=A1)
    assert seen == [{"element": "e1", "name": "Block B"}]


def test_v9_other_accounts_and_projects_rows_are_invisible(db):
    write(db, A1, [row(A1, "e1")])
    for project in (A2, B1):
        n = db.as_role("arcazar_app", "SELECT count(*) AS n FROM app.elements", project=project)[0][
            "n"
        ]
        assert n == 0, project
    # With no settings, nothing at all.
    assert db.as_role("arcazar_app", "SELECT count(*) AS n FROM app.elements")[0]["n"] == 0


@pytest.mark.parametrize(
    "sql",
    [
        "INSERT INTO app.elements (account_id, project_id, option_id, element)"
        " VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'x')",
        "UPDATE app.elements SET name = 'x'",
        "DELETE FROM app.elements",
        "UPDATE app.register_state SET stale = false",
        "INSERT INTO app.property_definitions (account_id, project_id, option_id, property_id,"
        " definition) VALUES (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'p', '{}')",
    ],
)
def test_v9_a_direct_write_is_refused_by_the_database(db, sql):
    for role in ("arcazar_app", "arcazar_worker"):
        with pytest.raises(asyncpg.InsufficientPrivilegeError):
            db.as_role(role, sql + " RETURNING 1" if "INSERT" in sql else sql, project=A1)


def test_v9_the_worker_reads_and_cannot_write_through_the_functions(db):
    write(db, A1, [row(A1, "e1")])
    seen = db.as_role("arcazar_worker", "SELECT element FROM app.elements", project=A1)
    assert seen == [{"element": "e1"}]
    for sql, args in [
        (WRITE, (OPTION[A1], json.dumps([row(A1, "e2")]), [])),
        ("SELECT app.register_mark_stale($1::uuid, 'x')", (OPTION[A1],)),
        ("SELECT app.register_replace($1::uuid, '[]'::jsonb, NULL)", (OPTION[A1],)),
    ]:
        with pytest.raises(asyncpg.PostgresError, match="server.register.direct_write"):
            db.as_role("arcazar_worker", sql, *args, project=A1)


def test_v9_a_write_into_another_project_is_refused(db):
    # A's settings with B's option: the option is not in this project.
    with pytest.raises(asyncpg.PostgresError, match="not in this project"):
        db.as_role("arcazar_app", WRITE, OPTION[B1], json.dumps([row(B1, "e1")]), [], project=A1)
    # A row naming another project than the request's is refused whole.
    with pytest.raises(asyncpg.PostgresError, match="not in this project"):
        write(db, A1, [row(A1, "e1"), row(A2, "e2")])
    assert db.admin("SELECT count(*) AS n FROM app.elements")[0]["n"] == 0
    # No settings: refused.
    with pytest.raises(asyncpg.PostgresError, match="not in this project"):
        db.as_role("arcazar_app", WRITE, OPTION[A1], json.dumps([row(A1, "e1")]), [])


def test_v9_stale_is_marked_and_cleared_only_by_a_replace(db):
    write(db, A1, [row(A1, "e1")])
    db.as_role(
        "arcazar_app",
        "SELECT app.register_mark_stale($1::uuid, 'write failed')",
        OPTION[A1],
        project=A1,
    )
    state = "SELECT stale, reason FROM app.register_state"
    assert db.as_role("arcazar_app", state, project=A1) == [
        {"stale": True, "reason": "write failed"}
    ]
    # A later ordinary write does not clear it: only a rebuild can say the table is whole.
    write(db, A1, [row(A1, "e3")])
    assert db.as_role("arcazar_app", state, project=A1)[0]["stale"] is True
    defs = json.dumps({"prj.fire_zone": {"label": "Fire zone", "type": "text"}})
    n = db.as_role(
        "arcazar_app",
        "SELECT app.register_replace($1::uuid, $2::jsonb, $3::jsonb) AS n",
        OPTION[A1],
        json.dumps([row(A1, "e9")]),
        defs,
        project=A1,
    )[0]["n"]
    assert n == 1
    assert db.as_role("arcazar_app", state, project=A1)[0]["stale"] is False
    assert db.as_role("arcazar_app", "SELECT element FROM app.elements", project=A1) == [
        {"element": "e9"}
    ]
    assert db.as_role(
        "arcazar_app", "SELECT property_id FROM app.property_definitions", project=A1
    ) == [{"property_id": "prj.fire_zone"}]
    # Another project sees none of it.
    assert db.as_role("arcazar_app", state, project=A2) == []


def test_v9_catalogue_layers_are_kept_per_account_and_project(db):
    insert = (
        "INSERT INTO app.catalogue_layers (account_id, project_id, layer, version, content)"
        " VALUES ($1::uuid, $2::uuid, $3, $4, '{}') RETURNING version"
    )
    db.as_role("arcazar_app", insert, ACCOUNT_A, None, "office", 1, account=ACCOUNT_A)
    db.as_role("arcazar_app", insert, ACCOUNT_A, A1, "project", 1, project=A1)
    count = "SELECT layer FROM app.catalogue_layers ORDER BY layer"
    # A1 sees the office layer and its own; A2 the office layer only; B nothing of A's.
    assert [r["layer"] for r in db.as_role("arcazar_app", count, project=A1)] == [
        "office",
        "project",
    ]
    assert [r["layer"] for r in db.as_role("arcazar_app", count, project=A2)] == ["office"]
    assert db.as_role("arcazar_app", count, project=B1) == []
    # Writing a layer into another account is refused.
    with pytest.raises(asyncpg.PostgresError):
        db.as_role("arcazar_app", insert, ACCOUNT_B, None, "office", 2, project=A1)
    # Versions are kept: a layer is never changed in place.
    with pytest.raises(asyncpg.InsufficientPrivilegeError):
        db.as_role("arcazar_app", "UPDATE app.catalogue_layers SET content = '{}'", project=A1)


def test_v9_only_the_register_module_calls_the_write_functions():
    """R10: a repository scan. Only `server.register` (`api/register.py`) may name them."""
    names = re.compile(r"register_(write|replace|mark_stale)\s*\(")
    allowed = {ROOT / "services" / "api" / "src" / "api" / "register.py"}
    found = [
        p.relative_to(ROOT).as_posix()
        for folder in (ROOT / "services", ROOT / "tools", ROOT / "apps" / "web" / "src")
        for p in folder.rglob("*")
        if p.is_file()
        and p.suffix in {".py", ".ts", ".tsx", ".sql"}
        and "node_modules" not in p.parts
        and p not in allowed
        and names.search(p.read_text(encoding="utf-8", errors="ignore"))
    ]
    assert found == []


DEFINE = "SELECT app.register_write($1::uuid, '[]'::jsonb, '{}'::text[], $2::jsonb)"


def test_the_catalogues_definitions_of_the_kinds_used_are_stored_beside_the_projects(db):
    """B0.14 T11 (R41, V30, V36, migration 0009): the register stores the catalogue's
    definitions of the kinds a project uses (`arc.`), beside its own (`prj.`); no other
    family is taken."""
    both = {"arc.block.floor_height": {"label": "Floor height"}, "prj.fire_rating": {}}
    db.as_role("arcazar_app", DEFINE, OPTION[A1], json.dumps(both), project=A1)
    seen = db.as_role(
        "arcazar_app",
        "SELECT property_id FROM app.property_definitions ORDER BY property_id",
        project=A1,
    )
    assert [r["property_id"] for r in seen] == ["arc.block.floor_height", "prj.fire_rating"]
    with pytest.raises(asyncpg.CheckViolationError):
        db.as_role(
            "arcazar_app", DEFINE, OPTION[A1], json.dumps({"xyz.thing": {}}), project=A1
        )
