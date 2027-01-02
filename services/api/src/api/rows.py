"""The rows that every module asks for first: the project and the option a request names, and the
record of what was done. A module that needs only these does not need `server.projects` (B1.22
R37)."""

import json
from typing import Any

from api.db import Conn
from api.errors import NotFound

COLUMNS = "project_id, project_number, name, location_summary, current_option, state, created_at"


async def one(c: Conn, project: str) -> dict[str, Any]:
    row = await c.fetchrow(
        f"SELECT {COLUMNS} FROM app.projects WHERE project_id = $1::uuid", project
    )
    if row is None:
        raise NotFound()
    return row


async def option_row(c: Conn, project: str, option: str | None, lock: bool) -> dict[str, Any]:
    """The option asked for, or the project's current one. Not found when not in the project."""
    if option is None:
        option = await c.fetchval(
            "SELECT current_option FROM app.projects WHERE project_id = $1::uuid", project
        )
        if option is None:
            raise NotFound()
    row = await c.fetchrow(
        "SELECT option_id, name, parent_option, branched_at, last_sequence FROM app.options"
        " WHERE project_id = $1::uuid AND option_id = $2::uuid" + (" FOR UPDATE" if lock else ""),
        project,
        option,
    )
    if row is None:
        raise NotFound("option")
    return row


async def audit(
    c: Conn, account: str, project: str | None, event: str, detail: dict[str, Any] | None = None
) -> None:
    await c.execute(
        "INSERT INTO app.audit_log (account_id, project_id, event, detail)"
        " VALUES ($1::uuid, $2::uuid, $3, $4::jsonb)",
        account,
        project,
        event,
        json.dumps(detail or {}),
    )
