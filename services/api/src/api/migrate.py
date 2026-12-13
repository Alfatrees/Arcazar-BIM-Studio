"""The migration runner: numbered, forward-only SQL files in `infra/migrations/`, run as the
schema owner (`arcazar_owner`), each in its own transaction (R11, D-033).

    python -m api.migrate          reads ARCAZAR_OWNER_DATABASE_URL, and the folder of the
                                   files from ARCAZAR_MIGRATIONS (default: the repository's)

Each applied file is recorded with its SHA-256. A file that was applied and has changed since is
refused, so the schema in a database is always the schema the files describe.

The whole run holds a PostgreSQL advisory lock, so two runners started together apply each file
once: the second waits, then finds the files applied (B0.13 R4). From the forcing migration
`0005` on, each file must leave every table of schema `app` with row-level security switched on
and forced, or it rolls back (B0.13 R2; files before `0005` are not checked, D-122 item 1).
"""

import asyncio
import contextlib
import hashlib
import os
import sys
from pathlib import Path
from typing import Any

from api.db import connect

FOLDER = Path(__file__).resolve().parents[4] / "infra" / "migrations"

# The runner's one advisory lock, a fixed key ("Arcz" in ASCII). Held for the whole run.
LOCK_KEY = 0x4172637A
# The number of the forcing migration: the check runs after it and after every later file, and
# after any file without a number.
FORCED_FROM = 5
UNFORCED = (
    "SELECT c.relname FROM pg_class c WHERE c.relnamespace = 'app'::regnamespace"
    " AND c.relkind IN ('r', 'p') AND NOT (c.relrowsecurity AND c.relforcerowsecurity)"
    " ORDER BY c.relname"
)


class MigrationError(Exception):
    """A migration failed or does not match what was applied. The message names the file;
    `code` is the module's code (D-092 item 5)."""

    code = "infra.migrations.failed"


class NotForced(MigrationError):
    """A migration from `0005` on left a table of schema `app` without forced row-level
    security; it was rolled back (B0.13 R2)."""

    code = "infra.migrations.not_forced"


async def migrate(dsn: str, folder: Path = FOLDER) -> list[str]:
    """Applies the files not yet applied, in name order. Returns the names applied."""
    files = sorted(folder.glob("*.sql"))
    async with connect(dsn) as conn:
        await conn.execute("SELECT pg_advisory_lock($1)", LOCK_KEY)
        try:
            return await _apply(conn, files)
        finally:
            # Closing the connection releases the lock too; a failed unlock must not hide the
            # run's own result or error.
            with contextlib.suppress(Exception):
                await conn.execute("SELECT pg_advisory_unlock($1)", LOCK_KEY)


async def _apply(conn: Any, files: list[Path]) -> list[str]:
    """Applies the files under the runner's lock. What was applied is read only after the lock
    is taken, so a runner that waited finds the other runner's work and applies nothing twice."""
    applied: list[str] = []
    await conn.execute(
        "CREATE SCHEMA IF NOT EXISTS migrations;"
        " CREATE TABLE IF NOT EXISTS migrations.applied ("
        " name text PRIMARY KEY, checksum text NOT NULL,"
        " applied_at timestamptz NOT NULL DEFAULT now())"
    )
    done = {
        r["name"]: r["checksum"]
        for r in await conn.fetch("SELECT name, checksum FROM migrations.applied")
    }
    for path in files:
        text = path.read_text(encoding="utf-8")
        checksum = hashlib.sha256(text.encode("utf-8")).hexdigest()
        if path.name in done:
            if done[path.name] != checksum:
                raise MigrationError(f"{path.name} was applied and has changed since")
            continue
        number = path.name.split("_", 1)[0]
        try:
            async with conn.transaction():
                await conn.execute(text)
                if not number.isdigit() or int(number) >= FORCED_FROM:
                    await _check_forced(conn, number)
                await conn.execute(
                    "INSERT INTO migrations.applied (name, checksum) VALUES ($1, $2)",
                    path.name,
                    checksum,
                )
        except MigrationError:
            raise
        except Exception as error:
            raise MigrationError(
                f"Migration {number} did not apply: {path.name} failed with {type(error).__name__}."
            ) from error
        applied.append(path.name)
    return applied


async def _check_forced(conn: Any, number: str) -> None:
    """Raises `NotForced`, inside the file's transaction so the file rolls back, when a table
    of schema `app` has row-level security switched off or not forced."""
    tables = [f"app.{r['relname']}" for r in await conn.fetch(UNFORCED)]
    if tables:
        what = "table" if len(tables) == 1 else "tables"
        raise NotForced(
            f"Migration {number} leaves {what} {', '.join(tables)}"
            " without forced row-level security"
        )


def migrate_sync(dsn: str, folder: Path = FOLDER) -> list[str]:
    """`migrate` for callers outside an event loop."""
    return asyncio.run(migrate(dsn, folder))


def main() -> int:
    dsn = os.environ.get("ARCAZAR_OWNER_DATABASE_URL", "")
    if not dsn:
        print("the setting ARCAZAR_OWNER_DATABASE_URL is missing", file=sys.stderr)
        return 2
    folder = Path(os.environ.get("ARCAZAR_MIGRATIONS") or FOLDER)
    try:
        names = migrate_sync(dsn, folder)
    except MigrationError as error:
        print(f"migration refused: {error}", file=sys.stderr)
        return 1
    print(f"migrations applied: {len(names)}" + "".join(f"\n  {n}" for n in names))
    return 0


if __name__ == "__main__":
    sys.exit(main())
