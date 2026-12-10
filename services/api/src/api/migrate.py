"""The migration runner: numbered, forward-only SQL files in `infra/migrations/`, run as the
schema owner (`arcazar_owner`), each in its own transaction (R11, D-033).

    python -m api.migrate          reads ARCAZAR_OWNER_DATABASE_URL, and the folder of the
                                   files from ARCAZAR_MIGRATIONS (default: the repository's)

Each applied file is recorded with its SHA-256. A file that was applied and has changed since is
refused, so the schema in a database is always the schema the files describe.
"""

import asyncio
import hashlib
import os
import sys
from pathlib import Path

from api.db import connect

FOLDER = Path(__file__).resolve().parents[4] / "infra" / "migrations"


class MigrationError(Exception):
    """A migration failed or does not match what was applied. The message names the file;
    `code` is the module's code (D-092 item 5)."""

    code = "infra.migrations.failed"


async def migrate(dsn: str, folder: Path = FOLDER) -> list[str]:
    """Applies the files not yet applied, in name order. Returns the names applied."""
    files = sorted(folder.glob("*.sql"))
    applied: list[str] = []
    async with connect(dsn) as conn:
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
            try:
                async with conn.transaction():
                    await conn.execute(text)
                    await conn.execute(
                        "INSERT INTO migrations.applied (name, checksum) VALUES ($1, $2)",
                        path.name,
                        checksum,
                    )
            except Exception as error:
                number = path.name.split("_", 1)[0]
                raise MigrationError(
                    f"Migration {number} did not apply: {path.name} failed with"
                    f" {type(error).__name__}."
                ) from error
            applied.append(path.name)
    return applied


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
