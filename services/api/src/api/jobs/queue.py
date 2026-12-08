"""Putting a job in the queue, and how a job is shown."""

import json
import uuid
from typing import Any

from api.db import Conn
from api.errors import NotFound


def shown(row: dict[str, Any]) -> dict[str, Any]:
    """A job as the routes answer it. The error is the worker's short message, never the
    details of what failed."""
    return {
        "id": row["job_id"],
        "kind": row["kind"],
        "state": row["state"],
        "attempts": row["attempts"],
        "max_attempts": row["max_attempts"],
        "error": row["error"],
        "has_result": bool(row["result_path"]),
        "created_at": row["created_at"].isoformat(),
    }


async def enqueue(
    c: Conn, account: str, project: str, kind: str, arguments: dict[str, Any]
) -> dict[str, Any]:
    """Queues a job in the project of the transaction; "not found" if it is not visible."""
    if not await c.fetchval(
        "SELECT count(*) FROM app.projects WHERE project_id = $1::uuid", project
    ):
        raise NotFound()
    row = await c.fetchrow(
        "INSERT INTO app.jobs (job_id, account_id, project_id, kind, arguments)"
        " VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::jsonb) RETURNING *",
        uuid.uuid4().hex,
        account,
        project,
        kind,
        json.dumps(arguments),
    )
    assert row is not None
    return shown(row)
