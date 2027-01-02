#!/usr/bin/env python3
"""The permanent local database (B0.10, D-067): PostgreSQL 18 on this computer, set up as Cloud
SQL will be, with data that lasts.

    localdb.py init        set it up: server, roles, the database `arcazar`, migrations
    localdb.py start       start it (harmless when it runs)
    localdb.py stop        stop it (harmless when it is stopped)
    localdb.py status      whether it runs, where, and which migrations are applied
    localdb.py migrate     apply new migrations, as the cloud will, with `api.migrate`
    localdb.py backup      a dated backup: the database (pg_dump custom format) and files.zip
    localdb.py restore D   load the backup in folder D into a fresh database
    localdb.py check       compare it with the cloud settings, and every option's elements
                           table with a rebuild by the core; names every difference
    localdb.py rebuild-elements   rebuild every option's elements table, once you approve

Its home is the application folder's own `data/` folder (D-068), which git never takes in;
`ARCAZAR_LOCAL_HOME` moves it, which the tests use. The home holds `pgdata/`, `files/`,
`backups/` and `settings.json`, which keeps the port and the generated passwords. Passwords are
never printed. PostgreSQL's programs are found through `ARCAZAR_PG_BIN`, then `data/postgresql/bin`,
then `pg_config` or the PATH.
"""

import argparse
import base64
import hashlib
import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
import time
import zipfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from api.packed import packed

MIGRATIONS = packed("migrations")
ROLES = MIGRATIONS.parent / "roles.sql"
# The application's folder: the repository in development.
ROOT = MIGRATIONS.parents[1]
DATABASE = "arcazar"
ROLE_NAMES = ("postgres", "arcazar_owner", "arcazar_app", "arcazar_worker")
MAJOR = 18
PREFERRED_PORT = 5433


class LocalError(Exception):
    """A request the local database cannot carry out, said in plain words."""


def long_form(path: str) -> str:
    """Windows' long-path form of an absolute path. A share `\\\\server\\share` becomes
    `\\\\?\\UNC\\server\\share`; a path already in the long form is kept."""
    if path.startswith("\\\\?\\"):
        return path
    if path.startswith("\\\\"):
        return "\\\\?\\UNC\\" + path[2:]
    return "\\\\?\\" + path


def _long(path: Path) -> Path:
    """Windows' long-path form of a folder or file of the files folder: a saved state's path,
    named by its content (B0.13 R19), can pass 260 characters, and Windows then skips or
    refuses it in the usual form. Elsewhere the path itself."""
    return Path(long_form(str(path.resolve()))) if os.name == "nt" else path


# The core's refusal of a project saved before B0.14 (D-115).
OLD_FORMAT = "core.model.old_format"
# PostgreSQL's programs kept with the application (D-068): bin, lib and share of PostgreSQL 18.
BUNDLED_PG_BIN = ROOT / "data" / "postgresql" / "bin"


def default_home() -> Path:
    """Where the database lives when `ARCAZAR_LOCAL_HOME` is not set: the application folder's
    `data/` folder (D-068)."""
    return ROOT / "data"


def home() -> Path:
    named = os.environ.get("ARCAZAR_LOCAL_HOME")
    return Path(named) if named else default_home()


def _pg_bin() -> Path:
    named = os.environ.get("ARCAZAR_PG_BIN")
    if named:
        return Path(named)
    if BUNDLED_PG_BIN.is_dir():
        return BUNDLED_PG_BIN
    pg_config = shutil.which("pg_config")
    if pg_config:
        out = subprocess.run([pg_config, "--bindir"], capture_output=True, text=True, check=False)
        if out.returncode == 0 and out.stdout.strip():
            return Path(out.stdout.strip())
    found = shutil.which("pg_ctl")
    if found:
        return Path(found).parent
    raise LocalError("PostgreSQL's programs were not found: set ARCAZAR_PG_BIN to their folder")


def _program(name: str) -> str:
    return str(_pg_bin() / (name + (".exe" if sys.platform == "win32" else "")))


def _free_port() -> int:
    for port in (PREFERRED_PORT, 0):
        with socket.socket() as s:
            try:
                s.bind(("127.0.0.1", port))
            except OSError:
                continue
            found: int = s.getsockname()[1]
            return found
    raise LocalError("no free port")


def _sql(dsn: str, query: str, *args: Any) -> list[dict[str, Any]]:
    """Runs SQL; a SELECT returns its rows, anything else runs as a script."""
    import asyncio

    import asyncpg  # noqa: TID251 - the local database tool talks to PostgreSQL directly

    async def go() -> list[dict[str, Any]]:
        conn = await asyncpg.connect(dsn)
        try:
            if args or query.lstrip().upper().startswith(("SELECT", "WITH", "SHOW")):
                return [dict(r) for r in await conn.fetch(query, *args)]
            await conn.execute(query)
            return []
        finally:
            await conn.close()

    return asyncio.run(go())


def _set_password(admin_dsn: str, role: str, password: str) -> None:
    """Gives `role` its password. The statement is kept out of the server's log even when it
    fails: `log_min_error_statement` is raised for this one connection first (review of B0.10)."""
    _sql(
        admin_dsn,
        f"SET log_min_error_statement = panic; ALTER ROLE {role} PASSWORD '{password}'",
    )


class Local:
    """The permanent database in one home folder."""

    def __init__(self, where: Path | None = None) -> None:
        self.home = where if where is not None else home()
        self.data = self.home / "pgdata"
        self.files = self.home / "files"
        self.backups = self.home / "backups"
        self.settings_file = self.home / "settings.json"
        self.log = self.home / "server.log"

    # Settings and addresses.

    def _settings(self) -> dict[str, Any]:
        if not self.settings_file.exists():
            raise LocalError(f"no local database at {self.home}: run `just db-init` first")
        settings: dict[str, Any] = json.loads(self.settings_file.read_text(encoding="utf-8"))
        return settings

    def password(self, role: str) -> str:
        found: str = self._settings()["passwords"][role]
        return found

    def dsn(self, role: str = "postgres", database: str = DATABASE) -> str:
        port = self._settings()["port"]
        return f"postgresql://{role}:{self.password(role)}@127.0.0.1:{port}/{database}"

    def _bare_dsn(self) -> str:
        """The administrator's address without the password, for PostgreSQL's own programs: the
        password goes through their environment, never on a command line others can see."""
        return f"postgresql://postgres@127.0.0.1:{self._settings()['port']}/{DATABASE}"

    def _password_env(self) -> dict[str, str]:
        return {**os.environ, "PGPASSWORD": self.password("postgres")}

    def settings(self, issuer: str, audience: str, jwks_url: str = "") -> Any:
        """The server's settings on this database and the permanent files folder."""
        from api.config import Settings

        return Settings(
            database_url=self.dsn("arcazar_app"),
            issuer=issuer,
            audience=audience,
            jwks_url=jwks_url,
            storage=f"local:{self.files}",
            secrets=tuple(self.password(r) for r in ROLE_NAMES[1:]),
        )

    # The elements register (B0.11 module C5, D-096).

    def _options(self) -> list[dict[str, Any]]:
        """Every option of every project, with its account and last sequence."""
        return _sql(
            self.dsn(),
            "SELECT p.account_id::text AS account, p.project_id::text AS project,"
            " o.option_id::text AS option, o.last_sequence AS last FROM app.options o"
            " JOIN app.projects p USING (project_id) ORDER BY p.project_id, o.option_id",
        )

    def register_drift(self) -> list[str]:
        """`infra.localdb.drift` for every element whose stored row is not the row the core
        builds from the option's history: "Project <p>, element <e>: the register differs in
        <field>." (`row` when the row is missing or extra). Empty when every table is right."""
        import asyncio

        self.start()
        return sorted(asyncio.run(self._drift(self._options())))

    async def _each(self, work: Any, options: list[dict[str, Any]]) -> list[Any]:
        """Runs `work(c, storage, option)` on every option, as the server's own login, inside
        that option's account and project. The option's row is locked and its last change read
        again inside that transaction, as the server's rebuild route does, so a change stored
        since `options` was read is included and none lands half-way (review of the close)."""
        from api.db import Database
        from api.library import store_standard
        from api.rows import option_row
        from api.storage import make_storage

        settings = self.settings(issuer="local", audience="local")
        db = Database(settings.database_url)
        await db.open()
        storage = make_storage(settings.storage, settings.s3_region)
        # As the server does at its start: the built-in catalogue is kept, for what has none.
        await store_standard(storage, settings)
        out = []
        try:
            for o in options:
                async with db.tx(o["account"], o["project"]) as c:
                    p, opt = o["project"].replace("-", ""), o["option"].replace("-", "")
                    row = await option_row(c, p, opt, lock=True)
                    out.append(await work(c, storage, {**o, "last": row["last_sequence"]}))
        finally:
            await db.close()
        return out

    def pin_projects(self) -> None:
        """Records the catalogue of each project that has none, as the server does when a person
        next opens it (D-137, D-138; B1.31 R15)."""
        import asyncio

        from api import library

        async def pin(c: Any, storage: Any, o: dict[str, Any]) -> None:
            await library.pin_of(c, o["project"].replace("-", ""))

        self.start()
        asyncio.run(self._each(pin, self._options()))

    async def _drift(self, options: list[dict[str, Any]]) -> list[str]:
        from api import register
        from api.errors import ApiError

        async def compare(c: Any, storage: Any, o: dict[str, Any]) -> list[str]:
            p, opt = o["project"].replace("-", ""), o["option"].replace("-", "")
            try:
                model = await register.fresh(c, storage, p, opt, o["last"])
            except ApiError as refusal:
                # A project of an old format (D-115) is named, and the others are still checked.
                if refusal.code != OLD_FORMAT:
                    raise
                return [f"{OLD_FORMAT}: Project {p}, option {opt}: {refusal.message}"]
            want = {r["element"]: r for r in await model.elements()}
            have = {r["element"]: r for r in await register.stored_rows(c, p, opt)}
            found = []
            if await register.definitions_differ(c, opt, model):
                found.append(
                    f"infra.localdb.drift: Project {p}, element definitions:"
                    " the register differs in definition."
                )
            if _digest(want) == _digest(have):
                return found
            for element in sorted(want.keys() | have.keys()):
                a, b = want.get(element), have.get(element)
                if a is None or b is None:
                    field = "row"
                else:
                    field = next(
                        (k for k in sorted(a.keys() | b.keys()) if a.get(k) != b.get(k)), ""
                    )
                if field:
                    found.append(
                        f"infra.localdb.drift: Project {p}, element {element}:"
                        f" the register differs in {field}."
                    )
            return found

        return [m for found in await self._each(compare, options) for m in found]

    def rebuild_elements(self, approved: bool) -> int:
        """Rebuilds every option's elements table from its history; returns the number of
        options. Only with a person's approval (D-079): refused otherwise."""
        import asyncio

        if not approved:
            raise LocalError(
                "Rebuilding the elements tables needs your approval: run"
                " `just db-rebuild-elements` and answer yes."
            )
        from api import register

        self.start()

        async def rebuild(c: Any, storage: Any, o: dict[str, Any]) -> int:
            who = register.Requester("person", approved=True)
            p, opt = o["project"].replace("-", ""), o["option"].replace("-", "")
            return await register.rebuild(c, storage, who, p, opt, o["last"])

        return len(asyncio.run(self._each(rebuild, self._options())))

    # Set-up, start and stop.

    def init(self) -> None:
        if self.settings_file.exists() or self.data.exists():
            raise LocalError(f"a local database is already set up at {self.home}")
        # Owner-only: the settings file holds the passwords. On Windows the user's own data
        # folder is already private to them.
        self.home.mkdir(parents=True, exist_ok=True, mode=0o700)
        os.chmod(self.home, 0o700)
        self.files.mkdir(exist_ok=True)
        passwords = {role: secrets.token_hex(16) for role in ROLE_NAMES}
        port = _free_port()
        # Beside the data, which the person may read. `initdb` gives up the rights of an
        # administrator first, and could then not read a file that Windows holds to be theirs.
        pwfile = self.home / "initdb.pw"
        fd = os.open(pwfile, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as out:
            out.write(passwords["postgres"])
        try:
            done = subprocess.run(
                [
                    _program("initdb"),
                    "-D",
                    str(self.data),
                    "-U",
                    "postgres",
                    "--auth=scram-sha-256",
                    f"--pwfile={pwfile}",
                    "-E",
                    "UTF8",
                    "--locale=C",
                ],
                capture_output=True,
                text=True,
                errors="replace",  # Windows tells some of it in older letters
                check=False,
            )
        finally:
            pwfile.unlink()
        if done.returncode != 0:
            raise LocalError(f"initdb failed:\n{done.stdout}{done.stderr}")
        with (self.data / "postgresql.conf").open("a", encoding="utf-8") as conf:
            conf.write(f"\n# Arcazar local database (B0.10): this computer only.\nport = {port}\n")
            conf.write(self.configuration())
        fd = os.open(self.settings_file, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as out:
            out.write(json.dumps({"port": port, "passwords": passwords}, indent=1))
        try:
            self.start()
            admin = self.dsn("postgres", "postgres")
            _sql(admin, ROLES.read_text(encoding="utf-8"))
            for role in ROLE_NAMES[1:]:
                _set_password(admin, role, passwords[role])
            _sql(
                admin,
                f"CREATE DATABASE {DATABASE} OWNER arcazar_owner TEMPLATE template0"
                " ENCODING 'UTF8' LOCALE 'C'",
            )
            self.migrate()
        except Exception as e:
            # A half-made database is taken away again, so `just db-init` can simply be rerun.
            if self.running():
                self.stop()
            shutil.rmtree(self.data, ignore_errors=True)
            self.settings_file.unlink(missing_ok=True)
            raise LocalError(f"set-up failed and was undone; run it again: {e}") from e

    def configuration(self) -> str:
        """The lines of PostgreSQL's own settings that the database is made with."""
        return "listen_addresses = '127.0.0.1'\nunix_socket_directories = ''\n"

    def running(self) -> bool:
        if not self.data.exists():
            return False
        done = subprocess.run(
            [_program("pg_ctl"), "status", "-D", str(self.data)],
            capture_output=True,
            check=False,
        )
        return done.returncode == 0

    def start(self) -> None:
        self._settings()
        if self.running():
            return
        done = subprocess.run(
            [
                _program("pg_ctl"),
                "start",
                "-w",
                "-D",
                str(self.data),
                # Its port is the one of our settings, whatever it was made with.
                "-o",
                f"-p {self._settings()['port']}",
                "-l",
                str(self.log),
            ],
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        if done.returncode != 0:
            raise LocalError(f"the database did not start; see {self.log}")
        deadline = time.monotonic() + 30
        while True:
            try:
                _sql(self.dsn("postgres", "postgres"), "SELECT 1")
                return
            except Exception as e:
                if time.monotonic() > deadline:
                    raise LocalError(f"the database started but does not answer: {e}") from e
                time.sleep(0.2)

    def stop(self) -> None:
        if not self.running():
            return
        done = subprocess.run(
            [_program("pg_ctl"), "stop", "-w", "-m", "fast", "-D", str(self.data)],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            errors="replace",
            check=False,
        )
        if done.returncode != 0:
            raise LocalError(f"the database did not stop:\n{done.stdout}{done.stderr}")

    def status(self) -> dict[str, Any]:
        running = self.running()
        found: dict[str, Any] = {
            "home": str(self.home),
            "set_up": self.settings_file.exists(),
            "running": running,
        }
        if found["set_up"]:
            found["port"] = self._settings()["port"]
        if running:
            rows = _sql(self.dsn("arcazar_owner"), "SELECT name FROM migrations.applied")
            found["migrations"] = sorted(r["name"] for r in rows)
        return found

    def migrate(self) -> list[str]:
        """Applies new migrations as `arcazar_owner`; returns the names applied."""
        from api.migrate import migrate_sync

        applied: list[str] = migrate_sync(self.dsn("arcazar_owner"), MIGRATIONS)
        return applied

    def unknown_migrations(self) -> list[str]:
        """What a newer version of the application did to the database, and this one lacks."""
        known = {p.name for p in MIGRATIONS.glob("*.sql")}
        # A database whose first start was cut has no list yet.
        if _sql(self.dsn(), "SELECT to_regclass('migrations.applied') AS t")[0]["t"] is None:
            return []
        rows = _sql(self.dsn(), "SELECT name FROM migrations.applied")
        return sorted({r["name"] for r in rows} - known)

    # Backup and restore.

    def backup(self) -> Path:
        self.start()
        stamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
        folder = self.backups / stamp
        n = 1
        while folder.exists():
            n += 1
            folder = self.backups / f"{stamp}-{n}"
        folder.mkdir(parents=True)
        done = subprocess.run(
            [_program("pg_dump"), "-Fc", "-f", str(folder / "arcazar.dump"), self._bare_dsn()],
            env=self._password_env(),
            capture_output=True,
            text=True,
            errors="replace",
            check=False,
        )
        if done.returncode != 0:
            raise LocalError(f"pg_dump failed:\n{done.stderr}")
        # One archive, not a copied tree: nested project folders inside a backup folder can pass
        # Windows' 260-character path limit. The files are walked in the long-path form, and a
        # file or folder that cannot be read stops the backup with its name: nothing is left
        # out without a word (B0.13 T8).
        try:
            with zipfile.ZipFile(folder / "files.zip", "w", zipfile.ZIP_DEFLATED) as archive:
                for path, name in self._stored_files():
                    try:
                        archive.write(path, name)
                    except OSError as e:
                        raise LocalError(
                            f"the backup could not read the file {name} ({e}); no backup was made"
                        ) from e
        except BaseException:
            # Any failure, a full disk included, leaves no half backup behind (review of T8).
            shutil.rmtree(folder, ignore_errors=True)
            raise
        (folder / "backup.json").write_text(
            json.dumps(
                {
                    "migrations": self.status().get("migrations", []),
                    "postgres_major": MAJOR,
                    "sha256": {
                        part: hashlib.sha256((folder / part).read_bytes()).hexdigest()
                        for part in ("arcazar.dump", "files.zip")
                    },
                },
                indent=1,
            ),
            encoding="utf-8",
        )
        return folder

    def _stored_files(self) -> list[tuple[Path, str]]:
        """Every file of the files folder, with its name inside the folder, in name order."""
        root = _long(self.files)

        def refuse(error: OSError) -> None:
            raise LocalError(f"the backup could not read the folder {error.filename} ({error})")

        found = []
        for top, _folders, names in os.walk(root, onerror=refuse):
            for name in names:
                if name.endswith(".partial"):
                    # A save cut short before it took its name (the local store writes a
                    # `.partial` file, then links it): not project data.
                    continue
                path = Path(top) / name
                found.append((path, path.relative_to(root).as_posix()))
        return sorted(found, key=lambda item: item[1])

    def restore(self, backup: Path) -> None:
        """Replaces the database and files with a backup's. Everything is checked and restored
        beside the live copy first; the live copy is replaced only when that has worked, so a
        failed restore leaves it as it was (review of B0.10)."""
        dump, archive_file = backup / "arcazar.dump", backup / "files.zip"
        for needed in (dump, archive_file):
            if not needed.exists():
                raise LocalError(f"{backup} is not a complete backup: {needed.name} is missing")
        try:
            with zipfile.ZipFile(archive_file) as archive:
                bad = archive.testzip()
        except zipfile.BadZipFile as e:
            raise LocalError(f"{archive_file} cannot be read: {e}") from e
        if bad is not None:
            raise LocalError(f"{archive_file} is damaged at {bad}")
        self.start()
        admin = self.dsn("postgres", "postgres")
        staging = f"{DATABASE}_restoring"
        _sql(admin, f"DROP DATABASE IF EXISTS {staging} WITH (FORCE)")
        _sql(
            admin,
            f"CREATE DATABASE {staging} OWNER arcazar_owner TEMPLATE template0"
            " ENCODING 'UTF8' LOCALE 'C'",
        )
        staged_dsn = self._bare_dsn().rsplit("/", 1)[0] + f"/{staging}"
        done = subprocess.run(
            [_program("pg_restore"), "--exit-on-error", "-d", staged_dsn, str(dump)],
            env=self._password_env(),
            capture_output=True,
            text=True,
            errors="replace",
            check=False,
        )
        if done.returncode != 0:
            _sql(admin, f"DROP DATABASE IF EXISTS {staging} WITH (FORCE)")
            raise LocalError(f"pg_restore failed; nothing was changed:\n{done.stderr}")
        new_files = self.home / "files.restoring"
        shutil.rmtree(_long(new_files), ignore_errors=True)
        new_files.mkdir(parents=True)
        with zipfile.ZipFile(archive_file) as archive:
            archive.extractall(_long(new_files))
        # The swap: the database, then the files.
        _sql(admin, f"DROP DATABASE IF EXISTS {DATABASE} WITH (FORCE)")
        _sql(admin, f"ALTER DATABASE {staging} RENAME TO {DATABASE}")
        old_files = self.home / "files.replaced"
        shutil.rmtree(_long(old_files), ignore_errors=True)
        try:
            if self.files.exists():
                self.files.rename(old_files)
            new_files.rename(self.files)
        except OSError as e:
            raise LocalError(
                f"the database is restored, but its files could not be put in place ({e}); "
                f"they are in {new_files}. Close what holds {self.files} open and move them."
            ) from e
        shutil.rmtree(_long(old_files), ignore_errors=True)

    # The check against the cloud settings.

    def check(self) -> list[str]:
        """Every way the database differs from the cloud settings; empty when none."""
        self.start()
        problems = []
        q = self.dsn()
        major = int(_sql(q, "SHOW server_version_num")[0]["server_version_num"]) // 10000
        if major != MAJOR:
            problems.append(f"PostgreSQL {major}, not {MAJOR}")
        db = _sql(
            q,
            "SELECT pg_encoding_to_char(encoding) AS e, datcollate, datctype FROM pg_database"
            " WHERE datname = $1",
            DATABASE,
        )[0]
        if db["e"] != "UTF8":
            problems.append(f"encoding {db['e']}, not UTF8")
        if (db["datcollate"], db["datctype"]) != ("C", "C"):
            problems.append(f"locale {db['datcollate']}/{db['datctype']}, not C")
        for r in _sql(
            q,
            "SELECT rolname FROM pg_roles WHERE (rolsuper OR rolbypassrls)"
            " AND rolname <> 'postgres' AND rolname NOT LIKE 'pg\\_%'",
        ):
            problems.append(f"role {r['rolname']} has SUPERUSER or BYPASSRLS")
        for r in _sql(
            q,
            "SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity FROM pg_class c"
            " JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'app'"
            " AND c.relkind = 'r' AND NOT (c.relrowsecurity AND c.relforcerowsecurity)"
            " ORDER BY c.relname",
        ):
            # B0.13 R10 (D-105): switched on is not enough; it must bind the tables' owner too.
            if not r["relrowsecurity"]:
                problems.append(f"table app.{r['relname']} has row-level security switched off")
            else:
                problems.append(f"table app.{r['relname']} has row-level security not forced")
        applied = {r["name"] for r in _sql(q, "SELECT name FROM migrations.applied")}
        for name in sorted({p.name for p in MIGRATIONS.glob("*.sql")} - applied):
            problems.append(f"migration {name} is not applied: run `just db-migrate`")
        return problems


def _digest(rows: dict[str, Any]) -> str:
    """A fingerprint of an option's rows, to compare a whole table at once."""
    text = json.dumps(rows, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(text.encode()).hexdigest()


def seal_key(store: Any = None) -> str:
    """What seals the keys of persons on this computer (B0.29 R4). It stands in the secret store
    of the operating system, never beside the database or in a backup; made on first use. Empty
    where there is no such store: the server then keeps no key, and says so."""
    if store is None:
        import keyring as store
    from keyring.errors import KeyringError

    place = ("Arcazar BIM Studio", "sealing key")
    try:
        if store.get_password(*place) is None:
            store.set_password(*place, base64.b64encode(os.urandom(32)).decode())
        found: str | None = store.get_password(*place)
    except KeyringError:
        return ""
    return found or ""


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "command",
        choices=[
            "init",
            "start",
            "stop",
            "status",
            "migrate",
            "backup",
            "restore",
            "check",
            "rebuild-elements",
        ],
    )
    parser.add_argument("backup", nargs="?", type=Path, help="the backup folder, for restore")
    args = parser.parse_args(argv)
    db = Local()
    try:
        if args.command == "init":
            db.init()
            print(f"local database set up at {db.home}, port {db.status()['port']}")
        elif args.command == "start":
            db.start()
            print("local database running")
        elif args.command == "stop":
            db.stop()
            print("local database stopped")
        elif args.command == "status":
            print(json.dumps(db.status(), indent=1))
        elif args.command == "migrate":
            applied = db.migrate()
            print("applied: " + (", ".join(applied) if applied else "nothing new"))
        elif args.command == "backup":
            print(f"backup written to {db.backup()}")
        elif args.command == "restore":
            if args.backup is None:
                parser.error("give the backup folder")
            db.restore(args.backup)
            print(f"restored from {args.backup}")
        elif args.command == "rebuild-elements":
            n = len(db._options())
            answer = input(
                f"Rebuild the elements table of {n} options from their history? yes/no: "
            )
            if answer.strip().lower() != "yes":
                print("nothing rebuilt")
                return 1
            print(f"rebuilt {db.rebuild_elements(approved=True)} options")
        else:
            problems = db.check()
            for p in problems:
                print("differs from the cloud: " + p)
            drift = [] if problems else db.register_drift()
            for d in drift:
                print(d)
            if problems or drift:
                return 1
            print("the local database matches the cloud settings")
            print("every elements table matches a rebuild by the core")
    except LocalError as e:
        print(str(e), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
