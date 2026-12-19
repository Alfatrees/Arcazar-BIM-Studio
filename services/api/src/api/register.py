"""The elements register (B0.11 module C2, `server.register`; D-069, D-079, D-091 to D-093).

The core builds every row; this module stores them, and nothing else writes the register: the
database lets only this module's three functions do it (D-092). A write runs inside the
command's own transaction, behind a savepoint, so a register fault rolls back the rows alone
and marks the option out of date; the command is kept and editing goes on. Only a person who
approves it may rebuild the table.
"""

import json
import logging
from dataclasses import dataclass
from typing import Any

from api import library
from api.config import Settings
from api.core import Model
from api.db import Conn
from api.errors import ApiError
from api.history.store import saved_and_after

log = logging.getLogger("api.register")

STALE = "server.register.stale"
STALE_MESSAGE = "The elements table is out of date. Editing goes on. Rebuild it when you are ready."
OFF = "server.register.unavailable"
OFF_MESSAGE = "The elements table is off. Editing goes on."
FAILED = "server.register.failed"
FAILED_MESSAGE = "The elements table cannot be read now. Editing goes on."
NEVER_BUILT = "The elements table of this option was never built."

# The columns of register version 1, as the core names them (D-091 item 2).
JSON_COLUMNS = ("missing", "proposed", "problem", "properties", "quantities")
COLUMNS = (
    "element",
    "register_version",
    "kind",
    "parent",
    "name",
    "layer",
    "target_lod",
    "reached_lod",
    *JSON_COLUMNS,
    "changed_at",
    "catalogue_version",
)


@dataclass(frozen=True)
class Requester:
    """Who asks for a rebuild: `person`, `agent` (B0.7) or `audit` (B0.9), and whether a
    person approved it."""

    kind: str
    approved: bool = False


def approve_rebuild(who: Requester) -> None:
    """Only a person who approved it may rebuild (D-079, D-093 item 3)."""
    if who.kind != "person" or not who.approved:
        raise ApiError(
            409,
            "server.register.needs_approval",
            "A person must approve the rebuild of the elements table.",
        )


def is_off(settings: Settings, account: str) -> bool:
    """The switch: off for everyone, or for this account (D-093 item 5)."""
    return settings.register_off or account.replace("-", "") in settings.register_off_accounts


def unavailable() -> ApiError:
    return ApiError(503, OFF, OFF_MESSAGE)


def failed(what: str, option: str, error: BaseException) -> ApiError:
    """A fault of the register's own tables, answered as the register's problem (R22). Logged
    by identifier and the error's type only: a database message can quote a row's content."""
    log.error("register %s failed: option %s (%s)", what, option, type(error).__name__)
    return ApiError(503, FAILED, FAILED_MESSAGE)


async def mark_stale(c: Conn, option: str, reason: str) -> None:
    """Marks the option's register out of date. A fault here is logged, never raised."""
    try:
        async with c.savepoint():
            await c.execute("SELECT app.register_mark_stale($1::uuid, $2)", option, reason)
    except Exception as error:
        # Identifiers and the error's type only: a database message can quote content.
        log.error("register mark failed: option %s (%s)", option, type(error).__name__)


async def write(
    c: Conn,
    settings: Settings,
    account: str,
    option: str,
    answer: Any,
    model: Model,
) -> None:
    """Stores the rows of one change (`answer` holds the core's `rows` and `removed`), inside
    the caller's transaction. Never raises: a fault marks the option out of date."""
    if is_off(settings, account):
        await mark_stale(c, option, "switched off")
        return
    try:
        # Inside the boundary too: a fault of the core's answer never stops the edit (R21).
        # With every change: a component of a new kind brings its kind's definitions from the
        # pinned catalogue, and a project's own definition comes with a project change
        # (B0.14 R41).
        definitions = json.dumps(await model.definitions())
        async with c.savepoint():
            await c.execute(
                "SELECT app.register_write($1::uuid, $2::jsonb, $3::text[], $4::jsonb)",
                option,
                json.dumps(answer["rows"]),
                list(answer["removed"]),
                definitions,
            )
    except Exception as error:
        log.error("register write failed: option %s (%s)", option, type(error).__name__)
        await mark_stale(c, option, "a register write failed")


async def write_all(c: Conn, settings: Settings, account: str, option: str, model: Model) -> None:
    """Stores every row of an option: a new project or a new option. (A format upgrade
    changes no row; `tests/register.rs` of the core shows it.)"""
    answer = {"rows": await model.elements(), "removed": [], "changed": ["project"]}
    await write(c, settings, account, option, answer, model)


async def fresh(c: Conn, storage: Any, project: str, option: str, last: int) -> Model:
    """The option opened afresh from its saved state and the entries after it, never from the
    cache, so a rebuild and the drift check also prove the saved state (V3)."""
    _, state, entries = await saved_and_after(c, storage, option, last)
    return await library.open_pinned(c, storage, project, option, state, entries)


async def rebuild(
    c: Conn, storage: Any, who: Requester, project: str, option: str, last: int
) -> int:
    """Replaces every row of the option and clears the mark. Returns the number of rows."""
    approve_rebuild(who)
    model = await fresh(c, storage, project, option, last)
    n = await c.fetchval(
        "SELECT app.register_replace($1::uuid, $2::jsonb, $3::jsonb)",
        option,
        json.dumps(await model.elements()),
        json.dumps(await model.definitions()),
    )
    return int(n)


def _stored(r: Any, project: str, option: str) -> dict[str, Any]:
    """A stored row in the core's shape."""
    row = {k: r[k] for k in COLUMNS}
    for k in JSON_COLUMNS:
        row[k] = None if r[k] is None else json.loads(r[k])
    return {"project": project, "option": option, **row}


async def stored_rows(c: Conn, project: str, option: str) -> list[dict[str, Any]]:
    """The option's stored rows, in element order."""
    found = await c.fetch(
        f"SELECT {', '.join(COLUMNS)} FROM app.elements WHERE option_id = $1::uuid"
        " ORDER BY element",
        option,
    )
    return [_stored(r, project, option) for r in found]


async def definitions_differ(c: Conn, option: str, model: Model) -> bool:
    """Whether the option's stored definitions (the catalogue's of the kinds used and the
    project's own) differ from the model's (review of the close: R7 covers them as much as the
    rows)."""
    found = await c.fetch(
        "SELECT property_id, definition FROM app.property_definitions WHERE option_id = $1::uuid",
        option,
    )
    have = {r["property_id"]: json.loads(r["definition"]) for r in found}
    return have != await model.definitions()


async def drift(
    c: Conn, storage: Any, project: str, option: str, last: int
) -> list[dict[str, str]]:
    """Every element whose stored row is missing, extra or not what the core computes, and
    `definitions` when the stored definitions are not the model's."""
    model = await fresh(c, storage, project, option, last)
    want = {r["element"]: r for r in await model.elements()}
    have = {r["element"]: r for r in await stored_rows(c, project, option)}
    faults = []
    for element in sorted(want.keys() | have.keys()):
        if element not in have:
            faults.append({"element": element, "fault": "missing"})
        elif element not in want:
            faults.append({"element": element, "fault": "extra"})
        elif have[element] != want[element]:
            faults.append({"element": element, "fault": "different"})
    if await definitions_differ(c, option, model):
        faults.append({"element": "definitions", "fault": "different"})
    return faults


async def state(c: Conn, settings: Settings, account: str, option: str) -> dict[str, str]:
    """`ok`, `stale` (with the reason) or `off`."""
    if is_off(settings, account):
        return {"state": "off", "reason": OFF_MESSAGE}
    mark = await c.fetchrow(
        "SELECT stale, reason FROM app.register_state WHERE option_id = $1::uuid", option
    )
    if mark is not None and mark["stale"]:
        return {"state": "stale", "reason": mark["reason"]}
    if mark is None and not await c.fetchval(
        "SELECT count(*) FROM app.elements WHERE option_id = $1::uuid", option
    ):
        return {"state": "stale", "reason": NEVER_BUILT}
    return {"state": "ok", "reason": ""}
