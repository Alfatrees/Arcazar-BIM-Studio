"""The catalogue's office and project layers (B0.11 module C4, `server.library`; D-074, D-095).

Each account has one office layer and each project one layer, kept in versions; a save adds a
version and nothing is overwritten. The core checks a layer before it is stored, so only good
layers are kept and the last good one is always the newest. With the library switched off or
unreadable, projects use the Arcazar standard and say so; editing goes on.
"""

import logging
from typing import Any

from api.config import Settings
from api.core import check_layers
from api.db import Conn
from api.errors import ApiError

log = logging.getLogger("api.library")

BAD = "server.library.bad_layer"
UNAVAILABLE = "server.library.unavailable"
UNAVAILABLE_MESSAGE = "Office and project settings are unavailable; the Arcazar standard is in use."

Layer = tuple[str, str]  # (file, text)


def unavailable() -> ApiError:
    return ApiError(503, UNAVAILABLE, UNAVAILABLE_MESSAGE)


def problem() -> dict[str, str]:
    return {"code": UNAVAILABLE, "message": UNAVAILABLE_MESSAGE}


async def latest(c: Conn, project: str | None) -> dict[str, Any] | None:
    """The newest version of the office layer (`project` None) or of the project's layer."""
    row = await c.fetchrow(
        "SELECT version, content->>'file' AS file, content->>'text' AS text"
        " FROM app.catalogue_layers WHERE layer = $1"
        " AND project_id IS NOT DISTINCT FROM $2::uuid ORDER BY version DESC LIMIT 1",
        "office" if project is None else "project",
        project,
    )
    return (
        None
        if row is None
        else {"version": row["version"], "file": row["file"], "text": row["text"]}
    )


def _pair(layer: dict[str, Any] | None) -> Layer | None:
    return None if layer is None else (layer["file"], layer["text"])


async def save(c: Conn, account: str, user: str, project: str | None, file: str, text: str) -> int:
    """Checks the layer in the core and stores it as a new version; returns the version. A
    project layer is checked over the office layer in use. Refused: `server.library.bad_layer`
    with the core's `<file>, line <n>: <fault>`; nothing is stored."""
    if project is None:
        found = await check_layers(office=(file, text))
    else:
        office = _pair(await latest(c, None))
        if office is not None and (await check_layers(office=office))["refused"]:
            office = None  # an office layer this core no longer reads is not in use
        found = await check_layers(office=office, project=(file, text))
    if found["refused"]:
        fault = found["refused"][0]["message"].rstrip(".")
        raise ApiError(422, BAD, f"Not saved: {fault}. The last good version stays.")
    # One save at a time per layer, so versions follow each other without a gap.
    await c.execute(
        "SELECT pg_advisory_xact_lock(hashtext('catalogue_layers:' || $1 || ':' || $2))",
        account,
        project or "office",
    )
    version = await c.fetchval(
        "SELECT coalesce(max(version), 0) + 1 FROM app.catalogue_layers WHERE layer = $1"
        " AND project_id IS NOT DISTINCT FROM $2::uuid",
        "office" if project is None else "project",
        project,
    )
    await c.execute(
        "INSERT INTO app.catalogue_layers (account_id, project_id, layer, version, content,"
        " created_by) VALUES ($1::uuid, $2::uuid, $3, $4, jsonb_build_object('file', $5::text,"
        " 'text', $6::text), $7::uuid)",
        account,
        project,
        "office" if project is None else "project",
        version,
        file,
        text,
        user,
    )
    return int(version)


async def layers(c: Conn, settings: Settings, project: str | None) -> dict[str, Any]:
    """The last good layers of the account and, given one, of the project, with the catalogue
    version the project records and the standard's, and the layers' notes (D-100). Switched off or unreadable: the standard
    alone, with the problem `server.library.unavailable`."""
    standard = await check_layers()
    alone = {
        "office": None,
        "project": None,
        "catalogue_version": standard["standard_version"],
        "standard_version": standard["standard_version"],
        "notes": [],
        "problem": problem(),
    }
    if settings.library_off:
        return alone
    try:
        async with c.savepoint():
            office = await latest(c, None)
            mine = None if project is None else await latest(c, project)
    except Exception as error:
        # Identifiers and the error's type only: a database message can quote content.
        log.error("library read failed: project %s (%s)", project, type(error).__name__)
        return alone
    found = await check_layers(office=_pair(office), project=_pair(mine))
    return {
        "office": office,
        "project": mine,
        "catalogue_version": found["catalogue_version"],
        "standard_version": found["standard_version"],
        # References, not faults, such as a size under its reference minimum (D-100).
        "notes": found["notes"],
    }
