"""The test kit of B0.4: a throwaway PostgreSQL, a fresh migrated database per test, the local
sign-in issuer, and clients for the server. Loaded by `tests/conftest.py`.

PostgreSQL's own programs (initdb, pg_ctl) are found through `ARCAZAR_PG_BIN`, then
`pg_config --bindir`, then the search path. Without them a database test fails: it is never
skipped (decision D-033). Every database test carries the `database` marker; `just test-db` and
the pipeline's `just test-all` run them.
"""

import asyncio
import os
import secrets
import shutil
import socket
import stat
import subprocess
import sys
import tempfile
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "infra" / "migrations"
ROLES = ROOT / "infra" / "roles.sql"
ISSUER = "https://issuer.test.invalid/pool"
AUDIENCE = "arcazar-test-client"


def _pg_bin() -> Path:
    named = os.environ.get("ARCAZAR_PG_BIN")
    if named:
        return Path(named)
    bundled = ROOT / "data" / "postgresql" / "bin"  # D-068
    if bundled.is_dir():
        return bundled
    pg_config = shutil.which("pg_config")
    if pg_config:
        out = subprocess.run([pg_config, "--bindir"], capture_output=True, text=True, check=False)
        if out.returncode == 0 and out.stdout.strip():
            return Path(out.stdout.strip())
    initdb = shutil.which("initdb")
    if initdb:
        return Path(initdb).parent
    pytest.fail(
        "PostgreSQL's programs were not found: set ARCAZAR_PG_BIN to the folder holding "
        "initdb and pg_ctl (see infra/README.md). Database tests are never skipped."
    )


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port: int = s.getsockname()[1]
        return port


def run_sql(
    dsn: str, sql: str, *args: Any, context: tuple[str, str] | None = None
) -> list[dict[str, Any]]:
    """Runs SQL through asyncpg. A query (SELECT, WITH, or with RETURNING or arguments) returns
    its rows as dictionaries; anything else, including a script of several statements, runs
    as a script and returns no rows. With `context` (account, project), both settings are set
    first, inside the same transaction, as the server does; without it there is no explicit
    transaction, so CREATE DATABASE can run."""
    import asyncpg  # noqa: TID251 - the test kit talks to the database directly

    head = sql.lstrip().upper()
    query = bool(args) or head.startswith(("SELECT", "WITH")) or "RETURNING" in head

    async def go() -> list[dict[str, Any]]:
        conn = await asyncpg.connect(dsn)

        async def run() -> list[dict[str, Any]]:
            if query:
                return [dict(r) for r in await conn.fetch(sql, *args)]
            await conn.execute(sql)
            return []

        try:
            if context is None:
                # No explicit transaction: CREATE DATABASE is refused inside one.
                return await run()
            async with conn.transaction():
                await conn.execute(
                    "SELECT set_config('app.account', $1, true),"
                    " set_config('app.project', $2, true)",
                    *context,
                )
                return await run()
        finally:
            await conn.close()

    return asyncio.run(go())


@dataclass
class Cluster:
    """A running PostgreSQL server for one test session."""

    port: int
    owner_password: str
    app_password: str
    worker_password: str

    def dsn(self, database: str, role: str = "postgres") -> str:
        password = {
            "postgres": "",
            "arcazar_owner": self.owner_password,
            "arcazar_app": self.app_password,
            "arcazar_worker": self.worker_password,
        }[role]
        auth = f"{role}:{password}@" if password else f"{role}@"
        return f"postgresql://{auth}127.0.0.1:{self.port}/{database}"


def remove_folder(folder: Path) -> None:
    """Removes a test run's folder whole, also where its paths run past Windows' 260
    characters (a report's stored path) or a file is read-only. What cannot be removed (a file
    still open) is left, as before. A link (or a Windows junction) is never followed nor
    removed: in a shared temporary folder it may be someone else's."""
    if os.path.islink(folder) or os.path.isjunction(folder):
        return
    path = os.path.abspath(folder)
    if sys.platform == "win32" and not path.startswith("\\\\?\\"):
        path = "\\\\?\\" + path

    def writable(func: Callable[..., Any], target: str, _: BaseException) -> None:
        try:
            os.chmod(target, stat.S_IWRITE)
            func(target)
        except OSError:
            pass

    if os.path.exists(path):
        shutil.rmtree(path, onexc=writable)


def stop_postgres(data: Path) -> None:
    """Shuts down the test database whose data folder this is, properly ("fast": clients are
    told, nothing needs recovering), waiting up to 30 s. Nothing happens if none runs there."""
    if not (data / "postmaster.pid").exists():
        return
    exe = ".exe" if sys.platform == "win32" else ""
    subprocess.run(
        [str(_pg_bin() / f"pg_ctl{exe}"), "-D", str(data), "-m", "fast", "-w", "-t", "30", "stop"],
        check=False,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


class Guard:
    """Cleans up after this run when it is killed: see `pg_guard.py`."""

    def __init__(self, folder: Path) -> None:
        # In a session of its own, so that what kills the run's group does not reach it.
        self.process = subprocess.Popen(
            [sys.executable, str(ROOT / "tests" / "pg_guard.py"), str(folder)],
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )

    def done(self) -> None:
        """The run has cleaned up itself."""
        self.process.communicate(b"done", timeout=30)


@pytest.fixture(scope="session")
def pg_cluster() -> Iterator[Cluster]:
    """Starts PostgreSQL in a temporary folder, creates the two roles, and stops it at the end."""
    bindir = _pg_bin()
    exe = ".exe" if sys.platform == "win32" else ""
    folder = Path(tempfile.mkdtemp(prefix="arcazar-pg-"))
    guard = Guard(folder)
    data = folder / "data"
    port = _free_port()
    subprocess.run(
        [
            str(bindir / f"initdb{exe}"),
            "-D",
            str(data),
            "-U",
            "postgres",
            "-A",
            "trust",
            "-E",
            "UTF8",
            "--no-locale",
        ],
        check=True,
        capture_output=True,
    )
    options = f"-p {port} -c listen_addresses=127.0.0.1 -c unix_socket_directories= -c fsync=off"
    log = folder / "server.log"
    started = subprocess.run(
        [
            str(bindir / f"pg_ctl{exe}"),
            "-D",
            str(data),
            "-o",
            options,
            "-l",
            str(log),
            "-w",
            "start",
        ],
        check=False,
        # Not captured: on Windows the server inherits a captured pipe and keeps it open, so
        # the call would never return. The server writes to its log file instead.
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    if started.returncode != 0:
        tail = log.read_text(encoding="utf-8", errors="replace")[-2000:] if log.exists() else ""
        raise RuntimeError(f"PostgreSQL did not start (pg_ctl {started.returncode}):\n{tail}")
    cluster = Cluster(port, secrets.token_hex(16), secrets.token_hex(16), secrets.token_hex(16))
    try:
        admin = cluster.dsn("postgres")
        run_sql(admin, ROLES.read_text(encoding="utf-8"))
        run_sql(admin, f"ALTER ROLE arcazar_owner PASSWORD '{cluster.owner_password}'")
        run_sql(admin, f"ALTER ROLE arcazar_app PASSWORD '{cluster.app_password}'")
        run_sql(admin, f"ALTER ROLE arcazar_worker PASSWORD '{cluster.worker_password}'")
        yield cluster
    finally:
        stop_postgres(data)
        remove_folder(folder)
        guard.done()


def new_database(cluster: Cluster, migrate: bool = True) -> str:
    """Creates an empty database owned by arcazar_owner and, by default, migrates it."""
    name = "t_" + secrets.token_hex(6)
    run_sql(cluster.dsn("postgres"), f"CREATE DATABASE {name} OWNER arcazar_owner")
    if migrate:
        from api.migrate import migrate_sync

        migrate_sync(cluster.dsn(name, "arcazar_owner"), MIGRATIONS)
    return name


@pytest.fixture
def database(pg_cluster: Cluster) -> str:
    """A fresh migrated database for one test."""
    return new_database(pg_cluster)


@pytest.fixture(scope="session")
def issuer() -> Any:
    """The local test issuer: signs tokens with a key made at test time (V1)."""
    from api.auth.local_issuer import LocalIssuer

    return LocalIssuer(ISSUER, AUDIENCE)


@dataclass
class ServerEnv:
    """Everything needed to build the server for one test."""

    cluster: Cluster
    database: str
    storage: Path
    issuer: Any

    def settings(self, role: str = "arcazar_app") -> Any:
        """The server's settings; with role `arcazar_worker`, the job worker's."""
        from api.config import Settings

        return Settings(
            database_url=self.cluster.dsn(self.database, role),
            issuer=ISSUER,
            audience=AUDIENCE,
            jwks_url="",
            storage=f"local:{self.storage}",
            lease_seconds=2,
            secrets=(
                self.cluster.app_password,
                self.cluster.owner_password,
                self.cluster.worker_password,
            ),
        )

    def worker_settings(self) -> Any:
        return self.settings("arcazar_worker")

    def app(self) -> Any:
        from api.web import create_app

        return create_app(self.settings(), key_source=self.issuer.key_source())

    def admin(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        """Runs SQL as the database superuser, which row-level security does not limit."""
        return run_sql(self.cluster.dsn(self.database), sql, *args)

    def as_app(
        self, sql: str, *args: Any, context: tuple[str, str] | None = None
    ) -> list[dict[str, Any]]:
        """Runs SQL as the server's own role, outside the server, with the account and project
        settings of `context` if given."""
        return run_sql(self.cluster.dsn(self.database, "arcazar_app"), sql, *args, context=context)


@pytest.fixture
def server_env(pg_cluster: Cluster, database: str, issuer: Any, tmp_path: Path) -> ServerEnv:
    storage = tmp_path / "storage"
    storage.mkdir()
    return ServerEnv(pg_cluster, database, storage, issuer)


class Caller:
    """A signed-in person calling the server, through FastAPI's test client."""

    def __init__(self, client: Any, token: str) -> None:
        self.client = client
        self.headers = {"Authorization": f"Bearer {token}"}

    def __call__(self, method: str, path: str, **kw: Any) -> Any:
        headers = {**self.headers, **kw.pop("headers", {})}
        return self.client.request(method, "/api/v1" + path, headers=headers, **kw)

    def ok(self, method: str, path: str, **kw: Any) -> Any:
        """Calls and asserts a 2xx answer; returns its JSON."""
        answer = self(method, path, **kw)
        assert answer.status_code < 300, (method, path, answer.status_code, answer.text)
        return (
            answer.json()
            if answer.headers.get("content-type", "").startswith("application/json")
            else answer.content
        )


@pytest.fixture
def server(server_env: ServerEnv) -> Iterator[Any]:
    """A test client of a server on a fresh database; closed at the end of the test."""
    from fastapi.testclient import TestClient  # noqa: TID251 - tests drive the HTTP layer

    with TestClient(server_env.app()) as client:
        yield client


@pytest.fixture
def person(server: Any, issuer: Any) -> Callable[[str], Caller]:
    """`person("a")` signs in a person with subject "a" and returns their caller."""

    def make(subject: str) -> Caller:
        return Caller(server, issuer.token(subject, email=f"{subject}@example.org"))

    return make


def create_project(caller: Caller, name: str) -> str:
    """Creates a project and returns its identity."""
    project: str = caller.ok("POST", "/projects", json={"name": name})["project"]["id"]
    return project


@dataclass
class BareProject:
    """A project with its option, written straight into the database: for the tests of a module
    that stands below the one that makes projects (B1.22 R37)."""

    account: str
    person: str
    project: str
    option: str


def bare_project(env: ServerEnv) -> BareProject:
    made = BareProject(*(secrets.token_hex(16) for _ in range(4)))
    env.admin(
        "INSERT INTO app.users (account_id, user_id, subject, email, display_name)"
        " VALUES ($1::uuid, $2::uuid, $3, '', '')",
        made.account,
        made.person,
        made.person,
    )
    env.admin(
        "INSERT INTO app.projects (account_id, project_id, name, location_summary, current_option)"
        " VALUES ($1::uuid, $2::uuid, 'Bare', '', $3::uuid)",
        made.account,
        made.project,
        made.option,
    )
    env.admin(
        "INSERT INTO app.options (account_id, project_id, option_id, name)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, 'Main')",
        made.account,
        made.project,
        made.option,
    )
    return made


def in_project(env: ServerEnv, at: BareProject, work: Callable[[Any], Any]) -> Any:
    """Runs `work(connection)` inside the project, as the server does; returns its answer."""
    from api.db import Database

    async def go() -> Any:
        db = Database(env.settings().database_url)
        await db.open()
        try:
            async with db.tx(at.account, at.project) as c:
                return await work(c)
        finally:
            await db.close()

    return asyncio.run(go())


def pinned_project(env: ServerEnv, at: BareProject) -> Any:
    """Pins the standard catalogue to the project; returns the store and the empty model."""
    from api import library
    from api.storage import make_storage

    settings = env.settings()
    storage = make_storage(settings.storage, "")

    async def make(c: Any) -> Any:
        standard = await library.store_standard(storage, settings)
        await library.pin_new(c, at.account, at.project, standard)
        return await library.open_pinned(c, storage, at.project, at.option)

    return storage, in_project(env, at, make)


def approve(caller: Caller, project: str, option: str | None = None) -> str:
    """A person's approval of the rebuild of the elements table (B0.13 R16); returns its id."""
    body = {"action": "register.rebuild", **({"option": option} if option else {})}
    approval: str = caller.ok("POST", f"/projects/{project}/approvals", json=body)["approval"]["id"]
    return approval


def set_info(name: str) -> dict[str, Any]:
    """A valid command: rename the project in the model."""
    return {
        "name": "project.set_info",
        "version": 1,
        "args": {
            "name": name,
            "units": "m",
            "number_format": {"decimals": 2, "grouping": "indian"},
        },
    }
