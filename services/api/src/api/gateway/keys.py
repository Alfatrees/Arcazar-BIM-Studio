"""The keys of a person for the providers of AI models (B0.29 R4, R5): sealed before they are
stored, of one account, never read back. Only the last four signs are shown."""

import json
import uuid
from datetime import UTC, datetime
from typing import Any, Literal

from api.auth.seal import Unreadable, opened, sealed
from api.config import Settings
from api.db import Conn, Database
from api.gateway import GatewayError, ProviderDown, claude_api

ANTHROPIC = "anthropic"
Provider = Literal["anthropic"]  # whose keys can be kept


def no_seal() -> GatewayError:
    return GatewayError(
        "server.gateway.no_seal",
        "This server has no safe place for a key, so none can be kept here. Start the"
        " application with its start command.",
    )


def no_key() -> GatewayError:
    return GatewayError("server.gateway.no_key", "There is no key of yours for this provider.")


def unreadable() -> GatewayError:
    return GatewayError(
        "server.gateway.key_unreadable",
        "The stored key cannot be opened on this computer. Enter it again.",
    )


def _place(account: str, provider: str, identity: str) -> tuple[str, str, str]:
    """Where a key belongs. An identity can be written with hyphens or without; one form counts."""
    return uuid.UUID(account).hex, provider, uuid.UUID(identity).hex


async def event(c: Conn, account: str, name: str, detail: dict[str, Any]) -> None:
    """Who changed what of the AI settings, never the key or the value of a text."""
    await c.execute(
        "INSERT INTO app.audit_log (account_id, project_id, event, detail)"
        " VALUES ($1::uuid, NULL, $2, $3::jsonb)",
        account,
        name,
        json.dumps(detail),
    )


async def shown(c: Conn) -> list[dict[str, Any]]:
    """The account's keys as the screen may have them."""
    rows = await c.fetch(
        "SELECT k.provider, k.last_four, u.display_name AS added_by, k.added_at, k.test,"
        " k.tested_at, k.last_used_at FROM app.ai_keys k"
        " LEFT JOIN app.users u ON u.user_id = k.added_by ORDER BY k.provider"
    )
    return [
        {k: v.isoformat() if isinstance(v, datetime) else v for k, v in r.items()} for r in rows
    ]


async def _tested(settings: Settings, key: str) -> str | None:
    """`ok` or `refused`, by a call that costs nothing; nothing when the provider is down."""
    try:
        await claude_api.models(settings, key)
    except ProviderDown:
        return None
    except GatewayError as error:
        if error.code == "server.gateway.key_refused":
            return "refused"
        raise
    return "ok"


async def put(
    db: Database, settings: Settings, account: str, user: str, provider: str, key: str
) -> None:
    """Keeps a key in place of the one before it. One that the provider refuses is not kept."""
    if not settings.seal_key:
        raise no_seal()
    test = await _tested(settings, key)
    if test == "refused":
        raise claude_api.key_refused()
    identity = uuid.uuid4().hex
    async with db.tx(account, None) as c:
        await c.execute(
            "INSERT INTO app.ai_keys (account_id, provider, key_id, sealed, last_four, added_by,"
            " test, tested_at) VALUES ($1::uuid, $2, $3::uuid, $4, $5, $6::uuid, $7, $8)"
            " ON CONFLICT (account_id, provider) DO UPDATE SET key_id = excluded.key_id,"
            " sealed = excluded.sealed, last_four = excluded.last_four,"
            " added_by = excluded.added_by, added_at = now(), test = excluded.test,"
            " tested_at = excluded.tested_at, last_used_at = NULL",
            account,
            provider,
            identity,
            sealed(settings.seal_key, key, *_place(account, provider, identity)),
            key[-4:],
            user,
            test,
            None if test is None else datetime.now(UTC),
        )
        await event(c, account, "ai_key_added", {"user": user, "provider": provider})


async def read(c: Conn, settings: Settings, account: str, provider: str) -> str:
    """The key itself, for a call to its provider and for nothing else."""
    row = await c.fetchrow("SELECT key_id, sealed FROM app.ai_keys WHERE provider = $1", provider)
    if row is None:
        raise no_key()
    if not settings.seal_key:
        raise no_seal()
    try:
        return opened(settings.seal_key, row["sealed"], *_place(account, provider, row["key_id"]))
    except Unreadable:
        raise unreadable() from None


async def test(db: Database, settings: Settings, account: str, provider: str) -> None:
    async with db.tx(account, None) as c:
        key = await read(c, settings, account, provider)
        identity = await c.fetchval("SELECT key_id FROM app.ai_keys WHERE provider = $1", provider)
    found = await _tested(settings, key)
    if found is None:
        raise claude_api.down()
    async with db.tx(account, None) as c:
        # Of this key only: it may have been replaced meanwhile.
        await c.execute(
            "UPDATE app.ai_keys SET test = $3, tested_at = now()"
            " WHERE provider = $1 AND key_id = $2::uuid",
            provider,
            identity,
            found,
        )


async def remove(db: Database, account: str, user: str, provider: str) -> None:
    """Forgets a key. A new one has its caps confirmed anew."""
    async with db.tx(account, None) as c:
        gone = await c.fetchval(
            "DELETE FROM app.ai_keys WHERE provider = $1 RETURNING provider", provider
        )
        if gone is None:
            raise no_key()
        await c.execute("UPDATE app.ai_settings SET confirmed_at = NULL, confirmed_by = NULL")
        await event(c, account, "ai_key_removed", {"user": user, "provider": provider})
