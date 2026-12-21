"""The browser tests' server (B0.5 T9, D-048). Never deployed.

It starts a throw-away PostgreSQL, migrates it, and runs the real B0.4 server (`create_app`,
unchanged) with a local test issuer whose key pair is made at start, in memory. Beside it, and
only here, it offers:

- `POST /dev/sign-in` `{"person": "ada"}`: a sign-in token for that test person. In B0 the account
  is the person (B0.4 specification section 10), so each test person has an account of their own.
- `POST /dev/agent-command` `{"project": ..., "command": ...}` with the person's token: one command
  applied through the server's own history store, authored by a stand-in agent run of that person
  (B0.5 V25). Answers like the server's command route, with the run's identity.
- `POST /dev/register-off` with the person's token: switches the elements register off for that
  person's account, as `ARCAZAR_REGISTER_OFF_ACCOUNTS` would (B0.11 D2, V27; D-093 item 5).
- `POST /dev/fixture` `{"fixture": "block"}` with the person's token: a prepared model (D-131
  item 5). A new project of that person, made by the server's own routes from the saved commands
  of `apps/web/tests/fixtures/<fixture>.json`, each one checked by the core as a click would be.
  Answers `{"project": <id>}`.
- the built web application from `--web`, with every other address answered by its `index.html`,
  so the application's own addresses (`/projects/<id>`) load on reload.

Run: `uv run python tests/web/server/harness.py --port 4173 --web apps/web/dist`. PostgreSQL's
programs are found as the B0.4 test kit finds them (`ARCAZAR_PG_BIN`). PostgreSQL runs as a child
of this program, so stopping this program stops it; its folder is removed on a clean stop, and
folders left by a forced stop are removed at the next start.
"""

import argparse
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

from server_kit import (  # noqa: E402 - the test kit is found through the path set above
    AUDIENCE,
    ISSUER,
    ROLES,
    Cluster,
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


def build(settings: Any, issuer: Any, web: Path | None) -> Asgi:
    """The harness application: the real server under `/api/`, the development routes, and the
    web application. `settings` are the server's; `issuer` is a `LocalIssuer`."""
    from api import register
    from api.accounts import sign_in
    from api.auth.tokens import TokenError
    from api.core import Model
    from api.errors import ApiError, identity
    from api.history.store import append, open_model, option_row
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

    class FixtureBody(BaseModel):
        model_config = ConfigDict(extra="forbid")
        fixture: str

    class AgentRunModel(Model):
        """A model whose `apply` names an agent run as well as the person (V25's stand-in)."""

        def __init__(self, model: Model, run: str) -> None:
            super().__init__(model._inner, model.opened)
            self._lock = model._lock  # one core object, one lock (R23; review of T10)
            self.run = run

        async def apply(self, command: Any, person: str, time_ms: int) -> Any:
            request = {
                "command": command,
                "author": {"person": person, "agent_run": self.run},
                "time": time_ms,
            }
            answer = json.loads(await self._call(self._inner.apply, json.dumps(request)))
            if "error" in answer:
                raise ApiError(422, answer["error"]["code"], answer["error"]["message"])
            return answer["ok"]

        async def submit(
            self,
            command: Any,
            person: str,
            time_ms: int,
            *,
            base: dict[str, int],
            client: str | None = None,
        ) -> Any:
            """As `apply`, through the authority the server hosts (B0.14 T12)."""
            request: dict[str, Any] = {
                "command": command,
                "author": {"person": person, "agent_run": self.run},
                "time": time_ms,
                "base": base,
            }
            if client is not None:
                request["client_id"] = client
            answer = json.loads(await self._call(self._inner.submit, json.dumps(request)))
            if "error" in answer:
                raise ApiError(422, answer["error"]["code"], answer["error"]["message"])
            return answer["ok"]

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

    def refusal(status: int, code: str, message: str) -> JSONResponse:
        return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)

    @dev.post("/dev/sign-in")
    async def dev_sign_in(body: SignInBody) -> Response:
        refused = person_refusal(body.person)
        if refused is not None:
            return refusal(422, "invalid_person", refused)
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
            project = identity(body.project)
            lock = svc.models.lock(account.account, project)
            await lock.acquire()
            try:
                answer, used = await _agent_change(svc, account, project, body.command, run)
                plain = Model(used._inner, used.opened)
                plain._lock = used._lock  # one core object, one lock (R23; review of T10)
                svc.models.put(
                    (account.account, project, answer["option"]), plain, answer["sequence"]
                )
            finally:
                lock.release()
            answer.pop("rows")
            answer.pop("removed")
        except ApiError as error:
            return refusal(error.status, error.code, error.message)
        return JSONResponse({**answer, "agent_run": run})

    async def _agent_change(svc: Any, account: Any, project: str, command: Any, run: str) -> Any:
        """The agent's change in one transaction, as the command route makes a person's."""
        async with svc.db.tx(account.account, project) as c:
            row = await option_row(c, project, None, lock=True)
            key = (account.account, project, row["option_id"])
            model = svc.models.get(key, row["last_sequence"])
            if model is None:
                model, _ = await open_model(
                    c,
                    svc.storage,
                    account.account,
                    project,
                    row["option_id"],
                    row["last_sequence"],
                )
            svc.models.put(key, AgentRunModel(model, run), row["last_sequence"])
            answer, used = await append(
                c,
                svc.storage,
                svc.models,
                account.account,
                project,
                None,
                account.user,
                "apply",
                command,
            )
            # The rows of the change, in the same transaction, as the command route does
            # (D-093 item 2; the gap V6 found, D-099 item 3).
            await register.write(c, svc.settings, account.account, answer["option"], answer, used)
        return answer, used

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

    # The modules a test may switch off for its own account: B0.6's Rules, B0.8's Reports.
    switchable = ("web.rules", "web.reports")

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
            await api(scope, receive, send)
        else:
            await dev(scope, receive, send)

    return app


class Database:
    """A PostgreSQL server in a folder of its own, running as a child of this program."""

    def __init__(self) -> None:
        _remove_stale_folders()
        self.folder = Path(tempfile.mkdtemp(prefix=FOLDER_PREFIX))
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
    """Runs waiting jobs, then looks again after `pause_s`, until the program ends. A failure
    of one round is logged by type and the next round goes on: a job's own fault is already
    recorded on the job by the worker."""
    import asyncio
    import logging

    from api.jobs.worker import run_pending

    log = logging.getLogger("harness.jobs")
    while True:
        try:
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
    options = parser.parse_args()
    if options.web is not None and not (options.web / "index.html").is_file():
        print(
            f"no web build at {options.web}: run `pnpm --dir apps/web run build`", file=sys.stderr
        )
        return 2
    database = None if options.local else Database()
    try:
        # B0.8 module E: the jobs (reports, research) run here, as the worker's own login, as
        # the worker runs beside the server in a deployment (D-037).
        if database is not None:
            settings = database.settings()
            worker_url = database.cluster.dsn(database.name, "arcazar_worker")
        else:
            local = _localdb().Local()
            settings = open_local(local)
            worker_url = local.dsn("arcazar_worker")
        app = build(settings, LocalIssuer(ISSUER, AUDIENCE), options.web)
        threading.Thread(
            target=run_jobs,
            args=(dataclasses.replace(settings, database_url=worker_url),),
            daemon=True,
        ).start()
        print(f"harness: http://127.0.0.1:{options.port}", flush=True)
        if options.open:
            url = f"http://localhost:{options.port}"
            print(f"Opening {url} in your browser. Press Ctrl+C here to stop.", flush=True)
            threading.Thread(
                target=open_when_ready, args=(url, options.port, webbrowser.open), daemon=True
            ).start()
        uvicorn.run(
            cast(Any, app), host="127.0.0.1", port=options.port, access_log=False, log_config=None
        )
    finally:
        # The permanent database keeps running, with its data; `just db-stop` stops it.
        if database is not None:
            database.stop()
    return 0


if __name__ == "__main__":
    sys.exit(main())
