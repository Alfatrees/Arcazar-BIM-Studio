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
    c: Conn,
    account: str,
    project: str,
    kind: str,
    arguments: dict[str, Any],
    texts: dict[str, str] | None = None,
) -> dict[str, Any]:
    """Queues a job in the project of the transaction; "not found" if it is not visible. Its
    arguments are ids, dates and fixed words; what a person typed for it goes in `texts`, kept
    beside it in `app.job_texts` (B0.9 R38, FF-36)."""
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
    for field, text in (texts or {}).items():
        await c.execute(
            "INSERT INTO app.job_texts (account_id, project_id, job_id, field, text)"
            " VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5)",
            account,
            project,
            row["job_id"],
            field,
            text,
        )
    return shown(row)


async def texts_of(c: Conn, job: str) -> dict[str, str]:
    """What a person typed for a job."""
    rows = await c.fetch("SELECT field, text FROM app.job_texts WHERE job_id = $1::uuid", job)
    return {r["field"]: r["text"] for r in rows}
