"""The browser tests' server (B0.5 T9, D-048). Never deployed.

It starts a throw-away PostgreSQL, migrates it, and runs the real B0.4 server (`create_app`,
unchanged) with a local test issuer whose key pair is made at start, in memory. Beside it, and
only here, it offers:

- `POST /dev/sign-in` `{"person": "ada"}`: a sign-in token for that test person. In B0 the account
  is the person (B0.4 specification section 10), so each test person has an account of their own.
- `POST /dev/agent-command` `{"project": ..., "command": ...}` with the person's token: one command
  applied as the server applies an agent's, authored by a stand-in agent run of that person
  (B0.5 V25). Answers like the server's command route, with the run's identity.
- `POST /dev/register-off` with the person's token: switches the elements register off for that
  person's account, as `ARCAZAR_REGISTER_OFF_ACCOUNTS` would (B0.11 D2, V27; D-093 item 5).
- `POST /dev/fixture` `{"fixture": "block"}` with the person's token: a prepared model (D-131
  item 5). A new project of that person, made by the server's own routes from the saved commands
  of `apps/web/tests/fixtures/<fixture>.json`, each one checked by the core as a click would be.
  Answers `{"project": <id>}`.
- `POST /dev/no-model` with the person's token: the server answers this sign-in as one with no
  AI set up (B0.24 V23).
- the built web application from `--web`, with every other address answered by its `index.html`,
  so the application's own addresses (`/projects/<id>`) load on reload.

Run: `uv run python tests/web/server/harness.py --port 4173 --web apps/web/dist`. PostgreSQL's
programs are found as the B0.4 test kit finds them (`ARCAZAR_PG_BIN`). PostgreSQL runs as a child
of this program, so stopping this program stops it; its folder is removed on a clean stop, and
folders left by a forced stop are removed at the next start.
"""

import argparse
import asyncio
import base64
import dataclasses
import json
import mimetypes
import os
import re
import secrets
import socket
import subprocess
import sys
import tempfile
import threading
import time
import uuid
import webbrowser
from collections.abc import Awaitable, Callable, MutableMapping
from pathlib import Path
from typing import Any, cast

import httpx

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT / "tests") not in sys.path:
    sys.path.insert(0, str(ROOT / "tests"))

from provider_kit import Provider  # noqa: E402 - as below
from server_kit import (  # noqa: E402 - the test kit is found through the path set above
    AUDIENCE,
    ISSUER,
    ROLES,
    Cluster,
    Guard,
    _free_port,
    _pg_bin,
    new_database,
    remove_folder,
    run_sql,
    stop_postgres,
)

Scope = MutableMapping[str, Any]
Receive = Callable[[], Awaitable[MutableMapping[str, Any]]]
Send = Callable[[MutableMapping[str, Any]], Awaitable[None]]
Asgi = Callable[[Scope, Receive, Send], Awaitable[None]]

FOLDER_PREFIX = "arcazar-web-harness-"
# A test person's name (B0.18 R31, D-119 item 5): letters of either case, digits, spaces and
# hyphens, 1 to 40 of them, not starting or ending with a space.
PERSON_RULE = (
    "A test person's name is 1 to 40 characters: letters, digits, spaces and hyphens,"
    " not starting or ending with a space."
)
PERSON_CHARACTER = re.compile(r"[A-Za-z0-9 -]")
# The prepared models (D-131 item 5): one JSON file each, named by lower-case words and hyphens.
FIXTURES = ROOT / "apps" / "web" / "tests" / "fixtures"
FIXTURE_NAME = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
TOKEN_SECONDS = 12 * 3600
# The test model's script (B0.7 module D).
MODEL = Path(__file__).with_name("model.json")


def build(
    settings: Any,
    issuer: Any,
    web: Path | None,
    admin: str | None = None,
    people: str | None = None,
) -> Asgi:
    """The harness application: the real server under `/api/`, the development routes, and the
    web application. `settings` are the server's; `issuer` is a `LocalIssuer`. `admin` is the way
    into a throw-away database, for the planted faults; without it none can be planted. `people` is
    the way to the names of everyone known, which the server's own login cannot read."""
    from api.accounts import sign_in
    from api.auth.tokens import TokenError
    from api.errors import ApiError, identity
    from api.history.changes import make_change
    from api.history.store import option_row
    from api.register import fresh
    from api.web import create_app
    from fastapi import FastAPI, Request
    from fastapi.responses import FileResponse, JSONResponse, Response
    from pydantic import BaseModel, ConfigDict

    api = create_app(settings, key_source=issuer.key_source())
    dev = FastAPI(openapi_url=None, docs_url=None, redoc_url=None)
    mimetypes.add_type("application/wasm", ".wasm")
    mimetypes.add_type("text/javascript", ".js")

    class SignInBody(BaseModel):
        model_config = ConfigDict(extra="forbid")
        person: str

    class AgentBody(BaseModel):
        model_config = ConfigDict(extra="forbid")
        project: str
        command: dict[str, Any]

    class PlantBody(BaseModel):
        model_config = ConfigDict(extra="forbid")
        faults: list[int]
        # Two checks of the self-audit that fail, on this project alone (V22).
        checks: bool = False

    class FixtureBody(BaseModel):
        model_config = ConfigDict(extra="forbid")
        fixture: str

    def person_refusal(person: str) -> str | None:
        """Why `person` is not a test person's name, in plain words, or None when it is one."""
        wrong = next((c for c in person if not PERSON_CHARACTER.fullmatch(c)), None)
        if wrong is not None:
            return f'{PERSON_RULE} "{wrong}" is not allowed.'
        if not 1 <= len(person) <= 40:
            return f"{PERSON_RULE} This name has {len(person)}."
        if person.startswith(" "):
            return f"{PERSON_RULE} A space at the start is not allowed."
        if person.endswith(" "):
            return f"{PERSON_RULE} A space at the end is not allowed."
        return None

    signed_in: set[str] = set()

    def known_as(person: str) -> str | None:
        """The known name that `person` differs from only in capitals, if `person` itself is not
        known (B1.22 R38). Two such people made before this rule are both known, and sign in."""
        names = set(signed_in)
        if people is not None:
            found = run_sql(
                people, "SELECT subject FROM app.users WHERE lower(subject) = $1", person.lower()
            )
            names |= {row["subject"] for row in found}
        alike = sorted(n for n in names if n.lower() == person.lower())
        return alike[0] if alike and person not in alike else None

    def refusal(status: int, code: str, message: str) -> JSONResponse:
        return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)

    @dev.post("/dev/sign-in")
    async def dev_sign_in(body: SignInBody) -> Response:
        refused = person_refusal(body.person)
        if refused is not None:
            return refusal(422, "invalid_person", refused)
        known = await asyncio.to_thread(known_as, body.person)
        if known is not None:
            return refusal(
                409,
                "person_known",
                f'"{known}" is known here, and differs only in capitals. Sign in as "{known}",'
                " or choose another name.",
            )
        signed_in.add(body.person)
        # The account is found by the name itself (the token's subject); the address only has to
        # be a valid one, so its spaces become hyphens.
        token = issuer.token(
            body.person,
            email=f"{body.person.lower().replace(' ', '-')}@test.invalid",
            name=body.person,
            expires_at=int(time.time()) + TOKEN_SECONDS,
        )
        return JSONResponse({"token": token})

    @dev.post("/dev/agent-command")
    async def agent_command(request: Request, body: AgentBody) -> Response:
        svc = api.state.services
        scheme, _, token = request.headers.get("authorization", "").partition(" ")
        try:
            if scheme.lower() != "bearer":
                raise TokenError("no token")
            claims = svc.verifier.verify(token.strip())
        except TokenError:
            return refusal(401, "not_signed_in", "Sign in to use this.")
        account = await sign_in(svc.db, claims)
        run = uuid.uuid4().hex
        try:
            # The change as the server makes an agent's (B0.7): one act, with its rows.
            # It is made on the newest state, as one that has just been read.
            project = identity(body.project)
            async with svc.db.tx(account.account, project) as c:
                row = await option_row(c, project, None, lock=False)
                head = row["last_sequence"]
                seen = await fresh(c, svc.storage, project, row["option_id"], head)
            answer = await make_change(
                svc,
                account.account,
                account.user,
                project,
                None,
                "apply",
                body.command,
                base={"epoch": seen.epoch, "sequence": head},
                agent_run=run,
            )
        except ApiError as error:
            return refusal(error.status, error.code, error.message)
        return JSONResponse({**answer, "agent_run": run})

    @dev.post("/dev/register-off")
    async def register_off(request: Request) -> Response:
        svc = api.state.services
        scheme, _, token = request.headers.get("authorization", "").partition(" ")
        try:
            if scheme.lower() != "bearer":
                raise TokenError("no token")
            claims = svc.verifier.verify(token.strip())
        except TokenError:
            return refusal(401, "not_signed_in", "Sign in to use this.")
        account = await sign_in(svc.db, claims)
        off = svc.settings.register_off_accounts + (account.account.replace("-", "").lower(),)
        svc.settings = dataclasses.replace(svc.settings, register_off_accounts=off)
        return JSONResponse({"register": "off"})

    # The modules a test may switch off for its own account: B0.6's Rules, B0.8's Reports, and
    # B0.7's Arcazar AI, which switches the agents off on the server too.
    switchable = ("web.rules", "web.reports", "web.chat", "server.audit")

    async def _switch_pair(request: Request) -> str | Response:
        """This signed-in account's `account:<module>` pair, or the refusal to send. The module
        is the query's `module`, `web.rules` when not given."""
        svc = api.state.services
        module = request.query_params.get("module", "web.rules")
        if module not in switchable:
            return refusal(404, "no_module", f'No module "{module}" can be switched here.')
        scheme, _, token = request.headers.get("authorization", "").partition(" ")
        try:
            if scheme.lower() != "bearer":
                raise TokenError("no token")
            claims = svc.verifier.verify(token.strip())
        except TokenError:
            return refusal(401, "not_signed_in", "Sign in to use this.")
        account = await sign_in(svc.db, claims)
        return f"{account.account.replace('-', '').lower()}:{module}"

    @dev.post("/dev/modules-off")
    async def modules_off(request: Request) -> Response:
        """B0.6 module J (V30): switches the Rules module off for the signed-in account, as
        the operator's ARCAZAR_MODULES_OFF_ACCOUNTS does. Only this account: tests running
        beside it are not touched."""
        pair = await _switch_pair(request)
        if isinstance(pair, Response):
            return pair
        svc = api.state.services
        svc.settings = dataclasses.replace(
            svc.settings, modules_off_accounts=svc.settings.modules_off_accounts + (pair,)
        )
        return JSONResponse({"off": pair.partition(":")[2]})

    @dev.post("/dev/modules-on")
    async def modules_on(request: Request) -> Response:
        """Turns the Rules module back on for the signed-in account."""
        pair = await _switch_pair(request)
        if isinstance(pair, Response):
            return pair
        svc = api.state.services
        svc.settings = dataclasses.replace(
            svc.settings,
            modules_off_accounts=tuple(p for p in svc.settings.modules_off_accounts if p != pair),
        )
        return JSONResponse({"off": None})

    # Accounts for which this server has no AI set up (B0.24 V23), and the application that
    # answers them: the same one on the same database, its settings without a model.
    bare = create_app(settings, key_source=issuer.key_source())
    without_model: set[str] = set()

    @dev.post("/dev/no-model")
    async def no_model(request: Request) -> Response:
        """No AI is set up for the signed-in account, or it is again with `?again=1`. Only this
        account: tests running beside it are not touched."""
        pair = await _switch_pair(request)
        if isinstance(pair, Response):
            return pair
        token = request.headers["authorization"]
        if "again" in request.query_params:
            without_model.discard(token)
        else:
            without_model.add(token)
        return JSONResponse({"model": token not in without_model})

    @dev.post("/dev/fixture")
    async def fixture(request: Request, body: FixtureBody) -> Response:
        path = FIXTURES / f"{body.fixture}.json"
        if not FIXTURE_NAME.fullmatch(body.fixture) or not path.is_file():
            return refusal(404, "no_fixture", f'No prepared model is called "{body.fixture}".')
        saved = json.loads(path.read_text(encoding="utf-8"))
        headers = {"authorization": request.headers.get("authorization", "")}
        # The server's own routes, called in this process: the project is made and each command
        # applied exactly as the web application would send them.
        transport = httpx.ASGITransport(app=cast(Any, api))
        async with httpx.AsyncClient(transport=transport, base_url="http://harness") as client:
            made = await client.post(
                "/api/v1/projects", headers=headers, json={"name": saved["name"]}
            )
            if made.status_code != 201:
                return Response(made.content, made.status_code, media_type="application/json")
            project = made.json()["project"]["id"]
            for number, command in enumerate(saved["commands"], start=1):
                applied = await client.post(
                    f"/api/v1/projects/{project}/commands",
                    headers=headers,
                    json={"command": command},
                )
                if applied.status_code != 200:
                    return refusal(
                        500,
                        "fixture_refused",
                        f"{body.fixture}.json, command {number} ({command.get('name')}) was "
                        f"refused: {applied.text}",
                    )
        return JSONResponse({"project": project})

    @dev.post("/dev/planted")
    async def planted(request: Request, body: PlantBody) -> Response:
        """B0.9: a new project of the signed-in person with the faults of its section 8, each
        planted as the server's tests plant it, in the order given."""
        if admin is None:
            return refusal(404, "no_faults", "Faults are planted in a throw-away database only.")
        token = request.headers.get("authorization", "").partition(" ")[2]
        project = await asyncio.to_thread(plant_faults, settings, admin, token, body.faults)
        if body.checks:
            plant_checks(project)
        return JSONResponse({"project": project})

    @dev.get("/dev/hanging/{project}")
    async def hanging(project: str) -> Response:
        """Whether the planted check that never ends has begun in this project."""
        return JSONResponse(project in HANGING)

    if web is not None:
        root = web.resolve()

        @dev.get("/{path:path}")
        async def page(path: str) -> Response:
            wanted = (root / path).resolve()
            if wanted.is_relative_to(root) and wanted.is_file():
                return FileResponse(wanted)
            if "." in Path(path).name:
                return refusal(404, "not_found", "No such file.")
            return FileResponse(root / "index.html")

    async def app(scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "lifespan" or str(scope.get("path", "")).startswith("/api/"):
            token = dict(scope.get("headers", ())).get(b"authorization", b"").decode("latin-1")
            if token not in without_model:
                await api(scope, receive, send)
                return
            now = api.state.services
            bare.state.services = dataclasses.replace(
                now, settings=dataclasses.replace(now.settings, ai_provider="")
            )
            await bare(scope, receive, send)
        else:
            await dev(scope, receive, send)

    return app


# The projects whose planted check that never ends has begun.
HANGING: set[str] = set()


def plant_checks(project: str) -> None:
    """A check of the self-audit that raises and one that never ends, for `project` alone."""
    from api.audit import registry

    async def raises(look: Any) -> Any:
        if look.project == project:
            await look.c.execute("SELECT 1 / 0")
        return []

    async def never(look: Any) -> Any:
        if look.project == project:
            HANGING.add(project)
            await asyncio.sleep(3600)
        return []

    for name, run in (("raises", raises), ("never", never)):
        one = f"test.{name}_{project}"
        registry.hand_in(registry.Check(one, "server.audit", "project", "low", run))


def plant_faults(settings: Any, admin: str, token: str, faults: list[int]) -> str:
    """A project with the base of B0.9 section 8 and `faults` in it. The job loop of this program
    does the work the server's tests do by hand."""
    from types import SimpleNamespace

    from agent_kit import F2, SHEET
    from audit_bench import ADD_A1, Bench, Site
    from server_kit import Caller, create_project

    reports = any(n in (15, 16, 17) for n in faults)
    with httpx.Client(base_url=settings.server_url, timeout=60) as client:
        person = Caller(client, token)

        class Here(Bench):
            site: Site | None = None

            def __init__(self) -> None:
                self.agents = cast(Any, SimpleNamespace(settings=settings))

            def admin(self, sql: str, *args: Any) -> list[dict[str, Any]]:
                return run_sql(admin, sql, *args)

            def work(self, **_: Any) -> int:
                deadline = time.monotonic() + 60
                while time.monotonic() < deadline and self.site is not None:
                    listed = self.site.get("reports")["reports"]
                    if all(r["state"] in ("done", "failed") for r in listed):
                        return 1
                    time.sleep(0.3)
                raise RuntimeError("the report was not made")

            def base(self, **_: Any) -> Site:
                if self.site is None:
                    self.site = site = Site(self, person, create_project(person, "Self-audit"))
                    site.command(F2)
                    held = person.ok("POST", "/rule-sheets", json={"sheet": SHEET})
                    body = {"sheet": held["id"], "version": held["version"]}
                    person.ok("POST", f"/projects/{site.project}/rule-sheet", json=body)
                    site.command(ADD_A1)
                    site.save_state()
                    if reports:
                        site.make_report()
                return self.site

        bench = Here()
        site = bench.base()
        for number in faults:
            bench.planted(number)
        return site.project


class Database:
    """A PostgreSQL server in a folder of its own, running as a child of this program."""

    def __init__(self) -> None:
        _remove_stale_folders()
        self.folder = Path(tempfile.mkdtemp(prefix=FOLDER_PREFIX))
        self.guard = Guard(self.folder)
        self.port = _free_port()
        exe = ".exe" if sys.platform == "win32" else ""
        bindir = _pg_bin()
        data = self.folder / "data"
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
        self.log = (self.folder / "server.log").open("wb")
        self.process = subprocess.Popen(
            [
                str(bindir / f"postgres{exe}"),
                "-D",
                str(data),
                "-p",
                str(self.port),
                "-c",
                "listen_addresses=127.0.0.1",
                "-c",
                "unix_socket_directories=",
                "-c",
                "fsync=off",
            ],
            stdout=self.log,
            stderr=subprocess.STDOUT,
        )
        self.cluster = Cluster(
            self.port, secrets.token_hex(16), secrets.token_hex(16), secrets.token_hex(16)
        )
        self._wait()
        admin = self.cluster.dsn("postgres")
        run_sql(admin, ROLES.read_text(encoding="utf-8"))
        run_sql(admin, f"ALTER ROLE arcazar_owner PASSWORD '{self.cluster.owner_password}'")
        run_sql(admin, f"ALTER ROLE arcazar_app PASSWORD '{self.cluster.app_password}'")
        run_sql(admin, f"ALTER ROLE arcazar_worker PASSWORD '{self.cluster.worker_password}'")
        self.name = new_database(self.cluster)

    def _wait(self) -> None:
        deadline = time.monotonic() + 60
        while True:
            try:
                run_sql(self.cluster.dsn("postgres"), "SELECT 1")
                return
            except Exception:
                if self.process.poll() is not None or time.monotonic() > deadline:
                    raise RuntimeError(
                        f"PostgreSQL did not start; see {self.folder / 'server.log'}"
                    ) from None
                time.sleep(0.2)

    def settings(self) -> Any:
        from api.config import Settings

        files = self.folder / "files"
        files.mkdir(exist_ok=True)
        return Settings(
            database_url=self.cluster.dsn(self.name, "arcazar_app"),
            issuer=ISSUER,
            audience=AUDIENCE,
            jwks_url="",
            storage=f"local:{files}",
            secrets=(
                self.cluster.app_password,
                self.cluster.owner_password,
                self.cluster.worker_password,
            ),
        )

    def stop(self, keep_log: bool = False) -> None:
        """Shuts the database down properly, so its helpers end with it and no client sees
        "recovery mode"; kills it only if it is still running after that. Then removes its
        folder, unless the log is wanted."""
        stop_postgres(self.folder / "data")
        try:
            self.process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait(timeout=10)
        self.log.close()
        if not keep_log:
            remove_folder(self.folder)
        self.guard.done()


def _remove_stale_folders() -> None:
    """Folders of earlier runs stopped by force (Playwright ends its web server so): each
    one's database, if it still runs, is shut down properly, then the folder is removed. A
    folder younger than ten minutes may be another run's and is left alone."""
    for old in Path(tempfile.gettempdir()).glob(FOLDER_PREFIX + "*"):
        # Only this person's own folders, never a link: the temporary folder may be shared.
        if old.is_symlink() or os.path.isjunction(old) or not old.is_dir():
            continue
        if hasattr(os, "getuid") and old.lstat().st_uid != os.getuid():
            continue
        if time.time() - old.lstat().st_mtime > 600:
            stop_postgres(old / "data")
            remove_folder(old)


def run_jobs(settings: Any, pause_s: float = 1.0) -> None:
    """Asks for the self-audits that are due and runs waiting jobs, then looks again after `pause_s`, until the program ends. A failure
    of one round is logged by type and the next round goes on: a job's own fault is already
    recorded on the job by the worker."""
    import logging

    from api.jobs.worker import ask_what_is_due, run_pending

    log = logging.getLogger("harness.jobs")
    while True:
        try:
            asyncio.run(ask_what_is_due(settings))
            asyncio.run(run_pending(settings))
        except Exception as error:
            log.warning("jobs round failed type=%s", type(error).__name__)
        time.sleep(pause_s)


def open_when_ready(
    url: str, port: int, opener: Callable[[str], object], timeout_s: float = 120
) -> None:
    """Open `url` with `opener` once something answers on `port`; give up after `timeout_s`.

    Used by `just try` (B0.5 T26) to open the application in the person's own browser.
    """
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.5):
                opener(url)
                return
        except OSError:
            time.sleep(0.2)


def open_local(local: Any) -> Any:
    """The server's settings on the permanent local database (B0.10): set up on first use,
    otherwise started, with any new migrations applied, as a deployment would."""
    if not local.status()["set_up"]:
        local.init()
    else:
        local.start()
        local.migrate()
    return local.settings(ISSUER, AUDIENCE)


def _localdb() -> Any:
    import importlib.util

    path = Path(__file__).resolve().parents[3] / "tools" / "localdb" / "localdb.py"
    spec = importlib.util.spec_from_file_location("localdb", path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main() -> int:
    import uvicorn
    from api.auth.local_issuer import LocalIssuer
    from api.config import forwarded_address
    from api.guard import Guard

    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--web", type=Path, default=None, help="the built web application")
    parser.add_argument(
        "--open", action="store_true", help="open the application in the default browser"
    )
    parser.add_argument(
        "--local",
        action="store_true",
        help="the permanent local database (B0.10, `just run`) instead of a throw-away one",
    )
    parser.add_argument(
        "--own-plan",
        action="store_true",
        help="the agents think with your own Claude plan, through Claude Code (B0.25)",
    )
    options = parser.parse_args()
    if options.web is not None and not (options.web / "index.html").is_file():
        print(
            f"no web build at {options.web}: run `pnpm --dir apps/web run build`", file=sys.stderr
        )
        return 2
    forwarded = forwarded_address()
    database = None if options.local else Database()
    admin = people = None
    try:
        # B0.8 module E: the jobs (reports, research) run here, as the worker's own login, as
        # the worker runs beside the server in a deployment (D-037).
        if database is not None:
            settings = database.settings()
            seal = base64.b64encode(os.urandom(32)).decode()
            worker_url = database.cluster.dsn(database.name, "arcazar_worker")
            admin = people = database.cluster.dsn(database.name)
            # B0.29: a key typed in a test reaches this stand-in and never a real provider.
            settings = dataclasses.replace(settings, provider_url=Provider().url)
        else:
            localdb = _localdb()
            local = localdb.Local()
            # The owner's yes to searches of the web that a key pays for (D-206, D-208).
            settings = dataclasses.replace(open_local(local), key_search=True)
            # B0.29 R4: from the computer's own secret store.
            seal = localdb.seal_key()
            worker_url = local.dsn("arcazar_worker")
            people = local.dsn()
        # B0.7 module D: the agents work with the scripted test model, which the screen names as
        # such. It calls nothing outside this computer and costs nothing.
        settings = dataclasses.replace(
            settings,
            ai_provider="fake",
            fake_model=str(MODEL),
            server_url=f"http://127.0.0.1:{options.port}",
            seal_key=seal,
            secrets=(*settings.secrets, seal) if seal else settings.secrets,
        )
        if options.own_plan:
            # Only when asked for by name. The plan has no price per token; the cap in tokens
            # is higher, since a real model reads its whole conversation at every step.
            settings = dataclasses.replace(
                settings, ai_provider="claude-code", run_tokens=1_500_000, ai_seconds=300.0
            )
        app = build(settings, LocalIssuer(ISSUER, AUDIENCE), options.web, admin, people)
        threading.Thread(
            target=run_jobs,
            # A check that never ends is given up soon, so that V22 does not wait a minute.
            args=(
                dataclasses.replace(settings, database_url=worker_url, audit_check_seconds=12.0),
            ),
            daemon=True,
        ).start()
        print(f"harness: http://127.0.0.1:{options.port}", flush=True)
        if options.open:
            url = f"http://localhost:{options.port}"
            print(f"Opening {url} in your browser. Press Ctrl+C here to stop.", flush=True)
            threading.Thread(
                target=open_when_ready, args=(url, options.port, webbrowser.open), daemon=True
            ).start()
        # As in the installed application (B1.22 R11, R12), and by our other name here.
        guarded = Guard(app, options.port, ("127.0.0.1", "localhost"), forwarded)
        uvicorn.run(
            cast(Any, guarded),
            host="127.0.0.1",
            port=options.port,
            access_log=False,
            log_config=None,
        )
    finally:
        # The permanent database keeps running, with its data; `just db-stop` stops it.
        if database is not None:
            database.stop()
    return 0


if __name__ == "__main__":
    sys.exit(main())
