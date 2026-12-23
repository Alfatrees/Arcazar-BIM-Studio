"""The database, behind our own interface: the only module that imports asyncpg (D-033).

Every piece of work runs in a transaction that first sets the account and the project
(specification section 5, "How separation is enforced", item 2). The settings end with the
transaction, so a pooled connection carries nothing over to the next request.
"""

import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import asyncpg

Row = dict[str, Any]

UniqueViolation = asyncpg.UniqueViolationError
DatabaseError = asyncpg.PostgresError
LockTimeout = asyncpg.LockNotAvailableError


def _plain(value: Any) -> Any:
    """UUIDs come back as 32 hex digits, the form the server and the core use."""
    return value.hex if isinstance(value, uuid.UUID) else value


def _row(record: Any) -> Row:
    return {key: _plain(value) for key, value in record.items()}


class Conn:
    """One connection inside one transaction."""

    def __init__(self, conn: Any) -> None:
        self._conn = conn

    async def fetch(self, sql: str, *args: Any) -> list[Row]:
        return [_row(r) for r in await self._conn.fetch(sql, *args)]

    async def fetchrow(self, sql: str, *args: Any) -> Row | None:
        record = await self._conn.fetchrow(sql, *args)
        return None if record is None else _row(record)

    async def fetchval(self, sql: str, *args: Any) -> Any:
        return _plain(await self._conn.fetchval(sql, *args))

    async def execute(self, sql: str, *args: Any) -> None:
        await self._conn.execute(sql, *args)

    def savepoint(self) -> Any:
        """A savepoint inside the transaction: `async with c.savepoint():` rolls back only
        what ran inside it when it raises (D-093 item 2)."""
        return self._conn.transaction()

    async def set_context(
        self,
        account: str | None,
        project: str | None,
        subject: str | None = None,
        token_hash: str | None = None,
    ) -> None:
        """Sets the account, project, sign-in subject and the hash of an agent's token for the
        rest of the transaction."""
        await self._conn.execute(
            "SELECT set_config('app.account', $1, true), set_config('app.project', $2, true),"
            " set_config('app.subject', $3, true), set_config('app.token_hash', $4, true)",
            account or "",
            project or "",
            subject or "",
            token_hash or "",
        )


class Database:
    """A pool of connections as the server's own role."""

    def __init__(self, dsn: str, size: int = 10) -> None:
        self._dsn = dsn
        self._size = size
        self._pool: Any = None

    async def open(self) -> None:
        self._pool = await asyncpg.create_pool(self._dsn, min_size=1, max_size=self._size)

    async def close(self) -> None:
        if self._pool is not None:
            await self._pool.close()
            self._pool = None

    @asynccontextmanager
    async def tx(
        self,
        account: str | None,
        project: str | None = None,
        subject: str | None = None,
        token_hash: str | None = None,
    ) -> AsyncIterator[Conn]:
        """A transaction with the account and project set. With neither, no row is visible."""
        async with self._pool.acquire() as raw, raw.transaction():
            conn = Conn(raw)
            await conn.set_context(account, project, subject, token_hash)
            yield conn


@asynccontextmanager
async def connect(dsn: str) -> AsyncIterator[Any]:
    """One plain connection, for the migration runner. Yields an object with `execute`,
    `fetch` and `transaction()`."""
    raw = await asyncpg.connect(dsn)
    try:
        yield raw
    finally:
        await raw.close()
