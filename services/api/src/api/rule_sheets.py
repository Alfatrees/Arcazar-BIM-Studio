"""Rule sheets in the account's library, kept in versions (B0.6 module F, `server.library`;
R9, R16, R26).

A sheet is checked by the core (`rules.load`) before it is stored, and stored as the core read
it. One row per sheet identifier (the sheet's own `header.id`) in each account, and its versions
numbered 1, 2, 3 in the order stored; a version is never changed. The same sheet sent again adds
nothing; another content under a stored `header.version` is refused, so a project that attached
a version always names one content (R9).

The library is the account's: read from any of its projects, written with no project set
(migration 0010). A project attaches a copy of a version through a command in its history, so
a sheet attached keeps working while the library is switched off or failing (R26).
"""

import json
import logging
from typing import Any

from api.config import Settings
from api.core import CoreError, load_sheet
from api.db import Conn, DatabaseError
from api.errors import ApiError, Invalid

log = logging.getLogger("api.rule_sheets")

MODULE = "server.library"
NOT_FOUND = "server.library.sheet_not_found"
NOT_FOUND_MESSAGE = "This rule sheet is not in your library"
INVALID = "server.library.sheet_invalid"
UNAVAILABLE = "server.library.unavailable"
# The longest sheet identifier and sheet version the library stores (migration 0010).
KEY_MAX = 200
VERSION_MAX = 100
UNAVAILABLE_MESSAGE = (
    "The rule sheet library is unavailable; a sheet already attached keeps working."
)


def _problem(status: int, code: str, message: str) -> ApiError:
    """A structured problem naming this module (R26)."""
    error = Invalid(code, message, MODULE)
    error.status = status
    return error


def not_found() -> ApiError:
    return _problem(404, NOT_FOUND, NOT_FOUND_MESSAGE)


def unavailable() -> ApiError:
    return _problem(503, UNAVAILABLE, UNAVAILABLE_MESSAGE)


def invalid(fault: str) -> ApiError:
    return _problem(422, INVALID, f"This rule sheet has a fault: {fault}")


def _json(value: Any) -> Any:
    """A `jsonb` column as read: text unless the connection decodes it."""
    return json.loads(value) if isinstance(value, str) else value


async def _guarded(settings: Settings, c: Conn, work: Any) -> Any:
    """Runs `work(c)` inside a savepoint. Switched off, or a database fault in it, answers
    `server.library.unavailable`; the request's own refusals pass through unchanged."""
    if settings.library_off:
        raise unavailable()
    try:
        async with c.savepoint():
            return await work(c)
    except DatabaseError as error:
        # Identifiers and the error's type only: a database message can quote content.
        log.error("rule sheet library failed (%s)", type(error).__name__)
        raise unavailable() from None


async def listing(c: Conn, settings: Settings) -> list[dict[str, Any]]:
    """The account's sheets, oldest first, each with its versions and what it is for."""

    async def work(c: Conn) -> list[dict[str, Any]]:
        rows = await c.fetch(
            "SELECT s.sheet_id AS id, s.sheet_key, v.version, v.sheet_version,"
            " v.content->'header'->>'authority' AS authority,"
            " v.content->'header'->>'use_type' AS use_type,"
            " coalesce((v.content->'header'->>'test_only')::boolean, false) AS test_only"
            " FROM app.rule_sheet s JOIN app.rule_sheet_version v"
            " ON v.account_id = s.account_id AND v.sheet_id = s.sheet_id"
            " ORDER BY s.created_at, s.sheet_id, v.version"
        )
        sheets: dict[str, dict[str, Any]] = {}
        for r in rows:
            sheet = sheets.setdefault(
                r["id"], {"id": r["id"], "sheet": r["sheet_key"], "versions": []}
            )
            sheet["versions"].append({"version": r["version"], "sheet_version": r["sheet_version"]})
            # What it is for, as its newest version says.
            sheet.update(authority=r["authority"], use_type=r["use_type"], test_only=r["test_only"])
        return list(sheets.values())

    found: list[dict[str, Any]] = await _guarded(settings, c, work)
    return found


async def store(c: Conn, settings: Settings, account: str, user: str, sheet: Any) -> dict[str, Any]:
    """Checks `sheet` in the core and stores it as the next version of its library entry;
    returns `{id, version, sheet_version}`. The same content again returns the version that
    holds it. Refused, nothing stored: `server.library.sheet_invalid` with the core's fault, or
    another content under a stored `header.version`."""
    if settings.library_off:
        raise unavailable()
    try:
        read = await load_sheet(json.dumps(sheet))
    except CoreError as error:
        raise invalid(error.message) from None
    key, sheet_version = read["header"]["id"], read["header"]["version"]
    # What the library's tables hold (migration 0010); the core sets no such limit (review of
    # module F, finding 1), so a longer one is the sheet's fault, not the library's.
    for what, value, limit in (
        ("identifier", key, KEY_MAX),
        ("version", sheet_version, VERSION_MAX),
    ):
        if len(value) > limit:
            raise invalid(f"its {what} is longer than {limit} characters")

    async def work(c: Conn) -> dict[str, Any]:
        # One store at a time per sheet of an account, so versions follow without a gap.
        await c.execute(
            "SELECT pg_advisory_xact_lock(hashtext('rule_sheet:' || $1 || ':' || $2))",
            account,
            key,
        )
        sheet_id = await c.fetchval("SELECT sheet_id FROM app.rule_sheet WHERE sheet_key = $1", key)
        if sheet_id is None:
            sheet_id = await c.fetchval(
                "INSERT INTO app.rule_sheet (account_id, sheet_key, created_by)"
                " VALUES ($1::uuid, $2, $3::uuid) RETURNING sheet_id",
                account,
                key,
                user,
            )
        held = await c.fetchrow(
            "SELECT version, content FROM app.rule_sheet_version"
            " WHERE sheet_id = $1::uuid AND sheet_version = $2",
            sheet_id,
            sheet_version,
        )
        if held is not None:
            if _json(held["content"]) != read:
                raise invalid(
                    f"version {sheet_version} of {key} is already in your library with other"
                    " values; give the changed sheet a new version"
                )
            return {"id": sheet_id, "version": held["version"], "sheet_version": sheet_version}
        version = await c.fetchval(
            "SELECT coalesce(max(version), 0) + 1 FROM app.rule_sheet_version"
            " WHERE sheet_id = $1::uuid",
            sheet_id,
        )
        await c.execute(
            "INSERT INTO app.rule_sheet_version (account_id, sheet_id, version, sheet_version,"
            " content, created_by) VALUES ($1::uuid, $2::uuid, $3, $4, $5::jsonb, $6::uuid)",
            account,
            sheet_id,
            version,
            sheet_version,
            json.dumps(read),
            user,
        )
        return {"id": sheet_id, "version": int(version), "sheet_version": sheet_version}

    found: dict[str, Any] = await _guarded(settings, c, work)
    return found


async def version_of(c: Conn, settings: Settings, sheet_id: str, version: int) -> dict[str, Any]:
    """One version of a library sheet, `{id, version, sheet_version, sheet}`; refused
    `server.library.sheet_not_found` when the account has no such sheet or version."""

    async def work(c: Conn) -> dict[str, Any]:
        row = await c.fetchrow(
            "SELECT sheet_version, content FROM app.rule_sheet_version"
            " WHERE sheet_id = $1::uuid AND version = $2",
            sheet_id,
            version,
        )
        if row is None:
            raise not_found()
        return {
            "id": sheet_id,
            "version": version,
            "sheet_version": row["sheet_version"],
            "sheet": _json(row["content"]),
        }

    found: dict[str, Any] = await _guarded(settings, c, work)
    return found


async def attach_command(
    c: Conn, settings: Settings, sheet_id: str, version: int, update: bool, authority: str | None
) -> dict[str, Any]:
    """The command that attaches a copy of a library version to a project (`rules.attach`),
    or moves the attached sheet to it (`rules.update`); the core decides whether it applies."""
    sheet = (await version_of(c, settings, sheet_id, version))["sheet"]
    if update:
        return {"name": "rules.update", "version": 1, "args": {"sheet": sheet}}
    return {"name": "rules.attach", "version": 1, "args": {"sheet": sheet, "authority": authority}}
