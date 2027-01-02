"""Starts the installed application's server, with its database, its jobs and its screens, for the
one person of this computer (B1.22).

    python -m api.desktop --data <folder>     the shell starts this, and ends it
    python -m api.desktop --place <folder>    only says what is wrong with a folder

With `--copy-from <folder>` the first start fills the data folder with the projects of the earlier
application. It says whose they are, and waits for one more line with the user that was chosen:

    {"state": "copying"}
    {"state": "persons", "persons": [{"user": ..., "name": ..., "projects": ...}]}

The shell writes the start secret, one line of hexadecimal digits, on the standard input, and keeps
that open: when it closes, for whatever reason, this program stops what it started and ends. What
is being done goes to the standard output, one JSON object a line:

    {"state": "making" | "database" | "tables" | "server"}
    {"state": "ready", "address": "http://127.0.0.1:<port>"}
    {"state": "failed", "code": ..., "message": ...}

It ends with 0 after an ordinary stop, and with 3 after a start that failed.
"""

import argparse
import asyncio
import contextlib
import dataclasses
import json
import logging
import logging.handlers
import os
import queue
import shutil
import socket
import sys
import threading
import time
from pathlib import Path
from typing import Any

import uvicorn

from api.auth.this_computer import AUDIENCE, ISSUER, ThisComputer
from api.config import Settings
from api.guard import Guard
from api.jobs.worker import run_forever
from api.packed import packed
from api.pages import with_pages
from api.web import create_app

FAILED = 3
# How long the jobs in hand may take to reach their end when the application closes, so that
# everything has ended within ten seconds (R20). One that is cut is taken up at the next start.
JOBS_END_S = 5.0
# How often the database is looked at, and how often in ten minutes it is started again (R22).
LOOK_S, RESTARTS, WITHIN_S = 2.0, 3, 600.0

log = logging.getLogger("api.desktop")


def say(state: str, **more: Any) -> None:
    print(json.dumps({"state": state, **more}), flush=True)


class Shell:
    """What the shell says on the standard input: lines, and then that it is closed."""

    def __init__(self) -> None:
        self.closed = threading.Event()
        self._lines: queue.SimpleQueue[str | None] = queue.SimpleQueue()
        threading.Thread(target=self._listen, daemon=True).start()

    def line(self) -> str | None:
        """The next line; none once the input is closed."""
        return None if self.closed.is_set() else self._lines.get()

    def _listen(self) -> None:
        # Past Python's own buffer, whose lock a waiting thread would hold when the program ends.
        rest = b""
        with contextlib.suppress(OSError):
            while more := os.read(sys.stdin.fileno(), 1024):
                *whole, rest = (rest + more).split(b"\n")
                for line in whole:
                    self._lines.put(line.decode("utf-8", "replace").strip())
        self.closed.set()
        self._lines.put(None)


class CannotStart(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code, self.message = code, message


def could_not(reason: str, data: Path) -> CannotStart:
    return CannotStart(
        "infra.desktop.cannot_start",
        f"Arcazar could not start: {reason}. Your projects are in {data}; do not delete it."
        " Press Try again. If it fails again, restart the computer and open Arcazar once more.",
    )


def program_folder() -> Path | None:
    """The folder of the installed application; none when it runs from the repository."""
    resources = os.environ.get("ARCAZAR_RESOURCES")
    return Path(resources).parent if resources else None


def _bound(port: int) -> socket.socket:
    """Our address, taken before anything else, so a second program never half starts."""
    taken = socket.socket()
    if sys.platform == "win32":
        taken.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
    else:
        taken.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        taken.bind(("127.0.0.1", port))
    except OSError:
        taken.close()
        raise CannotStart(
            "infra.desktop.port_taken",
            f"Another program uses the address Arcazar needs (port {port})."
            " Close it and try again. Your work is safe.",
        ) from None
    return taken


def about(data: Path, address: str) -> dict[str, Any]:
    """What Settings shows of this computer (R34)."""
    size = 0
    for file in data.rglob("*"):
        with contextlib.suppress(OSError):  # the database removes files while we count
            size += file.stat().st_size if file.is_file() else 0
    program = program_folder()
    version = program / "version.txt" if program else None
    return {
        "folder": str(data),
        "bytes": size,
        "free": shutil.disk_usage(data).free,
        "version": version.read_text("utf-8").strip() if version and version.is_file() else None,
        "address": address,
    }


def settings_of(folder: Any, port: int) -> Settings:
    """The server's settings on this data folder. Nothing is read from the environment."""
    from localdb import ROLE_NAMES, seal_key

    seal = seal_key()
    passwords = tuple(folder.password(role) for role in ROLE_NAMES)
    return Settings(
        edition="desktop",
        database_url=folder.dsn("arcazar_app"),
        issuer=ISSUER,
        audience=AUDIENCE,
        jwks_url="",
        storage=f"local:{folder.files}",
        server_url=f"http://127.0.0.1:{port}",
        hosts=(f"127.0.0.1:{port}",),
        seal_key=seal,
        # The owner's yes to searches of the web that a person's key pays for (D-206).
        key_search=True,
        secrets=(*passwords, seal) if seal else passwords,
    )


def _watch(folder: Any, stop: threading.Event) -> None:
    """Starts the database again when it has ended by itself. Where that does not help, this
    program ends: the shell starts it anew, or tells the person what it said last."""
    port = folder.read("port")
    began: list[float] = []
    while not stop.wait(LOOK_S):
        if folder.running():
            continue
        now = time.monotonic()
        began = [t for t in began if now - t < WITHIN_S]
        if len(began) >= RESTARTS:
            log.error("the database ended %s times in ten minutes", RESTARTS + 1)
            error = could_not("the database stopped again and again", folder.home)
            say("failed", code=error.code, message=error.message)
            os._exit(FAILED)
        began.append(now)
        log.warning("the database ended by itself; it is started again")
        try:
            folder.start()
        except Exception:
            log.exception("the database could not be started again")
            os._exit(FAILED)
        if folder.read("port") != port:
            log.warning("the database has another port now; the server starts anew")
            os._exit(FAILED)


def _logs(folder: Path) -> None:
    """Our log, in the data folder: three files of 5 MB at most, without any name or secret."""
    (folder / "logs").mkdir(parents=True, exist_ok=True)
    kept = logging.handlers.RotatingFileHandler(
        folder / "logs" / "server.log", maxBytes=5_000_000, backupCount=2, encoding="utf-8"
    )
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(name)s %(message)s", handlers=[kept]
    )


def run(
    data: Path, secret: bytes, shell: Shell, copy_from: Path | None = None, kept: bool = False
) -> None:
    from localdb import LocalError, _sql, present
    from localdb.folder import Folder
    from localdb.present import Person

    folder = Folder(data, program=program_folder())

    def whose(found: list[Person]) -> str | None:
        say("persons", persons=[dataclasses.asdict(p) for p in found])
        return shell.line()

    if folder.made():
        _logs(data)
    try:
        if copy_from is not None and not present.copy_from(folder, copy_from, whose, say):
            return
        # Before the database, so that two starts never meet in it.
        known = folder.made() and folder.settings_file.is_file()
        address = _bound(folder.read("screens_port")) if known else None
        folder.open(say, kept=kept)
        address = address or _bound(folder.read("screens_port"))
    except LocalError as error:
        if (data / "logs").is_dir():  # a first start that got no further has no log yet
            _logs(data)
        log.error("%s", error)
        if code := getattr(error, "code", None):
            raise CannotStart(code, str(error)) from error
        raise could_not("the database did not start", data) from error
    stop = threading.Event()
    try:
        say("server")
        _logs(data)
        port = address.getsockname()[1]
        settings = settings_of(folder, port)
        person = ThisComputer(
            secret,
            lambda: folder.read("person"),
            lambda p: folder.change(person=p),
            lambda: about(data, settings.server_url),
        )
        api = create_app(settings, this_computer=person)
        app = Guard(with_pages(api, packed("screens")), port)
        worker = dataclasses.replace(settings, database_url=folder.dsn("arcazar_worker"))
        # A job that the last closing cut is taken up at once: no other worker can still hold it.
        _sql(
            folder.dsn(),
            "UPDATE app.jobs SET lease_until = clock_timestamp() WHERE state = 'running'",
        )
        jobs = threading.Thread(
            target=lambda: asyncio.run(run_forever(worker, 0.5, stop)), daemon=True
        )
        jobs.start()
        threading.Thread(target=_watch, args=(folder, stop), daemon=True).start()
        server = uvicorn.Server(
            uvicorn.Config(
                app,
                access_log=False,  # our own request log carries identifiers only
                log_config=None,
                timeout_graceful_shutdown=2,
            )
        )
        threading.Thread(target=_told, args=(server, settings.server_url), daemon=True).start()

        def close() -> None:
            shell.closed.wait()
            # The jobs need the server until they are done: its agents ask it.
            stop.set()
            jobs.join(JOBS_END_S)
            server.should_exit = True

        threading.Thread(target=close, daemon=True).start()
        server.run(sockets=[address])
    finally:
        stop.set()
        folder.stop()


def _told(server: uvicorn.Server, address: str) -> None:
    while not server.started:
        time.sleep(0.02)
    say("ready", address=address)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m api.desktop")
    what = parser.add_mutually_exclusive_group(required=True)
    what.add_argument("--data", type=Path, help="the data folder; made at the first start")
    what.add_argument("--place", type=Path, help="say what is wrong with this folder")
    parser.add_argument("--kept", action="store_true", help="a person has worked in it before")
    parser.add_argument("--copy-from", type=Path, help="a folder of the earlier application")
    options = parser.parse_args(argv)
    if options.place is not None:
        from localdb.folder import place_faults

        faults = place_faults(options.place, program_folder())
        print(json.dumps({"faults": faults}), flush=True)
        return 0
    shell = Shell()
    try:
        secret = bytes.fromhex(shell.line() or "")
    except ValueError:
        secret = b""
    if len(secret) < 32:
        say("failed", code="infra.desktop.cannot_start", message="The start was not complete.")
        return FAILED
    try:
        run(options.data, secret, shell, options.copy_from, options.kept)
    except Exception as error:
        if not isinstance(error, CannotStart):
            if (options.data / "logs").is_dir():
                _logs(options.data)
            log.exception("the start failed")
            error = could_not("the part that keeps your work did not answer", options.data)
        say("failed", code=error.code, message=error.message)
        return FAILED
    return 0


if __name__ == "__main__":
    sys.exit(main())
